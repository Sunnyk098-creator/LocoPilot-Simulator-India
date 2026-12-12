import { MAX_SPEED_KMH, TOTAL_ROUTE_M } from './route.js';
import { Sound } from './audio.js';
import { Announcer } from './announce.js';

export const THROTTLE_POSITIONS = [
  { pos: 0, short: 'DEC', label: 'DEC PWR' },
  { pos: 1, short: 'HLD+', label: 'HOLD/BRK' },
  { pos: 2, short: 'N', label: 'NEUTRAL' },
  { pos: 3, short: 'MNT', label: 'MAINTAIN' },
  { pos: 4, short: 'INC', label: 'INC PWR' }
];

export const BRAKE_STAGES = [
  { stage: 0, short: 'N', label: 'NEUTRAL' },
  { stage: 1, short: 'MNT', label: 'MAINTAIN' },
  { stage: 2, short: 'INC', label: 'INCREASE' }
];

export const TRACTION_DELAY_SEC = 1.4;
export const DEPARTURE_HOLD_SECONDS = 5.0;

export class TrainController {
  constructor() {
    // Separate realistic dual levers:
    // throttlePos: 0 (DEC), 1 (HLD+), 2 (N), 3 (MNT), 4 (INC)
    // brakeStage:  0 (N - Neutral), 1 (MNT - Maintain), 2 (INC - Increase)
    this.throttlePos = 2;
    this.brakeStage = 1;
    this.heldBrakeLevel = 0.28; // Continuous brake cylinder/pipe pressure 0..1
    this.releaseBrakeActive = false;
    this._releaseHoldStartMs = 0;

    this.powerLevel = 0; // 0..1 continuous tractive effort
    this.tractionDelayTimer = 0;
    this.dynamicHoldBrake = 0;

    this.emergencyBrake = false;
    this.reverser = 1; // 1 = FWD, 0 = NEUT, -1 = REV
    this.pantographUp = false;
    this.leftDoorsOpen = false;
    this.rightDoorsOpen = false;
    this.headlightOn = false;
    this.wiperOn = false;

    this.maxSpeedKmh = MAX_SPEED_KMH;
    this.trainSoundKind = 'electric';
    this.trainSpec = { vmax: MAX_SPEED_KMH, tr: 0.65, pw: 18, br: 0.84, sound: 'electric', tonnes: 620 };
    this.routeMeta = { from: 'DLI', to: 'GKP', terminusCode: 'GKP', routeEndM: TOTAL_ROUTE_M };
    this.speedKmh = 0;
    this.smoothedAccel = 0;
    this.derailed = false;

    // Station dispatch sequence: platform readiness hold followed by a
    // short randomized 3–8 second dispatch interval before starter clearance.
    this.departureHoldActive = false;
    this.departureHoldSec = 0;
    this.departureGateOpen = false;
    this.departureDelaySec = 0;
    this.departureDelayRemainingSec = 0;
    this.departureSignalRequested = false;
    this.departureCleared = false;
    this.departureBrakeBleed = 0;
    this.gradualDepartureBleed = true;
    this.controlSounds = true;
    this.lastDepartureStationCode = 'DLI';
    this.wasStoppedAtStationCode = null;
    this.lastHoldBeepInt = 0;
    this.onHornTriggered = null;

    // Preserve and wire original audio.js + announce.js directly!
    this.snd = new Sound();
    this.snd.voice = new Announcer(this.snd);
    this.soundMuted = false;

    // Horn playback guard (prevents stuck notes on release/blur)
    this.activeHornChannel = 0;
    this._activeHornVoice = null;
    this._hornBlastTimer = null;

    // Fallback synth nodes when mp3 buffers are not present locally
    this.runGain = null;
    this.runOsc = null;
    this.runSubOsc = null;
    this.clackTimer = 0;
    this.squealTimer = 0;
    this.lastAnnouncedCode = null;
    this.lastCrossingHornS = -9999;

    window.addEventListener('blur', () => {
      this.stopHorn();
      this.setBrakeRelease(false);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stopHorn();
        this.setBrakeRelease(false);
      }
    });
  }

  get requiresPantograph() {
    return this.trainSoundKind === 'electric' || this.trainSoundKind === 'emu';
  }

  get audioCtx() {
    return this.snd.ctx;
  }

  get doorsOpen() {
    return this.leftDoorsOpen || this.rightDoorsOpen;
  }

  get notch() {
    if (this.emergencyBrake) return -5;
    if (this.heldBrakeLevel > 0.04) return -Math.max(1, Math.round(this.heldBrakeLevel * 5));
    if (this.powerLevel > 0.03) return Math.max(1, Math.round(this.powerLevel * 5));
    if (this.throttlePos === 1) return -1;
    return 0;
  }

  get throttlePct() {
    return Math.round(this.powerLevel * 100);
  }

  get brakePct() {
    if (this.emergencyBrake) return 100;
    const raw = Math.max(this.heldBrakeLevel, this.dynamicHoldBrake);
    const bled = this.departureBrakeBleed > 0 ? raw * (1 - this.departureBrakeBleed) : raw;
    return Math.round(Math.max(0, Math.min(1, bled)) * 100);
  }

  setTrainSpec(spec) {
    if (!spec) return;
    this.trainSpec = spec;
    this.maxSpeedKmh = spec.vmax || MAX_SPEED_KMH;
    this.trainSoundKind = spec.sound || 'electric';
    this.pantographUp = !this.requiresPantograph;
  }

  setRouteMeta(route) {
    if (!route || !route.stations || !route.stations.length) return;
    const stations = route.stations;
    this.routeMeta = {
      from: stations[0].code,
      to: stations[stations.length - 1].code,
      terminusCode: stations[stations.length - 1].code,
      routeEndM: (route.totalDistanceKm || 724.1) * 180
    };
  }

  resetForStart(originCode = 'DLI', activeRoute = null) {
    if (activeRoute) this.setRouteMeta(activeRoute);
    this.stopHorn();
    this.throttlePos = 2;
    this.brakeStage = 1; // Standing at origin platform with Maintain holding brake
    this.heldBrakeLevel = 0.28;
    this.releaseBrakeActive = false;
    this.powerLevel = 0;
    this.tractionDelayTimer = 0;
    this.dynamicHoldBrake = 0;
    this.emergencyBrake = false;
    this.reverser = 1;
    this.pantographUp = !this.requiresPantograph;
    this.leftDoorsOpen = false;
    this.rightDoorsOpen = false;
    this.speedKmh = 0;
    this.smoothedAccel = 0;
    this.derailed = false;
    this.departureHoldActive = false;
    this.departureHoldSec = 0;
    this.departureGateOpen = false;
    this.departureDelaySec = 0;
    this.departureDelayRemainingSec = 0;
    this.departureSignalRequested = false;
    this.departureCleared = false;
    this.departureBrakeBleed = 0;
    this.lastDepartureStationCode = originCode;
    this.wasStoppedAtStationCode = originCode;
    this.lastHoldBeepInt = 0;
    this.lastAnnouncedCode = null;
    this.lastCrossingHornS = -9999;
  }

  setThrottlePos(pos) {
    if (this.emergencyBrake || this.derailed) return;
    const clamped = Math.max(0, Math.min(4, Math.round(pos)));
    const prev = this.throttlePos;
    this.throttlePos = clamped;
    if (clamped !== prev) this.playSwitchClick(false);
    // Realistic traction demand response delay: moving into power from idle introduces lag before amps build
    if (clamped >= 3 && prev <= 2 && this.powerLevel < 0.03) {
      this.tractionDelayTimer = TRACTION_DELAY_SEC;
    } else if (clamped <= 2) {
      this.tractionDelayTimer = 0;
    }
  }

  setBrakeStage(stage) {
    if (this.emergencyBrake && stage < 2) return;
    const clamped = Math.max(0, Math.min(2, Math.round(stage)));
    const prev = this.brakeStage;
    if (clamped !== prev) {
      this.brakeStage = clamped;
      if (clamped === 2) {
        // INC immediately begins charging cylinder pressure if currently released
        if (this.heldBrakeLevel < 0.08) this.heldBrakeLevel = 0.08;
        if (this.powerLevel > 0) this.powerLevel = Math.max(0, this.powerLevel - 0.35);
        this.playAirHiss();
      } else if (clamped === 1 && prev === 0 && this.heldBrakeLevel < 0.06) {
        // Engaging MNT from empty establishes a gentle maintain check
        this.heldBrakeLevel = 0.14;
        if (this.powerLevel > 0) this.powerLevel = Math.max(0, this.powerLevel - 0.2);
        this.playAirHiss();
      }
      // Note: moving to clamped === 0 (Neutral) leaves heldBrakeLevel intact! Only RELEASE BRAKE bleeds pressure.
      this.playSwitchClick(false);
    }
  }

  setBrakeRelease(active) {
    const next = Boolean(active);
    if (next && !this.releaseBrakeActive) {
      this.releaseBrakeActive = true;
      this._releaseHoldStartMs = performance.now();
      if (!this.emergencyBrake && this.heldBrakeLevel > 0.02) {
        this.playAirHiss();
        this.playSwitchClick(false);
      }
      return { ok: !this.emergencyBrake, emergencyBlocked: this.emergencyBrake };
    }
    if (!next && this.releaseBrakeActive) {
      this.releaseBrakeActive = false;
      const elapsed = performance.now() - this._releaseHoldStartMs;
      // Support crisp single tap as well as continuous hold release
      if (!this.emergencyBrake && elapsed < 240 && this.heldBrakeLevel > 0) {
        this.heldBrakeLevel = Math.max(0, this.heldBrakeLevel - 0.25);
        if (this.heldBrakeLevel < 0.02) this.heldBrakeLevel = 0;
      }
    }
    return { ok: true };
  }

  stepNotch(delta) {
    if (this.emergencyBrake || this.derailed) return;
    if (delta > 0) {
      if (this.heldBrakeLevel > 0.04) {
        this.heldBrakeLevel = Math.max(0, this.heldBrakeLevel - 0.34);
        if (this.heldBrakeLevel < 0.04) this.heldBrakeLevel = 0;
        this.setBrakeStage(0);
        this.playAirHiss();
      } else {
        this.setThrottlePos(this.throttlePos + 1);
      }
    } else if (delta < 0) {
      if (this.throttlePos > 0) {
        this.setThrottlePos(this.throttlePos - 1);
      } else {
        this.setBrakeStage(Math.min(2, this.brakeStage + 1));
      }
    }
  }

  toggleEmergencyBrake() {
    this.emergencyBrake = !this.emergencyBrake;
    this.playSwitchClick(true);
    if (this.emergencyBrake) {
      this.throttlePos = 0;
      this.powerLevel = 0;
      this.tractionDelayTimer = 0;
      this.brakeStage = 2;
      this.heldBrakeLevel = 1.0;
      this.releaseBrakeActive = false;
      this.departureBrakeBleed = 0;
      this.playAirHiss();
    } else if (!this.derailed) {
      this.throttlePos = 2;
      this.brakeStage = 0;
      this.heldBrakeLevel = 0;
      this.playAirHiss();
    }
    return this.emergencyBrake;
  }

  setDirection(dir) {
    const target = dir > 0 ? 1 : dir < 0 ? -1 : 0;
    if (target === this.reverser) return { ok: true, reverser: this.reverser, unchanged: true };
    if (Math.abs(this.speedKmh) >= 1.5) {
      return { ok: false, reason: 'Stop train completely before changing direction!' };
    }
    this.reverser = target;
    this.playSwitchClick(true);
    return { ok: true, reverser: this.reverser };
  }

  cycleReverser() {
    const next = this.reverser === 1 ? 0 : this.reverser === 0 ? -1 : 1;
    return this.setDirection(next);
  }

  togglePantograph() {
    this.pantographUp = !this.pantographUp;
    if (!this.pantographUp && this.requiresPantograph) {
      this.powerLevel = 0;
      this.tractionDelayTimer = 0;
      if (this.throttlePos > 2) this.throttlePos = 2;
    }
    this.playSwitchClick(true);
    this.playAirHiss();
    if (this.requiresPantograph) this.playPantographArcSound();
    return this.pantographUp;
  }

  playPantographArcSound() {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime + 0.58;
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200;
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.value = 0.085;
      src.connect(bp);
      bp.connect(g);
      g.connect((this.snd.bus && this.snd.bus.sfx) || this.snd.out || ctx.destination);
      src.start(now);
    } catch (_) {}
  }

  toggleHeadlight() {
    this.headlightOn = !this.headlightOn;
    this.playSwitchClick(false);
    return this.headlightOn;
  }

  toggleWiper() {
    this.wiperOn = !this.wiperOn;
    this.playSwitchClick(false);
    return this.wiperOn;
  }

  setDoorSide(side = 'both', open) {
    if (Math.abs(this.speedKmh) >= 1.2) {
      return { ok: false, reason: 'Stop train completely before operating doors!' };
    }
    if (side === 'left') {
      this.leftDoorsOpen = typeof open === 'boolean' ? open : !this.leftDoorsOpen;
    } else if (side === 'right') {
      this.rightDoorsOpen = typeof open === 'boolean' ? open : !this.rightDoorsOpen;
    } else {
      const nextOpen = typeof open === 'boolean' ? open : !this.doorsOpen;
      this.leftDoorsOpen = nextOpen;
      this.rightDoorsOpen = nextOpen;
    }

    const anyOpen = this.doorsOpen;
    if (anyOpen) {
      this.departureCleared = false;
      this.departureHoldSec = 0;
      this.departureBrakeBleed = 0;
    }
    if (this.snd.ctx) this.snd.doors(anyOpen);
    this.playAirHiss();
    this.playSwitchClick(false);
    return {
      ok: true,
      side,
      leftDoorsOpen: this.leftDoorsOpen,
      rightDoorsOpen: this.rightDoorsOpen,
      doorsOpen: anyOpen
    };
  }

  toggleDoors() {
    return this.setDoorSide('both');
  }

  setDepartureHold(active) {
    const next = Boolean(active);
    if (!next && this.departureHoldActive) {
      this.departureHoldActive = false;
      this.departureHoldSec = 0;
      this.departureBrakeBleed = 0;
      this.lastHoldBeepInt = 0;
    } else if (next) {
      this.departureHoldActive = true;
    }
  }

  getDepartureBlocker(nearStation, upcomingSignal) {
    if (!nearStation) return null;
    if (Math.abs(this.speedKmh) >= 1.5) return 'Stop train at platform';
    if (this.doorsOpen) return 'Close coach doors first';
    if (this.requiresPantograph && !this.pantographUp) return 'Raise 25kV Pantograph';
    if (this.emergencyBrake) return 'Release EMG Brake';
    if (nearStation.code === (this.routeMeta?.terminusCode || 'GKP')) return 'Terminus reached (Starter RED)';
    if (upcomingSignal && upcomingSignal.state === 'RED' && upcomingSignal.stationCode === nearStation.code && upcomingSignal.distanceMeters < 240 && !this.departureHoldActive) {
      return 'Hold 5s to request Starter Green';
    }
    return null;
  }

  updateDepartureFlow(dt, nearStation, upcomingSignal, callbacks = {}) {
    const stoppedAtStation = Boolean(nearStation && Math.abs(this.speedKmh) < 1.2);
    const resetSequence = () => {
      this.departureHoldActive = false;
      this.departureHoldSec = 0;
      this.departureGateOpen = false;
      this.departureDelaySec = 0;
      this.departureDelayRemainingSec = 0;
      this.departureSignalRequested = false;
      this.departureBrakeBleed = 0;
      this.lastHoldBeepInt = 0;
    };

    if (!nearStation) {
      resetSequence();
      this.departureCleared = true;
      this.wasStoppedAtStationCode = null;
      return {
        atStation: false, stoppedAtStation: false, cleared: true,
        holding: false, gateOpen: false, progress: 0, remainingSec: 0, blocker: null
      };
    }

    if (stoppedAtStation && this.wasStoppedAtStationCode !== nearStation.code) {
      this.wasStoppedAtStationCode = nearStation.code;
      this.departureCleared = false;
      resetSequence();
    } else if (!stoppedAtStation && this.wasStoppedAtStationCode === nearStation.code && !this.departureCleared) {
      // A train that rolls away before clearance must not carry a stale timer
      // into a later stop at the same station.
      resetSequence();
    }

    const blocker = this.getDepartureBlocker(nearStation, upcomingSignal);
    const readyForDispatch = stoppedAtStation &&
      !this.doorsOpen &&
      (!this.requiresPantograph || this.pantographUp) &&
      !this.emergencyBrake &&
      !this.derailed &&
      nearStation.code !== (this.routeMeta?.terminusCode || 'GKP');

    // Begin the existing platform readiness check automatically once all
    // operational conditions are satisfied. The starter remains RED.
    if (readyForDispatch && !this.departureCleared && !this.departureGateOpen) {
      this.departureHoldActive = true;
      this.departureHoldSec = Math.min(DEPARTURE_HOLD_SECONDS, this.departureHoldSec + dt);
      const secInt = Math.floor(this.departureHoldSec);
      if (secInt > this.lastHoldBeepInt && secInt < DEPARTURE_HOLD_SECONDS) {
        this.lastHoldBeepInt = secInt;
        this.playWarningBeep(false);
      }
      if (this.departureHoldSec >= DEPARTURE_HOLD_SECONDS) {
        this.departureGateOpen = true;
        this.departureHoldActive = true;
        this.departureDelaySec = 3 + Math.random() * 5;
        this.departureDelayRemainingSec = this.departureDelaySec;
        this.departureHoldSec = 0;
        this.departureBrakeBleed = 0;
        this.lastHoldBeepInt = 0;
      }
    }

    // The departure gate/platform-ready state is latched for this stop. Count
    // down only while the train remains stopped and all dispatch conditions
    // remain valid. No duplicate timer is created on subsequent update ticks.
    if (this.departureGateOpen && !this.departureCleared) {
      if (readyForDispatch) {
        this.departureDelayRemainingSec = Math.max(0, this.departureDelayRemainingSec - dt);
        if (this.departureDelayRemainingSec <= 0 && typeof callbacks.onRequestStarterClear === 'function') {
          const cleared = callbacks.onRequestStarterClear(nearStation.code) === true;
          this.departureSignalRequested = true;
          if (cleared) {
            this.departureCleared = true;
            this.departureHoldActive = false;
            this.departureGateOpen = false;
            this.departureDelaySec = 0;
            this.departureDelayRemainingSec = 0;
            this.departureSignalRequested = false;
            this.heldBrakeLevel = 0;
            this.brakeStage = 0;
            this.playDepartureHorn();
            if (typeof callbacks.onDepartureCleared === 'function') {
              callbacks.onDepartureCleared(nearStation);
            }
          }
        }
      }
    }

    const totalSequence = DEPARTURE_HOLD_SECONDS + (this.departureDelaySec || 0);
    const elapsedSequence = this.departureGateOpen
      ? DEPARTURE_HOLD_SECONDS + Math.max(0, this.departureDelaySec - this.departureDelayRemainingSec)
      : this.departureHoldSec;
    return {
      atStation: stoppedAtStation || !this.departureCleared,
      stoppedAtStation,
      station: nearStation,
      cleared: this.departureCleared,
      holding: this.departureHoldActive && !this.departureCleared,
      gateOpen: this.departureGateOpen,
      progress: totalSequence > 0 ? Math.min(1, elapsedSequence / totalSequence) : 0,
      remainingSec: this.departureGateOpen
        ? Math.ceil(this.departureDelayRemainingSec)
        : Math.max(0, Math.ceil(DEPARTURE_HOLD_SECONDS - this.departureHoldSec)) + Math.ceil(this.departureDelaySec || 0),
      blocker: !readyForDispatch
        ? blocker
        : (this.departureGateOpen && this.departureDelayRemainingSec <= 0 && this.departureSignalRequested
          ? 'Route ahead blocked — waiting for clearance'
          : null)
    };
  }

  setMuted(muted) {
    this.soundMuted = Boolean(muted);
    if (this.soundMuted) this.stopHorn();
    this.snd.setOn(!this.soundMuted);
    if (this.runGain && this.snd.ctx) {
      this.runGain.gain.setTargetAtTime(this.soundMuted ? 0.0001 : 0.01, this.snd.ctx.currentTime, 0.08);
    }
  }

  applyAudioSettings(settings) {
    this.setMuted(!settings.audioEnabled);
    this.snd.setVol(settings.masterVolume / 100);
    this.snd.setChannelVol('train', settings.trainVolume / 100);
    this.snd.setChannelVol('horn', settings.hornVolume / 100);
    this.snd.setChannelVol('ambient', settings.ambientVolume / 100);
    this.snd.setChannelVol('announce', settings.announcementsVolume / 100);
    this.snd.setChannelVol('sfx', settings.sfxVolume / 100);
    if (typeof settings.controlSounds === 'boolean') this.controlSounds = settings.controlSounds;
    if (typeof settings.gradualDepartureBleed === 'boolean') this.gradualDepartureBleed = settings.gradualDepartureBleed;
  }

  prepareAnnouncements(stationCodes) {
    try {
      if (this.snd.voice) this.snd.voice.prepare(stationCodes);
    } catch (_) {}
  }

  announceApproaching(station, trainSpec, trainKey) {
    if (!station || this.lastAnnouncedCode === station.code) return;
    this.lastAnnouncedCode = station.code;
    if (this.soundMuted) return;
    try {
      this.ensureAudio();
      const terminus = this.routeMeta?.terminusCode || 'GKP';
      this.snd.announce({
        no: trainSpec.no || '12556',
        train: trainKey || 'express',
        from: this.routeMeta?.from || 'DLI',
        to: this.routeMeta?.to || 'GKP',
        at: station.code,
        platform: 1,
        terminus: station.code === terminus
      });
    } catch (_) {}
  }

  playPassingTrain(inside = false) {
    if (this.soundMuted || !this.snd.ctx) return;
    try { this.snd.pass(inside ? 0.55 : 0.92); } catch (_) {}
  }

  playArrivalChime() {
    if (this.soundMuted || !this.snd.ctx) return;
    try { this.snd.chime(); this.snd.arrival(); } catch (_) {}
  }

  playRideCompleteFanfare() {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      this.snd.chime();
      this.snd.bell(2);
    } catch (_) {}
  }

  setStationCrowd(level) {
    if (this.soundMuted || !this.snd.ctx) return;
    try { this.snd.crowdLevel(level); } catch (_) {}
  }

  ensureAudio() {
    if (this.soundMuted) return null;
    try {
      this.snd.init();
    } catch (_) {}
    const ctx = this.snd.ctx;
    if (!ctx) return null;

    if (!this.runOsc) {
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 62;
      subOsc.type = 'sawtooth';
      subOsc.frequency.value = 34;
      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 180;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.25;

      gain.gain.value = 0.0001;
      osc.connect(gain);
      subOsc.connect(subFilter);
      subFilter.connect(subGain);
      subGain.connect(gain);
      gain.connect((this.snd.bus && this.snd.bus.train) || this.snd.out || ctx.destination);
      osc.start();
      subOsc.start();
      this.runOsc = osc;
      this.runSubOsc = subOsc;
      this.runGain = gain;
    }
    return ctx;
  }

  playAirHiss() {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * 0.32);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.4));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 2400;
      const gain = ctx.createGain();
      gain.gain.value = 0.075;
      src.connect(filter);
      filter.connect(gain);
      gain.connect((this.snd.bus && this.snd.bus.sfx) || this.snd.out || ctx.destination);
      src.start();
    } catch (_) {}
  }

  playBrakeSqueal(intensity = 0.5) {
    if (this.soundMuted || this.snd.buf.brake) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1880 + Math.random() * 220, now);
      osc.frequency.linearRampToValueAtTime(1620, now + 0.28);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.016 * intensity, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.3);
      osc.connect(g);
      g.connect((this.snd.bus && this.snd.bus.sfx) || this.snd.out || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch (_) {}
  }

  playWarningBeep(urgent = true) {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      this.snd.beep(urgent ? 2 : 1, urgent ? 1180 : 760);
    } catch (_) {}
  }

  playDerailmentCrash() {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      this.snd.bang(3);
      this.snd.valve();
    } catch (_) {}
  }

  playTrackClack() {
    if (this.soundMuted) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx || this.snd.buf.clack) return;
      const now = ctx.currentTime;
      [0, 0.105].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, now + offset);
        osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.055);
        gain.gain.setValueAtTime(0.055, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
        osc.connect(gain);
        gain.connect((this.snd.bus && this.snd.bus.train) || this.snd.out || ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.07);
      });
    } catch (_) {}
  }

  playSwitchClick(heavy = false) {
    if (this.soundMuted || !this.controlSounds) return;
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = heavy ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(heavy ? 420 : 780, now);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 120 : 260, now + (heavy ? 0.055 : 0.032));
      gain.gain.setValueAtTime(heavy ? 0.09 : 0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + (heavy ? 0.06 : 0.035));
      osc.connect(gain);
      gain.connect((this.snd.bus && this.snd.bus.sfx) || this.snd.out || ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (_) {}
  }

  startHorn(channel = 1) {
    const ch = Math.max(1, Math.min(4, Math.round(channel)));
    if (this.activeHornChannel === ch && (this._activeHornVoice || this.snd.hSrc)) return ch;
    this.stopHorn();
    this.activeHornChannel = ch;
    if (typeof this.onHornTriggered === 'function') this.onHornTriggered(ch);
    if (this.soundMuted) return ch;

    try {
      const ctx = this.ensureAudio();
      if (!ctx) return ch;

      // Prefer real /audio/horn.mp3 recording whenever loaded
      const usedReal = this.snd.horn(true, this.trainSoundKind);
      if (usedReal) return ch;

      // Fallback WebAudio synth only while audio buffer is still downloading
      const now = ctx.currentTime;
      const pitchShift =
        this.trainSoundKind === 'steam' ? 1.32 :
        this.trainSoundKind === 'emu' ? 1.12 :
        this.trainSoundKind === 'diesel' ? 0.88 : 1.0;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(311.13 * pitchShift, now);
      osc2.frequency.setValueAtTime(392.0 * pitchShift, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.045);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect((this.snd.bus && this.snd.bus.horn) || this.snd.out || ctx.destination);
      osc1.start(now);
      osc2.start(now);
      this._activeHornVoice = { osc1, osc2, gain, filter };
    } catch (_) {}
    return ch;
  }

  stopHorn() {
    if (this._hornBlastTimer) {
      clearTimeout(this._hornBlastTimer);
      this._hornBlastTimer = null;
    }
    this.activeHornChannel = 0;

    if (this._activeHornVoice) {
      const voice = this._activeHornVoice;
      this._activeHornVoice = null;
      try {
        const ctx = this.snd.ctx;
        if (ctx) {
          const now = ctx.currentTime;
          voice.gain.gain.cancelScheduledValues(now);
          voice.gain.gain.setValueAtTime(Math.max(0.001, voice.gain.gain.value || 0.05), now);
          voice.gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
          voice.osc1.stop(now + 0.065);
          voice.osc2.stop(now + 0.065);
        } else {
          voice.osc1.stop();
          voice.osc2.stop();
        }
      } catch (_) {}
    }

    try {
      if (this.snd.hSrc) this.snd.horn(false, this.trainSoundKind);
    } catch (_) {}
  }

  playHornBlast(channel = 1, durationMs = 680) {
    this.startHorn(channel);
    this._hornBlastTimer = setTimeout(() => {
      this.stopHorn();
    }, durationMs);
  }

  playDepartureHorn() {
    this.playHornBlast(1, 760);
  }

  soundHorn(onTriggerCallback, durationScale = 1.0, channel = 1) {
    if (typeof onTriggerCallback === 'function') onTriggerCallback();
    this.playHornBlast(channel, Math.round(700 * durationScale));
  }

  update(dt, trainS, rain = 0, inside = false, curveCurv = 0) {
    // 1. Update continuous held brake pressure from 3-position Brake Lever + Release Brake button
    if (this.emergencyBrake) {
      this.heldBrakeLevel = 1.0;
    } else if (this.releaseBrakeActive) {
      this.heldBrakeLevel = Math.max(0, this.heldBrakeLevel - dt * 0.72);
    } else if (this.brakeStage === 2) {
      // INC steadily increases braking cylinder force
      this.heldBrakeLevel = Math.min(1.0, this.heldBrakeLevel + dt * 0.34);
    }
    // Note: brakeStage === 1 (MNT) and brakeStage === 0 (N) both keep heldBrakeLevel steady without auto-release!

    // 2. Update continuous power & dynamic hold from 5-position Throttle Lever (with realistic traction lag & gradual ramp)
    const rawAppliedBrake = Math.max(this.heldBrakeLevel, this.dynamicHoldBrake);
    const pwrAllowed =
      !this.derailed &&
      !this.doorsOpen &&
      !this.emergencyBrake &&
      this.reverser !== 0 &&
      rawAppliedBrake < 0.04 &&
      (!this.requiresPantograph || this.pantographUp); // RED signals do not physically lock traction; SPAD is penalized at the crossing.

    if (!pwrAllowed) {
      // MNT preserves the driver's selected traction level even while a temporary
      // interlock (station departure, brake/pantograph) blocks actual tractive force.
      if (this.throttlePos !== 3) this.powerLevel = Math.max(0, this.powerLevel - dt * 2.2);
      if (this.throttlePos <= 2) this.tractionDelayTimer = 0;
      this.dynamicHoldBrake = this.throttlePos === 1 ? 0.22 : this.throttlePos === 0 ? 0.12 : 0;
    } else {
      if (this.throttlePos === 4) {
        this.dynamicHoldBrake = 0;
        if (this.tractionDelayTimer > 0) {
          this.tractionDelayTimer = Math.max(0, this.tractionDelayTimer - dt);
        } else {
          // Responsive ~6.2s tractive ramp 0 -> 1.0
          this.powerLevel = Math.min(1.0, this.powerLevel + dt / 6.2);
        }
      } else if (this.throttlePos === 3) {
        this.dynamicHoldBrake = 0;
        if (this.tractionDelayTimer > 0) {
          this.tractionDelayTimer = Math.max(0, this.tractionDelayTimer - dt);
        }
        // Maintain current power level smoothly
      } else if (this.throttlePos === 2) {
        this.tractionDelayTimer = 0;
        this.powerLevel = Math.max(0, this.powerLevel - dt * 0.48);
        this.dynamicHoldBrake = 0;
      } else if (this.throttlePos === 1) {
        this.tractionDelayTimer = 0;
        this.powerLevel = Math.max(0, this.powerLevel - dt * 1.15);
        this.dynamicHoldBrake = 0.22;
      } else {
        this.tractionDelayTimer = 0;
        this.powerLevel = Math.max(0, this.powerLevel - dt * 0.65);
        this.dynamicHoldBrake = this.powerLevel < 0.05 ? 0.12 : 0;
      }
    }

    // 3. Compute mass-coupled realistic acceleration, inertia & braking using train spec
    const sp = this.trainSpec || {};
    const baseTr = sp.tr || 0.65;
    const basePw = sp.pw || 18;
    const baseBr = sp.br || 0.84;
    const defaultTonnes = sp.loco === 'wag9' ? 3200 : sp.sound === 'diesel' ? 780 : 620;
    const massTonnes = sp.tonnes || defaultTonnes;
    const massFactor = Math.max(0.62, Math.min(2.4, massTonnes / 620));
    const massScale = 1 / Math.sqrt(massFactor);

    const absMpsPhys = Math.max(1.0, Math.abs(this.speedKmh) / 3.6);
    const maxAccel = Math.min(baseTr * 19.5, (basePw * 1.18) / Math.max(2.6, absMpsPhys * 0.24)) * massScale;
    const targetAccel = (pwrAllowed && this.powerLevel > 0.005)
      ? this.powerLevel * maxAccel * this.reverser
      : 0;
    this.smoothedAccel += (targetAccel - this.smoothedAccel) * Math.min(1, dt * 3.0 * massScale);

    const rawBrake = Math.max(this.heldBrakeLevel, this.dynamicHoldBrake);
    const bledBrake = this.departureBrakeBleed > 0 ? rawBrake * (1 - this.departureBrakeBleed) : rawBrake;
    const effectiveBrake = this.emergencyBrake ? 1.35 : bledBrake;
    const rainGrip = 1 - Math.min(0.22, rain * 0.18);
    // Service braking is deliberately progressive and capped near realistic passenger-train deceleration.
    // Emergency brake retains its stronger multiplier above; derailment physics remain unchanged.
    const brakeDecel = effectiveBrake * (2.8 * baseBr) * rainGrip + (this.derailed ? 24.0 : 0);
    const curveDrag = Math.abs(curveCurv) * Math.abs(this.speedKmh) * 0.9;
    const aeroDrag = 0.00018 * this.speedKmh * Math.abs(this.speedKmh);
    const rollingDrag = 0.24 + Math.abs(this.speedKmh) * 0.0095 + aeroDrag + curveDrag;

    if (Math.abs(this.smoothedAccel) > 0.001) {
      this.speedKmh += this.smoothedAccel * dt;
    }
    if (this.speedKmh > 0) {
      this.speedKmh = Math.max(0, this.speedKmh - (brakeDecel + rollingDrag) * dt);
    } else if (this.speedKmh < 0) {
      this.speedKmh = Math.min(0, this.speedKmh + (brakeDecel + rollingDrag) * dt);
    }

    // Allow speed slightly past spec max if overspeeding so overspeed enforcement & derailment remain authentic
    const hardCap = (this.maxSpeedKmh || 110) + 34;
    this.speedKmh = Math.max(-35, Math.min(hardCap, this.speedKmh));

    const routeEndM = this.routeMeta?.routeEndM || TOTAL_ROUTE_M;
    if (trainS <= -60 && this.speedKmh < 0) this.speedKmh = 0;
    else if (trainS >= routeEndM + 40 && this.speedKmh > 0) this.speedKmh = 0;

    // Tuned world-space movement scale so 110 km/h visibly feels fast along trackside sleepers, poles & vegetation
    const speedMps = (this.speedKmh / 3.6) * 1.72;
    const absSpeed = Math.abs(this.speedKmh);

    if (this.snd.ctx && !this.soundMuted) {
      const pw = pwrAllowed ? this.powerLevel : 0;
      const brk = Math.min(1, effectiveBrake);
      this.snd.drive(this.trainSoundKind, pw, Math.abs(speedMps), Math.abs(speedMps) * dt, brk, { inside, rain });

      if (this.runOsc && this.runGain && !this.snd.buf.runM && !this.snd.buf.engine) {
        const now = this.snd.ctx.currentTime;
        const kindPitch = this.trainSoundKind === 'diesel' ? 0.72 : this.trainSoundKind === 'steam' ? 0.62 : 1.0;
        const targetFreq = (54 + absSpeed * 1.48 + pw * 28) * kindPitch;
        const targetVol = absSpeed > 0.5 ? Math.min(0.06, 0.009 + (absSpeed / 110) * 0.048) * (inside ? 0.65 : 1) : 0.0001;
        this.runOsc.frequency.setTargetAtTime(targetFreq, now, 0.14);
        if (this.runSubOsc) this.runSubOsc.frequency.setTargetAtTime(targetFreq * 0.52, now, 0.14);
        this.runGain.gain.setTargetAtTime(targetVol, now, 0.14);
      } else if (this.runGain && (this.snd.buf.runM || this.snd.buf.engine)) {
        this.runGain.gain.setTargetAtTime(0.0001, this.snd.ctx.currentTime, 0.1);
      }

      if (absSpeed > 4 && !this.derailed) {
        this.clackTimer -= dt * (absSpeed / 16.5);
        if (this.clackTimer <= 0) {
          this.clackTimer = 1.0;
          this.playTrackClack();
        }
      }

      if (absSpeed > 12 && effectiveBrake > 0.55) {
        this.squealTimer -= dt;
        if (this.squealTimer <= 0) {
          this.squealTimer = 0.65 + Math.random() * 0.35;
          this.playBrakeSqueal(Math.min(1, effectiveBrake));
        }
      }
    }

    return speedMps;
  }
}
