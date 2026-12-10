// Geometry kit: everything static in the world (stations, trees, coaches, monuments) is pushed into a
// Batch as coloured primitives and drawn as one mesh. One draw call per chunk or per vehicle type.
import * as THREE from 'three';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _n3 = new THREE.Matrix3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const colCache = new Map();
function rgb(hex) {
  let c = colCache.get(hex);
  if (!c) {
    _c.setHex(hex);
    // Gentle color lift for the low-poly rolling stock, station props and scenery.
    // Neutral greys stay neutral; painted reds, blues and greens become clearer in daylight.
    _c.offsetHSL(0, 0.10, 0);
    c = [_c.r, _c.g, _c.b];
    colCache.set(hex, c);
  }
  return c;
}
function tpl(g) {
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  return { p: g.attributes.position.array, n: g.attributes.normal.array };
}
function prismGeo() { // gable roof: 1 wide (x), 1 high, 1 deep (z), ridge along z, base at y 0
  const v = [-.5, 0, .5, .5, 0, .5, 0, 1, .5, .5, 0, -.5, -.5, 0, -.5, 0, 1, -.5,
    -.5, 0, -.5, -.5, 0, .5, 0, 1, .5, -.5, 0, -.5, 0, 1, .5, 0, 1, -.5,
    .5, 0, .5, .5, 0, -.5, 0, 1, -.5, .5, 0, .5, 0, 1, -.5, 0, 1, .5,
    -.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, -.5, .5, 0, .5, -.5, 0, .5];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}
function roundedBoxGeo() { // softly bevelled low-poly body shell; unit dimensions, y base at 0
  const shape = new THREE.Shape();
  const x0 = -.475, x1 = .475, y0 = .025, y1 = .975, r = .065;
  shape.moveTo(x0 + r, y0); shape.lineTo(x1 - r, y0); shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r); shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1); shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r); shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: .95, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .025, bevelThickness: .025, curveSegments: 3 });
  g.translate(0, 0, -.5); return g;
}
function wedgeGeo() { // ramp: full height at z -.5, zero at z +.5
  const v = [-.5, 0, -.5, .5, 0, -.5, .5, 1, -.5, -.5, 0, -.5, .5, 1, -.5, -.5, 1, -.5,
    -.5, 1, -.5, .5, 1, -.5, .5, 0, .5, -.5, 1, -.5, .5, 0, .5, -.5, 0, .5,
    -.5, 0, -.5, -.5, 1, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0, .5, .5, 1, -.5,
    -.5, 0, -.5, -.5, 0, .5, .5, 0, .5, -.5, 0, -.5, .5, 0, .5, .5, 0, -.5];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}
export const T = {
  box: tpl(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0)),
  roundBox: tpl(roundedBoxGeo()),
  cyl: tpl(new THREE.CylinderGeometry(.5, .5, 1, 10).translate(0, .5, 0)),
  cyl6: tpl(new THREE.CylinderGeometry(.5, .5, 1, 6).translate(0, .5, 0)),
  taper: tpl(new THREE.CylinderGeometry(.3, .5, 1, 8).translate(0, .5, 0)),
  cone: tpl(new THREE.ConeGeometry(.5, 1, 8).translate(0, .5, 0)),
  cone4: tpl(new THREE.ConeGeometry(.707, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0)),
  dome: tpl(new THREE.SphereGeometry(.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)),
  sph: tpl(new THREE.SphereGeometry(.5, 8, 6).translate(0, .5, 0)),
  blob: tpl(new THREE.IcosahedronGeometry(.5, 1).translate(0, .5, 0)),
  blob0: tpl(new THREE.IcosahedronGeometry(.5, 0).translate(0, .5, 0)),
  prism: tpl(prismGeo()),
  wedge: tpl(wedgeGeo()),
  wheel: tpl(new THREE.CylinderGeometry(.5, .5, 1, 12).rotateZ(Math.PI / 2)),      // axis along x, centred
  tube: tpl(new THREE.CylinderGeometry(.5, .5, 1, 12).rotateX(Math.PI / 2)),       // axis along z, centred
  nose: tpl(new THREE.SphereGeometry(.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2)), // half sphere bulging to -z
};

export class Batch {
  constructor(lo = 0, min = 0) {
    this.lo = lo;
    this.min = min;
    this.p = []; this.n = []; this.c = []; this.e = []; this.stack = [new THREE.Matrix4()];
  }
  get M() { return this.stack[this.stack.length - 1]; }
  push(x, y, z, ry = 0) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(this.M);
    this.stack.push(m); return this;
  }
  pop() { this.stack.pop(); return this; }
  // t template; position; scale; colour; rotations; e = glow (0 none, 0..1 lit at night, 2 always lit, <0 wind sway)
  add(t, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0, e = 0) {
    if (this.min > 0 && Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) < this.min && e === 0) return this;
    if (this.lo) {
      if (t === T.cyl) t = T.cyl6;
      else if (t === T.blob) t = T.blob0;
    }
    _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).premultiply(this.M);
    const a = _m.elements; _n3.getNormalMatrix(_m); const b = _n3.elements, c = rgb(col);
    const P = t.p, N = t.n, p = this.p, n = this.n, cc = this.c, ee = this.e;
    for (let i = 0; i < P.length; i += 3) {
      const px = P[i], py = P[i + 1], pz = P[i + 2];
      p.push(a[0] * px + a[4] * py + a[8] * pz + a[12], a[1] * px + a[5] * py + a[9] * pz + a[13], a[2] * px + a[6] * py + a[10] * pz + a[14]);
      const nx = N[i], ny = N[i + 1], nz = N[i + 2];
      const X = b[0] * nx + b[3] * ny + b[6] * nz, Y = b[1] * nx + b[4] * ny + b[7] * nz, Z = b[2] * nx + b[5] * ny + b[8] * nz;
      const l = 1 / (Math.hypot(X, Y, Z) || 1);
      n.push(X * l, Y * l, Z * l); cc.push(c[0], c[1], c[2]); ee.push(e);
    }
    return this;
  }
  // x, z = centre, y = base
  box(x, y, z, w, h, d, col, ry = 0, e = 0) { return this.add(T.box, x, y, z, w, h, d, col, ry, 0, 0, e); }
  cyl(x, y, z, r, h, col, e = 0) { return this.add(T.cyl, x, y, z, r * 2, h, r * 2, col, 0, 0, 0, e); }
  cone(x, y, z, r, h, col) { return this.add(T.cone, x, y, z, r * 2, h, r * 2, col); }
  dome(x, y, z, r, col, hs = 1) { return this.add(T.dome, x, y, z, r * 2, r * 2 * hs, r * 2, col); }
  sph(x, y, z, r, col, e = 0) { return this.add(T.sph, x, y, z, r * 2, r * 2, r * 2, col, 0, 0, 0, e); }
  blob(x, y, z, sx, sy, sz, col, ry = 0) { return this.add(T.blob, x, y, z, sx, sy, sz, col, ry); }
  roof(x, y, z, w, h, d, col, ry = 0) { return this.add(T.prism, x, y, z, w, h, d, col, ry); }
  // a beam between two points (for trusses, wires, rods)
  beam(x1, y1, z1, x2, y2, z2, th, col) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, L = Math.hypot(dx, dy, dz);
    const ry = Math.atan2(dx, dz), rx = -Math.asin(dy / (L || 1));
    return this.add(T.tube, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, th, th, L, col, ry, rx);
  }
  // copy a finished batch geometry in (parked coaches and wagons)
  merge(geo, x, y, z, ry = 0) {
    _m.makeRotationY(ry).setPosition(x, y, z).premultiply(this.M);
    const a = _m.elements, P = geo.attributes.position.array, N = geo.attributes.normal.array, C = geo.attributes.color.array, E = geo.attributes.e.array;
    for (let i = 0; i < P.length; i += 3) {
      const px = P[i], py = P[i + 1], pz = P[i + 2], nx = N[i], ny = N[i + 1], nz = N[i + 2];
      this.p.push(a[0] * px + a[4] * py + a[8] * pz + a[12], a[1] * px + a[5] * py + a[9] * pz + a[13], a[2] * px + a[6] * py + a[10] * pz + a[14]);
      this.n.push(a[0] * nx + a[8] * nz, ny, a[2] * nx + a[10] * nz); this.c.push(C[i], C[i + 1], C[i + 2]); this.e.push(E[i / 3]);
    }
    return this;
  }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('e', new THREE.Float32BufferAttribute(this.e, 1));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat || batchMat); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; return m; }
}

// Textured quads from one atlas (signs, boards, posters).
export class Quads {
  constructor() { this.p = []; this.uv = []; this.n = []; this.stack = [new THREE.Matrix4()]; }
  get M() { return this.stack[this.stack.length - 1]; }
  push(x, y, z, ry = 0) { this.stack.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(this.M)); return this; }
  pop() { this.stack.pop(); return this; }
  // vertical quad centred at x,y,z facing +z when ry = 0. r = [u0, v0, u1, v1]
  quad(x, y, z, w, h, ry, r, both = false) {
    _m.makeRotationY(ry).setPosition(x, y, z).premultiply(this.M);
    const a = _m.elements, hw = w / 2, hh = h / 2;
    const P = [[-hw, -hh, r[0], r[1]], [hw, -hh, r[2], r[1]], [hw, hh, r[2], r[3]], [-hw, hh, r[0], r[3]]];
    const emit = (i, flip) => {
      const v = P[i], px = v[0], py = v[1];
      this.p.push(a[0] * px + a[4] * py + a[12], a[1] * px + a[5] * py + a[13], a[2] * px + a[6] * py + a[14]);
      this.uv.push(flip ? r[0] + r[2] - v[2] : v[2], v[3]);
      const s = flip ? -1 : 1; this.n.push(a[8] * s, a[9] * s, a[10] * s);
    };
    for (const i of [0, 1, 2, 0, 2, 3]) emit(i, false);
    if (both) for (const i of [1, 0, 3, 1, 3, 2]) emit(i, true);
    return this;
  }
  get count() { return this.p.length / 3; }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
}

// Shared look for everything lit: a glow channel for windows and lamps at night, wind sway for foliage,
// drifting cloud shadows, and a wet sheen when it rains. The uniforms are driven by sky.js.
export const glow = { value: 0 };
export const FX = {
  uGlow: glow,
  uTime: { value: 0 },
  uWind: { value: .3 },
  uWindDir: { value: new THREE.Vector2(0.86, 0.51) },
  uWet: { value: 0 },
  uCloud: { value: new THREE.Vector4(0, .5, 0, 0) },
  uSkyC: { value: new THREE.Color(0x9fb4c8) },
  uSunDir: { value: new THREE.Vector3(.5, .8, .4) },
  uSunCol: { value: new THREE.Color(0xfff4dc) },
  uWaterWaves: { value: 1.0 },
  uWaterReflect: { value: 1.0 }
};
// o.e: the geometry has the "e" attribute (0 none, 0..1 lit at night, 2 always lit, below 0 sways in the wind)
export function fxPatch(mat, o = {}) {
  mat.customProgramCacheKey = () => 'fx2' + (o.e ? 1 : 0) + (o.water ? 'w4' : '');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, FX);
    const vertWater = o.water
      ? `if (uWaterWaves > 0.5) {
  float wt = uTime * (1.15 + uWind * 0.75);
  float w1 = sin(position.x * 0.085 + position.z * 0.042 + wt) * 0.11;
  float w2 = cos(position.x * 0.038 - position.z * 0.105 + wt * 0.80) * 0.09;
  transformed.y += (w1 + w2);
}`
      : '';
    const vertWind = o.e
      ? `vE = max(e, 0.0);
if (e < 0.0) {
  vec2 instXZ = vec2(0.0);
  float instRand = 0.0;
  #ifdef USE_INSTANCING
    instXZ = instanceMatrix[3].xz;
    instRand = fract(sin(dot(instXZ, vec2(12.9898, 78.233))) * 43758.5453);
  #endif
  float spd = (1.15 + uWind * 1.45) * (0.76 + instRand * 0.52);
  float ph = uTime * spd + instXZ.x * 0.21 + instXZ.y * 0.17 + position.x * 0.37 + position.z * 0.31 + instRand * 6.2831;
  float gust = 0.65 + 0.35 * sin(uTime * 0.55 + instXZ.x * 0.045 + instXZ.y * 0.038);
  float sway = (sin(ph) * 0.72 + cos(ph * 1.87 + instRand * 3.1) * 0.28) * (-e) * (0.09 + 0.36 * uWind) * gust;
  transformed.x += uWindDir.x * sway;
  transformed.z += uWindDir.y * sway;
  transformed.y -= abs(sway) * 0.08;
}`
      : '';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + (o.e ? 'attribute float e;\nvarying float vE;\n' : '') + 'varying vec3 vWp;\nvarying float vUp;\nuniform float uTime;\nuniform float uWind;\nuniform vec2 uWindDir;\nuniform float uWaterWaves;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertWind + vertWater)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fxW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nfxW = instanceMatrix * fxW;\n#endif\nvWp = (modelMatrix * fxW).xyz;\nvUp = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz).y;');

    const waterLightCode = o.water
      ? `{ vec2 wp = vWp.xz;
  float wOn = uWaterWaves;
  float rOn = uWaterReflect;
  float wt = uTime * wOn;
  float r1 = fxn(wp * .085 + vec2(wt * .28, wt * .12));
  float r2 = fxn(wp * .22 - vec2(wt * .24, -wt * .19));
  float waveH = mix(0.5, r1 * .60 + r2 * .40, wOn);
  vec3 wNorm = normalize(vec3((r1 - r2) * 0.24 * wOn, 1.0, (r2 - r1 * 0.5) * 0.24 * wOn));
  vec3 viewDirW = normalize(cameraPosition - vWp);
  float ndv = clamp(dot(viewDirW, wNorm), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.0);
  vec3 reflDir = reflect(-viewDirW, wNorm);
  float bankMask = 1.0 - smoothstep(18.0, 120.0, abs(wp.x - cameraPosition.x * 0.35));
  float structRefl = 0.5 + 0.5 * sin(wp.x * 0.045 + wp.y * 0.018 + (r1 - 0.5) * 1.2 * wOn);
  vec3 envRefl = mix(uSkyC * 1.15, vec3(0.22, 0.30, 0.29), bankMask * (0.26 + 0.22 * structRefl));
  float sunDot = max(dot(reflDir, normalize(uSunDir)), 0.0);
  float sunSpec = pow(sunDot, 36.0) * (0.45 + 0.90 * waveH);
  float sparkle = pow(sunDot, 120.0) * smoothstep(0.55, 0.85, r2) * wOn;
  float rippleShade = mix(1.0, 0.86 + 0.30 * waveH, wOn);
  reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, envRefl, rOn * clamp(0.18 + fresnel * 0.58, 0.0, 0.68)) * rippleShade;
  reflectedLight.directDiffuse *= mix(0.96, 0.78 + smoothstep(0.52, 0.90, waveH) * 0.75, wOn);
  reflectedLight.directDiffuse += uSunCol * rOn * (sunSpec * 0.42 + sparkle * 0.68);
}`
      : '';

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (o.e ? 'varying float vE;\nuniform float uGlow;\n' : '') + `varying vec3 vWp;\nvarying float vUp;\nuniform float uTime;\nuniform float uWet;\nuniform vec4 uCloud;\nuniform vec3 uSkyC;\nuniform vec3 uSunDir;\nuniform vec3 uSunCol;\nuniform float uWaterWaves;\nuniform float uWaterReflect;\nfloat fxh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat fxn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fxh(i), fxh(i + vec2(1.0, 0.0)), f.x), mix(fxh(i + vec2(0.0, 1.0)), fxh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - uWet * (.2 + .24 * max(vUp, 0.0));')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float cn = fxn(vWp.xz * .0042 + uCloud.zw) * .65 + fxn(vWp.xz * .0115 + uCloud.zw * 1.7) * .35;\n  reflectedLight.directDiffuse *= 1.0 - uCloud.x * smoothstep(uCloud.y - .1, uCloud.y + .1, cn);\n  float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0);\n  reflectedLight.indirectDiffuse += uSkyC * (uWet * max(vUp, 0.0) * (.05 + fr * .6)); }\n${waterLightCode}`);
    if (o.e) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vE > 1.5 ? diffuseColor.rgb * 1.6 : vec3(1.0, 0.78, 0.45) * vE * uGlow;');
  };
  return mat;
}
export const batchMat = fxPatch(new THREE.MeshLambertMaterial({ vertexColors: true }), { e: 1 });

export { rng, hash2, noise2, clamp, smooth, lerp } from './util.js';
