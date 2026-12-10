// High-Quality Procedural Indian Trees ported directly from user's 5 botanical 3D models:
// Neem (Azadirachta indica), Banyan (Ficus benghalensis), Sal (Shorea robusta),
// Teak (Tectona grandis), and Gulmohar (Delonix regia).
// Optimized for Android Chrome: 1 shared prototype per species (baked wood + sculpted 3D leaves + flowers)
// rendered across chunks via THREE.InstancedMesh (only 2-3 draw calls per species per chunk!).
import * as THREE from 'three';
import { FX } from './geo.js';

function applyTreeWindMaterial(mat, baseHeight = 2.6, flutterGain = 1.0) {
  mat.customProgramCacheKey = () => `treeWind_${baseHeight.toFixed(1)}_${flutterGain.toFixed(1)}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FX);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
uniform float uWind;
uniform vec2 uWindDir;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 treeOrigin = vec3(0.0);
  #ifdef USE_INSTANCING
    treeOrigin = instanceMatrix[3].xyz;
  #endif
  float treeRand = fract(sin(dot(treeOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
  float crownH = clamp((transformed.y - ${baseHeight.toFixed(2)}) * 0.22, 0.0, 1.45);
  float treeSpd = (0.72 + uWind * 0.95) * (0.78 + treeRand * 0.44);
  float treePh = uTime * treeSpd + treeOrigin.x * 0.14 + treeOrigin.z * 0.11 + treeRand * 6.2831;
  float slowSway = sin(treePh) * 0.72 + cos(treePh * 0.63 + 1.4) * 0.28;
  float leafFlutter = sin(uTime * (2.6 + uWind * 2.4) * (0.85 + treeRand * 0.35) + transformed.x * 1.35 + transformed.z * 1.15 + transformed.y * 0.9 + treeRand * 6.2831);
  float branchAmp = crownH * (0.045 + 0.16 * uWind);
  float leafAmp = clamp(crownH * 0.85, 0.0, 1.0) * (0.022 + 0.055 * uWind) * ${flutterGain.toFixed(2)};
  float gust = 0.70 + 0.30 * sin(uTime * 0.42 + treeOrigin.x * 0.03 + treeOrigin.z * 0.025);
  transformed.x += (uWindDir.x * slowSway * branchAmp + leafFlutter * leafAmp) * gust;
  transformed.z += (uWindDir.y * slowSway * branchAmp + leafFlutter * 0.75 * leafAmp) * gust;
  transformed.y += sin(treePh * 1.9 + transformed.x * 0.8) * leafAmp * 0.42;
}`);
  };
  return mat;
}

function createRNG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeBarkTex(seed, baseCol, tones, streakCount, streakW, streakH, fissureCount, fissureCol, repX, repY) {
  const W = 256, H = 512;
  const cCan = document.createElement('canvas'); cCan.width = W; cCan.height = H;
  const bCan = document.createElement('canvas'); bCan.width = W; bCan.height = H;
  const ctx = cCan.getContext('2d');
  const btx = bCan.getContext('2d');

  ctx.fillStyle = baseCol; ctx.fillRect(0, 0, W, H);
  btx.fillStyle = '#808080'; btx.fillRect(0, 0, W, H);

  const rand = createRNG(seed);
  for (let i = 0; i < streakCount; i++) {
    const x = rand() * W, y = rand() * H;
    const w = streakW[0] + rand() * streakW[1], h = streakH[0] + rand() * streakH[1];
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = tones[(rand() * tones.length) | 0];
    ctx.fillRect(x, y, w, h);

    const bv = (112 + rand() * 96) | 0;
    btx.globalAlpha = 0.32;
    btx.fillStyle = `rgb(${bv},${bv},${bv})`;
    btx.fillRect(x, y, w, h);
  }

  for (let i = 0; i < fissureCount; i++) {
    let cx = rand() * W, cy = rand() * H;
    ctx.beginPath(); btx.beginPath();
    ctx.moveTo(cx, cy); btx.moveTo(cx, cy);
    for (let k = 0; k < 6; k++) {
      cx += (rand() - 0.5) * 6;
      cy += 10 + rand() * 14;
      ctx.lineTo(cx, cy); btx.lineTo(cx, cy);
    }
    ctx.strokeStyle = fissureCol; ctx.globalAlpha = 0.56; ctx.lineWidth = 1.2 + rand() * 1.6; ctx.stroke();
    btx.strokeStyle = '#1a1a1a'; btx.globalAlpha = 0.68; btx.lineWidth = 1.8; btx.stroke();
  }

  const map = new THREE.CanvasTexture(cCan);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  return { map, bumpMap };
}

function buildWoodTube({
  points, rStart, rEnd, radialSegs = 8, lengthSegs = 10,
  flare = 0, flutes = 6, phase = 0, ridgeAmp = 0.014,
  ao0 = 0.70, ao1 = 1.0, uvV = 2.5
}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45);
  const frames = curve.computeFrenetFrames(lengthSegs, false);
  const pos = [], uvs = [], cols = [], idx = [];
  const tmpC = new THREE.Color();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    let baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.84));
    if (flare > 0 && t < 0.30) baseR += flare * Math.pow(1 - t / 0.30, 2.0);
    const shade = THREE.MathUtils.lerp(ao0, ao1, Math.pow(t, 0.64));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs, th = u * Math.PI * 2;
      let r = baseR;
      if (flare > 0 && t < 0.36) {
        r += flare * 0.48 * Math.pow(1 - t / 0.36, 1.7) * (Math.cos(th * flutes + phase) * 0.5 + 0.5);
      }
      const wave = Math.sin(th * 7 + t * 16 + phase) * 0.55 + Math.cos(th * 11 - t * 20) * 0.45;
      r += ridgeAmp * (r / Math.max(0.05, rStart)) * wave;

      const cT = Math.cos(th), sT = Math.sin(th);
      pos.push(
        pt.x + r * (cT * N.x + sT * B.x),
        pt.y + r * (cT * N.y + sT * B.y),
        pt.z + r * (cT * N.z + sT * B.z)
      );
      uvs.push(u, t * uvV);
      const sVal = shade * (0.92 + 0.08 * wave);
      tmpC.setRGB(sVal, sVal * 0.96, sVal * 0.93);
      cols.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j, b = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1, d = i * stride + j + 1;
      idx.push(a, d, c, a, c, b);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  return { geom, curve };
}

function mergeWood(list) {
  let vTot = 0, iTot = 0;
  for (const g of list) { vTot += g.attributes.position.count; iTot += g.index.count; }
  const pos = new Float32Array(vTot * 3), norm = new Float32Array(vTot * 3);
  const uv = new Float32Array(vTot * 2), col = new Float32Array(vTot * 3);
  const idx = new Uint32Array(iTot);
  let vOff = 0, iOff = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vOff * 3);
    norm.set(g.attributes.normal.array, vOff * 3);
    uv.set(g.attributes.uv.array, vOff * 2);
    col.set(g.attributes.color.array, vOff * 3);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[iOff + i] = gi[i] + vOff;
    vOff += g.attributes.position.count; iOff += gi.length;
    g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  m.computeBoundingSphere();
  return m;
}

function bakeLeavesToGeometry(unitGeo, items, hasUnitColors = false) {
  const uPos = unitGeo.attributes.position.array;
  const uNorm = unitGeo.attributes.normal.array;
  const uCol = hasUnitColors && unitGeo.attributes.color ? unitGeo.attributes.color.array : null;
  const uIdx = unitGeo.index ? unitGeo.index.array : null;
  const vPer = unitGeo.attributes.position.count;
  const iPer = uIdx ? uIdx.length : vPer;

  const pos = new Float32Array(items.length * vPer * 3);
  const norm = new Float32Array(items.length * vPer * 3);
  const col = new Float32Array(items.length * vPer * 3);
  const idx = new Uint32Array(items.length * iPer);

  const dummy = new THREE.Object3D();
  const mat3 = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    dummy.position.copy(it.pos);
    dummy.quaternion.copy(it.quat);
    dummy.scale.copy(it.scaleVec);
    dummy.updateMatrix();
    const M = dummy.matrix;
    mat3.getNormalMatrix(M);

    const vBase = k * vPer;
    const pOff = vBase * 3;
    const cr = it.col.r, cg = it.col.g, cb = it.col.b;

    for (let i = 0; i < vPer; i++) {
      const i3 = i * 3;
      v.set(uPos[i3], uPos[i3 + 1], uPos[i3 + 2]).applyMatrix4(M);
      pos[pOff + i3]     = v.x;
      pos[pOff + i3 + 1] = v.y;
      pos[pOff + i3 + 2] = v.z;

      n.set(uNorm[i3], uNorm[i3 + 1], uNorm[i3 + 2]).applyMatrix3(mat3).normalize();
      norm[pOff + i3]     = n.x;
      norm[pOff + i3 + 1] = n.y;
      norm[pOff + i3 + 2] = n.z;

      if (uCol) {
        col[pOff + i3]     = uCol[i3] * cr;
        col[pOff + i3 + 1] = uCol[i3 + 1] * cg;
        col[pOff + i3 + 2] = uCol[i3 + 2] * cb;
      } else {
        col[pOff + i3]     = cr;
        col[pOff + i3 + 1] = cg;
        col[pOff + i3 + 2] = cb;
      }
    }

    const iOff = k * iPer;
    if (uIdx) {
      for (let i = 0; i < iPer; i++) idx[iOff + i] = uIdx[i] + vBase;
    } else {
      for (let i = 0; i < iPer; i++) idx[iOff + i] = i + vBase;
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  unitGeo.dispose();
  return g;
}

function createNeemCompoundLeafGeo() {
  const pos = [], idx = [];
  let vCursor = 0;
  pos.push(-0.015, 0, 0, 0.015, 0, 0, -0.01, 0.01, 0.45, 0.01, 0.01, 0.45, -0.006, -0.04, 0.86, 0.006, -0.04, 0.86);
  idx.push(0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5);
  vCursor += 6;

  [{ z: 0.16, span: 0.36, y: 0.01 }, { z: 0.40, span: 0.44, y: 0.01 }, { z: 0.64, span: 0.37, y: -0.01 }].forEach((p) => {
    [-1, 1].forEach((side) => {
      const hw = 0.055;
      pos.push(0, p.y, p.z - hw, 0, p.y, p.z + hw, side * p.span * 0.55, p.y + 0.03, p.z + 0.10, side * p.span, p.y - 0.045, p.z + 0.24);
      if (side === 1) idx.push(vCursor, vCursor + 2, vCursor + 1, vCursor + 1, vCursor + 2, vCursor + 3);
      else idx.push(vCursor, vCursor + 1, vCursor + 2, vCursor + 1, vCursor + 3, vCursor + 2);
      vCursor += 4;
    });
  });
  pos.push(0, -0.04, 0.82, -0.09, -0.02, 0.96, 0.09, -0.02, 0.96, 0, -0.09, 1.18);
  idx.push(vCursor, vCursor + 1, vCursor + 2, vCursor + 1, vCursor + 3, vCursor + 2);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createBanyanLeafGeo() {
  const pos = [
    0.00, 0.00, 0.00,  -0.30, 0.04, 0.24,  0.00, 0.00, 0.26,  0.30, 0.04, 0.24,
   -0.35, 0.05, 0.58,   0.00, -0.01, 0.60, 0.35, 0.05, 0.58,
    0.00, -0.10, 1.02
  ];
  const idx = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createSalBroadleafGeo() {
  const pos = [
    0.00, 0.00, 0.00,  -0.28, 0.04, 0.28,  0.00, -0.01, 0.30,  0.28, 0.04, 0.28,
   -0.31, 0.05, 0.72,   0.00, -0.03, 0.74, 0.31, 0.05, 0.72,
    0.00, -0.14, 1.24
  ];
  const idx = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createLargeTeakLeafGeo() {
  const pos = [
    0.00, 0.00, 0.00,  -0.46, 0.07, 0.36,  0.00, 0.01, 0.38,  0.46, 0.07, 0.36,
   -0.52, 0.05, 0.90,   0.00, -0.03, 0.92, 0.52, 0.05, 0.90,
    0.00, -0.20, 1.50
  ];
  const idx = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createGulmoharCompoundLeafGeo() {
  const pos = [], idx = [];
  let vCursor = 0;
  const pairs = 5;
  for (let p = 0; p < pairs; p++) {
    const t = (p + 0.4) / (pairs + 0.2);
    const zBase = t * 1.15;
    const yBase = 0.045 * Math.sin(t * Math.PI) - 0.08 * t * t;
    const span = 0.22 + Math.sin(t * Math.PI * 0.88) * 0.40;
    const hw = 0.055;
    [-1, 1].forEach((side) => {
      pos.push(0, yBase, zBase - hw, 0, yBase, zBase + hw, side * span * 0.55, yBase + 0.02, zBase + 0.09, side * span, yBase - 0.035, zBase + 0.18);
      if (side === 1) idx.push(vCursor, vCursor + 2, vCursor + 1, vCursor + 1, vCursor + 2, vCursor + 3);
      else idx.push(vCursor, vCursor + 1, vCursor + 2, vCursor + 1, vCursor + 3, vCursor + 2);
      vCursor += 4;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createGulmoharFlowerGeo() {
  const pos = [], cols = [], idx = [];
  let vCursor = 0;
  const angles = [0.0, 1.25, 2.51, 3.77, 5.02];
  for (let p = 0; p < 5; p++) {
    const ang = angles[p], cosA = Math.cos(ang), sinA = Math.sin(ang);
    const isStd = (p === 0);
    const c0 = new THREE.Color(0xc81904);
    const c1 = isStd ? new THREE.Color(0xfff1a8) : new THREE.Color(0xff2b08);
    const c2 = isStd ? new THREE.Color(0xff6b1a) : new THREE.Color(0xff590e);
    const pts = [[0, 0, 0.02], [-0.15, 0.08, 0.24], [0.15, 0.08, 0.24], [0, 0.14, 0.40]];
    pts.forEach(([lx, ly, lz], k) => {
      pos.push(lx * cosA - lz * sinA, ly, lx * sinA + lz * cosA);
      const cc = k === 0 ? c0 : k === 3 ? c2 : c1;
      cols.push(cc.r, cc.g, cc.b);
    });
    idx.push(vCursor, vCursor + 1, vCursor + 2, vCursor + 1, vCursor + 3, vCursor + 2);
    vCursor += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const _fwd = new THREE.Vector3(0, 0, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
function makeLeafQuat(dir, roll, droop) {
  const qA = new THREE.Quaternion().setFromUnitVectors(_fwd, dir);
  const qR = new THREE.Quaternion().setFromAxisAngle(_fwd, roll);
  const qD = new THREE.Quaternion().setFromAxisAngle(_xAxis, droop);
  return qA.multiply(qR).multiply(qD);
}

function buildNeemProto() {
  const rand = createRNG(90512);
  const woodGeoms = [];
  const nodes = [];

  const trunkPts = [
    new THREE.Vector3(0.0, -0.15, 0.0),
    new THREE.Vector3(-0.14, 1.15, 0.09),
    new THREE.Vector3(0.15, 2.45, -0.10),
    new THREE.Vector3(-0.08, 3.85, 0.09),
    new THREE.Vector3(0.08, 5.20, -0.05),
    new THREE.Vector3(-0.04, 6.45, 0.04)
  ];
  const { geom: trunkGeo, curve: trunkCurve } = buildWoodTube({
    points: trunkPts, rStart: 0.46, rEnd: 0.06, radialSegs: 10, lengthSegs: 14,
    flare: 0.25, flutes: 6, phase: 0.3, ridgeAmp: 0.016, ao0: 0.68, ao1: 0.96, uvV: 4.0
  });
  woodGeoms.push(trunkGeo);
  nodes.push({ pos: new THREE.Vector3(-0.04, 6.55, 0.04), dir: new THREE.Vector3(0, 1, 0), radius: 1.25, count: 18, layer: 'outer' });

  for (let r = 0; r < 6; r++) {
    const ang = (r / 6) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const len = 1.25 + rand() * 0.75, sh = 0.44 + rand() * 0.22;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    woodGeoms.push(buildWoodTube({
      points: [new THREE.Vector3(dx * 0.16, sh, dz * 0.16), new THREE.Vector3(dx * len * 0.58, 0.16, dz * len * 0.58), new THREE.Vector3(dx * len, -0.08, dz * len)],
      rStart: 0.15, rEnd: 0.02, radialSegs: 6, lengthSegs: 6, ao0: 0.72, ao1: 0.52, uvV: 1.8
    }).geom);
  }

  const limbs = [
    { t: 0.34, az: 0.15, el: 0.44, len: 3.15, r: 0.205 },
    { t: 0.39, az: 1.75, el: 0.48, len: 3.00, r: 0.195 },
    { t: 0.42, az: 3.30, el: 0.42, len: 3.25, r: 0.21 },
    { t: 0.46, az: 4.85, el: 0.50, len: 2.95, r: 0.19 },
    { t: 0.54, az: 0.92, el: 0.58, len: 2.85, r: 0.18 },
    { t: 0.58, az: 2.52, el: 0.62, len: 2.75, r: 0.175 },
    { t: 0.62, az: 4.12, el: 0.56, len: 2.90, r: 0.18 },
    { t: 0.66, az: 5.68, el: 0.64, len: 2.65, r: 0.17 },
    { t: 0.75, az: 0.45, el: 0.76, len: 2.30, r: 0.145 },
    { t: 0.80, az: 2.55, el: 0.80, len: 2.15, r: 0.14 },
    { t: 0.86, az: 4.65, el: 0.84, len: 1.95, r: 0.13 }
  ];

  limbs.forEach((L, idx) => {
    const org = trunkCurve.getPointAt(L.t);
    const dir = new THREE.Vector3(Math.cos(L.az), 0, Math.sin(L.az));
    const p0 = org.clone().addScaledVector(dir, 0.04);
    const p1 = p0.clone().addScaledVector(dir, L.len * 0.46).add(new THREE.Vector3(0, L.len * Math.sin(L.el) * 0.44, 0));
    const p2 = p0.clone().addScaledVector(dir, L.len).add(new THREE.Vector3(0, L.len * Math.sin(L.el) * 1.02, 0));
    const { geom: lGeo, curve: lCurve } = buildWoodTube({
      points: [p0, p1, p2], rStart: L.r, rEnd: 0.032, radialSegs: 6, lengthSegs: 7, ao0: 0.78, ao1: 0.98, uvV: 2.2
    });
    woodGeoms.push(lGeo);
    nodes.push({ pos: lCurve.getPointAt(0.45), dir: dir.clone(), radius: 1.15, count: 14, layer: 'inner' });
    nodes.push({ pos: p2.clone(), dir: dir.clone(), radius: 1.25, count: 18, layer: 'outer' });

    [0.44, 0.76].forEach((f, sIdx) => {
      const sOrg = lCurve.getPointAt(f);
      const sAz = L.az + ((sIdx + idx) % 2 === 0 ? 1 : -1) * (0.50 + rand() * 0.30);
      const sLen = L.len * (0.54 - f * 0.18);
      const sDir = new THREE.Vector3(Math.cos(sAz), 0, Math.sin(sAz));
      const sp2 = sOrg.clone().addScaledVector(sDir, sLen).add(new THREE.Vector3(0, sLen * Math.sin(L.el + 0.14), 0));
      woodGeoms.push(buildWoodTube({
        points: [sOrg, sOrg.clone().lerp(sp2, 0.5).add(new THREE.Vector3(0, 0.08, 0)), sp2],
        rStart: L.r * 0.45, rEnd: 0.018, radialSegs: 5, lengthSegs: 4, ao0: 0.84, ao1: 1.0, uvV: 1.2
      }).geom);
      nodes.push({ pos: sp2, dir: sDir, radius: 1.18, count: 16, layer: 'outer' });
    });
  });

  const innerC = [0x2a6623, 0x33762a, 0x3b8431];
  const midC   = [0x479239, 0x54a242, 0x62b04b];
  const outerC = [0x6ec052, 0x7ecc5e, 0x8ed66a];
  const items = [];
  nodes.forEach((node) => {
    const crownNormY = THREE.MathUtils.clamp((node.pos.y - 2.4) / 4.6, 0, 1);
    for (let i = 0; i < node.count; i++) {
      const theta = rand() * Math.PI * 2, phi = Math.acos(2 * rand() - 1), rDist = Math.cbrt(rand()) * node.radius;
      const nx = Math.sin(phi) * Math.cos(theta), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(theta);
      const exposure = THREE.MathUtils.clamp(crownNormY * 0.55 + (node.layer === 'outer' ? 0.30 : 0.10) + (ny + 1) * 0.14, 0, 1);
      const pal = exposure > 0.64 ? outerC : exposure > 0.30 ? midC : innerC;
      const col = new THREE.Color(pal[(rand() * pal.length) | 0]);
      col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      const outDir = new THREE.Vector3(nx * 0.82 + node.dir.x * 0.32, ny * 0.65 + 0.14, nz * 0.82 + node.dir.z * 0.32).normalize();
      const sc = 0.72 + rand() * 0.34;
      items.push({
        pos: new THREE.Vector3(node.pos.x + nx * rDist, node.pos.y + ny * rDist * 0.9, node.pos.z + nz * rDist),
        quat: makeLeafQuat(outDir, (rand() - 0.5) * 1.5, 0.22 + rand() * 0.40),
        scaleVec: new THREE.Vector3(sc, sc, sc),
        col
      });
    }
  });

  const barkTex = makeBarkTex(10101, '#4c3a2c', ['#3b2b20', '#584434', '#665242', '#32241a'], 900, [2, 5], [16, 70], 110, '#1f1610', 3, 5);
  return {
    woodGeo: mergeWood(woodGeoms),
    woodMat: new THREE.MeshLambertMaterial({ map: barkTex.map, vertexColors: true }),
    leafGeo: bakeLeavesToGeometry(createNeemCompoundLeafGeo(), items),
    leafMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 2.8, 1.0),
    flowerGeo: null,
    flowerMat: null,
    clearRadius: 5.5
  };
}

function buildBanyanProto() {
  const rand = createRNG(44981);
  const woodGeoms = [];
  const sprays = [];

  const trunkPts = [
    new THREE.Vector3(0.0, -0.18, 0.0),
    new THREE.Vector3(0.14, 0.95, -0.09),
    new THREE.Vector3(-0.11, 2.05, 0.10),
    new THREE.Vector3(0.08, 3.15, -0.05),
    new THREE.Vector3(-0.04, 4.35, 0.04)
  ];
  const { geom: trunkGeo, curve: trunkCurve } = buildWoodTube({
    points: trunkPts, rStart: 0.92, rEnd: 0.28, radialSegs: 12, lengthSegs: 12,
    flare: 0.48, flutes: 10, phase: 0.25, ridgeAmp: 0.022, ao0: 0.62, ao1: 0.90, uvV: 3.4
  });
  woodGeoms.push(trunkGeo);

  for (let r = 0; r < 8; r++) {
    const ang = (r / 8) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const len = 2.2 + rand() * 1.1, sh = 0.68 + rand() * 0.35;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    woodGeoms.push(buildWoodTube({
      points: [new THREE.Vector3(dx * 0.42, sh, dz * 0.42), new THREE.Vector3(dx * len * 0.6, 0.18, dz * len * 0.6), new THREE.Vector3(dx * len, -0.12, dz * len)],
      rStart: 0.24, rEnd: 0.03, radialSegs: 6, lengthSegs: 6, ao0: 0.66, ao1: 0.48, uvV: 2.2
    }).geom);
  }

  const primarySpecs = [
    { t: 0.46, az: 0.12, el: 0.18, len: 4.95, r: 0.33 },
    { t: 0.50, az: 1.18, el: 0.26, len: 4.65, r: 0.31 },
    { t: 0.48, az: 2.24, el: 0.16, len: 5.05, r: 0.34 },
    { t: 0.53, az: 3.30, el: 0.24, len: 4.75, r: 0.32 },
    { t: 0.51, az: 4.36, el: 0.19, len: 4.95, r: 0.33 },
    { t: 0.56, az: 5.42, el: 0.28, len: 4.55, r: 0.30 },
    { t: 0.72, az: 0.62, el: 0.44, len: 4.05, r: 0.26 },
    { t: 0.75, az: 2.05, el: 0.50, len: 3.85, r: 0.25 },
    { t: 0.74, az: 3.55, el: 0.44, len: 4.05, r: 0.26 },
    { t: 0.78, az: 5.05, el: 0.50, len: 3.85, r: 0.25 }
  ];

  primarySpecs.forEach((P, pIdx) => {
    const org = trunkCurve.getPointAt(P.t);
    const dir = new THREE.Vector3(Math.cos(P.az), 0, Math.sin(P.az));
    const p0 = org.clone().addScaledVector(dir, 0.12);
    const p1 = p0.clone().addScaledVector(dir, P.len * 0.48).add(new THREE.Vector3(0, P.len * Math.sin(P.el) * 0.54, 0));
    const p2 = p0.clone().addScaledVector(dir, P.len).add(new THREE.Vector3(0, P.len * Math.sin(P.el) * 1.04, 0));
    const { geom: pGeo, curve: pCurve } = buildWoodTube({
      points: [p0, p1, p2], rStart: P.r, rEnd: 0.045, radialSegs: 7, lengthSegs: 8, ao0: 0.72, ao1: 0.95, uvV: 3.0
    });
    woodGeoms.push(pGeo);

    if (pIdx < 6) {
      const topPt = pCurve.getPointAt(pIdx % 2 === 0 ? 0.55 : 0.45);
      const sx = (rand() - 0.5) * 0.3, sz = (rand() - 0.5) * 0.3;
      woodGeoms.push(buildWoodTube({
        points: [topPt.clone(), new THREE.Vector3(topPt.x + sx * 0.5, topPt.y * 0.5, topPt.z + sz * 0.5), new THREE.Vector3(topPt.x + sx, -0.15, topPt.z + sz)],
        rStart: 0.095, rEnd: 0.12, radialSegs: 6, lengthSegs: 6, ao0: 0.74, ao1: 0.58, uvV: 2.4
      }).geom);
      const hPt = pCurve.getPointAt(0.75);
      woodGeoms.push(buildWoodTube({
        points: [hPt.clone(), new THREE.Vector3(hPt.x + 0.08, hPt.y - 1.0, hPt.z - 0.06), new THREE.Vector3(hPt.x + 0.14, Math.max(0.5, hPt.y - 2.1), hPt.z - 0.1)],
        rStart: 0.025, rEnd: 0.008, radialSegs: 4, lengthSegs: 4, ao0: 0.7, ao1: 0.55, uvV: 1.2
      }).geom);
    }

    sprays.push({ pos: pCurve.getPointAt(0.46), dir: dir.clone(), radius: 1.45, count: 22, layer: 'inner' });
    sprays.push({ pos: p2.clone(), dir: dir.clone(), radius: 1.55, count: 28, layer: 'outer' });

    [0.45, 0.78].forEach((sf, sIdx) => {
      const sOrg = pCurve.getPointAt(sf);
      const sAz = P.az + ((sIdx + pIdx) % 2 === 0 ? 1 : -1) * 0.56;
      const sLen = P.len * (0.48 - sf * 0.16);
      const sDir = new THREE.Vector3(Math.cos(sAz), 0, Math.sin(sAz));
      const sp2 = sOrg.clone().addScaledVector(sDir, sLen).add(new THREE.Vector3(0, sLen * Math.sin(P.el + 0.14), 0));
      woodGeoms.push(buildWoodTube({
        points: [sOrg, sOrg.clone().lerp(sp2, 0.5), sp2], rStart: P.r * 0.48, rEnd: 0.022, radialSegs: 5, lengthSegs: 4, ao0: 0.78, ao1: 0.98, uvV: 1.4
      }).geom);
      sprays.push({ pos: sp2, dir: sDir, radius: 1.45, count: 24, layer: 'outer' });
    });
  });

  for (let c = 0; c < 8; c++) {
    const ang = (c / 8) * Math.PI * 2;
    sprays.push({ pos: new THREE.Vector3(Math.cos(ang) * 1.9, 4.6 + (c % 2) * 1.1, Math.sin(ang) * 1.9), dir: new THREE.Vector3(Math.cos(ang), 0.5, Math.sin(ang)).normalize(), radius: 1.65, count: 24, layer: 'middle' });
  }

  const innerG = [0x245a20, 0x2d6b28, 0x357a2f];
  const midG   = [0x3f8835, 0x4b993f, 0x58a748];
  const outerG = [0x67b64e, 0x75c55a, 0x85d266];
  const items = [];
  sprays.forEach((sp) => {
    const crownNormY = THREE.MathUtils.clamp((sp.pos.y - 2.6) / 4.5, 0, 1);
    for (let i = 0; i < sp.count; i++) {
      const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), rDist = Math.cbrt(rand()) * sp.radius;
      const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
      const exp = THREE.MathUtils.clamp(crownNormY * 0.52 + (sp.layer === 'outer' ? 0.28 : 0.10) + (ny + 1) * 0.14, 0, 1);
      const pal = exp > 0.64 ? outerG : exp > 0.30 ? midG : innerG;
      const col = new THREE.Color(pal[(rand() * pal.length) | 0]);
      col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      const outDir = new THREE.Vector3(nx * 0.85 + sp.dir.x * 0.3, ny * 0.65 + 0.15, nz * 0.85 + sp.dir.z * 0.3).normalize();
      const sc = 0.68 + rand() * 0.34;
      items.push({
        pos: new THREE.Vector3(sp.pos.x + nx * rDist * 1.15, sp.pos.y + ny * rDist * 0.85, sp.pos.z + nz * rDist * 1.15),
        quat: makeLeafQuat(outDir, (rand() - 0.5) * 1.8, 0.18 + rand() * 0.42),
        scaleVec: new THREE.Vector3(sc, sc, sc),
        col
      });
    }
  });

  const barkTex = makeBarkTex(20262, '#564538', ['#423328', '#665344', '#756252', '#362920'], 900, [2, 6], [22, 85], 100, '#241a13', 4, 5);
  return {
    woodGeo: mergeWood(woodGeoms),
    woodMat: new THREE.MeshLambertMaterial({ map: barkTex.map, vertexColors: true }),
    leafGeo: bakeLeavesToGeometry(createBanyanLeafGeo(), items),
    leafMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 2.4, 0.9),
    flowerGeo: null,
    flowerMat: null,
    clearRadius: 8.5
  };
}

function buildSalProto() {
  const rand = createRNG(66941);
  const woodGeoms = [];
  const sprays = [];

  const trunkPts = [
    new THREE.Vector3(0.0, -0.15, 0.0),
    new THREE.Vector3(0.05, 2.2, -0.04),
    new THREE.Vector3(-0.06, 4.6, 0.05),
    new THREE.Vector3(0.04, 7.1, -0.03),
    new THREE.Vector3(0.0, 10.2, 0.0)
  ];
  const { geom: trunkGeo, curve: trunkCurve } = buildWoodTube({
    points: trunkPts, rStart: 0.44, rEnd: 0.055, radialSegs: 10, lengthSegs: 14,
    flare: 0.25, flutes: 7, phase: 0.4, ridgeAmp: 0.018, ao0: 0.66, ao1: 0.96, uvV: 6.4
  });
  woodGeoms.push(trunkGeo);
  sprays.push({ pos: new THREE.Vector3(0, 10.35, 0), dir: new THREE.Vector3(0, 1, 0), radius: 1.35, count: 24, layer: 'outer' });

  for (let r = 0; r < 6; r++) {
    const ang = (r / 6) * Math.PI * 2;
    const dx = Math.cos(ang), dz = Math.sin(ang), len = 1.2 + rand() * 0.6;
    woodGeoms.push(buildWoodTube({
      points: [new THREE.Vector3(dx * 0.16, 0.55, dz * 0.16), new THREE.Vector3(dx * len, -0.10, dz * len)],
      rStart: 0.15, rEnd: 0.02, radialSegs: 5, lengthSegs: 4, ao0: 0.68, ao1: 0.50, uvV: 1.6
    }).geom);
  }

  const limbs = [
    { t: 0.47, az: 0.12, el: 0.52, len: 2.75, r: 0.18 },
    { t: 0.51, az: 1.72, el: 0.56, len: 2.65, r: 0.175 },
    { t: 0.54, az: 3.32, el: 0.50, len: 2.85, r: 0.185 },
    { t: 0.58, az: 4.92, el: 0.58, len: 2.60, r: 0.17 },
    { t: 0.63, az: 0.92, el: 0.62, len: 2.70, r: 0.17 },
    { t: 0.67, az: 2.52, el: 0.64, len: 2.75, r: 0.175 },
    { t: 0.72, az: 4.12, el: 0.62, len: 2.55, r: 0.165 },
    { t: 0.77, az: 5.72, el: 0.70, len: 2.35, r: 0.155 },
    { t: 0.83, az: 1.20, el: 0.80, len: 2.05, r: 0.14 },
    { t: 0.88, az: 3.60, el: 0.86, len: 1.80, r: 0.125 }
  ];

  limbs.forEach((P, pIdx) => {
    const org = trunkCurve.getPointAt(P.t);
    const dir = new THREE.Vector3(Math.cos(P.az), 0, Math.sin(P.az));
    const p0 = org.clone();
    const p1 = p0.clone().addScaledVector(dir, P.len * 0.5).add(new THREE.Vector3(0, P.len * Math.sin(P.el) * 0.48, 0));
    const p2 = p0.clone().addScaledVector(dir, P.len).add(new THREE.Vector3(0, P.len * Math.sin(P.el) * 1.10, 0));
    const { geom: pGeo, curve: pCurve } = buildWoodTube({
      points: [p0, p1, p2], rStart: P.r, rEnd: 0.028, radialSegs: 6, lengthSegs: 6, ao0: 0.76, ao1: 0.98, uvV: 2.2
    });
    woodGeoms.push(pGeo);
    sprays.push({ pos: pCurve.getPointAt(0.48), dir: dir.clone(), radius: 1.25, count: 18, layer: 'inner' });
    sprays.push({ pos: p2.clone(), dir: dir.clone(), radius: 1.35, count: 24, layer: 'outer' });

    [0.52, 0.80].forEach((sf, sIdx) => {
      const sOrg = pCurve.getPointAt(sf);
      const sAz = P.az + ((sIdx + pIdx) % 2 === 0 ? 1 : -1) * 0.52;
      const sLen = P.len * 0.46;
      const sDir = new THREE.Vector3(Math.cos(sAz), 0, Math.sin(sAz));
      const sp2 = sOrg.clone().addScaledVector(sDir, sLen).add(new THREE.Vector3(0, sLen * Math.sin(P.el + 0.16), 0));
      woodGeoms.push(buildWoodTube({
        points: [sOrg, sp2], rStart: P.r * 0.48, rEnd: 0.016, radialSegs: 5, lengthSegs: 4, ao0: 0.82, ao1: 1.0, uvV: 1.2
      }).geom);
      sprays.push({ pos: sp2, dir: sDir, radius: 1.28, count: 22, layer: 'outer' });
    });
  });

  const innerS = [0x265f21, 0x2f6f29, 0x387e31];
  const midS   = [0x428c37, 0x4e9b40, 0x5aa849];
  const outerS = [0x69b84e, 0x78c65a, 0x88d466];
  const items = [];
  sprays.forEach((sp) => {
    const crownNormY = THREE.MathUtils.clamp((sp.pos.y - 5.0) / 5.7, 0, 1);
    for (let i = 0; i < sp.count; i++) {
      const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), rDist = Math.cbrt(rand()) * sp.radius;
      const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
      const exp = THREE.MathUtils.clamp(crownNormY * 0.52 + (sp.layer === 'outer' ? 0.28 : 0.10) + (ny + 1) * 0.14, 0, 1);
      const pal = exp > 0.65 ? outerS : exp > 0.30 ? midS : innerS;
      const col = new THREE.Color(pal[(rand() * pal.length) | 0]);
      col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      const outDir = new THREE.Vector3(nx * 0.85 + sp.dir.x * 0.28, ny * 0.70 + 0.15, nz * 0.85 + sp.dir.z * 0.28).normalize();
      const sc = 0.65 + rand() * 0.32;
      items.push({
        pos: new THREE.Vector3(sp.pos.x + nx * rDist, sp.pos.y + ny * rDist * 1.05, sp.pos.z + nz * rDist),
        quat: makeLeafQuat(outDir, (rand() - 0.5) * 1.7, 0.20 + rand() * 0.42),
        scaleVec: new THREE.Vector3(sc, sc, sc),
        col
      });
    }
  });

  const barkTex = makeBarkTex(30903, '#3b2517', ['#29190f', '#493020', '#563927', '#21130b'], 1000, [1.5, 4.5], [26, 95], 120, '#140b06', 3, 6);
  return {
    woodGeo: mergeWood(woodGeoms),
    woodMat: new THREE.MeshLambertMaterial({ map: barkTex.map, vertexColors: true }),
    leafGeo: bakeLeavesToGeometry(createSalBroadleafGeo(), items),
    leafMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 3.8, 0.95),
    flowerGeo: null,
    flowerMat: null,
    clearRadius: 5.5
  };
}

function buildTeakProto() {
  const rand = createRNG(77819);
  const woodGeoms = [];
  const sprays = [];

  const trunkPts = [
    new THREE.Vector3(0.0, -0.15, 0.0),
    new THREE.Vector3(-0.04, 2.0, 0.03),
    new THREE.Vector3(0.05, 4.4, -0.03),
    new THREE.Vector3(-0.03, 6.8, 0.02),
    new THREE.Vector3(0.0, 9.5, 0.0)
  ];
  const { geom: trunkGeo, curve: trunkCurve } = buildWoodTube({
    points: trunkPts, rStart: 0.42, rEnd: 0.055, radialSegs: 10, lengthSegs: 14,
    flare: 0.24, flutes: 6, phase: 0.2, ridgeAmp: 0.015, ao0: 0.68, ao1: 0.96, uvV: 6.0
  });
  woodGeoms.push(trunkGeo);
  sprays.push({ pos: new THREE.Vector3(0, 9.65, 0), dir: new THREE.Vector3(0, 1, 0), radius: 1.35, count: 20, layer: 'outer' });

  for (let r = 0; r < 6; r++) {
    const ang = (r / 6) * Math.PI * 2;
    const dx = Math.cos(ang), dz = Math.sin(ang), len = 1.2 + rand() * 0.6;
    woodGeoms.push(buildWoodTube({
      points: [new THREE.Vector3(dx * 0.16, 0.52, dz * 0.16), new THREE.Vector3(dx * len, -0.10, dz * len)],
      rStart: 0.15, rEnd: 0.02, radialSegs: 5, lengthSegs: 4, ao0: 0.70, ao1: 0.52, uvV: 1.6
    }).geom);
  }

  const limbs = [
    { t: 0.47, az: 0.10, el: 0.42, len: 3.15, r: 0.19 },
    { t: 0.51, az: 1.68, el: 0.46, len: 3.00, r: 0.185 },
    { t: 0.55, az: 3.25, el: 0.42, len: 3.25, r: 0.195 },
    { t: 0.59, az: 4.85, el: 0.48, len: 2.95, r: 0.18 },
    { t: 0.64, az: 0.90, el: 0.54, len: 2.90, r: 0.175 },
    { t: 0.69, az: 2.55, el: 0.54, len: 2.95, r: 0.175 },
    { t: 0.74, az: 4.25, el: 0.58, len: 2.75, r: 0.165 },
    { t: 0.80, az: 0.55, el: 0.68, len: 2.35, r: 0.145 },
    { t: 0.86, az: 3.15, el: 0.74, len: 2.15, r: 0.135 }
  ];

  limbs.forEach((L, idx) => {
    const org = trunkCurve.getPointAt(L.t);
    const dir = new THREE.Vector3(Math.cos(L.az), 0, Math.sin(L.az));
    const p0 = org.clone();
    const p1 = p0.clone().addScaledVector(dir, L.len * 0.5).add(new THREE.Vector3(0, L.len * Math.sin(L.el) * 0.45, 0));
    const p2 = p0.clone().addScaledVector(dir, L.len).add(new THREE.Vector3(0, L.len * Math.sin(L.el) * 1.0, 0));
    const { geom: lGeo, curve: lCurve } = buildWoodTube({
      points: [p0, p1, p2], rStart: L.r, rEnd: 0.032, radialSegs: 6, lengthSegs: 6, ao0: 0.78, ao1: 0.98, uvV: 2.4
    });
    woodGeoms.push(lGeo);
    sprays.push({ pos: lCurve.getPointAt(0.48), dir: dir.clone(), radius: 1.3, count: 16, layer: 'inner' });
    sprays.push({ pos: p2.clone(), dir: dir.clone(), radius: 1.4, count: 22, layer: 'outer' });

    [0.50, 0.80].forEach((f, sIdx) => {
      const sOrg = lCurve.getPointAt(f);
      const sAz = L.az + ((sIdx + idx) % 2 === 0 ? 1 : -1) * 0.54;
      const sLen = L.len * 0.46;
      const sDir = new THREE.Vector3(Math.cos(sAz), 0, Math.sin(sAz));
      const sp2 = sOrg.clone().addScaledVector(sDir, sLen).add(new THREE.Vector3(0, sLen * Math.sin(L.el + 0.14), 0));
      woodGeoms.push(buildWoodTube({
        points: [sOrg, sp2], rStart: L.r * 0.48, rEnd: 0.018, radialSegs: 5, lengthSegs: 4, ao0: 0.84, ao1: 1.0, uvV: 1.3
      }).geom);
      sprays.push({ pos: sp2, dir: sDir, radius: 1.32, count: 18, layer: 'outer' });
    });
  });

  const innerT = [0x385e27, 0x446f30, 0x4f7f38];
  const midT   = [0x5d8f40, 0x699d48, 0x76ab51];
  const outerT = [0x84b657, 0x92c461, 0xa0cf6b];
  const items = [];
  sprays.forEach((sp) => {
    const crownNormY = THREE.MathUtils.clamp((sp.pos.y - 4.8) / 5.2, 0, 1);
    for (let i = 0; i < sp.count; i++) {
      const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), rDist = Math.cbrt(rand()) * sp.radius;
      const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
      const exp = THREE.MathUtils.clamp(crownNormY * 0.52 + (sp.layer === 'outer' ? 0.28 : 0.10) + (ny + 1) * 0.14, 0, 1);
      const pal = exp > 0.65 ? outerT : exp > 0.30 ? midT : innerT;
      const col = new THREE.Color(pal[(rand() * pal.length) | 0]);
      col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      const outDir = new THREE.Vector3(nx * 0.84 + sp.dir.x * 0.30, ny * 0.68 + 0.14, nz * 0.84 + sp.dir.z * 0.30).normalize();
      const sc = 0.72 + rand() * 0.32;
      items.push({
        pos: new THREE.Vector3(sp.pos.x + nx * rDist, sp.pos.y + ny * rDist * 0.92, sp.pos.z + nz * rDist),
        quat: makeLeafQuat(outDir, (rand() - 0.5) * 1.5, 0.28 + rand() * 0.42),
        scaleVec: new THREE.Vector3(sc, sc, sc),
        col
      });
    }
  });

  const barkTex = makeBarkTex(40404, '#634f3d', ['#513f30', '#735e4a', '#826c56', '#463628'], 900, [1.5, 4.0], [28, 95], 110, '#33261b', 3, 6);
  return {
    woodGeo: mergeWood(woodGeoms),
    woodMat: new THREE.MeshLambertMaterial({ map: barkTex.map, vertexColors: true }),
    leafGeo: bakeLeavesToGeometry(createLargeTeakLeafGeo(), items),
    leafMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 3.6, 0.85),
    flowerGeo: null,
    flowerMat: null,
    clearRadius: 5.8
  };
}

function buildGulmoharProto() {
  const rand = createRNG(88995);
  const woodGeoms = [];
  const nodes = [];

  const trunkPts = [
    new THREE.Vector3(0.0, -0.15, 0.0),
    new THREE.Vector3(-0.18, 1.05, 0.12),
    new THREE.Vector3(0.16, 2.25, -0.10),
    new THREE.Vector3(0.02, 3.40, 0.04)
  ];
  const { geom: trunkGeo, curve: trunkCurve } = buildWoodTube({
    points: trunkPts, rStart: 0.43, rEnd: 0.20, radialSegs: 10, lengthSegs: 12,
    flare: 0.26, flutes: 6, phase: 0.4, ridgeAmp: 0.012, ao0: 0.68, ao1: 0.94, uvV: 3.0
  });
  woodGeoms.push(trunkGeo);

  for (let r = 0; r < 6; r++) {
    const ang = (r / 6) * Math.PI * 2;
    const dx = Math.cos(ang), dz = Math.sin(ang), len = 1.35 + rand() * 0.65;
    woodGeoms.push(buildWoodTube({
      points: [new THREE.Vector3(dx * 0.18, 0.56, dz * 0.18), new THREE.Vector3(dx * len, -0.10, dz * len)],
      rStart: 0.16, rEnd: 0.02, radialSegs: 5, lengthSegs: 4, ao0: 0.70, ao1: 0.50, uvV: 1.8
    }).geom);
  }

  const primarySpecs = [
    { t: 0.64, az: 0.05, len: 4.45, lift: 1.80, r: 0.185 },
    { t: 0.68, az: 1.10, len: 4.30, lift: 2.05, r: 0.18 },
    { t: 0.66, az: 2.15, len: 4.55, lift: 1.75, r: 0.19 },
    { t: 0.71, az: 3.20, len: 4.35, lift: 2.00, r: 0.18 },
    { t: 0.69, az: 4.25, len: 4.45, lift: 1.85, r: 0.185 },
    { t: 0.73, az: 5.30, len: 4.25, lift: 2.05, r: 0.175 },
    { t: 0.84, az: 0.58, len: 3.65, lift: 2.65, r: 0.16 },
    { t: 0.87, az: 2.18, len: 3.55, lift: 2.75, r: 0.16 },
    { t: 0.86, az: 3.78, len: 3.65, lift: 2.65, r: 0.16 },
    { t: 0.89, az: 5.38, len: 3.55, lift: 2.75, r: 0.16 }
  ];

  primarySpecs.forEach((P, pIdx) => {
    const org = trunkCurve.getPointAt(P.t);
    const dir = new THREE.Vector3(Math.cos(P.az), 0, Math.sin(P.az));
    const p0 = org.clone();
    const p1 = p0.clone().addScaledVector(dir, P.len * 0.48).add(new THREE.Vector3(0, P.lift * 0.64, 0));
    const p2 = p0.clone().addScaledVector(dir, P.len).add(new THREE.Vector3(0, P.lift, 0));
    const { geom: pGeo, curve: pCurve } = buildWoodTube({
      points: [p0, p1, p2], rStart: P.r, rEnd: 0.028, radialSegs: 6, lengthSegs: 7, ao0: 0.76, ao1: 0.98, uvV: 2.5
    });
    woodGeoms.push(pGeo);

    nodes.push({ pos: pCurve.getPointAt(0.48), dir: dir.clone(), radius: 1.25, fCount: 14, bCount: 0, layer: 'inner' });
    nodes.push({ pos: p2.clone(), dir: dir.clone(), radius: 1.35, fCount: 18, bCount: 14, layer: 'outer' });

    [0.50, 0.80].forEach((sf, sIdx) => {
      const sOrg = pCurve.getPointAt(sf);
      const sAz = P.az + ((sIdx + pIdx) % 2 === 0 ? 1 : -1) * 0.54;
      const sLen = P.len * 0.44;
      const sDir = new THREE.Vector3(Math.cos(sAz), 0, Math.sin(sAz));
      const sp2 = sOrg.clone().addScaledVector(sDir, sLen).add(new THREE.Vector3(0, 0.38, 0));
      woodGeoms.push(buildWoodTube({
        points: [sOrg, sp2], rStart: P.r * 0.5, rEnd: 0.015, radialSegs: 5, lengthSegs: 4, ao0: 0.82, ao1: 1.0, uvV: 1.2
      }).geom);
      nodes.push({ pos: sp2, dir: sDir, radius: 1.25, fCount: 16, bCount: 12, layer: 'outer' });
    });
  });

  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    nodes.push({ pos: new THREE.Vector3(Math.cos(a) * 1.8, 5.4, Math.sin(a) * 1.8), dir: new THREE.Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize(), radius: 1.45, fCount: 18, bCount: 14, layer: 'middle' });
  }

  const innerG = [0x2a6623, 0x33762b, 0x3d8633];
  const midG   = [0x49963b, 0x56a645, 0x64b54f];
  const outerG = [0x72c256, 0x82d063, 0x92db70];
  const frondItems = [];
  const flowerItems = [];

  nodes.forEach((node) => {
    const crownNormY = THREE.MathUtils.clamp((node.pos.y - 4.2) / 2.8, 0, 1);
    for (let f = 0; f < node.fCount; f++) {
      const az = (f / node.fCount) * Math.PI * 2 + (rand() - 0.5) * 0.55;
      const elev = -0.22 + rand() * 0.66;
      const offR = Math.cbrt(rand()) * node.radius * 0.92;
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).normalize();
      const exp = THREE.MathUtils.clamp(crownNormY * 0.55 + (node.layer === 'outer' ? 0.24 : 0.10) + (elev + 0.22) * 0.28, 0, 1);
      const pal = exp > 0.64 ? outerG : exp > 0.30 ? midG : innerG;
      const col = new THREE.Color(pal[(rand() * pal.length) | 0]);
      col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
      const sc = 0.88 + rand() * 0.36;
      frondItems.push({
        pos: node.pos.clone().addScaledVector(dir, offR),
        quat: makeLeafQuat(dir, (rand() - 0.5) * 0.9, 0.05),
        scaleVec: new THREE.Vector3(sc, sc, sc),
        col
      });
    }

    if (node.bCount > 0 && node.pos.y > 4.5) {
      for (let b = 0; b < node.bCount; b++) {
        const th = rand() * Math.PI * 2, ph = Math.acos(1 - rand() * 1.15), r = Math.cbrt(rand()) * 0.75;
        const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
        const norm = new THREE.Vector3(nx * 0.65, Math.max(0.25, ny), nz * 0.65).normalize();
        const qA = new THREE.Quaternion().setFromUnitVectors(_up, norm);
        const qR = new THREE.Quaternion().setFromAxisAngle(_up, rand() * Math.PI * 2);
        const fTint = new THREE.Color(0xffffff);
        fTint.offsetHSL((rand() - 0.38) * 0.03, 0, (rand() - 0.5) * 0.08);
        const sc = 0.44 + rand() * 0.24;
        flowerItems.push({
          pos: new THREE.Vector3(node.pos.x + nx * r * 1.35, node.pos.y + 0.22 + ny * r * 0.8, node.pos.z + nz * r * 1.35),
          quat: qA.multiply(qR),
          scaleVec: new THREE.Vector3(sc, sc, sc),
          col: fTint
        });
      }
    }
  });

  const barkTex = makeBarkTex(50905, '#4e3c2f', ['#3d2e23', '#5c4839', '#6b5645', '#33261d'], 900, [3, 10], [5, 16], 110, '#291e16', 3, 5);
  return {
    woodGeo: mergeWood(woodGeoms),
    woodMat: new THREE.MeshLambertMaterial({ map: barkTex.map, vertexColors: true }),
    leafGeo: bakeLeavesToGeometry(createGulmoharCompoundLeafGeo(), frondItems),
    leafMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 3.4, 1.05),
    flowerGeo: bakeLeavesToGeometry(createGulmoharFlowerGeo(), flowerItems, true),
    flowerMat: applyTreeWindMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 3.4, 1.15),
    clearRadius: 7.2
  };
}

export class HighQualityTreeLibrary {
  constructor() {
    this.species = {
      neem: buildNeemProto(),
      banyan: buildBanyanProto(),
      sal: buildSalProto(),
      teak: buildTeakProto(),
      gulmohar: buildGulmoharProto()
    };
    this.names = Object.keys(this.species);
  }

  getClearRadius(name) {
    const sp = this.species[name];
    return sp ? sp.clearRadius : 6.0;
  }

  buildChunkTrees(placements, castShadows = false) {
    const grp = new THREE.Group();
    const dummy = new THREE.Object3D();

    for (const name of this.names) {
      const list = placements[name];
      if (!list || list.length === 0) continue;
      const proto = this.species[name];

      const makeInst = (geo, mat, isWood = false, isLeaf = false) => {
        const inst = new THREE.InstancedMesh(geo, mat, list.length);
        inst.castShadow = castShadows && (isWood || isLeaf);
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        inst.userData.sharedProto = true;
        inst.userData.isTreeLayer = true;
        inst.userData.isWood = isWood;
        inst.userData.isLeaf = isLeaf;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, p.ry, 0);
          dummy.scale.setScalar(p.s);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.matrixAutoUpdate = false;
        grp.add(inst);
      };

      makeInst(proto.woodGeo, proto.woodMat, true);
      makeInst(proto.leafGeo, proto.leafMat, false, true);
      if (proto.flowerGeo && proto.flowerMat) {
        makeInst(proto.flowerGeo, proto.flowerMat);
      }
    }

    grp.matrixAutoUpdate = false;
    return grp;
  }
}
