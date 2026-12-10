import * as THREE from 'three';
import { Train as BharatTrain, RAIL } from './trains.js';
import { VandeBharatTrain } from './vande-model.js';
import { buildSpec } from './consist.js';
import { buildCab, buildCoach } from './interiors.js';
import { liveSeats, loadHumans } from './humans.js';
import { TRACK_RAIL_TOP_Y } from './assets.js';
import { TRAINS } from './route.js';

export const TRAIN_SPECS = TRAINS;

export const AI_SPECS = [
  buildSpec('vande'),
  buildSpec('rajdhani'),
  buildSpec('freight'),
  buildSpec('express')
];

const RAIL_Y_OFFSET = TRACK_RAIL_TOP_Y - RAIL;

export function createAITrain(scene, atlas, presetIndex = 0) {
  const spec = AI_SPECS[presetIndex % AI_SPECS.length];
  if (spec.loco === 'vbcab') {
    const vb = new VandeBharatTrain(scene, spec, 4);
    vb.group.position.y = TRACK_RAIL_TOP_Y;
    return vb;
  }
  const t = new BharatTrain(scene, atlas, spec, { decals: true });
  t.group.position.y = RAIL_Y_OFFSET;
  return t;
}

export class Train {
  constructor(scene, atlas, routeManager, trainType = 'express') {
    this.scene = scene;
    this.atlas = atlas;
    this.route = routeManager;
    this.s = 95;
    this.trainType = trainType;
    this.bharatTrain = null;
    this.cab = null;
    this.coach = null;
    this.coachV = null;
    this.pantoLift = 0;
    this.pantoSparkTimer = 0;
    this._sparkCooldown = 0;
    this._sparkPos = new THREE.Vector3();
    this.leftDoorOpen = 0;
    this.rightDoorOpen = 0;
    this.derailed = false;
    this.derailProgress = 0;
    this.headLamp = new THREE.SpotLight(0xfff4d4, 0, 260, 0.38, 0.56, 1.0);
    this.scene.add(this.headLamp, this.headLamp.target);

    // Subtle volumetric forward beam cone for Train Lights toggle visibility in all lighting
    const beamGeo = new THREE.ConeGeometry(4.4, 28, 16, 1, true);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, -14);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.headBeamCone = new THREE.Mesh(beamGeo, beamMat);
    this.headBeamCone.visible = false;
    this.scene.add(this.headBeamCone);

    // 25kV OHE contact spark sprite + point light
    const sc = document.createElement('canvas');
    sc.width = 64; sc.height = 64;
    const sctx = sc.getContext('2d');
    const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    sg.addColorStop(0, 'rgba(255,255,255,1)');
    sg.addColorStop(0.28, 'rgba(135,225,255,0.95)');
    sg.addColorStop(0.65, 'rgba(56,189,248,0.45)');
    sg.addColorStop(1, 'rgba(56,189,248,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    const sparkTex = new THREE.CanvasTexture(sc);
    this.oheSparkSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex,
      color: 0xb8eeff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    this.oheSparkSprite.scale.set(1.5, 1.5, 1.5);
    this.oheSparkSprite.visible = false;
    this.oheSparkLight = new THREE.PointLight(0x7dd3fc, 0, 16, 2);
    this.scene.add(this.oheSparkSprite, this.oheSparkLight);

    loadHumans();
    this.rebuildConsist(trainType);
  }

  hasPantograph() {
    return this.spec ? this.spec.sound === 'electric' || this.spec.sound === 'emu' : true;
  }

  resetDerailment() {
    this.derailed = false;
    this.derailProgress = 0;
    if (this.bharatTrain && typeof this.bharatTrain.setDerailment === 'function') {
      this.bharatTrain.setDerailment(false, 0);
    }
  }

  rebuildConsist(nextType) {
    this.trainType = TRAINS[nextType] ? nextType : 'express';
    this.spec = buildSpec(this.trainType);
    this.derailed = false;
    this.derailProgress = 0;

    if (this.bharatTrain) {
      this.bharatTrain.dispose();
      this.bharatTrain = null;
    }
    this.cab = null;
    this.coach = null;
    this.coachV = null;

    if (this.trainType === 'vande') {
      this.bharatTrain = new VandeBharatTrain(this.scene, this.spec, 6);
      this.bharatTrain.group.position.y = TRACK_RAIL_TOP_Y;
    } else {
      this.bharatTrain = new BharatTrain(this.scene, this.atlas, this.spec, { decals: true });
      this.bharatTrain.group.position.y = RAIL_Y_OFFSET;
    }

    this.pantoLift = this.hasPantograph() ? 0 : 1;
    this.pantoSparkTimer = 0;
    this._sparkCooldown = 0;
    if (this.oheSparkSprite) this.oheSparkSprite.visible = false;
    if (this.oheSparkLight) this.oheSparkLight.intensity = 0;

    if (typeof this.bharatTrain.setPantoLift === 'function') {
      this.bharatTrain.setPantoLift(this.pantoLift);
    }
    this.leftDoorOpen = 0;
    this.rightDoorOpen = 0;
    if (typeof this.bharatTrain.setDoors === 'function') {
      this.bharatTrain.setDoors(0, 0);
    }

    this.cab = buildCab(this.spec.loco);
    if (this.cab && this.cab.group) {
      this.cab.group.visible = false;
      this.bharatTrain.group.add(this.cab.group);
    }

    const vList = this.bharatTrain.v;
    this.coachV = this.spec.rakeKind === 'freight'
      ? vList[vList.length - 1]
      : vList[Math.min(this.bharatTrain.coach0 + 1, vList.length - 1)];
    if (this.coachV) {
      this.coach = buildCoach(this.coachV.type, this.spec.rakeKind);
      if (this.coach) {
        this.coach.visible = false;
        this.bharatTrain.group.add(this.coach);
      }
    }

    this.bharatTrain.place(this.route, this.s, 1, () => 0, 0);
  }

  getSpec() {
    return this.spec;
  }

  getLocoObject() {
    return this.bharatTrain ? this.bharatTrain.loco : null;
  }

  getCoachObject() {
    return this.coachV ? this.coachV.m : null;
  }

  getPosition() {
    const out = new THREE.Vector3();
    if (this.bharatTrain && this.bharatTrain.loco) {
      this.bharatTrain.loco.getWorldPosition(out);
      return out;
    }
    return out.set(this.route.cx(this.s), TRACK_RAIL_TOP_Y, -this.s);
  }

  getHeadingYaw() {
    return this.bharatTrain && this.bharatTrain.loco ? this.bharatTrain.loco.rotation.y : 0;
  }

  update(dt, speedMps, state) {
    const {
      headlightOn = true,
      wiperOn = false,
      pantographUp = true,
      leftDoorsOpen = false,
      rightDoorsOpen = false,
      derailed = false,
      speedKmh = 0,
      notch = 0,
      brakePct = 0,
      emergencyBrake = false,
      maxSpeedKmh = 110,
      camMode = 'chase',
      rain = 0,
      fog = false,
      night = 0,
      inTunnel = false,
      clockStr = '09:30',
      sigAspect = 3,
      sigDistStr = '320 m',
      elapsedTime = 0,
      accel = 0
    } = state;

    const prevLift = this.pantoLift;
    const pantoTarget = pantographUp ? 1 : 0;
    const pantoStep = dt * 1.45;
    if (this.pantoLift < pantoTarget) this.pantoLift = Math.min(pantoTarget, this.pantoLift + pantoStep);
    else if (this.pantoLift > pantoTarget) this.pantoLift = Math.max(pantoTarget, this.pantoLift - pantoStep);
    if (this.bharatTrain && typeof this.bharatTrain.setPantoLift === 'function') {
      this.bharatTrain.setPantoLift(this.pantoLift);
    }

    // Detect 25kV OHE contact arc on raise/lower crossing + occasional high-speed wire flash
    if (this.hasPantograph()) {
      const crossedContact = (prevLift < 0.90 && this.pantoLift >= 0.90) || (prevLift >= 0.90 && this.pantoLift < 0.90);
      if (crossedContact) {
        this.pantoSparkTimer = 0.28;
      } else if (pantographUp && this.pantoLift > 0.96 && Math.abs(speedKmh) > 28) {
        this._sparkCooldown -= dt;
        if (this._sparkCooldown <= 0) {
          this._sparkCooldown = 2.6 + Math.random() * 5.2;
          if (Math.random() < 0.65) this.pantoSparkTimer = 0.08 + Math.random() * 0.07;
        }
      }
      if (this.pantoSparkTimer > 0) this.pantoSparkTimer = Math.max(0, this.pantoSparkTimer - dt);
    } else {
      this.pantoSparkTimer = 0;
    }

    const doorStep = dt * 2.4;
    const targetL = leftDoorsOpen ? 1 : 0;
    const targetR = rightDoorsOpen ? 1 : 0;
    if (this.leftDoorOpen < targetL) this.leftDoorOpen = Math.min(targetL, this.leftDoorOpen + doorStep);
    else if (this.leftDoorOpen > targetL) this.leftDoorOpen = Math.max(targetL, this.leftDoorOpen - doorStep);
    if (this.rightDoorOpen < targetR) this.rightDoorOpen = Math.min(targetR, this.rightDoorOpen + doorStep);
    else if (this.rightDoorOpen > targetR) this.rightDoorOpen = Math.max(targetR, this.rightDoorOpen - doorStep);
    if (this.bharatTrain && typeof this.bharatTrain.setDoors === 'function') {
      this.bharatTrain.setDoors(this.leftDoorOpen, this.rightDoorOpen);
    }

    if (derailed) {
      this.derailed = true;
      this.derailProgress = Math.min(1, this.derailProgress + dt * 0.65);
    } else if (this.derailed) {
      this.resetDerailment();
    }
    if (this.bharatTrain && typeof this.bharatTrain.setDerailment === 'function') {
      this.bharatTrain.setDerailment(this.derailed, this.derailProgress);
    }

    const arcDs = speedMps * dt;
    const sl = this.route.slope(this.s);
    const ds = arcDs / Math.hypot(1, sl);
    const maxSClamp = (this.route.totalRouteM || this.route.totalDistanceKm * 180) + 200;
    this.s = Math.max(-260, Math.min(maxSClamp, this.s + ds));

    this.bharatTrain.place(this.route, this.s, 1, () => 0, Math.abs(speedMps));
    this.bharatTrain.roll(ds);
    this.bharatTrain.setLights(headlightOn ? Math.max(night, inTunnel ? 0.95 : 0.25) : 0);

    // Position OHE contact spark at active pantograph collector head
    if (this.oheSparkSprite && this.oheSparkLight) {
      if (this.pantoSparkTimer > 0 && this.bharatTrain.pantos && this.bharatTrain.pantos.length) {
        const activeP = this.bharatTrain.pantos.find((p) => p.active) || this.bharatTrain.pantos[0];
        activeP.rig.getWorldPosition(this._sparkPos);
        this._sparkPos.y += 1.62 * Math.max(0.25, this.pantoLift);
        this.oheSparkSprite.position.copy(this._sparkPos);
        this.oheSparkLight.position.copy(this._sparkPos);
        const flicker = 0.6 + Math.random() * 0.85;
        const sc = (0.75 + Math.random() * 1.15) * (this.pantoSparkTimer > 0.14 ? 1.25 : 0.8);
        this.oheSparkSprite.scale.set(sc, sc, sc);
        this.oheSparkSprite.visible = true;
        this.oheSparkLight.intensity = 9.5 * flicker;
      } else {
        this.oheSparkSprite.visible = false;
        this.oheSparkLight.intensity = 0;
      }
    }

    const L = this.bharatTrain.loco;
    const inCab = camMode === 'cabin' && Boolean(this.cab && this.cab.group);
    const inCoach = camMode === 'coach' && Boolean(this.coach && this.coachV);

    if (this.cab && this.cab.group) {
      this.cab.group.visible = inCab;
      if (inCab) {
        this.cab.group.position.copy(L.position);
        this.cab.group.quaternion.copy(L.quaternion);
        this.cab.update(dt, {
          kmh: Math.abs(speedKmh),
          limit: maxSpeedKmh,
          notch,
          emg: emergencyBrake,
          a: accel,
          rain: inTunnel ? 0 : rain,
          fog: !inTunnel && fog,
          wipers: wiperOn || rain > 0.1,
          t: elapsedTime,
          vmax: maxSpeedKmh,
          brake: brakePct / 100,
          clock: clockStr,
          sig: sigAspect,
          sigD: sigDistStr
        });
        liveSeats(this.cab.group, elapsedTime);
      }
    }
    L.visible = !inCab;
    if (this.bharatTrain.head) {
      this.bharatTrain.head.visible = !inCab && headlightOn;
    }

    if (this.coach && this.coachV) {
      this.coach.visible = inCoach;
      this.coachV.m.visible = !inCoach;
      if (inCoach) {
        this.coach.position.copy(this.coachV.m.position);
        this.coach.quaternion.copy(this.coachV.m.quaternion);
        if (this.coach.userData.lamp) {
          this.coach.userData.lamp.intensity = (night > 0.4 || inTunnel) ? 4.5 : 0.4;
        }
        liveSeats(this.coach, elapsedTime);
      }
    }

    const lampStrength = headlightOn ? (inTunnel ? 88 : Math.max(14, night * 84 + (rain > 0.2 ? 24 : 0))) : 0;
    this.headLamp.intensity = lampStrength;
    if (lampStrength > 0.5) {
      const worldHead = new THREE.Vector3(0, 3.25, -this.bharatTrain.locoLen / 2 - 0.3);
      L.localToWorld(worldHead);
      const h = L.rotation.y;
      this.headLamp.position.copy(worldHead);
      this.headLamp.target.position.set(
        worldHead.x - Math.sin(h) * 65,
        0.7,
        worldHead.z - Math.cos(h) * 65
      );
      this.headLamp.target.updateMatrixWorld();

      if (this.headBeamCone) {
        this.headBeamCone.visible = !inCab;
        this.headBeamCone.position.copy(worldHead);
        this.headBeamCone.rotation.set(-0.04, h, 0);
        this.headBeamCone.material.opacity = inTunnel ? 0.14 : Math.max(0.035, night * 0.12 + (rain > 0.2 ? 0.05 : 0));
      }
    } else if (this.headBeamCone) {
      this.headBeamCone.visible = false;
    }
  }
}
