// Sound. The train engine, braking, running beds, horn, station crowd and announcement are real recordings (audio/*.mp3).
// Only lightweight UI/ambient cues (station chimes, alarm beeps, rain, thunder, steam chuff) use Web Audio synthesis.
const FILES = {
  engine: 'train-engine',
  brake: 'brake',
  runM: 'run-medium',
  runF: 'run-fast',
  clack: 'run-clack',
  station: 'station',
  horn: 'horn',
  announce: 'announce'
};
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Sound {
  constructor() {
    this.on = true;
    this.vol = .85;
    this.vols = { train: .85, horn: .9, ambient: .75, announce: .9, sfx: .8 };
    this.bus = {};
    this.ctx = null;
    this.chuffD = 0;
    this.buf = {};
    this.voiceOn = true;
    this.vWas = 0;
    this._preloadPromises = [];
    this._loadedCount = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain();
    this.out.gain.value = this.on ? this.vol : 0;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp);
    comp.connect(c.destination);
    for (const ch of ['train', 'horn', 'ambient', 'announce', 'sfx']) {
      const g = c.createGain();
      g.gain.value = this.vols[ch];
      g.connect(this.out);
      this.bus[ch] = g;
    }
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b = (b + .04 * w) / 1.04;
      d[i] = w * .35 + b * 2.2;
    }
    this.noise = buf;
    const nloop = (type, f, q, dest) => {
      const s = c.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const gn = c.createGain();
      gn.gain.value = 0;
      s.connect(fl);
      fl.connect(gn);
      gn.connect(dest);
      s.start();
      return { fl, gn };
    };
    this.hiss = nloop('highpass', 3000, .5, this.bus.train);
    this.rainN = nloop('highpass', 1800, .3, this.bus.ambient);
    // Running & engine sounds route through one low-pass bus so interior cab view sounds muffled and authentic
    this.runBus = c.createBiquadFilter();
    this.runBus.type = 'lowpass';
    this.runBus.frequency.value = 9000;
    this.runBus.connect(this.bus.train);

    const base = new URL('../audio/', import.meta.url);
    this._preloadPromises = Object.keys(FILES).map((k) =>
      fetch(new URL(FILES[k] + '.mp3', base))
        .then((r) => {
          if (!r.ok) return null;
          const ct = (r.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html')) return null;
          return r.arrayBuffer();
        })
        .then((a) => (a && a.byteLength > 0 ? c.decodeAudioData(a) : null))
        .then((bf) => {
          if (bf) {
            this.buf[k] = bf;
            this._loadedCount++;
            this.ready(k);
          }
        })
        .catch(() => {})
    );
  }

  async waitReady(timeoutMs = 2400) {
    this.init();
    if (!this._preloadPromises.length) return;
    await Promise.race([
      Promise.allSettled(this._preloadPromises),
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ]);
  }

  // Safely copy [a, b] seconds with crossfade x so any loop duration plays seamlessly with zero click or IndexSizeError
  seamless(bf, a, b, x) {
    const c = this.ctx, sr = bf.sampleRate, dur = bf.duration;
    const safeX = Math.max(0.02, Math.min(x, dur * 0.22));
    const safeA = Math.min(Math.max(safeX + 0.01, a), Math.max(safeX + 0.02, dur * 0.45));
    const safeB = Math.max(safeA + 0.08, Math.min(b, dur - 0.02));
    const A = Math.min(bf.length - 1, Math.round(safeA * sr));
    const B = Math.min(bf.length, Math.round(safeB * sr));
    const X = Math.max(1, Math.min(Math.round(safeX * sr), A));
    const N = Math.max(Math.round(0.08 * sr), B - A);
    const out = c.createBuffer(bf.numberOfChannels, N, sr);
    for (let ch = 0; ch < bf.numberOfChannels; ch++) {
      const s = bf.getChannelData(ch), o = out.getChannelData(ch);
      for (let i = 0; i < N; i++) {
        const k = i - (N - X);
        const idxA = Math.min(bf.length - 1, A + i);
        const idxPre = Math.max(0, A - X + k);
        o[i] = k < 0
          ? s[idxA]
          : s[idxA] * Math.sqrt(Math.max(0, 1 - k / X)) + s[idxPre] * Math.sqrt(Math.min(1, k / X));
      }
    }
    return out;
  }

  bed(bf, x, dest) {
    const safeX = Math.min(x, Math.max(0.04, bf.duration * 0.22));
    const c = this.ctx, s = c.createBufferSource();
    s.buffer = this.seamless(bf, safeX + 0.04, bf.duration - 0.04, safeX);
    s.loop = true;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(g);
    g.connect(dest);
    s.start(0, Math.random() * Math.max(0.01, s.buffer.duration - 0.02));
    return { s, g };
  }

  ready(k) {
    const bf = this.buf[k];
    if (!bf) return;
    if (k === 'engine') this.bE = this.bed(bf, 0.75, this.runBus);
    else if (k === 'brake') this.bBrk = this.bed(bf, 0.55, this.bus.sfx || this.out);
    else if (k === 'runM') this.bM = this.bed(bf, 1.5, this.runBus);
    else if (k === 'runF') this.bF = this.bed(bf, 1.5, this.runBus);
    else if (k === 'clack') this.bC = this.bed(bf, 0.45, this.runBus);
    else if (k === 'station') this.bS = this.bed(bf, 1.2, this.bus.ambient);
    else if (k === 'horn') {
      this.hornLoop = this.seamless(
        bf,
        Math.min(0.32, bf.duration * 0.20),
        Math.max(0.55, bf.duration - 0.06),
        Math.min(0.18, bf.duration * 0.12)
      );
    }
  }

  shot(k, g = 1, rate = 1, when = 0, ch = 'sfx', durLimit = 0) {
    const c = this.ctx, bf = this.buf[k];
    if (!c || !bf) return null;
    const s = c.createBufferSource();
    s.buffer = bf;
    s.playbackRate.value = rate;
    const gn = c.createGain();
    const t0 = c.currentTime + when;
    gn.gain.setValueAtTime(g, t0);
    s.connect(gn);
    gn.connect(this.bus[ch] || this.out);
    s.start(t0);
    if (durLimit > 0 && durLimit < bf.duration) {
      gn.gain.setValueAtTime(g, t0 + Math.max(0.04, durLimit - 0.08));
      gn.gain.linearRampToValueAtTime(0.0005, t0 + durLimit);
      s.stop(t0 + durLimit + 0.03);
    }
    return { s, g: gn };
  }

  setOn(v) { this.on = v; if (this.out) this.out.gain.value = v ? this.vol : 0; }
  setVol(v) { this.vol = v; if (this.out && this.on) this.out.gain.value = v; }
  setChannelVol(ch, v) { this.vols[ch] = v; if (this.bus[ch]) this.bus[ch].gain.value = v; }

  burst(f, dur, g, type = 'lowpass', q = 1, when = 0, ch = 'sfx') {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const gn = c.createGain(), t = c.currentTime + when;
    gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(fl); fl.connect(gn); gn.connect(this.bus[ch] || this.out);
    s.start(t, Math.random()); s.stop(t + dur + .02);
  }

  tone(f, dur, g, type = 'sine', when = 0, f2) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), gn = c.createGain(), t = c.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.linearRampToValueAtTime(f2, t + dur);
    gn.gain.setValueAtTime(.0001, t); gn.gain.linearRampToValueAtTime(g, t + .015);
    gn.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(gn); gn.connect(this.bus.sfx || this.out); o.start(t); o.stop(t + dur + .02);
  }

  // Every frame: kind electric | emu | diesel | steam, power 0..1, v in m/s, ds metres moved, brake 0..1, o.inside, o.rain
  drive(kind, power, v, ds, brake, o = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, set = (p, val, k = .25) => p.setTargetAtTime(val, t, k);
    const ins = o.inside ? .78 : 1;
    const pw = 1 + power * .18;

    // 1. Real locomotive engine audio bed: steady idle + throttle load + speed pitch
    if (this.bE) {
      const idleBase = kind === 'diesel' ? 0.24 : kind === 'steam' ? 0.14 : kind === 'emu' ? 0.14 : 0.17;
      const loadGain = power * 0.42 + sm(1.5, 22, v) * 0.16;
      const engineGain = (idleBase + loadGain) * (o.inside ? 0.68 : 0.92);
      const kindPitch = kind === 'diesel' ? 0.92 : kind === 'emu' ? 1.08 : 1.0;
      const enginePitch = Math.min(1.42, (0.84 + power * 0.28 + sm(0, 38, v) * 0.18) * kindPitch);
      set(this.bE.g.gain, engineGain, 0.22);
      set(this.bE.s.playbackRate, enginePitch, 0.25);
    }

    // 2. Real braking audio bed: smooth continuous brake friction sound while decelerating, cleanly zeroed at stop
    if (this.bBrk) {
      const brkAmt = Math.max(0, Math.min(1, brake || 0));
      const moving = sm(0.35, 3.2, v);
      const activeBrake = brkAmt > 0.06 && v > 0.35;
      const brkGain = activeBrake ? moving * sm(0.05, 0.72, brkAmt) * (o.inside ? 0.62 : 0.92) : 0;
      const brkPitch = Math.min(1.18, 0.88 + sm(2, 30, v) * 0.18 - brkAmt * 0.06);
      set(this.bBrk.g.gain, brkGain, activeBrake ? 0.14 : 0.18);
      set(this.bBrk.s.playbackRate, brkPitch, 0.20);
    }

    // 3. Three wheel/track beds cross-faded by speed: run-medium, track clack, high-speed roar
    if (this.bM) { set(this.bM.g.gain, sm(.4, 6, v) * (1 - .7 * sm(24, 36, v)) * .85 * ins * pw); set(this.bM.s.playbackRate, Math.min(1.18, .72 + v * .016)); }
    if (this.bC) { set(this.bC.g.gain, sm(11, 21, v) * (1 - .45 * sm(34, 43, v)) * .55 * ins); set(this.bC.s.playbackRate, Math.min(1.25, .8 + v * .011)); }
    if (this.bF) { set(this.bF.g.gain, sm(25, 38, v) * 1.1 * ins * pw); set(this.bF.s.playbackRate, Math.min(1.2, .88 + Math.max(0, v - 28) * .012)); }

    set(this.runBus.frequency, o.inside ? 2600 : 9000);
    if (kind === 'steam') {
      set(this.hiss.gn.gain, .02 + power * .03, .08);
      this.chuffD += ds;
      if (this.chuffD > 1.35 && v > .3) {
        this.chuffD = 0;
        this.burst(500 + power * 500, Math.max(.07, .22 - Math.min(1, v / 45) * .15), .12 + power * .5, 'bandpass', .8);
      }
    } else {
      set(this.hiss.gn.gain, 0, .08);
    }
    set(this.rainN.gn.gain, (+o.rain || 0) * (o.inside ? .09 : .15), .08);
  }

  horn(on, kind) {
    const c = this.ctx; if (!c) return false;
    const t = c.currentTime;
    if (on && !this.hSrc && this.hornLoop) {
      const s = c.createBufferSource();
      s.buffer = this.hornLoop;
      s.loop = true;
      s.playbackRate.value = kind === 'steam' ? 1.42 : kind === 'emu' ? 1.14 : kind === 'diesel' ? .92 : 1;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.92, t + .045);
      s.connect(g);
      g.connect(this.bus.horn || this.out);
      s.start();
      this.hSrc = { s, g };
      return true;
    } else if (!on && this.hSrc) {
      const h = this.hSrc;
      this.hSrc = null;
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setTargetAtTime(0, t, .055);
      try { h.s.stop(t + .35); } catch {}
      return true;
    }
    return Boolean(this.hornLoop);
  }

  // Passing train doppler burst + brief salute blast using loaded horn buffer
  pass(g = 1) {
    this.burst(420, 1.35, g * 0.42, 'lowpass', 0.9, 0, 'ambient');
    if (this.buf.horn && Math.random() < 0.65) {
      this.shot('horn', g * 0.28, 0.94 + Math.random() * 0.14, 0.25, 'horn', 0.42);
    }
  }

  crowdLevel(v) {
    if (this.bS && this.ctx) this.bS.g.gain.setTargetAtTime(v * .28, this.ctx.currentTime, .5);
  }

  chime() {
    this.tone(659.25, 0.28, 0.08, 'sine', 0.00);
    this.tone(830.61, 0.28, 0.08, 'sine', 0.14);
    this.tone(987.77, 0.45, 0.09, 'sine', 0.28);
  }

  // I: station announcement to speak (see announce.js); falls back cleanly to announce.mp3 when needed
  announce(I) {
    if (!this.voiceOn || (I && I.chimeOnly)) { this.chime(); return; }
    if (this.ann) try { this.ann.s.stop(); } catch (e) {}
    this.ann = null;
    if (this.voice) this.voice.stop();
    const old = () => { this.ann = this.shot('announce', .75, 1, 0, 'announce'); };
    if (I && this.voice) this.voice.play(I).then(ok => ok || old(), old); else old();
  }

  arrival() {
    this.chime();
  }

  whistle() {
    if (this.buf.horn) this.shot('horn', 0.55, 1.0, 0, 'horn', 0.55);
    else this.tone(420, 0.42, 0.12, 'sawtooth', 0);
  }

  cheer() {
    if (this.buf.horn) {
      this.shot('horn', 0.6, 1.0, 0, 'horn', 0.42);
      this.shot('horn', 0.6, 1.0, 0.58, 'horn', 0.48);
    } else {
      this.tone(420, 0.35, 0.12, 'sawtooth', 0);
      this.tone(420, 0.42, 0.12, 'sawtooth', 0.48);
    }
  }

  bell(n = 6) {
    for (let i = 0; i < n; i++) {
      this.tone(1150, .3, .08, 'sine', i * .42);
      this.tone(2310, .2, .03, 'sine', i * .42);
    }
  }

  beep(n = 2, f = 1000) {
    for (let i = 0; i < n; i++) this.tone(f, .12, .09, 'square', i * .2);
  }

  doors(open) { this.burst(900, .5, .08, 'bandpass', .5, .1); }
  bang(n = 3) {
    for (let i = 0; i < n; i++) {
      this.burst(700, .22, .9, 'lowpass', .7, i * .3);
      this.burst(3000, .08, .4, 'highpass', .5, i * .3);
    }
  }
  spill() { this.burst(1800, .3, .12, 'bandpass', 1.2); }
  shovel() { this.burst(1200, .18, .25, 'bandpass', .8); this.burst(300, .2, .2, 'lowpass', 1, .16); }
  valve() { this.burst(4000, 2.2, .35, 'highpass', .4); }
  thunder(delay = 1) {
    this.burst(90, 3.4, 1.1, 'lowpass', .6, delay, 'ambient');
    this.burst(260, 1.1, .5, 'lowpass', .8, delay, 'ambient');
    this.burst(70, 2.6, .7, 'lowpass', .5, delay + .9, 'ambient');
  }
  thud() { this.burst(120, .5, 1, 'lowpass', 1); }

  quiet() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const b of [this.bE, this.bBrk, this.bM, this.bC, this.bF]) {
      if (b) b.g.gain.setTargetAtTime(0, t, .18);
    }
    if (this.hSrc) this.horn(false);
    this.hiss.gn.gain.setTargetAtTime(0, t, .1);
    this.rainN.gn.gain.setTargetAtTime(0, t, .1);
    if (this.ann) { try { this.ann.s.stop(); } catch (e) {} this.ann = null; }
    if (this.voice) this.voice.stop();
  }
}