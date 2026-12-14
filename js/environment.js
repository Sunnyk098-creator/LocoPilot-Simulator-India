import * as THREE from 'three';
import { Batch, Quads, T, batchMat, fxPatch, rng, noise2, smooth, lerp, clamp } from './geo.js';
import { Env, WEATHER } from './sky.js';
import { ADS, adKey } from './signs.js';
import * as P from './props.js';
import { createAITrain } from './train.js';
import { HighQualityTreeLibrary } from './trees.js';
import { TRACK_START_S, TRACK_END_S } from './route.js';
import {
  createTrackMaterials,
  createPSCSleeperGeometry,
  buildSplineTrackChunk,
  pushSteelTrussBridgeIntoChunk,
  pushOHEInfrastructureIntoChunk,
  pushIndianApartmentBlock,
  pushIndianCommercialComplex,
  pushIndianVillageCompound,
  pushRailwayColonyBlock,
  pushSignalCabin,
  pushRockCluster,
  pushRockyOutcrop,
  pushTracksideShrub,
  createYardCessTexture,
  buildCurvedBoundaryWall,
  buildIndianHouseModel1,
  buildIndianHouseModel2,
  createTracksideFoliageAssets
} from './assets.js';
import {
  FLYOVER_LOCATIONS,
  addParallelHighwayToChunk,
  addHighwayJunctionToChunk,
  buildElevatedFlyover,
  HighwayTrafficManager,
  createChunkCropBatches,
  flushChunkCropBatches,
  addAgriculturalFieldsToChunk,
  pushRailwayMaintenanceShed,
  pushElectricSubstation,
  pushRiverbankAndBridgeScenery,
  pushDistantCitySkyline,
  getHighwaySideAt,
  isHighwayActiveAt
} from './world-details.js';

export const CH = 200; // 200m continuous terrain, track, OHE, highway, farm & scenery chunks
const GD = [0, 6, 15, 30, 56, 100, 170, 290, 480, 760];
const H = Math.PI / 2;

function createOrganicRuralGroundTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const r = rng(41209);

  ctx.fillStyle = '#7b9a51';
  ctx.fillRect(0, 0, S, S);

  const patches = ['#698a44', '#86a55b', '#97a05c', '#8c8a56', '#5e7e3c', '#9d9566', '#74924c', '#928562'];
  for (let i = 0; i < 560; i++) {
    ctx.fillStyle = patches[(r() * patches.length) | 0];
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(r() * S, r() * S, 12 + r() * 54, 9 + r() * 42, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.10;
  for (let i = 0; i < 7500; i++) {
    ctx.fillStyle = r() < 0.5 ? '#354524' : '#e0daa8';
    ctx.fillRect(r() * S, r() * S, 2 + r() * 2, 2 + r() * 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createUrbanGroundTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const r = rng(99107);

  ctx.fillStyle = '#8e8679';
  ctx.fillRect(0, 0, S, S);

  const patches = ['#7e786c', '#999184', '#767a6d', '#867f72', '#a1998b', '#727e5e', '#7c7467'];
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = patches[(r() * patches.length) | 0];
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(r() * S, r() * S, 10 + r() * 40, 8 + r() * 34, r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 7500; i++) {
    ctx.fillStyle = r() < 0.5 ? '#423d36' : '#d2cabd';
    ctx.fillRect(r() * S, r() * S, 2, 2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class EnvironmentManager {
  constructor(scene, camera, renderer, routeManager, atlas, initialSettings = null) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.route = routeManager;
    this.atlas = atlas;

    this.chunks = new Map();
    this.ahead = 2400;
    this.behind = 450;

    // Live configurable graphics & environment states
    this.realtimeShadows = initialSettings ? initialSettings.realtimeShadows : true;
    this.shadowQuality = initialSettings ? initialSettings.shadowQuality : 'medium';
    this.environmentDetail = initialSettings ? initialSettings.environmentDetail : 'medium';
    this.vegetationDensity = initialSettings ? initialSettings.vegetationDensity : 'medium';

    this.env = new Env(scene, camera, renderer);
    this.weatherOrder = ['fair', 'clear', 'cloudy', 'mist', 'rain'];
    this.weatherIdx = 1; // keep the manual weather cycle aligned with the clear startup preset
    this.env.setWeather('clear', true);
    this.env.peaks = 0.42;
    this.dayNightCycle = initialSettings ? initialSettings.dayNightCycle !== false : true;
    this.dayNightSpeed = initialSettings?.dayNightSpeed || 'normal';
    this.timeOfDayPreset = initialSettings?.timeOfDayPreset || 'auto';
    this._lastTimePreset = this.timeOfDayPreset;
    this.hour = this._presetToHour(this.timeOfDayPreset, 8.0);
    this._crossingClock = 0;

    this.treeLib = new HighQualityTreeLibrary();
    this.foliageAssets = createTracksideFoliageAssets();
    this._instDummy = new THREE.Object3D();
    this._instCol = new THREE.Color();

    this.trackMats = createTrackMaterials();
    this.sleeperGeo = createPSCSleeperGeometry();
    this.ruralGroundMat = fxPatch(new THREE.MeshLambertMaterial({
      map: createOrganicRuralGroundTexture(),
      vertexColors: true
    }));
    this.urbanGroundMat = fxPatch(new THREE.MeshLambertMaterial({
      map: createUrbanGroundTexture(),
      vertexColors: true
    }));
    this.cessMat = new THREE.MeshStandardMaterial({
      map: createYardCessTexture(),
      roughness: 0.94,
      metalness: 0.0
    });
    // Restored River Water Material (MeshLambertMaterial + fxPatch water shader for waves & reflections!)
    this.waterMat = fxPatch(new THREE.MeshLambertMaterial({
      color: 0xffffff,
      vertexColors: true
    }), { water: 1 });

    // Plain Lambert fallback: swapped in automatically if the patched water shader ever fails to compile on a device
    this.waterSafeMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    this.waterShaderFailed = false;
    if (renderer && renderer.debug) {
      const prevHook = renderer.debug.onShaderError;
      renderer.debug.onShaderError = (gl, program, glVs, glFs) => {
        try {
          const src = glFs ? gl.getShaderSource(glFs) : '';
          if (src && src.indexOf('sunSpec') >= 0) this.useSafeWater();
        } catch (e) { /* ignore */ }
        if (typeof prevHook === 'function') prevHook(gl, program, glVs, glFs);
      };
    }

    this.house1Proto = buildIndianHouseModel1();
    this.house2Proto = buildIndianHouseModel2();
    [this.house1Proto, this.house2Proto].forEach((proto) => {
      proto.traverse((o) => {
        if (o.isMesh) {
          o.userData.sharedProto = true;
          o.castShadow = this.realtimeShadows;
          o.receiveShadow = true;
        }
      });
    });

    this.tunnelsGroup = new THREE.Group();
    this.crossingsGroup = new THREE.Group();
    this.flyoversGroup = new THREE.Group();
    this.scene.add(this.tunnelsGroup, this.crossingsGroup, this.flyoversGroup);

    this.initTunnels();
    this.initLevelCrossings();
    this.initElevatedFlyovers();
    this.traffic = new HighwayTrafficManager(scene, routeManager);
    this.initAIPassingTrains();

    if (initialSettings) {
      this.applySettings(initialSettings, false);
    }

    this.updateChunks(95, 99);
  }

  _presetToHour(preset, fallback = 8.0) {
    switch (preset) {
      case 'morning': return 8.0;
      case 'noon': return 13.0;
      case 'evening': return 17.9;
      case 'night': return 21.6;
      default: return fallback;
    }
  }

  _disposeGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop();
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
  }

  rebuildForRoute(trainS = 95) {
    const keys = Array.from(this.chunks.keys());
    for (const k of keys) this.dropChunk(k);
    this._disposeGroup(this.tunnelsGroup);
    this._disposeGroup(this.crossingsGroup);
    this._disposeGroup(this.flyoversGroup);
    this.initTunnels();
    this.initLevelCrossings();
    this.initElevatedFlyovers();
    if (this.aiTrains) {
      for (let i = 0; i < this.aiTrains.length; i++) {
        this.respawnAI(i, trainS, true);
      }
    }
    this.updateChunks(trainS, 99);
  }

  useSafeWater() {
    if (this.waterShaderFailed) return;
    this.waterShaderFailed = true;
    console.warn('[Bharat Express] Water shader failed to compile - using plain water material.');
    this.waterMat = this.waterSafeMat;
    for (const grp of this.chunks.values()) {
      grp.traverse((o) => { if (o.isMesh && o.userData.isWater) o.material = this.waterSafeMat; });
    }
  }

  cycleWeather() {
    this.weatherIdx = (this.weatherIdx + 1) % this.weatherOrder.length;
    const name = this.weatherOrder[this.weatherIdx];
    this.env.setWeather(name, false);
    return WEATHER[name];
  }

  setShadowQuality(level) {
    this.shadowQuality = level;
    this.realtimeShadows = level !== 'low';
    this.env.setShadowConfig(this.realtimeShadows, level);
    this.ahead = level === 'low' ? 1800 : 2400;
    this.syncLiveShadows();
    this._shadowKey = null;
  }

  /**
   * Applies ALL real-time Graphics, Shadow, Sunlight, Water, Environment & Vegetation settings IMMEDIATELY
   * without reloading the page or resetting train/route/camera state!
   */
  applySettings(settings, rebuildIfNeeded = true) {
    const prevEnv = this.environmentDetail;
    const prevVeg = this.vegetationDensity;

    this.realtimeShadows = Boolean(settings.realtimeShadows);
    this.shadowQuality = settings.shadowQuality || 'medium';
    this.environmentDetail = settings.environmentDetail || 'medium';
    this.vegetationDensity = settings.vegetationDensity || 'medium';
    if (typeof settings.dayNightCycle === 'boolean') this.dayNightCycle = settings.dayNightCycle;
    if (settings.dayNightSpeed) this.dayNightSpeed = settings.dayNightSpeed;
    if (settings.timeOfDayPreset) {
      this.timeOfDayPreset = settings.timeOfDayPreset;
      if (this.timeOfDayPreset !== this._lastTimePreset && this.timeOfDayPreset !== 'auto') {
        this.hour = this._presetToHour(this.timeOfDayPreset, this.hour);
      } else if (!this.dayNightCycle && this.timeOfDayPreset !== 'auto') {
        this.hour = this._presetToHour(this.timeOfDayPreset, this.hour);
      }
      this._lastTimePreset = this.timeOfDayPreset;
    }

    this.env.setShadowConfig(this.realtimeShadows, this.shadowQuality);
    this.env.setSunlightConfig(settings.sunlightEnabled, settings.sunlightQuality);
    this.env.setWaterConfig(settings.waterWaves, settings.waterReflections);

    const baseAhead = settings.graphicsQuality === 'low' ? 1800 : settings.graphicsQuality === 'high' ? 2600 : 2400;
    this.ahead = this.environmentDetail === 'low' ? Math.min(baseAhead, 1900) : baseAhead;

    this.syncLiveShadows();
    this._shadowKey = null;
    if (this.traffic) {
      this.traffic.setShadows(this.realtimeShadows);
      this.traffic.setDetailLevel(this.environmentDetail);
    }

    // If environment detail or vegetation density changed while playing, refresh nearby chunks seamlessly!
    if (rebuildIfNeeded && (prevEnv !== this.environmentDetail || prevVeg !== this.vegetationDensity)) {
      const keys = Array.from(this.chunks.keys());
      for (const k of keys) this.dropChunk(k);
    }
  }

  syncLiveShadows(trainS = 95) {
    const castMain = this.realtimeShadows;
    const castTrees = this.realtimeShadows && this.shadowQuality !== 'low';
    for (const [idx, grp] of this.chunks.entries()) {
      const chunkMidS = (idx + 0.5) * CH;
      const nearCam = Math.abs(chunkMidS - trainS) < 300;
      grp.userData.hasShadow = nearCam && castMain;
      grp.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData.isTreeLayer) {
          o.castShadow = nearCam && castTrees && (Boolean(o.userData.isWood) || o.userData.isLeaf === true);
        } else if (o.userData.isFoliageShadow) {
          o.castShadow = nearCam && castTrees;
        } else if (o.userData.isBatchWorld || o.userData.isHouseClone) {
          o.castShadow = nearCam && castMain;
        }
      });
    }
    if (this.flyoverMeshes) {
      for (const f of this.flyoverMeshes) {
        const nearFly = castMain && Math.abs(f.userData.s - trainS) < 320;
        f.traverse((o) => { if (o.isMesh) o.castShadow = nearFly; });
      }
    }
  }

  initElevatedFlyovers() {
    this.flyoverMeshes = [];
    const routeMaxS = (this.route.totalRouteM || 130000) - 600;
    for (let i = 0; i < FLYOVER_LOCATIONS.length; i++) {
      const loc = FLYOVER_LOCATIONS[i];
      if (loc.s > routeMaxS) continue;
      if (this.route.getStationNear(loc.s, 230) || this.route.getBridgeAt(loc.s, 140) || this.route.getTunnelAt(loc.s, 140)) {
        continue;
      }
      const fly = buildElevatedFlyover(this.route, loc.s);
      this.flyoversGroup.add(fly);
      this.flyoverMeshes.push(fly);
    }
  }

  sampleGroundHeight(lat, s, leftBound, rightBound) {
    let riverFactor = 0;
    let riverDepth = -11.0;
    for (let i = 0; i < this.route.bridges.length; i++) {
      const br = this.route.bridges[i];
      if (s > br.s0 - 55 && s < br.s1 + 55) {
        const v = smooth(br.s0 - 40, br.s0 + 18, s) * (1 - smooth(br.s1 - 18, br.s1 + 40, s));
        if (v > riverFactor) {
          riverFactor = v;
          riverDepth = br.depth;
        }
      }
    }

    let tunnelFactor = 0;
    for (let i = 0; i < this.route.tunnels.length; i++) {
      const tz = this.route.tunnels[i];
      if (s > tz.s0 - 150 && s < tz.s1 + 150) {
        const v = smooth(tz.s0 - 140, tz.s0 + 10, s) * (1 - smooth(tz.s1 - 10, tz.s1 + 140, s));
        if (v > tunnelFactor) tunnelFactor = v;
      }
    }

    const d = lat < leftBound ? leftBound - lat : lat > rightBound ? lat - rightBound : 0;
    let h = -0.02;
    let rockiness = 0;
    let dirtiness = 0;

    if (d > 0) {
      const urb = this.route.getUrbanFactor(s);
      const biome = this.route.getBiomeAt(s);
      const x = this.route.cx(s) + lat;

      const embDrop = -0.85 * smooth(0, 7, d) * (1 - smooth(12, 34, d)) * (1 - urb * 0.8);
      const f1 = noise2(x / 310 + 3.1, s / 310 + 1.7);
      const f2 = noise2(x / 135 + 11.4, s / 135 - 4.2);
      const f3 = noise2(x / 52 - 6.7, s / 52 + 8.9);
      const ridge = 1.0 - Math.abs(noise2(x / 220 + 19.0, s / 220 + 5.0) * 2.0 - 1.0);

      const nearMask = smooth(14, 95, d) * (1 - urb * 0.78);
      const smallHills = Math.pow(Math.max(0, f2 * 0.72 + f3 * 0.35 - 0.14), 1.35) * biome.nearHill * nearMask;

      const farMask = smooth(55, 420, d) * (1 - urb * 0.52);
      const mountainShape = Math.pow(Math.max(0, f1 * 0.62 + ridge * 0.44 + f2 * 0.22 - 0.18), 1.45);
      const largeMountains = mountainShape * biome.hillH * farMask;

      const gentleRoll = (f2 - 0.42) * 4.2 * smooth(4, 26, d) * (1 - urb * 0.7);
      h += embDrop + gentleRoll + smallHills + largeMountains;

      if (tunnelFactor > 0) {
        h = lerp(h, 11.5 + Math.min(d, 55) * 0.48 + smooth(40, 260, d) * 32.0 + (f3 - 0.5) * 5.0, tunnelFactor);
      }
      rockiness = clamp(((h - 12) / 45) * (0.45 + biome.rocky * 0.85) + (ridge > 0.72 && h > 8 ? 0.38 : 0), 0, 1);
      const soilNoise = noise2(x / 72 + 4.3, s / 72 - 9.1);
      dirtiness = clamp((soilNoise - 0.56) * 2.6 * (1 - rockiness) * smooth(3, 18, d), 0, 0.85);
    }

    if (riverFactor > 0) {
      h = lerp(h, riverDepth, riverFactor);
      rockiness = 0;
      dirtiness = 0;
    }

    return { y: h, riverFactor, rockiness, dirtiness };
  }

  isClearOfCorridor(worldX, s, minRadius) {
    const R = this.route;
    for (let ds = -20; ds <= 20; ds += 10) {
      const sc = s + ds;
      const cx = R.cx(sc);
      const [fl, fr] = R.getCorridorBounds(sc);
      if (worldX > cx + fl - minRadius && worldX < cx + fr + minRadius) {
        return false;
      }
    }
    return true;
  }

  // Realistic manned Indian Railway Level Crossings (Phatak) with side road barriers, stop lines, chowki & queued traffic.
  initLevelCrossings() {
    this.levelCrossings = [];
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x3f4348 });
    const edgeMat = new THREE.MeshLambertMaterial({ color: 0xc9c6bc });
    const postMat = new THREE.MeshLambertMaterial({ color: 0xd9dce1 });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf5c518 });
    const A = this.atlas.r;

    const routeEndM = (this.route.totalRouteM || 130000) - 1800;
    const candidates = [];
    for (let s = 3200; s < routeEndM; s += 7800) {
      if (this.route.getStationNear(s, 720) || this.route.getBridgeAt(s, 320) || this.route.getTunnelAt(s, 320)) continue;
      candidates.push(s);
    }

    candidates.forEach((s, index) => {
      const x = this.route.cx(s);
      const y = 0.04;
      const z = -s;
      const [fl, fr] = this.route.getCorridorBounds(s);
      const midX = (fl + fr) * 0.5;
      const roadLenX = Math.max(76, (fr - fl) + 56);

      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.rotation.y = Math.atan2(-this.route.slope(s), 1);
      group.userData.s = s;

      // Cross-road apron & shoulder kerbs (never covers rails)
      const road = new THREE.Mesh(new THREE.BoxGeometry(roadLenX, 0.14, 9.6), roadMat);
      road.position.set(midX, 0.0, 0);
      road.receiveShadow = true;
      group.add(road);

      const edge = new THREE.Mesh(new THREE.BoxGeometry(roadLenX, 0.08, 10.6), edgeMat);
      edge.position.set(midX, -0.05, 0);
      group.add(edge);

      // Painted road centerline & white STOP markings safely outside left/right gates
      const centerDash = new THREE.Mesh(new THREE.BoxGeometry(roadLenX - 4, 0.02, 0.16), yellowMat);
      centerDash.position.set(midX, 0.08, 0);
      group.add(centerDash);

      const leftStopLine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 8.8), whiteMat);
      leftStopLine.position.set(fl - 3.0, 0.08, 0);
      const rightStopLine = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 8.8), whiteMat);
      rightStopLine.position.set(fr + 3.0, 0.08, 0);
      group.add(leftStopLine, rightStopLine);

      // Track-level rubber/concrete crossing check planks between rails
      for (const tx of [0, 5.2, 10.4, 15.6]) {
        const apron = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 9.2), roadMat);
        apron.position.set(tx, 0.05, 0);
        group.add(apron);
      }

      // Moving barrier gates positioned cleanly outside [fl, fr] blocking the ROAD along Z (zero rail overlap!)
      const arms = [];
      const lamps = [];
      [
        { gx: fl - 1.6, gz: -5.4, dirZ: 1, openRot: -1.26 },
        { gx: fr + 1.6, gz: 5.4, dirZ: -1, openRot: 1.26 }
      ].forEach((cfg, sideIndex) => {
        const pivot = new THREE.Group();
        pivot.position.set(cfg.gx, 1.12, cfg.gz);

        const arm = new THREE.Group();
        const armLength = 10.8;
        const segmentCount = 8;
        const segLen = armLength / segmentCount;
        for (let seg = 0; seg < segmentCount; seg++) {
          const mat = seg % 2 ? whiteMat : redMat;
          const part = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, segLen), mat);
          part.position.z = cfg.dirZ * (seg + 0.5) * segLen;
          part.castShadow = true;
          arm.add(part);
        }
        arm.rotation.x = cfg.openRot;
        pivot.add(arm);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.32, 0.40), postMat);
        post.position.y = -0.56;
        pivot.add(post);

        const lampMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampMat);
        lamp.position.set(0, 0.78, 0);
        pivot.add(lamp);

        group.add(pivot);
        arms.push({ pivot, arm, sideIndex, openRot: cfg.openRot });
        lamps.push(lampMat);
      });

      // Manned Gatekeeper Chowki, Warning Signs, Gatekeeper & Queued Indian Vehicles safely outside gates
      const b = new Batch();
      const q = new Quads();
      pushSignalCabin(b, q, A, fl - 5.2, 0.02, 8.6, H, (index % 2) === 0);
      P.person(b, fl - 2.9, 0.06, 5.2, H, { seed: 400 + index * 17, kind: 'sm', fixed: 1 });

      // Red/White STOP Railway Crossing boards facing road approaches
      b.box(fl - 2.6, 0, -5.8, 0.12, 2.7, 0.12, 0x475569);
      q.quad(fl - 2.6, 2.35, -5.8, 1.65, 0.65, -H, A.lc);
      b.box(fr + 2.6, 0, 5.8, 0.12, 2.7, 0.12, 0x475569);
      q.quad(fr + 2.6, 2.35, 5.8, 1.65, 0.65, H, A.lc);

      // Queued vehicles waiting safely behind STOP lines
      const leftKinds = ['truck', 'car', 'auto'];
      const rightKinds = ['bus', 'auto', 'tractor'];
      P.vehicle(b, q, A, leftKinds[index % leftKinds.length], fl - 8.8, 0.08, 2.3, -H, 101 + index * 13);
      P.vehicle(b, q, A, leftKinds[(index + 1) % leftKinds.length], fl - 17.5, 0.08, 2.1, -H, 203 + index * 19);
      P.vehicle(b, q, A, rightKinds[index % rightKinds.length], fr + 9.2, 0.08, -2.3, H, 307 + index * 23);
      P.vehicle(b, q, A, rightKinds[(index + 2) % rightKinds.length], fr + 19.5, 0.08, -2.1, H, 409 + index * 29);

      if (b.count) group.add(b.mesh(batchMat));
      if (q.count) group.add(q.mesh(this.atlas.mat));

      this.crossingsGroup.add(group);
      this.levelCrossings.push({ id: `LC-${index + 1}`, group, s, arms, lamps, index });
    });
  }

  getUpcomingCrossing(trainS) {
    if (!this.levelCrossings || !this.levelCrossings.length) return null;
    let nearest = null;
    let minDist = Infinity;
    for (let i = 0; i < this.levelCrossings.length; i++) {
      const c = this.levelCrossings[i];
      const dist = c.s - trainS;
      if (dist >= -15 && dist < minDist) {
        minDist = dist;
        nearest = c;
      }
    }
    if (!nearest) return null;
    return {
      id: nearest.id,
      index: nearest.index,
      s: nearest.s,
      distanceMeters: Math.max(0, Math.round(minDist))
    };
  }

  updateLevelCrossings(trainS, dt = 0.016) {
    if (!this.levelCrossings) return;
    this._crossingClock += dt;
    const flash = Math.sin(this._crossingClock * 9.5) > 0;

    for (const crossing of this.levelCrossings) {
      const delta = crossing.s - trainS;
      const absDist = Math.abs(delta);
      crossing.group.visible = absDist < 2600;
      if (!crossing.group.visible) continue;

      const closing = delta > -110 && delta < 680;
      const lerpStep = Math.min(1, dt * 4.5);
      crossing.arms.forEach(({ arm, openRot }) => {
        const target = closing ? 0 : openRot;
        arm.rotation.x += (target - arm.rotation.x) * lerpStep;
      });
      if (crossing.lamps) {
        crossing.lamps.forEach((mat, idx) => {
          const lit = closing ? (idx % 2 === 0 ? flash : !flash) : false;
          mat.color.setHex(lit ? 0xff3b30 : 0x4b1111);
        });
      }
    }
  }

  initTunnels() {
    const centerOff = 7.8;
    const outerR = 14.5;
    const innerR = 12.8;

    const hillMat = new THREE.MeshLambertMaterial({ color: 0x628c4e, flatShading: true });
    const portalMat = new THREE.MeshLambertMaterial({ color: 0x9b9488 });
    const liningMat = new THREE.MeshLambertMaterial({ color: 0x222933, side: THREE.DoubleSide });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });

    const archShape = new THREE.Shape();
    archShape.absarc(0, 0, outerR, 0, Math.PI, false);
    archShape.lineTo(-outerR, -0.5);
    archShape.lineTo(outerR, -0.5);
    archShape.closePath();

    const holePath = new THREE.Path();
    holePath.absarc(0, 0, innerR, 0, Math.PI, false);
    holePath.lineTo(-innerR, -0.5);
    holePath.lineTo(innerR, -0.5);
    holePath.closePath();
    archShape.holes.push(holePath);

    const portalGeo = new THREE.ExtrudeGeometry(archShape, { depth: 3.0, bevelEnabled: false });
    portalGeo.translate(0, 0, -1.5);

    const barrelShape = new THREE.Shape();
    barrelShape.absarc(0, 0, innerR + 0.5, 0, Math.PI, false);
    barrelShape.absarc(0, 0, innerR, Math.PI, 0, true);
    barrelShape.closePath();

    const tunnelLen = 170;
    const barrelGeo = new THREE.ExtrudeGeometry(barrelShape, { depth: tunnelLen, bevelEnabled: false });
    barrelGeo.translate(0, 0, -tunnelLen / 2);

    const coverShape = new THREE.Shape();
    coverShape.moveTo(-48, -0.5);
    coverShape.lineTo(-24, 18);
    coverShape.lineTo(-9, 29);
    coverShape.lineTo(9, 30);
    coverShape.lineTo(26, 19);
    coverShape.lineTo(48, -0.5);
    coverShape.closePath();

    const coverHole = new THREE.Path();
    coverHole.absarc(0, 0, innerR + 0.35, 0, Math.PI, false);
    coverHole.lineTo(-innerR - 0.35, -0.5);
    coverHole.lineTo(innerR + 0.35, -0.5);
    coverHole.closePath();
    coverShape.holes.push(coverHole);

    const coverGeo = new THREE.ExtrudeGeometry(coverShape, { depth: tunnelLen - 4, bevelEnabled: false });
    coverGeo.translate(0, 0, -(tunnelLen - 4) / 2);

    this.tunnelMeshes = [];
    this.route.tunnels.forEach((tz) => {
      const grp = new THREE.Group();
      grp.position.set(this.route.cx(tz.centerS) + centerOff, 0, -tz.centerS);
      grp.rotation.y = Math.atan2(-this.route.slope(tz.centerS), 1);
      grp.userData.s = tz.centerS;

      grp.add(new THREE.Mesh(coverGeo, hillMat));
      grp.add(new THREE.Mesh(barrelGeo, liningMat));

      [-tunnelLen / 2, tunnelLen / 2].forEach((pz) => {
        const portal = new THREE.Mesh(portalGeo, portalMat);
        portal.position.set(0, 0, pz);
        grp.add(portal);
      });

      for (let lz = -tunnelLen / 2 + 16; lz <= tunnelLen / 2 - 16; lz += 26) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.6), lampMat);
        lamp.position.set(0, innerR - 0.35, lz);
        grp.add(lamp);
      }

      this.tunnelsGroup.add(grp);
      this.tunnelMeshes.push(grp);
    });
  }

  // ---- AI traffic: controlled-random spawning on the oncoming tracks (M2 / M3 / M4; M1 is the player's track) ----
  initAIPassingTrains() {
    this.aiTrackDefs = [
      { id: 'M2', fn: () => 5.2 },
      { id: 'M3', fn: (s) => this.route.getM3Offset(s) },
      { id: 'M4', fn: (s) => this.route.getM4Offset(s) }
    ];
    this.aiTrains = [
      { train: createAITrain(this.scene, this.atlas, 0), s: 0, speedMps: 34, baseSpeed: 34, track: null, latFn: () => 5.2, passedSfx: false, active: false, shown: true },
      { train: createAITrain(this.scene, this.atlas, 2), s: 0, speedMps: 22, baseSpeed: 22, track: null, latFn: () => 5.2, passedSfx: false, active: false, shown: true }
    ];
    for (let i = 0; i < this.aiTrains.length; i++) this.respawnAI(i, 95, true);
  }

  // true when s lies in a station approach / platform / departure zone (AI never pops into existence there)
  _inStationZone(s, pad = 120) {
    const R = this.route;
    for (let i = 0; i < R.stations.length; i++) {
      const st = R.stations[i];
      if (s > st.approachStartS - pad && s < st.exitEndS + pad) return true;
    }
    return false;
  }

  // does track `id` physically exist at s? (M3/M4 merge away at small stations)
  _aiTrackExists(id, s) {
    if (id === 'M2') return true;
    const trks = this.route.getTracksInRange(s - 5, s + 5);
    for (let i = 0; i < trks.length; i++) {
      const tk = trks[i];
      if (tk.id.indexOf(id) === 0 && s >= tk.s0 && s <= tk.s1) return true;
    }
    return false;
  }

  respawnAI(i, trainS, initial = false) {
    const ai = this.aiTrains[i];
    const lo = initial ? 650 : 1700;
    const span = initial ? 2300 : 2200;
    const maxS = Math.min(TRACK_END_S, (this.route.totalRouteM || 130000) + 3200) - 300;
    let best = null;
    for (let attempt = 0; attempt < 24 && !best; attempt++) {
      const s = trainS + lo + Math.random() * span;
      if (s > maxS) continue;
      if (this._inStationZone(s)) continue;
      // random eligible track (never the player's M1)
      const order = [0, 1, 2].sort(() => Math.random() - 0.5);
      for (const ti of order) {
        const def = this.aiTrackDefs[ti];
        if (!this._aiTrackExists(def.id, s)) continue;
        let clash = false;
        for (let j = 0; j < this.aiTrains.length; j++) {
          if (j === i) continue;
          const o = this.aiTrains[j];
          if (!o.active) continue;
          // other AI trains: keep >= 600 m apart overall, and never on the same track within 1200 m
          const d = Math.abs(o.s - s);
          if (d < 600 || (o.track === def.id && d < 1200)) { clash = true; break; }
        }
        if (clash) continue;
        best = { s, def };
        break;
      }
    }
    if (!best) {
      // no eligible slot ahead (end of line or crowded): park this AI train out of play until the next respawn check
      ai.active = false;
      ai.s = trainS + 9000;
      ai.train.group.visible = false;
      ai.shown = false;
      return;
    }
    ai.active = true;
    ai.s = best.s;
    ai.track = best.def.id;
    ai.latFn = best.def.fn;
    ai.speedMps = ai.baseSpeed * (0.82 + Math.random() * 0.36);
    ai.passedSfx = false;
    ai.shown = true;
    ai.train.group.visible = true;
    ai.train.place(this.route, ai.s, -1, ai.latFn, ai.speedMps);
    ai.train.setLights(this.env.night);
  }

  updateAITrains(dt, trainS, speedMps, onAITrainPass) {
    const n = this.aiTrains.length;
    for (let i = 0; i < n; i++) {
      const ai = this.aiTrains[i];
      if (!ai.active) {
        // inactive slot: retry spawning every few seconds
        ai.retry = (ai.retry || 0) - dt;
        if (ai.retry <= 0) { ai.retry = 4; this.respawnAI(i, trainS, false); }
        continue;
      }
      // never run into a slower AI train ahead of us on the same line (they all move toward decreasing s)
      let v = ai.speedMps;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const o = this.aiTrains[j];
        if (!o.active) continue;
        const gap = ai.s - o.s;           // o is ahead of ai when gap > 0 (smaller s)
        if (gap > 0 && gap < 300 && Math.abs(ai.latFn(ai.s) - o.latFn(o.s)) < 3.2) v = Math.min(v, o.speedMps * 0.97);
      }
      ai.s -= v * dt;
      if (!ai.passedSfx && ai.s > trainS && ai.s - trainS < (Math.abs(speedMps) + ai.speedMps) * 4.2) {
        ai.passedSfx = true;
        if (typeof onAITrainPass === 'function') onAITrainPass();
      }
      if (ai.s < trainS - 450) {
        this.respawnAI(i, trainS, false);
        continue;
      }
      // far-away trains are hidden and not re-posed (identical look once they come into range)
      const dist = Math.abs(ai.s - trainS);
      const visible = dist < 2600;
      if (visible !== ai.shown) { ai.shown = visible; ai.train.group.visible = visible; }
      if (visible) {
        ai.train.place(this.route, ai.s, -1, ai.latFn, v);
        ai.train.setLights(this.env.night);
      }
    }
  }

  buildChunk(idx) {
    const R = this.route;
    const c0 = idx * CH;
    const c1 = c0 + CH;
    const mid = (c0 + c1) * 0.5;
    const g = new THREE.Group();
    const r = rng(Math.abs(idx * 7919 + 137));
    ADS.region = 'delhi';
    const urbMid = R.getUrbanFactor(mid);
    const biome = R.getBiomeAt(mid);

    const vegScale = this.vegetationDensity === 'high' ? 1.45 : this.vegetationDensity === 'low' ? 0.55 : 1.0;
    const envScale = this.environmentDetail === 'high' ? 1.35 : this.environmentDetail === 'low' ? 0.60 : 1.0;

    // 1. REALISTIC MULTI-BIOME CONFORMING TERRAIN MESH
    {
      const N = 14;
      const nc = GD.length * 2;
      const pos = [], uv = [], col = [], ix = [];
      for (let i = 0; i <= N; i++) {
        const s = c0 + (i / N) * CH;
        const cx = R.cx(s);
        const [fl, fr] = R.getCorridorBounds(s);
        for (let k = 0; k < nc; k++) {
          const lat = k < GD.length ? (fl - GD[GD.length - 1 - k]) : (fr + GD[k - GD.length]);
          const x = cx + lat;
          const samp = this.sampleGroundHeight(lat, s, fl, fr);
          pos.push(x, samp.y, -s);
          uv.push(x / 38, s / 38);

          const isCess = (k === GD.length - 1 || k === GD.length);
          const macroN = noise2(x / 230 + 7.1, s / 230 - 3.4);
          const patchN = noise2(x / 68 - 5.2, s / 68 + 9.7);
          if (samp.riverFactor > 0.04) {
            // Natural sandy river silt / alluvial bank beneath restored water surface
            col.push(0.94, 0.83, 0.65);
          } else if (isCess) {
            col.push(0.84, 0.80, 0.74);
          } else if (samp.rockiness > 0.05) {
            const rk = samp.rockiness;
            col.push(lerp(1.0, 0.84, rk), lerp(1.0, 0.76, rk), lerp(1.0, 0.70, rk));
          } else if (samp.dirtiness > 0.06) {
            const dtVal = samp.dirtiness;
            col.push(lerp(1.0, 1.08, dtVal), lerp(1.0, 0.94, dtVal), lerp(1.0, 0.76, dtVal));
          } else {
            // Multi-scale natural Indian countryside variation (lush meadows, golden harvest tones & fertile loam)
            const elevTint = clamp(samp.y / 45, 0, 0.25);
            const warm = clamp((macroN - 0.42) * 1.4, -0.14, 0.22);
            const shade = (patchN - 0.5) * 0.16;
            col.push(
              clamp(1.0 + warm * 0.55 + shade - elevTint * 0.10, 0.72, 1.24),
              clamp(1.0 + warm * 0.12 + shade + elevTint * 0.05, 0.74, 1.20),
              clamp(1.0 - warm * 0.45 + shade - elevTint * 0.10, 0.68, 1.16)
            );
          }
          // Regional biome palette tint (subtle, bounded to keep the world naturally bright).
          const biomeTint = biome.tint || [1, 1, 1];
          const colorAt = col.length - 3;
          col[colorAt] = clamp(col[colorAt] * biomeTint[0], 0.68, 1.30);
          col[colorAt + 1] = clamp(col[colorAt + 1] * biomeTint[1], 0.68, 1.30);
          col[colorAt + 2] = clamp(col[colorAt + 2] * biomeTint[2], 0.68, 1.30);
        }
      }
      for (let i = 0; i < N; i++) {
        for (let k = 0; k < nc - 1; k++) {
          const a = i * nc + k, b2 = a + 1, c = a + nc, d = c + 1;
          ix.push(a, b2, c, b2, d, c);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(ix);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, urbMid > 0.48 ? this.urbanGroundMat : this.ruralGroundMat);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      g.add(mesh);
    }

    // 1b. CRISP INTER-TRACK GRAVEL & BALLAST CESS CORRIDOR RIBBON
    {
      const step = 10;
      const cPos = [], cUv = [], cIdx = [];
      let prevRow = -1;
      for (let s = c0; s <= c1 + 0.1; s += step) {
        const sc = Math.min(c1, s);
        if (R.getBridgeAt(sc, 4)) {
          prevRow = -1;
          continue;
        }
        const cx = R.cx(sc);
        const [fl, fr] = R.getCorridorBounds(sc);
        const xL = cx + fl;
        const xR = cx + fr;
        const row = cPos.length / 3;
        cPos.push(xL, 0.012, -sc, xR, 0.012, -sc);
        cUv.push(xL / 7.5, sc / 7.5, xR / 7.5, sc / 7.5);
        if (prevRow >= 0) {
          cIdx.push(prevRow, prevRow + 1, row + 1, prevRow, row + 1, row);
        }
        prevRow = row;
      }
      if (cIdx.length > 0) {
        const cGeo = new THREE.BufferGeometry();
        cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
        cGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
        cGeo.setIndex(cIdx);
        cGeo.computeVertexNormals();
        cGeo.computeBoundingSphere();
        const cMesh = new THREE.Mesh(cGeo, this.cessMat);
        cMesh.receiveShadow = true;
        cMesh.frustumCulled = false;
        cMesh.matrixAutoUpdate = false;
        g.add(cMesh);
      }
    }

    // 2. RESTORED RIVER WATER SURFACE (Yamuna & all 6 rivers — animated waves + optional reflections!)
    for (let bi = 0; bi < R.bridges.length; bi++) {
      const br = R.bridges[bi];
      if (br.s1 + 50 > c0 && br.s0 - 50 < c1) {
        const a = Math.max(br.s0 - 45, c0);
        const b2 = Math.min(br.s1 + 45, c1);
        if (b2 > a + 0.5) {
          const segZ = Math.max(4, Math.min(10, Math.round((b2 - a) / 18)));
          const wGeo = new THREE.PlaneGeometry(2200, b2 - a, 24, segZ)
            .rotateX(-H)
            .translate(R.cx(mid), br.waterY, -(a + b2) * 0.5);
          const cc = new THREE.Color(br.waterCol);
          const vCount = wGeo.attributes.position.count;
          const cols = new Float32Array(vCount * 3);
          for (let k = 0; k < vCount; k++) {
            cols[k * 3] = cc.r;
            cols[k * 3 + 1] = cc.g;
            cols[k * 3 + 2] = cc.b;
          }
          wGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          const wMesh = new THREE.Mesh(wGeo, this.waterMat);
          wMesh.userData.isWater = true;
          wMesh.renderOrder = 1;
          wMesh.receiveShadow = true;
          wMesh.frustumCulled = false;
          wMesh.matrixAutoUpdate = false;
          g.add(wMesh);
        }
      }
    }

    // 3. Continuous Curved & Merging Spline Track Corridor
    const tracks = R.getTracksInRange(c0, c1);
    if (tracks.length > 0) {
      const trackChunk = buildSplineTrackChunk(R, tracks, c0, c1, this.trackMats, this.sleeperGeo, true);
      g.add(trackChunk);
    }

    // 4. Batched Static Geometry: Steel Bridges + 3D 25kV OHE + Highways + Agricultural Fields + Buildings + Riverbanks
    const b = new Batch();
    const q = new Quads();
    const A = this.atlas.r;
    const inTunnel = Boolean(R.getTunnelAt(mid, 40));
    const treePlacements = { neem: [], banyan: [], sal: [], teak: [], gulmohar: [] };
    const grassPlacements = [];
    const bushPlacements = [];
    const stonePlacements = [];
    const cropBuckets = createChunkCropBatches();
    const grassPal = [0x58933b, 0x69a445, 0x76b14e, 0x86ab4c, 0x518535, 0x7ca250];
    const bushPal  = [0x4c8733, 0x5d993e, 0x6ba649, 0x3f792c, 0x7aa245];
    const stonePal = [0x8b857c, 0x999287, 0x7a746c, 0xa59d91, 0x827b72];

    const sampleG = (lat, sc, fl, fr) => this.sampleGroundHeight(lat, sc, fl, fr);

    // 4a. Monumental Red & Grey Steel Truss Bridges + Populated Riverbank / Ghat / Boat / Skyline Scenery!
    for (let bi = 0; bi < R.bridges.length; bi++) {
      const br = R.bridges[bi];
      if (br.s1 + 20 >= c0 && br.s0 - 20 <= c1) {
        pushSteelTrussBridgeIntoChunk(b, R, br, c0, c1);
      }
      if (br.s1 + 140 >= c0 && br.s0 - 140 <= c1) {
        pushRiverbankAndBridgeScenery(b, q, A, R, br, c0, c1, sampleG, treePlacements, r);
      }
    }

    // 4b. Continuous 3D 25kV Overhead Electrification
    const routeTrackEndS = Math.min(TRACK_END_S, (R.totalRouteM || 130000) + 3800);
    if (tracks.length > 0) {
      pushOHEInfrastructureIntoChunk(b, R, tracks, c0, c1, TRACK_START_S, routeTrackEndS);
    }

    // 4c. Parallel Ground-Level Multi-Lane Indian Highways (outside corridor, smooth curve tracking!)
    addParallelHighwayToChunk(g, b, R, c0, c1, sampleG, this.environmentDetail);
    addHighwayJunctionToChunk(g, R, c0, c1, idx, sampleG);

    // 4d. Trackside 500m Approach Boards, Bridge Whistle Boards & Level Crossing W/L Whistle Boards (~600m ahead)
    for (let si = 0; si < R.stations.length; si++) {
      const st = R.stations[si];
      if (st.idx > 0 && st.mergeStartS >= c0 && st.mergeStartS < c1) {
        const mx = R.cx(st.mergeStartS) - 3.8;
        const mz = -st.mergeStartS;
        b.box(mx, 0, mz, 0.12, 3.0, 0.12, 0x64748b);
        q.quad(mx, 3.35, mz + 0.08, 1.15, 1.15, 0, A.ns500);
        q.quad(mx, 2.25, mz + 0.08, 1.0, 1.0, 0, A.wl);
      }
    }
    for (let bi = 0; bi < R.bridges.length; bi++) {
      const br = R.bridges[bi];
      const wS = br.s0 - 95;
      if (wS >= c0 && wS < c1) {
        const mx = R.cx(wS) - 8.6;
        b.box(mx, 0, -wS, 0.12, 2.8, 0.12, 0x64748b);
        q.quad(mx, 3.05, -wS + 0.08, 0.95, 0.95, 0, A.wl);
        q.quad(mx, 2.05, -wS + 0.08, 0.95, 0.95, 0, A.whi);
      }
    }
    if (this.levelCrossings) {
      for (let li = 0; li < this.levelCrossings.length; li++) {
        const wS = this.levelCrossings[li].s - 600;
        if (wS >= c0 && wS < c1) {
          const mx = R.cx(wS) - 5.2;
          b.box(mx, 0, -wS, 0.12, 3.0, 0.12, 0x64748b);
          q.quad(mx, 3.25, -wS + 0.08, 1.05, 1.05, 0, A.wl);
          q.quad(mx, 2.15, -wS + 0.08, 1.05, 1.05, 0, A.whi);
        }
      }
    }

    const nearStation = Boolean(R.getStationNear(mid, 195));
    const overRiver = Boolean(R.getBridgeAt(mid, 25));

    if (!inTunnel && !overRiver) {
      const cityTrees = ['neem', 'gulmohar', 'banyan', 'neem', 'gulmohar', 'teak'];
      const ruralTrees = biome.rocky > 0.48
        ? ['sal', 'teak', 'sal', 'neem', 'gulmohar', 'banyan']
        : ['neem', 'banyan', 'gulmohar', 'sal', 'teak', 'neem'];

      const hwySideMid = getHighwaySideAt(mid);
      const hwyHere = isHighwayActiveAt(R, mid);

      for (const sd of [-1, 1]) {
        const placeSide = (s, extraOff) => {
          const [fl, fr] = R.getCorridorBounds(s);
          const lat = sd < 0 ? (fl - extraOff) : (fr + extraOff);
          const x = R.cx(s) + lat;
          const samp = this.sampleGroundHeight(lat, s, fl, fr);
          return [x, samp.y, -s, samp.riverFactor, samp.rockiness];
        };
        const isClear = (wx, s, rad) => this.isClearOfCorridor(wx, s, rad);
        // Footprint sampling: lowest/highest ground under a building so it is never buried or floating
        const footprint = (s, off, rad) => {
          let lo = 1e9, hi = -1e9, rfMax = 0;
          const pts = [[0, 0], [rad, rad], [rad, -rad], [-rad, rad], [-rad, -rad]];
          for (let pi = 0; pi < pts.length; pi++) {
            const pp = placeSide(s + pts[pi][0], off + pts[pi][1]);
            if (pp[1] < lo) lo = pp[1];
            if (pp[1] > hi) hi = pp[1];
            if (pp[3] > rfMax) rfMax = pp[3];
          }
          return { lo, hi, rf: rfMax };
        };
        // Stone plinth that fills any gap between a building floor and sloping ground
        const plinth = (x, z, fp, rad) => {
          if (fp.hi - fp.lo > 0.25) b.box(x, fp.lo - 0.2, z, rad * 2, (fp.hi - 0.04) - (fp.lo - 0.2), rad * 2, 0xb9ae98);
        };
        // Keep buildings/trees off the highway strip (extraOff 21..39m on the highway side!)
        const dodgeHighway = (s, off) => {
          if (sd === hwySideMid && hwyHere && off > 34 && off < 58) return off < 46 ? 31.0 : 60.0;
          return off;
        };

        // Occasional Railway-Side Infrastructure: Maintenance Depot / 25kV Electric Substation / Mid-Section Signal Cabin
        if (!nearStation && sd === -1 && Math.abs(idx) % 7 === 3) {
          const sInf = c0 + 100;
          if (!R.getBridgeAt(sInf, 50)) {
            const [ix, iy, iz, rf] = placeSide(sInf, 14.5);
            if (rf < 0.04 && iy < 5.0 && isClear(ix, sInf, 9.5)) {
              const kind = Math.abs(idx) % 3;
              if (kind === 0) pushRailwayMaintenanceShed(b, q, A, ix, iy, iz, H);
              else if (kind === 1) pushElectricSubstation(b, ix, iy, iz, H);
              else pushSignalCabin(b, q, A, ix, iy, iz, H, (idx % 2 === 0));
            }
          }
        }

        if (urbMid > 0.25) {
          if (!nearStation) {
            buildCurvedBoundaryWall(b, q, A, R, c0, c1, sd, sampleG, r);
          }

          // Populated Urban Streetscape: Apartments, Commercial Plazas, Railway Colonies, Shops & Homes
          const frontCount = Math.max(nearStation ? 1 : 2, Math.round((nearStation ? 2 : 5) * envScale));
          for (let i = 0; i < frontCount; i++) {
            const s = c0 + ((i + 0.5) / frontCount) * CH + (r() - 0.5) * 10;
            if (R.getBridgeAt(s, 40)) continue;
            const rawOff = nearStation ? (38 + r() * 18) : ((sd === hwySideMid && hwyHere) ? (60 + r() * 14) : (16 + r() * 14));
            const [x, y0, z, rf0] = placeSide(s, rawOff);
            if (rf0 > 0.05 || !isClear(x, s, 10.5)) continue;
            const fpU = footprint(s, rawOff, 8);
            if (fpU.rf > 0.05 || fpU.hi - fpU.lo > 2.6) continue;
            const y = fpU.hi - 0.04;
            plinth(x, z, fpU, 7);
            const ry = (sd < 0 ? H : -H) + (r() - 0.5) * 0.14;
            const bPick = (Math.abs(idx * 5 + i) + (sd > 0 ? 2 : 0)) % 5;
            // Stations are kept visually open: low-rise railway-colony homes replace
            // commercial towers/apartment blocks in the immediate station approach.
            if (nearStation) {
              if (i % 2 === 0) pushRailwayColonyBlock(b, x, y, z, ry, r);
              else {
                const hm = (i % 2 === 0 ? this.house1Proto : this.house2Proto).clone();
                hm.position.set(x, y, z); hm.rotation.y = ry; hm.scale.setScalar(0.82 + r() * 0.12);
                hm.traverse((o) => { if (o.isMesh) { o.userData.isHouseClone = true; o.castShadow = this.realtimeShadows; } });
                g.add(hm);
              }
            } else if (bPick === 0) pushRailwayColonyBlock(b, x, y, z, ry, r);
            else if (bPick === 1) pushIndianCommercialComplex(b, q, A, x, y, z, ry, r);
            else if (bPick === 2 && r() < 0.45) {
              const hm = (i % 2 === 0 ? this.house1Proto : this.house2Proto).clone();
              hm.position.set(x, y, z);
              hm.rotation.y = ry;
              hm.scale.setScalar(0.9 + r() * 0.2);
              hm.traverse((o) => { if (o.isMesh) { o.userData.isHouseClone = true; o.castShadow = this.realtimeShadows; } });
              g.add(hm);
            } else {
              pushIndianApartmentBlock(b, q, A, x, y, z, ry, r, urbMid > 0.7 ? 1.4 : 0.3);
            }
          }

          const backCount = Math.max(nearStation ? 1 : 2, Math.round((nearStation ? 1 : (urbMid > 0.65 ? 5 : 3)) * envScale));
          for (let i = 0; i < backCount; i++) {
            const s = c0 + ((i + 0.35) / backCount) * CH + (r() - 0.5) * 16;
            if (R.getBridgeAt(s, 50)) continue;
            const off = 50 + (i % 2) * 34 + r() * 28;
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || !isClear(x, s, 13.0)) continue;
            if (nearStation) pushRailwayColonyBlock(b, x, y, z, sd < 0 ? H : -H, r);
            else if (i % 3 === 1) pushIndianCommercialComplex(b, null, A, x, y, z, sd < 0 ? H : -H, r);
            else pushIndianApartmentBlock(b, null, A, x, y, z, sd < 0 ? H : -H, r, 1.8);
          }

          // Distant Urban Skyline Towers on High/Medium Detail
          if (!nearStation && this.environmentDetail !== 'low' && urbMid > 0.45) {
            pushDistantCitySkyline(b, R, c0, c1, sd, placeSide, r);
          }

          if (r() < 0.50) {
            const sMark = c0 + 50 + r() * 100;
            const [x, y, z, rf] = placeSide(sMark, 48 + r() * 44);
            if (rf < 0.05 && isClear(x, sMark, 12.0)) {
              const pick = r();
              if (pick < 0.35) P.waterTower(b, x, y, z, 1.25);
              else if (pick < 0.65) P.cellTower(b, x, y, z);
              else if (pick < 0.85) P.temple(b, x, y, z, sd < 0 ? H : -H, 1.35, false);
              else P.mosque(b, x, y, z, sd < 0 ? H : -H, 1.25);
            }
          }
          if (r() < 0.45 && !nearStation) {
            const sH = c0 + 95;
            const [hx, hy, hz, rf] = placeSide(sH, 11.0);
            if (rf < 0.05 && isClear(hx, sH, 7.5)) P.hoarding(b, q, A, hx, hy, hz, sd > 0 ? -H * 0.72 : H * 0.72, r);
          }

          const urbanTreeCount = Math.max(3, Math.round(7 * vegScale));
          for (let i = 0; i < urbanTreeCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 36)) continue;
            const sp = cityTrees[Math.abs(idx + i) % cityTrees.length];
            const minClear = this.treeLib.getClearRadius(sp) + 5.2;
            const off = dodgeHighway(s, minClear + r() * 75);
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || !isClear(x, s, minClear)) continue;
            treePlacements[sp].push({ x, y: y - 0.15, z, ry: r() * Math.PI * 2, s: 0.78 + r() * 0.54 });
          }
          const urbanShrubCount = Math.max(2, Math.round(5 * vegScale));
          for (let i = 0; i < urbanShrubCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 30)) continue;
            const [x, y, z, rf] = placeSide(s, 6.2 + r() * 12);
            if (rf > 0.05 || !isClear(x, s, 5.2)) continue;
            pushTracksideShrub(b, x, y, z, 0.72 + r() * 0.55, r);
          }
        } else {
          // Rural Countryside, Jungle/Forest Patches, Mountain Slopes & Dense Trackside Vegetation
          const forestSignal = noise2(mid / 850 + 2.3, 4.7);
          const isJungleZone = biome.rocky > 0.34 || forestSignal > 0.50;
          const tunnelNear = R.getTunnelAt(mid, 380);

          if (!isJungleZone || forestSignal < 0.62) {
            addAgriculturalFieldsToChunk(cropBuckets, b, q, A, R, c0, c1, sd, placeSide, isClear, r, this.environmentDetail);
          }

          const groveCenterS = c0 + 30 + r() * 140;
          const baseTreeCount = isJungleZone ? 26 : 15;
          const ruralTreeCount = Math.max(7, Math.round(baseTreeCount * vegScale));
          for (let i = 0; i < ruralTreeCount; i++) {
            const inGrove = isJungleZone ? (i < Math.floor(ruralTreeCount * 0.65)) : (i < Math.floor(ruralTreeCount * 0.45));
            const s = inGrove ? clamp(groveCenterS + (r() - 0.5) * 95, c0 + 4, c1 - 4) : (c0 + r() * CH);
            if (R.getBridgeAt(s, 36) || R.getTunnelAt(s, 14)) continue;
            const sp = ruralTrees[Math.abs(idx * 7 + i + (sd > 0 ? 3 : 0)) % ruralTrees.length];
            const minClear = this.treeLib.getClearRadius(sp) + 4.4;
            const rawOff = isJungleZone
              ? (minClear + 3.0 + Math.pow(r(), 1.3) * 145)
              : inGrove
                ? (minClear + 5.5 + r() * 54)
                : (minClear + Math.pow(r(), 1.55) * 205);
            const off = dodgeHighway(s, rawOff);
            const [x, y, z, rf, rk] = placeSide(s, off);
            if (rf > 0.05 || rk > 0.78 || !isClear(x, s, minClear)) continue;
            treePlacements[sp].push({ x, y: y - 0.22, z, ry: r() * Math.PI * 2, s: 0.76 + r() * 0.72 });
          }

          // Dense trackside grass tufts, wild scrub bushes & small/medium embankment stones along BOTH shoulders
          const shoulderGrassN = Math.round((isJungleZone ? 46 : 36) * vegScale);
          for (let i = 0; i < shoulderGrassN; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 18) || R.getStationNear(s, 16) || R.getTunnelAt(s, 4)) continue;
            const off = 3.2 + Math.pow(r(), 1.35) * 14.5;
            if (sd === hwySideMid && isHighwayActiveAt(R, s) && off > 30 && off < 56) continue;
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.04 || y > 14.0 || !isClear(x, s, 2.7)) continue;
            grassPlacements.push({
              x, y: y - 0.03, z,
              ry: r() * Math.PI * 2,
              s: 0.72 + r() * 0.78,
              col: grassPal[(r() * grassPal.length) | 0]
            });
          }

          const shoulderBushN = Math.round((isJungleZone ? 26 : 16) * vegScale);
          for (let i = 0; i < shoulderBushN; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 24) || R.getStationNear(s, 20) || R.getTunnelAt(s, 4)) continue;
            const off = dodgeHighway(s, 4.6 + Math.pow(r(), 1.25) * 26.0);
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.04 || y > 18.0 || !isClear(x, s, 3.6)) continue;
            bushPlacements.push({
              x, y: y - 0.06, z,
              ry: r() * Math.PI * 2,
              s: 0.68 + r() * 0.85,
              col: bushPal[(r() * bushPal.length) | 0]
            });
          }

          const shoulderStoneN = Math.round((10 + biome.rocky * 16 + (tunnelNear ? 12 : 0)) * envScale);
          for (let i = 0; i < shoulderStoneN; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 22) || R.getStationNear(s, 20) || R.getTunnelAt(s, 4)) continue;
            const off = dodgeHighway(s, 3.6 + Math.pow(r(), 1.35) * 17.5);
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.04 || !isClear(x, s, 3.0)) continue;
            stonePlacements.push({
              x, y: y - 0.05, z,
              ry: r() * Math.PI * 2,
              s: 0.55 + r() * (0.85 + biome.rocky * 0.55),
              col: stonePal[(r() * stonePal.length) | 0]
            });
          }

          // Vegetated tunnel entrance embankments & flowering shrubs along foothills
          const tunnelApproach = Boolean(tunnelNear);
          const mountainDetail = clamp(biome.rocky * 1.35 + (tunnelApproach ? 0.65 : 0), 0, 1);
          const shoulderShrubCount = Math.round(mountainDetail * (this.vegetationDensity === 'high' ? 28 : this.vegetationDensity === 'low' ? 10 : 18));
          for (let i = 0; i < shoulderShrubCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 30) || R.getTunnelAt(s, 4)) continue;
            const off = 5.6 + r() * 14.5;
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || !isClear(x, s, 3.8)) continue;
            pushTracksideShrub(b, x, y, z, 0.65 + r() * 0.85, r);
          }
          const shoulderRockCount = Math.round(mountainDetail * (this.environmentDetail === 'high' ? 22 : this.environmentDetail === 'low' ? 6 : 14));
          for (let i = 0; i < shoulderRockCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 30) || R.getTunnelAt(s, 4)) continue;
            const off = 6.8 + r() * 20.0;
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || !isClear(x, s, 4.4)) continue;
            pushRockCluster(b, x, y, z, 0.40 + r() * (0.72 + biome.rocky * 0.75), r);
          }

          const rockCount = Math.round((3 + biome.rocky * 8) * envScale);
          for (let i = 0; i < rockCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 32)) continue;
            const off = dodgeHighway(s, 6.5 + Math.pow(r(), 1.4) * 90);
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || !isClear(x, s, 5.8)) continue;
            pushRockCluster(b, x, y, z, 0.65 + r() * (1.1 + biome.rocky * 1.2), r);
          }

          const outcropCount = Math.round((1 + biome.rocky * 3) * envScale);
          for (let i = 0; i < outcropCount; i++) {
            const s = c0 + r() * CH;
            if (R.getBridgeAt(s, 45)) continue;
            const off = 44 + r() * 135;
            const [x, y, z, rf] = placeSide(s, off);
            if (rf > 0.05 || y < 3.5 || !isClear(x, s, 14.0)) continue;
            pushRockyOutcrop(b, x, y, z, 1.0 + r() * 1.2, r);
          }

          const houseCount = nearStation ? 1 : Math.max(2, Math.round(3 * envScale));
          for (let i = 0; i < houseCount; i++) {
            const s = c0 + ((i + 0.5) / houseCount) * CH + (r() - 0.5) * 18;
            if (R.getBridgeAt(s, 45)) continue;
            const rawOff = nearStation ? (48 + r() * 22) : ((sd === hwySideMid && hwyHere) ? (60 + r() * 26) : (19 + r() * 34));
            const [x, y0, z, rf0] = placeSide(s, rawOff);
            if (rf0 > 0.05 || y0 > 7.5 || !isClear(x, s, 10.5)) continue;
            const fpR = footprint(s, rawOff, 7);
            if (fpR.rf > 0.05 || fpR.hi - fpR.lo > 2.4) continue;
            const y = fpR.hi - 0.04;
            plinth(x, z, fpR, 6);
            const ry = (sd < 0 ? H : -H) + (r() - 0.5) * 0.2;
            if (i === 0) {
              const hModel = (Math.abs(idx + (sd > 0 ? 1 : 0)) % 2 === 0 ? this.house1Proto : this.house2Proto).clone();
              hModel.position.set(x, y, z);
              hModel.rotation.y = ry;
              hModel.scale.setScalar(0.88 + r() * 0.2);
              hModel.traverse((o) => { if (o.isMesh) { o.userData.isHouseClone = true; o.castShadow = this.realtimeShadows; } });
              g.add(hModel);
            } else if (i === 1) {
              pushIndianVillageCompound(b, x, y, z, ry, r);
            } else {
              const hKind = r() < 0.45 ? 'pucca' : r() < 0.78 ? 'brick' : 'tiled';
              P.house(b, q, A, hKind, x, y, z, ry, r, 1.05 + r() * 0.25);
            }
          }

          if (r() < 0.42) {
            const sT = c0 + 60 + r() * 80;
            const [x, y, z, rf] = placeSide(sT, 44 + r() * 44);
            if (rf < 0.05 && y < 9.0 && isClear(x, sT, 12.0)) {
              const pick = r();
              if (pick < 0.36) P.temple(b, x, y, z, sd < 0 ? H : -H, 1.15, false);
              else if (pick < 0.62) P.mosque(b, x, y, z, sd < 0 ? H : -H, 1.05);
              else if (pick < 0.82) P.waterTower(b, x, y, z, 1.15);
              else P.kiln(b, x, y, z, r);
            }
          }
          if (r() < 0.45) {
            const sBase = c0 + 50 + r() * 80;
            if (!R.getBridgeAt(sBase, 35)) {
              for (let k = 0; k < 2; k++) {
                const [x, y, z, rf] = placeSide(sBase + k * 8, 6.5 + r() * 6);
                if (rf < 0.05 && y < 4.5 && isClear(x, sBase + k * 8, 5.0)) {
                  P.person(b, x, y, z, sd < 0 ? H : -H, { kind: k === 0 ? 'wave' : 'farmer', seed: Math.abs(idx * 17 + k), fixed: 1 });
                }
              }
              const [cx2, cy2, cz2, rf2] = placeSide(sBase + 16, 12 + r() * 12);
              if (rf2 < 0.05 && cy2 < 4.5 && isClear(cx2, sBase + 16, 6.5)) {
                P.cow(b, cx2, cy2, cz2, r() * 6, Math.abs(idx + 5), r() < 0.35 ? 'buffalo' : 'cow');
              }
            }
          }
          if (idx % 3 === 0 && sd > 0) {
            const [px, py, pz, rf] = placeSide(mid, 95);
            if (rf < 0.05) P.pylon(b, px, py, pz, 0);
          }
        }
      }
    }

    flushChunkCropBatches(g, cropBuckets);
    const castTrees = this.realtimeShadows && this.shadowQuality !== 'low';
    g.add(this.treeLib.buildChunkTrees(treePlacements, castTrees));

    const emitInstancedFoliage = (list, geo, mat, castSh = false) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      inst.castShadow = castSh;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.userData.sharedProto = true;
      inst.userData.isFoliageShadow = castSh;
      const d = this._instDummy;
      const c = this._instCol;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        d.position.set(it.x, it.y, it.z);
        d.rotation.set(0, it.ry, 0);
        d.scale.setScalar(it.s);
        d.updateMatrix();
        inst.setMatrixAt(i, d.matrix);
        inst.setColorAt(i, c.setHex(it.col));
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.matrixAutoUpdate = false;
      g.add(inst);
    };
    emitInstancedFoliage(grassPlacements, this.foliageAssets.grassGeo, this.foliageAssets.grassMat, false);
    emitInstancedFoliage(bushPlacements, this.foliageAssets.bushGeo, this.foliageAssets.bushMat, castTrees);
    emitInstancedFoliage(stonePlacements, this.foliageAssets.stoneGeo, this.foliageAssets.stoneMat, castTrees);

    if (b.count) {
      const bm = b.mesh(batchMat);
      bm.castShadow = this.realtimeShadows;
      bm.receiveShadow = true;
      bm.frustumCulled = false;
      bm.userData.isBatchWorld = true;
      g.add(bm);
    }
    if (q.count) {
      const qm = q.mesh(this.atlas.mat);
      qm.frustumCulled = false;
      g.add(qm);
    }

    g.matrixAutoUpdate = false;
    this.scene.add(g);
    this.chunks.set(idx, g);
  }

  dropChunk(idx) {
    const g = this.chunks.get(idx);
    if (!g) return;
    this.scene.remove(g);
    g.traverse((o) => {
      if (o.isInstancedMesh) o.dispose(); // frees the per-chunk instance matrix buffers (shared tree geometry stays alive)
      if (o.isMesh && o.geometry && o.geometry !== this.sleeperGeo && !o.userData.sharedProto) {
        o.geometry.dispose();
      }
    });
    this.chunks.delete(idx);
  }

  updateChunks(trainS, maxBuildPerFrame = 1) {
    const routeTrackEndS = Math.min(TRACK_END_S, (this.route.totalRouteM || 130000) + 3800);
    const minIdx = Math.floor(Math.max(TRACK_START_S, trainS - this.behind) / CH);
    const maxIdx = Math.floor(Math.min(routeTrackEndS, trainS + this.ahead) / CH);

    for (const k of this.chunks.keys()) {
      if (k < minIdx - 1 || k > maxIdx + 1) this.dropChunk(k);
    }

    const missing = [];
    for (let i = minIdx; i <= maxIdx; i++) {
      if (!this.chunks.has(i)) missing.push(i);
    }
    if (missing.length === 0) return;

    missing.sort((a, b) => Math.abs((a + 0.5) * CH - (trainS + 180)) - Math.abs((b + 0.5) * CH - (trainS + 180)));

    const limit = Math.min(missing.length, maxBuildPerFrame);
    for (let i = 0; i < limit; i++) {
      this.buildChunk(missing[i]);
    }
  }

  update(dt, trainS, focusPos, speedMps = 0, onAITrainPass = null) {
    this.updateChunks(trainS, 1);
    // Shadow flags only change when the train moves ~25 m, a chunk is built/dropped, or settings change
    const shKey = Math.floor(trainS / 25) + ':' + this.chunks.size + ':' + this.realtimeShadows + ':' + this.shadowQuality;
    if (shKey !== this._shadowKey) {
      this._shadowKey = shKey;
      this.syncLiveShadows(trainS);
    }

    const biome = this.route.getBiomeAt(trainS);
    this.env.peaks = biome.peaks;

    if (this.dayNightCycle) {
      const cycleSec = this.dayNightSpeed === 'slow' ? 1800 : this.dayNightSpeed === 'fast' ? 360 : 900;
      this.hour = (this.hour + dt * (24 / cycleSec)) % 24;
    }
    this.env.update(dt, this.hour, focusPos, Math.abs(speedMps));

    if (this.traffic) {
      this.traffic.update(dt, trainS, (lat, sc, fl, fr) => this.sampleGroundHeight(lat, sc, fl, fr));
    }

    this.updateAITrains(dt, trainS, speedMps, onAITrainPass);
    this.updateLevelCrossings(trainS, dt);

    for (let i = 0; i < this.tunnelMeshes.length; i++) {
      const t = this.tunnelMeshes[i];
      t.visible = Math.abs(t.userData.s - trainS) < 2600;
    }
    if (this.flyoverMeshes) {
      for (let i = 0; i < this.flyoverMeshes.length; i++) {
        const f = this.flyoverMeshes[i];
        f.visible = Math.abs(f.userData.s - trainS) < 2600;
      }
    }
  }
}
