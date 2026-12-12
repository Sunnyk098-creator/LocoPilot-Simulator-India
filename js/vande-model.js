// Vande Bharat Express — Model 02 (Royal Blue, White & Saffron-Orange)
// Directly ported from user's high-detail parametric model and adapted for curved track articulation
// in Bharat Express (front driving nose leads along -Z, broad gauge 1676 mm, shared mobile-friendly materials).
import * as THREE from 'three';
import { glowSprite } from './trains.js';
import { attachVandeBharatGLB } from './glb-models.js';

const GAUGE = 1.676;
const HALF_GAUGE = GAUGE * 0.5;
const WHEEL_RADIUS = 0.455;
const NOSE_LEN = 3.95;
const CAB_BODY_LEN = 16.0;
const MID_BODY_LEN = 19.4;
const GANGWAY_GAP = 0.56;

let SHARED = null;

function drawIndianRailwaysEmblem(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#e85d04';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
  ctx.strokeStyle = '#0e3c91';
  ctx.lineWidth = r * 0.12;
  ctx.stroke();

  ctx.fillStyle = '#d9480f';
  ctx.fillRect(cx - r * 0.26, cy - r * 0.12, r * 0.52, r * 0.24);

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = r * 0.06;
  ctx.stroke();
  ctx.restore();
}

function createNoseLiveryTexture() {
  const W = 1024, H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const toX = (s) => s * W;
  const toY = (t) => (1.0 - t) * H;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0.0, '#eef2f7');
  baseGrad.addColorStop(0.4, '#f8faff');
  baseGrad.addColorStop(1.0, '#f2f5fa');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  function drawBlueOrangeSweep(side) {
    const mapS = (sL) => (side === -1 ? sL : 1.0 - sL);
    ctx.save();

    ctx.beginPath();
    ctx.moveTo(toX(mapS(0.285)), toY(0.00));
    ctx.bezierCurveTo(toX(mapS(0.27)), toY(0.18), toX(mapS(0.21)), toY(0.45), toX(mapS(0.11)), toY(0.68));
    ctx.bezierCurveTo(toX(mapS(0.04)), toY(0.80), toX(mapS(0.02)), toY(0.92), toX(mapS(0.08)), toY(1.00));
    ctx.lineTo(toX(mapS(0.32)), toY(1.00));
    ctx.bezierCurveTo(toX(mapS(0.31)), toY(0.86), toX(mapS(0.295)), toY(0.66), toX(mapS(0.32)), toY(0.44));
    ctx.bezierCurveTo(toX(mapS(0.335)), toY(0.26), toX(mapS(0.355)), toY(0.14), toX(mapS(0.345)), toY(0.00));
    ctx.closePath();

    const blueGrad = ctx.createLinearGradient(0, toY(1.0), 0, toY(0.0));
    blueGrad.addColorStop(0.0, '#082366');
    blueGrad.addColorStop(0.5, '#0f3d99');
    blueGrad.addColorStop(1.0, '#164ec0');
    ctx.fillStyle = blueGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(toX(mapS(0.285)), toY(0.00));
    ctx.bezierCurveTo(toX(mapS(0.27)), toY(0.18), toX(mapS(0.21)), toY(0.45), toX(mapS(0.11)), toY(0.68));
    ctx.bezierCurveTo(toX(mapS(0.06)), toY(0.78), toX(mapS(0.035)), toY(0.88), toX(mapS(0.06)), toY(0.96));
    ctx.strokeStyle = '#f26a1b';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.fillStyle = '#0f3d99';
    const sLow1 = mapS(0.095), sLow2 = mapS(0.128);
    ctx.fillRect(Math.min(toX(sLow1), toX(sLow2)), toY(0.42), Math.abs(toX(sLow2) - toX(sLow1)), toY(0.0) - toY(0.42));

    ctx.fillStyle = '#f26a1b';
    const sOr1 = mapS(0.084), sOr2 = mapS(0.095);
    ctx.fillRect(Math.min(toX(sOr1), toX(sOr2)), toY(0.42), Math.abs(toX(sOr2) - toX(sOr1)), toY(0.0) - toY(0.42));

    ctx.beginPath();
    ctx.ellipse(toX(mapS(0.275)), toY(0.655), 34, 62, side * -0.26, 0, Math.PI * 2);
    ctx.fillStyle = '#0c111a';
    ctx.fill();
    ctx.restore();
  }

  drawBlueOrangeSweep(-1);
  drawBlueOrangeSweep(1);

  ctx.beginPath();
  ctx.moveTo(toX(0.365), toY(0.135));
  ctx.quadraticCurveTo(toX(0.50), toY(0.11), toX(0.635), toY(0.135));
  ctx.quadraticCurveTo(toX(0.665), toY(0.28), toX(0.642), toY(0.565));
  ctx.quadraticCurveTo(toX(0.50), toY(0.585), toX(0.358), toY(0.565));
  ctx.quadraticCurveTo(toX(0.335), toY(0.28), toX(0.365), toY(0.135));
  ctx.closePath();
  ctx.fillStyle = '#0d131d';
  ctx.fill();

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toX(0.34), toY(0.84));
  ctx.quadraticCurveTo(toX(0.50), toY(0.865), toX(0.66), toY(0.84));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(toX(0.50), toY(0.865));
  ctx.lineTo(toX(0.50), toY(0.99));
  ctx.stroke();

  drawIndianRailwaysEmblem(ctx, toX(0.50), toY(0.645), 28);

  [-1, 1].forEach((side) => {
    ctx.save();
    ctx.translate(side === -1 ? toX(0.155) : toX(0.845), toY(0.18));
    ctx.rotate(side === -1 ? -Math.PI * 0.5 : Math.PI * 0.5);
    ctx.fillStyle = '#0f3d99';
    ctx.font = 'italic 700 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VANDE BHARAT', 0, 6);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCoachSideTexture(coachLabel, isDrivingCoach) {
  const W = 1024, H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.scale(0.5, 0.5);

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#e8edf5');
  g.addColorStop(0.14, '#f8faff');
  g.addColorStop(0.84, '#f1f5fa');
  g.addColorStop(1.0, '#d8e0ec');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2048, 512);

  ctx.fillStyle = '#0f3d99';
  ctx.fillRect(0, 12, 2048, 38);
  ctx.fillStyle = '#f26a1b';
  ctx.fillRect(0, 50, 2048, 8);

  const winStart = isDrivingCoach ? 420 : 210;
  const winEnd = 2048 - 210;
  ctx.fillStyle = '#111824';
  ctx.fillRect(winStart, 118, winEnd - winStart, 152);

  ctx.fillStyle = '#0f3d99';
  ctx.fillRect(0, 340, 2048, 28);
  ctx.fillStyle = '#f26a1b';
  ctx.fillRect(0, 370, 2048, 10);

  ctx.fillStyle = '#cbd4e1';
  ctx.fillRect(0, 468, 2048, 44);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 160; x < 2048; x += 220) {
    ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, 468); ctx.stroke();
  }

  function drawDoorBay(cx) {
    const dw = 112, x0 = cx - dw * 0.5;
    ctx.fillStyle = '#0f3d99';
    ctx.fillRect(x0 - 15, 62, 15, 404);
    ctx.fillRect(x0 + dw, 62, 15, 404);
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(x0, 68, dw, 396);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, 68, dw, 396);
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(x0 + 28, 118, dw - 56, 152);
    ctx.fillStyle = '#0f3d99';
    ctx.fillRect(x0, 340, dw, 28);
    ctx.fillStyle = '#f26a1b';
    ctx.fillRect(x0, 370, dw, 10);
  }

  if (isDrivingCoach) {
    ctx.fillStyle = '#e5ebf4';
    ctx.fillRect(92, 92, 68, 368);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.strokeRect(92, 92, 68, 368);
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(108, 126, 36, 118);

    drawIndianRailwaysEmblem(ctx, 224, 200, 42);
    ctx.fillStyle = '#0f3d99';
    ctx.font = '800 24px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VANDE BHARAT', 224, 276);
    ctx.fillStyle = '#f26a1b';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText(coachLabel, 224, 308);

    drawDoorBay(345);
    drawDoorBay(2048 - 110);
  } else {
    drawDoorBay(110);
    drawDoorBay(2048 - 110);
    ctx.fillStyle = '#0f3d99';
    ctx.font = '800 30px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(coachLabel, 1024, 326);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VANDE BHARAT EXPRESS  •  INDIAN RAILWAYS', 2048 * 0.54, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function evalCoachSection(s) {
  const mirrored = s > 0.5;
  const u = mirrored ? 1.0 - s : s;
  let x, y;
  if (u < 0.06) {
    const k = u / 0.06;
    x = -(1.49 + 0.13 * k);
    y = 0.88 + 0.36 * k;
  } else if (u < 0.28) {
    const k = (u - 0.06) / 0.22;
    x = -(1.62 - 0.045 * k * k);
    y = 1.24 + 2.16 * k;
  } else if (u < 0.37) {
    const k = (u - 0.28) / 0.09;
    const ang = k * (Math.PI * 0.42);
    x = -(1.575 - 0.455 * (1.0 - Math.cos(ang)));
    y = 3.40 + 0.46 * Math.sin(ang);
  } else {
    const k = (u - 0.37) / 0.13;
    x = -1.12 * (1.0 - k);
    y = 3.84 + 0.18 * Math.sin(k * Math.PI * 0.5);
  }
  return { x: mirrored ? -x : x, y };
}

function evalNosePoint(s, t) {
  const sec = evalCoachSection(s);
  const hNorm = THREE.MathUtils.clamp((sec.y - 0.88) / (4.02 - 0.88), 0, 1);

  let yTop;
  if (t < 0.16) {
    const k = t / 0.16;
    yTop = 4.02 - 0.14 * (k * k);
  } else if (t < 0.60) {
    const k = (t - 0.16) / 0.44;
    yTop = 3.88 - 1.54 * Math.pow(k, 1.06);
  } else if (t < 0.92) {
    const k = (t - 0.60) / 0.32;
    yTop = 2.34 - 0.82 * Math.pow(k, 1.38);
  } else {
    const k = (t - 0.92) / 0.08;
    yTop = 1.52 - 0.52 * (k * k);
  }

  const yBot = 0.88 + 0.10 * Math.pow(t, 2.2);
  const y = yBot + (yTop - yBot) * Math.pow(hNorm, 0.96);

  let widthScale;
  if (t < 0.60) widthScale = 1.0 - 0.14 * Math.pow(t / 0.60, 1.5);
  else {
    const k = (t - 0.60) / 0.40;
    widthScale = 0.86 * Math.sqrt(Math.max(0.0, 1.0 - Math.pow(k, 2.15)));
  }

  const upperTaper = 1.0 - 0.14 * hNorm * Math.sin(t * Math.PI * 0.85);
  const x = sec.x * widthScale * upperTaper;
  const centerFactor = Math.cos((s - 0.5) * Math.PI);
  const zCurve = 0.22 * centerFactor * Math.sin(t * Math.PI);
  const z = t * NOSE_LEN + zCurve * (1.0 - 0.45 * hNorm);
  return new THREE.Vector3(x, y, z);
}

function createLoftedNoseGeometry(segS = 36, segT = 26) {
  const positions = [], uvs = [], indices = [];
  for (let it = 0; it <= segT; it++) {
    const t = it / segT;
    for (let is = 0; is <= segS; is++) {
      const s = is / segS;
      const p = evalNosePoint(s, t);
      positions.push(p.x, p.y, p.z);
      uvs.push(s, t);
    }
  }
  const stride = segS + 1;
  for (let it = 0; it < segT; it++) {
    for (let is = 0; is < segS; is++) {
      const a = it * stride + is, b = (it + 1) * stride + is;
      const c = (it + 1) * stride + (is + 1), d = it * stride + (is + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createNoseSurfacePatch(sMin, sMax, tMin, tMax, segS, segT, normalOffset = 0.014) {
  const positions = [], uvs = [], indices = [];
  const eps = 0.002;
  for (let it = 0; it <= segT; it++) {
    const v = it / segT, t = THREE.MathUtils.lerp(tMin, tMax, v);
    for (let is = 0; is <= segS; is++) {
      const u = is / segS, s = THREE.MathUtils.lerp(sMin, sMax, u);
      const p = evalNosePoint(s, t);
      const pT = evalNosePoint(s, Math.min(0.999, t + eps));
      const pS = evalNosePoint(Math.min(0.999, s + eps), t);
      const n = new THREE.Vector3().crossVectors(pT.sub(p), pS.sub(p)).normalize();
      p.addScaledVector(n, normalOffset);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, 1.0 - v);
    }
  }
  const stride = segS + 1;
  for (let it = 0; it < segT; it++) {
    for (let is = 0; is < segS; is++) {
      const a = it * stride + is, b = (it + 1) * stride + is;
      const c = (it + 1) * stride + (is + 1), d = it * stride + (is + 1);
      indices.push(a, b, c, a, c, d);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function getSharedResources() {
  if (SHARED) return SHARED;

  const matNose = new THREE.MeshStandardMaterial({ map: createNoseLiveryTexture(), roughness: 0.22, metalness: 0.10 });
  const matRoof = new THREE.MeshStandardMaterial({ color: 0xe3e8f0, roughness: 0.40, metalness: 0.18 });
  const matBluePaint = new THREE.MeshStandardMaterial({ color: 0x0f3d99, roughness: 0.24, metalness: 0.16 });
  const matWhitePaint = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.22, metalness: 0.08 });
  const matOrangeAccent = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.30, metalness: 0.12 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.88 });
  const matWindshield = new THREE.MeshStandardMaterial({ color: 0x0d1928, roughness: 0.06, metalness: 0.42, transparent: true, opacity: 0.82 });
  const matHeadLampLens = new THREE.MeshStandardMaterial({ color: 0xfff4d4, emissive: 0xffe8a6, emissiveIntensity: 0.65, roughness: 0.15 });
  const matRubberDark = new THREE.MeshStandardMaterial({ color: 0x181d25, roughness: 0.84, metalness: 0.08 });
  const matBogieSteel = new THREE.MeshStandardMaterial({ color: 0x262d37, roughness: 0.46, metalness: 0.78 });
  const matWheelSteel = new THREE.MeshStandardMaterial({ color: 0x7e8896, roughness: 0.26, metalness: 0.92 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xdbe2eb, roughness: 0.18, metalness: 0.92 });
  const matUnderframe = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.62, metalness: 0.45 });
  const matInsulator = new THREE.MeshStandardMaterial({ color: 0x7c341d, roughness: 0.30, metalness: 0.15 });
  const matPantoRed = new THREE.MeshStandardMaterial({ color: 0xc2271d, roughness: 0.35, metalness: 0.55 });

  const sideMatDriving = new THREE.MeshStandardMaterial({ map: createCoachSideTexture('C1 • DTC', true), roughness: 0.22, metalness: 0.10 });
  const sideMatMid = new THREE.MeshStandardMaterial({ map: createCoachSideTexture('VANDE BHARAT • CC', false), roughness: 0.22, metalness: 0.10 });
  const sideMatExec = new THREE.MeshStandardMaterial({ map: createCoachSideTexture('E1 • EXEC', false), roughness: 0.22, metalness: 0.10 });

  const wheelMainGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.135, 16); wheelMainGeo.rotateZ(Math.PI * 0.5);
  const wheelFlangeGeo = new THREE.CylinderGeometry(WHEEL_RADIUS + 0.032, WHEEL_RADIUS + 0.032, 0.028, 16); wheelFlangeGeo.rotateZ(Math.PI * 0.5);
  const wheelHubGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.17, 12); wheelHubGeo.rotateZ(Math.PI * 0.5);
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, GAUGE + 0.44, 10); axleGeo.rotateZ(Math.PI * 0.5);
  const brakeDiscGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.04, 14); brakeDiscGeo.rotateZ(Math.PI * 0.5);
  const coilRingGeo = new THREE.TorusGeometry(0.062, 0.014, 5, 10); coilRingGeo.rotateX(Math.PI * 0.5);

  const noseShellGeo = createLoftedNoseGeometry(36, 26);
  const windshieldBorderGeo = createNoseSurfacePatch(0.362, 0.638, 0.215, 0.548, 14, 10, 0.010);
  const windshieldGlassGeo = createNoseSurfacePatch(0.372, 0.628, 0.228, 0.535, 14, 10, 0.017);
  const destHousingGeo = createNoseSurfacePatch(0.415, 0.585, 0.148, 0.198, 10, 4, 0.015);
  const cabWinLeftGeo = createNoseSurfacePatch(0.165, 0.265, 0.08, 0.34, 6, 8, 0.015);
  const cabWinRightGeo = createNoseSurfacePatch(0.735, 0.835, 0.08, 0.34, 6, 8, 0.015);

  SHARED = {
    matNose, matRoof, matBluePaint, matWhitePaint, matOrangeAccent, matGlass, matWindshield,
    matHeadLampLens, matRubberDark, matBogieSteel, matWheelSteel, matChrome, matUnderframe,
    matInsulator, matPantoRed, sideMatDriving, sideMatMid, sideMatExec,
    wheelMainGeo, wheelFlangeGeo, wheelHubGeo, axleGeo, brakeDiscGeo, coilRingGeo,
    noseShellGeo, windshieldBorderGeo, windshieldGlassGeo, destHousingGeo, cabWinLeftGeo, cabWinRightGeo
  };
  return SHARED;
}

function createCoachShellGroup(length, sideMat, S) {
  const group = new THREE.Group();
  const halfL = length * 0.5;

  function buildStrip(s0, s1, segS, flipU) {
    const positions = [], uvs = [], indices = [];
    const zVals = [-halfL, halfL];
    for (let iz = 0; iz < 2; iz++) {
      const z = zVals[iz], u = flipU ? (1 - iz) : iz;
      for (let is = 0; is <= segS; is++) {
        const s = THREE.MathUtils.lerp(s0, s1, is / segS);
        const pt = evalCoachSection(s);
        positions.push(pt.x, pt.y, z);
        uvs.push(u, THREE.MathUtils.clamp((pt.y - 0.88) / (3.84 - 0.88), 0, 1));
      }
    }
    const stride = segS + 1;
    for (let is = 0; is < segS; is++) {
      indices.push(is, stride + is, stride + is + 1, is, stride + is + 1, is + 1);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  const leftMesh = new THREE.Mesh(buildStrip(0.0, 0.37, 16, true), sideMat);
  const rightMesh = new THREE.Mesh(buildStrip(0.63, 1.0, 16, true), sideMat);
  const roofMesh = new THREE.Mesh(buildStrip(0.37, 0.63, 12, false), S.matRoof);
  leftMesh.castShadow = rightMesh.castShadow = roofMesh.castShadow = true;
  leftMesh.receiveShadow = rightMesh.receiveShadow = roofMesh.receiveShadow = true;
  group.add(leftMesh, rightMesh, roofMesh);

  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, length - 0.04), S.matUnderframe);
  floorMesh.position.set(0, 0.90, 0);
  group.add(floorMesh);

  const endShape = new THREE.Shape();
  const firstPt = evalCoachSection(0);
  endShape.moveTo(firstPt.x, firstPt.y);
  for (let i = 1; i <= 24; i++) {
    const pt = evalCoachSection(i / 24);
    endShape.lineTo(pt.x, pt.y);
  }
  endShape.closePath();
  const endGeo = new THREE.ShapeGeometry(endShape);

  const frontBulk = new THREE.Mesh(endGeo, S.matUnderframe);
  frontBulk.position.z = halfL - 0.01;
  const rearBulk = new THREE.Mesh(endGeo, S.matUnderframe);
  rearBulk.rotation.y = Math.PI;
  rearBulk.position.z = -halfL + 0.01;
  group.add(frontBulk, rearBulk);

  return group;
}

function createBogie(S) {
  const bogie = new THREE.Group();
  const wbHalf = 1.28;

  [-wbHalf, wbHalf].forEach((zOff) => {
    const axle = new THREE.Mesh(S.axleGeo, S.matBogieSteel);
    axle.position.set(0, WHEEL_RADIUS, zOff);
    bogie.add(axle);

    [-1, 1].forEach((side) => {
      const wx = side * HALF_GAUGE;
      const wheel = new THREE.Mesh(S.wheelMainGeo, S.matWheelSteel);
      wheel.position.set(wx, WHEEL_RADIUS, zOff);
      const flange = new THREE.Mesh(S.wheelFlangeGeo, S.matWheelSteel);
      flange.position.set(wx - side * 0.068, WHEEL_RADIUS, zOff);
      const hub = new THREE.Mesh(S.wheelHubGeo, S.matBogieSteel);
      hub.position.set(wx + side * 0.045, WHEEL_RADIUS, zOff);
      const disc = new THREE.Mesh(S.brakeDiscGeo, S.matChrome);
      disc.position.set(side * 0.46, WHEEL_RADIUS, zOff);
      bogie.add(wheel, flange, hub, disc);
    });
  });

  [-1, 1].forEach((side) => {
    const sx = side * (HALF_GAUGE + 0.25);
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 3.16), S.matBogieSteel);
    sideBeam.position.set(sx, 0.62, 0);
    bogie.add(sideBeam);

    [-wbHalf, wbHalf].forEach((zOff) => {
      const axleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.25, 0.30), S.matBogieSteel);
      axleBox.position.set(sx, WHEEL_RADIUS, zOff);
      bogie.add(axleBox);

      [-0.18, 0.18].forEach((cz) => {
        for (let r = 0; r < 3; r++) {
          const ring = new THREE.Mesh(S.coilRingGeo, S.matOrangeAccent);
          ring.position.set(sx, 0.51 + r * 0.058, zOff + cz);
          bogie.add(ring);
        }
      });
    });

    const airSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.26, 12), S.matRubberDark);
    airSpring.position.set(sx - side * 0.04, 0.80, 0);
    const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 8), S.matBluePaint);
    damper.rotation.x = Math.PI * 0.45;
    damper.position.set(sx + side * 0.09, 0.68, 0.36);
    bogie.add(airSpring, damper);
  });

  const bolster = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 0.48), S.matBogieSteel);
  bolster.position.set(0, 0.72, 0);
  bogie.add(bolster);

  return bogie;
}

function createRoofHVAC(S) {
  const pod = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.26, 3.65), S.matRoof);
  body.position.y = 0.13;
  pod.add(body);

  [-1, 1].forEach((dir) => {
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.24, 2.16, 4), S.matRoof);
    wedge.rotation.z = Math.PI * 0.5;
    wedge.rotation.y = Math.PI * 0.25;
    wedge.scale.set(0.75, 1, 1.35);
    wedge.position.set(0, 0.10, dir * 1.92);
    pod.add(wedge);
  });

  [-1, 1].forEach((side) => {
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 2.7), S.matUnderframe);
    grille.position.set(side * 1.09, 0.14, 0);
    pod.add(grille);
  });

  [-0.85, 0.85].forEach((zOff) => {
    const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 14), S.matUnderframe);
    fanRing.position.set(0, 0.27, zOff);
    pod.add(fanRing);
  });
  return pod;
}

function createPantograph(S, raised = false) {
  const panto = new THREE.Group();
  [[-0.62, -0.65], [0.62, -0.65], [0, 0.72]].forEach(([ix, iz]) => {
    for (let r = 0; r < 4; r++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.032, 10), S.matInsulator);
      disc.position.set(ix, 0.04 + r * 0.045, iz);
      panto.add(disc);
    }
  });

  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 1.5), S.matBogieSteel);
  baseFrame.position.set(0, 0.23, 0);
  panto.add(baseFrame);

  const baseY = 0.27;
  const baseZ = 0.45;
  const headZ = 0.08;
  const L1 = 0.88;
  const L2 = 0.88;

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, baseY, baseZ);
  panto.add(lowerPivot);
  const lowerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, L1, 8), S.matPantoRed);
  lowerTube.position.y = L1 * 0.5;
  const linkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L1 * 0.94, 6), S.matChrome);
  linkTube.position.set(0.14, L1 * 0.47, 0.08);
  lowerPivot.add(lowerTube, linkTube);

  const upperPivot = new THREE.Group();
  panto.add(upperPivot);
  [-0.22, 0.22].forEach((ux) => {
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, L2, 8), S.matPantoRed);
    upperArm.position.set(ux * 0.65, L2 * 0.5, 0);
    upperArm.rotation.z = ux > 0 ? 0.22 : -0.22;
    upperPivot.add(upperArm);
  });

  const headGroup = new THREE.Group();
  panto.add(headGroup);
  [-0.14, 0.14].forEach((cz) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.032, 0.055), S.matRubberDark);
    strip.position.set(0, 0, cz);
    headGroup.add(strip);
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.34, 6), S.matChrome);
      horn.rotation.z = side * 1.15;
      horn.position.set(side * 0.88, -0.06, cz);
      headGroup.add(horn);
    });
  });

  let currentLift = -1;
  const setLift = (t) => {
    const clamped = Math.max(0, Math.min(1, t));
    if (Math.abs(clamped - currentLift) < 0.0005) return;
    currentLift = clamped;

    const headY = 0.27 + (0.24 + (1.34 - 0.24) * clamped);
    const dy = headY - baseY;
    const dz = headZ - baseZ;
    const d = Math.max(0.18, Math.min(L1 + L2 - 0.04, Math.hypot(dy, dz)));
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0.001, L1 * L1 - a * a));
    const uy = dy / d;
    const uz = dz / d;
    const ny = -uz;
    const nz = uy;
    const kneeY = baseY + a * uy - h * ny;
    const kneeZ = baseZ + a * uz - h * nz;

    lowerPivot.rotation.x = Math.atan2(kneeZ - baseZ, kneeY - baseY);
    upperPivot.position.set(0, kneeY, kneeZ);
    upperPivot.rotation.x = Math.atan2(headZ - kneeZ, headY - kneeY);
    headGroup.position.set(0, headY, headZ);
    headGroup.rotation.x = 0.02 * (1 - clamped);
  };

  setLift(raised ? 1 : 0);
  panto.position.y = 4.02;
  panto.userData.setLift = setLift;
  return panto;
}

function createDrivingNose(S) {
  const noseGroup = new THREE.Group();
  const shell = new THREE.Mesh(S.noseShellGeo, S.matNose);
  shell.castShadow = true; shell.receiveShadow = true;
  noseGroup.add(shell);

  noseGroup.add(new THREE.Mesh(S.windshieldBorderGeo, S.matRubberDark));
  noseGroup.add(new THREE.Mesh(S.windshieldGlassGeo, S.matWindshield));
  noseGroup.add(new THREE.Mesh(S.destHousingGeo, S.matGlass));
  noseGroup.add(new THREE.Mesh(S.cabWinLeftGeo, S.matGlass));
  noseGroup.add(new THREE.Mesh(S.cabWinRightGeo, S.matGlass));

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.36, 0.62), S.matUnderframe);
  dash.position.set(0, 2.38, 1.35);
  noseGroup.add(dash);

  [-0.30, 0.28].forEach((wx) => {
    const pBase = evalNosePoint(0.5 + wx * 0.28, 0.542);
    const wiper = new THREE.Group();
    wiper.position.set(pBase.x, pBase.y + 0.02, pBase.z + 0.02);
    wiper.rotation.set(-0.78, 0, -0.20);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.56, 0.018), S.matRubberDark);
    arm.position.y = 0.28;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.022), S.matRubberDark);
    blade.position.set(0.01, 0.42, -0.01);
    wiper.add(arm, blade);
    noseGroup.add(wiper);
  });

  const topPos = evalNosePoint(0.5, 0.085);
  const topHousing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.34), S.matRubberDark);
  topHousing.position.set(0, topPos.y + 0.02, topPos.z + 0.02);
  topHousing.rotation.x = 0.25;
  const topLens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.03), S.matHeadLampLens);
  topLens.position.set(0, topPos.y + 0.01, topPos.z + 0.185);
  topLens.rotation.x = 0.25;
  noseGroup.add(topHousing, topLens);

  [-1, 1].forEach((side) => {
    const pPod = evalNosePoint(side === -1 ? 0.275 : 0.725, 0.655);
    const pod = new THREE.Group();
    pod.position.copy(pPod);
    pod.rotation.set(-0.34, side * 0.42, side * -0.18);
    const bezel = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 6, 10), S.matRubberDark);
    bezel.scale.set(0.95, 1.0, 0.42);
    pod.add(bezel);
    [-0.12, 0.12].forEach((ly) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 14), S.matChrome);
      ring.position.set(0, ly, 0.058);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.066, 12), S.matHeadLampLens);
      lens.position.set(0, ly, 0.062);
      pod.add(ring, lens);
    });
    noseGroup.add(pod);
  });

  const centerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 0.95), S.matWhitePaint);
  centerSkirt.position.set(0, 0.71, 3.12);
  noseGroup.add(centerSkirt);

  [-1, 1].forEach((side) => {
    const cornerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 1.38), S.matBluePaint);
    cornerSkirt.position.set(side * 0.94, 0.70, 2.75);
    cornerSkirt.rotation.y = side * -0.26;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.11), S.matBogieSteel);
    guard.position.set(side * HALF_GAUGE, 0.35, 2.55);
    noseGroup.add(cornerSkirt, guard);
  });

  const deflector = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.14, 0.65), S.matBluePaint);
  deflector.position.set(0, 0.47, 3.05);
  noseGroup.add(deflector);

  return noseGroup;
}

function createVandeCoachMesh(S, config) {
  const { bodyLength, isDrivingFront = false, isDrivingRear = false, isExec = false, hasPantograph = false, pantographRaised = false } = config;
  const isDriving = isDrivingFront || isDrivingRear;

  const outer = new THREE.Group();
  outer.rotation.order = 'YXZ';

  const inner = new THREE.Group();
  inner.rotation.y = Math.PI;
  if (isDrivingFront) inner.position.z = +NOSE_LEN * 0.5;
  else if (isDrivingRear) inner.position.z = -NOSE_LEN * 0.5;
  outer.add(inner);

  const sideMat = isDriving ? S.sideMatDriving : (isExec ? S.sideMatExec : S.sideMatMid);
  const shell = createCoachShellGroup(bodyLength, sideMat, S);
  if (isDrivingRear) shell.rotation.y = Math.PI;
  inner.add(shell);

  const winLen = isDriving ? bodyLength * 0.68 : bodyLength * 0.78;
  const winCenterZ = isDrivingFront ? -bodyLength * 0.09 : (isDrivingRear ? bodyLength * 0.09 : 0);

  const doorPanels = [];
  [-1, 1].forEach((side) => {
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.90, winLen), S.matGlass);
    glassPane.position.set(side * 1.612, 2.68, winCenterZ);
    inner.add(glassPane);

    const numPanes = isDriving ? 6 : 8;
    const paneStep = winLen / numPanes;
    for (let i = 0; i <= numPanes; i++) {
      const mz = winCenterZ - winLen * 0.5 + i * paneStep;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.93, 0.068), S.matRubberDark);
      mullion.position.set(side * 1.615, 2.68, mz);
      inner.add(mullion);
    }

    [3.14, 2.22].forEach((wy) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, winLen + 0.08), S.matChrome);
      rail.position.set(side * 1.614, wy, winCenterZ);
      inner.add(rail);
    });

    const doorZList = isDriving
      ? [isDrivingFront ? bodyLength * 0.33 : -bodyLength * 0.33, isDrivingFront ? -bodyLength * 0.44 : bodyLength * 0.44]
      : [bodyLength * 0.44, -bodyLength * 0.44];

    doorZList.forEach((dz) => {
      const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.88, 0.44), S.matGlass);
      doorGlass.position.set(side * 1.614, 2.68, dz);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.30, 6), S.matChrome);
      handle.position.set(side * 1.635, 1.98, dz + 0.34);
      inner.add(doorGlass, handle);

      // Animated sliding plug-door leaf (inner.rotation.y = PI flips local +X to world -X LEFT)
      const leaf = new THREE.Group();
      const leafBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 2.02, 0.94), S.matWhitePaint);
      const leafStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.94), S.matBluePaint);
      leafStripe.position.y = -0.36;
      const leafWin = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.82, 0.42), S.matGlass);
      leafWin.position.y = 0.34;
      leaf.add(leafBody, leafStripe, leafWin);
      const closedX = side * 1.625;
      const openX = side * 1.685;
      const closedZ = dz;
      const openZ = dz + (dz >= 0 ? -0.92 : 0.92);
      leaf.position.set(closedX, 2.04, closedZ);
      inner.add(leaf);
      doorPanels.push({
        mesh: leaf,
        side: side > 0 ? 'left' : 'right',
        closedX,
        openX,
        closedZ,
        openZ
      });
    });
  });

  const eqSpan = bodyLength * 0.42;
  [-1, 1].forEach((side) => {
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.52, eqSpan), S.matUnderframe);
    mainBox.position.set(side * 0.88, 0.62, 0);
    inner.add(mainBox);
  });

  const hvacPositions = hasPantograph ? [-5.4, 5.4] : [-4.5, 4.5];
  hvacPositions.forEach((hz) => {
    const hvac = createRoofHVAC(S);
    hvac.position.set(0, 3.96, hz);
    inner.add(hvac);
  });

  const busbar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, bodyLength - 0.6, 6), S.matChrome);
  busbar.rotation.x = Math.PI * 0.5;
  busbar.position.set(0.88, 4.16, 0);
  inner.add(busbar);

  let pantoMesh = null;
  if (hasPantograph) {
    pantoMesh = createPantograph(S, pantographRaised);
    inner.add(pantoMesh);
  }

  if (isDrivingFront) {
    const frontNose = createDrivingNose(S);
    frontNose.position.z = bodyLength * 0.5;
    inner.add(frontNose);
  } else if (isDrivingRear) {
    const rearNose = createDrivingNose(S);
    rearNose.rotation.y = Math.PI;
    rearNose.position.z = -bodyLength * 0.5;
    inner.add(rearNose);
  }

  if (!isDrivingRear) {
    const gw = new THREE.Group();
    const ribs = 4;
    for (let i = 0; i < ribs; i++) {
      const rz = -bodyLength * 0.5 - (i + 0.5) * (GANGWAY_GAP / ribs);
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(2.62, 2.68, (GANGWAY_GAP / ribs) * 0.88),
        S.matRubberDark
      );
      rib.position.set(0, 2.38, rz);
      gw.add(rib);
    }
    inner.add(gw);
  }

  const bogieOffset = isDriving ? bodyLength * 0.33 : bodyLength * 0.34;
  [-bogieOffset, bogieOffset].forEach((bz) => {
    const bogie = createBogie(S);
    bogie.position.z = bz;
    inner.add(bogie);
  });

  const slotLen = (isDriving ? (bodyLength + NOSE_LEN) : bodyLength) + GANGWAY_GAP;
  return { mesh: outer, len: slotLen, pantoMesh, doorPanels };
}

export class VandeBharatTrain {
  constructor(scene, spec, carCount = 8) {
    this.scene = scene;
    this.spec = spec;
    this.group = new THREE.Group();
    scene.add(this.group);

    const S = getSharedResources();
    this.v = [];
    let off = 0;

    const totalCars = Math.max(4, carCount);
    this.pantos = [];
    this.doorPanels = [];
    for (let i = 0; i < totalCars; i++) {
      const isFront = i === 0;
      const isRear = i === totalCars - 1;
      const isExec = i === Math.floor(totalCars / 2);
      const hasPanto = !isFront && !isRear && (i === 1 || i === totalCars - 2);
      const isActivePanto = i === 1;

      const built = createVandeCoachMesh(S, {
        bodyLength: (isFront || isRear) ? CAB_BODY_LEN : MID_BODY_LEN,
        isDrivingFront: isFront,
        isDrivingRear: isRear,
        isExec,
        hasPantograph: hasPanto,
        pantographRaised: false
      });

      if (built.pantoMesh) {
        this.pantos.push({ rig: built.pantoMesh, active: isActivePanto });
      }
      if (built.doorPanels && built.doorPanels.length) {
        this.doorPanels.push(...built.doorPanels);
      }

      this.group.add(built.mesh);
      const vehicle = {
        m: built.mesh,
        len: built.len,
        off,
        type: isFront ? 'vbcab' : isRear ? 'vbend' : 'vb',
        rev: false,
        loco: isFront
      };
      this.v.push(vehicle);
      attachVandeBharatGLB(vehicle, built, isFront || isRear, isRear);
      off += built.len;
    }

    this.coach0 = 1;
    this.length = off;
    this.loco = this.v[0].m;
    this.locoLen = this.v[0].len;

    this.head = glowSprite(0xfff2cc, 4.6);
    this.head.position.set(0, 2.25, -this.locoLen * 0.5 - 0.15);
    this.loco.add(this.head);
    this.head.visible = false; // headlights default OFF; Train.update controls visibility from the cab switch

    const last = this.v[this.v.length - 1];
    this.tail = glowSprite(0xff2a1a, 1.8);
    this.tail.position.set(0, 2.05, last.len * 0.5 + 0.1);
    last.m.add(this.tail);

    this.s = 0;
    this.dir = 1;
    this.derailed = false;
    this.derailProgress = 0;
    this._lastLeftDoor = -1;
    this._lastRightDoor = -1;
  }

  setDoors(leftOpen = 0, rightOpen = 0) {
    const l = Math.max(0, Math.min(1, leftOpen));
    const r = Math.max(0, Math.min(1, rightOpen));
    if (Math.abs(l - this._lastLeftDoor) < 0.001 && Math.abs(r - this._lastRightDoor) < 0.001) return;
    this._lastLeftDoor = l;
    this._lastRightDoor = r;
    for (let i = 0; i < this.doorPanels.length; i++) {
      const p = this.doorPanels[i];
      const t = p.side === 'left' ? l : r;
      const pop = Math.min(1, t * 3.5);
      p.mesh.position.x = p.closedX + (p.openX - p.closedX) * pop;
      p.mesh.position.z = p.closedZ + (p.openZ - p.closedZ) * t;
    }
  }

  setPantoLift(lift = 1) {
    for (let i = 0; i < this.pantos.length; i++) {
      const p = this.pantos[i];
      if (p.active && p.rig.userData.setLift) p.rig.userData.setLift(lift);
    }
  }

  setDerailment(derailed, progress = 0) {
    this.derailed = Boolean(derailed);
    this.derailProgress = Math.max(0, Math.min(1, progress));
  }

  place(R, s, dir, lat, v = 0) {
    this.s = s;
    this.dir = dir;
    const k = Math.min(1, v / 24);
    const dAmt = this.derailed ? this.derailProgress : 0;
    for (let i = 0; i < this.v.length; i++) {
      const o = this.v[i];
      const c = s - dir * (o.off + o.len * 0.5);
      const f = c + dir * o.len * 0.34;
      const r = c - dir * o.len * 0.34;
      const xf = R.cx(f) + lat(f);
      const xr = R.cx(r) + lat(r);
      let px = (xf + xr) * 0.5;
      let py = Math.abs(Math.sin(c * 0.241)) * 0.010 * k;
      let ry = Math.atan2(-(xf - xr), dir * o.len * 0.68);
      let rz = -dir * Math.max(-0.045, Math.min(0.045, R.curv(c) * v * v * 0.07))
        + (Math.sin(c * 0.173 + o.off) * 0.005 + Math.sin(c * 0.061) * 0.004) * k;
      let rx = 0;

      if (dAmt > 0.001) {
        const localP = Math.max(0, Math.min(1, dAmt * 1.3 - i * 0.07));
        const sign = i % 2 === 0 ? 1 : -1;
        const decay = Math.max(0.28, 1 - i * 0.08);
        px += sign * localP * 1.85 * decay;
        py -= localP * 0.32 * decay;
        ry += sign * localP * 0.24 * decay;
        rz += sign * localP * 0.31 * decay;
        rx -= localP * 0.07 * (i === 0 ? 1 : 0.45);
      }

      o.m.position.set(px, py, -c);
      o.m.rotation.y = ry;
      o.m.rotation.z = rz;
      o.m.rotation.x = rx;
    }
  }

  roll() {}

  setLights(night) {
    this.head.material.opacity = 0.45 + night * 0.55;
    this.head.scale.setScalar(3.5 + night * 4.5);
    this.tail.material.opacity = 0.45 + night * 0.55;
  }

  dispose() {
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
