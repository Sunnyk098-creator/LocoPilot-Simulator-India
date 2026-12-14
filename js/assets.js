import * as THREE from 'three';
import { T, rng, fxPatch } from './geo.js';
import { adKey } from './signs.js';
import { OHE_CONTACT_Y, OHE_CATENARY_Y } from './route.js';
import { glowSprite } from './trains.js';

function createRNG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================================
// 1. HIGH-QUALITY BROAD-GAUGE RAILWAY TRACK (1676 mm) + SEAMLESS BRIDGE DECKS
// ============================================================================
export const GAUGE_FACE_DIST = 1.676;
export const RAIL_HEAD_W = 0.072;
export const RAIL_OFFSET = GAUGE_FACE_DIST * 0.5 + RAIL_HEAD_W * 0.5; // 0.874 m
export const RAIL_HEIGHT = 0.172;
export const PAD_THICKNESS = 0.014;
export const SLEEPER_LEN = 2.75;
export const SLEEPER_H = 0.21;
export const SLEEPER_W_BOT = 0.25;
export const SLEEPER_W_TOP = 0.19;
export const SLEEPER_SPACING = 0.65;
export const RAIL_BASE_Y = 0.28 + SLEEPER_H + PAD_THICKNESS; // 0.504 m
export const TRACK_RAIL_TOP_Y = RAIL_BASE_Y + RAIL_HEIGHT;    // 0.676 m

function createConcreteSleeperTexture() {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c6861';
  ctx.fillRect(0, 0, W, H);
  const rand = createRNG(167601);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(210,205,196,0.14)' : 'rgba(25,23,21,0.22)';
    ctx.fillRect(rand() * W, rand() * H, 3, 2);
  }
  ctx.fillStyle = 'rgba(22, 22, 24, 0.55)';
  ctx.font = '800 17px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IR  PSC-60  1676', W * 0.5, H * 0.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBallastBedTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c5852';
  ctx.fillRect(0, 0, S, S);

  const rand = createRNG(88213);
  const tones = ['#46433e', '#6c6861', '#78746c', '#3a3733', '#625d56', '#837f77'];
  for (let i = 0; i < 7500; i++) {
    ctx.fillStyle = tones[(rand() * tones.length) | 0];
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 3);
  }

  ctx.fillStyle = 'rgba(32, 24, 18, 0.28)';
  ctx.fillRect(S * 0.28, 0, 22, S);
  ctx.fillRect(S * 0.72 - 22, 0, 22, S);

  for (let k = 0; k < 4; k++) {
    const y = k * (S / 4) + 34;
    ctx.fillStyle = 'rgba(22, 20, 18, 0.28)';
    ctx.fillRect(S * 0.14, y + 36, S * 0.72, 10);
    ctx.fillStyle = '#726e66';
    ctx.fillRect(S * 0.14, y, S * 0.72, 38);
    ctx.fillStyle = '#483a30';
    ctx.fillRect(S * 0.28, y + 6, 22, 26);
    ctx.fillRect(S * 0.72 - 22, y + 6, 22, 26);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createFormationTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6f6557';
  ctx.fillRect(0, 0, S, S);
  const rand = createRNG(55412);
  const tones = ['#5e5448', '#7d7262', '#544a3e', '#867a68'];
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = tones[(rand() * tones.length) | 0];
    ctx.globalAlpha = 0.45;
    ctx.fillRect(rand() * S, rand() * S, 4 + rand() * 8, 4 + rand() * 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createPSCSleeperGeometry() {
  const halfL = SLEEPER_LEN * 0.5;
  const bevel = 0.012;
  const hwBot = SLEEPER_W_BOT * 0.5;
  const hwTop = SLEEPER_W_TOP * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hwBot, 0.0);
  shape.lineTo( hwBot, 0.0);
  shape.lineTo( hwTop + bevel, SLEEPER_H - bevel);
  shape.lineTo( hwTop, SLEEPER_H);
  shape.lineTo(-hwTop, SLEEPER_H);
  shape.lineTo(-hwTop - bevel, SLEEPER_H - bevel);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: SLEEPER_LEN - 0.02,
    bevelEnabled: false,
    steps: 1
  });
  geom.rotateY(Math.PI * 0.5);
  geom.translate(-halfL + 0.01, 0, 0);
  geom.computeVertexNormals();
  return geom;
}

export function createTrackMaterials() {
  return {
    formation: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createFormationTexture(),
      roughness: 0.94,
      metalness: 0.0
    }),
    ballast: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createBallastBedTexture(),
      roughness: 0.92,
      metalness: 0.0
    }),
    sleeper: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createConcreteSleeperTexture(),
      roughness: 0.88,
      metalness: 0.02
    }),
    railWeb: new THREE.MeshStandardMaterial({
      color: 0x786b5e,
      roughness: 0.68,
      metalness: 0.58
    }),
    railCrown: new THREE.MeshStandardMaterial({
      color: 0xb9c3cc,
      roughness: 0.31,
      metalness: 0.82
    }),
    checkRail: new THREE.MeshStandardMaterial({
      color: 0x858b91,
      roughness: 0.42,
      metalness: 0.72
    })
  };
}

/**
 * Builds a mathematically continuous curved/merging track chunk inside [c0, c1].
 * - Automatically splits earth/ballast embankment cleanly at bridge abutments (ZERO floating ballast over rivers!).
 * - Runs continuous Vignoles rails, sleepers, AND inner bridge guard rails across steel bridge decks at exact TRACK_RAIL_TOP_Y!
 */
export function buildSplineTrackChunk(route, tracks, c0, c1, mats, sleeperGeo, buildDetailedSleepers = true) {
  const group = new THREE.Group();

  const formPos = [], formUv = [], formIdx = [];
  const balPos = [], balUv = [], balIdx = [];
  const webPos = [], webIdx = [];
  const crownPos = [], crownIdx = [];
  const guardPos = [], guardIdx = [];
  const sleeperTransforms = [];

  const step = 4.0;

  const formProf = [
    { x: -3.05, y: 0.0, u: 0.0 },
    { x: -2.50, y: 0.12, u: 0.15 },
    { x:  2.50, y: 0.12, u: 0.85 },
    { x:  3.05, y: 0.0, u: 1.0 }
  ];

  const balProf = [
    { x: -2.40, y: 0.12, u: 0.0 },
    { x: -1.72, y: 0.40, u: 0.14 },
    { x:  1.72, y: 0.40, u: 0.86 },
    { x:  2.40, y: 0.12, u: 1.0 }
  ];

  const railWebProf = [
    { x: -0.074, y: 0.00 },
    { x: -0.036, y: 0.03 },
    { x: -0.036, y: 0.165 },
    { x:  0.036, y: 0.165 },
    { x:  0.036, y: 0.03 },
    { x:  0.074, y: 0.00 }
  ];

  const railCrownProf = [
    { x: -0.034, y: 0.166 },
    { x: -0.030, y: 0.173 },
    { x:  0.030, y: 0.173 },
    { x:  0.034, y: 0.166 }
  ];

  const guardProf = [
    { x: -0.025, y: 0.03 },
    { x: -0.025, y: 0.168 },
    { x:  0.025, y: 0.168 },
    { x:  0.025, y: 0.03 }
  ];

  const pushStrip = (posArr, uvArr, idxArr, samples, prof, xOffset, yBase, vScale) => {
    if (samples.length < 2) return;
    const nPts = prof.length;
    const baseVert = posArr.length / 3;
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const vCoord = sp.s / vScale;
      for (let p = 0; p < nPts; p++) {
        const px = xOffset + prof[p].x;
        const wx = sp.x + sp.rx * px;
        const wz = sp.z + sp.rz * px;
        posArr.push(wx, yBase + prof[p].y, wz);
        if (uvArr) uvArr.push(prof[p].u ?? (p / (nPts - 1)), vCoord);
      }
    }
    for (let i = 0; i < samples.length - 1; i++) {
      const rowA = baseVert + i * nPts;
      const rowB = baseVert + (i + 1) * nPts;
      for (let p = 0; p < nPts - 1; p++) {
        idxArr.push(rowA + p, rowA + p + 1, rowB + p + 1, rowA + p, rowB + p + 1, rowB + p);
      }
    }
  };

  for (let ti = 0; ti < tracks.length; ti++) {
    const t = tracks[ti];
    const sStart = Math.max(c0, t.s0);
    const sEnd = Math.min(c1, t.s1);
    if (sEnd - sStart < 0.5) continue;

    // Collect exact boundary points (including bridge abutments!) so ballast stops cleanly at bridge walls
    const sVals = [];
    const nSteps = Math.max(2, Math.ceil((sEnd - sStart) / step));
    for (let i = 0; i <= nSteps; i++) {
      sVals.push(sStart + (sEnd - sStart) * (i / nSteps));
    }
    for (let bi = 0; bi < route.bridges.length; bi++) {
      const br = route.bridges[bi];
      if (br.s0 > sStart && br.s0 < sEnd) sVals.push(br.s0);
      if (br.s1 > sStart && br.s1 < sEnd) sVals.push(br.s1);
    }
    sVals.sort((a, b) => a - b);

    const uniqueS = [sVals[0]];
    for (let i = 1; i < sVals.length; i++) {
      if (sVals[i] - uniqueS[uniqueS.length - 1] > 0.05) uniqueS.push(sVals[i]);
    }

    const samples = uniqueS.map((s) => {
      const x = route.cx(s) + t.off(s);
      const z = -s;
      const eps = 0.5;
      const sA = Math.max(t.s0, s - eps);
      const sB = Math.min(t.s1, s + eps);
      const dxds = (sB > sA) ? ((route.cx(sB) + t.off(sB)) - (route.cx(sA) + t.off(sA))) / (sB - sA) : route.slope(s);
      const len = Math.hypot(dxds, -1) || 1;
      const tx = dxds / len;
      const tz = -1 / len;
      return { s, x, z, tx, tz, rx: -tz, rz: tx, yaw: Math.atan2(-dxds, 1) };
    });

    const yLift = t.priority * 0.0025;

    // 1. Continuous Vignoles Steel Rails & Running Crowns across both land AND steel bridges!
    [-RAIL_OFFSET, RAIL_OFFSET].forEach((rOff) => {
      pushStrip(webPos, null, webIdx, samples, railWebProf, rOff, RAIL_BASE_Y + yLift, 2.0);
      pushStrip(crownPos, null, crownIdx, samples, railCrownProf, rOff, RAIL_BASE_Y + yLift, 2.0);
    });

    // 2. Ballast & Formation on Land ONLY + Twin Inner Steel Guard Rails on Bridge Decks ONLY!
    let landRun = [];
    let bridgeRun = [];
    for (let i = 0; i < samples.length - 1; i++) {
      const spA = samples[i];
      const spB = samples[i + 1];
      const midS = (spA.s + spB.s) * 0.5;
      const onBridge = Boolean(route.getBridgeAt(midS, 0));

      if (!onBridge) {
        if (landRun.length === 0) landRun.push(spA);
        landRun.push(spB);
        if (bridgeRun.length >= 2) {
          pushStrip(guardPos, null, guardIdx, bridgeRun, guardProf, -(RAIL_OFFSET - 0.16), RAIL_BASE_Y + yLift, 2.0);
          pushStrip(guardPos, null, guardIdx, bridgeRun, guardProf,  (RAIL_OFFSET - 0.16), RAIL_BASE_Y + yLift, 2.0);
        }
        bridgeRun = [];
      } else {
        if (bridgeRun.length === 0) bridgeRun.push(spA);
        bridgeRun.push(spB);
        if (landRun.length >= 2) {
          pushStrip(formPos, formUv, formIdx, landRun, formProf, 0, yLift, 6.0);
          pushStrip(balPos, balUv, balIdx, landRun, balProf, 0, yLift, 2.6);
        }
        landRun = [];
      }
    }
    if (landRun.length >= 2) {
      pushStrip(formPos, formUv, formIdx, landRun, formProf, 0, yLift, 6.0);
      pushStrip(balPos, balUv, balIdx, landRun, balProf, 0, yLift, 2.6);
    }
    if (bridgeRun.length >= 2) {
      pushStrip(guardPos, null, guardIdx, bridgeRun, guardProf, -(RAIL_OFFSET - 0.16), RAIL_BASE_Y + yLift, 2.0);
      pushStrip(guardPos, null, guardIdx, bridgeRun, guardProf,  (RAIL_OFFSET - 0.16), RAIL_BASE_Y + yLift, 2.0);
    }

    // 3. Turnout Check Rails where merging branch converges into target mainline
    if (t.targetOff) {
      const frogSamples = samples.filter((sp) => {
        const gap = Math.abs(t.off(sp.s) - t.targetOff(sp.s));
        return gap > 0.25 && gap < 2.2;
      });
      if (frogSamples.length >= 2) {
        const sideSign = (t.off(frogSamples[0].s) < t.targetOff(frogSamples[0].s)) ? 1 : -1;
        pushStrip(guardPos, null, guardIdx, frogSamples, guardProf, sideSign * (RAIL_OFFSET - 0.095), RAIL_BASE_Y + yLift + 0.004, 2.0);
      }
    }

    // 4. Instanced 3D Sleepers (both on ballasted track AND across steel bridge stringers!)
    if (buildDetailedSleepers) {
      const firstS = Math.ceil(sStart / SLEEPER_SPACING) * SLEEPER_SPACING;
      for (let s = firstS; s < sEnd; s += SLEEPER_SPACING) {
        if (t.targetOff && Math.abs(t.off(s) - t.targetOff(s)) < 2.25) continue;
        const x = route.cx(s) + t.off(s);
        const sA = Math.max(t.s0, s - 0.5);
        const sB = Math.min(t.s1, s + 0.5);
        const dxds = (sB > sA) ? ((route.cx(sB) + t.off(sB)) - (route.cx(sA) + t.off(sA))) / (sB - sA) : route.slope(s);
        sleeperTransforms.push({ x, y: 0.28 + yLift, z: -s, yaw: Math.atan2(-dxds, 1) });
      }
    }
  }

  const addMesh = (pos, uv, idx, mat, receiveShadow = true) => {
    if (pos.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = receiveShadow;
    m.frustumCulled = false; // Chunk itself is distance-managed; prevents false culling on long curved track chunks
    m.matrixAutoUpdate = false;
    group.add(m);
  };

  addMesh(formPos, formUv, formIdx, mats.formation, true);
  addMesh(balPos, balUv, balIdx, mats.ballast, true);
  addMesh(webPos, null, webIdx, mats.railWeb, true);
  addMesh(crownPos, null, crownIdx, mats.railCrown, false);
  addMesh(guardPos, null, guardIdx, mats.checkRail, false);

  if (sleeperTransforms.length > 0 && sleeperGeo) {
    const inst = new THREE.InstancedMesh(sleeperGeo, mats.sleeper, sleeperTransforms.length);
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperTransforms.length; i++) {
      const st = sleeperTransforms[i];
      dummy.position.set(st.x, st.y, st.z);
      dummy.rotation.set(0, st.yaw, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false; // CRITICAL FIX: prevents sleepers vanishing once world origin (0,0,0) leaves view!
    inst.matrixAutoUpdate = false;
    group.add(inst);
  }

  return group;
}

// ============================================================================
// 2. MONUMENTAL INDIAN RAILWAY STEEL THROUGH-TRUSS RIVER BRIDGES (Red & Grey)
//    Pushed into chunk Batch for single-draw-call Android Chrome performance!
// ============================================================================
export function pushSteelTrussBridgeIntoChunk(b, route, br, c0, c1) {
  const Lspan = br.spanLen || 60; // 60m Pratt/Warren steel through-truss spans
  const panels = 8;               // 8 x 7.5m triangular panels per span
  const pLen = Lspan / panels;
  const Htruss = 9.4;             // Tall majestic Indian railway through-truss height (clears 25kV OHE!)

  const RED_MAIN = 0x8f2c21;
  const RED_DARK = 0x6e1f16;
  const GREY_MAIN = 0x9aa4ae;
  const GREY_DARK = 0x737d87;

  const leftCol = br.style === 'grey' ? GREY_MAIN : RED_MAIN;
  const leftDark = br.style === 'grey' ? GREY_DARK : RED_DARK;
  const rightCol = br.style === 'red' ? RED_MAIN : GREY_MAIN;
  const rightDark = br.style === 'red' ? RED_DARK : GREY_DARK;

  const spanConfigs = [
    { xl: -7.6, xr: -2.8, col: leftCol, dark: leftDark, trackOffs: [-5.2] },
    { xl: -2.6, xr:  7.8, col: leftCol, dark: leftDark, trackOffs: [0.0, 5.2] },
    { xl:  8.0, xr: 18.2, col: rightCol, dark: rightDark, trackOffs: [10.4, 15.6] }
  ];

  const cxBridge = route.cx((br.s0 + br.s1) * 0.5);
  const pierCol = 0xa9a295;
  const pierCapCol = 0xc5beb0;
  const deckCol = 0x4b5158;
  const walkCol = 0x757b82;

  // Heavy Stone Masonry Entry & Exit Abutments + Flared Wing Walls extending 22m into embankments (Zero Floating Ends!)
  const addAbutment = (sPos, dir) => {
    if (sPos < c0 - 25 || sPos > c1 + 25) return;
    // Clamp placement check to the single chunk owning sPos so abutment is never duplicated
    if (sPos < c0 || sPos >= c1) return;
    b.push(cxBridge, 0, -sPos, 0);
    // Solid masonry abutment block under all 3 bridge spans (-10m to +21m, depth down to riverbed - 1.5m)
    b.box(5.3, br.depth - 1.5, dir * 10.5, 32.0, 1.5 - br.depth + 0.3, 21.6, pierCol);
    // Stepped stone coping / bridge seat cap + bearing pedestals
    b.box(5.3, -0.35, dir * 10.2, 32.8, 0.65, 22.2, pierCapCol);
    for (let si = 0; si < spanConfigs.length; si++) {
      const sc = spanConfigs[si];
      b.box(sc.xl, -0.45, 0, 0.95, 0.50, 1.6, 0x2c3036);
      b.box(sc.xr, -0.45, 0, 0.95, 0.50, 1.6, 0x2c3036);
    }
    // Flared side masonry wing walls anchoring embankment slopes into riverbanks
    [-10.6, 21.2].forEach((wx) => {
      b.box(wx, br.depth * 0.70, dir * 12.0, 1.5, -br.depth * 0.70 + 1.4, 24.0, pierCol);
      b.box(wx, 1.4, dir * 12.0, 1.8, 0.3, 24.4, pierCapCol);
    });
    b.pop();
  };

  addAbutment(br.s0, 1);  // Entry abutment at s0 (extends +Z back into approach earth embankment)
  addAbutment(br.s1, -1); // Exit abutment at s1 (extends -Z forward into exit earth embankment)

  // Repeated 60m Steel Through-Truss Spans + Concrete River Piers with Cutwaters
  for (let sp = br.s0; sp < br.s1 - 1; sp += Lspan) {
    if (sp < c0 || sp >= c1) continue;
    const isFirstSpan = (sp === br.s0);

    b.push(cxBridge, 0, -sp, 0);

    for (let si = 0; si < spanConfigs.length; si++) {
      const sc = spanConfigs[si];
      const { xl, xr, col, dark, trackOffs } = sc;
      const midX = (xl + xr) * 0.5;
      const spanW = xr - xl;

      // 1. Massive Tapered Concrete/Stone River Pier at the start of every interior span (sp > br.s0)
      if (!isFirstSpan) {
        const pierH = -0.75 - (br.depth - 1.5);
        b.box(midX, br.depth - 1.5, 0, spanW + 1.6, pierH, 3.6, pierCol);
        b.add(T.cone4, midX, br.depth - 1.5, 2.6, spanW * 0.45, pierH * 0.88, 2.9, pierCol);
        b.add(T.cone4, midX, br.depth - 1.5, -2.6, spanW * 0.45, pierH * 0.88, 2.9, pierCol);
        b.box(midX, -1.15, 0, spanW + 2.4, 0.72, 4.4, pierCapCol);
        b.box(xl, -0.45, 0, 0.9, 0.48, 1.4, 0x2c3036);
        b.box(xr, -0.45, 0, 0.9, 0.48, 1.4, 0x2c3036);
      }

      // 2. Bridge Steel Deck: Heavy Cross-Girders + Twin Longitudinal Rail Stringers under each track
      b.box(midX, -0.62, -Lspan * 0.5, spanW, 0.42, Lspan + 0.16, deckCol);
      for (let ti = 0; ti < trackOffs.length; ti++) {
        const tx = trackOffs[ti];
        b.box(tx - 0.88, -0.24, -Lspan * 0.5, 0.34, 0.52, Lspan + 0.16, dark);
        b.box(tx + 0.88, -0.24, -Lspan * 0.5, 0.34, 0.52, Lspan + 0.16, dark);
      }
      b.box(xl + 0.45, 0.16, -Lspan * 0.5, 0.72, 0.10, Lspan + 0.16, walkCol);
      b.box(xr - 0.45, 0.16, -Lspan * 0.5, 0.72, 0.10, Lspan + 0.16, walkCol);

      // 3. Left & Right Through-Truss Steel Side Frames (Sloped End-Posts, Chords, Verticals, Diagonals, Gussets!)
      for (const tx of [xl, xr]) {
        b.box(tx, -0.35, -Lspan * 0.5, 0.56, 0.72, Lspan + 0.16, col);
        b.box(tx, Htruss - 0.25, -Lspan * 0.5, 0.52, 0.56, Lspan - 2 * pLen + 0.4, col);
        b.beam(tx, 0.1, -0.2, tx, Htruss, -pLen, 0.48, col);
        b.beam(tx, Htruss, -(Lspan - pLen), tx, 0.1, -(Lspan - 0.2), 0.48, col);
        b.box(tx, 1.35, -Lspan * 0.5, 0.10, 0.10, Lspan - 0.4, dark);

        for (let i = 1; i < panels; i++) {
          const z = -i * pLen;
          b.box(tx, 0.0, z, 0.34, Htruss, 0.34, col);
          b.box(tx, 0.1, z, 0.46, 0.78, 0.92, dark);
          b.box(tx, Htruss - 0.72, z, 0.44, 0.78, 0.92, dark);

          if (i < panels - 1) {
            const zNext = -(i + 1) * pLen;
            if (i % 2 === 1) {
              b.beam(tx, Htruss - 0.2, z, tx, 0.2, zNext, 0.28, col);
            } else {
              b.beam(tx, 0.2, z, tx, Htruss - 0.2, zNext, 0.28, col);
            }
          }
        }
      }

      // 4. Overhead Transverse Portal Girders, Knee Braces, Top X-Wind Bracing & 25kV OHE Drop Brackets!
      for (let i = 1; i < panels; i++) {
        const z = -i * pLen;
        b.box(midX, -0.78, z, spanW + 0.4, 0.58, 0.46, dark);
        b.box(midX, Htruss - 0.18, z, spanW + 0.3, 0.42, 0.38, col);
        b.beam(xl + 0.1, Htruss - 1.8, z, xl + 1.8, Htruss - 0.1, z, 0.18, dark);
        b.beam(xr - 0.1, Htruss - 1.8, z, xr - 1.8, Htruss - 0.1, z, 0.18, dark);

        if (i < panels - 1) {
          const zNext = -(i + 1) * pLen;
          b.beam(xl, Htruss + 0.08, z, xr, Htruss + 0.08, zNext, 0.16, dark);
          b.beam(xr, Htruss + 0.08, z, xl, Htruss + 0.08, zNext, 0.16, dark);
        }

        if (i % 2 === 1) {
          for (let ti = 0; ti < trackOffs.length; ti++) {
            const oheX = trackOffs[ti];
            b.box(oheX, OHE_CATENARY_Y, z, 0.09, Htruss - OHE_CATENARY_Y - 0.05, 0.09, 0x7b8590);
            b.cyl(oheX, OHE_CATENARY_Y - 0.05, z, 0.09, 0.34, 0x7a3a1e);
            b.box(oheX, OHE_CONTACT_Y + 0.06, z, 0.78, 0.05, 0.05, 0x374151);
            b.box(oheX, OHE_CONTACT_Y, z, 0.05, OHE_CATENARY_Y - OHE_CONTACT_Y, 0.05, 0x6b7280);
          }
        }
      }
    }

    b.pop();
  }
}

// ============================================================================
// 3. DETAILED INDIAN URBAN MULTI-STOREY ARCHITECTURE, RAILWAY COLONIES & CABINS
//    Single-draw-call batched geometry for dense Indian railway cities!
// ============================================================================
const URBAN_PALETTES = [
  { wall: 0xebd9be, trim: 0xb45309, rail: 0x3b4859, awning: 0xb91c1c },
  { wall: 0xdce6f0, trim: 0x1d4ed8, rail: 0x223a5a, awning: 0x15803d },
  { wall: 0xefd0c6, trim: 0x9f1239, rail: 0x4a5568, awning: 0xc2410c },
  { wall: 0xe5e0d4, trim: 0x4d7c0f, rail: 0x3f434a, awning: 0x1d4ed8 },
  { wall: 0xf1e4c8, trim: 0x8f3a24, rail: 0x475569, awning: 0x166534 },
  { wall: 0xd5e3d8, trim: 0x1e5c4a, rail: 0x2d3f4a, awning: 0xb91c1c },
  { wall: 0xf3e8d2, trim: 0x7c2d12, rail: 0x334155, awning: 0x0369a1 },
  { wall: 0xe2d9e8, trim: 0x6b21a8, rail: 0x3b3a4a, awning: 0xb45309 },
  { wall: 0xede6c8, trim: 0x0f766e, rail: 0x2c3e50, awning: 0x991b1b },
  { wall: 0xd8dce2, trim: 0x334155, rail: 0x1e293b, awning: 0xca8a04 }
];

export function pushIndianApartmentBlock(b, q, A, x, y, z, ry, r, tallBias = 0) {
  const p = URBAN_PALETTES[(r() * URBAN_PALETTES.length) | 0];
  const floors = Math.max(2, Math.min(8, 2 + ((r() * 4.2 + tallBias) | 0)));
  const fh = 3.15;
  const W = 9.5 + r() * 9.0;
  const D = 8.0 + r() * 5.2;
  const Htot = floors * fh;

  b.push(x, y, z, ry);
  if (q) q.push(x, y, z, ry);

  // Plinth base & main multi-storey concrete body
  b.box(0, 0, 0, W + 0.35, 0.55, D + 0.35, 0x6b7280);
  b.box(0, 0.55, 0, W, Htot - 0.55, D, p.wall);

  // Subtle vertical architectural corner pilasters for non-blocky silhouette
  [-W * 0.48, W * 0.48].forEach((px) => {
    b.box(px, 0.55, D * 0.5 + 0.04, 0.55, Htot - 0.55, 0.24, p.trim);
  });

  // Ground-floor commercial shopfront with recessed entrance, rolling shutters & awning
  const nShops = Math.max(2, Math.floor(W / 3.8));
  for (let s = 0; s < nShops; s++) {
    const sx = -W * 0.36 + (s / Math.max(1, nShops - 1)) * (W * 0.72);
    b.box(sx, 0.55, D * 0.5 + 0.03, 2.2, 2.15, 0.08, s % 2 === 0 ? 0x27303c : 0x334155, 0, 0.25);
  }
  b.box(0, 2.75, D * 0.5 + 0.65, W + 0.30, 0.14, 1.35, p.awning);
  if (q && r() < 0.85) {
    q.quad(0, 3.24, D * 0.5 + 0.09, Math.min(W * 0.82, 7.2), 0.90, 0, A[adKey(r())]);
  }

  // Projecting balconies, steel railings, horizontal floor bands, AC units, windows & chhajjas
  const nCols = Math.max(3, Math.floor(W / 3.0));
  for (let f = 1; f < floors; f++) {
    const fy = f * fh;
    b.box(0, fy - 0.1, 0, W + 0.24, 0.20, D + 0.24, p.trim);
    const hasFullBal = (f % 2 === 1) || r() < 0.65;
    if (hasFullBal) {
      b.box(0, fy + 0.02, D * 0.5 + 0.56, W * 0.86, 0.16, 1.14, 0xcbd2da);
      b.box(0, fy + 0.18, D * 0.5 + 1.06, W * 0.86, 0.86, 0.10, p.rail);
      // Balcony vertical rail posts
      for (let bp = -3; bp <= 3; bp++) {
        b.box(bp * (W * 0.12), fy + 0.18, D * 0.5 + 1.06, 0.08, 0.90, 0.12, p.trim);
      }
    }

    for (let c = 0; c < nCols; c++) {
      const wx = -W * 0.36 + (c / Math.max(1, nCols - 1)) * (W * 0.72);
      const lit = r() < 0.45 ? 0.72 : 0.14;
      b.box(wx, fy + 1.02, D * 0.5 + 0.04, 1.32, 1.38, 0.08, 0x162536, 0, lit);
      b.box(wx, fy + 2.45, D * 0.5 + 0.24, 1.66, 0.09, 0.48, 0xd4d9df);
      // Occasional split-AC outdoor unit beside window
      if (r() < 0.32) {
        b.box(wx + 0.85, fy + 1.25, D * 0.5 + 0.22, 0.55, 0.42, 0.28, 0xe5e7eb);
      }
    }
  }

  // Rooftop parapet wall with corner piers, stair mumty tower, pergola/dish & Syntex water tanks
  b.box(0, Htot, 0, W + 0.28, 0.90, D + 0.28, p.trim);
  b.box(-W * 0.24, Htot + 0.2, -D * 0.16, 3.2, 2.75, 3.4, p.wall);
  b.box(-W * 0.24, Htot + 2.95, -D * 0.16, 3.6, 0.18, 3.8, p.trim);
  b.cyl(W * 0.26, Htot + 0.4, -D * 0.15, 0.68, 1.45, r() < 0.5 ? 0x15181c : 0x0284c7);
  b.cyl(W * 0.08, Htot + 0.4, -D * 0.22, 0.55, 1.25, r() < 0.5 ? 0x15181c : 0xf5f5f4);
  // Rooftop solar hot-water / PV installation, common on contemporary Indian apartments.
  if (r() < 0.72) {
    const panelZ = -D * 0.08;
    b.box(-W * 0.25, Htot + 0.16, panelZ, W * 0.30, 0.12, D * 0.34, 0x475569);
    for (let pi = 0; pi < 3; pi++) {
      b.box(-W * 0.25 + (pi - 1) * (W * 0.085), Htot + 0.34, panelZ,
        W * 0.075, 0.08, D * 0.30, pi === 1 ? 0x1d4ed8 : 0x164e83);
    }
    b.box(-W * 0.25, Htot + 0.40, panelZ, W * 0.31, 0.045, 0.07, 0x94a3b8);
  }
  // Small rooftop antenna and parapet corner service vent break up repeated roof silhouettes.
  if (r() < 0.58) {
    b.cyl(W * 0.39, Htot + 1.05, D * 0.20, 0.045, 2.1, 0x64748b);
    b.box(W * 0.39, Htot + 2.05, D * 0.20, 0.95, 0.08, 0.08, 0x94a3b8);
  }

  if (q && r() < 0.45) {
    q.quad(W * 0.5 + 0.06, Htot - 2.6, 0, Math.min(D * 0.85, 6.2), 1.9, Math.PI * 0.5, A[adKey(r())]);
  }

  b.pop();
  if (q) q.pop();
}

/**
 * Modern Indian Commercial Plaza / Office / Market Building with Glass Curtain Wall, Vertical Fins & Rooftop Sign
 */
export function pushIndianCommercialComplex(b, q, A, x, y, z, ry, r) {
  const floors = 3 + ((r() * 4) | 0);
  const fh = 3.4;
  const W = 13.0 + r() * 7.5;
  const D = 9.5 + r() * 4.5;
  const Htot = floors * fh;
  const frameCol = r() < 0.5 ? 0xdbe2ea : 0xe5dcd0;
  const accentCol = r() < 0.35 ? 0x1e3a8a : r() < 0.7 ? 0x0f766e : 0x9a3412;

  b.push(x, y, z, ry);
  if (q) q.push(x, y, z, ry);

  // Ground-floor double-height retail showroom lobby + entrance portico
  b.box(0, 0, 0, W, Htot, D, frameCol);
  b.box(0, 0.1, D * 0.5 + 0.05, W * 0.88, 3.0, 0.10, 0x0f253a, 0, 0.65);
  b.box(0, 3.25, D * 0.5 + 1.05, W * 0.94, 0.28, 2.15, accentCol);

  // Upper floor continuous glazed bands + vertical aluminum architectural louver fins
  for (let f = 1; f < floors; f++) {
    const fy = f * fh;
    b.box(0, fy + 0.45, D * 0.5 + 0.05, W * 0.92, 2.15, 0.10, 0x163854, 0, 0.42);
    b.box(0, fy + 2.75, D * 0.5 + 0.18, W + 0.3, 0.45, 0.38, accentCol);
  }
  const nFins = Math.max(4, Math.floor(W / 2.6));
  for (let i = 0; i <= nFins; i++) {
    const fx = -W * 0.46 + (i / nFins) * (W * 0.92);
    b.box(fx, 3.3, D * 0.5 + 0.16, 0.24, Htot - 3.3, 0.36, frameCol);
  }

  // Rooftop mechanical penthouse + illuminated commercial hoarding frame
  b.box(0, Htot, 0, W + 0.3, 1.0, D + 0.3, accentCol);
  b.box(0, Htot + 0.8, -D * 0.1, W * 0.42, 2.2, D * 0.45, 0x94a3b8);
  b.cyl(W * 0.32, Htot + 0.8, -D * 0.2, 0.72, 1.4, 0x0284c7);
  if (q) {
    b.box(0, Htot + 1.0, D * 0.42, Math.min(W * 0.78, 8.2), 2.2, 0.18, 0x1e293b);
    q.quad(0, Htot + 2.1, D * 0.42 + 0.14, Math.min(W * 0.74, 7.8), 1.95, 0, A[adKey(r())]);
  }

  b.pop();
  if (q) q.pop();
}

/**
 * Authentic North Indian Village Courtyard House (Sloped Terracotta/Tiled Roof, Verandah Pillars & Boundary Wall)
 */
export function pushIndianVillageCompound(b, x, y, z, ry, r) {
  const wallCols = [0xf2e4c9, 0xe8d0aa, 0xe6c8ba, 0xdbe6d5, 0xefe9db];
  const roofCols = [0xa8432b, 0x8f3824, 0x7c482e, 0x944830];
  const wc = wallCols[(r() * wallCols.length) | 0];
  const rc = roofCols[(r() * roofCols.length) | 0];
  const W = 7.4 + r() * 2.8;
  const D = 5.6 + r() * 2.0;

  b.push(x, y, z, ry);
  // Courtyard low boundary wall & front verandah plinth
  b.box(0, 0, 1.2, W + 3.2, 0.35, D + 4.4, 0x9c8e7a);
  b.box(0, 0.35, D * 0.5 + 3.2, W + 3.2, 1.15, 0.26, wc);
  b.box(-(W * 0.5 + 1.5), 0.35, 1.2, 0.26, 1.15, D + 4.2, wc);
  b.box( (W * 0.5 + 1.5), 0.35, 1.2, 0.26, 1.15, D + 4.2, wc);

  // Main dwelling & pitched terracotta tiled roof
  b.box(0, 0.35, -0.4, W, 3.1, D, wc);
  b.roof(0, 3.45, -0.4, D + 1.2, 1.95, W + 1.1, rc, Math.PI * 0.5);
  // Verandah lean-to roof & pillars
  b.add(T.wedge, 0, 2.55, D * 0.5 + 0.7, W + 0.5, 0.85, 2.1, rc);
  [-W * 0.44, 0, W * 0.44].forEach((px) => {
    b.box(px, 0.35, D * 0.5 + 1.55, 0.26, 2.3, 0.26, 0xf8f5ee);
  });
  // Painted wooden door, traditional frame, ventilator and shuttered windows
  b.box(-1.2, 0.35, D * 0.5 - 0.38, 1.15, 2.05, 0.08, 0x1d4e89);
  b.box(-1.2, 1.42, D * 0.5 - 0.31, 1.32, 0.10, 0.12, 0xd6b58a);
  b.box(-1.2, 0.35, D * 0.5 - 0.31, 1.32, 2.18, 0.10, 0x8a5438);
  b.box(-1.2, 2.62, D * 0.5 - 0.34, 0.82, 0.28, 0.10, 0xe9dfc8);
  b.box( 1.6, 1.35, D * 0.5 - 0.38, 1.10, 1.05, 0.08, 0x26323c, 0, 0.45);
  b.box( 1.6, 1.35, D * 0.5 - 0.29, 1.26, 1.20, 0.08, 0xd9d0bd);
  b.box( 1.6, 1.35, D * 0.5 - 0.23, 0.08, 1.02, 0.05, 0xb9a98e);
  b.box( 1.6, 1.35, D * 0.5 - 0.23, 1.08, 0.07, 0.05, 0xb9a98e);
  // Small verandah plinth steps and a shaded roof-edge fascia add readable depth at distance.
  b.box(-1.2, 0.12, D * 0.5 + 0.05, 1.65, 0.20, 0.62, 0x9b8a75);
  b.box(0, 3.35, D * 0.5 + 1.68, W + 0.85, 0.13, 0.18, rc);
  b.pop();
}

export function pushRailwayColonyBlock(b, x, y, z, ry, r) {
  const W = 18.0, D = 8.4, Htot = 6.6;
  b.push(x, y, z, ry);
  // Iconic Indian Railways ochre-cream staff quarter block with brick-red cornice & veranda arches
  b.box(0, 0, 0, W, Htot, D, 0xf0e1be);
  b.box(0, 0, 0, W + 0.2, 0.5, D + 0.2, 0x8b8378);
  b.box(0, 3.2, 0, W + 0.28, 0.26, D + 0.28, 0xa83828);
  b.box(0, Htot, 0, W + 0.32, 0.65, D + 0.32, 0xa83828);
  // Front veranda columns & shaded doorways/windows
  for (let i = -3; i <= 3; i++) {
    const cx = i * 2.5;
    b.box(cx, 0.5, D * 0.5 + 0.9, 0.32, Htot - 0.5, 0.32, 0xf8f3e6);
    if (i < 3) {
      b.box(cx + 1.25, 1.2, D * 0.5 + 0.04, 1.2, 1.4, 0.08, 0x1e2c38, 0, 0.5);
      b.box(cx + 1.25, 4.4, D * 0.5 + 0.04, 1.2, 1.4, 0.08, 0x1e2c38, 0, 0.5);
    }
  }
  b.box(0, 3.25, D * 0.5 + 0.5, W, 0.18, 1.2, 0xd4cfc2);
  b.box(0, 3.43, D * 0.5 + 1.05, W, 0.85, 0.12, 0xf0e1be);
  b.box(0, Htot - 0.1, D * 0.5 + 0.5, W, 0.22, 1.2, 0xd4cfc2);
  b.cyl(W * 0.3, Htot + 0.4, -1.5, 0.65, 1.35, 0x181c20);
  b.pop();
}

export function pushSignalCabin(b, q, A, x, y, z, ry, isCabinA = true) {
  b.push(x, y, z, ry);
  if (q) q.push(x, y, z, ry);
  // Two-storey Indian Railways Route Relay Interlocking (RRI) / Signal Cabin
  b.box(0, 0, 0, 5.2, 3.4, 9.6, 0xe8d9b0);
  b.box(0, 3.4, 0, 5.6, 0.26, 10.0, 0xb92b27);
  b.box(0, 3.66, 0, 5.4, 2.8, 9.8, 0xf2ece0);
  // Wrap-around signalman observation glass windows
  b.box(0, 4.5, 0, 5.48, 1.25, 8.2, 0x142636, 0, 0.8);
  b.box(0, 6.46, 0, 6.2, 0.24, 10.6, 0x94a3b8);
  if (q) {
    const key = isCabinA ? 'cabinA' : 'cabinB';
    q.quad(2.76, 2.4, 0, 2.8, 1.05, Math.PI * 0.5, A[key]);
    q.quad(-2.76, 2.4, 0, 2.8, 1.05, -Math.PI * 0.5, A[key]);
  }
  b.pop();
  if (q) q.pop();
}

// ============================================================================
// 4. EXISTING PROVIDED STATION PROPS & HOUSES (Chair, Dustbin, Planter, Houses, Signal, ROB)
// ============================================================================
function createPerforatedSteelTex() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0.0, '#d2d9e2');
  grad.addColorStop(1.0, '#aeb8c5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#28313e';
  for (let row = 0; row * 16 < S; row++) {
    const off = (row % 2) * 8;
    for (let col = 0; col * 16 < S; col++) {
      ctx.beginPath();
      ctx.arc(col * 16 + off + 6, row * 16 + 6, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPlatformChairModel() {
  const bench = new THREE.Group();
  const matSeat = new THREE.MeshStandardMaterial({ map: createPerforatedSteelTex(), roughness: 0.34, metalness: 0.84, side: THREE.DoubleSide });
  const matBlue = new THREE.MeshStandardMaterial({ color: 0x164e9e, roughness: 0.44, metalness: 0.38 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.52, metalness: 0.80 });

  const seatY = 0.44;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.055, 0.055), matDark);
  beam.position.set(0, seatY - 0.055, 0.02);
  bench.add(beam);

  const seatShape = new THREE.Shape();
  seatShape.moveTo(0.24, -0.02);
  seatShape.quadraticCurveTo(0.25, 0.02, 0.18, 0.025);
  seatShape.lineTo(-0.14, 0.015);
  seatShape.quadraticCurveTo(-0.21, 0.02, -0.23, 0.09);
  seatShape.lineTo(-0.28, 0.44);
  seatShape.lineTo(-0.32, 0.465);
  seatShape.lineTo(-0.245, 0.08);
  seatShape.lineTo(-0.14, 0.00);
  seatShape.lineTo(0.18, 0.01);
  seatShape.closePath();

  const bucketGeo = new THREE.ExtrudeGeometry(seatShape, { depth: 0.54, bevelEnabled: false });
  bucketGeo.rotateY(-Math.PI * 0.5);
  bucketGeo.translate(0.27, 0, 0);

  [-0.60, 0.0, 0.60].forEach((sx) => {
    const shell = new THREE.Mesh(bucketGeo, matSeat);
    shell.position.set(sx, seatY, 0);
    bench.add(shell);
  });

  [-0.82, 0.82].forEach((lx) => {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), matBlue);
    frontLeg.position.set(lx, 0.22, 0.16);
    frontLeg.rotation.x = -0.24;
    const rearLeg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), matBlue);
    rearLeg.position.set(lx, 0.22, -0.15);
    rearLeg.rotation.x = 0.24;
    bench.add(frontLeg, rearLeg);
  });
  return bench;
}

function createBinLabelTex(bgHex, hindiTitle, engTitle) {
  const W = 256, H = 320;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '800 24px sans-serif'; ctx.fillText('USE ME', W * 0.5, 92);
  ctx.font = '800 28px "Nirmala UI", sans-serif'; ctx.fillText(hindiTitle, W * 0.5, 175);
  ctx.font = '900 24px sans-serif'; ctx.fillText(engTitle, W * 0.5, 215);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildPlatformDustbinModel() {
  const grp = new THREE.Group();
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.48, metalness: 0.80 });
  const matGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 });
  const matBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
  const matGreenFront = new THREE.MeshStandardMaterial({ map: createBinLabelTex('#15803d', 'गीला कचरा', 'WET WASTE'), roughness: 0.40 });
  const matBlueFront = new THREE.MeshStandardMaterial({ map: createBinLabelTex('#1d4ed8', 'सूखा कचरा', 'DRY WASTE'), roughness: 0.40 });

  [-0.48, 0, 0.48].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.05, 8), matDark);
    post.position.set(px, 0.525, 0);
    grp.add(post);
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.48), matDark);
  canopy.position.set(0, 1.07, 0);
  grp.add(canopy);

  [
    { x: -0.24, sideMat: matGreen, frontMat: matGreenFront },
    { x:  0.24, sideMat: matBlue,  frontMat: matBlueFront }
  ].forEach((b) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.40, 0.66, 0.36),
      [b.sideMat, b.sideMat, b.sideMat, matDark, b.frontMat, b.frontMat]
    );
    body.position.set(b.x, 0.49, 0);
    grp.add(body);
  });
  return grp;
}

export function buildFlowerPlanterModel() {
  const grp = new THREE.Group();
  const rand = createRNG(44118);
  const matStone = new THREE.MeshStandardMaterial({ color: 0xc8bfb0, roughness: 0.84 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xb65d38, roughness: 0.76 });
  const matSoil = new THREE.MeshStandardMaterial({ color: 0x3b291c, roughness: 0.96 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.62, 1.08), matStone);
  box.position.y = 0.31;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 1.16), matTrim);
  rim.position.y = 0.64;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.86), matSoil);
  soil.position.y = 0.65;
  grp.add(box, rim, soil);

  const leafInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.54 }), 44);
  const blooms = [0xef4444, 0xf97316, 0xfacc15, 0x2a702d, 0x388839, 0x4ca346];
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < 44; i++) {
    dummy.position.set((rand() - 0.5) * 1.9, 0.82 + rand() * 0.34, (rand() - 0.5) * 0.68);
    dummy.scale.setScalar(0.8 + rand() * 0.45);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    leafInst.setColorAt(i, col.setHex(blooms[(rand() * blooms.length) | 0]));
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  grp.add(leafInst);
  return grp;
}

function createPlasterTexture(baseHex, accentHex) {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = accentHex; ctx.fillRect(0, S - 26, S, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildIndianHouseModel1() {
  const house = new THREE.Group();
  const matWall = new THREE.MeshStandardMaterial({ map: createPlasterTexture('#f4e7cf', '#d97706'), roughness: 0.84 });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0xc25934, roughness: 0.72 });
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0x7c8591, roughness: 0.88 });
  const matRoof = new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.86 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.56 });
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.52 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x0f2942, roughness: 0.15, metalness: 0.5 });
  const matTank = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38 });

  const W = 8.4, D = 6.6, plinthH = 0.52, wallH = 3.25;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, plinthH, D + 1.85), matPlinth);
  plinth.position.set(0, plinthH * 0.5, 0.82);
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, D), matWall);
  mainBody.position.set(0, plinthH + wallH * 0.5, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.16, D + 0.14), matTrim);
  lintel.position.set(0, plinthH + 2.35, 0);
  const verRoof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, 0.20, 2.0), matRoof);
  verRoof.position.set(0, plinthH + wallH - 0.12, D * 0.5 + 0.9);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.45, 0.18, D + 0.45), matRoof);
  slab.position.set(0, plinthH + wallH + 0.09, 0);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.15, 12), matTank);
  tank.position.set(2.4, plinthH + wallH + 0.72, -1.6);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.08, 0.08), matWood);
  door.position.set(-1.6, plinthH + 1.05, D * 0.5 + 0.04);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.22, 0.06), matGlass);
  win.position.set(1.65, plinthH + 1.48, D * 0.5 + 0.04);
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.38, 0.075), matWhite);
  winFrame.position.set(1.65, plinthH + 1.48, D * 0.5 + 0.015);
  const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.2, 0.085), matWood);
  winMullionV.position.set(1.65, plinthH + 1.48, D * 0.5 + 0.09);
  const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.055, 0.085), matWood);
  winMullionH.position.set(1.65, plinthH + 1.48, D * 0.5 + 0.09);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.62), matTrim);
  awning.position.set(1.65, plinthH + 2.22, D * 0.5 + 0.28);
  const sideWindows = [];
  for (const side of [-1, 1]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 1.25), matGlass);
    sideWin.position.set(side * (W * 0.5 + 0.035), plinthH + 1.55, -0.9);
    sideWindows.push(sideWin);
  }
  const parapetFront = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.48, 0.18), matWhite);
  parapetFront.position.set(0, plinthH + wallH + 0.34, D * 0.5 - 0.08);
  house.add(plinth, mainBody, lintel, verRoof, slab, tank, door, win, winFrame, winMullionV, winMullionH, awning, ...sideWindows, parapetFront);

  [-3.85, -0.55, 3.85].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH - 0.20, 0.28), matWhite);
    col.position.set(px, plinthH + (wallH - 0.20) * 0.5, D * 0.5 + 1.6);
    house.add(col);
  });
  return house;
}

export function buildIndianHouseModel2() {
  const house = new THREE.Group();
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xf6f7f9, roughness: 0.78 });
  const matCharcoal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const matStone = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.55 });
  const matBalGlass = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 });
  const matWin = new THREE.MeshStandardMaterial({ color: 0x0c243c, roughness: 0.15, metalness: 0.55 });

  const W = 8.8, D = 7.4, plinthH = 0.48, floorH = 3.15;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, plinthH, D + 0.5), matCharcoal);
  plinth.position.set(0, plinthH * 0.5, 0.1);
  const gfBody = new THREE.Mesh(new THREE.BoxGeometry(W, floorH, D), matWhite);
  gfBody.position.set(0, plinthH + floorH * 0.5, 0);
  const stonePier = new THREE.Mesh(new THREE.BoxGeometry(1.45, floorH * 2 + 0.3, 0.36), matStone);
  stonePier.position.set(-3.4, plinthH + floorH + 0.1, D * 0.5 + 0.12);
  const woodFeat = new THREE.Mesh(new THREE.BoxGeometry(1.65, floorH + 0.1, 0.28), matWood);
  woodFeat.position.set(3.2, plinthH + floorH * 1.5 + 0.18, D * 0.5 + 0.10);
  const slab1 = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.22, D + 0.4), matCharcoal);
  slab1.position.set(0, plinthH + floorH + 0.11, 0);
  const balSlab = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.20, 1.65), matWhite);
  balSlab.position.set(1.1, plinthH + floorH + 0.11, D * 0.5 + 0.98);
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.95, 0.04), matBalGlass);
  frontGlass.position.set(1.1, plinthH + floorH + 0.72, D * 0.5 + 1.75);
  const ffBody = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, floorH, D - 0.3), matWhite);
  ffBody.position.set(0, plinthH + floorH + 0.22 + floorH * 0.5, -0.1);
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.24, D + 1.8), matCharcoal);
  roofSlab.position.set(0.2, plinthH + floorH * 2 + 0.34, 0.65);
  const winGF = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.45, 0.08), matWin);
  winGF.position.set(1.85, plinthH + 1.55, D * 0.5 + 0.03);
  const upperWindowA = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.32, 0.07), matWin);
  upperWindowA.position.set(-2.1, plinthH + floorH + 1.8, D * 0.5 + 0.08);
  const upperWindowB = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.32, 0.07), matWin);
  upperWindowB.position.set(0.0, plinthH + floorH + 1.8, D * 0.5 + 0.08);
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.10, 0.12), matCharcoal);
  balconyRail.position.set(1.1, plinthH + floorH + 0.32, D * 0.5 + 1.82);
  const balconyPosts = [];
  for (let i = 0; i < 7; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.07), matCharcoal);
    post.position.set(-1.45 + i * 0.85, plinthH + floorH + 0.68, D * 0.5 + 1.82);
    balconyPosts.push(post);
  }
  const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.52, 0.16), matWhite);
  roofParapet.position.set(0.2, plinthH + floorH * 2 + 0.70, D * 0.5 + 0.58);
  house.add(plinth, gfBody, stonePier, woodFeat, slab1, balSlab, frontGlass, ffBody, roofSlab, winGF, upperWindowA, upperWindowB, balconyRail, ...balconyPosts, roofParapet);
  return house;
}

// ============================================================================
// 4B. UPLOADED MODEL 05 — REALISTIC INDIAN 3-ASPECT LED SIGNAL + PEDESTRIAN UNIT
//     Faithfully ported from traffic light.html with shared mobile-friendly geometries
//     and connected directly to Bharat Express RED / YELLOW / GREEN signalling!
// ============================================================================
let SHARED_SIG = null;

function createPedestrianDisplayTex() {
  const W = 256, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090d16'; ctx.fillRect(0, 0, W, H);

  // Top Red Standing Pedestrian Icon
  ctx.fillStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(128, 86, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(108, 114, 40, 62);
  ctx.fillRect(110, 176, 14, 54);
  ctx.fillRect(132, 176, 14, 54);

  ctx.strokeStyle = '#334155'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(20, 256); ctx.lineTo(236, 256); ctx.stroke();

  // Bottom Green Walking Pedestrian Icon
  ctx.fillStyle = '#22c55e';
  ctx.beginPath(); ctx.arc(128, 314, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(110, 342, 36, 56);
  ctx.save(); ctx.translate(120, 398); ctx.rotate(0.32); ctx.fillRect(-7, 0, 14, 56); ctx.restore();
  ctx.save(); ctx.translate(136, 398); ctx.rotate(-0.36); ctx.fillRect(-7, 0, 14, 56); ctx.restore();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createSunVisorGeometry(radius = 0.165, length = 0.25) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, -0.15, Math.PI + 0.15, false);
  shape.absarc(0, 0, radius - 0.012, Math.PI + 0.15, -0.15, true);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 1 });
  geom.computeVertexNormals();
  return geom;
}

function getSharedSignalAssets() {
  if (SHARED_SIG) return SHARED_SIG;
  const pedTex = createPedestrianDisplayTex();

  // Concentric 61-LED bulb matrix offsets inside each circular aspect module
  const ledOffsets = [[0, 0]];
  const rings = [
    { r: 0.032, count: 6 },
    { r: 0.064, count: 12 },
    { r: 0.096, count: 18 },
    { r: 0.126, count: 24 }
  ];
  rings.forEach((rg) => {
    for (let k = 0; k < rg.count; k++) {
      const a = (k / rg.count) * Math.PI * 2;
      ledOffsets.push([Math.cos(a) * rg.r, Math.sin(a) * rg.r]);
    }
  });

  SHARED_SIG = {
    matConcrete: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 }),
    matPoleGalv: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.82 }),
    matPoleYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.2 }),
    matPoleBlack: new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.48, metalness: 0.3 }),
    matHousingDark: new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.45, metalness: 0.65 }),
    matBackingYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.40, metalness: 0.25 }),
    matChrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.20, metalness: 0.94 }),
    matLens: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.28 }),
    matPedScreen: new THREE.MeshStandardMaterial({ map: pedTex, emissiveMap: pedTex, emissive: 0xffffff, emissiveIntensity: 0.72, roughness: 0.25 }),

    plinthGeo: new THREE.BoxGeometry(0.68, 0.22, 0.68),
    flangeGeo: new THREE.CylinderGeometry(0.22, 0.24, 0.03, 14),
    boltGeo: new THREE.CylinderGeometry(0.014, 0.014, 0.05, 6),
    bandGeo: new THREE.CylinderGeometry(0.068, 0.074, 1.65 / 6, 12),
    upperPoleGeo: new THREE.CylinderGeometry(0.056, 0.068, 3.0, 12),
    finialGeo: new THREE.SphereGeometry(0.062, 10, 8),
    hatchGeo: new THREE.BoxGeometry(0.11, 0.34, 0.14),
    jboxGeo: new THREE.BoxGeometry(0.24, 0.32, 0.18),
    conduitGeo: new THREE.CylinderGeometry(0.014, 0.014, 1.85, 6),
    clampGeo: new THREE.CylinderGeometry(0.072, 0.072, 0.06, 12),
    armGeo: new THREE.BoxGeometry(0.06, 0.05, 0.22),
    backplateGeo: new THREE.BoxGeometry(0.54, 1.32, 0.025),
    mainBoxGeo: new THREE.BoxGeometry(0.42, 1.18, 0.22),
    backDiscGeo: new THREE.CircleGeometry(0.15, 18),
    lensGeo: new THREE.CircleGeometry(0.152, 18),
    bezelGeo: new THREE.TorusGeometry(0.158, 0.014, 6, 18),
    visorGeo: createSunVisorGeometry(0.165, 0.25),
    ledBulbGeo: new THREE.SphereGeometry(0.011, 6, 5),
    pedBracketGeo: new THREE.BoxGeometry(0.18, 0.05, 0.05),
    pedBoxGeo: new THREE.BoxGeometry(0.26, 0.50, 0.16),
    pedScreenGeo: new THREE.PlaneGeometry(0.21, 0.44),
    pedHoodGeo: new THREE.BoxGeometry(0.26, 0.02, 0.12),
    ledOffsets
  };
  return SHARED_SIG;
}

export function buildTrafficSignalModel() {
  const S = getSharedSignalAssets();
  const root = new THREE.Group();

  // Per-signal LED materials driven dynamically by RED / YELLOW / GREEN railway signal state
  const matRedLED   = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1e1e, emissiveIntensity: 0.08, roughness: 0.2 });
  const matAmberLED = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xffaa00, emissiveIntensity: 0.08, roughness: 0.2 });
  const matGreenLED = new THREE.MeshStandardMaterial({ color: 0x22ff55, emissive: 0x00ff3b, emissiveIntensity: 4.2, roughness: 0.16, metalness: 0.02 });

  // 1. Concrete Mounting Foundation, Base Flange & 4 Anchor Bolts (flush at y = 0)
  const plinth = new THREE.Mesh(S.plinthGeo, S.matConcrete);
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  root.add(plinth);

  const baseFlange = new THREE.Mesh(S.flangeGeo, S.matHousingDark);
  baseFlange.position.y = 0.235;
  root.add(baseFlange);

  for (let a = 0; a < 4; a++) {
    const ang = (a / 4) * Math.PI * 2 + Math.PI * 0.25;
    const bolt = new THREE.Mesh(S.boltGeo, S.matChrome);
    bolt.position.set(Math.cos(ang) * 0.165, 0.26, Math.sin(ang) * 0.165);
    root.add(bolt);
  }

  // 2. Vertical Metal Signal Pole with 6 Indian Black-and-Yellow Safety Bands & Galvanized Upper Shaft
  const bandH = 1.65 / 6;
  for (let b = 0; b < 6; b++) {
    const seg = new THREE.Mesh(S.bandGeo, b % 2 === 0 ? S.matPoleBlack : S.matPoleYellow);
    seg.position.y = 0.25 + (b + 0.5) * bandH;
    root.add(seg);
  }

  const upperPole = new THREE.Mesh(S.upperPoleGeo, S.matPoleGalv);
  upperPole.position.y = 0.25 + 1.65 + 1.5;
  root.add(upperPole);

  const finialCap = new THREE.Mesh(S.finialGeo, S.matPoleGalv);
  finialCap.position.y = 4.90;
  root.add(finialCap);

  // Maintenance Access Hatch, Electrical Junction Box & Conduit
  const hatch = new THREE.Mesh(S.hatchGeo, S.matHousingDark);
  hatch.position.set(0, 0.95, 0.02);
  const junctionBox = new THREE.Mesh(S.jboxGeo, S.matHousingDark);
  junctionBox.position.set(-0.16, 2.35, 0);
  const conduit = new THREE.Mesh(S.conduitGeo, S.matChrome);
  conduit.position.set(-0.075, 3.25, 0);
  root.add(hatch, junctionBox, conduit);

  // 3. Main 3-Aspect Signal Head (Red STOP = +0.38, Amber CAUTION = 0.0, Green PROCEED = -0.38)
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 3.95, 0.22);

  [-0.48, 0.48].forEach((by) => {
    const clamp = new THREE.Mesh(S.clampGeo, S.matHousingDark);
    clamp.position.set(0, by, -0.22);
    const arm = new THREE.Mesh(S.armGeo, S.matHousingDark);
    arm.position.set(0, by, -0.11);
    headGrp.add(clamp, arm);
  });

  const backplate = new THREE.Mesh(S.backplateGeo, S.matBackingYellow);
  backplate.position.set(0, 0, -0.09);
  const mainBox = new THREE.Mesh(S.mainBoxGeo, S.matHousingDark);
  headGrp.add(backplate, mainBox);

  const glowRed = glowSprite(0xff2828, 1.35);
  glowRed.position.set(0, 0.38, 0.22);
  const glowAmber = glowSprite(0xffb81c, 1.35);
  glowAmber.position.set(0, 0.00, 0.22);
  const glowGreen = glowSprite(0x00ff3b, 1.75);
  glowGreen.position.set(0, -0.38, 0.22);
  headGrp.add(glowRed, glowAmber, glowGreen);

  const aspects = [
    { y:  0.38, mat: matRedLED },
    { y:  0.00, mat: matAmberLED },
    { y: -0.38, mat: matGreenLED }
  ];

  const dummy = new THREE.Object3D();
  aspects.forEach((asp) => {
    const mod = new THREE.Group();
    mod.position.set(0, asp.y, 0.11);

    const backDisc = new THREE.Mesh(S.backDiscGeo, S.matHousingDark);
    backDisc.position.z = 0.004;
    mod.add(backDisc);

    const ledInst = new THREE.InstancedMesh(S.ledBulbGeo, asp.mat, S.ledOffsets.length);
    for (let i = 0; i < S.ledOffsets.length; i++) {
      dummy.position.set(S.ledOffsets[i][0], S.ledOffsets[i][1], 0.012);
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);
    }
    ledInst.instanceMatrix.needsUpdate = true;
    mod.add(ledInst);

    const lens = new THREE.Mesh(S.lensGeo, S.matLens);
    lens.position.z = 0.024;
    const bezel = new THREE.Mesh(S.bezelGeo, S.matHousingDark);
    bezel.position.z = 0.022;
    const visor = new THREE.Mesh(S.visorGeo, S.matHousingDark);
    visor.position.z = 0.01;
    mod.add(lens, bezel, visor);

    headGrp.add(mod);
  });
  root.add(headGrp);

  // 4. Side-Mounted Pedestrian / Auxiliary Indicator Attachment
  const pedGrp = new THREE.Group();
  pedGrp.position.set(0.24, 2.55, 0.06);
  pedGrp.rotation.y = 0.35;

  const pedBracket = new THREE.Mesh(S.pedBracketGeo, S.matHousingDark);
  pedBracket.position.set(-0.14, 0, -0.04);
  const pedBox = new THREE.Mesh(S.pedBoxGeo, S.matHousingDark);
  const pedScreen = new THREE.Mesh(S.pedScreenGeo, S.matPedScreen);
  pedScreen.position.z = 0.082;
  const pedHood = new THREE.Mesh(S.pedHoodGeo, S.matHousingDark);
  pedHood.position.set(0, 0.24, 0.13);
  pedGrp.add(pedBracket, pedBox, pedScreen, pedHood);
  root.add(pedGrp);

  const setAspectState = (stateName) => {
    const isRed = stateName === 'RED';
    const isYel = stateName === 'YELLOW';
    const isGrn = stateName === 'GREEN';

    matRedLED.emissiveIntensity   = isRed ? 2.8 : 0.06;
    matAmberLED.emissiveIntensity = isYel ? 2.8 : 0.06;
    matGreenLED.emissiveIntensity = isGrn ? 4.2 : 0.015;
    matGreenLED.color.setHex(isGrn ? 0x22ff55 : 0x14502b);
    matGreenLED.emissive.setHex(isGrn ? 0x00ff3b : 0x00330b);

    glowRed.visible   = isRed;
    glowAmber.visible = isYel;
    glowGreen.visible = isGrn;
  };

  setAspectState('GREEN');
  return { mesh: root, setAspectState };
}

export function buildRoadOverbridgeModel() {
  const grp = new THREE.Group();
  const concMat = new THREE.MeshStandardMaterial({ color: 0xb8bec6, roughness: 0.84 });
  const darkRoadMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.90 });
  const yellowBarMat = new THREE.MeshStandardMaterial({ color: 0xf5c518, roughness: 0.5 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(84, 1.2, 11.0), concMat);
  deck.position.set(5, 9.5, 0);
  const roadTop = new THREE.Mesh(new THREE.BoxGeometry(84, 0.12, 9.4), darkRoadMat);
  roadTop.position.set(5, 10.15, 0);
  grp.add(deck, roadTop);

  [-5.1, 5.1].forEach((bz) => {
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(84, 1.1, 0.42), concMat);
    barrier.position.set(5, 10.65, bz);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(84, 0.16, 0.16), yellowBarMat);
    rail.position.set(5, 11.4, bz);
    grp.add(barrier, rail);
  });

  [-32, -13.5, 23.5, 42].forEach((px) => {
    [-3.4, 3.4].forEach((pz) => {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 9.3, 12), concMat);
      pier.position.set(px, 4.65, pz);
      grp.add(pier);
    });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 10.6), concMat);
    cap.position.set(px, 8.7, 0);
    grp.add(cap);
  });

  return grp;
}

// ============================================================================
// 5. PROCEDURAL ROCKS, BOULDERS, ROCKY HILL OUTCROPS & NATURAL VEGETATION
// ============================================================================
const ROCK_PALETTE = [0x827d75, 0x918a80, 0x726d65, 0x9e9587, 0x7b746a];

/**
 * Multi-stone irregular rock cluster (small / medium / large boulders + talus stones)
 */
export function pushRockCluster(b, x, y, z, scale, r) {
  const count = 2 + ((r() * 4) | 0);
  for (let i = 0; i < count; i++) {
    const ox = (i === 0 ? 0 : (r() - 0.5) * 3.2 * scale);
    const oz = (i === 0 ? 0 : (r() - 0.5) * 3.2 * scale);
    const sx = (0.75 + r() * 1.45) * scale * (i === 0 ? 1.25 : 0.72);
    const sy = (0.48 + r() * 0.92) * scale * (i === 0 ? 1.1 : 0.65);
    const sz = (0.70 + r() * 1.35) * scale * (i === 0 ? 1.2 : 0.72);
    const col = ROCK_PALETTE[(r() * ROCK_PALETTE.length) | 0];
    b.add(T.blob0, x + ox, y - sy * 0.25, z + oz, sx, sy, sz, col, r() * 6.28, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4);
  }
}

/**
 * Large layered rocky hillside outcrop for foothill and mountain valley slopes
 */
export function pushRockyOutcrop(b, x, y, z, scale, r) {
  const slabs = 3 + ((r() * 3) | 0);
  for (let i = 0; i < slabs; i++) {
    const ox = (r() - 0.5) * 7.5 * scale;
    const oz = (r() - 0.5) * 7.5 * scale;
    const sx = (3.4 + r() * 4.6) * scale;
    const sy = (2.2 + r() * 3.8) * scale;
    const sz = (3.2 + r() * 4.4) * scale;
    const col = ROCK_PALETTE[(r() * ROCK_PALETTE.length) | 0];
    b.add(T.blob0, x + ox, y - sy * 0.3, z + oz, sx, sy, sz, col, r() * 6.28, (r() - 0.5) * 0.35, (r() - 0.5) * 0.35);
  }
}

/**
 * Natural Indian trackside shrubs, wild grass tufts & flowering scrub bushes (sways softly in wind!)
 */
export function pushTracksideShrub(b, x, y, z, scale, r) {
  const greens = [0x5c913b, 0x6ca246, 0x4e8032, 0x7db04c, 0x88a44d];
  const n = 2 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const ox = (r() - 0.5) * 1.4 * scale;
    const oz = (r() - 0.5) * 1.4 * scale;
    const w = (0.75 + r() * 0.95) * scale;
    const h = (0.45 + r() * 0.70) * scale;
    b.add(T.blob0, x + ox, y - 0.08, z + oz, w, h, w * (0.85 + r() * 0.3), greens[(r() * greens.length) | 0], r() * 6.28, 0, 0, -0.7);
  }
  // Occasional warm marigold / lantana wildflower bush accent
  if (r() < 0.22) {
    const flCol = r() < 0.5 ? 0xeab308 : 0xf97316;
    b.add(T.blob0, x, y + 0.35 * scale, z, 0.45 * scale, 0.35 * scale, 0.45 * scale, flCol, r() * 6.28, 0, 0, -0.6);
  }
}

let SHARED_FOLIAGE = null;
/**
 * Shared sculpted instanced foliage & shoulder stone prototypes for high-density trackside detail
 * without drawing-call bloat or blocky primitives.
 */
export function createTracksideFoliageAssets() {
  if (SHARED_FOLIAGE) return SHARED_FOLIAGE;
  const rand = createRNG(66231);

  // 1. Sculpted 9-blade arching grass tuft (base embedded -0.06m so zero floating on sloped ground)
  const gPos = [], gNorm = [], gCol = [], gE = [], gIdx = [];
  let vBase = 0;
  for (let b = 0; b < 9; b++) {
    const az = (b / 9) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const ca = Math.cos(az), sa = Math.sin(az);
    const rx = -sa, rz = ca;
    const radOff = 0.05 + rand() * 0.24;
    const cx = ca * radOff, cz = sa * radOff;
    const h = 0.44 + rand() * 0.42;
    const lean = 0.14 + rand() * 0.22;
    const w0 = 0.065 + rand() * 0.025;
    const w1 = w0 * 0.55;
    const tint = 0.85 + rand() * 0.25;

    // 5 vertices per curved blade: base-L, base-R, mid-L, mid-R, tip
    const pts = [
      [cx - rx * w0, -0.06, cz - rz * w0, 0.72 * tint, 0.0],
      [cx + rx * w0, -0.06, cz + rz * w0, 0.72 * tint, 0.0],
      [cx + ca * lean * 0.42 - rx * w1, h * 0.52, cz + sa * lean * 0.42 - rz * w1, 0.94 * tint, -0.18],
      [cx + ca * lean * 0.42 + rx * w1, h * 0.52, cz + sa * lean * 0.42 + rz * w1, 0.94 * tint, -0.18],
      [cx + ca * lean, h, cz + sa * lean, 1.12 * tint, -0.45]
    ];
    for (let k = 0; k < pts.length; k++) {
      gPos.push(pts[k][0], pts[k][1], pts[k][2]);
      gNorm.push(ca * 0.35, 0.94, sa * 0.35);
      const cVal = pts[k][3];
      gCol.push(cVal * 0.92, cVal, cVal * 0.82);
      gE.push(pts[k][4]);
    }
    gIdx.push(vBase, vBase + 1, vBase + 3, vBase, vBase + 3, vBase + 2, vBase + 2, vBase + 3, vBase + 4);
    vBase += 5;
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gNorm, 3));
  grassGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));
  grassGeo.setAttribute('e', new THREE.Float32BufferAttribute(gE, 1));
  grassGeo.setIndex(gIdx);
  grassGeo.computeVertexNormals();
  grassGeo.computeBoundingSphere();

  const grassMat = fxPatch(new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.DoubleSide
  }), { e: 1 });

  // 2. Sculpted organic multi-frond trackside scrub bush cluster
  const bushUnit = new THREE.IcosahedronGeometry(0.42, 0).toNonIndexed();
  bushUnit.computeVertexNormals();
  const bPos = [], bNorm = [], bCol = [], bE = [];
  const uP = bushUnit.attributes.position.array;
  const uN = bushUnit.attributes.normal.array;
  const lobes = [
    [0.0, 0.24, 0.0, 1.35, 0.95, 1.35, 0.95],
    [-0.45, 0.16, 0.22, 1.05, 0.78, 1.05, 0.88],
    [0.44, 0.18, -0.20, 1.08, 0.82, 1.08, 0.92],
    [0.14, 0.40, 0.32, 0.90, 0.74, 0.90, 1.05],
    [-0.22, 0.36, -0.34, 0.88, 0.72, 0.88, 1.02]
  ];
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpV = new THREE.Vector3();
  const tmpN3 = new THREE.Matrix3();
  for (let l = 0; l < lobes.length; l++) {
    const [lx, ly, lz, sx, sy, sz, shade] = lobes[l];
    tmpQ.setFromEuler(new THREE.Euler(0.1 * l, l * 1.1, 0.08 * l));
    tmpM.compose(tmpP.set(lx, ly, lz), tmpQ, tmpS.set(sx, sy, sz));
    tmpN3.getNormalMatrix(tmpM);
    for (let i = 0; i < uP.length; i += 3) {
      tmpV.set(uP[i], uP[i + 1], uP[i + 2]).applyMatrix4(tmpM);
      bPos.push(tmpV.x, tmpV.y, tmpV.z);
      bE.push(tmpV.y > 0.2 ? -0.22 : 0.0);
      tmpV.set(uN[i], uN[i + 1], uN[i + 2]).applyMatrix3(tmpN3).normalize();
      bNorm.push(tmpV.x, tmpV.y, tmpV.z);
      const lift = 0.84 + Math.max(0, tmpV.y) * 0.24;
      bCol.push(shade * lift * 0.90, shade * lift, shade * lift * 0.84);
    }
  }
  bushUnit.dispose();
  const bushGeo = new THREE.BufferGeometry();
  bushGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  bushGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bNorm, 3));
  bushGeo.setAttribute('color', new THREE.Float32BufferAttribute(bCol, 3));
  bushGeo.setAttribute('e', new THREE.Float32BufferAttribute(bE, 1));
  bushGeo.computeBoundingSphere();

  const bushMat = fxPatch(new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true
  }), { e: 1 });

  // 3. Sculpted multi-stone trackside shoulder gravel/cobble cluster (small & medium angular stones)
  const stoneUnit = new THREE.IcosahedronGeometry(0.32, 0).toNonIndexed();
  stoneUnit.computeVertexNormals();
  const sPos = [], sNorm = [], sCol = [];
  const suP = stoneUnit.attributes.position.array;
  const suN = stoneUnit.attributes.normal.array;
  const stoneSpecs = [
    [0.0, 0.04, 0.0, 1.30, 0.72, 1.15, 0.94],
    [0.42, 0.00, 0.26, 0.85, 0.56, 0.92, 0.86],
    [-0.36, 0.00, 0.24, 0.78, 0.50, 0.72, 1.02],
    [0.14, 0.00, -0.38, 0.68, 0.48, 0.65, 0.90]
  ];
  for (let st = 0; st < stoneSpecs.length; st++) {
    const [sx0, sy0, sz0, sx, sy, sz, tint] = stoneSpecs[st];
    tmpQ.setFromEuler(new THREE.Euler(st * 0.35, st * 1.4, st * 0.22));
    tmpM.compose(tmpP.set(sx0, sy0, sz0), tmpQ, tmpS.set(sx, sy, sz));
    tmpN3.getNormalMatrix(tmpM);
    for (let i = 0; i < suP.length; i += 3) {
      tmpV.set(suP[i], suP[i + 1], suP[i + 2]).applyMatrix4(tmpM);
      sPos.push(tmpV.x, tmpV.y, tmpV.z);
      tmpV.set(suN[i], suN[i + 1], suN[i + 2]).applyMatrix3(tmpN3).normalize();
      sNorm.push(tmpV.x, tmpV.y, tmpV.z);
      sCol.push(tint, tint * 0.96, tint * 0.90);
    }
  }
  stoneUnit.dispose();
  const stoneGeo = new THREE.BufferGeometry();
  stoneGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  stoneGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
  stoneGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  stoneGeo.computeBoundingSphere();

  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });

  SHARED_FOLIAGE = { grassGeo, grassMat, bushGeo, bushMat, stoneGeo, stoneMat };
  return SHARED_FOLIAGE;
}

// ============================================================================
// 6. HIGH-DETAIL INTER-TRACK GRAVEL / BALLAST CESS TEXTURE & CURVED BOUNDARY WALL
// ============================================================================
let SHARED_YARD_CESS_TEX = null;
export function createYardCessTexture() {
  if (SHARED_YARD_CESS_TEX) return SHARED_YARD_CESS_TEX;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rand = createRNG(77421);

  ctx.fillStyle = '#6f695f';
  ctx.fillRect(0, 0, S, S);

  const patches = ['#625c53', '#7c766b', '#58524a', '#867e72', '#686459', '#5f6750'];
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = patches[(rand() * patches.length) | 0];
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.ellipse(rand() * S, rand() * S, 8 + rand() * 34, 6 + rand() * 28, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const stones = ['#4c4842', '#8c867c', '#9c968b', '#3c3935', '#787268', '#a8a296', '#564d42'];
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 11000; i++) {
    ctx.fillStyle = stones[(rand() * stones.length) | 0];
    const sz = 1.5 + rand() * 3.2;
    ctx.fillRect(rand() * S, rand() * S, sz, sz * (0.7 + rand() * 0.6));
  }

  ctx.globalAlpha = 0.42;
  ctx.fillStyle = '#9b978d';
  ctx.fillRect(S * 0.46, 0, S * 0.08, S);
  ctx.fillStyle = '#3f3d39';
  ctx.fillRect(S * 0.455, 0, 3, S);
  ctx.fillRect(S * 0.54, 0, 3, S);
  for (let y = 0; y < S; y += 32) {
    ctx.fillStyle = 'rgba(30,28,25,0.45)';
    ctx.fillRect(S * 0.46, y, S * 0.08, 2);
  }

  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() < 0.6 ? '#5d6b3c' : '#7a7e4a';
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 5, 2 + rand() * 4);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  SHARED_YARD_CESS_TEX = tex;
  return tex;
}

export function buildCurvedBoundaryWall(b, q, A, route, c0, c1, sd, sampleGroundFn, r) {
  const step = 10;
  const pts = [];
  for (let s = c0; s <= c1 + 0.1; s += step) {
    const sc = Math.min(c1, s);
    if (route.getBridgeAt(sc, 42) || route.getStationNear(sc, 195) || route.getTunnelAt(sc, 45)) {
      pts.push(null);
      continue;
    }
    const [fl, fr] = route.getCorridorBounds(sc);
    const lat = sd < 0 ? (fl - 3.8) : (fr + 3.8);
    const x = route.cx(sc) + lat;
    const samp = sampleGroundFn(lat, sc, fl, fr);
    if (samp.riverFactor > 0.04) {
      pts.push(null);
      continue;
    }
    pts.push({ s: sc, x, y: samp.y, z: -sc });
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const pA = pts[i];
    const pB = pts[i + 1];
    if (!pA || !pB) continue;

    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.5) continue;

    const midX = (pA.x + pB.x) * 0.5;
    const midY = Math.min(pA.y, pB.y) - 0.25;
    const midZ = (pA.z + pB.z) * 0.5;
    const ry = Math.atan2(dx, dz);

    b.box(midX, midY, midZ, 0.34, 2.45, segLen + 0.18, 0xd8d0bc, ry);
    b.box(midX, midY + 2.45, midZ, 0.44, 0.14, segLen + 0.20, 0x9c4a32, ry);

    if (i % 2 === 0) {
      b.box(pA.x, pA.y - 0.25, pA.z, 0.52, 2.66, 0.52, 0xc9bfa8, ry);
    }

    if (i % 4 === 1 && r() < 0.65) {
      const invLen = 1 / segLen;
      const nx = -dz * invLen;
      const nz = dx * invLen;
      const sign = (sd < 0 ? (nx > 0 ? 1 : -1) : (nx < 0 ? 1 : -1));
      const qx = midX + nx * sign * 0.20;
      const qz = midZ + nz * sign * 0.20;
      const qYaw = Math.atan2(nx * sign, nz * sign);
      q.quad(qx, midY + 1.38, qz, Math.min(5.8, segLen - 1.2), 1.55, qYaw, A[r() < 0.24 ? 'trespass' : adKey(r())]);
    }
  }
}

// ============================================================================
// 7. UPLOADED MODEL 03 — REALISTIC MAIN STATION NAMEBOARD (PORTED FROM sign.txt)
//    Dynamic Hindi + English + Urdu + Platform Number + Code + Zone + MSL
//    Authentic I-Beam Blue/White Steel Columns, Gussets, Plinths & Zero Z-Fighting!
// ============================================================================
let SHARED_NB = null;

function createMetalRoughnessTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 0, 256, 256);
  const rand = createRNG(30319);
  for (let i = 0; i < 2800; i++) {
    const v = 110 + Math.floor(rand() * 90);
    ctx.fillStyle = `rgba(${v},${v},${v},0.18)`;
    ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 4, 3 + rand() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function getSharedNameboardAssets() {
  if (SHARED_NB) return SHARED_NB;
  const roughTex = createMetalRoughnessTex();

  const createIBeamGeos = (height, flangeW = 0.16, webD = 0.16, thick = 0.022) => ({
    flange: new THREE.BoxGeometry(flangeW, height, thick),
    web: new THREE.BoxGeometry(thick, height, webD - thick * 2),
    offZ: (webD - thick) * 0.5
  });

  const boardW = 3.60, boardH = 1.58, boardD = 0.06, boardCenterY = 2.55;
  const borderT = 0.065, borderD = 0.095;
  const postTopY = boardCenterY + boardH * 0.5 + 0.16;
  const splitY = 1.42;

  const makeGussetGeo = (dirSign) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(dirSign * 0.24, 0);
    s.lineTo(0, -0.28);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false });
    g.translate(0, 0, -0.0125);
    return g;
  };

  SHARED_NB = {
    roughTex,
    boardW, boardH, boardD, boardCenterY, borderT, borderD, postTopY, splitY,
    matFrame: new THREE.MeshStandardMaterial({ color: 0x161b24, roughnessMap: roughTex, roughness: 0.52, metalness: 0.68 }),
    matPillarBlue: new THREE.MeshStandardMaterial({ color: 0x0b488c, roughnessMap: roughTex, roughness: 0.46, metalness: 0.32 }),
    matPillarWhite: new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughnessMap: roughTex, roughness: 0.55, metalness: 0.22 }),
    matRustAccent: new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.85, metalness: 0.35 }),
    matChrome: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.88 }),
    matConcrete: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughnessMap: roughTex, roughness: 0.92, metalness: 0.04 }),

    boardGeo: new THREE.BoxGeometry(boardW, boardH, boardD),
    horizFrameGeo: new THREE.BoxGeometry(boardW + borderT * 2, borderT, borderD),
    vertFrameGeo: new THREE.BoxGeometry(borderT, boardH, borderD),
    ribGeo: new THREE.BoxGeometry(0.04, boardH - 0.04, boardD * 0.7),
    lowerBeam: createIBeamGeos(splitY - 0.16),
    upperBeam: createIBeamGeos(postTopY - splitY),
    topCapGeo: new THREE.BoxGeometry(0.18, 0.028, 0.18),
    lugGeo: new THREE.BoxGeometry(0.16, 0.075, 0.11),
    boltGeo: new THREE.CylinderGeometry(0.012, 0.012, 0.13, 6).rotateX(Math.PI * 0.5),
    gussetL: makeGussetGeo(1),
    gussetR: makeGussetGeo(-1),
    rustGeo: new THREE.BoxGeometry(0.03, 0.12, 0.04),
    plinthGeo: new THREE.BoxGeometry(0.46, 0.16, 0.46),
    basePlateGeo: new THREE.BoxGeometry(0.30, 0.024, 0.30),
    anchorGeo: new THREE.CylinderGeometry(0.013, 0.013, 0.036, 6),
    faceMatCache: new Map()
  };
  return SHARED_NB;
}

function createMainStationBoardTex(station, platformLabel) {
  const W = 1024, H = 450; // Crisp 2:1 mobile-friendly canvas matching exact sign.txt 2048x900 proportions!
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  const FW = 2048, FH = 900;
  const rand = createRNG(station.code.charCodeAt(0) * 131 + (platformLabel ? platformLabel.charCodeAt(0) : 1));

  // 1. Clean warm golden-yellow painted enamel base
  const grad = ctx.createLinearGradient(0, 0, 0, FH);
  grad.addColorStop(0.0, '#f3bd28');
  grad.addColorStop(0.55, '#eab01e');
  grad.addColorStop(1.0, '#d99e14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FW, FH);

  // 2. Subtle natural weathering & edge grime
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 248, 220, 0.05)' : 'rgba(65, 45, 10, 0.045)';
    ctx.fillRect(rand() * FW, rand() * FH, 4 + rand() * 6, 3 + rand() * 5);
  }
  const edgeShadow = ctx.createRadialGradient(FW * 0.5, FH * 0.5, FH * 0.35, FW * 0.5, FH * 0.5, FW * 0.58);
  edgeShadow.addColorStop(0, 'rgba(0,0,0,0)');
  edgeShadow.addColorStop(1, 'rgba(55, 38, 8, 0.16)');
  ctx.fillStyle = edgeShadow;
  ctx.fillRect(0, 0, FW, FH);

  // 3. Crisp dark outer border & thin inner pinstripe
  ctx.strokeStyle = '#12161f';
  ctx.lineWidth = 34;
  ctx.strokeRect(20, 20, FW - 40, FH - 40);
  ctx.strokeStyle = '#1e2430';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, FW - 96, FH - 96);

  // 4. Dynamic Indian Railways Typography: Hindi + English + Urdu + Platform Number + Code + MSL
  ctx.fillStyle = '#11151c';
  ctx.textBaseline = 'middle';

  // Top Line: Bold Hindi Station Name (auto-scaled so long junction names never overflow!)
  const hiText = station.hi || station.name;
  let hiSize = 210;
  ctx.font = `800 ${hiSize}px "Nirmala UI", "Noto Sans Devanagari", "Mangal", sans-serif`;
  const hiW = ctx.measureText(hiText).width;
  if (hiW > FW - 260) {
    hiSize = Math.floor(hiSize * ((FW - 260) / hiW));
    ctx.font = `800 ${hiSize}px "Nirmala UI", "Noto Sans Devanagari", "Mangal", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.fillText(hiText, FW * 0.5, 275);

  // Second Line: Bold English (Left) + Urdu (Right) just like real station boards
  const enText = station.name.toUpperCase();
  let enSize = 148;
  ctx.font = `900 ${enSize}px "Arial Narrow", "Segoe UI", Arial, sans-serif`;
  const enW = ctx.measureText(enText).width;
  if (enW > 1100) {
    enSize = Math.floor(enSize * (1100 / enW));
    ctx.font = `900 ${enSize}px "Arial Narrow", "Segoe UI", Arial, sans-serif`;
  }
  ctx.textAlign = 'left';
  ctx.fillText(enText, 115, 565);

  if (station.ur) {
    let urSize = 122;
    ctx.font = `700 ${urSize}px "Noto Nastaliq Urdu", "Segoe UI", sans-serif`;
    const urW = ctx.measureText(station.ur).width;
    if (urW > 680) {
      urSize = Math.floor(urSize * (680 / urW));
      ctx.font = `700 ${urSize}px "Noto Nastaliq Urdu", "Segoe UI", sans-serif`;
    }
    ctx.textAlign = 'right';
    ctx.fillText(station.ur, FW - 115, 558);
  }

  // Bottom Line: Platform Number, Station Code, Railway Zone & MSL Elevation
  const pfStr = platformLabel ? `PF ${platformLabel}   •   ` : '';
  const zoneStr = station.zoneName || (station.zone === 'NER' ? 'NORTH EASTERN RAILWAY' : 'NORTHERN RAILWAY');
  ctx.textAlign = 'center';
  ctx.font = '800 38px "Consolas", "Segoe UI", monospace';
  ctx.fillStyle = '#1e2530';
  ctx.fillText(`${pfStr}CODE: ${station.code}   •   ${zoneStr}   •   MSL: ${station.msl.toFixed(1)} M`, FW * 0.5, 770);

  // Subtle painted rivet heads along top & bottom edges
  ctx.fillStyle = 'rgba(20, 24, 32, 0.45)';
  for (let rx = 120; rx <= FW - 120; rx += 225) {
    [68, FH - 68].forEach((ry) => {
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildMainStationNameboardModel(station, platformLabel = '1') {
  const S = getSharedNameboardAssets();
  const key = `${station.code}:${platformLabel}`;
  let matFace = S.faceMatCache.get(key);
  if (!matFace) {
    matFace = new THREE.MeshStandardMaterial({
      map: createMainStationBoardTex(station, platformLabel),
      roughnessMap: S.roughTex,
      roughness: 0.42,
      metalness: 0.12
    });
    S.faceMatCache.set(key, matFace);
  }

  const grp = new THREE.Group();
  const { boardW, boardH, boardCenterY, borderT, postTopY, splitY } = S;

  // 1. Double-Sided Main Board Plate
  const boardMesh = new THREE.Mesh(S.boardGeo, [S.matFrame, S.matFrame, S.matFrame, S.matFrame, matFace, matFace]);
  boardMesh.position.set(0, boardCenterY, 0);
  boardMesh.receiveShadow = true;
  grp.add(boardMesh);

  // 2. Heavy Dark Angle-Iron Perimeter Frame + Recessed Stiffener Ribs
  [boardCenterY + boardH * 0.5 + borderT * 0.5, boardCenterY - boardH * 0.5 - borderT * 0.5].forEach((by) => {
    const horiz = new THREE.Mesh(S.horizFrameGeo, S.matFrame);
    horiz.position.set(0, by, 0);
    grp.add(horiz);
  });
  [-boardW * 0.5 - borderT * 0.5, boardW * 0.5 + borderT * 0.5].forEach((bx) => {
    const vert = new THREE.Mesh(S.vertFrameGeo, S.matFrame);
    vert.position.set(bx, boardCenterY, 0);
    grp.add(vert);
  });
  [-0.85, 0, 0.85].forEach((rx) => {
    const rib = new THREE.Mesh(S.ribGeo, S.matFrame);
    rib.position.set(rx, boardCenterY, 0);
    grp.add(rib);
  });

  // 3. Authentic I-Beam (H-Section) Steel Columns (Lower Blue, Upper White) + Gussets + Plinths
  const addIBeam = (beamSpec, mat, px, py) => {
    const f1 = new THREE.Mesh(beamSpec.flange, mat); f1.position.set(px, py,  beamSpec.offZ);
    const f2 = new THREE.Mesh(beamSpec.flange, mat); f2.position.set(px, py, -beamSpec.offZ);
    const w  = new THREE.Mesh(beamSpec.web,    mat); w.position.set(px, py, 0);
    grp.add(f1, f2, w);
  };

  const postX = 1.94;
  [-postX, postX].forEach((px) => {
    const dirSign = px < 0 ? 1 : -1;

    addIBeam(S.lowerBeam, S.matPillarBlue, px, 0.16 + (splitY - 0.16) * 0.5);
    addIBeam(S.upperBeam, S.matPillarWhite, px, splitY + (postTopY - splitY) * 0.5);

    const topCap = new THREE.Mesh(S.topCapGeo, S.matPillarWhite);
    topCap.position.set(px, postTopY + 0.014, 0);
    grp.add(topCap);

    [boardCenterY + 0.58, boardCenterY, boardCenterY - 0.58].forEach((my) => {
      const lug = new THREE.Mesh(S.lugGeo, S.matFrame);
      lug.position.set(px + dirSign * 0.08, my, 0);
      const bolt = new THREE.Mesh(S.boltGeo, S.matChrome);
      bolt.position.set(px + dirSign * 0.09, my, 0);
      grp.add(lug, bolt);
    });

    const gusset = new THREE.Mesh(dirSign > 0 ? S.gussetL : S.gussetR, S.matPillarWhite);
    gusset.position.set(px + dirSign * 0.06, boardCenterY - boardH * 0.5 - 0.03, 0);
    const rustPatch = new THREE.Mesh(S.rustGeo, S.matRustAccent);
    rustPatch.position.set(px + dirSign * 0.075, boardCenterY - boardH * 0.5 - 0.09, 0);
    grp.add(gusset, rustPatch);

    // Ground-contact concrete plinth flush at y = 0 + steel base plate + 4 anchor bolts
    const plinth = new THREE.Mesh(S.plinthGeo, S.matConcrete);
    plinth.position.set(px, 0.08, 0);
    plinth.receiveShadow = true;
    const basePlate = new THREE.Mesh(S.basePlateGeo, S.matFrame);
    basePlate.position.set(px, 0.172, 0);
    grp.add(plinth, basePlate);

    [-0.105, 0.105].forEach((bx) => {
      [-0.105, 0.105].forEach((bz) => {
        const anchor = new THREE.Mesh(S.anchorGeo, S.matRustAccent);
        anchor.position.set(px + bx, 0.192, bz);
        grp.add(anchor);
      });
    });
  });

  return grp;
}

// ============================================================================
// 8. REALISTIC WEATHERED INDIAN RAILWAY PLATFORM TILE TEXTURE
// ============================================================================
let SHARED_PLAT_TILE_TEX = null;
export function createPlatformTileTexture() {
  if (SHARED_PLAT_TILE_TEX) return SHARED_PLAT_TILE_TEX;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rand = createRNG(61904);

  ctx.fillStyle = '#c4c9cf';
  ctx.fillRect(0, 0, S, S);

  // Realistic Kota-stone / checkered concrete tile variation
  const tile = 64;
  for (let ty = 0; ty < S; ty += tile) {
    for (let tx = 0; tx < S; tx += tile) {
      const v = 186 + Math.floor((rand() - 0.5) * 20);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(tx + 1, ty + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(70, 76, 84, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, ty, tile, tile);
    }
  }
  // Subtle surface foot-traffic wear & mineral grain
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(50,55,62,0.09)';
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  SHARED_PLAT_TILE_TEX = tex;
  return tex;
}

// ============================================================================
// 9. CONTINUOUS 3D INDIAN RAILWAYS 25kV OVERHEAD ELECTRIFICATION (OHE) SYSTEM
//    Real visible 3D metallic contact wires (6.31m), sagging parabolic catenary
//    messenger wires (7.45m -> 7.12m), droppers every 9m, galvanized H-masts,
//    cantilevers, insulators & multi-track lattice portals — ZERO draw-call bloat!
// ============================================================================
export function pushOHEInfrastructureIntoChunk(b, route, tracks, c0, c1, trackStartS, trackEndS) {
  const MAST_SPAN = 54;
  const WIRE_STEP = 9; // Exact divisor of 54m -> droppers & parabolic sag repeat seamlessly across chunk boundaries!
  const STEEL_MAST = 0x8e96a0;
  const STEEL_DARK = 0x525b66;
  const PLINTH_COL = 0xb9b4a8;
  const INSUL_COL  = 0x7c361c;
  const CONTACT_COL = 0x202730;  // Dark high-contrast bronze/copper-weathered contact wire (visible against sky!)
  const CATENARY_COL = 0x2f3742; // Upper steel-bronze messenger wire
  const DROPPER_COL = 0x454f5b;  // Vertical dropper wires

  const catSagY = (s) => {
    // Periodic parabolic sag between 54m mast supports (0m sag at supports, 0.34m sag at mid-span)
    const phase = (((s % MAST_SPAN) + MAST_SPAN) % MAST_SPAN) / MAST_SPAN;
    return OHE_CATENARY_Y - 4 * 0.34 * phase * (1 - phase);
  };

  // A. OHE Masts, Cantilevers, Insulators & Multi-Track Lattice Portals every 54m
  for (let s = Math.ceil(c0 / MAST_SPAN) * MAST_SPAN; s < c1; s += MAST_SPAN) {
    if (s < trackStartS + 10 || s > trackEndS - 10) continue;
    if (route.getTunnelAt(s, 10) || route.getBridgeAt(s, 14)) continue;

    const cx = route.cx(s);
    const active = [];
    for (let ti = 0; ti < tracks.length; ti++) {
      const t = tracks[ti];
      if (s >= t.s0 && s <= t.s1) active.push(t.off(s));
    }
    if (active.length === 0) continue;
    active.sort((a, c) => a - c);

    const minOff = active[0];
    const maxOff = active[active.length - 1];
    const stNear = route.getStationNear(s, 20);
    const z = -s;

    // Place portal masts cleanly OUTSIDE platforms when inside stations so masts NEVER poke through platform edges!
    const xl = stNear ? (cx + stNear.layout.leftEdge + 1.1) : (cx + minOff - 3.05);
    const xr = stNear ? (cx + stNear.layout.rightEdge - 1.1) : (cx + maxOff + 3.05);
    const mastH = 8.65;
    const baseY = stNear ? 1.48 : 0.0;

    // Galvanized Steel H-Masts + Concrete Plinth Foundations + Yellow Mast Number Plate
    for (const mx of [xl, xr]) {
      if (!stNear) b.box(mx, 0, z, 0.66, 0.58, 0.66, PLINTH_COL);
      b.box(mx, baseY, z, 0.30, mastH - baseY, 0.28, STEEL_MAST);
      b.box(mx, baseY + 0.05, z, 0.14, mastH - baseY - 0.1, 0.34, STEEL_DARK);
      // Iconic Indian Railways yellow-and-black OHE mast location number plate
      b.box(mx, baseY + 2.65, z + 0.17, 0.26, 0.42, 0.04, 0xf5c518);
    }

    // Overhead Lattice Steel Portal Beam (Twin chords + diagonal truss bracing) spanning ALL tracks!
    const spanW = xr - xl;
    const midX = (xl + xr) * 0.5;
    b.box(midX, 7.85, z, spanW + 0.2, 0.16, 0.20, STEEL_MAST);
    b.box(midX, 8.45, z, spanW + 0.2, 0.16, 0.20, STEEL_MAST);
    const nBays = Math.max(4, Math.min(22, Math.floor(spanW / 2.6)));
    const bayW = spanW / nBays;
    for (let bi = 0; bi < nBays; bi++) {
      const bx0 = xl + bi * bayW;
      const bx1 = bx0 + bayW;
      b.box(bx0, 7.85, z, 0.09, 0.62, 0.09, STEEL_DARK);
      b.beam(bx0, bi % 2 === 0 ? 7.90 : 8.42, z, bx1, bi % 2 === 0 ? 8.42 : 7.90, z, 0.07, STEEL_DARK);
    }

    // Per-Track Dropper Masts, Brown Porcelain Pin Insulators, Cantilever Stay Tubes & Steady Arms at exact OHE_CONTACT_Y (6.31m)!
    for (let i = 0; i < active.length; i++) {
      const tx = cx + active[i];
      // Vertical drop tube from portal lower chord (7.85m) down to registration arm
      b.box(tx + 0.48, OHE_CONTACT_Y + 0.18, z, 0.08, 7.85 - (OHE_CONTACT_Y + 0.18), 0.08, STEEL_MAST);
      // Brown ceramic insulators (top catenary + registration arm)
      b.cyl(tx, OHE_CATENARY_Y - 0.04, z, 0.085, 0.34, INSUL_COL);
      b.cyl(tx + 0.48, OHE_CONTACT_Y + 0.42, z, 0.075, 0.28, INSUL_COL);
      // Angled cantilever bracket & horizontal steady arm holding exact contact wire at 6.31m
      b.beam(tx + 0.48, OHE_CATENARY_Y + 0.22, z, tx - 0.12, OHE_CATENARY_Y, z, 0.055, STEEL_DARK);
      b.beam(tx + 0.48, OHE_CONTACT_Y + 0.34, z, tx - 0.10, OHE_CONTACT_Y + 0.02, z, 0.05, STEEL_DARK);
    }
  }

  // B. Real 3D Continuous Overhead Contact Wires (6.31m), Sagging Catenary Wires (7.45m..7.12m) & Vertical Droppers!
  for (let ti = 0; ti < tracks.length; ti++) {
    const t = tracks[ti];
    const sStart = Math.max(c0, t.s0);
    const sEnd = Math.min(c1, t.s1);
    if (sEnd - sStart < 1.0) continue;

    // Align wire sampling grid cleanly to WIRE_STEP = 9m so adjacent chunks share exact endpoint vertices (ZERO gaps!)
    const pts = [sStart];
    const firstGrid = Math.ceil(sStart / WIRE_STEP) * WIRE_STEP;
    for (let sg = firstGrid; sg < sEnd - 0.1; sg += WIRE_STEP) {
      if (sg > sStart + 0.1) pts.push(sg);
    }
    pts.push(sEnd);

    for (let i = 0; i < pts.length - 1; i++) {
      const sA = pts[i];
      const sB = pts[i + 1];
      if (sB - sA < 0.25) continue;
      if (route.getTunnelAt((sA + sB) * 0.5, 4)) continue;

      const xA = route.cx(sA) + t.off(sA);
      const xB = route.cx(sB) + t.off(sB);
      const yCatA = catSagY(sA);
      const yCatB = catSagY(sB);

      // 3D visible contact wire (0.048m thick so it NEVER aliases away on mobile screens, exact pantograph height 6.31m!)
      b.beam(xA, OHE_CONTACT_Y, -sA, xB, OHE_CONTACT_Y, -sB, 0.048, CONTACT_COL);
      // 3D visible sagging catenary messenger wire above
      b.beam(xA, yCatA, -sA, xB, yCatB, -sB, 0.042, CATENARY_COL);

      // Vertical dropper wire connecting catenary down to contact wire at every 9m grid station!
      if (Math.abs(sA % WIRE_STEP) < 0.15 && Math.abs(sA % MAST_SPAN) > 1.0) {
        b.box(xA, OHE_CONTACT_Y, -sA, 0.026, yCatA - OHE_CONTACT_Y, 0.026, DROPPER_COL);
      }
    }
  }
}
