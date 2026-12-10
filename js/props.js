import { ADS, adKey } from './signs.js';
// People, animals, road vehicles, trees and buildings. All pushed into a Batch.
import { T, rng } from './geo.js';

const SKIN = [0xb07a52, 0x8d5a3a, 0xc68e63, 0x7a4a2c, 0xa56a43];
const SHIRT = [0xf2f0ea, 0x9cc3e6, 0xd9d2b0, 0x6f8fb8, 0xb84a3a, 0x5a7d4f, 0xe8b54a, 0xc7c7c7, 0x3d5a80, 0xf0c9a0, 0x8e6bb0];
const PANT = [0x4a4a52, 0x5a4636, 0x27324a, 0xe8e4d8, 0x3a3a3a, 0x6b6257];
const SAREE = [0xd81b60, 0xf9a825, 0x00897b, 0x6a1b9a, 0xe53935, 0x1e88e5, 0xef6c00, 0x2e7d32, 0xc2185b, 0xfdd835, 0x26a69a, 0xad1457];
const HAIR = 0x16110d;
const UNIFORM = { coolie: [0xc62828, 0x4a4a52], sadhu: [0xe8741a, 0xe8741a], sm: [0xf4f4f0, 0xf4f4f0], police: [0xb59d6a, 0xb59d6a], gang: [0xf26a1b, 0x3d4a66], vendor: [0xe9e4d4, 0x7d6a55] };
const pick = (a, r) => a[(r * a.length) | 0];
// the local look of street vehicles, set by the station being built: auto = [body, hood] colours
export const LOOK = { auto: null, taxi: false };
const H = Math.PI / 2;

// kind: man woman coolie vendor sadhu kid sm police gang sit squat farmer wave
// In a world chunk (b.actors is set) standing people are not baked into the mesh: they become actors that
// people.js draws and moves. o.fixed keeps one as a statue, o.zone / b.zone says where it may walk.
export function person(b, x, y, z, ry, o = {}) {
  const r = rng((o.seed || 1) * 9973 + 17); const kind = o.kind || (r() < .38 ? 'woman' : 'man');
  const s = kind === 'kid' ? .66 : .94 + r() * .12, skin = pick(SKIN, r());
  if (b.actors && kind !== 'sit' && kind !== 'squat' && !o.fixed) {
    let top = pick(SHIRT, r()), low = pick(PANT, r()); const fem = kind === 'woman' || (kind === 'farmer' && r() < .5), u = UNIFORM[kind]; if (u) { top = u[0]; low = u[1]; }
    const e = b.M.elements, sa = pick(SAREE, r()), sb = pick(SAREE, r()), k = r();
    b.actors.push({ x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[5] * y + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14], ry: ry + Math.atan2(e[8], e[10]), kind, s, skin, top, low, fem, sa, sb, seed: o.seed || 1,
      hat: kind === 'sm' ? 0x1b1b2a : kind === 'police' ? 0x5a4a2a : kind === 'coolie' ? 0xc62828 : kind === 'sadhu' ? 0x3a2a1c : kind === 'gang' ? 0xe8c21a : fem ? (k < .5 ? sa : HAIR) : k < .12 ? 0xe9e4d4 : HAIR,
      sleeve: r() < .5, bag: !fem && kind === 'man' && !o.bare && r() < .3 ? pick([0x2b4a7a, 0x7a3b2a, 0x3a3a3a, 0x1f5a3a, 0x8a1c1c], r()) : 0, load: [pick([0x2b4a7a, 0x7a3b2a, 0x3a3a3a, 0x8a1c1c], r()), pick([0x9a7a4a, 0x455a3a, 0x222222, 0xb89a5a], r())],
      zone: o.zone || b.zone || null, roam: o.roam || 0, stay: !!o.stay });
    return;
  }
  b.push(x, y, z, ry);
  const sit = kind === 'sit', squat = kind === 'squat';
  const hip = (sit ? .45 : squat ? .28 : .82) * s;
  let top = pick(SHIRT, r()), low = pick(PANT, r()), fem = kind === 'woman' || (kind === 'sit' && r() < .4) || (kind === 'farmer' && r() < .5);
  if (kind === 'coolie') { top = 0xc62828; low = 0x4a4a52; }
  if (kind === 'sadhu') { top = 0xe8741a; low = 0xe8741a; }
  if (kind === 'sm') { top = 0xf4f4f0; low = 0xf4f4f0; }
  if (kind === 'police') { top = 0xb59d6a; low = 0xb59d6a; }
  if (kind === 'gang') { top = 0xf26a1b; low = 0x3d4a66; }
  if (kind === 'vendor') { top = 0xe9e4d4; low = 0x7d6a55; }
  if (fem) {
    const sa = pick(SAREE, r()), sb = pick(SAREE, r());
    if (sit || squat) b.box(0, 0, .1 * s, .5 * s, hip, .55 * s, sa); else b.add(T.taper, 0, 0, 0, .52 * s, hip, .42 * s, sa);
    b.box(0, hip, 0, .4 * s, .56 * s, .24 * s, sb); b.add(T.box, .06 * s, hip + .02, .02, .16 * s, .62 * s, .27 * s, sa, 0, 0, -.5);                  // pallu
    b.add(T.cyl6, 0, hip + .57 * s, 0, .2 * s, .24 * s, .21 * s, skin); b.box(0, hip + .7 * s, -.04 * s, .23 * s, .14 * s, .22 * s, r() < .5 ? sa : HAIR); b.box(0, hip + .56 * s, -.13 * s, .12 * s, .14 * s, .1 * s, HAIR);
    for (const sx of [-1, 1]) b.box(sx * .25 * s, hip + .1 * s, 0, .09 * s, .46 * s, .1 * s, skin);
  } else {
    if (sit) { for (const sx of [-1, 1]) { b.box(sx * .11 * s, hip - .12 * s, .22 * s, .15 * s, .15 * s, .5 * s, low); b.box(sx * .11 * s, 0, .42 * s, .13 * s, hip, .14 * s, low); } }
    else if (squat) { for (const sx of [-1, 1]) b.box(sx * .13 * s, 0, .12 * s, .16 * s, hip + .1 * s, .34 * s, low); }
    else if (low === 0xe8e4d8 || kind === 'sadhu' || kind === 'farmer') b.box(0, 0, 0, .4 * s, hip, .26 * s, low);                                         // dhoti / lungi
    else for (const sx of [-1, 1]) b.box(sx * .11 * s, 0, 0, .16 * s, hip, .18 * s, low);
    b.box(0, hip, 0, .42 * s, .58 * s, .24 * s, top);
    if (kind === 'gang') b.box(0, hip + .2 * s, 0, .44 * s, .08 * s, .26 * s, 0xe8e86a);
    b.add(T.cyl6, 0, hip + .59 * s, 0, .2 * s, .24 * s, .21 * s, skin);
    if (kind === 'sadhu') { b.box(0, hip + .78 * s, 0, .2 * s, .14 * s, .2 * s, 0x3a2a1c); b.box(0, hip + .5 * s, .1 * s, .16 * s, .2 * s, .06 * s, 0xb9b9b2); }
    else if (kind === 'sm' || kind === 'police') b.box(0, hip + .8 * s, .01, .25 * s, .08 * s, .27 * s, kind === 'sm' ? 0x1b1b2a : 0x5a4a2a);
    else if (kind === 'coolie' || r() < .12) b.box(0, hip + .8 * s, 0, .25 * s, .07 * s, .25 * s, kind === 'coolie' ? 0xc62828 : 0xe9e4d4);                    // gamcha / cap
    else b.box(0, hip + .76 * s, -.02 * s, .22 * s, .09 * s, .23 * s, HAIR);
    const up = kind === 'wave' || kind === 'coolie' || kind === 'sm';
    for (const sx of [-1, 1]) {
      if (up && (sx > 0 || kind === 'coolie')) b.box(sx * .26 * s, hip + .45 * s, 0, .09 * s, .5 * s, .1 * s, kind === 'coolie' ? top : skin);
      else b.box(sx * .26 * s, hip + .06 * s, 0, .09 * s, .5 * s, .1 * s, r() < .5 ? top : skin);
    }
    if (kind === 'coolie') { b.box(0, hip + .88 * s, 0, .62, .26, .42, pick([0x2b4a7a, 0x7a3b2a, 0x3a3a3a, 0x8a1c1c], r())); b.box(.02, hip + 1.14 * s, 0, .5, .2, .36, pick([0x9a7a4a, 0x455a3a, 0x222, 0xb89a5a], r())); }
    if (kind === 'sm') b.box(.3 * s, hip + .95 * s, 0, .03, .5, .34, 0x1f9d48);                                                                              // green flag
    if (kind === 'vendor') { b.cyl(.34 * s, hip + .02, .12, .1, .22, 0xb9bcc0); b.box(-.32 * s, hip - .05, .1, .22, .2, .22, 0xd9c08a); }                     // kettle and basket
  }
  if (kind !== 'coolie' && kind !== 'kid' && !o.bare && r() < .3) b.box(.34 * s, 0, 0, .2, .46, .36, pick([0x2b4a7a, 0x7a3b2a, 0x3a3a3a, 0x1f5a3a, 0x8a1c1c], r()));   // a bag by the feet
  b.pop();
}

export function cow(b, x, y, z, ry, seed = 1, kind = 'cow') {
  const r = rng(seed * 311 + 5), c = kind === 'buffalo' ? 0x1c1a19 : pick([0xece6d6, 0xd9cdb4, 0x8a5a3a, 0xece6d6, 0x4a3628], r()), s = kind === 'goat' ? .45 : kind === 'dog' ? .32 : 1;
  b.push(x, y, z, ry);
  b.box(0, .62 * s, 0, .56 * s, .62 * s, 1.45 * s, c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * .2 * s, 0, sz * .56 * s, .13 * s, .64 * s, .14 * s, c);
  b.box(0, .95 * s, -.95 * s, .3 * s, .36 * s, .52 * s, c); b.box(0, .78 * s, -.78 * s, .28 * s, .5 * s, .3 * s, c);
  if (kind === 'cow') { b.blob(0, 1.2 * s, -.45, .34, .28, .44, c); for (const sx of [-1, 1]) b.box(sx * .17, 1.3, -.9, .05, .2, .05, 0xd8d0b8); }
  if (kind === 'buffalo') for (const sx of [-1, 1]) b.add(T.box, sx * .26, 1.22, -.85, .3, .06, .08, 0x2a2725, sx * .5);
  b.box(0, .7 * s, .76 * s, .05 * s, .5 * s, .05 * s, c);
  b.pop();
}

// road vehicles: auto truck car taxi bus bike cycle tractor cart thela ambassador
export function vehicle(b, q, A, kind, x, y, z, ry, seed = 1) {
  const r = rng(seed * 733 + 3); b.push(x, y, z, ry); if (q) q.push(x, y, z, ry);
  const wheels = (hw, zs, rad = .3) => { for (const sx of [-1, 1]) for (const wz of zs) b.add(T.wheel, sx * hw, rad, wz, .18, rad * 2, rad * 2, 0x1a1a1a); };
  if (kind === 'auto') {
    const c = LOOK.auto ? LOOK.auto[0] : r() < .5 ? 0xe8c21a : 0x1a1a1a, t = LOOK.auto ? LOOK.auto[1] : c === 0xe8c21a ? 0x1f7a3a : 0xe8c21a;
    b.box(0, .25, .25, 1.3, .7, 1.7, c); b.add(T.wedge, 0, .25, -1.0, 1.0, .7, .8, c, Math.PI); b.box(0, .95, .3, 1.32, .75, 1.6, t); b.box(0, .95, -.55, 1.1, .6, .06, 0x1d2a33);
    b.add(T.wheel, 0, .22, -1.1, .12, .44, .44, 0x1a1a1a); wheels(.62, [.7], .22);
  } else if (kind === 'truck') {
    const cab = pick([0xd9641f, 0x1f6fb5, 0xb3261e, 0xe8c21a], r()), body = pick([0x8a5a2a, 0x2c6e49, 0x7a3327, 0x1b4f9e], r());
    b.box(0, .7, -2.6, 2.3, 1.9, 1.9, cab); b.box(0, 1.7, -3.56, 2.0, .7, .05, 0x1d2a33); b.box(0, 2.6, -2.4, 2.4, .35, 1.4, body);
    b.box(0, .9, .9, 2.4, 1.9, 5.0, body); b.box(0, .9, .9, 2.44, .25, 5.0, 0xe8c21a); b.box(0, 2.3, .9, 2.44, .12, 5.0, 0xb3261e); b.box(0, 2.8, .9, 2.2, .5, 4.8, pick([0x8a8478, 0x3a5a3a, 0x6b6257], r()));
    wheels(1.05, [-2.6, 1.6, 2.7], .5); if (q) q.quad(0, 1.6, 3.42, 2.0, .5, 0, A.horn);
  } else if (kind === 'bus') {
    const c = pick([0xb3261e, 0x2c8a4b, 0x1f6fb5, 0xe9e3d0], r());
    b.box(0, .55, 0, 2.5, 2.5, 10, c); b.box(0, 1.7, 0, 2.54, .8, 9.2, 0x1d2a33, 0, .4); b.box(0, 1.25, 0, 2.54, .15, 10, 0xf2efe4); b.box(0, 3.05, .4, 2.0, .3, 6, 0x6b6257); wheels(1.1, [-3.4, 3.2], .5);
  } else if (kind === 'car' || kind === 'taxi') {
    const c = kind === 'taxi' ? 0x1a1a1a : pick([0xf2f2ee, 0xc7c7c7, 0x8a1c1c, 0x2b3a55, 0xf2f2ee], r());
    b.box(0, .3, 0, 1.6, .65, 3.8, c); b.box(0, .95, .15, 1.5, .6, 2.1, kind === 'taxi' ? 0xe8c21a : c); b.box(0, 1.0, .15, 1.54, .42, 1.9, 0x1d2a33); wheels(.8, [-1.2, 1.2], .3);
  } else if (kind === 'bike' || kind === 'cycle') {
    const m = kind === 'bike';
    b.add(T.wheel, 0, .32, -.65, .1, .64, .64, 0x1a1a1a); b.add(T.wheel, 0, .32, .65, .1, .64, .64, 0x1a1a1a);
    b.box(0, .4, 0, m ? .3 : .06, m ? .45 : .5, 1.2, m ? pick([0x1a1a1a, 0xb3261e, 0x1f4e9c], r()) : 0x2a2a2a); b.box(0, .85, -.55, .6, .05, .05, 0x444);
    person(b, 0, .42, .1, Math.PI, { seed: seed + 5, kind: 'sit', bare: 1 });
  } else if (kind === 'tractor') {
    const c = pick([0xb3261e, 0x1f6fb5, 0x2c8a4b], r());
    b.box(0, .7, -.6, .9, .7, 1.8, c); b.box(0, .8, .7, 1.3, .5, 1.0, c); b.cyl(.2, 1.4, -1.0, .05, .7, 0x333);
    for (const sx of [-1, 1]) { b.add(T.wheel, sx * .75, .75, .8, .4, 1.5, 1.5, 0x1a1a1a); b.add(T.wheel, sx * .6, .4, -1.2, .22, .8, .8, 0x1a1a1a); }
    person(b, 0, 1.0, .8, Math.PI, { seed, kind: 'sit', bare: 1 });
    b.box(0, .6, 4.0, 2.0, .9, 3.6, 0x6f4a2a); b.blob(0, 1.4, 4.0, 2.2, 1.6, 3.6, 0xc9a94e); wheels(1.0, [4.4], .45);                         // trolley of straw
  } else if (kind === 'cart') {
    b.box(0, .8, 1.4, 1.5, .12, 2.6, 0x7a5a36); for (const sx of [-1, 1]) b.add(T.wheel, sx * .85, .7, 1.6, .08, 1.4, 1.4, 0x5a3f24);
    b.blob(0, .92, 1.5, 1.6, 1.0, 2.4, 0xc9a94e); cow(b, -.45, 0, -1.0, 0, seed, 'cow'); cow(b, .45, 0, -1.0, 0, seed + 1, 'cow'); person(b, 0, .92, .2, Math.PI, { seed, kind: 'sit', bare: 1 });
  } else if (kind === 'thela') {
    b.box(0, .75, 0, 1.2, .1, 1.9, 0x2f6fa8); for (const sx of [-1, 1]) for (const wz of [-.6, .6]) b.add(T.wheel, sx * .62, .34, wz, .06, .68, .68, 0x333);
    const fc = pick([[0xe9a21c, 0xf2c230], [0x7fae2c, 0xd8452a], [0xf2d23a, 0xe86a1c]], r());
    for (let i = 0; i < 14; i++) b.add(T.blob0, -.45 + (i % 4) * .3, .85 + ((i / 8) | 0) * .12, -.7 + ((i / 4) | 0) * .42, .26, .22, .26, fc[i % 2]);
    b.box(0, .85, 0, .03, 1.3, .03, 0x555); b.box(0, 2.1, 0, 1.4, .04, 2.0, pick([0xd8452a, 0x2f6fa8, 0xe9c21a], r()));
  }
  b.pop(); if (q) q.pop();
}

// trees. Upgraded realistic multi-branch trunks, flared root bases, layered asymmetric canopies & LOD.
// Preserves all original Indian tree species + adds Gulmohar while maintaining mobile-friendly batch counts.
export function tree(b, type, x, y, z, s, r, near = true) {
  const B = near ? T.blob : T.blob0;
  const v = r();
  const F = (...a) => { while (a.length < 11) a.push(0); a[11] = -1; return b.add(...a); }; // foliage sways in wind
  const g = (c, d = 0) => {
    const k = Math.max(0.4, 1 + (v - 0.5) * 0.24 + d);
    return ((Math.min(255, ((c >> 16) & 255) * k) | 0) << 16)
      | ((Math.min(255, ((c >> 8) & 255) * k) | 0) << 8)
      | (Math.min(255, (c & 255) * k) | 0);
  };

  // Helper: organic leaning trunk + flared root buttress + angled boughs + multi-layered asymmetric canopy
  const buildBranchedCrown = (trunkH, trunkR, crownW, crownH, barkCol, leafCols, boughs, banyanRoots = false) => {
    const leanX = (v - 0.5) * 0.65 * s;
    const leanZ = (r() - 0.5) * 0.65 * s;
    // Root flare + lower trunk + upper crooked trunk
    b.add(T.taper, x, y, z, trunkR * 1.45, trunkH * 0.24, trunkR * 1.45, barkCol);
    b.beam(x, y, z, x + leanX * 0.45, y + trunkH * 0.55, z + leanZ * 0.45, trunkR * 0.86, barkCol);
    b.beam(x + leanX * 0.45, y + trunkH * 0.55, z + leanZ * 0.45, x + leanX, y + trunkH, z + leanZ, trunkR * 0.62, barkCol);

    const topX = x + leanX, topY = y + trunkH, topZ = z + leanZ;
    // Core crown mass (shaded inner + bright upper dome)
    F(B, topX, topY - crownH * 0.14, topZ, crownW * 0.74, crownH * 0.66, crownW * 0.74, g(leafCols[0], -0.10), v * 6);
    F(B, topX + crownW * 0.08, topY + crownH * 0.16, topZ - crownW * 0.06, crownW * 0.64, crownH * 0.54, crownW * 0.64, g(leafCols[1], 0.08), v * 4);

    if (near) {
      for (let i = 0; i < boughs; i++) {
        const a = (i / boughs) * Math.PI * 2 + v * 2.1 + (r() - 0.5) * 0.35;
        const reach = crownW * (0.34 + r() * 0.18);
        const startY = y + trunkH * (0.58 + (i % 3) * 0.13);
        const tipX = topX + Math.cos(a) * reach;
        const tipZ = topZ + Math.sin(a) * reach;
        const tipY = topY + crownH * (0.04 + (r() - 0.35) * 0.24);
        // Visible structural wooden branch
        b.beam(x + leanX * 0.7, startY, z + leanZ * 0.7, tipX, tipY, tipZ, trunkR * 0.32, barkCol);
        // Layered foliage sub-clusters along and at the branch tip (eliminates single-blob look!)
        const cw = crownW * (0.34 + r() * 0.14);
        const ch = crownH * (0.30 + r() * 0.14);
        const col = leafCols[i % leafCols.length];
        F(B, tipX, tipY - ch * 0.15, tipZ, cw, ch, cw * (0.85 + r() * 0.3), g(col, (i % 2 ? 0.10 : -0.06)), a);
        F(B, (topX + tipX) * 0.5, tipY + ch * 0.28, (topZ + tipZ) * 0.5, cw * 0.76, ch * 0.72, cw * 0.76, g(col, 0.14), a + 1.1);
        // Banyan hanging aerial prop roots descending cleanly to ground
        if (banyanRoots && i < 5) {
          const rx = topX + Math.cos(a) * reach * 0.68;
          const rz = topZ + Math.sin(a) * reach * 0.68;
          b.cyl(rx, y, rz, 0.11 * s, tipY - y, 0x746350);
        }
      }
    } else {
      // Lightweight distance LOD silhouette (3 staggered clusters instead of 1 blob)
      for (let i = 0; i < 2; i++) {
        const a = v * 6 + i * 2.8;
        F(T.blob0, topX + Math.cos(a) * crownW * 0.26, topY - crownH * 0.04, topZ + Math.sin(a) * crownW * 0.26, crownW * 0.58, crownH * 0.52, crownW * 0.58, g(leafCols[i % leafCols.length], 0.04), a);
      }
    }
  };

  switch (type) {
    case 'mango':
      buildBranchedCrown(4.8 * s, 0.62 * s, 9.6 * s, 7.6 * s, 0x4b3929, [0x265423, 0x31692c, 0x3d7d34], 5);
      break;
    case 'neem':
      buildBranchedCrown(6.2 * s, 0.52 * s, 8.8 * s, 7.2 * s, 0x574534, [0x3d6e2e, 0x4d8239, 0x5d9444], 6);
      break;
    case 'gulmohar':
      buildBranchedCrown(4.8 * s, 0.56 * s, 11.2 * s, 5.2 * s, 0x5f544a, [0xd93822, 0xea580c, 0x3c762b, 0xef4444], 6);
      break;
    case 'banyan':
      buildBranchedCrown(5.6 * s, 1.35 * s, 16.5 * s, 9.2 * s, 0x675645, [0x265423, 0x30632a, 0x3b7232], 6, true);
      break;
    case 'orange':
      buildBranchedCrown(2.4 * s, 0.34 * s, 4.4 * s, 3.8 * s, 0x4c3b2a, [0x2c6628, 0x387a32], 4);
      if (near) for (let i = 0; i < 6; i++) b.add(T.blob0, x + Math.cos(i * 2.1) * 1.4 * s, y + 3.0 * s + (i % 3) * 0.4 * s, z + Math.sin(i * 2.1) * 1.4 * s, 0.28, 0.28, 0.28, 0xf28a1c);
      break;
    case 'teak':
      buildBranchedCrown(9.4 * s, 0.52 * s, 7.2 * s, 7.4 * s, 0x665a4d, [0x4c6e29, 0x5c8033, 0x6b8f3e], 5);
      break;
    case 'sal': {
      // Tall straight North Indian Sal timber tree with multi-tiered crown
      const th = 11.8 * s;
      b.add(T.taper, x, y, z, 0.72 * s, th * 0.25, 0.72 * s, 0x483d34);
      b.add(T.taper, x, y + th * 0.2, z, 0.52 * s, th * 0.8, 0.52 * s, 0x4e4238);
      const tiers = near ? 4 : 2;
      for (let i = 0; i < tiers; i++) {
        const frac = i / Math.max(1, tiers - 1);
        const ty = y + th * (0.56 + frac * 0.40);
        const tw = (7.2 - frac * 3.4) * s;
        F(B, x + (r() - 0.5) * 0.7 * s, ty, z + (r() - 0.5) * 0.7 * s, tw, 2.8 * s, tw * 0.92, g(0x315c29, frac * 0.14), v * 6 + i);
        if (near && i < tiers - 1) {
          const a = v * 5 + i * 2.2;
          F(B, x + Math.cos(a) * tw * 0.34, ty - 0.4 * s, z + Math.sin(a) * tw * 0.34, tw * 0.55, 2.2 * s, tw * 0.55, g(0x3e6f33, 0.06), a);
        }
      }
      break;
    }
    case 'babool':
      buildBranchedCrown(3.4 * s, 0.34 * s, 6.4 * s, 2.5 * s, 0x4a3f36, [0x657435, 0x74853e], 4);
      break;
    case 'eucalyptus': {
      const hgt = 14.5 * s;
      b.add(T.taper, x, y, z, 0.42 * s, hgt, 0.42 * s, 0xcac2ae);
      for (let i = 0; i < (near ? 4 : 2); i++) {
        const a = v * 6 + i * 1.9;
        F(B, x + Math.cos(a) * 0.8 * s, y + hgt * (0.48 + i * 0.13), z + Math.sin(a) * 0.8 * s, (3.4 - i * 0.35) * s, 4.2 * s, (3.4 - i * 0.35) * s, g(0x4e7042, i * 0.06), a);
      }
      break;
    }
    case 'palmyra': {
      const hgt = 12.2 * s;
      b.add(T.taper, x, y, z, 0.50 * s, hgt, 0.50 * s, 0x3b342d);
      F(B, x, y + hgt * 0.90, z, 3.8 * s, 2.6 * s, 3.8 * s, g(0x3a642a), v * 6);
      if (near) {
        for (let i = 0; i < 8; i++) {
          const a = i * (Math.PI * 2 / 8) + v * 4;
          F(T.cone4, x + Math.cos(a) * 1.9 * s, y + hgt * 0.96, z + Math.sin(a) * 1.9 * s, 1.45 * s, 1.65 * s, 1.45 * s, g(0x4a7b34, (i % 2 ? 0.08 : -0.05)), a);
        }
      }
      break;
    }
    case 'coconut': {
      const lx = (v - 0.5) * 3.2 * s, lz = (r() - 0.5) * 1.6 * s;
      b.beam(x, y, z, x + lx * 0.48, y + 6 * s, z + lz * 0.48, 0.42 * s, 0x6b5f52);
      b.beam(x + lx * 0.48, y + 6 * s, z + lz * 0.48, x + lx, y + 11.2 * s, z + lz, 0.32 * s, 0x6b5f52);
      const fronds = near ? 8 : 4;
      for (let i = 0; i < fronds; i++) {
        const a = (i / fronds) * Math.PI * 2 + v * 6;
        F(T.box, x + lx + Math.cos(a) * 1.7 * s, y + 10.9 * s, z + lz + Math.sin(a) * 1.7 * s, 0.85 * s, 0.10, 4.2 * s, g(0x3d7a32, (i % 2 ? 0.08 : -0.06)), -a + H, 0.52);
      }
      if (near) b.add(T.blob0, x + lx, y + 10.5 * s, z + lz, 0.85, 0.7, 0.85, 0x5a6a2a);
      break;
    }
    case 'banana':
      for (let i = 0; i < 3; i++) {
        const ax = x + Math.cos(i * 2.1 + v) * 0.7, az = z + Math.sin(i * 2.1 + v) * 0.7;
        b.add(T.cyl6, ax, y, az, 0.22, 2.4 * s, 0.22, 0x7f9a4a);
        for (let k = 0; k < (near ? 4 : 2); k++) {
          const a = k * 1.6 + i;
          F(T.box, ax + Math.cos(a) * 0.7, y + 2.5 * s, az + Math.sin(a) * 0.7, 0.5, 0.06, 2.0 * s, g(0x6fae3a), -a + H, 0.7);
        }
      }
      break;
    case 'bamboo':
      for (let i = 0; i < (near ? 7 : 3); i++) {
        const a = i * 0.9 + v * 6, l = (0.8 + (i % 3) * 0.5) * s;
        b.beam(x + Math.cos(a) * 0.5, y, z + Math.sin(a) * 0.5, x + Math.cos(a) * (0.5 + l * 2.2), y + 9 * s, z + Math.sin(a) * (0.5 + l * 2.2), 0.14, 0x8a9a4a);
        F(T.blob0, x + Math.cos(a) * (0.5 + l * 2.2), y + 7.6 * s, z + Math.sin(a) * (0.5 + l * 2.2), 2.6, 3.4, 2.6, g(0x6f9a3c));
      }
      break;
    case 'pine':
    case 'deodar': {
      const dd = type === 'deodar', hgt = (dd ? 16 : 13) * s, tiers = near ? (dd ? 6 : 5) : 3, col = dd ? 0x2c4c37 : 0x30502a;
      b.add(T.taper, x, y, z, 0.55 * s, hgt * 0.55, 0.55 * s, 0x4a3a2e);
      for (let i = 0; i < tiers; i++) {
        const k = i / tiers, w = (dd ? 7.8 : 5.4) * s * (1 - k * 0.74);
        F(T.cone, x + (r() - 0.5) * 0.35 * s, y + hgt * (0.18 + k * 0.64), z + (r() - 0.5) * 0.35 * s, w, hgt * (dd ? 0.28 : 0.34), w, g(col, i * 0.045), v * 6 + i);
      }
      break;
    }
    case 'poplar':
      b.add(T.taper, x, y, z, 0.35 * s, 4.2 * s, 0.35 * s, 0x8a8070);
      F(B, x, y + 2.4 * s, z, 2.5 * s, 11 * s, 2.5 * s, g(0x638537), v * 6);
      if (near) F(B, x + 0.3 * s, y + 8.5 * s, z - 0.2 * s, 1.9 * s, 6.2 * s, 1.9 * s, g(0x769740, 0.08), v * 3);
      break;
    case 'chinar':
      buildBranchedCrown(6.8 * s, 1.05 * s, 13.5 * s, 8.8 * s, 0x8d8376, v < 0.5 ? [0xb5562a, 0xc8692e, 0x994a22] : [0x8a7a2e, 0xa88f32, 0x6f7a2c], 5);
      break;
    case 'areca': {
      const lx = (v - 0.5) * 1.2 * s;
      b.beam(x, y, z, x + lx, y + 13 * s, z, 0.22 * s, 0x9a9488);
      for (let i = 0; i < (near ? 6 : 3); i++) {
        const a = i * 1.05 + v * 6;
        F(T.box, x + lx + Math.cos(a) * 1.1 * s, y + 12.8 * s, z + Math.sin(a) * 1.1 * s, 0.6 * s, 0.08, 2.8 * s, g(0x4f8a34), -a + H, 0.6);
      }
      if (near) b.add(T.blob0, x + lx, y + 12.2 * s, z, 0.45, 0.5, 0.45, 0xc8a02a);
      break;
    }
    default:
      buildBranchedCrown(5.0 * s, 0.50 * s, 7.2 * s, 6.0 * s, 0x4a3a2a, [0x35642b, 0x457936], 4);
  }
}

const PASTEL = [0xf2c6c2, 0xbfdcf2, 0xd3ecb8, 0xf7e7a8, 0xe6d3f0, 0xf2efe4, 0xf7c99a, 0xa8e0d8, 0xf2efe4, 0xe8d8c0];
// kinds: brick thatch tiled pucca
export function house(b, q, A, kind, x, y, z, ry, r, big = 1) {
  b.push(x, y, z, ry); if (q) q.push(x, y, z, ry);
  const w = (5 + r() * 4) * big, d = (4.5 + r() * 3) * big;
  if (kind === 'thatch') {
    const h = 2.3; b.box(0, 0, 0, w, h, d, r() < .5 ? 0xb08c64 : 0xc9b08a); b.roof(0, h, 0, d + 1.4, 1.9, w + 1.2, 0x9a8450, H);
    b.box(0, 0, d / 2 + .02, .9, 1.8, .06, 0x3a2a1c); b.box(w / 2 - 1, 0, d / 2 + 1.2, 1.6, .9, 1.6, 0xb08c64);
  } else if (kind === 'tiled') {
    const h = 2.9; b.box(0, 0, 0, w, h, d, r() < .6 ? 0xf2efe4 : pick(PASTEL, r())); b.roof(0, h, 0, d + 1.6, 1.8, w + 1.2, 0xa0432a, H);
    b.box(0, 0, d / 2 + .9, w, .25, 1.8, 0x9a8f80); for (const sx of [-1, 1]) b.box(sx * (w / 2 - .2), .25, d / 2 + 1.6, .22, 2.3, .22, 0xf2efe4);
    b.add(T.wedge, 0, 2.55, d / 2 + .95, w + .4, .9, 2.0, 0xa0432a); b.box(0, 0, d / 2 + .02, 1.0, 2.0, .06, 0x1f5a8a); b.box(w / 3, 1.0, d / 2 + .02, .9, .9, .06, 0x2a2a2a, 0, .5);
  } else {
    const fl = kind === 'pucca' ? 2 + ((r() * 3) | 0) : 1 + ((r() * 1.6) | 0), fh = 3.0, raw = kind === 'brick' && r() < .45, c = raw ? 0x9c4a32 : pick(PASTEL, r());
    b.box(0, 0, 0, w, fl * fh, d, c); b.box(0, fl * fh, 0, w + .2, .5, d + .2, raw ? 0x8a4530 : 0xd9d4c8); b.box(0, fl * fh, 0, w - .4, .52, d - .4, 0x8f8a80);
    for (let f = 0; f < fl; f++) {
      for (let i = 0; i < Math.max(2, (w / 2.4) | 0); i++) { const wx = -w / 2 + 1.2 + i * 2.4; if (f === 0 && i === 0) b.box(wx, 0, d / 2 + .02, 1.0, 2.1, .06, pick([0x1f5a8a, 0x3a2a1c, 0x2c6e49], r())); else b.box(wx, f * fh + 1.0, d / 2 + .02, 1.0, 1.1, .06, 0x22262a, 0, .6); }
      if (f > 0) { b.box(0, f * fh - .1, d / 2 + .6, w, .15, 1.2, 0xb5b0a4); b.box(0, f * fh + .05, d / 2 + 1.15, w, .8, .08, pick([0x8a8478, 0x1f5a8a, 0xb3261e, 0x2c6e49], r())); }
    }
    b.cyl(w / 2 - 1.1, fl * fh + .5, -d / 2 + 1.1, .6, 1.3, r() < .7 ? 0x151515 : 0xe9e4d4);                                 // rooftop water tank
    if (r() < .5) b.box(-w / 2 + 1.3, fl * fh + .5, -d / 2 + 1.5, 2.2, 2.3, 2.6, c);                                             // stair room
    if (r() < .5) for (let i = 0; i < 6; i++) b.box(-w / 2 + 1 + i * .7, fl * fh + 1.5, d / 2 - .6, .5, .7, .04, pick(SAREE, r()));  // washing
    if (q && kind === 'pucca' && r() < .7) q.quad(w / 2 + .03, fl * fh - 2.0, 0, Math.min(d - .6, 5), 1.6, H, A[adKey(r())]);
    if (kind === 'pucca' && r() < .8) { b.box(0, 2.6, d / 2 + .5, w, .12, 1.0, pick([0xb3261e, 0x1f4e9c, 0x2c6e49, 0xe07b16], r())); if (q) q.quad(0, 3.1, d / 2 + .08, Math.min(w - .4, 4.6), .8, 0, A[pick(['tea', 'fruit', 'milk', adKey(r()), adKey(r())], r())]); }
  }
  b.pop(); if (q) q.pop();
}

export function temple(b, x, y, z, ry, s = 1, south = false) {
  b.push(x, y, z, ry);
  if (south) { // small gopuram
    const cs = [0xd9a441, 0x3f8f8a, 0xc9503a, 0x5a7fb5, 0xd9a441];
    for (let i = 0; i < 5; i++) b.box(0, i * 1.5 * s, 0, (5 - i * .8) * s, 1.5 * s, (3.2 - i * .45) * s, cs[i]); b.add(T.tube, 0, 8.2 * s, 0, 1.0 * s, 1.4 * s, 2.2 * s, 0xe9c21a, H);
  } else {
    b.box(0, 0, 0, 4 * s, 3 * s, 4 * s, 0xf2efe4); b.add(T.taper, 0, 3 * s, 0, 3.2 * s, 5 * s, 3.2 * s, 0xf2efe4); b.dome(0, 8 * s, 0, .6 * s, 0xe9c21a); b.box(0, 8.4 * s, 0, .05, 1.8 * s, .05, 0xb9b9b2);
    b.add(T.wedge, .5 * s, 9.4 * s, 0, .05, .7 * s, 1.0 * s, 0xf26a1b, H); b.box(0, 0, 2.6 * s, 3 * s, 2.4 * s, 1.6 * s, 0xf2e6d4);
  }
  b.pop();
}
export function mosque(b, x, y, z, ry, s = 1) {
  b.push(x, y, z, ry); b.box(0, 0, 0, 8 * s, 4 * s, 5 * s, 0xf2efe4); b.dome(0, 4 * s, 0, 2.2 * s, 0x2c8a4b, 1.1); b.cyl(0, 6.4 * s, 0, .06, 1.2, 0xe9c21a);
  for (const sx of [-1, 1]) { b.cyl(sx * 4.2 * s, 0, 2.3 * s, .45 * s, 8 * s, 0xf2efe4); b.dome(sx * 4.2 * s, 8 * s, 2.3 * s, .6 * s, 0x2c8a4b); }
  b.pop();
}
export function waterTower(b, x, y, z, s = 1) { for (let i = 0; i < 6; i++) b.cyl(x + Math.cos(i * 1.047) * 2.6 * s, y, z + Math.sin(i * 1.047) * 2.6 * s, .22 * s, 11 * s, 0xb9b3a4); b.cyl(x, y + 11 * s, z, 4 * s, 3.4 * s, 0xc9c3b2); b.cone(x, y + 14.4 * s, z, 4.1 * s, 1.0 * s, 0xb0aa98); b.cyl(x, y, z, .5 * s, 11 * s, 0xa59f90); }
export function cellTower(b, x, y, z) { for (let i = 0; i < 6; i++) b.box(x, y + i * 6, z, 1.4 - i * .18, 6, 1.4 - i * .18, i % 2 ? 0xe9e4d8 : 0xc62828); for (let i = 0; i < 3; i++) b.box(x + Math.cos(i * 2.1) * .8, y + 31, z + Math.sin(i * 2.1) * .8, .3, 2.2, .3, 0xd9d9d4); }
export function pylon(b, x, y, z, ry = 0) {
  b.push(x, y, z, ry); const c = 0x8f9499;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.beam(sx * 3, 0, sz * 3, sx * .5, 26, sz * .5, .22, c);
  for (let i = 1; i < 5; i++) { const w = 3 - i * .5, yy = i * 5.2; b.beam(-w, yy, w, w, yy, w, .12, c); b.beam(-w, yy, -w, w, yy, -w, .12, c); b.beam(-w, yy, -w, -w, yy, w, .12, c); b.beam(w, yy, -w, w, yy, w, .12, c); }
  for (const yy of [19, 23, 27]) b.beam(-6.5, yy, 0, 6.5, yy, 0, .2, c); b.box(0, 26, 0, .5, 4, .5, c);
  b.pop();
}
export function kiln(b, x, y, z, r) {
  b.add(T.taper, x, y, z, 3.4, 30, 3.4, 0x9c4a32); b.box(x, y, z, 26, 2.2, 14, 0x8a4530);
  for (let i = 0; i < 6; i++) b.box(x - 16 + (i % 3) * 4, y, z + 12 + ((i / 3) | 0) * 4, 3.4, 1.2 + r() * .8, 2.2, 0xb0553a);
  for (let i = 0; i < 4; i++) b.add(T.blob0, x + i * 2.5, y + 31 + i * 2.2, z + i * .8, 4 + i * 2.2, 3 + i * 1.2, 4 + i * 2, 0x8a8a88);
}
export function haystack(b, x, y, z, s = 1) { b.dome(x, y, z, 2.4 * s, 0xc9a94e, 1.25); b.cone(x, y + 2.7 * s, z, .7 * s, 1.1 * s, 0xb8963e); }
export function tubewell(b, x, y, z, ry) { b.push(x, y, z, ry); b.box(0, 0, 0, 3, 2.6, 3, 0xe9e4d4); b.box(0, 2.6, 0, 3.4, .2, 3.4, 0xb5b0a4); b.box(1.9, .6, 0, 1.2, .2, .2, 0x4a6a8a); b.box(3.4, 0, 0, 2.4, .5, 2.0, 0x8f8a80); b.box(3.4, .5, 0, 2.0, .04, 1.6, 0x4f8fb0); b.pop(); }
export function boulder(b, x, y, z, s, r) { for (let i = 0; i < 3; i++) b.add(T.blob0, x + (r() - .5) * 5 * s, y - .5, z + (r() - .5) * 5 * s, (3 + r() * 5) * s, (2 + r() * 4) * s, (3 + r() * 5) * s, r() < .5 ? 0x8f887c : 0xa39a8a, r() * 6); }
export function windmill(b, x, y, z, ph) {
  b.add(T.taper, x, y, z, 3.2, 62, 3.2, 0xf2f2ee); b.add(T.tube, x, y + 62, z, 2.6, 2.6, 6.5, 0xf2f2ee, H);
  for (let i = 0; i < 3; i++) { const a = ph + i * 2.094; b.add(T.box, x + 3.4, y + 62, z, .25, 30, 1.6, 0xf7f7f3, 0, a); }
}
export function factory(b, x, y, z, ry, r) {
  b.push(x, y, z, ry);
  for (let i = 0; i < 4; i++) { b.box(i * 14, 0, 0, 14, 7, 30, 0xc9c3b2); b.add(T.wedge, i * 14, 7, 0, 30, 3.5, 14, 0x8f9499, H); }
  b.add(T.taper, -12, 0, 8, 2.6, 34, 2.6, 0xb0aa98); b.add(T.taper, -12, 0, -6, 2.2, 28, 2.2, 0xc9503a); b.cyl(60, 0, 10, 5, 9, 0xd9d9d4);
  b.pop();
}
export function hoarding(b, q, A, x, y, z, ry, r) {
  b.push(x, y, z, ry); q.push(x, y, z, ry);
  for (const sx of [-3, 3]) b.box(sx, 0, 0, .25, 7, .25, 0x555); b.box(0, 6.5, 0, 8.6, 3.3, .2, 0x444); q.quad(0, 8.15, .12, 8.2, 2.9, 0, A[adKey(r())]);
  b.pop(); q.pop();
}