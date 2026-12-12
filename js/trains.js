// Rolling stock. Every vehicle type is built once from primitives and shared by all trains.
// Local frame: front is -z, y 0 is rail top, x is across.
import * as THREE from 'three';
import { Batch, Quads, T, batchMat } from './geo.js';
import { person } from './props.js';
import { attachRollingStockGLB } from './glb-models.js';

export const RAIL = 0.22;
const GLASS = 0x18242c, UNDER = 0x232326, BLK = 0x19191c, YEL = 0xe6c11c, RED = 0xb3261e, SIL = 0x9da1a6;
const H = Math.PI / 2;

// detail level of the vehicle being built: 2 full, 1 middle distance, 0 far (see LOD_NEAR / LOD_FAR)
let DET = 2;
function wheelset(b, z, r = .46) {
  if (DET === 0) { b.add(T.wheel, 0, r, z, 1.82, r * 2, r * 2, 0x2e2e32); return; }               // far: one drum per axle
  if (DET === 1) { for (const x of [-.84, .84]) b.add(T.wheel, x, r, z, .14, r * 2, r * 2, 0x2e2e32); return; }
  for (const x of [-.84, .84]) {
    b.add(T.wheel, x, r, z, .14, r * 2, r * 2, 0x2e2e32);
    b.add(T.wheel, x * .93, r, z, .03, r * 2 + .07, r * 2 + .07, 0x3a3a3e);                     // flange
    b.add(T.wheel, x * 1.1, r, z, .05, r * .62, r * .62, 0x55575c);                               // hub
  }
  b.add(T.wheel, 0, r, z, 1.6, .17, .17, 0x3c3c40);
}
// side frames, axle boxes with coil springs, dampers. loco = Co-Co / Bo-Bo traction bogie
function bogie(b, z, axles, wb, r = .46, col = 0x2a2a2e, loco = false, damp = 0x8a8c90) {
  const span = wb * (axles - 1);
  if (DET < 2) {                                                                                    // middle and far: wheels, side frames and bolster only
    for (let i = 0; i < axles; i++) {
      const za = z - span / 2 + wb * i; wheelset(b, za, r);
      if (DET) for (const x of [-1.07, 1.07]) b.box(x, r - .2, za, .24, .34, .44, 0x34353a);
    }
    for (const x of [-1.07, 1.07]) {
      b.box(x, r + .32, z, .16, .22, span + 1.5, col);
      if (DET) b.box(x, r - .02, z, .1, .14, span - .2, col);
    }
    b.box(0, r + .2, z, 2.1, .24, .6, col); return;
  }
  for (let i = 0; i < axles; i++) {
    const za = z - span / 2 + wb * i; wheelset(b, za, r);
    for (const x of [-1.07, 1.07]) {
      b.box(x, r - .2, za, .24, .34, .44, 0x34353a);                                              // axle box
      b.add(T.wheel, x * 1.075, r - .04, za, .04, .26, .26, 0x5a5c60);                              // end cover
      for (const dz of [-.32, .32]) {                                                               // primary coil springs
        b.cyl(x, r + .12, za + dz, .085, .2, 0x9a9c9f);
        for (let k = 0; k < 3; k++) b.cyl(x, r + .14 + k * .06, za + dz, .095, .022, 0x2a2a2e);
      }
      if (loco && i < axles - 1) b.box(x * .5, r - .12, za + wb / 2, .7, .6, wb - .7, 0x26272b);  // traction motor
    }
  }
  for (const x of [-1.07, 1.07]) {
    b.box(x, r + .32, z, .16, .22, span + 1.5, col);                                              // side frame
    b.box(x, r - .02, z, .1, .14, span - .2, col);
    for (const dz of [-1, 1]) b.box(x, r - .08, z + dz * (span / 2 + .66), .14, .62, .14, col);      // frame ends
    b.beam(x * 1.04, r - .1, z + .45, x * 1.04, r + .4, z + 1.05, .07, damp);                       // vertical damper
    b.add(T.tube, x * .95, r + .08, z - .9, .22, .22, .34, 0x3a3b40);                              // brake cylinder
    if (loco) for (const dz of [-.55, .55]) {                                                       // flexicoil secondary springs
      b.cyl(x * 1.02, r + .54, z + dz, .16, .3, 0x7c7e82);
      for (let k = 0; k < 4; k++) b.cyl(x * 1.02, r + .57 + k * .07, z + dz, .175, .025, 0x26272b);
    }
    if (loco) { b.box(x * 1.1, r + .42, z - span / 2 - .5, .2, .3, .3, 0x6b4a2a); b.beam(x * 1.1, r + .42, z - span / 2 - .5, x * .84, .2, z - span / 2 - .25, .04, 0x222); } // sandbox and pipe
  }
  b.box(0, r + .2, z, 2.1, .24, .6, col);                                                          // bolster
}
const shadow = (b, L, w = 3.1) => b.box(0, -.172, 0, w, .02, L + .4, 0x18160f);
function buffers(b, z, d, big = false) {
  const R = big ? .56 : .46;
  for (const x of [-.98, .98]) {
    b.box(x, .86, z + d * .04, .42, .42, .12, 0x26272a);                                          // buffer stock plate
    b.add(T.tube, x, 1.06, z + d * .26, .2, .2, .42, 0x2a2a2c); b.add(T.tube, x, 1.06, z + d * .2, .26, .26, .12, 0x3a3a3c);
    b.add(T.tube, x, 1.06, z + d * .48, R, R, .06, 0x2c2c2c); b.add(T.tube, x, 1.06, z + d * .5, R * .7, R * .7, .02, 0x6a6c70);
  }
  b.box(0, .88, z + d * .3, .34, .3, .62, 0x2a2a2a); b.box(0, .86, z + d * .62, .5, .36, .14, 0x333336); // coupler and knuckle
  for (const x of [-.45, .45]) b.beam(x, .85, z + d * .1, x * .9, .6, z + d * .4, .05, x < 0 ? 0xb3261e : 0xd8c01c); // brake and feed hoses
}
function insul(b, x, y, z, n = 4, s = 1, col = 0x7a3e1e) {                                         // brown porcelain stack
  b.cyl(x, y, z, .05 * s, .07 * n + .04, 0x5a2e18);
  for (let k = 0; k < n; k++) b.cyl(x, y + .04 + k * .07, z, .1 * s, .03, col);
}
function pantoBase(b, z) {
  for (const x of [-.48, .48]) for (const dz of [-.6, .6]) insul(b, x, 0, z + dz, 4);
  for (const x of [-.48, .48]) b.box(x, .32, z, .07, .07, 1.5, 0x3a3c40);
  for (const dz of [-.6, .6]) b.box(0, .32, z + dz, 1.0, .07, .07, 0x3a3c40);
  b.box(0, .34, z + .52, .32, .16, .3, 0x55575b);                                                  // raising spring box
}

// Articulated single-arm Z-pantograph mounted on roof plinth (y = 0 at roof plinth top, head meets 25kV wire at maxLiftY)
export function createArticulatedPantographRig(maxLiftY = 1.674, minLiftY = 0.49) {
  const root = new THREE.Group();
  const armMat = new THREE.MeshStandardMaterial({ color: 0xe2b51a, roughness: 0.36, metalness: 0.42 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.48, metalness: 0.55 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x2c2e34, roughness: 0.52, metalness: 0.65 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 0.68, metalness: 0.28 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.45, metalness: 0.25 });

  const baseY = 0.38;
  const baseZ = 0.54;
  const headZ = 0.16;
  const L1 = 0.90;
  const L2 = 0.90;

  // Lower twin arms pivoted at base spring housing
  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, baseY, baseZ);
  root.add(lowerPivot);
  for (const x of [-0.26, 0.26]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, L1, 8), armMat);
    leg.position.set(x * 0.72, L1 * 0.5, 0);
    leg.rotation.z = x > 0 ? 0.18 : -0.18;
    leg.castShadow = true;
    lowerPivot.add(leg);
  }
  const lowerBrace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.04), armMat);
  lowerBrace.position.set(0, L1 * 0.55, 0);
  lowerPivot.add(lowerBrace);

  // Parallel guide link rod
  const guideRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, L1 * 0.94, 6), rodMat);
  guideRod.position.set(0.11, L1 * 0.47, 0.06);
  lowerPivot.add(guideRod);

  // Upper articulated arm pivoted at knee
  const upperPivot = new THREE.Group();
  root.add(upperPivot);
  for (const x of [-0.14, 0.14]) {
    const uArm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, L2, 8), armMat);
    uArm.position.set(x, L2 * 0.5, 0);
    uArm.rotation.z = x > 0 ? -0.06 : 0.06;
    uArm.castShadow = true;
    upperPivot.add(uArm);
  }

  // Collector pan head + twin carbon strips + end horns
  const headGroup = new THREE.Group();
  root.add(headGroup);
  const bow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.045, 0.14), headMat);
  bow.castShadow = true;
  const carbon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.085), carbonMat);
  carbon.position.y = 0.035;
  headGroup.add(bow, carbon);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.30, 6), armMat);
    horn.rotation.z = s * 1.08;
    horn.position.set(s * 0.86, -0.055, 0);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.06), tipMat);
    tip.position.set(s * 0.99, -0.13, 0);
    headGroup.add(horn, tip);
  }

  let currentLift = -1;
  const setLift = (t) => {
    const clamped = Math.max(0, Math.min(1, t));
    if (Math.abs(clamped - currentLift) < 0.0005) return;
    currentLift = clamped;

    const headY = minLiftY + (maxLiftY - minLiftY) * clamped;
    const dy = headY - baseY;
    const dz = headZ - baseZ;
    const d = Math.max(0.18, Math.min(L1 + L2 - 0.04, Math.hypot(dy, dz)));
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0.001, L1 * L1 - a * a));

    // Unit vector u from base -> head; perpendicular n toward -Z/+Y for rearward knee
    const uy = dy / d;
    const uz = dz / d;
    const ny = -uz; // (-dz/d) > 0 since dz < 0
    const nz = uy;  // (dy/d) >= 0 -> negate n so knee bends toward -Z!
    const kneeY = baseY + a * uy - h * ny;
    const kneeZ = baseZ + a * uz - h * nz;

    lowerPivot.rotation.x = Math.atan2(kneeZ - baseZ, kneeY - baseY);
    upperPivot.position.set(0, kneeY, kneeZ);
    upperPivot.rotation.x = Math.atan2(headZ - kneeZ, headY - kneeY);
    headGroup.position.set(0, headY, headZ);
    headGroup.rotation.x = 0.02 * (1 - clamped);
  };

  setLift(0);
  root.userData.setLift = setLift;
  return root;
}

// ---- electric locomotives: WAP-7, WAP-4, WAG-9, WAP-5 ----
// o.style 'grille' = the WAP-7 / WAG-9 family (mesh grilles, big text, number plate)
// o.style 'louvre' = WAP-4 (window row over louvre panels, yellow lettering)
function eloco(b, q, A, o) {
  const L = o.L, h = L / 2, SK = o.skirt || 0x4a4c50, wap4 = o.style === 'louvre';
  shadow(b, L);
  bogie(b, -h + o.bo, o.ax, 1.95, .56, 0x2a2a2e, true); bogie(b, h - o.bo, o.ax, 1.95, .56, 0x2a2a2e, true);
  b.box(0, .98, 0, 2.95, .26, L - .5, UNDER);
  // underframe between the bogies: transformer tank with fins, reservoirs, battery boxes
  b.box(0, .32, 0, 2.3, .66, 3.6, 0x2c2c30);
  for (let i = 0; i < 9; i++) b.box(0, .36, -1.6 + i * .4, 2.42, .58, .05, 0x3a3a3f);
  for (const x of [-1.15, 1.15]) {
    b.add(T.tube, x, .62, 0, .3, .3, 2.6, 0x3b3b3f); b.add(T.sph, x, .47, -1.3, .3, .3, .3, 0x3b3b3f); b.add(T.sph, x, .47, 1.3, .3, .3, .3, 0x3b3b3f);
    b.box(x * 1.02, .3, x > 0 ? 2.75 : -2.75, .4, .5, 1.3, 0x45464b);
    b.box(x * 1.03, .4, x > 0 ? -2.75 : 2.75, .3, .36, 1.1, 0x55575b);
  }
  // body shell
  b.add(T.roundBox, 0, 1.24, 0, 3.08, 2.52, L - 3.6, o.body);
  for (const x of [-1.548, 1.548]) {
    b.box(x, 1.24, 0, .03, .3, L - .64, SK);                                                       // lower skirt
    b.box(x, 1.24 + .3, 0, .03, o.stripeH || .12, L - .64, o.stripe || o.band);                    // thin stripe
    if (o.bandH) b.box(x, o.bandY, 0, .03, o.bandH, L - .64, o.band);
    for (let i = 0; i < 2; i++) b.box(x * 1.004, 1.24, (i - .5) * (L - 3.6) * .66, .035, 2.52, .03, 0xb0b2ae); // panel seams
  }
  for (const d of [-1, 1]) {
    const zc = d * (h - 1.15), zf = d * (h - .3), ry = d < 0 ? Math.PI : 0, fy = zf + d * .07;
    b.add(T.roundBox, 0, 1.24, zc, 3.08, 1.3, 1.7, o.body);
    b.add(T.roundBox, 0, 2.54, zc + d * .06, 3.04, 1.22, 1.58, o.body);
    b.box(0, 1.24, zf + d * .02, 3.06, .3, .06, SK);
    b.box(0, 1.54, zf + d * .03, 3.06, o.stripeH || .12, .06, o.stripe || o.band);
    // windscreens with protective bars, centre pillar, wipers, sun visor
    for (const s of [-1, 1]) {
      const xw = s * .68;
      b.add(T.box, xw, 2.6, zf - d * .06, 1.22, .86, .1, GLASS, 0, d * o.rake, 0, .12);
      b.add(T.box, xw, 2.56, zf - d * .02, 1.32, .06, .12, o.body, 0, d * o.rake);
      b.add(T.box, xw, 3.44, zf - d * .2, 1.32, .06, .12, o.body, 0, d * o.rake);
      for (let k = 0; k < 6; k++) b.add(T.box, xw - .55 + k * .22, 2.6, zf + d * .0, .025, .86, .03, 0x2a2b2e, 0, d * o.rake);
      b.beam(xw + s * .45, 2.66, zf + d * .02, xw - s * .05, 3.14, zf - d * .06, .03, 0x111);         // wiper
    }
    b.box(0, 2.56, zf - d * .02, .14, .94, .12, o.body);
    b.box(0, 3.5, zf - d * .2, 2.7, .05, .3, 0x2a2b2e);                                            // visor
    // lamps: headlight top centre, marker pair, flasher and tail lamps low
    b.box(0, 3.5, zf - d * .22, .72, .34, .14, 0x2a2a2a);
    for (const x of [-.17, .17]) b.add(T.tube, x, 3.67, zf - d * .2, .22, .22, .1, d < 0 ? 0xfff1c4 : 0xbfb9a8, 0, 0, 0, d < 0 ? 2 : 0);
    for (const s of [-1, 1]) {
      b.box(s * 1.1, 1.96, zf + d * .02, .5, .24, .06, 0x1e1e20);
      b.add(T.tube, s * .98, 2.08, zf + d * .04, .16, .16, .06, d < 0 ? 0xfff6d8 : 0x9a9488, 0, 0, 0, d < 0 ? 2 : 0);
      b.add(T.tube, s * 1.22, 2.08, zf + d * .04, .16, .16, .06, d > 0 ? 0xff2a1a : 0x6a1010, 0, 0, 0, d > 0 ? 2 : 0);
      b.add(T.tube, s * .3, 2.1, zf + d * .04, .12, .12, .05, 0xfff1c4, 0, 0, 0, d < 0 ? 1 : 0);   // twin marker lights
      b.box(s * 1.5, 1.6, zf + d * .05, .04, 1.9, .04, YEL);                                        // grab rails
      for (const y of [.5, .78]) b.box(s * 1.25, y, zf + d * .05, .36, .04, .2, 0x8a8c90);          // front steps
    }
    b.box(0, 1.84, zf + d * .06, 2.4, .04, .04, 0xd8d8d0);                                         // front handrail
    if (q) {
      q.quad(0, 2.24, fy, .44, .29, ry, A.flag);
      if (wap4) { q.quad(0, 1.68, fy, .28, .28, ry, A.roundel); q.quad(0, 1.92, fy, 1.5, .37, ry, A[o.front]); }
      else q.quad(0, 1.44, fy, 1.4, .35, ry, A[o.front]);
    }
    buffers(b, d * (h - .3), d, true);
    // grille cattle guard, sloped
    const gc = o.guard || 0x2c2c2e, zg = d * (h - .12);
    b.add(T.box, 0, .12, zg, 2.8, .1, .12, gc); b.add(T.box, 0, .66, zg - d * .12, 2.8, .08, .1, gc);
    for (let i = -6; i <= 6; i++) b.add(T.box, i * .22, .12, zg - d * .02, .05, .56, .05, gc, 0, d * -.22);
    // cab side windows, door with handrails and step ladder
    for (const x of [-1.55, 1.55]) {
      b.box(x, 2.56, zc - d * .1, .04, .72, .9, GLASS, 0, .12); b.box(x * 1.004, 2.52, zc - d * .1, .05, .06, 1.0, 0x2a2b2e);
      b.box(x * 1.004, 2.56, zc - d * .1, .05, .78, .04, 0x2a2b2e);
      const zd = zc + d * -.85;
      b.box(x, 1.36, zd, .05, 2.08, .72, o.door || o.body); b.box(x * 1.008, 2.6, zd, .04, .36, .5, GLASS, 0, .1);
      for (const s of [-1, 1]) b.box(x * 1.02, 1.5, zd + s * .42, .04, 1.4, .04, YEL);
      b.box(x * .99, .5, zd, .26, .04, .62, 0x8a8c90); b.box(x * .99, .82, zd, .26, .04, .62, 0x8a8c90);
      for (const s of [-1, 1]) b.box(x * .99, .48, zd + s * .32, .2, .5, .04, 0x3a3a3e);
      b.box(x * 1.008, 3.0, zc + d * .7, .04, .2, .34, 0x3a3a3e);                                    // side lamp / mirror box
    }
  }
  // side panels
  const zs = (L - 7.6) / 2;
  for (const x of [-1.548, 1.548]) {
    const ry = x > 0 ? H : -H, xo = x * 1.02;
    if (wap4) {
      for (let i = 0; i < 12; i++) {                                                               // window row over louvre panels
        const z = -zs + (2 * zs) * (i + .5) / 12;
        b.box(x * 1.004, 3.06, z, .04, .4, .62, GLASS, 0, .1); b.box(x * 1.006, 3.03, z, .045, .46, .7, 0x5a1812);
        if (q) q.quad(xo, 2.42, z, .62, .62, ry, A.louvre);
      }
      if (q) { q.quad(xo, 1.92, -1.6 * Math.sign(x), 4.0, .5, ry, A.irwap4); q.quad(xo, 1.92, 3.2 * Math.sign(x), 1.4, .46, ry, A.n22528); }
    } else {
      if (q) for (const s of [-1, 1]) for (const k of [0, 1]) for (const r of [0, 1]) q.quad(xo, 2.62 + r * .74, s * (zs - .6 - k * 1.0), .96, .7, ry, A.grille);
      for (const s of [-1, 1]) b.box(x * 1.002, 2.22, s * (zs - 1.1), .03, 1.52, 2.1, 0x9a9c98);   // grille frames
      if (q) { q.quad(xo, 2.95, 0, 4.2, .79, ry, A.irbig); q.quad(xo, 2.34, 0, 1.25, .42, ry, A[o.num]); }
      for (const s of [-1, 1]) b.box(x * 1.004, 1.75, s * 2.8, .04, .3, .5, 0x3a3a3e);              // filter access hatches
    }
  }
  // roof: two levels, hatches, roof bus bar on insulators, circuit breaker, arresters, horns
  b.box(0, 3.76, 0, 2.72, .2, L - 1.1, o.roof); b.box(0, 3.96, 0, 1.8, .16, L - 9, o.roof);
  for (let i = 0; i < 5; i++) b.box(0, 3.96, -4 + i * 2, 2.0, .2, .05, 0x6a6c70);
  for (const z of [-2.4, 0, 2.4]) { b.box(0, 4.12, z, 1.3, .1, 1.5, 0x7a7c80); for (let k = 0; k < 7; k++) b.box(0, 4.22, z - .6 + k * .2, 1.2, .02, .04, 0x3a3b3f); }
  b.push(0, 3.96, 0);
  pantoBase(b, -(h - 3.5)); pantoBase(b, h - 3.5);
  for (let i = 0; i < 6; i++) insul(b, -.75, .16, -(h - 5) + i * (2 * (h - 5)) / 5, 3);              // roof bar line
  b.box(-.75, .43, 0, .06, .06, 2 * (h - 5) + .4, 0xb6b8bb);
  for (const z of [-(h - 3.5), h - 3.5]) b.beam(-.75, .43, z > 0 ? h - 5 : -(h - 5), 0, .42, z, .04, 0xb6b8bb);
  b.box(.45, .16, 1.0, .7, .5, .9, 0x6d6f73); insul(b, .45, .66, 1.0, 5, 1.1);                      // vacuum circuit breaker
  for (const z of [-h + 4.6, h - 4.6]) insul(b, .8, .16, z, 6, .8, 0x8a8c90);                         // surge arresters
  b.pop();
  b.add(T.tube, .6, 4.05, -h + 1.4, .16, .16, .55, 0x999); b.add(T.tube, -.6, 4.05, -h + 1.4, .16, .16, .7, 0x999);       // horns
  b.add(T.tube, .6, 4.05, h - 1.4, .16, .16, .55, 0x999);
}
// ---- WDM-3A: the ALCO diesel hood unit ----
function wdm(b, q, A) {
  const L = 17.1, h = L / 2, C1 = 0xcf5f1c, C2 = 0xeadfb4;
  shadow(b, L); bogie(b, -h + 3.6, 3, 1.9); bogie(b, h - 3.6, 3, 1.9);
  b.box(0, .98, 0, 2.95, .34, L - .4, 0x1d1d20);
  b.add(T.tube, 0, .62, 0, 1.5, .9, 4.2, 0x2a2a2d);                                               // fuel tank
  const deck = 1.32;
  b.box(0, deck, -h + 1.5, 1.9, 1.75, 2.2, C1); b.box(0, deck + 1.75, -h + 1.5, 1.9, .12, 2.2, C2);  // short hood
  b.box(0, deck, -h + 3.9, 2.9, 2.5, 2.5, C1); b.box(0, deck + 2.5, -h + 3.9, 3.0, .14, 2.7, 0x8f9296);       // cab
  b.box(0, deck + 1.45, -h + 2.63, 2.5, .75, .06, GLASS, 0, .1); b.box(0, deck + 1.45, -h + 5.17, 2.5, .75, .06, GLASS, 0, .1);
  for (const x of [-1.47, 1.47]) { b.box(x, deck + 1.45, -h + 3.9, .04, .75, 1.5, GLASS, 0, .1); q.quad(x * 1.01, deck + .75, -h + 3.9, 2.3, .3, x > 0 ? H : -H, A.wdm); }
  b.box(0, deck, 1.6, 2.0, 2.15, 11.2, C1); b.box(0, deck + 2.15, 1.6, 1.7, .14, 11.2, 0x8f9296);                 // long hood
  for (const x of [-1.01, 1.01]) {
    b.box(x, deck + .75, 1.6, .03, .5, 11.2, C2);
    for (let i = 0; i < 9; i++) b.box(x * 1.01, deck + 1.35, -2.6 + i * 1.05, .03, .7, .8, 0x9a4513);            // engine doors
    b.box(x * 1.01, deck + .3, h - 2.2, .04, 1.7, 2.6, 0x2a2a2a);                                             // radiator grille
  }
  b.cyl(0, deck + 2.29, -2.2, .28, .5, 0x222); b.cyl(0, deck + 2.29, h - 2.2, .9, .12, 0x333);                   // exhaust, fan
  for (const x of [-1.42, 1.42]) {                                                                        // walkway rails
    b.beam(x, deck + 1.0, -h + 5.3, x, deck + 1.0, h - .5, .05, C2);
    for (let i = 0; i < 9; i++) b.box(x, deck, -h + 5.4 + i * 1.3, .05, 1.0, .05, C2);
    b.beam(x, deck + 1.0, -h + .4, x, deck + 1.0, -h + 2.6, .05, C2); b.box(x, deck, -h + .45, .05, 1, .05, C2);
  }
  b.add(T.tube, 0, deck + 1.55, -h + .38, .36, .36, .16, 0xfff1c4, 0, 0, 0, 2);
  for (const x of [-.9, .9]) b.add(T.tube, x, 1.5, -h + .22, .18, .18, .08, 0xfff1c4, 0, 0, 0, 2);
  for (const d of [-1, 1]) { buffers(b, d * (h - .3), d); b.box(0, .22, d * (h - .2), 2.75, .5, .1, RED); for (let i = -2; i <= 2; i++) b.box(i * .55, .22, d * (h - .14), .12, .5, .04, 0xf0e8d8); }
  return L;
}
// ---- WP: the bullet nosed Pacific steam engine. Driving wheels are separate so they can turn. ----
function wp(b, q, A) {
  const L = 12.6, h = L / 2, K = 0x151517, R2 = 0xa3211b;
  shadow(b, L);
  b.box(0, .95, 0, 1.7, .32, L - 1, K);
  b.add(T.tube, 0, 2.55, -.9, 2.0, 2.0, 8.0, K);                                                 // boiler
  b.add(T.nose, 0, 2.55, -4.9, 2.0, 2.0, 2.6, K);                                                // bullet nose
  b.add(T.tube, 0, 2.55, -5.0, 2.06, 2.06, .14, 0xb9bcc0);                                        // silver ring
  b.add(T.blob, 0, 2.3, -6.2, .5, .5, .08, 0xd9dce0);                                              // the star
  b.cyl(0, 3.5, -4.3, .27, .5, K); b.cyl(0, 3.95, -4.3, .32, .08, 0xb08a2c);
  b.dome(0, 3.5, -2.2, .42, 0xb08a2c); b.dome(0, 3.5, -.4, .46, K); b.cyl(-.3, 3.5, 1.6, .06, .5, 0xb08a2c); b.cyl(.3, 3.5, 1.6, .06, .5, 0xb08a2c);
  b.box(0, 1.27, 2.2, 2.3, 2.2, 2.4, K);                                                           // firebox
  b.box(0, 1.27, h - 1.5, 2.95, 2.5, 2.6, K); b.box(0, 3.77, h - 1.35, 3.05, .12, 3.0, 0x2a2a2d);          // cab
  for (const x of [-1.49, 1.49]) { b.box(x, 2.55, h - 1.6, .04, .75, 1.3, GLASS, 0, .5); b.box(x * 1.004, 1.9, h - 1.5, .03, .08, 2.6, 0xd9b23a); q.quad(x * 1.012, 2.2, h - 1.5, 1.5, .38, x > 0 ? H : -H, A.wp); }
  b.box(0, 1.3, h - .25, 1.2, .5, .1, 0xff7a1a, 0, 1);                                              // firebox glow
  for (const x of [-1.22, 1.22]) {
    b.box(x, 1.62, -1.2, .5, .06, 8.2, 0x2a2a2d); b.box(x * 1.2, 1.56, -1.2, .03, .12, 8.2, R2);
    b.add(T.tube, x, .98, -3.9, .62, .62, 1.4, K); b.box(x, 1.25, -3.9, .5, .5, 1.2, K);              // cylinders
    b.box(x * .98, 1.68, -4.6, .06, 1.5, 2.4, K);                                                   // smoke deflector
  }
  b.box(0, .95, -h + .7, 2.9, .42, .16, R2); b.add(T.wedge, 0, .16, -h + .15, 2.5, .8, 1.0, R2, Math.PI);
  for (const x of [-.98, .98]) b.add(T.tube, x, 1.16, -h + .5, .44, .44, .3, 0x222);
  b.add(T.tube, 0, 3.75, -5.3, .4, .4, .3, 0xfff1c4, 0, 0, 0, 2);
  wheelset(b, -h + 2.3, .45); wheelset(b, -h + 3.4, .45); wheelset(b, h - 1.7, .56);
  return L;
}
function tender(b) {
  const L = 8.2, K = 0x151517; shadow(b, L); bogie(b, -2.2, 2, 1.7); bogie(b, 2.2, 2, 1.7);
  b.box(0, .95, 0, 2.9, .32, L - .4, K); b.box(0, 1.27, .3, 2.95, 2.0, L - 1.4, K);
  b.blob(0, 2.9, -1.2, 2.5, 1.0, 3.6, 0x0d0d0e); b.box(0, 3.27, 2.2, 2.6, .1, 3, 0x222);
  for (const x of [-1.49, 1.49]) { b.box(x, 2.0, .3, .03, .08, L - 1.4, 0xd9b23a); b.box(x, 1.6, .3, .03, .05, L - 1.4, 0xa3211b); }
  buffers(b, L / 2 - .3, 1); return L;
}
export function wpDriver() { // one spoked driving wheel, axis along x
  const b = new Batch(), R = .86;
  b.add(T.wheel, 0, 0, 0, .16, R * 2, R * 2, 0x1a1a1c); b.add(T.wheel, .02, 0, 0, .17, R * 1.72, R * 1.72, 0x6d1712);
  for (let i = 0; i < 8; i++) b.add(T.tube, .1, 0, 0, .06, .09, R * 1.7, 0x1a1a1c, 0, i * Math.PI / 8);
  b.add(T.wheel, .1, 0, 0, .1, .44, .44, 0x1a1a1c); b.add(T.wheel, .16, .32, 0, .14, .16, .16, 0xb9bcc0);
  b.add(T.box, .09, -.78, 0, .08, .5, .9, 0x1a1a1c);
  return b.geometry();
}

// ---- coaches ----
const LIV = {
  raj: { body: 0xb22a2e, band: 0xc4c6c8, roof: SIL, lhb: 1 },
  lhb: { body: 0xb22a2e, band: 0xc4c6c8, roof: SIL, lhb: 1 },
  sh: { body: 0x3577c4, band: 0xc9cdd2, roof: SIL, lhb: 1 },
  dur: { body: 0x4c8e3b, band: 0xe6d43c, roof: SIL, lhb: 1 },
  tejas: { body: 0xe07d18, band: 0x6b3a12, roof: SIL, lhb: 1 },
  hum: { body: 0x2b5fa8, band: 0xe58a1f, roof: SIL, lhb: 1 },
  garib: { body: 0x2f7d47, stripe: 0xe6d43c, roof: 0x8d9094 },
  icf: { body: 0x24468a, band: 0x7fb0da, roof: 0x8d9094 },
  icfac: { body: 0xa8261d, band: 0xe9cf8e, roof: 0x9a9da1, ac2: 1 },                                  // the 2A blueprint: red with a cream window band
  old: { body: 0x7b2a22, stripe: 0xe2c044, roof: 0x77706a },
  heritage: { body: 0x6e1f1f, band: 0xe6d7a8, roof: 0x5e5a56 },
};
const LABEL = { a: 'c_a', b: 'c_b', h: 'c_h', s: 'c_s', gs: 'c_gs', pc: 'c_pc', slr: 'c_gs', eog: null, old: 'c_gs', oldslr: 'c_gs' };
function coach(b, q, A, type, kind) {
  const lv = (kind === 'icf' && ['a', 'b', 'h'].includes(type) ? LIV.icfac : LIV[kind]) || LIV.icf, lhb = !!lv.lhb, L = lhb ? 23.5 : 22.3, h = L / 2, Wd = 3.24, hw = Wd / 2, y0 = 1.05, bh = lhb ? 2.72 : 2.6;
  const ac = lhb || ['a', 'b', 'h', 'pc'].includes(type) || kind === 'garib';
  shadow(b, L);
  const dmp = lhb ? 0xd8b21c : 0x8a8c90;
  bogie(b, -(h - 3.5), 2, lhb ? 2.56 : 2.9, .46, 0x2a2a2e, false, dmp); bogie(b, h - 3.5, 2, lhb ? 2.56 : 2.9, .46, 0x2a2a2e, false, dmp);
  b.box(0, .8, 0, 2.7, .28, L - .9, UNDER);
  b.box(.55, .3, -2.2, 1.3, .5, 2.4, 0x34343a); b.box(-.6, .32, 2.6, 1.1, .48, 2.0, 0x3d3d42); if (ac) b.box(0, .28, .2, 2.2, .52, 1.6, 0x45464b);
  b.box(0, y0, 0, Wd, bh, L - .5, lv.body);
  for (const x of [-hw - .012, hw + .012]) {
    if (lv.band) b.box(x, y0 + .88, 0, .03, 1.12, L - .52, lv.band);
    if (lv.stripe) b.box(x, y0 + .62, 0, .03, .13, L - .52, lv.stripe);
    if (lhb) b.box(x, y0 + .02, 0, .03, .1, L - .52, 0x6a6c70);
  }
  const lug = type === 'slr' || type === 'oldslr' || type === 'eog';
  const span = L - 5.6, n = type === 'pc' ? 6 : type === 'eog' ? 3 : lug ? 6 : ac ? 9 : 10, wspan = lug ? span * .55 : span, z0 = lug ? -span / 2 : -wspan / 2;
  for (let i = 0; i < n; i++) {
    const z = z0 + wspan * (i + .5) / n;
    for (const x of [-hw - .03, hw + .03]) {
      if (ac) {
        const ww = wspan / n * .74, sx = Math.sign(x);
        b.box(x, y0 + 1.12, z, .05, .78, ww, GLASS, 0, .55);
        b.box(x - sx * .012, y0 + 1.07, z, .04, .88, ww + .1, 0x8e9196);                                    // window frame
        if (q && type !== 'eog') for (const s of [-1, 1]) q.quad(x + sx * .03, y0 + 1.5, z + s * ww * .38, ww * .24, .74, sx > 0 ? H : -H, A.curtain);
      }
      else {
        b.box(x, y0 + 1.1, z, .04, .66, 1.0, 0x231f1c, 0, .75);
        b.box(x * 1.008, y0 + 1.27, z, .03, .035, 1.0, 0xb5b5ae); b.box(x * 1.008, y0 + 1.44, z, .03, .035, 1.0, 0xb5b5ae); b.box(x * 1.008, y0 + 1.61, z, .03, .035, 1.0, 0xb5b5ae);
      }
    }
  }
  if (lug) for (const x of [-hw - .02, hw + .02]) {                                                // luggage or generator end
    b.box(x, y0 + .1, span * .32, .05, 2.0, 2.2, type === 'eog' ? 0x55585c : 0x3a2a22);
    if (type === 'eog') for (let i = 0; i < 6; i++) b.box(x * 1.006, y0 + .5 + i * .26, span * .32, .04, .08, 2.2, 0x2a2c2f);
    for (let i = 0; i < 5; i++) b.add(T.box, x * 1.004, y0 + .3, h - 1.2 + (i - 2) * .22, .03, 2.3, .12, i % 2 ? BLK : YEL, 0, .6);     // diagonal end stripes
  }
  for (const d of [-1, 1]) {
    const z = d * (h - 1.35);
    for (const x of [-hw - .02, hw + .02]) {
      b.box(x, y0 + .04, z, .06, 2.05, .86, 0x2a2420, 0, .3); b.box(x * 1.02, y0 + .55, z - .52, .04, 1.2, .04, YEL); b.box(x * 1.02, y0 + .55, z + .52, .04, 1.2, .04, YEL);
      b.box(x * .97, .52, z, .5, .06, .85, 0x3a3a3a);
    }
    b.box(0, y0 + .1, d * (h - .2), 1.5, 2.2, .25, 0x1e1e20);                                          // vestibule
    buffers(b, d * (h - .28), d);
  }
  if (lhb) { b.box(0, y0 + bh, 0, Wd - .22, .2, L - .6, lv.roof); b.box(0, y0 + bh + .2, 0, Wd - 1.2, .13, L - 1.2, lv.roof); for (let i = 0; i < 12; i++) b.box(0, y0 + bh + .2, -h + 1.6 + i * (L - 3.2) / 11, Wd - .5, .03, .06, 0x7d8185); }
  else {
    b.box(0, y0 + bh, 0, Wd - .16, .18, L - .6, lv.roof); b.box(0, y0 + bh + .18, 0, Wd - .9, .16, L - .8, lv.roof); b.box(0, y0 + bh + .34, 0, Wd - 1.9, .1, L - 1, lv.roof);
    if (!ac) for (let i = 0; i < 9; i++) for (const x of [-.7, .7]) b.cyl(x, y0 + bh + .32, -h + 2.6 + i * (L - 5.2) / 8, .16, .16, 0x5f5a55);
  }
  if (ac && type !== 'eog') for (const d of [-1, 1]) {                                            // roof mounted AC packages
    const z = d * (h - 3.1), yr = y0 + bh + (lhb ? .18 : .3);
    b.box(0, yr, z, 2.2, .34, 2.5, 0xb9bcbf); b.box(0, yr + .34, z, 2.0, .04, 2.3, 0x9a9da1);
    for (const c of [-.5, .5]) { b.cyl(c, yr + .34, z + .4, .32, .05, 0x2c2e31); b.cyl(c, yr + .38, z + .4, .06, .03, 0x6a6c70); }
    if (q) for (const x of [-1.11, 1.11]) q.quad(x, yr + .17, z - .5, .9, .26, x > 0 ? H : -H, A.vent);
  }
  const lab = LABEL[type];
  for (const x of [-hw - .05, hw + .05]) {
    const ry = x > 0 ? H : -H;
    if (lab && !lv.ac2) q.quad(x, y0 + 2.28, -(h - 3.0) * Math.sign(x), 1.5, .36, ry, A[lab]);
    if (type !== 'eog') q.quad(x, y0 + .3, (h - 3.0) * Math.sign(x), 1.1, .3, ry, A.coachno);
    if (type !== 'eog' && kind !== 'old' && kind !== 'heritage') q.quad(x, y0 + .42, 0, 2.7, .5, ry, A.dest);
    if (kind === 'old' || kind === 'heritage') q.quad(x, y0 + .45, 0, 2.0, .44, ry, A.ir);
    if (lv.ac2) {                                                                                     // yellow lettering as on the blueprint
      const sg = Math.sign(x), m = type === 'b' ? 'm3a' : 'm2a';
      q.quad(x * 1.002, y0 + 2.32, -sg * 4.6, 1.5, .38, ry, A.iryel); q.quad(x * 1.002, y0 + 2.32, -sg * .4, 2.6, .34, ry, A.irwap4);
      q.quad(x * 1.002, y0 + 2.3, sg * 4.4, 2.0, .5, ry, A[type === 'b' ? 'c3a' : 'c2a']);
      for (const d of [-1, 1]) q.quad(x * 1.002, y0 + 2.32, d * (h - 2.4), .5, .34, ry, A[m]);
      q.quad(x * 1.002, y0 + .62, 0, .34, .34, ry, A.roundel);
    }
  }
  return L;
}
// ---- Vande Bharat ----
function vande(b, q, A, cab) {
  const L = cab ? 24 : 23, h = L / 2, Wd = 3.24, hw = Wd / 2, y0 = 1.02, bh = 2.8, WH = 0xf0f0ec, BL = 0x1d4f9f;
  shadow(b, L); bogie(b, -(h - (cab ? 5.2 : 3.4)), 2, 2.5); bogie(b, h - 3.4, 2, 2.5);
  const zb = cab ? 2 : 0, Lb = cab ? L - 4.4 : L - .4;                                             // body centre and length
  b.box(0, .42, zb, Wd - .06, .62, Lb, 0x8b9096);                                                 // skirt
  b.box(0, y0, zb, Wd, bh, Lb, WH);
  for (const x of [-hw - .012, hw + .012]) {
    b.box(x, y0 + .95, zb + (cab ? .9 : 0), .03, 1.0, Lb - (cab ? 3.6 : 1.8), 0x12161a, 0, .5);
    b.box(x, y0 + .66, zb, .03, .2, Lb, BL); b.box(x, y0 + .52, zb, .03, .06, Lb, 0x6fa3dc);
    for (const d of cab ? [1] : [-1, 1]) {
      const zd = d * (h - 1.5);
      b.box(x * 1.004, y0 + .05, zd, .04, 2.1, 1.0, BL); b.box(x * 1.008, y0 + 1.0, zd, .04, .7, .5, GLASS, 0, .3);
      b.box(x * 1.008, y0 + .05, zd, .045, 2.1, .03, 0x0e2550);
      b.box(x * .97, .62, zd, .4, .05, 1.0, 0x8a8c90);                                                // retractable step
      q.quad(x * 1.03, y0 + 2.42, zd - d * 1.3, .9, .16, x > 0 ? H : -H, A.vbled);
    }
    for (let i = 0; i < 9; i++) b.box(x * 1.004, y0 + .95, zb - (Lb - 4) / 2 + i * (Lb - 4) / 8, .035, 1.0, .06, 0x05070a); // window pillars
    q.quad(x * 1.02, y0 + 2.3, zb, 3.4, .42, x > 0 ? H : -H, A.vbname);
  }
  b.box(0, y0 + bh, zb, Wd - .3, .16, Lb - .2, 0xb8bbbf); b.box(0, y0 + bh + .16, zb, 1.9, .26, Lb - 5, 0x9a9da1);
  for (const d of [-1, 1]) { b.box(0, y0 + bh + .16, zb + d * (Lb / 2 - 3.2), 2.3, .36, 2.4, 0xc9ccd0); for (const c of [-.5, .5]) b.cyl(c, y0 + bh + .52, zb + d * (Lb / 2 - 3.2), .3, .04, 0x2c2e31); }
  for (const z of [-4, 0, 4]) { b.box(0, .5, zb + z, 2.5, .5, 2.4, 0x5a5d62); for (let k = 0; k < 6; k++) b.box(0, .54, zb + z - 1 + k * .4, 2.56, .4, .04, 0x3a3c40); } // underslung equipment
  for (const d of cab ? [1] : [-1, 1]) for (let k = 0; k < 7; k++) b.box(0, y0 + .15, d * (h - .05 - k * .04), 2.3 - (k % 2) * .1, 2.5, .04, k % 2 ? 0x1a1a1c : 0x2a2a2d); // gangway bellows
  if (!cab) { b.push(0, y0 + bh + .42, 0); pantoBase(b, h - 4); b.pop(); }
  if (cab) {
    const zn = -h + 4.2, yc = y0 - .42 + 1.62;
    b.add(T.nose, 0, yc, zn, Wd, 3.24, 8.2, WH);
    b.add(T.nose, 0, yc + .38, zn + .02, Wd * .74, 2.56, 7.2, 0x10161b);                              // windscreen canopy
    b.add(T.nose, 0, yc - .66, zn + .02, Wd * 1.004, 1.5, 8.26, BL);                                // blue lower swoosh
    b.add(T.nose, 0, yc - 1.02, zn + .04, Wd * 1.008, 1.1, 8.3, 0x8b9096);
    for (const x of [-.42, .42]) b.add(T.sph, x, yc - .52, zn - 3.42, .2, .2, .2, 0xfff6d8, 0, 0, 0, 2);
    b.add(T.tube, 0, yc + 1.5, zn - .3, .3, .2, .2, 0xfff6d8, 0, 0, 0, 2);
    for (const x of [-.9, .9]) b.add(T.sph, x, yc - .7, zn - 3.1, .16, .1, .1, 0xff2a1a, 0, 0, 0, 0);       // tail lamps
    b.beam(-.5, yc + .2, zn - 3.85, .1, yc + .9, zn - 3.5, .03, 0x111); b.beam(.55, yc + .2, zn - 3.85, 1.0, yc + .8, zn - 3.4, .03, 0x111); // wipers
    b.box(0, .5, zn - 3.4, 2.7, .55, .3, 0x6b6e73); for (let i = -5; i <= 5; i++) b.box(i * .24, .5, zn - 3.56, .05, .5, .05, 0x3a3c40); // cowcatcher
    q.quad(0, yc - .3, zn - 4.1, .55, .55, Math.PI, A.roundel);
  }
  buffers(b, h - .3, 1);
  return L;
}
// ---- suburban EMU ----
function emu(b, q, A, cab) {
  const L = 21.3, h = L / 2, Wd = 3.5, hw = Wd / 2, y0 = 1.1, bh = 2.6, CR = 0xe9e3d0, PU = 0x5a3b8f;
  shadow(b, L, 3.4); bogie(b, -(h - 3.3), 2, 2.9); bogie(b, h - 3.3, 2, 2.9);
  b.box(0, .8, 0, 2.8, .3, L - .6, UNDER); b.box(0, .3, 0, 2.2, .5, 4, 0x38383d);
  b.box(0, y0, 0, Wd, bh, L - .3, CR);
  for (const x of [-hw - .012, hw + .012]) {
    b.box(x, y0 + .2, 0, .03, .55, L - .32, PU); b.box(x, y0 + 2.2, 0, .03, .14, L - .32, PU);
    for (let dno = 0; dno < 3; dno++) {
      const z = (dno - 1) * 6.2 + (cab ? 1.2 : 0);
      b.box(x, y0 + .02, z, .06, 2.05, 1.5, 0x1c1815, 0, .7); b.box(x * 1.01, y0 + .3, z, .04, 1.7, .05, YEL);
      for (let k = 0; k < 2; k++) person(b, x * .9, y0, z + (k ? .45 : -.4), x > 0 ? -H : H, { seed: dno * 7 + k + (x > 0 ? 3 : 0) });
      for (const dz of [-2.2, -3.4, 2.2, 3.4]) if (Math.abs(z + dz) < h - 1.6) { b.box(x, y0 + 1.15, z + dz, .04, .6, .9, 0x241f1b, 0, .7); b.box(x * 1.006, y0 + 1.35, z + dz, .03, .03, .9, 0xb5b5ae); b.box(x * 1.006, y0 + 1.55, z + dz, .03, .03, .9, 0xb5b5ae); }
    }
  }
  b.box(0, y0 + bh, 0, Wd - .2, .2, L - .4, 0x8d9094); b.box(0, y0 + bh + .2, 0, Wd - 1.4, .14, L - 1, 0x8d9094);
  if (cab) {
    const zf = -h + .15;
    b.box(0, y0, zf, Wd - .1, 1.25, .08, YEL); b.box(0, y0 + .5, zf - .01, Wd - .1, .16, .08, RED);
    for (const x of [-.82, .82]) b.box(x, y0 + 1.32, zf, 1.4, .85, .08, GLASS, 0, .15);
    b.add(T.tube, 0, y0 + 2.42, zf, .34, .34, .14, 0xfff1c4, 0, 0, 0, 2);
    for (const x of [-1.2, 1.2]) b.add(T.tube, x, y0 + .25, zf - .02, .22, .22, .1, 0xfff1c4, 0, 0, 0, 2);
    b.push(0, y0 + bh + .34, 0); pantoBase(b, -h + 5); b.pop();
    buffers(b, -h + .3, -1);
  } else if (q) q.quad(hw + .03, y0 + 2.0, -5, 1.5, .36, H, A.ladies);
  buffers(b, h - .3, 1);
  return L;
}
// ---- freight ----
function wagon(b, q, A, type, v) {
  const OX = 0x6f3a2c;
  if (type === 'bvan') {
    const L = 8.4; shadow(b, L); wheelset(b, -2, .46); wheelset(b, 2, .46);
    b.box(0, .85, 0, 2.9, .3, L - .4, UNDER); b.box(0, 1.15, 0, 3.0, 2.3, 4.6, OX); b.box(0, 3.45, 0, 3.2, .12, L - .6, 0x4a403a);
    for (const x of [-1.52, 1.52]) { b.box(x, 2.1, 0, .04, .6, .8, GLASS, 0, .6); for (const z of [-3.2, 3.2]) b.box(x * .95, 1.15, z, .05, 1.0, 1.6, OX); }
    for (const x of [-1.3, 1.3]) for (const z of [-3.9, 3.9]) b.box(x, 1.15, z, .08, 2.3, .08, OX);
    b.add(T.tube, .9, 2.4, L / 2 - .2, .2, .2, .1, 0xd01818, 0, 0, 0, 2); buffers(b, L / 2 - .3, 1); buffers(b, -L / 2 + .3, -1); return L;
  }
  const L = type === 'cont' ? 13.6 : type === 'tank' ? 12.4 : 10.7, h = L / 2;
  shadow(b, L); bogie(b, -(h - 1.9), 2, 2.0, .42); bogie(b, h - 1.9, 2, 2.0, .42);
  b.box(0, .85, 0, 2.9, .34, L - .5, UNDER); buffers(b, h - .3, 1); buffers(b, -h + .3, -1);
  if (type === 'boxn') {
    for (const x of [-1.55, 1.55]) { b.box(x, 1.19, 0, .1, 1.95, L - .7, OX); for (let i = 0; i < 9; i++) b.box(x * 1.04, 1.19, -h + .8 + i * (L - 1.6) / 8, .1, 1.95, .12, 0x5c2f23); b.box(x * 1.04, 3.08, 0, .16, .08, L - .7, 0x5c2f23); }
    for (const z of [-h + .4, h - .4]) b.box(0, 1.19, z, 3.1, 1.95, .1, OX);
    if (v % 5 !== 4) { b.blob(0, 2.5, 0, 3.0, 1.1, L - 1.0, 0x121213); b.box(0, 1.2, 0, 2.95, 1.5, L - .9, 0x121213); } else b.box(0, 1.2, 0, 3, .1, L - .8, 0x4a2a20);
  } else if (type === 'bcn') {
    b.box(0, 1.19, 0, 3.2, 2.5, L - .6, 0x7a3327); b.add(T.tube, 0, 3.6, 0, 3.2, .9, L - .6, 0x6a2c22);
    for (const x of [-1.62, 1.62]) { b.box(x, 1.3, 0, .05, 2.2, 2.2, 0x5f271e); for (let i = 0; i < 7; i++) b.box(x, 1.19, -h + .9 + i * (L - 1.8) / 6, .06, 2.5, .1, 0x5f271e); }
  } else if (type === 'tank') {
    const c = v % 2 ? 0x1c1c1e : 0xd8d8d2;
    b.add(T.tube, 0, 2.5, 0, 2.9, 2.9, L - 1.2, c); b.add(T.nose, 0, 2.5, -h + .6, 2.9, 2.9, .8, c); b.add(T.nose, 0, 2.5, h - .6, 2.9, 2.9, .8, c, Math.PI);
    b.cyl(0, 3.9, 0, .45, .35, 0x444); b.box(0, 3.95, 0, .8, .05, L - 3, 0x555); for (const x of [-1.47, 1.47]) b.box(x, 2.35, 0, .03, .3, L - 3, v % 2 ? 0xe6c11c : 0xb3261e);
  } else if (type === 'cont') {
    const cols = [0x1b4f9e, 0x8a2a22, 0x2c6e49, 0xc9601c, 0x7f8388, 0x284a6e];
    for (const [z, l] of v % 3 === 0 ? [[0, 12.2]] : [[-3.1, 6.05], [3.1, 6.05]]) {
      const c = cols[(v * 3 + (z > 0 ? 1 : 0)) % cols.length];
      b.box(0, 1.2, z, 2.44, 2.6, l, c); for (let i = 0; i < l / .6 - 1; i++) for (const x of [-1.23, 1.23]) b.box(x, 1.25, z - l / 2 + .5 + i * .6, .03, 2.5, .14, c + 0x0a0a0a);
      if (c === 0x1b4f9e && q) for (const x of [-1.25, 1.25]) q.quad(x, 2.9, z, 2.6, .65, x > 0 ? H : -H, A.concor);
    }
  }
  return L;
}

const cache = new Map();
// Each type is built three times: full detail, a middle one (6 sided round parts, no parts under 15 cm, plain bogies)
// and a far one (no parts under 45 cm, one drum per axle). Train swaps them by distance; parked rakes use full/middle cleanly.
export const LOD_NEAR = 70, LOD_FAR = 220;
const LEVELS = [[2, 0, 0], [1, 1, .15], [0, 1, .45]];

export function getVehicle(type, kind, A, v = 0) {
  const variant = (type === 'boxn' || type === 'tank' || type === 'cont') ? v % 6 : 0;
  const key = type + ':' + (['a', 'b', 'h', 's', 'gs', 'pc', 'slr', 'eog', 'old', 'oldslr'].includes(type) ? kind : '') + ':' + variant;
  let g = cache.get(key); if (g) return g;
  const geos = []; let dgeo = null, L, flip = false;
  for (const [det, lo, min] of LEVELS) {
    DET = det;
    const r = buildVehicle(type, kind, A, v, new Batch(lo, min), new Quads());
    DET = 2;
    geos.push(r.b.geometry());
    if (det === 2 && r.q.count) dgeo = r.q.mesh(A.mat).geometry;
    L = r.L;
    flip = r.flip;
  }
  g = { geo: geos[0], geo1: geos[1], geo2: geos[2], dgeo, len: L + .16, flip };
  cache.set(key, g); return g;
}

function buildVehicle(type, kind, A, v, b, q) {
  let L, flip = false;
  if (type === 'vbend' || type === 'emuend') { flip = true; b.push(0, 0, 0, Math.PI); q.push(0, 0, 0, Math.PI); }
  switch (type) {
    case 'wap7': L = 20.6; eloco(b, q, A.r, { L, bo: 4.6, ax: 3, body: 0xf1f1ed, stripe: 0xc2231f, roof: 0x8f9296, rake: .16, front: 'fwap7', num: 'n37132' }); break;
    case 'wap5': L = 18.2; eloco(b, q, A.r, { L, bo: 4.2, ax: 2, body: 0xf1f1ed, stripe: 0xc2231f, stripeH: .3, roof: 0x8f9296, rake: .34, front: 'fwap5', num: 'n30281' }); break;
    case 'wap4': L = 18.8; eloco(b, q, A.r, { L, bo: 4.3, ax: 3, body: 0xa8261d, band: 0xf0e2b0, bandY: 1.5, bandH: .2, stripe: 0xf0e2b0, stripeH: .06, skirt: 0x5a1812, roof: 0x7d7f83, rake: .1, style: 'louvre', front: 'fwap4' }); break;
    case 'wag9': L = 20.6; eloco(b, q, A.r, { L, bo: 4.6, ax: 3, body: 0x2c8a4b, stripe: 0xe8d21a, stripeH: .3, roof: 0x7d7f83, rake: .16, front: 'fwag9', num: 'n31248', guard: 0xe8d21a }); break;
    case 'wdm3a': L = wdm(b, q, A.r); break;
    case 'wp': L = wp(b, q, A.r); break;
    case 'tender': L = tender(b); break;
    case 'vbcab': case 'vbend': L = vande(b, q, A.r, true); break;
    case 'vb': L = vande(b, q, A.r, false); break;
    case 'emucab': case 'emuend': L = emu(b, q, A.r, true); break;
    case 'emu': L = emu(b, q, A.r, false); break;
    case 'boxn': case 'bcn': case 'tank': case 'cont': case 'bvan': L = wagon(b, q, A.r, type, v); break;
    default: L = coach(b, q, A.r, type, kind);
  }
  return { b, q, L, flip };
}

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
export function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(size, size, 1); return s;
}

const LOCO_T = new Set(['wap7', 'wap5', 'wap4', 'wag9', 'wdm3a', 'wp', 'tender', 'emucab', 'emuend']);
export class Train {
  constructor(scene, A, spec, opts = {}) {
    this.group = new THREE.Group(); scene.add(this.group); this.v = []; this.spec = spec;
    let off = 0;
    [spec.loco, ...spec.rake].forEach((t0, i) => {
      const rev = t0.endsWith('@r'), type = rev ? t0.slice(0, -2) : t0;                          // '@r': a banker coupled at the back, facing the other way
      const g = getVehicle(type, spec.rakeKind, A, i);
      const m = new THREE.LOD();
      const lv = [g.geo, g.geo1, g.geo2].map((geo) => {
        const x = new THREE.Mesh(geo, batchMat);
        x.castShadow = x.receiveShadow = true;
        return x;
      });
      m.addLevel(lv[0], 0);
      m.addLevel(lv[1], LOD_NEAR);
      m.addLevel(lv[2], LOD_FAR);
      m.rotation.order = 'YXZ';
      this.group.add(m);
      if (opts.decals && g.dgeo) lv[0].add(new THREE.Mesh(g.dgeo, A.mat));
      this.v.push({ m, len: g.len, off, type, rev, loco: LOCO_T.has(type) }); off += g.len;
    });
    this.v.forEach((vehicle, index) => attachRollingStockGLB(vehicle, spec, index));
    this.coach0 = Math.max(0, this.v.findIndex(o => !o.loco));                                   // first coach behind the engines
    this.length = off; this.loco = this.v[0].m; this.locoLen = this.v[0].len;
    this.head = glowSprite(0xfff0c8, 5); this.head.position.set(0, 3.5, -this.locoLen / 2 - .2); this.loco.add(this.head); this.head.visible = false; // headlights default OFF; Train.update enables them only when the player switches them on
    const last = this.v[this.v.length - 1];
    this.tail = glowSprite(0xff2a1a, 1.6); this.tail.position.set(.9, 1.6, last.len / 2 + .05); last.m.add(this.tail);
    if (spec.loco === 'wp') {                                                                   // turning wheels and rods
      const g = wpDriver(); this.drivers = []; this.rods = [];
      for (const sd of [-1, 1]) {
        for (const z of [-1.75, .15, 2.05]) { const w = new THREE.Mesh(g, batchMat); w.castShadow = true; w.position.set(sd * .92, .86, z); if (sd < 0) w.rotation.y = Math.PI; this.loco.add(w); this.drivers.push({ w, sd }); }
        const rb = new Batch(); rb.box(0, -.06, .15, .07, .14, 4.0, 0xc4c7cb); rb.box(0, -.05, -2.9, .06, .1, 2.2, 0xc4c7cb);
        const rod = rb.mesh(); rod.matrixAutoUpdate = true; this.loco.add(rod); this.rods.push({ rod, sd });
      }
    }
    this.pantos = [];
    this.doorPanels = [];
    const elocoTypes = new Set(['wap7', 'wap5', 'wap4', 'wag9']);
    const coachDoorTypes = new Set(['a', 'b', 'h', 's', 'gs', 'pc', 'slr', 'old', 'oldslr']);
    const doorGeoStd = new THREE.BoxGeometry(0.055, 2.04, 0.84);
    const doorGlassGeoStd = new THREE.BoxGeometry(0.068, 0.56, 0.44);
    const doorGeoEmu = new THREE.BoxGeometry(0.055, 2.02, 0.72);
    const doorMatDark = new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.55, metalness: 0.25 });
    const doorMatLhb = new THREE.MeshStandardMaterial({ color: 0x9c221d, roughness: 0.42, metalness: 0.2 });
    const doorMatIcf = new THREE.MeshStandardMaterial({ color: 0x203c75, roughness: 0.45, metalness: 0.2 });
    const doorMatEmu = new THREE.MeshStandardMaterial({ color: 0x4d337b, roughness: 0.48, metalness: 0.22 });
    const doorGlassMat = new THREE.MeshStandardMaterial({ color: 0x16242e, roughness: 0.12, metalness: 0.45 });
    const isLhbKind = ['raj', 'lhb', 'sh', 'dur', 'tejas', 'hum'].includes(spec.rakeKind);
    const isOldKind = spec.rakeKind === 'old' || spec.rakeKind === 'heritage';

    this.v.forEach((o) => {
      const Lraw = o.len - 0.35;
      const h = Lraw / 2;
      if (elocoTypes.has(o.type)) {
        // Front panto rests lowered; rear panto actively tracks 25kV lift state
        const frontPanto = createArticulatedPantographRig(1.674, 0.49);
        frontPanto.position.set(0, 3.96, -(h - 3.5));
        frontPanto.userData.setLift(0);
        o.m.add(frontPanto);

        const rearPanto = createArticulatedPantographRig(1.674, 0.49);
        rearPanto.position.set(0, 3.96, h - 3.5);
        rearPanto.userData.setLift(0);
        o.m.add(rearPanto);
        this.pantos.push({ rig: rearPanto, active: true }, { rig: frontPanto, active: false });
      } else if (o.type === 'emucab') {
        const emuPanto = createArticulatedPantographRig(1.594, 0.48);
        emuPanto.position.set(0, 4.04, -h + 5);
        emuPanto.userData.setLift(0);
        o.m.add(emuPanto);
        this.pantos.push({ rig: emuPanto, active: true });
      } else if (o.type === 'emuend') {
        const emuPantoEnd = createArticulatedPantographRig(1.594, 0.48);
        emuPantoEnd.position.set(0, 4.04, h - 5);
        emuPantoEnd.rotation.y = Math.PI;
        emuPantoEnd.userData.setLift(0);
        o.m.add(emuPantoEnd);
        this.pantos.push({ rig: emuPantoEnd, active: false });
      }

      if (coachDoorTypes.has(o.type)) {
        const leafMat = isOldKind ? doorMatDark : isLhbKind ? doorMatLhb : doorMatIcf;
        const hw = 1.62;
        for (const d of [-1, 1]) {
          const zBay = d * (h - 1.35);
          for (const xSign of [-1, 1]) {
            const side = xSign < 0 ? (o.rev ? 'right' : 'left') : (o.rev ? 'left' : 'right');
            const leaf = new THREE.Group();
            const panel = new THREE.Mesh(doorGeoStd, leafMat);
            const win = new THREE.Mesh(doorGlassGeoStd, doorGlassMat);
            win.position.y = 0.34;
            leaf.add(panel, win);
            const closedX = xSign * (hw + 0.025);
            const openX = xSign * (hw + 0.075);
            const closedZ = zBay;
            const openZ = zBay - d * 0.78;
            leaf.position.set(closedX, 1.05 + 1.04, closedZ);
            o.m.add(leaf);
            this.doorPanels.push({ mesh: leaf, side, closedX, openX, closedZ, openZ });
          }
        }
      } else if (o.type === 'emu' || o.type === 'emucab' || o.type === 'emuend') {
        const cab = o.type === 'emucab' || o.type === 'emuend';
        const hw = 1.75;
        for (let dno = 0; dno < 3; dno++) {
          const zCenter = (dno - 1) * 6.2 + (cab ? 1.2 : 0);
          for (const xSign of [-1, 1]) {
            const side = xSign < 0 ? (o.rev ? 'right' : 'left') : (o.rev ? 'left' : 'right');
            for (const leafHalf of [-1, 1]) {
              const leaf = new THREE.Mesh(doorGeoEmu, doorMatEmu);
              const closedX = xSign * (hw + 0.025);
              const openX = xSign * (hw + 0.065);
              const closedZ = zCenter + leafHalf * 0.36;
              const openZ = closedZ + leafHalf * 0.64;
              leaf.position.set(closedX, 1.1 + 1.03, closedZ);
              o.m.add(leaf);
              this.doorPanels.push({ mesh: leaf, side, closedX, openX, closedZ, openZ });
            }
          }
        }
      }
    });

    this._lastLeftDoor = -1;
    this._lastRightDoor = -1;
    this.s = 0; this.dir = 1; this.spin = 0;
    this.derailed = false; this.derailProgress = 0;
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
  // head position s along the route, dir +1 (same way as the player) or -1, lat(s) = sideways offset of its track
  // v = speed in m/s: the coaches lean into curves and rock a little on the rail joints
  place(R, s, dir, lat, v = 0) {
    this.s = s; this.dir = dir; const k = Math.min(1, v / 22);
    const dAmt = this.derailed ? this.derailProgress : 0;
    for (let i = 0; i < this.v.length; i++) {
      const o = this.v[i];
      const c = s - dir * (o.off + o.len / 2), f = c + dir * o.len * .33, r = c - dir * o.len * .33;
      const xf = R.cx(f) + lat(f), xr = R.cx(r) + lat(r);
      let px = (xf + xr) / 2;
      let py = RAIL + Math.abs(Math.sin(c * .241)) * .012 * k;
      let ry = Math.atan2(-(xf - xr), dir * o.len * .66) + (o.rev ? Math.PI : 0);
      let rz = (o.rev ? dir : -dir) * Math.max(-.045, Math.min(.045, R.curv(c) * v * v * .07)) + (Math.sin(c * .173 + o.off) * .006 + Math.sin(c * .061) * .005) * k;
      let rx = 0;

      if (dAmt > 0.001) {
        const localP = Math.max(0, Math.min(1, dAmt * 1.3 - i * 0.07));
        const sign = i % 2 === 0 ? 1 : -1;
        const decay = Math.max(0.28, 1 - i * 0.08);
        px += sign * localP * 1.85 * decay;
        py -= localP * 0.34 * decay;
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
  roll(dist) {
    if (!this.drivers || this.derailed) return;
    this.spin += dist / .86;
    for (const d of this.drivers) d.w.rotation.x = -this.spin * d.sd * (d.sd < 0 ? -1 : 1);
    for (const r of this.rods) { const a = this.spin + (r.sd > 0 ? 0 : Math.PI / 2); r.rod.position.set(r.sd * 1.12, .86 + Math.sin(a) * .32, -Math.cos(a) * .32); }
  }
  setLights(night) { this.head.material.opacity = .55 + night * .45; this.head.scale.setScalar(4 + night * 5); this.tail.material.opacity = .5 + night * .5; }
  dispose() { this.group.parent && this.group.parent.remove(this.group); }
}