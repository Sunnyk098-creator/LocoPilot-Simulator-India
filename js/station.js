import * as THREE from 'three';
import { Batch, Quads, T, batchMat } from './geo.js';
import { getVehicle } from './trains.js';
import * as P from './props.js';
import {
  TRACK_RAIL_TOP_Y,
  buildTrafficSignalModel,
  buildMainStationNameboardModel,
  buildPlatformChairModel,
  buildPlatformDustbinModel,
  buildFlowerPlanterModel,
  pushSignalCabin,
  createYardCessTexture,
  createPlatformTileTexture
} from './assets.js';
import { TOTAL_ROUTE_M } from './route.js';

function createLedBoardTexture(station, trainLabel = 'BHARAT EXPRESS') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#07111f';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 506, 90);
  ctx.fillStyle = '#ffb830';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${String(trainLabel).toUpperCase()} • ${station.code} • PF 1   `, 16, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STATION_THEMES = [
  { wall: '#e5b66c', trim: '#9c2f23', shed: 0x356496, trimHex: 0x9c2f23 }, // Classic Heritage Sandstone + Blue Shed
  { wall: '#e8d7b2', trim: '#1d4f8a', shed: 0x2c6b78, trimHex: 0x1d4f8a }, // Cream + Northern Railway Teal-Blue Shed
  { wall: '#dfb895', trim: '#7c2d12', shed: 0x475569, trimHex: 0x7c2d12 }, // Terracotta Ochre + Slate Shed
  { wall: '#e9dcc0', trim: '#8f2424', shed: 0x3b6796, trimHex: 0x8f2424 }  // Warm Limestone + Deep Blue Shed
];

function createGrandStationFacadeTexture(stationName, code, size, theme) {
  const W = 1024, H = 384;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = size === 'small' ? '#ebd4a2' : theme.wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = theme.trim;
  ctx.fillRect(0, 0, W, 26);
  ctx.fillRect(0, 178, W, 18);
  ctx.fillRect(0, H - 22, W, 22);

  for (let x = 36; x < W - 56; x += 88) {
    ctx.fillStyle = '#1e3042';
    ctx.fillRect(x, 66, 46, 86);
    ctx.beginPath();
    ctx.arc(x + 23, 66, 23, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#faf3e0';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 4, 40, 54, 118);
  }

  for (let x = 32; x < W - 56; x += 96) {
    ctx.fillStyle = '#4c2016';
    ctx.fillRect(x, 242, 62, H - 264);
    ctx.beginPath();
    ctx.arc(x + 31, 242, 31, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 5, 206, 72, H - 228);
  }

  ctx.fillStyle = '#f5c518';
  ctx.fillRect(W * 0.18, 166, W * 0.64, 44);
  ctx.strokeStyle = '#14181d';
  ctx.lineWidth = 5;
  ctx.strokeRect(W * 0.18, 166, W * 0.64, 44);
  ctx.fillStyle = '#14181d';
  ctx.font = '900 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${stationName.toUpperCase()} (${code})  •  INDIAN RAILWAYS`, W * 0.5, 188);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const H = Math.PI / 2;
const PLATFORM_H = 1.48; // 0.80m above rail crown (0.676m) — realistic Indian Railways high-level platform!

export class StationManager {
  constructor(scene, routeManager, atlas) {
    this.scene = scene;
    this.route = routeManager;
    this.atlas = atlas;
    this.stationsGroup = new THREE.Group();
    this.signalsGroup = new THREE.Group();
    this.scene.add(this.stationsGroup);
    this.scene.add(this.signalsGroup);

    this.stationMeshes = [];
    this.shelterFans = [];
    this.ledTextures = [];
    this.trackSignals = [];

    this.chairProto = buildPlatformChairModel();
    this.dustbinProto = buildPlatformDustbinModel();
    this.planterProto = buildFlowerPlanterModel();

    this.buildAllStations();
    this.buildMainlineBlockSignals();
  }

  _clearGroup(grp) {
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

  rebuildForRoute() {
    this._clearGroup(this.stationsGroup);
    this._clearGroup(this.signalsGroup);
    for (let i = 0; i < this.ledTextures.length; i++) {
      this.ledTextures[i].dispose();
    }
    this.stationMeshes = [];
    this.shelterFans = [];
    this.ledTextures = [];
    this.trackSignals = [];
    this.buildAllStations();
    this.buildMainlineBlockSignals();
  }

  buildAllStations() {
    this.route.stations.forEach((station) => {
      const stGroup = this.createVariableIndianStation(station);
      stGroup.position.set(this.route.cx(station.s), 0, -station.s);
      stGroup.userData.s = station.s;
      this.stationsGroup.add(stGroup);
      this.stationMeshes.push(stGroup);
    });
  }

  buildMainlineBlockSignals() {
    const signalsGroup = this.signalsGroup;
    const blockSpacing = 920;
    const routeEndM = this.route.totalRouteM || TOTAL_ROUTE_M;

    for (let s = 480; s < routeEndM - 250; s += blockSpacing) {
      if (this.route.getTunnelAt(s, 110) || this.route.getBridgeAt(s, 100)) continue;
      if (this.trackSignals.some((sig) => Math.abs(s - sig.s) < 260)) continue;
      if (this.route.getStationNear(s, 260)) continue;

      const sig = buildTrafficSignalModel();
      sig.mesh.scale.setScalar(1.22);
      // Positioned cleanly between Track 1 (0.0) & Track 2 (+5.2), flush on ground (y = 0.0), facing approaching train (+Z)!
      const sx = this.route.cx(s) + 2.35;
      sig.mesh.position.set(sx, 0.0, -s);
      sig.mesh.rotation.y = Math.atan2(-this.route.slope(s), 1);

      const blockIdx = Math.round(s / blockSpacing);
      const initialState = blockIdx % 7 === 0 ? 'RED' : (blockIdx % 3 === 0 ? 'YELLOW' : 'GREEN');
      sig.setAspectState(initialState);
      signalsGroup.add(sig.mesh);

      this.trackSignals.push({
        id: `BLK-${blockIdx}`,
        s,
        state: initialState,
        baseState: initialState,
        model: sig,
        stationCode: 'BLK',
        holdClearTimer: 0
      });
    }

    this.trackSignals.sort((a, b) => a.s - b.s);
  }

  createVariableIndianStation(station) {
    const group = new THREE.Group();
    const { layout } = station;
    const platformLen = station.halfLen * 2;
    const A = this.atlas.r;
    const isMajor = station.size === 'major';
    const isLarge = station.size === 'large' || isMajor;
    const theme = STATION_THEMES[station.idx % STATION_THEMES.length];

    const sideConcreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.90 });
    const copingMat = new THREE.MeshStandardMaterial({ color: 0x7b8590, roughness: 0.78 });
    const yellowTactileMat = new THREE.MeshBasicMaterial({ color: 0xf5c518 });
    const whiteEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
    const shedSheetMat = new THREE.MeshStandardMaterial({ color: theme.shed, roughness: 0.56, metalness: 0.28 });
    const shedSkyMat = new THREE.MeshStandardMaterial({ color: 0xd8e8f4, roughness: 0.45 });
    const fanBladeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    const activeRoute = this.route.getActiveRoute ? this.route.getActiveRoute() : null;
    const ledTex = createLedBoardTexture(station, activeRoute?.trainAssignment || 'BHARAT EXPRESS');
    this.ledTextures.push(ledTex);
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });

    const b = new Batch();
    const q = new Quads();

    // Weathered station yard gravel pad covering all platforms + tracks cleanly
    const yardW = (layout.rightEdge - layout.leftEdge) + 28;
    const yardCenterX = (layout.leftEdge + layout.rightEdge) * 0.5;
    const yardTex = createYardCessTexture().clone();
    yardTex.needsUpdate = true;
    yardTex.wrapS = yardTex.wrapT = THREE.RepeatWrapping;
    yardTex.repeat.set(Math.max(4, yardW / 8), Math.max(20, (platformLen + 200) / 8));
    const yardPad = new THREE.Mesh(
      new THREE.PlaneGeometry(yardW, platformLen + 200).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.95, metalness: 0.0 })
    );
    yardPad.position.set(yardCenterX, 0.014, 0);
    yardPad.receiveShadow = true;
    group.add(yardPad);

    // 1. ALL REALISTIC INDIAN RAILWAY PLATFORMS (PF 1 ALWAYS ON LEFT OF TRACK 1 -> SEQUENTIAL PF 2..N ON RIGHT!)
    layout.platforms.forEach((pf, pfIdx) => {
      // Textured Indian Kota-stone / concrete tile top surface with subtle variation
      const tileTex = createPlatformTileTexture().clone();
      tileTex.needsUpdate = true;
      tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
      tileTex.repeat.set(Math.max(2, pf.width / 3.2), Math.max(40, platformLen / 3.2));
      const topTileMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.84, metalness: 0.02 });

      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(pf.width, PLATFORM_H, platformLen),
        [sideConcreteMat, sideConcreteMat, topTileMat, sideConcreteMat, sideConcreteMat, sideConcreteMat]
      );
      deck.position.set(pf.x, PLATFORM_H / 2, 0);
      deck.receiveShadow = true;
      group.add(deck);

      // Granite coping + white edge marking + bright yellow tactile safety strip along track faces
      const addSafetyEdge = (edgeX, sign) => {
        const coping = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, platformLen), copingMat);
        coping.position.set(edgeX + sign * 0.04, PLATFORM_H + 0.01, 0);
        const whiteLine = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, platformLen), whiteEdgeMat);
        whiteLine.position.set(edgeX + sign * 0.14, PLATFORM_H + 0.045, 0);
        const tactileStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, platformLen), yellowTactileMat);
        tactileStrip.position.set(edgeX - sign * 0.28, PLATFORM_H + 0.022, 0);
        group.add(coping, whiteLine, tactileStrip);
      };
      if (pf.leftFace) addSafetyEdge(pf.x - pf.width / 2 + 0.16, -1);
      if (pf.rightFace) addSafetyEdge(pf.x + pf.width / 2 - 0.16, 1);

      // Properly Proportioned Steel Truss Platform Canopy Roof (Never overhangs into track sightline or OHE!)
      const shedFrac = isMajor ? 0.72 : isLarge ? 0.66 : station.size === 'medium' ? 0.58 : 0.48;
      const shedLen = platformLen * shedFrac;
      const roofH = PLATFORM_H + 4.95; // Clean 6.43m eave height — clear of train & unobstructed forward view!
      const halfSpan = pf.width * 0.5 + 0.08;

      const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 1.02, 0.14, shedLen), shedSheetMat);
      leftSlope.position.set(pf.x - halfSpan * 0.48, roofH + 0.40, 0);
      leftSlope.rotation.z = 0.20;
      leftSlope.castShadow = pfIdx === 0;
      leftSlope.receiveShadow = true;

      const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 1.02, 0.14, shedLen), shedSheetMat);
      rightSlope.position.set(pf.x + halfSpan * 0.48, roofH + 0.40, 0);
      rightSlope.rotation.z = -0.20;
      rightSlope.castShadow = pfIdx === 0;
      rightSlope.receiveShadow = true;

      const ridgeMonitor = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, shedLen - 2), shedSkyMat);
      ridgeMonitor.position.set(pf.x, roofH + 0.94, 0);
      group.add(leftSlope, rightSlope, ridgeMonitor);

      // Steel Roof Trusses, Pillars, Under-Canopy LED Lights, Platform Number Signs, Coach Indicators & Benches
      const indKeys = ['ind1', 'ind2', 'ind3', 'ind4', 'ind5'];
      let bayIdx = 0;
      const colStep = isLarge ? 22 : 24;
      for (let zOff = -shedLen / 2 + 12; zOff <= shedLen / 2 - 12; zOff += colStep) {
        const colOff = pf.width > 8.6 ? 2.2 : 1.55;
        // Painted lower pillar base + upper steel column
        b.box(pf.x - colOff, PLATFORM_H, zOff, 0.34, 1.1, 0.34, theme.trimHex);
        b.box(pf.x + colOff, PLATFORM_H, zOff, 0.34, 1.1, 0.34, theme.trimHex);
        b.box(pf.x - colOff, PLATFORM_H + 1.1, zOff, 0.24, 3.85, 0.24, 0x76828e);
        b.box(pf.x + colOff, PLATFORM_H + 1.1, zOff, 0.24, 3.85, 0.24, 0x76828e);
        // Horizontal truss tie-beam + pitched rafters
        b.box(pf.x, roofH - 0.1, zOff, pf.width + 0.12, 0.20, 0.20, 0x5c6670);
        b.beam(pf.x - halfSpan, roofH, zOff, pf.x, roofH + 1.02, zOff, 0.14, 0x5c6670);
        b.beam(pf.x + halfSpan, roofH, zOff, pf.x, roofH + 1.02, zOff, 0.14, 0x5c6670);
        // Warm under-canopy tube light fixture (glows automatically at night via e = 0.95!)
        b.box(pf.x, roofH - 0.24, zOff + colStep * 0.5, 0.24, 0.08, 2.2, 0xfff4d6, 0, 0.95);

        if (pf.isIsland) {
          const kL = 'pf' + Math.min(9, pf.nums[0]);
          const kR = 'pf' + Math.min(9, pf.nums[1]);
          q.quad(pf.x - 1.5, PLATFORM_H + 3.65, zOff + 0.18, 0.90, 0.90, 0, A[kL], true);
          q.quad(pf.x + 1.5, PLATFORM_H + 3.65, zOff + 0.18, 0.90, 0.90, 0, A[kR], true);
        } else {
          const kP = 'pf' + Math.min(9, pf.nums[0]);
          q.quad(pf.x, PLATFORM_H + 3.65, zOff + 0.18, 0.94, 0.94, 0, A[kP], true);
        }

        if (pf.rightFace) {
          q.quad(pf.x + pf.width / 2 - 1.0, PLATFORM_H + 3.88, zOff + 0.18, 1.42, 0.46, 0, A[indKeys[bayIdx % indKeys.length]], true);
        }
        if (pf.leftFace) {
          q.quad(pf.x - pf.width / 2 + 1.0, PLATFORM_H + 3.88, zOff + 0.18, 1.42, 0.46, 0, A[indKeys[(bayIdx + 2) % indKeys.length]], true);
        }

        if (pfIdx <= 2) {
          const fanGroup = new THREE.Group();
          fanGroup.position.set(pf.x, roofH - 0.42, zOff + 7);
          fanGroup.add(
            new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.12), fanBladeMat),
            new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 1.15), fanBladeMat)
          );
          group.add(fanGroup);
          this.shelterFans.push(fanGroup);
        }

        // Railway Benches & Swachh Bharat Wet/Dry Dustbins across passenger waiting bays
        if (bayIdx % 2 === 0 && pfIdx <= 3) {
          const chair = this.chairProto.clone();
          chair.position.set(pf.x, PLATFORM_H, zOff + 9);
          chair.rotation.y = Math.PI * 0.5;
          group.add(chair);

          const bin = this.dustbinProto.clone();
          bin.position.set(pf.x, PLATFORM_H, zOff + 13);
          bin.rotation.y = Math.PI * 0.5;
          group.add(bin);
        }
        bayIdx++;
      }

      // Open-Platform Twin-Arm Station Lamp Posts outside the roofed zone (illuminated at night!)
      for (const sideDir of [-1, 1]) {
        for (let dOff = shedLen * 0.5 + 18; dOff < platformLen * 0.5 - 24; dOff += 28) {
          const lz = sideDir * dOff;
          b.cyl(pf.x, PLATFORM_H, lz, 0.10, 5.2, 0x5c6670);
          b.box(pf.x, PLATFORM_H + 5.15, lz, 2.2, 0.09, 0.09, 0x76828e);
          b.box(pf.x - 0.95, PLATFORM_H + 5.08, lz, 0.48, 0.12, 0.24, 0xfff3cc, 0, 1.1);
          b.box(pf.x + 0.95, PLATFORM_H + 5.08, lz, 0.48, 0.12, 0.24, 0xfff3cc, 0, 1.1);
        }
      }

      // UPLOADED MODEL 03 — REALISTIC MAIN STATION NAMEBOARD (sign.txt) AT BOTH ENDS OF EVERY PLATFORM!
      // Flush on PLATFORM_H (zero floating/clipping), dynamically displaying Hindi + English + Urdu + Platform Number!
      [-platformLen / 2 + 16, platformLen / 2 - 16].forEach((endZ) => {
        const nb = buildMainStationNameboardModel(station, pf.label);
        nb.position.set(pf.x, PLATFORM_H, endZ);
        nb.rotation.y = 0; // Double-sided board facing +Z (approaching train!) and -Z cleanly
        group.add(nb);
      });

      // Additional Track-Facing Nameboard on Platform 1 mid-zone so stopped trains & coaches read station + PF clearly!
      if (pfIdx === 0) {
        const sideNb = buildMainStationNameboardModel(station, pf.label);
        sideNb.position.set(pf.x - 1.5, PLATFORM_H, -18);
        sideNb.rotation.y = Math.PI * 0.5;
        group.add(sideNb);
      }

      // Decorative Planters on primary platforms
      if (pfIdx <= 2) {
        [-78, 0, 78].forEach((pz) => {
          const planter = this.planterProto.clone();
          planter.position.set(pf.x, PLATFORM_H, pz);
          planter.rotation.y = Math.PI * 0.5;
          group.add(planter);
        });
      }

      // Passenger Waiting Area Stalls (A.H. Wheeler, Tea, Jan Aahar, Drinking Water)
      const stalls = [
        { z: -52, key: 'wheeler',  col: 0xefe6cf },
        { z:  24, key: 'tea',      col: 0xb3261e },
        { z:  88, key: 'janaahar', col: 0x1c6b3a }
      ];
      stalls.forEach((stItem) => {
        b.box(pf.x, PLATFORM_H, stItem.z, 2.5, 2.65, 5.0, stItem.col);
        b.box(pf.x, PLATFORM_H + 2.65, stItem.z, 2.8, 0.18, 5.3, 0x334155);
        q.quad(pf.x + 1.28, PLATFORM_H + 2.30, stItem.z, 4.2, 0.80, H, A[stItem.key]);
        q.quad(pf.x - 1.28, PLATFORM_H + 2.30, stItem.z, 4.2, 0.80, -H, A[stItem.key]);
      });

      // Drinking water booth
      b.box(pf.x, PLATFORM_H, -96, 1.8, 2.2, 3.6, 0x1f4e9c);
      q.quad(pf.x + 0.93, PLATFORM_H + 1.85, -96, 3.0, 0.72, H, A.water);
      q.quad(pf.x - 0.93, PLATFORM_H + 1.85, -96, 3.0, 0.72, -H, A.water);

      if (pfIdx <= 2) {
        [-30, 40].forEach((lz) => {
          const ledSign = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.60, 0.16), ledMat);
          ledSign.position.set(pf.x, PLATFORM_H + 3.55, lz);
          group.add(ledSign);
        });
      }

      // Platform Passengers, Coolies, Vendors & Station Master
      const crowdCount = pfIdx <= 1 ? 22 : 14;
      for (let i = 0; i < crowdCount; i++) {
        const pz = -platformLen * 0.42 + (i / crowdCount) * platformLen * 0.84 + pfIdx * 2.3;
        const px = pf.x + (pfIdx === 0 ? 2.1 : !pf.isIsland ? -2.0 : ((i % 2 ? 1 : -1) * 2.1));
        const kind = i === 10 && pfIdx === 0 ? 'sm' : i % 6 === 0 ? 'coolie' : i % 5 === 0 ? 'vendor' : i % 9 === 0 ? 'police' : undefined;
        P.person(b, px, PLATFORM_H, pz, pfIdx === 0 ? H : -H, {
          seed: station.idx * 131 + pfIdx * 43 + i,
          kind,
          fixed: 1
        });
      }
    });

    // 2. GRAND INDIAN RAILWAY JUNCTION STATION ARCHITECTURE (Varied Themes Across Route)
    const facadeTex = createGrandStationFacadeTexture(station.name, station.code, station.size, theme);
    const facadeMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.76 });
    const wallMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });

    const buildGrandStationBuilding = (edgeX, sideSign, scaleType) => {
      const bHeight = scaleType === 'major' ? 15.2 : scaleType === 'large' ? 12.6 : scaleType === 'medium' ? 9.8 : 7.6;
      const bLen = scaleType === 'major' ? 136 : scaleType === 'large' ? 104 : scaleType === 'medium' ? 76 : 54;
      const bWidth = scaleType === 'major' ? 17.5 : scaleType === 'large' ? 14.5 : scaleType === 'medium' ? 11.5 : 9.2;
      const bx = edgeX + sideSign * (bWidth * 0.5 + 0.6);
      const faceRight = sideSign < 0;

      const mainBlock = new THREE.Mesh(
        new THREE.BoxGeometry(bWidth, bHeight, bLen),
        [faceRight ? facadeMat : wallMat, faceRight ? wallMat : facadeMat, wallMat, wallMat, wallMat, wallMat]
      );
      mainBlock.position.set(bx, bHeight / 2, 0);
      mainBlock.castShadow = sideSign < 0;
      mainBlock.receiveShadow = true;
      group.add(mainBlock);

      b.box(bx, bHeight, 0, bWidth + 1.0, 1.15, bLen + 1.0, theme.trimHex);
      const porchW = bWidth + 3.2;
      const porchH = bHeight + (scaleType === 'major' ? 3.2 : 2.2);
      b.box(bx, 0, 0, porchW, porchH, scaleType === 'major' ? 28 : 20, 0xe7b970);
      b.dome(bx, porchH, 0, scaleType === 'major' ? 6.4 : scaleType === 'large' ? 5.0 : 3.8, theme.trimHex, 1.18);
      b.cyl(bx, porchH + (scaleType === 'major' ? 6.8 : 4.8), 0, 0.15, 2.4, 0xf5c518);

      const domeZ = bLen * 0.36;
      [-domeZ, domeZ].forEach((dz) => {
        b.box(bx, bHeight, dz, 7.6, 3.2, 7.6, 0xf2e4c4);
        b.dome(bx, bHeight + 3.2, dz, 3.6, theme.trimHex, 1.1);
      });

      const porticoX = edgeX - sideSign * 1.4;
      b.box(porticoX, PLATFORM_H + 3.8, 0, 3.2, 0.22, bLen * 0.72, theme.trimHex);

      const sx = bx + (faceRight ? bWidth / 2 + 0.14 : -bWidth / 2 - 0.14);
      const ry = faceRight ? H : -H;
      q.quad(sx, PLATFORM_H + 3.6, -bLen * 0.30, 5.4, 1.05, ry, A.ticket);
      q.quad(sx, PLATFORM_H + 3.6, -bLen * 0.14, 5.4, 1.05, ry, A.waiting);
      q.quad(sx, PLATFORM_H + 3.6,  bLen * 0.14, 4.6, 1.05, ry, A.enquiry);
      q.quad(sx, PLATFORM_H + 3.6,  bLen * 0.30, 5.4, 1.05, ry, A.rpf);

      const foreX = bx + sideSign * (bWidth * 0.5 + 9.0);
      b.box(foreX, 0.04, 0, 15.0, 0.08, bLen + 24, 0x43484f);
      for (let i = -3; i <= 3; i++) {
        const vehKind = i === 0 ? 'bus' : i % 2 === 0 ? 'auto' : 'taxi';
        P.vehicle(b, q, A, vehKind, foreX, 0.1, i * 13, faceRight ? H : -H, station.idx * 29 + i + 5);
      }
    };

    buildGrandStationBuilding(layout.leftEdge, -1, station.size);
    if (station.tracks >= 4) {
      buildGrandStationBuilding(layout.rightEdge, 1, station.size === 'major' ? 'medium' : 'small');
    }

    // 3. COVERED STEEL-TRUSS PEDESTRIAN FOOT OVERBRIDGES (FOBs) CLEARING OHE ENVELOPE (8.65m+)!
    const fobSpanW = (layout.rightEdge - layout.leftEdge) - 2.0;
    const fobMidX = (layout.leftEdge + layout.rightEdge) * 0.5;
    const fobZs = isLarge ? [-76, 76] : [36];
    fobZs.forEach((fobZ) => {
      b.box(fobMidX, 8.70, fobZ, fobSpanW, 0.42, 4.4, theme.shed);
      b.box(fobMidX, 11.75, fobZ, fobSpanW + 0.8, 0.22, 4.9, 0x2a4e78);
      for (const dz of [-2.10, 2.10]) {
        b.box(fobMidX, 9.10, fobZ + dz, fobSpanW, 1.32, 0.15, 0x4b77a8);
        for (let fx = layout.leftEdge + 2; fx <= layout.rightEdge - 2; fx += 4.5) {
          b.box(fx, 9.10, fobZ + dz, 0.18, 2.65, 0.18, 0x6f7a85);
          if (fx + 4.5 <= layout.rightEdge - 2) {
            b.beam(fx, 9.15, fobZ + dz, fx + 4.5, 11.65, fobZ + dz, 0.10, 0x6f7a85);
          }
        }
      }
      layout.platforms.forEach((pf) => {
        b.box(pf.x, PLATFORM_H, fobZ, 2.2, 8.70 - PLATFORM_H, 3.6, 0x5c6670);
        b.add(T.box, pf.x, PLATFORM_H + 3.55, fobZ + 6.4, 2.2, 0.34, 10.6, 0x7b8590, 0, 0.68, 0);
      });
    });

    // 4. SIGNAL CABINS (A & B) + PARKED AUTHENTIC TRAINS.JS RAKES ON OUTER JUNCTION TRACKS
    pushSignalCabin(b, q, A, layout.leftEdge + 4.0, 0, -station.halfLen - 48, H, true);
    pushSignalCabin(b, q, A, layout.rightEdge - 4.0, 0, station.halfLen + 48, -H, false);

    if (station.tracks >= 6) {
      const parkedList = [{ x: 39.6, types: ['slr', 'a', 'b', 'b', 's', 's', 'slr'], kind: 'icf', startZ: -88 }];
      if (station.tracks >= 8) {
        parkedList.push({ x: 56.8, types: ['eog', 'h', 'a', 'b', 'pc', 'b', 'eog'], kind: 'raj', startZ: -95 });
        parkedList.push({ x: 51.6, types: ['boxn', 'boxn', 'tank', 'tank', 'cont', 'cont', 'bvan'], kind: 'freight', startZ: -62 });
      }
      parkedList.forEach((pc, pIdx) => {
        let curZ = pc.startZ;
        pc.types.forEach((tName, vIdx) => {
          const veh = getVehicle(tName, pc.kind, this.atlas, vIdx + pIdx);
          b.merge(veh.geo, pc.x, TRACK_RAIL_TOP_Y - 0.22, curZ + veh.len * 0.5, 0);
          curZ += veh.len;
        });
      });
    }

    if (b.count) group.add(b.mesh(batchMat));
    if (q.count) group.add(q.mesh(this.atlas.mat));

    // 5. UPLOADED MODEL 05 TRAFFIC SIGNALS (Starter, Home, 500m Approach) — ORIENTED DIRECTLY TOWARD APPROACHING TRAIN!
    const addSignalAtLocalZ = (localZ, initialState) => {
      const sig = buildTrafficSignalModel();
      sig.mesh.scale.setScalar(1.22);
      sig.mesh.position.set(2.35, 0.0, localZ); // Centered cleanly between Track 1 (0) and Track 2 (+5.2), plinth flush at y = 0!
      sig.mesh.rotation.y = 0; // Local +Z faces approaching player train cleanly!
      sig.setAspectState(initialState);
      group.add(sig.mesh);
      this.trackSignals.push({
        id: `${station.code}-${Math.round(localZ)}`,
        s: station.s - localZ,
        state: initialState,
        baseState: initialState,
        model: sig,
        stationCode: station.code,
        isStarter: localZ < 0,
        holdClearTimer: 0
      });
    };

    const terminusCode = this.route.stations[this.route.stations.length - 1]?.code || 'GKP';
    const isTerminus = station.code === terminusCode || station.idx === this.route.stations.length - 1;
    // Starter signal clearly visible right ahead of Platform 1 departure end!
    addSignalAtLocalZ(-(station.halfLen + 20), 'RED');
    if (station.idx > 0) {
      // Home signal (200m before station) & Approach Distant signal (520m before station)
      addSignalAtLocalZ(station.halfLen + 200, isTerminus ? 'YELLOW' : 'GREEN');
      addSignalAtLocalZ(station.halfLen + 520, 'GREEN');
    }

    return group;
  }

  clearStarterSignal(stationCode) {
    const terminusCode = this.route.stations[this.route.stations.length - 1]?.code;
    if (!stationCode || stationCode === terminusCode) return false;
    const starter = this.trackSignals.find((sig) => sig.stationCode === stationCode && sig.isStarter);
    if (!starter) return false;

    // The station dispatch timer is the starter's aspect control. Do not leave
    // it permanently RED because a downstream block is RED: downstream SPAD
    // enforcement is handled independently when the train front crosses it.
    if (starter.state !== 'GREEN') {
      starter.state = 'GREEN';
      starter.model.setAspectState('GREEN');
    }
    return true;
  }

  resetSignals() {
    for (let i = 0; i < this.trackSignals.length; i++) {
      const sig = this.trackSignals[i];
      sig.state = sig.baseState;
      sig.holdClearTimer = 0;
      if (sig.model && typeof sig.model.setAspectState === 'function') {
        sig.model.setAspectState(sig.baseState);
      }
    }
  }

  getUpcomingSignal(trainFrontS, isStationStopNear, dt = 0, speedKmh = 20) {
    let nearest = null;
    let minDist = Infinity;

    for (let i = 0; i < this.trackSignals.length; i++) {
      const sig = this.trackSignals[i];
      const distMeters = sig.s - trainFrontS;
      if (distMeters >= -4 && distMeters < minDist) {
        minDist = distMeters;
        nearest = sig;
      }
    }

    if (!nearest) return { id: 'CLEAR', s: trainFrontS + 750, state: 'GREEN', aspectNum: 3, distanceMeters: 750 };

    // Progressive block clearance after a clean stop: RED -> YELLOW -> GREEN.
    // Keep the staged delay so the signal doesn't flip instantly or remain stuck red.
    if (nearest.stationCode === 'BLK' && minDist <= 145 && Math.abs(speedKmh) < 2.5) {
      nearest.holdClearTimer = (nearest.holdClearTimer || 0) + dt;
      if (nearest.state === 'RED' && nearest.holdClearTimer >= 3.2) {
        nearest.state = 'YELLOW';
      } else if (nearest.state === 'YELLOW' && nearest.holdClearTimer >= 5.0) {
        nearest.state = 'GREEN';
      }
    } else if (nearest.stationCode === 'BLK' && nearest.state === 'RED' && minDist > 145) {
      nearest.holdClearTimer = 0;
    }

    const terminusCode = this.route.stations[this.route.stations.length - 1]?.code;
    let activeState = nearest.state;
    if (nearest.stationCode === terminusCode && minDist < 800) {
      // Earlier, graded approach aspects give the simulator enough distance for a believable stop.
      activeState = minDist < 500 ? 'RED' : 'YELLOW';
    } else if (isStationStopNear && minDist < 140 && nearest.state !== 'RED') {
      activeState = 'YELLOW';
    }
    nearest.state = activeState;
    nearest.model.setAspectState(activeState);

    return {
      id: nearest.id || `${nearest.stationCode}-${Math.round(nearest.s)}`,
      s: nearest.s,
      stationCode: nearest.stationCode,
      state: activeState,
      aspectNum: activeState === 'GREEN' ? 3 : activeState === 'YELLOW' ? 1 : 0,
      distanceMeters: Math.max(0, Math.round(minDist))
    };
  }

  update(dt, elapsedTime, trainS) {
    for (let i = 0; i < this.stationMeshes.length; i++) {
      const st = this.stationMeshes[i];
      st.visible = Math.abs(st.userData.s - trainS) < 4000;
    }

    for (let i = 0; i < this.shelterFans.length; i++) {
      const fan = this.shelterFans[i];
      if (fan.parent && fan.parent.visible) fan.rotation.y += dt * 4.5;
    }

    for (let i = 0; i < this.ledTextures.length; i++) {
      this.ledTextures[i].offset.x = (elapsedTime * 0.08) % 1;
    }
  }
}
