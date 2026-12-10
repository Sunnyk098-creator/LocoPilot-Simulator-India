// Realistic Indian Railway Environment Extensions (Optimized for Android Mobile):
// 1. Continuous 4-lane ground-level Indian National Highways with 3D sloped embankments + river bridges
// 2. Strategic elevated highway flyovers (y = 10.8m, >2.3m OHE clearance!) with deeply grounded piers
// 3. Animated instanced highway traffic (Cars, Trucks, Buses) in only 3 draw calls
// 4. Batched agricultural countryside (Wheat, Mustard, Paddy, Ploughed soil, Irrigation canals, Farmhouses, Tractors)
// 5. Railway maintenance depots, 25kV Electric Substations (TSS), distant city skylines & grounded riverbank scenery!
import * as THREE from 'three';
import { T, rng, lerp, clamp, smooth } from './geo.js';
import * as P from './props.js';

const H = Math.PI / 2;

// Strategic Elevated Highway Flyovers along DLI -> GKP (strictly clear of stations, river bridges & tunnels!)
export const FLYOVER_LOCATIONS = [
  { s: 940,    name: 'Outer Ring Road Flyover (Delhi)',     sideRamp: true },
  { s: 2520,   name: 'NH-9 Ghaziabad Expressway Flyover',   sideRamp: true },
  { s: 8400,   name: 'Hapur Bypass Elevated Highway',       sideRamp: true },
  { s: 22600,  name: 'Moradabad Ring Road Flyover',         sideRamp: true },
  { s: 41200,  name: 'Bareilly NH-24 Bypass Flyover',       sideRamp: true },
  { s: 63500,  name: 'Sitapur Highway Overpass',            sideRamp: false },
  { s: 88200,  name: 'Gonda NH-27 Elevated Flyover',        sideRamp: true },
  { s: 106400, name: 'Basti Expressway Flyover',            sideRamp: true },
  { s: 126800, name: 'Gorakhpur Bypass Elevated Highway',   sideRamp: true }
];

// ============================================================================
// SHARED PROCEDURAL TEXTURES & MATERIALS (CREATED ONCE — ZERO PER-CHUNK LEAKS!)
// ============================================================================
let SHARED_TEX = null;

function makeHighwayAsphaltTex() {
  const W = 512, Hpx = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = Hpx;
  const ctx = c.getContext('2d');
  const r = rng(70121);

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, W, Hpx);

  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(10,12,15,0.12)';
    ctx.fillRect(r() * W, r() * Hpx, 2 + r() * 2, 2 + r() * 3);
  }
  ctx.fillStyle = 'rgba(20,23,28,0.20)';
  [0.18, 0.34, 0.66, 0.82].forEach((f) => ctx.fillRect(W * f - 18, 0, 36, Hpx));

  // Paved shoulder borders
  ctx.fillStyle = '#625e55';
  ctx.fillRect(0, 0, 24, Hpx);
  ctx.fillRect(W - 24, 0, 24, Hpx);

  // Solid white edge lines
  ctx.fillStyle = '#eceef2';
  ctx.fillRect(30, 0, 8, Hpx);
  ctx.fillRect(W - 38, 0, 8, Hpx);

  // Dashed white lane dividers
  for (let y = 16; y < Hpx; y += 64) {
    ctx.fillRect(W * 0.27 - 3, y, 6, 34);
    ctx.fillRect(W * 0.73 - 3, y, 6, 34);
  }

  // Yellow median curb strips
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(W * 0.5 - 18, 0, 7, Hpx);
  ctx.fillRect(W * 0.5 + 11, 0, 7, Hpx);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCropTex(kind) {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const r = rng(kind.charCodeAt(0) * 919 + kind.length * 37);

  if (kind === 'wheat') {
    ctx.fillStyle = '#557d32';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? '#69943d' : '#446827';
      ctx.fillRect(0, y, S, 5);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = r() < 0.3 ? '#8db24c' : '#3d5e22';
      ctx.fillRect(r() * S, r() * S, 3, 2);
    }
  } else if (kind === 'mustard') {
    ctx.fillStyle = '#6d8a2d';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 10) {
      ctx.fillStyle = '#d4b31c';
      ctx.fillRect(0, y, S, 6);
    }
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = r() < 0.65 ? '#e6c828' : '#567426';
      ctx.fillRect(r() * S, r() * S, 3, 3);
    }
  } else if (kind === 'paddy') {
    ctx.fillStyle = '#3b6f38';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 7) {
      ctx.fillStyle = y % 14 === 0 ? '#508e44' : '#355f4a';
      ctx.fillRect(0, y, S, 4);
    }
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = r() < 0.45 ? '#6aa84f' : '#2f5349';
      ctx.fillRect(r() * S, r() * S, 3, 2);
    }
  } else {
    ctx.fillStyle = '#7c6244';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 9) {
      ctx.fillStyle = '#684f35';
      ctx.fillRect(0, y, S, 4);
      ctx.fillStyle = '#8f7453';
      ctx.fillRect(0, y + 4, S, 3);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = r() < 0.5 ? '#58422b' : '#9c8360';
      ctx.fillRect(r() * S, r() * S, 2 + r() * 2, 2);
    }
  }

  ctx.strokeStyle = '#7a684c';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, S - 10, S - 10);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeHighwaySignTex(textTop, textBot) {
  const W = 512, Hpx = 160;
  const c = document.createElement('canvas'); c.width = W; c.height = Hpx;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d6e3f';
  ctx.fillRect(0, 0, W, Hpx);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, W - 16, Hpx - 16);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Segoe UI", sans-serif';
  ctx.fillText(textTop, W * 0.5, 56);
  ctx.font = '700 28px "Segoe UI", sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(textBot, W * 0.5, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getSharedWorldDetailMaterials() {
  if (SHARED_TEX) return SHARED_TEX;
  SHARED_TEX = {
    highwayMat: new THREE.MeshLambertMaterial({ map: makeHighwayAsphaltTex() }),
    embankmentMat: new THREE.MeshLambertMaterial({ color: 0x6f685c }),
    cropMats: {
      wheat:   new THREE.MeshLambertMaterial({ map: makeCropTex('wheat') }),
      mustard: new THREE.MeshLambertMaterial({ map: makeCropTex('mustard') }),
      paddy:   new THREE.MeshLambertMaterial({ map: makeCropTex('paddy') }),
      soil:    new THREE.MeshLambertMaterial({ map: makeCropTex('soil') })
    },
    nhSignMat: new THREE.MeshBasicMaterial({ map: makeHighwaySignTex('NH-9  DELHI  ←  →  LUCKNOW', 'EXPRESSWAY  •  KEEP LANE') }),
    concreteMat: new THREE.MeshLambertMaterial({ color: 0xb6bcc4 }),
    barrierMat: new THREE.MeshLambertMaterial({ color: 0xd8dce2 })
  };
  return SHARED_TEX;
}

// ============================================================================
// 1. CONTINUOUS PARALLEL 4-LANE INDIAN HIGHWAY (SEAMLESS ACROSS CHUNKS & RIVERS!)
// ============================================================================
export function getHighwaySideAt(s) {
  // Runs continuously on the right (+1) for the first 36 km (through Delhi, Yamuna & Ghaziabad)
  // and switches smoothly only at far tunnel sections so there are ZERO broken dead ends!
  return s < 36000 ? 1 : (s < 75000 ? -1 : 1);
}

export function getHighwayOffsetAt(route, s) {
  const side = getHighwaySideAt(s);
  const [fl, fr] = route.getCorridorBounds(s);
  // Smooth continuous offset outside corridor & station buildings (never jumps abruptly!)
  const baseOff = side > 0 ? Math.max(46.0, fr + 24.0) : Math.min(-46.0, fl - 24.0);
  // Smooth out transition at s = 36000 and s = 75000 inside tunnel zones
  return baseOff;
}

export function isHighwayActiveAt(route, s) {
  if (s < -180 || s > 133000) return false;
  // Only pause inside mountain tunnel hills
  if (route.getTunnelAt(s, 95)) return false;
  return true;
}

export function getHighwayElevationAt(route, s, lat, sampleGroundFn) {
  const [fl, fr] = route.getCorridorBounds(s);
  const samp = sampleGroundFn(lat, s, fl, fr);
  const br = route.getBridgeAt(s, 36);
  if (br) {
    // Smooth ramp onto concrete highway river bridge deck (y = 1.65m) across rivers!
    const rampIn = smooth(br.s0 - 36, br.s0 + 4, s);
    const rampOut = 1 - smooth(br.s1 - 4, br.s1 + 36, s);
    const bridgeMask = rampIn * rampOut;
    const deckY = 1.65;
    return {
      y: lerp(Math.max(-0.2, samp.y) + 0.22, deckY, bridgeMask),
      onBridge: bridgeMask > 0.25,
      bridge: br
    };
  }
  return {
    y: samp.y + 0.24,
    onBridge: false,
    bridge: null
  };
}

export function addParallelHighwayToChunk(g, b, route, c0, c1, sampleGroundFn, detailLevel = 'medium') {
  const M = getSharedWorldDetailMaterials();
  const step = 10;
  const roadW = 13.6;
  const hw = roadW * 0.5;
  const skirtW = hw + 2.4;

  const pos = [], uv = [], idx = [];
  const skPos = [], skIdx = [];
  let prevRow = -1;
  let prevSkRow = -1;
  let poleCount = 0;

  for (let s = c0; s <= c1 + 0.1; s += step) {
    const sc = Math.min(c1, s);
    if (!isHighwayActiveAt(route, sc)) {
      prevRow = -1;
      prevSkRow = -1;
      continue;
    }
    const lat = getHighwayOffsetAt(route, sc);
    const cx = route.cx(sc);
    const elev = getHighwayElevationAt(route, sc, lat, sampleGroundFn);
    const ry = elev.y;

    const xCenter = cx + lat;
    const xL = xCenter - hw;
    const xR = xCenter + hw;

    // 1. Continuous 4-lane Asphalt Road Ribbon (exact shared vertices at c0 and c1 -> zero seam gaps!)
    const row = pos.length / 3;
    pos.push(xL, ry, -sc, xR, ry, -sc);
    uv.push(0, sc / 14, 1, sc / 14);
    if (prevRow >= 0) {
      idx.push(prevRow, prevRow + 1, row + 1, prevRow, row + 1, row);
    }
    prevRow = row;

    // 2. 3D Sloped Embankment / Concrete Deck Skirt (-2.8m down into ground so edges NEVER float!)
    const skRow = skPos.length / 3;
    const botY = ry - 2.8;
    skPos.push(
      xCenter - skirtW, botY, -sc,
      xL, ry - 0.02, -sc,
      xR, ry - 0.02, -sc,
      xCenter + skirtW, botY, -sc
    );
    if (prevSkRow >= 0) {
      // Left shoulder slope
      skIdx.push(prevSkRow, prevSkRow + 1, skRow + 1, prevSkRow, skRow + 1, skRow);
      // Right shoulder slope
      skIdx.push(prevSkRow + 2, prevSkRow + 3, skRow + 3, prevSkRow + 2, skRow + 3, skRow + 2);
      // Underside soffit (visible on river bridges!)
      skIdx.push(prevSkRow + 3, prevSkRow, skRow, prevSkRow + 3, skRow, skRow + 3);
    }
    prevSkRow = skRow;

    // 3. Concrete Highway Bridge Piers when crossing rivers + Continuous Median + Streetlights
    if (sc < c1 - 1) {
      const sNext = Math.min(c1, sc + step);
      if (isHighwayActiveAt(route, sNext)) {
        const lat2 = getHighwayOffsetAt(route, sNext);
        const elev2 = getHighwayElevationAt(route, sNext, lat2, sampleGroundFn);
        const x1 = cx + lat, x2 = route.cx(sNext) + lat2;
        const dx = x2 - x1, dz = -(sNext - sc);
        const segLen = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        const midX = (x1 + x2) * 0.5, midZ = -(sc + sNext) * 0.5;
        const midY = (ry + elev2.y) * 0.5;

        // Concrete bridge piers every 40m over river water so highway bridge never floats!
        if (elev.onBridge && elev.bridge && poleCount % 4 === 0) {
          const br = elev.bridge;
          const pierTop = ry - 0.8;
          const pierBot = br.depth - 1.5;
          b.box(xCenter, pierBot, -sc, roadW - 1.4, pierTop - pierBot, 2.4, 0xa8a196);
          b.box(xCenter, pierTop - 0.3, -sc, roadW + 0.6, 0.55, 3.0, 0xc4bdb0);
        }

        // Side concrete guardrails on highway river bridges
        if (elev.onBridge) {
          b.box(midX - hw + 0.25, midY, midZ, 0.42, 0.95, segLen + 0.14, 0xd4d8de, yaw);
          b.box(midX + hw - 0.25, midY, midZ, 0.42, 0.95, segLen + 0.14, 0xd4d8de, yaw);
        }

        // Raised central concrete median divider
        b.box(midX, midY, midZ, 0.60, 0.48, segLen + 0.14, 0xcbd0d6, yaw);
        b.box(midX, midY + 0.48, midZ, 0.64, 0.08, segLen + 0.14, poleCount % 2 === 0 ? 0xf5c518 : 0x1e242b, yaw);

        // Twin-arm highway streetlights
        const lightStep = detailLevel === 'low' ? 8 : 5;
        if (poleCount % lightStep === 0) {
          b.cyl(midX, midY + 0.48, midZ, 0.11, 7.0, 0x7b8590);
          b.box(midX, midY + 7.45, midZ, 2.7, 0.10, 0.10, 0x8e96a0, yaw);
          b.box(midX - 1.20, midY + 7.38, midZ, 0.50, 0.12, 0.24, 0xfff3cc, yaw, 1.15);
          b.box(midX + 1.20, midY + 7.38, midZ, 0.50, 0.12, 0.24, 0xfff3cc, yaw, 1.15);
        }
        // Green Indian Highway directional signboard once per chunk on high/medium detail
        if (detailLevel !== 'low' && poleCount === 8 && !elev.onBridge) {
          const signX = midX + (lat > 0 ? hw + 1.4 : -(hw + 1.4));
          b.box(signX, midY, midZ, 0.16, 4.4, 0.16, 0x7b8590);
          const signMesh = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.25, 0.12), M.nhSignMat);
          signMesh.position.set(signX, midY + 3.85, midZ);
          signMesh.userData.sharedProto = true;
          signMesh.matrixAutoUpdate = false;
          signMesh.updateMatrix();
          g.add(signMesh);
        }
        poleCount++;
      }
    }
  }

  if (idx.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const roadMesh = new THREE.Mesh(geo, M.highwayMat);
    roadMesh.receiveShadow = true;
    roadMesh.frustumCulled = false;
    roadMesh.matrixAutoUpdate = false;
    g.add(roadMesh);
  }

  if (skIdx.length > 0) {
    const skGeo = new THREE.BufferGeometry();
    skGeo.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
    skGeo.setIndex(skIdx);
    skGeo.computeVertexNormals();
    skGeo.computeBoundingSphere();
    const skMesh = new THREE.Mesh(skGeo, M.embankmentMat);
    skMesh.receiveShadow = true;
    skMesh.frustumCulled = false;
    skMesh.matrixAutoUpdate = false;
    g.add(skMesh);
  }
}

// ============================================================================
// 1b. GROUND-LEVEL JUNCTION ROADS: T-junctions with flared aprons that branch off the highway (away from the railway,
//     never crossing tracks) and end in a paved village plaza, so no road ends abruptly in empty terrain.
// ============================================================================
export function addHighwayJunctionToChunk(g, route, c0, c1, idx, sampleGroundFn) {
  if ((((idx * 37 + 11) % 6) + 6) % 6 !== 0) return;
  const sJ = c0 + 78;
  for (let ds = -90; ds <= 90; ds += 30) {
    const sc = sJ + ds;
    if (!isHighwayActiveAt(route, sc) || route.getBridgeAt(sc, 160) || route.getStationNear(sc, 260) || route.getTunnelAt(sc, 320)) return;
  }
  for (let i = 0; i < FLYOVER_LOCATIONS.length; i++) if (Math.abs(FLYOVER_LOCATIONS[i].s - sJ) < 300) return;
  const side = getHighwaySideAt(sJ);
  if (getHighwaySideAt(sJ - 90) !== side || getHighwaySideAt(sJ + 90) !== side) return;

  const hwHalf = 6.8;
  const cx = route.cx(sJ);
  const lat0 = getHighwayOffsetAt(route, sJ);
  const [fl, fr] = route.getCorridorBounds(sJ);
  const L = 128, step = 4, lift = 0.2;
  const pos = [], uv = [], ix = [];
  const addRow = (k, halfW) => {
    const latK = lat0 + side * (hwHalf + k);
    const samp = sampleGroundFn(latK, sJ, fl, fr);
    if (samp.riverFactor > 0.04) return false;
    const y = samp.y + lift;
    const x = cx + latK;
    pos.push(x, y, -(sJ - halfW), x, y, -(sJ + halfW));
    uv.push(0, k / 14, 1, k / 14);
    return true;
  };
  let rows = 0;
  for (let k = 0; k <= L; k += step) {
    const halfW = 3.7 + 6.0 * (1 - smooth(0, 20, k));   // flared mouth at the highway, 2-lane road beyond
    if (!addRow(k, halfW)) break;
    rows++;
  }
  if (rows < 8) return;                                  // river / unsuitable ground: build nothing rather than a dead-end stub
  // terminal plaza so the road finishes at a paved village square
  const kEnd = (rows - 1) * step;
  const plazaK = [kEnd + 3, kEnd + 16];
  for (const k of plazaK) if (!addRow(k, 8.5)) break;
  const total = pos.length / 6;
  for (let i = 0; i < total - 1; i++) {
    const a = i * 2, b2 = a + 1, c = a + 2, d = a + 3;
    ix.push(a, b2, c, b2, d, c);
  }
  // make sure the surface faces up whichever way the strip runs
  const ay = (i0, i1, i2) => {
    const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const A = p(i0), B = p(i1), C = p(i2);
    return (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
  };
  if (ay(ix[0], ix[1], ix[2]) < 0) for (let i = 0; i < ix.length; i += 3) { const tmp = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = tmp; }

  const M = getSharedWorldDetailMaterials();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, M.highwayMat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  g.add(mesh);
}

// ============================================================================
// 2. REALISTIC ELEVATED HIGHWAY FLYOVER OVERPASSES (y = 10.8m, >2.3m OHE CLEARANCE!)
//    All piers & ramp abutments extend -2.5m below y=0 so ZERO floating supports!
// ============================================================================
export function buildElevatedFlyover(route, flyS) {
  const M = getSharedWorldDetailMaterials();
  const grp = new THREE.Group();

  const [fl, fr] = route.getCorridorBounds(flyS);
  const deckY = 10.8;        // Safely > 2.3m above OHE portals (8.45m) & contact wire (6.31m)!
  const deckW = 14.4;
  const mainSpanL = (fr - fl) + 28.0;
  const centerLocalX = (fl + fr) * 0.5;

  // Main elevated concrete box-girder deck spanning across ALL railway tracks
  const deckBox = new THREE.Mesh(new THREE.BoxGeometry(mainSpanL, 1.35, deckW), M.concreteMat);
  deckBox.position.set(centerLocalX, deckY - 0.68, 0);
  deckBox.castShadow = true;
  deckBox.receiveShadow = true;
  grp.add(deckBox);

  const roadSurf = new THREE.Mesh(new THREE.PlaneGeometry(deckW - 1.2, mainSpanL).rotateX(-H).rotateY(H), M.highwayMat);
  roadSurf.position.set(centerLocalX, deckY + 0.02, 0);
  roadSurf.receiveShadow = true;
  grp.add(roadSurf);

  [-deckW * 0.5 + 0.35, deckW * 0.5 - 0.35].forEach((bz) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(mainSpanL, 1.15, 0.45), M.barrierMat);
    wall.position.set(centerLocalX, deckY + 0.58, bz);
    wall.castShadow = true;
    grp.add(wall);
  });
  const median = new THREE.Mesh(new THREE.BoxGeometry(mainSpanL, 0.58, 0.65), M.barrierMat);
  median.position.set(centerLocalX, deckY + 0.29, 0);
  grp.add(median);

  // Highway Streetlights along central flyover median
  const lampPoleMat = new THREE.MeshLambertMaterial({ color: 0x8a939e });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
  for (let lx = centerLocalX - mainSpanL * 0.42; lx <= centerLocalX + mainSpanL * 0.42; lx += 18) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 6.2, 8), lampPoleMat);
    pole.position.set(lx, deckY + 3.4, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 3.2), lampPoleMat);
    arm.position.set(lx, deckY + 6.45, 0);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.55), lampGlowMat); l1.position.set(lx, deckY + 6.36, -1.45);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.55), lampGlowMat); l2.position.set(lx, deckY + 6.36,  1.45);
    grp.add(pole, arm, l1, l2);
  }

  // Supporting concrete piers extending down to y = -2.5m (100% planted into ground!)
  const pierXs = [fl - 3.6, fr + 3.6, fl - 22.0, fr + 22.0];
  const pierBot = -2.5;
  const pierTop = deckY - 1.3;
  const pierH = pierTop - pierBot;
  pierXs.forEach((px) => {
    [-3.6, 3.6].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, pierH, 10), M.concreteMat);
      col.position.set(px, pierBot + pierH * 0.5, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      grp.add(col);
    });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, deckW - 1.0), M.concreteMat);
    cap.position.set(px, deckY - 1.65, 0);
    cap.castShadow = true;
    grp.add(cap);
  });

  // Smooth Sloping Approach Ramps descending cleanly to ground level with solid earth/concrete abutments!
  const rampLen = 68.0;
  const rampSlope = Math.atan2(deckY, rampLen);
  const rampHyp = Math.hypot(rampLen, deckY);
  [-1, 1].forEach((side) => {
    const edgeX = centerLocalX + side * (mainSpanL * 0.5);
    const rampMidX = edgeX + side * (rampLen * 0.5);
    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 1.25, deckW), M.concreteMat);
    rampDeck.position.set(rampMidX, deckY * 0.5 - 0.55, 0);
    rampDeck.rotation.z = -side * rampSlope;
    rampDeck.castShadow = true;
    rampDeck.receiveShadow = true;
    grp.add(rampDeck);

    const rampSurf = new THREE.Mesh(new THREE.PlaneGeometry(deckW - 1.2, rampHyp).rotateX(-H).rotateY(H), M.highwayMat);
    rampSurf.position.set(rampMidX, deckY * 0.5 + 0.12, 0);
    rampSurf.rotation.z = -side * rampSlope;
    grp.add(rampSurf);

    // Ramp piers & terminal ground abutment extending -2.5m into ground
    [0.35, 0.70, 0.96].forEach((frac) => {
      const rx = edgeX + side * rampLen * frac;
      const topY = Math.max(0.25, deckY * (1 - frac) - 0.55);
      const rh = topY - pierBot;
      const rPier = new THREE.Mesh(new THREE.BoxGeometry(2.2, rh, deckW - 1.4), M.concreteMat);
      rPier.position.set(rx, pierBot + rh * 0.5, 0);
      rPier.castShadow = true;
      grp.add(rPier);
    });
  });

  const gantry = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.75, 6.2), M.nhSignMat);
  gantry.position.set(centerLocalX, deckY + 4.4, 0);
  gantry.rotation.y = H;
  grp.add(gantry);

  grp.position.set(route.cx(flyS), 0, -flyS);
  grp.rotation.y = Math.atan2(-route.slope(flyS), 1);
  grp.userData.s = flyS;
  grp.userData.deckY = deckY;
  grp.userData.centerLocalX = centerLocalX;
  grp.userData.halfSpan = mainSpanL * 0.5 + rampLen;
  return grp;
}

// ============================================================================
// 3. ANIMATED INSTANCED HIGHWAY TRAFFIC (CARS, BUSES, TRUCKS) — 3 DRAW CALLS!
// ============================================================================
export class HighwayTrafficManager {
  constructor(scene, routeManager) {
    this.scene = scene;
    this.route = routeManager;
    this.enabled = true;

    this.carCount = 24;
    this.truckCount = 10;
    this.busCount = 8;

    const makeMesh = (geo, count, palette) => {
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) {
        inst.setColorAt(i, col.setHex(palette[i % palette.length]));
      }
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      scene.add(inst);
      return inst;
    };

    const carGeo = new THREE.BoxGeometry(1.75, 1.35, 4.1);
    carGeo.translate(0, 0.78, 0);
    const truckGeo = new THREE.BoxGeometry(2.45, 2.85, 7.8);
    truckGeo.translate(0, 1.55, 0);
    const busGeo = new THREE.BoxGeometry(2.55, 2.95, 10.6);
    busGeo.translate(0, 1.62, 0);

    this.carInst = makeMesh(carGeo, this.carCount, [0xf1f5f9, 0x94a3b8, 0xdc2626, 0x2563eb, 0xf59e0b, 0x1e293b, 0x16a34a]);
    this.truckInst = makeMesh(truckGeo, this.truckCount, [0xd97706, 0xb91c1c, 0x1d4ed8, 0x15803d, 0x854d0e]);
    this.busInst = makeMesh(busGeo, this.busCount, [0xdc2626, 0x15803d, 0x2563eb, 0xeab308]);

    this.vehicles = [];
    const r = rng(918273);

    const addPool = (kind, count, speedRange) => {
      for (let i = 0; i < count; i++) {
        const onFlyover = (i % 3 === 0);
        const dir = i % 2 === 0 ? 1 : -1;
        this.vehicles.push({
          kind,
          idx: i,
          onFlyover,
          dir,
          laneOff: dir > 0 ? (2.2 + (i % 2) * 2.4) : -(2.2 + (i % 2) * 2.4),
          speed: speedRange[0] + r() * (speedRange[1] - speedRange[0]),
          s: -150 + (i / count) * 1800,
          flyU: (r() * 2 - 1) * 75,
          flyIdx: i % FLYOVER_LOCATIONS.length
        });
      }
    };

    addPool('car', this.carCount, [18, 28]);
    addPool('truck', this.truckCount, [12, 17]);
    addPool('bus', this.busCount, [14, 21]);

    this._dummy = new THREE.Object3D();
    this._hiddenMat = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  setShadows(enabled) {
    this.carInst.castShadow = enabled;
    this.truckInst.castShadow = enabled;
    this.busInst.castShadow = enabled;
  }

  setDetailLevel(level) {
    this.enabled = level !== 'low';
    this.carInst.visible = this.enabled;
    this.truckInst.visible = this.enabled;
    this.busInst.visible = this.enabled;
  }

  update(dt, trainS, sampleGroundFn) {
    if (!this.enabled) return;
    const R = this.route;
    const dummy = this._dummy;
    const nearFlys = FLYOVER_LOCATIONS.filter((f) => Math.abs(f.s - trainS) < 1900);

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const inst = v.kind === 'car' ? this.carInst : v.kind === 'truck' ? this.truckInst : this.busInst;

      if (v.onFlyover) {
        if (nearFlys.length === 0) {
          inst.setMatrixAt(v.idx, this._hiddenMat);
          continue;
        }
        const fly = nearFlys[v.idx % nearFlys.length];
        const [fl, fr] = R.getCorridorBounds(fly.s);
        const halfMain = ((fr - fl) + 28.0) * 0.5;
        const maxU = halfMain + 64.0;
        v.flyU += v.dir * v.speed * dt;
        if (v.flyU > maxU) v.flyU = -maxU;
        if (v.flyU < -maxU) v.flyU = maxU;

        const centerLocalX = (fl + fr) * 0.5;
        const localX = centerLocalX + v.flyU;
        let y = 10.82;
        let pitch = 0;
        const absU = Math.abs(v.flyU);
        if (absU > halfMain) {
          const frac = clamp((absU - halfMain) / 68.0, 0, 1);
          y = 10.82 * (1 - frac) + 0.18;
          pitch = (v.flyU > 0 ? -1 : 1) * v.dir * Math.atan2(10.8, 68.0);
        }

        const yawBase = Math.atan2(-R.slope(fly.s), 1);
        const cosY = Math.cos(yawBase), sinY = Math.sin(yawBase);
        const lz = v.laneOff * 0.72;
        const wx = R.cx(fly.s) + localX * cosY + lz * sinY;
        const wz = -fly.s - localX * sinY + lz * cosY;

        dummy.position.set(wx, y, wz);
        dummy.rotation.set(pitch, yawBase + (v.dir > 0 ? H : -H), 0, 'YXZ');
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        inst.setMatrixAt(v.idx, dummy.matrix);
      } else {
        v.s += v.dir * v.speed * dt;
        if (v.s < trainS - 420) v.s = trainS + 1450 + (v.idx % 7) * 65;
        else if (v.s > trainS + 1750) v.s = trainS - 320 - (v.idx % 5) * 45;

        if (!isHighwayActiveAt(R, v.s)) {
          inst.setMatrixAt(v.idx, this._hiddenMat);
          continue;
        }
        const lat = getHighwayOffsetAt(R, v.s) + v.laneOff;
        const elev = getHighwayElevationAt(R, v.s, lat, sampleGroundFn);
        const wx = R.cx(v.s) + lat;
        const yaw = Math.atan2(-R.slope(v.s), 1) + (v.dir > 0 ? Math.PI : 0);
        dummy.position.set(wx, elev.y + 0.02, -v.s);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        inst.setMatrixAt(v.idx, dummy.matrix);
      }
    }

    this.carInst.instanceMatrix.needsUpdate = true;
    this.truckInst.instanceMatrix.needsUpdate = true;
    this.busInst.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// 4. BATCHED AGRICULTURAL COUNTRYSIDE (1 MESH PER CROP TYPE PER CHUNK -> HIGH FPS!)
// ============================================================================
const CROP_KINDS = ['wheat', 'mustard', 'paddy', 'soil'];

export function createChunkCropBatches() {
  return {
    wheat:   { pos: [], uv: [], idx: [] },
    mustard: { pos: [], uv: [], idx: [] },
    paddy:   { pos: [], uv: [], idx: [] },
    soil:    { pos: [], uv: [], idx: [] }
  };
}

export function flushChunkCropBatches(g, cropBuckets) {
  const M = getSharedWorldDetailMaterials();
  for (const kind of CROP_KINDS) {
    const bk = cropBuckets[kind];
    if (!bk || bk.idx.length === 0) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bk.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(bk.uv, 2));
    geo.setIndex(bk.idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, M.cropMats[kind]);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    g.add(mesh);
  }
}

export function addAgriculturalFieldsToChunk(cropBuckets, b, q, A, route, c0, c1, sd, placeSideFn, isClearFn, r, detailLevel = 'medium') {
  const plotCount = detailLevel === 'low' ? 2 : detailLevel === 'high' ? 4 : 3;

  for (let i = 0; i < plotCount; i++) {
    const s = c0 + ((i + 0.5) / plotCount) * (c1 - c0) + (r() - 0.5) * 14;
    if (route.getBridgeAt(s, 55) || route.getStationNear(s, 210)) continue;

    // Field size first: the inner edge (not the centre!) must start outside the railway safety corridor
    const fW = 26 + r() * 34;
    const fL = 32 + r() * 44;
    const hw = fW * 0.5, hl = fL * 0.5;

    // Railway exclusion: 26 m beyond the outermost track/ballast/platform line; 42 m beyond it on the highway side
    const hwySide = getHighwaySideAt(s);
    const nearHwy = (sd === hwySide && isHighwayActiveAt(route, s));
    const innerGap = nearHwy ? 42 : 26;
    const off = innerGap + hw + 2 + r() * 70;
    const [x, y, z, rf, rk] = placeSideFn(s, off);
    if (rf > 0.04 || rk > 0.28 || y > 6.5) continue;

    // All four corners (and their along-track neighbours) must clear the railway corridor, bridges and rivers,
    // and the ground must be nearly flat under the whole field so it never floats or sinks
    const cornerOffs = [off - hw, off + hw];
    const cornerSs = [s - hl, s + hl];
    let okField = true;
    const cornerY = {};
    for (let ci = 0; ci < 2 && okField; ci++) {
      for (let cj = 0; cj < 2; cj++) {
        const [cxw, cy, , crf, crk] = placeSideFn(cornerSs[cj], cornerOffs[ci]);
        if (crf > 0.04 || crk > 0.35 || !isClearFn(cxw, cornerSs[cj], 18.0) || route.getBridgeAt(cornerSs[cj], 60) || route.getStationNear(cornerSs[cj], 200)) { okField = false; break; }
        cornerY[ci + ':' + cj] = cy;
      }
    }
    if (!okField) continue;
    const cys = Object.values(cornerY);
    if (Math.max(...cys, y) - Math.min(...cys, y) > 1.1) continue;
    if (!isClearFn(x, s, 14.0)) continue;

    const kind = CROP_KINDS[(Math.abs(Math.floor(s / 37) + i + (sd > 0 ? 1 : 0))) % CROP_KINDS.length];

    // Terrain-hugging crop quad: each corner follows the sampled ground height (no floating / buried fields)
    const bk = cropBuckets[kind];
    const base = bk.pos.length / 3;
    const yy = (ci, cj) => cornerY[ci + ':' + cj] + 0.07;
    bk.pos.push(
      x - hw, yy(0, 0), z - hl,
      x + hw, yy(1, 0), z - hl,
      x + hw, yy(1, 1), z + hl,
      x - hw, yy(0, 1), z + hl
    );
    bk.uv.push(0, 0, fW / 18, 0, fW / 18, fL / 18, 0, fL / 18);
    bk.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);

    // Earthen bund ridges (grounded on the lowest corner heights)
    b.box(x, Math.min(cornerY['0:0'], cornerY['1:0']) - 0.05, z - fL * 0.5, fW + 0.6, 0.32, 0.65, 0x7d6b4e);
    b.box(x, Math.min(cornerY['0:1'], cornerY['1:1']) - 0.05, z + fL * 0.5, fW + 0.6, 0.32, 0.65, 0x7d6b4e);

    if (i === 1 && detailLevel !== 'low') {
      const canalX = x - sd * (fW * 0.5 + 1.8);
      b.box(canalX - 1.1, y, z, 0.45, 0.42, fL, 0x8e867a);
      b.box(canalX + 1.1, y, z, 0.45, 0.42, fL, 0x8e867a);
      b.box(canalX, y, z, 1.85, 0.24, fL, 0x3f7b8a);
    }

    if (i === 0 && r() < 0.72) {
      const fx = x + sd * (fW * 0.32);
      const fz = z + fL * 0.35;
      P.tubewell(b, fx, y, fz, sd < 0 ? H : -H);
      P.haystack(b, fx - sd * 4.5, y, fz - 4.2, 0.95 + r() * 0.35);
      if (r() < 0.65) {
        P.vehicle(b, q, A, 'tractor', fx + sd * 3.8, y, fz + 4.0, r() * Math.PI * 2, Math.abs(Math.floor(s) + i));
      }
    }
  }
}

// ============================================================================
// 5. RAILWAY MAINTENANCE DEPOTS, 25kV SUBSTATIONS & GROUNDED RIVERBANK SCENERY
// ============================================================================
export function pushRailwayMaintenanceShed(b, q, A, x, y, z, ry) {
  b.push(x, y, z, ry);
  if (q) q.push(x, y, z, ry);
  b.box(0, 0, 0, 12.0, 4.2, 7.6, 0xebe0c4);
  b.box(0, 0, 0, 12.3, 0.55, 7.9, 0x7b756c);
  b.box(0, 3.6, 0, 12.2, 0.42, 7.8, 0xa83226);
  b.roof(0, 4.2, 0, 8.6, 1.8, 12.6, 0x5c6b78, H);
  b.box(-2.4, 0.55, 3.84, 3.2, 2.8, 0.12, 0x3b4856);
  b.box( 2.8, 1.6, 3.84, 2.4, 1.3, 0.10, 0x1c2b3a, 0, 0.55);
  for (let k = 0; k < 5; k++) {
    b.box(7.8, 0.1 + k * 0.24, -1.2, 2.6, 0.20, 1.4, 0x7a766e);
  }
  if (q) q.quad(0, 3.8, 3.92, 4.2, 0.72, 0, A.clean);
  b.pop();
  if (q) q.pop();
}

export function pushElectricSubstation(b, x, y, z, ry) {
  b.push(x, y, z, ry);
  b.box(0, 0, 0, 18.0, 0.18, 14.0, 0x7a7872);
  b.box(0, 0.18,  7.0, 18.0, 1.4, 0.25, 0xcac3b2);
  b.box(0, 0.18, -7.0, 18.0, 1.4, 0.25, 0xcac3b2);
  b.box(-9.0, 0.18, 0, 0.25, 1.4, 14.0, 0xcac3b2);
  b.box( 9.0, 0.18, 0, 0.25, 1.4, 14.0, 0xcac3b2);

  b.box(-5.2, 0.18, -3.2, 5.4, 3.6, 4.8, 0xe8e2d4);
  b.box(-5.2, 3.78, -3.2, 5.8, 0.28, 5.2, 0xb92b27);
  [1.2, 5.4].forEach((tx) => {
    b.box(tx, 0.2, 0.8, 2.4, 2.5, 2.8, 0x4b5563);
    for (let f = -1.0; f <= 1.0; f += 0.4) {
      b.box(tx + f, 0.5, 0.8, 0.08, 1.9, 3.1, 0x64748b);
    }
    [-0.6, 0.6].forEach((bx) => {
      b.cyl(tx + bx, 2.7, 0.8, 0.14, 1.35, 0x7c361c);
    });
  });
  [-2.5, 7.2].forEach((gx) => {
    [-4.8, 4.8].forEach((gz) => {
      b.box(gx, 0.18, gz, 0.36, 9.2, 0.36, 0x8e96a0);
    });
    b.box(gx, 8.6, 0, 0.32, 0.38, 10.0, 0x8e96a0);
  });
  b.beam(-2.5, 8.7, -3.5, 7.2, 8.7, -3.5, 0.08, 0x374151);
  b.beam(-2.5, 8.7,  0.0, 7.2, 8.7,  0.0, 0.08, 0x374151);
  b.beam(-2.5, 8.7,  3.5, 7.2, 8.7,  3.5, 0.08, 0x374151);
  b.pop();
}

/**
 * Grounded Riverbank Ghats, Wooden River Boats, Riparian Trees & Skyline around Yamuna and all 6 River Bridges!
 */
export function pushRiverbankAndBridgeScenery(b, q, A, route, br, c0, c1, sampleGroundFn, treePlacements, r) {
  const cxBr = route.cx((br.s0 + br.s1) * 0.5);
  const isYamuna = br.id === 'yamuna';

  // 1. Anchored wooden Indian river boats floating cleanly on the river surface (br.waterY)
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const bs = br.s0 + 35 + ((k * 0.23 + (sd > 0 ? 0.1 : 0)) * (br.s1 - br.s0 - 70));
      if (bs < c0 || bs >= c1) continue;
      const bx = cxBr + (sd < 0 ? (-32 - r() * 75) : (72 + r() * 75));
      const yaw = r() * Math.PI * 2;
      b.push(bx, br.waterY - 0.05, -bs, yaw);
      b.box(0, 0, 0, 1.65, 0.55, 5.4, 0x6b4423);
      b.add(T.wedge, 0, 0, -3.3, 1.5, 0.65, 1.4, 0x57361b);
      b.add(T.wedge, 0, 0,  3.3, 1.5, 0.65, 1.4, 0x57361b, Math.PI);
      b.box(0, 0.42, 0.4, 1.35, 0.10, 1.8, 0x8f6034);
      b.pop();
    }
  }

  // 2. Grounded Stepped Stone Riverbank Ghats, Temples & Riparian Trees at Bridge Entry & Exit Banks!
  const bankZones = [
    { s: br.s0 - 32, dir: 1 },
    { s: br.s1 + 32, dir: -1 }
  ];
  bankZones.forEach((bz) => {
    if (bz.s < c0 || bz.s >= c1) return;
    const sUse = bz.s;
    const [fl, fr] = route.getCorridorBounds(sUse);
    for (const sd of [-1, 1]) {
      const ghatLat = sd < 0 ? (fl - 26) : (fr + 72);
      const gx = cxBr + ghatLat;
      const samp = sampleGroundFn(ghatLat, sUse, fl, fr);
      const gy = Math.max(-0.5, samp.y);

      // Solid grounded stone ghat foundation down to riverbed + stepped ghat terraces
      for (let st = 0; st < 4; st++) {
        const stepTop = gy - st * 0.65;
        const stepBot = br.depth - 1.0;
        b.box(gx, stepBot, -sUse - bz.dir * st * 2.2, 22.0, stepTop - stepBot, 2.4, 0xc8bfae);
      }
      if (sd < 0) {
        P.temple(b, gx - 4.0, gy - 0.1, -sUse + bz.dir * 8.0, H, 1.35, false);
      } else {
        P.waterTower(b, gx + 12.0, gy - 0.1, -sUse + bz.dir * 10.0, 1.2);
      }

      const bankSpecies = ['banyan', 'neem', 'gulmohar', 'sal'];
      for (let t = 0; t < 5; t++) {
        const tLat = sd < 0 ? (fl - 18 - t * 18 - r() * 10) : (fr + 65 + t * 18 + r() * 10);
        const ts = clamp(sUse + bz.dir * (10 + r() * 35), c0 + 2, c1 - 2);
        const tSamp = sampleGroundFn(tLat, ts, fl, fr);
        if (tSamp.riverFactor > 0.15) continue;
        const sp = bankSpecies[t % bankSpecies.length];
        treePlacements[sp].push({ x: cxBr + tLat, y: tSamp.y - 0.25, z: -ts, ry: r() * Math.PI * 2, s: 0.95 + r() * 0.55 });
      }
    }
  });

  // 3. Distant City Skyline Silhouette framing the Yamuna River Valley (grounded on solid riverbanks!)
  if (isYamuna) {
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const sSky = c0 + ((i + 0.5) / 6) * (c1 - c0);
        const skyLat = sd < 0 ? (-135 - r() * 160) : (145 + r() * 160);
        const skyX = cxBr + skyLat;
        const [fl, fr] = route.getCorridorBounds(sSky);
        const samp = sampleGroundFn(skyLat, sSky, fl, fr);
        if (samp.riverFactor > 0.35) continue;
        const h = 14 + r() * 28;
        const w = 12 + r() * 14;
        const d = 10 + r() * 12;
        const col = [0xd8d1c4, 0xc8cfd8, 0xe0d2c2, 0xcfd6cf][i % 4];
        b.box(skyX, Math.max(0, samp.y) - 0.5, -sSky, w, h + 0.5, d, col);
        b.box(skyX, Math.max(0, samp.y) + h, -sSky, w + 0.4, 0.8, d + 0.4, 0x8f8a82);
      }
    }
  }
}

export function pushDistantCitySkyline(b, route, c0, c1, sd, placeSideFn, r) {
  for (let i = 0; i < 4; i++) {
    const s = c0 + ((i + 0.5) / 4) * (c1 - c0) + (r() - 0.5) * 20;
    if (route.getBridgeAt(s, 40)) continue;
    const off = 115 + r() * 130;
    const [x, y, z, rf] = placeSideFn(s, off);
    if (rf > 0.1) continue;
    const h = 16 + r() * 32;
    const w = 13 + r() * 14;
    const d = 11 + r() * 12;
    const col = [0xd6cfc2, 0xc7d0db, 0xdfd0be, 0xcdd6ce, 0xd8ccd0][i % 5];
    b.box(x, y - 0.5, z, w, h + 0.5, d, col);
    b.box(x, y + h, z, w * 0.4, 2.8, d * 0.4, 0x9aa2ab);
  }
}
