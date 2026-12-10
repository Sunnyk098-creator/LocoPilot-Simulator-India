// Inside views. A driver's cab for each kind of engine and a passenger interior for each kind of coach.
// They are built in the vehicle's own frame (front is -z, y 0 is rail top) and ride on the vehicle,
// so the view turns and leans with the train on curves. The outside shell of that one vehicle is hidden while you sit in it.
import * as THREE from 'three';
import { Batch, T, batchMat, rng } from './geo.js';
import { person } from './props.js';
import { seatHumans } from './humans.js';

let LIT = .28;   // how much the inside glows at night: coaches have their lights on, a cab is kept dark
const PI = Math.PI, LAMP = 1, SKIN = [0xc68642, 0x8d5524, 0xe0ac69, 0xa9713d];

// a wall along z at x, with window openings [{ z0, z1, y0, y1 }]
function sideWall(b, x, zA, zB, yF, yC, ops, col, th = .08) {
  ops = ops.slice().sort((a, c) => a.z0 - c.z0); let z = zA;
  const seg = (z0, z1, y0, y1) => { if (z1 - z0 > .005 && y1 - y0 > .005) b.box(x, y0, (z0 + z1) / 2, th, y1 - y0, z1 - z0, col, 0, LIT); };
  for (const o of ops) { seg(z, o.z0, yF, yC); seg(o.z0, o.z1, yF, o.y0); seg(o.z0, o.z1, o.y1, yC); z = o.z1; }
  seg(z, zB, yF, yC);
}
// a wall along x at z, with openings [{ x0, x1, y0, y1 }]
function crossWall(b, z, xA, xB, yF, yC, ops, col, th = .08) {
  ops = ops.slice().sort((a, c) => a.x0 - c.x0); let x = xA;
  const seg = (x0, x1, y0, y1) => { if (x1 - x0 > .005 && y1 - y0 > .005) b.box((x0 + x1) / 2, y0, z, x1 - x0, y1 - y0, th, col, 0, LIT); };
  for (const o of ops) { seg(x, o.x0, yF, yC); seg(o.x0, o.x1, yF, o.y0); seg(o.x0, o.x1, o.y1, yC); x = o.x1; }
  seg(x, xB, yF, yC);
}
const mesh = (b, auto) => { const m = new THREE.Mesh(b.geometry(), batchMat); m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = !!auto; m.frustumCulled = false; return m; };
function lying(b, x, y, z, len, r) { const c = [0x7a5a3a, 0x8a2a2a, 0x2b4a7a, 0x4a6a4a][(r() * 4) | 0], d = r() < .5 ? 1 : -1; b.box(x + d * .1, y, z, len - .45, .2, .42, c, 0, LIT); b.box(x - d * (len / 2 - .12), y, z, .2, .2, .22, SKIN[(r() * 4) | 0], 0, LIT); b.box(x - d * (len / 2 - .02), y, z, .12, .1, .34, 0xf2f2ee, 0, LIT); }
function bags(b, x, y, z, r, n = 2) { for (let i = 0; i < n; i++) b.box(x + (r() - .5) * .9, y, z + (r() - .5) * .16, .34 + r() * .3, .2 + r() * .1, .3, [0x2b4a7a, 0x7a3b2a, 0x3a3a3a, 0x8a1c1c, 0x1f5a3a, 0xb89a5a][(r() * 6) | 0], 0, LIT); }
// someone walking up and down the aisle with a kettle
function walker(g, x, y, zA, zB) { const b = new Batch(); person(b, 0, 0, 0, 0, { kind: 'vendor', seed: 77 }); b.cyl(.3, .78, .12, .09, .22, 0xb9bcc0, LIT); b.box(-.3, .8, .12, .2, .16, .2, 0xd9c08a, 0, LIT); const m = mesh(b, true); m.position.set(x, y, zA); g.add(m); g.userData.walk = { m, zA, zB, d: 1, y }; }

// Seated passengers. Those within `near` metres of your own seat become real people (humans.js); the box figure
// for them sits in a fallback mesh that shows only until the models have loaded.
let SEATS = null, FB = null, EYEZ = 0, NEAR = 7;
function sitter(b, x, y, z, ry, seed) {
  if (SEATS && Math.abs(z - EYEZ) < NEAR && SEATS.length < 30) { const r = rng(seed * 9973 + 17); r(); r(); SEATS.push({ x, y, z, ry, seed, fem: r() < .45 }); person(FB, x, y, z, ry, { kind: 'sit', seed }); }
  else person(b, x, y, z, ry, { kind: 'sit', seed });
}
function seatsBegin(eyeZ, near = 7) { SEATS = []; FB = new Batch(); EYEZ = eyeZ; NEAR = near; }
function seatsEnd(g) { if (SEATS.length) { const m = mesh(FB); g.add(m); g.userData.fallback = m; g.userData.seats = SEATS; seatHumans(g); } SEATS = FB = null; }

// ---------- coaches ----------
function bays(o) {
  const b = new Batch(), r = rng(o.seed || 5), { L, lhb, ac } = o, y0 = 1.05, bh = lhb ? 2.72 : 2.6, FL = y0 + .14, CE = y0 + bh - .12, W = 1.52, span = L - 5.6, n = ac ? 9 : 10, pitch = span / n, zA = -span / 2, zB = span / 2;
  const wy0 = y0 + (ac ? 1.12 : 1.1), wy1 = wy0 + (ac ? .78 : .66), ww = ac ? pitch * .74 : 1.0, wood = o.style === 'wood', gen = o.style === 'gen';
  const wallC = ac ? 0xdcd6c6 : wood ? 0x8a6a48 : 0xa9bccb, seatC = ac ? 0x2a4f96 : wood ? 0x6b4a2a : 0x2b5fa8, part = ac ? 0xcfc8b6 : wood ? 0x7a5a3a : 0x9fb4c4, upper = !wood;
  b.box(0, FL - .06, 0, 2 * W + .2, .06, span + 2.6, ac ? 0x5a5e66 : 0x55524a, 0, LIT); b.box(0, CE, 0, 2 * W + .2, .06, span + 2.6, 0xe9e6dc, 0, LIT);
  for (let i = 0; i < 30; i++) b.box((r() - .5) * 2.6, FL, (r() - .5) * span, .5 + r(), .004, .4 + r(), ac ? 0x62666e : 0x5c584f, 0, LIT);             // worn floor
  const ops = []; for (let i = 0; i < n; i++) { const z = zA + pitch * (i + .5); ops.push({ z0: z - ww / 2, z1: z + ww / 2, y0: wy0, y1: wy1 }); }
  for (const sx of [-1, 1]) {
    sideWall(b, sx * (W + .04), zA - 1.3, zB + 1.3, FL, CE, ops, wallC);
    for (const p of ops) {
      const z = (p.z0 + p.z1) / 2; b.box(sx * (W - .02), wy0 - .05, z, .1, .05, ww + .1, 0x6b5a48, 0, LIT);                                             // sill
      if (ac) { for (const d of [-1, 1]) b.box(sx * (W - .03), wy0 - .05, z + d * (ww / 2 - .09), .05, wy1 - wy0 + .12, .11, 0x1f3566, 0, LIT); b.box(sx * (W - .03), wy1 + .04, z, .03, .03, ww + .2, 0x999, 0, LIT);
        b.box(sx * (W - .03), wy1 + .2, z, .04, .16, .56, 0xe2dfd6, 0, LIT); for (let k = 0; k < 7; k++) b.box(sx * (W - .05), wy1 + .23, z - .21 + k * .07, .02, .1, .03, 0x4a4a48, 0, LIT); // AC vent over the window
        b.box(sx * (W - .03), wy0 + .25, z + ww / 2 + .2, .03, .12, .08, 0xf2f2ee, 0, LIT); b.box(sx * (W - .05), wy0 + .27, z + ww / 2 + .2, .02, .03, .03, 0x15171a, 0, LIT); }   // charging point
      else for (let k = 1; k <= 3; k++) b.box(sx * (W + .05), wy0 + (wy1 - wy0) * k / 4, z, .022, .022, ww, 0xb9b9b2, 0, LIT);                           // bars
    }
  }
  const camJ = n >> 1, x0 = -W, x1 = .35, xm = (x0 + x1) / 2, bw = x1 - x0, occ = gen ? .92 : ac ? .5 : .68; seatsBegin(zA + (camJ + 1) * pitch - .4, pitch * 1.6);
  for (let j = 0; j <= n; j++) {
    const z = zA + j * pitch;
    b.box(xm, FL, z, bw, CE - FL, .05, part, 0, LIT); b.box(W - .32, FL, z, .64, 1.05, .07, part, 0, LIT);                                             // partitions
    b.box(x1, FL, z, .05, CE - FL, .1, 0x8a8f94, 0, LIT);
    if (ac) { b.box(x1 + .02, FL + 1.0, z, .02, CE - FL - 1.0, .5, 0x24407a, 0, LIT); b.box(x1 + .02, CE - .1, z, .03, .03, .9, 0xb9bcc0, 0, LIT); b.cyl(x1 - .02, FL + .9, z + .08, .018, .7, 0xc9ccd0, LIT); }  // aisle curtain, its rail, grab pole                                                                   // curtain drawn back
  }
  for (let j = 0; j < n; j++) {
    const za = zA + j * pitch, zb = za + pitch, zc = za + pitch / 2;
    for (const [zs, zw, ry] of [[za + .33, za, 0], [zb - .33, zb, PI]]) {
      b.box(xm, FL + .34, zs, bw - .06, .1, .58, seatC, 0, LIT); b.box(xm, FL + .08, zw + (ry ? -.08 : .08), bw - .1, .26, .05, 0x3a3a3a, 0, LIT);
      b.box(xm, FL + .5, zw + (ry ? -.07 : .07), bw - .06, .52, .08, seatC, 0, LIT);                                                                   // back rest (the middle berth, folded)
      bags(b, xm, FL, zs, r, 2);
      if (upper) {
        b.box(xm, FL + 1.55, zs, bw - .06, .08, .58, seatC, 0, LIT); b.box(xm, FL + 1.52, zs, bw - .02, .03, .62, 0x9a9da0, 0, LIT);
        if (ac) { b.box(x1 - .08, FL + 1.7, zs, .03, .03, .5, 0xc9ccd0, 0, LIT); for (const dz of [-.22, .22]) b.box(x1 - .08, FL + 1.6, zs + dz, .03, .1, .03, 0xc9ccd0, 0, LIT); b.box(x0 + .05, FL + 1.85, zs, .02, .08, .14, 0xf4f8ff, 0, LAMP); } // berth rail, reading lamp
        for (const x of [x0 + .2, x1 - .15]) b.beam(x, FL + 1.6, zs + (ry ? -.27 : .27), x, CE, zs + (ry ? -.2 : .2), .018, 0x9a9a9a);
        if (r() < (gen ? .7 : .4)) lying(b, xm, FL + 1.63, zs, bw - .2, r); else if (ac) { b.box(xm + .5, FL + 1.63, zs, .4, .07, .34, 0xf2f2ee, 0, LIT); b.box(xm - .3, FL + 1.63, zs, .5, .1, .3, 0x7a5a3a, 0, LIT); } else if (gen) bags(b, xm, FL + 1.63, zs, r, 3);
      } else { b.box(xm, FL + 1.7, zs, bw - .06, .03, .4, 0x5a4026, 0, LIT); bags(b, xm, FL + 1.73, zs, r, 2); }                                         // luggage rack
      for (const [k, x] of [[0, x0 + .3], [1, x0 + .92], [2, x0 + 1.52]]) {
        if (j === camJ && ry && k === 0) continue;                                                                                                   // your own seat
        if (r() < occ || (j === camJ && (k === 0 || (ry && k === 2)))) sitter(b, x, FL - .02, zs + (ry ? .08 : -.08), ry, j * 31 + k * 7 + (ry ? 3 : 0) + (o.seed || 0));
      }
    }
    for (const rg of [.55, 1.0]) b.box(x1 + .02, FL + rg, za + .62, .03, .03, .34, 0x8a8f94, 0, LIT);                                                 // ladder
    b.box(x0 + .2, FL + .64, zc, .34, .03, pitch - 1.3, ac ? 0xb9bcc0 : 0x8a7a5a, 0, LIT); if (ac) b.box(x0 + .1, FL + .3, zc, .05, .34, .05, 0x8a8f94, 0, LIT); b.cyl(x0 + .16, FL + .67, zc - .1, .035, .23, 0x9fd0e8, LIT); b.cyl(x0 + .27, FL + .67, zc + .12, .03, .07, 0xb9743a, LIT);
    if (ac) b.box(x0 + .26, FL + .67, zc + .02, .2, .012, .26, 0xf2f2ee, 0, LIT);                                                                     // newspaper
    // side berths along the other wall
    for (const [zs, ry, me] of [[za + .36, 0, 0], [zb - .36, PI, 1]]) { b.box(W - .32, FL + .34, zs, .62, .1, .62, seatC, 0, LIT); if (!(j === camJ && me) && (r() < occ * .8 || j === camJ)) sitter(b, W - .34, FL - .02, zs + (ry ? .06 : -.06), ry, j * 17 + (ry ? 5 : 1) + (o.seed || 0)); }
    if (upper) { b.box(W - .32, FL + 1.55, zc, .62, .08, pitch - .12, seatC, 0, LIT); if (r() < .35) lying(b, W - .32, FL + 1.63, zc, pitch - .3, r, 1); for (const d of [-1, 1]) b.beam(W - .6, FL + 1.6, zc + d * .6, W - .6, CE, zc + d * .55, .018, 0x9a9a9a); }
    // ceiling: lights, fans or vents
    b.box(.6, CE - .035, zc, ac ? .4 : .1, .035, ac ? .4 : .7, 0xf4f8ff, 0, LAMP); if (ac) b.box(.6, CE - .03, zc, .46, .03, .46, 0xb9bcc0, 0, LIT);
    if (ac) { b.box(.6, CE - .03, zc + pitch / 2, .34, .03, .5, 0xb9b9b2, 0, LIT); b.box(x0 + .08, FL + 1.25, zb - .2, .06, .06, .1, 0xf4f8ff, 0, LAMP); }
    else for (const x of [-.75, .62]) { b.add(T.cyl, x, CE - .2, zc, .46, .16, .46, 0x3a3f44, 0, 0, 0, LIT); b.cyl(x, CE - .06, zc, .04, .06, 0x777, LIT); b.add(T.cyl, x, CE - .16, zc, .16, .08, .16, 0xb9bcc0, 0, 0, 0, LIT); }
  }
  for (const z of [zA - .04, zB + .04]) { crossWall(b, z, -W, W, FL, CE, [{ x0: x1 + .05, x1: .92, y0: FL, y1: FL + 1.95 }], part); b.box(.64, FL, z + Math.sign(z) * 1.2, .7, 1.95, .05, 0x4a4a4a, 0, LIT); b.box(.64, FL + 2.02, z - Math.sign(z) * .05, .5, .16, .02, 0x1c6b3a, 0, LAMP); }
  const g = new THREE.Group(); g.add(mesh(b)); seatsEnd(g); walker(g, .62, FL, zA + .4, zB - .4);
  const zs = zA + (camJ + 1) * pitch;
  g.userData.eyes = { L: { p: [x0 + .36, FL + 1.13, zs - .36], yaw: .95 }, R: { p: [W - .36, FL + 1.13, zs - .38], yaw: -.95 } };
  return g;
}
function chairCar(o) {
  const b = new Batch(), r = rng(9), L = o.L, h = L / 2, y0 = 1.02, bh = 2.8, FL = y0 + .14, CE = y0 + bh - .16, W = 1.52, zA = -h + 2.5, zB = h - 2.5, pitch = .98, C = 0x3d5f8f;
  b.box(0, FL - .06, 0, 2 * W + .2, .06, L - 2, 0x4a5058, 0, LIT); b.box(0, FL - .055, 0, .5, .06, L - 2, 0x2b4a7a, 0, LIT); b.box(0, CE, 0, 2 * W + .2, .06, L - 2, 0xf2f2ee, 0, LIT);
  const rows = Math.floor((zB - zA) / pitch), ops = []; for (let i = 0; i < rows; i += 2) { const z = zA + pitch * (i + 1); ops.push({ z0: z - .82, z1: z + .82, y0: FL + .72, y1: FL + 1.62 }); }
  for (const sx of [-1, 1]) { sideWall(b, sx * (W + .04), zA - 1.6, zB + 1.6, FL, CE, ops, 0xeeeeea); b.box(sx * (W - .24), FL + 1.98, 0, .5, .035, zB - zA, 0xcfd6dc, 0, LIT); b.box(sx * (W - .48), FL + 1.9, 0, .03, .1, zB - zA, 0x9aa0a6, 0, LIT); b.box(sx * .55, CE - .03, 0, .12, .03, zB - zA, 0xf4f8ff, 0, LAMP); for (const p of ops) b.box(sx * (W - .02), p.y1, (p.z0 + p.z1) / 2, .04, .1, 1.64, 0xc9cdd2, 0, LIT); }
  const cam = rows >> 1, XS = [-1.28, -.82, -.36, .68, 1.14]; seatsBegin(zA + pitch * (cam + .5), 4.2);
  for (let i = 0; i < rows; i++) {
    const z = zA + pitch * (i + .5);
    XS.forEach((x, k) => {
      b.box(x, FL, z, .3, .3, .3, 0x33363a, 0, LIT); b.box(x, FL + .3, z, .43, .12, .46, C, 0, LIT); b.add(T.box, x, FL + .4, z + .25, .43, .74, .1, C, 0, .12, 0, LIT); b.add(T.box, x, FL + 1.0, z + .32, .32, .15, .105, 0xf2f2ee, 0, .12, 0, LIT);
      b.box(x + .225, FL + .5, z, .04, .04, .4, 0x2a2e34, 0, LIT); b.add(T.box, x, FL + .62, z + .365, .36, .26, .02, 0x2a2e34, 0, .12, 0, LIT);           // arm rest, tray on the seat back
      if (i === cam && (k === 0 || k === 4)) return;
      if (r() < .62 || (i === cam && (k === 1 || k === 3))) sitter(b, x, FL - .04, z + .02, PI, i * 13 + k);
    });
  }
  for (const z of [zA - .5, zB + .5]) { crossWall(b, z, -W, W, FL, CE, [{ x0: -.4, x1: .4, y0: FL, y1: FL + 2.0 }], 0xe4e4de); b.box(0, FL + 2.06, z - Math.sign(z) * .06, .9, .2, .03, 0x111111, 0, LIT); for (let i = 0; i < 9; i++) b.box(-.36 + i * .09, FL + 2.13, z - Math.sign(z) * .08, .05, .06, .01, 0xff8a1c, 0, 2); b.box(0, FL, z + Math.sign(z) * 1.4, 1.2, 2.0, .05, 0x8b9096, 0, LIT); }
  const g = new THREE.Group(); g.add(mesh(b)); seatsEnd(g); walker(g, .16, FL, zA + .3, zB - .3);
  const z = zA + pitch * (cam + .5);
  g.userData.eyes = { L: { p: [-1.26, FL + 1.12, z + .02], yaw: 1.0 }, R: { p: [1.12, FL + 1.12, z + .02], yaw: -1.0 } };
  return g;
}
function emuCar(o) {
  const b = new Batch(), r = rng(21), L = 21.3, h = L / 2, y0 = 1.1, bh = 2.6, FL = y0 + .14, CE = y0 + bh - .12, W = 1.66, ops = [], wins = [];
  b.box(0, FL - .06, 0, 2 * W + .2, .06, L - .6, 0x5c5a55, 0, LIT); b.box(0, CE, 0, 2 * W + .2, .06, L - .6, 0xe6e2d6, 0, LIT);
  for (let d = 0; d < 3; d++) { const z = (d - 1) * 6.2; ops.push({ z0: z - .75, z1: z + .75, y0: FL - .2, y1: FL + 2.0 }); for (const dz of [-3.4, -2.2, 2.2, 3.4]) if (Math.abs(z + dz) < h - 1.6 && !wins.some(w => Math.abs(w - z - dz) < .5)) wins.push(z + dz); }
  for (const z of wins) ops.push({ z0: z - .45, z1: z + .45, y0: y0 + 1.15, y1: y0 + 1.75 });
  const mine = wins[wins.length >> 1]; seatsBegin(mine, 4);
  for (const sx of [-1, 1]) {
    sideWall(b, sx * (W + .04), -h + .3, h - .3, FL, CE, ops, 0xd9d4c4);
    for (const z of wins) {
      for (const k of [1, 2]) b.box(sx * (W + .05), y0 + 1.15 + k * .2, z, .02, .02, .9, 0xb5b5ae, 0, LIT);
      b.box(sx * 1.08, FL + .36, z, 1.12, .07, .44, 0x6b7f8f, 0, LIT); b.box(sx * 1.08, FL + .43, z + .22, 1.12, .5, .05, 0x6b7f8f, 0, LIT); for (const x of [.56, 1.6]) b.box(sx * x, FL, z, .05, .36, .4, 0x8a8f94, 0, LIT);
      for (const [k, x] of [[0, 1.42], [1, 1.02], [2, .66]]) { if (z === mine && k === 0) continue; if (r() < .78 || z === mine) sitter(b, sx * x, FL - .02, z - .04, PI, (z * 7 | 0) + k * 3 + (sx > 0 ? 40 : 0)); }
    }
    b.beam(sx * .62, CE - .28, -h + 1, sx * .62, CE - .28, h - 1, .03, 0xb9bcc0);
    for (let z = -h + 1.2; z < h - 1; z += .42) { b.box(sx * .62, CE - .5, z, .012, .22, .012, 0x555, 0, LIT); b.box(sx * .62, CE - .58, z, .1, .09, .02, 0xe9e4d4, 0, LIT); }                 // hanging handles
    for (let d = 0; d < 3; d++) { const z = (d - 1) * 6.2; for (let k = 0; k < 2; k++) if (r() < .85) person(b, sx * (.95 + r() * .45), FL, z + (k ? .42 : -.4) + (r() - .5) * .2, sx > 0 ? -PI / 2 + (r() - .5) : PI / 2 + (r() - .5), { seed: d * 9 + k + (sx > 0 ? 70 : 0), fixed: 1 }); }
  }
  for (let d = 0; d < 3; d++) { const z = (d - 1) * 6.2; b.cyl(0, FL, z, .025, CE - FL, 0xc9cdd2, LIT); for (let k = 0; k < 3; k++) if (r() < .7) person(b, (r() - .5) * .8, FL, z + (r() - .5) * 1.6, r() * 6.28, { seed: d * 5 + k + 100, fixed: 1 }); }
  for (let z = -h + 2; z < h - 1.5; z += 2.4) { b.box(0, CE - .035, z, .1, .035, .9, 0xf4f8ff, 0, LAMP); b.add(T.cyl, 0, CE - .2, z + 1.2, .46, .16, .46, 0x3a3f44, 0, 0, 0, LIT); }
  for (const z of [-h + .32, h - .32]) crossWall(b, z, -W, W, FL, CE, [{ x0: -.3, x1: .3, y0: FL + 1.1, y1: FL + 1.8 }], 0xd0cbbb);
  const g = new THREE.Group(); g.add(mesh(b)); seatsEnd(g);
  g.userData.eyes = { L: { p: [-1.4, FL + 1.13, mine - .02], yaw: 1.0 }, R: { p: [1.4, FL + 1.13, mine - .02], yaw: -1.0 } };
  return g;
}
function guardVan() {
  const b = new Batch(), FL = 1.27, CE = 3.38, W = 1.42, zA = -2.25, zB = 2.25, WD = 0x7a5a3a; seatsBegin(.25, 3);
  b.box(0, FL - .06, 0, 2 * W + .2, .06, 4.6, 0x4a3a2a, 0, LIT); b.box(0, CE, 0, 2 * W + .2, .06, 4.6, 0x8a7a62, 0, LIT);
  for (const sx of [-1, 1]) { sideWall(b, sx * (W + .04), zA, zB, FL, CE, [{ z0: -.4, z1: .4, y0: 2.1, y1: 2.7 }, { z0: 1.0, z1: 1.9, y0: FL, y1: FL + 1.9 }], WD); b.box(sx * (W + .1), FL, 1.45, .04, 1.0, .9, 0x5a4026, 0, LIT); }
  for (const z of [zA - .04, zB + .04]) crossWall(b, z, -W, W, FL, CE, [{ x0: -.45, x1: .45, y0: 2.05, y1: 2.75 }], WD);
  for (let k = 0; k < 9; k++) for (const sx of [-1, 1]) b.box(sx * W, FL, zA + .3 + k * .5, .03, CE - FL, .03, 0x5a4026, 0, LIT);
  b.box(0, FL + .4, zA + .32, 1.6, .08, .5, 0x5a4026, 0, LIT); b.box(0, FL, zA + .32, 1.5, .4, .4, 0x4a3420, 0, LIT);                                           // bench
  b.box(.95, FL, .9, .6, .78, .9, 0x5a4026, 0, LIT); b.box(.95, FL + .78, .9, .7, .04, 1.0, 0x6b4a2a, 0, LIT); b.box(.95, FL + .82, .8, .3, .02, .22, 0xf2f2ee, 0, LIT);     // desk and the guard's journal
  b.cyl(.85, FL + .82, 1.2, .07, .2, 0xc62828, 2); b.cyl(1.05, FL + .82, 1.2, .07, .2, 0x1f9d48, 2);                                                           // hand lamps
  b.cyl(-.95, FL, -.3, .04, 1.1, 0x333, LIT); b.add(T.cyl, -.95, FL + 1.1, -.3, .5, .05, .5, 0x222, 0, 0, 0, LIT);                                              // hand brake wheel
  b.box(-1.36, FL + .9, .9, .03, .5, .06, 0xc62828, 0, LIT); b.box(-1.36, FL + .9, 1.05, .03, .5, .06, 0x1f9d48, 0, LIT);                                       // flags
  sitter(b, .95, FL + .02, .25, 0, 3); b.box(.95, FL + .4, .2, .44, .06, .44, 0x3a2a1c, 0, LIT); b.box(.95, FL, .2, .08, .4, .08, 0x333, 0, LIT);
  b.box(0, CE - .1, 0, .1, .1, .1, 0xfff1c4, 0, LAMP);
  const g = new THREE.Group(); g.add(mesh(b)); seatsEnd(g);
  g.userData.eyes = { L: { p: [-1.0, FL + 1.25, .3], yaw: .9 }, R: { p: [1.0, FL + 1.3, -.4], yaw: -.9 } };
  return g;
}
// type and kind as in trains.js. Returns a Group with userData.eyes, or null if this vehicle has no inside.
export function buildCoach(type, kind, len) {
  const g = coachOf(type, kind); if (!g) return null;
  const e = g.userData.eyes.L.p, lamp = new THREE.PointLight(0xfff0d8, 0, 11, 1.1); lamp.position.set(.3, e[1] + .75, e[2] - .6); g.add(lamp); g.userData.lamp = lamp;   // the coach lights, turned up at night
  return g;
}
function coachOf(type, kind) {
  LIT = .1;
  if (type === 'vb' || type === 'vbcab' || type === 'vbend') return chairCar({ L: type === 'vb' ? 23 : 24 });
  if (type === 'emu' || type === 'emucab' || type === 'emuend') return emuCar({});
  if (type === 'bvan') return guardVan();
  if (['boxn', 'bcn', 'tank', 'cont', 'tender', 'eog'].includes(type)) return null;
  const lhb = ['raj', 'lhb', 'sh', 'dur', 'tejas', 'hum'].includes(kind), ac = lhb || ['a', 'b', 'h', 'pc'].includes(type) || kind === 'garib';
  return bays({ L: lhb ? 23.5 : 22.3, lhb, ac, style: kind === 'heritage' || type === 'old' ? 'wood' : ac ? 'ac' : type === 'gs' || kind === 'old' ? 'gen' : 'sl', seed: type.charCodeAt(0) });
}

// ---------- cabs ----------
const CAB = {
  wap7: { h: 10.3, zf: .42, dep: 2.1, W: 1.46, FL: 1.5, CE: 3.62, wy: [2.13, 3.03], panes: [[-1.3, -.05], [.05, 1.3]], sw: [.3, 1.25, 2.26, 2.98], wall: 0xc9cec6, desk: 0x3a4046, ctl: 'lever', eye: [-.72, 2.78, 1.2], mate: 1, screen: 1, det: 1, plate: ['WAP-7', '37132'] },
  wap5: { h: 9.1, zf: .42, dep: 2.1, W: 1.46, FL: 1.5, CE: 3.62, wy: [2.13, 3.03], panes: [[-1.3, -.05], [.05, 1.3]], sw: [.3, 1.25, 2.26, 2.98], wall: 0xc9cec6, desk: 0x3a4046, ctl: 'lever', eye: [-.72, 2.78, 1.2], mate: 1, screen: 1, det: 1, plate: ['WAP-5', '30281'] },
  wag9: { h: 10.3, zf: .42, dep: 2.1, W: 1.46, FL: 1.5, CE: 3.62, wy: [2.13, 3.03], panes: [[-1.3, -.05], [.05, 1.3]], sw: [.3, 1.25, 2.26, 2.98], wall: 0xc4cfc4, desk: 0x39443c, ctl: 'lever', eye: [-.72, 2.78, 1.2], mate: 1, screen: 1, det: 1, plate: ['WAG-9', '31248'] },
  wap4: { h: 9.4, zf: .42, dep: 2.1, W: 1.46, FL: 1.5, CE: 3.62, wy: [2.13, 3.03], panes: [[-1.3, -.05], [.05, 1.3]], sw: [.3, 1.25, 2.26, 2.98], wall: 0xa9c4b0, desk: 0x55685a, ctl: 'wheel', eye: [-.72, 2.78, 1.2], mate: 1, plate: ['WAP-4', '22528'] },
  wdm3a: { h: 8.55, zf: 2.7, dep: 2.4, W: 1.38, FL: 1.56, CE: 3.78, wy: [2.77, 3.5], panes: [[-1.24, -.05], [.05, 1.24]], sw: [.4, 1.95, 2.77, 3.5], wall: 0xb9c9b0, desk: 0x2f5a4a, ctl: 'stand', eye: [-.72, 3.12, 1.35], mate: 1, hood: 1, rear: 1 },
  vbcab: { h: 12, zf: 1.9, dep: 2.3, W: 1.3, FL: 1.5, CE: 3.5, wy: [2.3, 3.3], panes: [[-1.2, 1.2]], sw: [.4, 1.5, 2.4, 3.1], wall: 0xeeeeea, desk: 0x2a2e34, ctl: 'lever', eye: [-.5, 2.85, 1.3], mate: 1, screen: 3, nose: 1 },
  emucab: { h: 10.65, zf: .22, dep: 1.75, W: 1.6, FL: 1.3, CE: 3.55, wy: [2.42, 3.27], panes: [[-1.52, -.12], [.12, 1.52]], sw: [.3, 1.2, 2.4, 3.1], wall: 0xd9d4c4, desk: 0x4a5058, ctl: 'lever', eye: [-.8, 2.9, 1.05], screen: 1 },
};
const needle = (g, x, y, z, len = .06) => { const b = new Batch(); b.box(0, -.012, 0, .009, len, .004, 0xd8342a, 0, 2); const m = mesh(b, true); m.position.set(x, y, z); g.add(m); return m; };
function dial(b, x, y, z, r, col = 0xf2efe4) { b.add(T.tube, x, y, z, r * 2.25, r * 2.25, .03, 0x15171a, 0, 0, 0, LIT); b.add(T.tube, x, y, z + .012, r * 2, r * 2, .02, col, 0, 0, 0, LAMP); for (let i = 0; i < 9; i++) { const a = 2.3 - i * 4.6 / 8; b.add(T.box, x - Math.sin(a) * r * .8, y + Math.cos(a) * r * .8 - .006, z + .024, .006, .016, .004, 0x15171a, 0, 0, -a, LIT); } }

// loco type as in trains.js. Returns { group, eye, update(dt, s) } where the group rides on the engine, or { outside, eye } for the steam engine.
export function buildCab(type) {
  if (type === 'wp') return { group: null, outside: true, eye: [-1.86, 3.12, 4.55], update() {} };                                       // lean out of the cab side, as steam drivers do
  const c = CAB[type]; if (!c) return null; LIT = .05;
  const b = new Batch(), g = new THREE.Group(), zF = -c.h + c.zf, zB = zF + c.dep, { W, FL, CE } = c, [wy0, wy1] = c.wy, top = FL + (c.ctl === 'stand' ? .5 : Math.min(.72, wy0 - FL - .02));
  b.box(0, FL - .06, (zF + zB) / 2, 2 * W + .2, .06, c.dep + .2, 0x33373c, 0, LIT); b.box(0, CE, (zF + zB) / 2, 2 * W + .2, .06, c.dep + .2, c.wall, 0, LIT);
  for (let i = 0; i < 6; i++) b.box(0, FL, zF + .3 + i * .32, 2 * W, .006, .05, 0x24282c, 0, LIT);                                         // ribbed floor
  crossWall(b, zF, -W - .05, W + .05, FL, CE, c.panes.map(p => ({ x0: p[0], x1: p[1], y0: wy0, y1: wy1 })), c.wall, .1);
  crossWall(b, zB, -W - .05, W + .05, FL, CE, c.rear ? c.panes.map(p => ({ x0: p[0], x1: p[1], y0: wy0, y1: wy1 })) : [], c.wall, .08);
  for (const sx of [-1, 1]) {
    sideWall(b, sx * (W + .04), zF, zB, FL, CE, [{ z0: zF + c.sw[0], z1: zF + c.sw[1], y0: c.sw[2], y1: c.sw[3] }], c.wall);
    b.box(sx * (W - .01), c.sw[2] - .05, zF + (c.sw[0] + c.sw[1]) / 2, .08, .05, c.sw[1] - c.sw[0] + .1, 0x55595e, 0, LIT);                // arm rest sill
    b.box(sx * W, FL, zB - .42, .03, 1.95, .6, 0x8a8f94, 0, LIT); b.box(sx * (W - .03), FL + 1.0, zB - .2, .03, .12, .03, 0xe6c11c, 0, LIT); // cab door
    b.box(sx * (W + .2), (c.sw[2] + c.sw[3]) / 2 - .05, zF + .12, .04, .3, .16, 0x1c1e21, 0, LIT);                                         // look-out mirror
    b.add(T.tube, sx * (W - .22), CE - .2, zF + .2, .22, .22, .08, 0x2a2e33, 0, 0, 0, LIT); b.add(T.tube, sx * (W - .22), CE - .2, zF + .24, .08, .08, .1, 0x8a8f94, 0, 0, 0, LIT);   // cab fans
  }
  for (const p of c.panes) { b.box((p[0] + p[1]) / 2, wy1 - .02, zF + .07, p[1] - p[0] - .1, .16, .02, 0x24282c, 0, LIT); b.box((p[0] + p[1]) / 2, wy0 - .03, zF + .08, p[1] - p[0] + .06, .03, .08, 0x15171a, 0, LIT); }
  b.box(0, CE - .04, (zF + zB) / 2, .5, .04, .2, 0xfff1c4, 0, LIT);                                                                       // cab light (kept dim so you can see out)
  // back wall: switch panel, extinguisher, notices
  if (!c.rear) { b.box(.3, FL + .9, zB - .07, 1.1, 1.3, .06, 0x8a8f94, 0, LIT); for (let i = 0; i < 24; i++) b.box(-.15 + (i % 8) * .13, FL + 1.25 + ((i / 8) | 0) * .28, zB - .11, .05, .12, .03, [0x15171a, 0xd8342a, 0x2bd66a, 0xe6c11c][i % 4 ? 0 : (i / 4) % 4 | 0], 0, i % 4 ? LIT : 2); b.box(-.85, FL + 1.3, zB - .06, .5, .65, .02, 0xf2efe4, 0, LIT); b.box(-.85, FL + 1.75, zB - .07, .4, .08, .02, 0xd8342a, 0, LIT); }
  b.cyl(W - .16, FL, zB - .9, .075, .5, 0xc62828, LIT); b.cyl(W - .16, FL + .5, zB - .9, .03, .1, 0x222, LIT);
  b.box(-W + .05, FL + 1.55, zB - .8, .03, .5, .06, 0xc62828, 0, LIT); b.box(-W + .05, FL + 1.55, zB - .68, .03, .5, .06, 0x1f9d48, 0, LIT);     // red and green flags
  // seats
  const SC = c.det ? 0x22356e : 0x2b3a55;
  const seat = (x, z) => { b.cyl(x, FL, z, .05, .44, 0x2a2e33, LIT); b.box(x, FL + .44, z, .5, .12, .5, SC, 0, LIT); b.add(T.box, x, FL + .5, z + .27, .5, .78, .12, SC, 0, .1, 0, LIT); if (c.det) { b.add(T.box, x, FL + 1.3, z + .36, .34, .2, .1, SC, 0, .1, 0, LIT); for (const s of [-1, 1]) b.box(x + s * .3, FL + .66, z + .05, .06, .05, .34, 0x2a2e33, 0, LIT); } };
  seat(c.eye[0], zF + c.eye[2] + .22); if (c.mate) { seat(-c.eye[0], zF + c.eye[2] + .22); seatsBegin(zF + c.eye[2], 9); SEATS.push({ x: -c.eye[0], y: FL + .1, z: zF + c.eye[2] + .16, ry: PI, seed: 12, fem: false, act: 4 }); person(FB, -c.eye[0], FL + .1, zF + c.eye[2] + .2, PI, { kind: 'sit', seed: 12 }); }
  const P = { needles: [], wipers: [] }, dx = c.eye[0];
  if (c.ctl === 'stand') {
    // ALCO control stand to the driver's left front, gauges on a panel above the short hood
    b.box(dx - .42, FL, zF + .45, .5, 1.02, .6, c.desk, 0, LIT); b.box(dx - .42, FL + 1.02, zF + .45, .56, .04, .66, 0x1c2a24, 0, LIT);
    b.box(dx + .25, FL, zF + .16, .7, .92, .22, c.desk, 0, LIT);
    for (const [i, x] of [[0, dx + .02], [1, dx + .22], [2, dx + .42]]) dial(b, x, FL + .76, zF + .28, .075, i === 1 ? 0xf2efe4 : 0xe6e2d2);
    P.needles.push(needle(g, dx + .22, FL + .76, zF + .31), needle(g, dx + .02, FL + .76, zF + .31));
    for (let i = 0; i < 6; i++) b.box(dx - .58 + i * .07, FL + 1.06, zF + .22, .035, .03, .035, [0xd8342a, 0x2bd66a, 0xe6c11c][i % 3], 0, 2);
    b.box(dx - .42, FL + .9, zF + .78, .04, .04, .08, 0x15171a, 0, LIT);
  } else {
    b.box(0, FL, zF + .4, 2 * W, top - FL, .72, c.desk, 0, LIT); b.box(0, top, zF + .4, 2 * W, .025, .76, 0x1c1f23, 0, LIT);
    b.box(0, FL, zF + .8, .5, top - FL - .25, .1, 0x24282c, 0, LIT);
    b.add(T.box, dx - .08, top + .02, zF + .2, .86, .24, .3, 0x1f2327, 0, 0, 0, LIT);                                                      // instrument binnacle
    for (const [i, x] of [[0, dx - .38], [1, dx - .19], [2, dx]]) dial(b, x, top + .13, zF + .355, .066);
    P.needles.push(needle(g, dx - .19, top + .13, zF + .385, .05), needle(g, dx - .38, top + .13, zF + .385, .05), needle(g, dx, top + .13, zF + .385, .05));
    for (let i = 0; i < 12; i++) b.box(dx - .42 + i * .075, top + .03, zF + .56, .04, .025, .04, [0xd8342a, 0x2bd66a, 0xe6c11c, 0xf2f2ee, 0x2b6fd6][i % 5], 0, 2);     // lit push buttons
    for (const x of [dx - .62, dx - .5]) { b.cyl(x, top + .02, zF + .58, .04, .1, 0x15171a, LIT); b.add(T.box, x, top + .12, zF + .58, .025, .025, .2, x < dx - .55 ? 0xc62828 : 0x15171a, 0, -.3, 0, LIT); }   // A9 and SA9 brake handles
    b.box(-dx + .1, top + .025, zF + .5, .3, .03, .22, 0x2b4a7a, 0, LIT); b.box(-dx - .3, top + .025, zF + .52, .07, .16, .04, 0x15171a, 0, LIT); b.box(-dx + .1, top + .056, zF + .5, .2, .004, .14, 0xf2f2ee, 0, LIT);   // log book, handset
  }
  if (c.nose) { b.box(0, 1.2, -c.h + 1.0, 2.5, .98, 1.9, 0xf0f0ec, 0, 0); b.box(0, 2.18, -c.h + 1.0, 2.0, .04, 1.7, 0x10161b, 0, 0); for (const sx of [-1, 1]) b.beam(sx * 1.22, wy0, zF - .02, sx * 1.02, wy1 + .1, zF + .5, .12, 0xeeeeea); }
  if (c.hood) { const z = -c.h + 1.5; b.box(0, 1.32, z, 1.9, .98, 2.2, 0xcf5f1c); b.box(0, 2.3, z, 1.9, .1, 2.2, 0xeadfb4); b.add(T.tube, 0, 2.02, -c.h + .42, .3, .3, .2, 0x2a2a2a); for (const sx of [-1.42, 1.42]) { b.beam(sx, 2.12, -c.h + .4, sx, 2.12, -c.h + 2.6, .05, 0xeadfb4); b.box(sx, 1.32, -c.h + .45, .05, 1, .05, 0xeadfb4); } b.box(0, 1.2, -c.h + 1.5, 2.95, .14, 2.3, 0x1d1d20);
    b.box(0, 1.32, 1.6, 2.0, 2.15, 11.2, 0xcf5f1c); b.box(0, 3.47, 1.6, 1.7, .14, 11.2, 0x8f9296); b.cyl(0, 3.61, -2.2, .28, .5, 0x222); for (const sx of [-1.42, 1.42]) b.beam(sx, 2.32, -c.h + 5.3, sx, 2.32, c.h - .5, .05, 0xeadfb4); b.box(0, 1.2, 1.6, 2.95, .14, 11.4, 0x1d1d20); }
  if (c.det) {
    // the WAP-7 cabin sheet: barred windscreens, cage fans, rivets, phone, LED box, full panel, centre handles
    for (const p of c.panes) for (let k = 1; k < 10; k++) b.box(p[0] + (p[1] - p[0]) * k / 10, wy0, zF + .1, .014, wy1 - wy0, .014, 0x30353a, 0, LIT);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 12; i++) for (const y of [FL + .95, wy1 + .14, CE - .06]) b.box(sx * (W - .005), y, zF + .12 + i * (c.dep - .2) / 11, .02, .02, .02, 0x8e938c, 0, LIT);
      const fx = sx * (W - .42), fy = CE - .34, fz = zF + .16;
      b.box(fx, fy + .2, fz - .04, .06, .16, .06, 0x2a2e33, 0, LIT);
      b.add(T.tube, fx, fy, fz, .5, .5, .1, 0x2a2e33, 0, 0, 0, LIT);
      for (let k = 0; k < 3; k++) b.add(T.tube, fx, fy, fz + .055 + k * .002, .48 - k * .15, .48 - k * .15, .008, k % 2 ? 0x2a2e33 : 0xa9aeb2, 0, 0, 0, LIT);
      for (let k = 0; k < 3; k++) b.add(T.box, fx, fy, fz + .03, .04, .38, .01, 0x15171a, 0, 0, k * 2.09, LIT);
    }
    for (let i = 0; i < 20; i++) b.box(-W + .1 + i * (2 * W - .2) / 19, wy1 + .14, zF + .06, .02, .02, .02, 0x8e938c, 0, LIT);
    b.box(-W + .2, FL + .95, zF + .12, .24, .46, .08, 0xd6d8d2, 0, LIT); b.box(-W + .2, FL + 1.0, zF + .18, .08, .28, .07, 0x15171a, 0, LIT); b.beam(-W + .2, FL + .86, zF + .2, -W + .26, FL + .5, zF + .22, .012, 0x15171a); // telephone
    b.box(W - .22, FL + .95, zF + .12, .3, .56, .08, 0xd6d8d2, 0, LIT); b.box(W - .22, FL + 1.32, zF + .17, .18, .08, .01, 0x2a0606, 0, LIT); b.box(W - .22, FL + 1.33, zF + .175, .14, .05, .01, 0xff2a18, 0, 2);
    for (const s of [-1, 1]) b.box(W - .22 + s * .06, FL + 1.1, zF + .17, .06, .1, .03, 0x15171a, 0, LIT);
    // sloped instrument panel across the console with screens, dials and buttons
    b.add(T.box, .2, top - .02, zF + .18, 1.6, .2, .3, 0x262a2f, 0, -.5, 0, LIT);
    b.add(T.box, .62, top + .02, zF + .3, .34, .2, .02, 0x1d5fb0, 0, -.5, 0, 2);
    for (let i = 0; i < 6; i++) b.add(T.box, .5 + i * .04, top + .02, zF + .312, .025, .02 + (i % 3) * .03, .01, 0x8fe0ff, 0, -.5, 0, 2);
    dial(b, -.02, top + .1, zF + .33, .07); dial(b, .2, top + .1, zF + .33, .05);
    P.extra = [needle(g, -.02, top + .1, zF + .36, .055)];
    for (let i = 0; i < 9; i++) b.box(-.12 + (i % 3) * .06 + .28, top + .06 + ((i / 3) | 0) * .04, zF + .31, .03, .025, .02, [0xd8342a, 0x2bd66a, 0xe6c11c][i % 3], 0, 2);
    for (let i = 0; i < 16; i++) b.box(-.3 + (i % 8) * .1, top + .015, zF + .66 + ((i / 8) | 0) * .08, .05, .02, .05, i % 5 === 0 ? 0xd8342a : i % 7 === 0 ? 0x2bd66a : 0x15171a, 0, i % 5 === 0 || i % 7 === 0 ? 2 : LIT);
    b.box(.95, top + .015, zF + .62, .2, .03, .14, 0xc62828, 0, LIT);                                         // emergency stop
    // centre pedestal with the throttle (black) and the brake (red) handles
    b.box(0, FL, zF + 1.0, .36, top - FL - .06, .36, 0x5a5f66, 0, LIT); b.box(0, top - .06, zF + 1.0, .4, .04, .4, 0x3a3e44, 0, LIT);
    for (const [x, col] of [[-.08, 0x15171a], [.08, 0xc62828]]) { b.box(x, top - .02, zF + 1.0, .05, .14, .08, 0x15171a, 0, LIT); b.box(x, top + .12, zF + 1.0, .05, .04, .16, col, 0, LIT); }
    // rear wall: door with a window, ceiling lamps
    b.box(-.2, FL, zB - .06, .78, 1.95, .04, 0xbfc4bc, 0, LIT); b.box(-.2, FL + 1.15, zB - .085, .4, .5, .01, 0x8fb2c8, 0, LIT); b.box(.1, FL + 1.0, zB - .1, .14, .04, .04, 0x8a8f94, 0, LIT);
    for (const z of [zF + .7, zB - .5]) b.box(0, CE - .045, z, .3, .03, .14, 0xfff6e0, 0, LAMP);
  }
  g.add(mesh(b)); if (SEATS) seatsEnd(g);
  if (c.plate) {                                                                                             // number plate over the windscreens
    const cv2 = document.createElement('canvas'); cv2.width = 256; cv2.height = 128; const G = cv2.getContext('2d');
    G.fillStyle = '#f2f0e8'; G.fillRect(0, 0, 256, 128); G.strokeStyle = '#141414'; G.lineWidth = 6; G.strokeRect(6, 6, 244, 116);
    G.fillStyle = '#141414'; G.textAlign = 'center'; G.textBaseline = 'middle'; G.font = '800 46px sans-serif'; G.fillText(c.plate[0], 128, 40); G.fillText(c.plate[1], 128, 90);
    const tx = new THREE.CanvasTexture(cv2); tx.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(.42, .21), new THREE.MeshLambertMaterial({ map: tx })); pm.position.set(0, Math.min(CE - .16, wy1 + .2), zF + .07); g.add(pm);
  }
  // the moving parts
  const part = (fn, x, y, z) => { const pb = new Batch(); fn(pb); const m = mesh(pb, true); m.position.set(x, y, z); g.add(m); return m; };
  if (c.ctl === 'wheel') P.wheel = part((p) => { p.cyl(0, 0, 0, .03, .12, 0x15171a, LIT); p.add(T.cyl, 0, .12, 0, .34, .03, .34, 0x15171a, 0, 0, 0, LIT); p.box(.13, .15, 0, .03, .07, .03, 0xe9e4d4, 0, LIT); p.box(0, .15, 0, .3, .012, .02, 0xb9bcc0, 0, LIT); }, dx + .34, top + .02, zF + .52);
  else if (c.ctl === 'stand') P.lever = part((p) => { p.box(0, 0, .12, .03, .03, .26, 0xb9bcc0, 0, LIT); p.sph(0, -.02, .26, .035, 0x15171a, LIT); }, dx - .42, FL + .8, zF + .76);
  else P.lever = part((p) => { p.box(0, 0, 0, .03, .2, .03, 0xb9bcc0, 0, LIT); p.sph(0, .18, 0, .04, 0x15171a, LIT); }, dx + .34, top + .02, zF + .5);
  P.chai = part((p) => { p.cyl(0, 0, 0, .034, .085, 0xb9743a, LIT); p.cyl(0, .085, 0, .037, .006, 0xe9e4d4, LIT); }, dx + .58, (c.ctl === 'stand' ? FL + .92 : top + .025), zF + (c.ctl === 'stand' ? .2 : .6));
  for (const p of c.panes) { const n = p[1] - p[0] > 1.6 ? 2 : 1; for (let k = 0; k < n; k++) { const x = n === 2 ? (k ? p[1] - .55 : p[0] + .55) : (p[0] + p[1]) / 2, len = Math.min(.8, wy1 - wy0 - .08); const w = part((pb) => { pb.box(0, -len, 0, .016, len, .016, 0x15171a); pb.box(0, -len, .012, .028, len * .7, .01, 0x0c0d0e); }, x, wy1 - .02, zF - .08); P.wipers.push(w); } }
  // the wet film on the glass that the wipers clear
  const x0 = c.panes[0][0], x1 = c.panes[c.panes.length - 1][1];
  P.film = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, wy1 - wy0), new THREE.MeshBasicMaterial({ color: 0xb4c0c8, transparent: true, opacity: 0, depthWrite: false })); P.film.position.set((x0 + x1) / 2, (wy0 + wy1) / 2, zF - .04); g.add(P.film);
  // rain drops and fog mist that build up on the glass and slowly run off; each wiper clears the arc it sweeps; no new drops inside a tunnel
  const dW = 512, dH = Math.max(64, Math.round(dW * (wy1 - wy0) / (x1 - x0))), dcv = document.createElement('canvas'); dcv.width = dW; dcv.height = dH;
  const dg = dcv.getContext('2d'), dTex = new THREE.CanvasTexture(dcv); dTex.colorSpace = THREE.SRGBColorSpace;
  P.drops = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, wy1 - wy0), new THREE.MeshBasicMaterial({ map: dTex, transparent: true, depthWrite: false })); P.drops.position.set((x0 + x1) / 2, (wy0 + wy1) / 2, zF - .036); g.add(P.drops);
  const dsc = dW / (x1 - x0), dpx = (x) => (x - x0) * dsc, dpy = (y) => (wy1 - y) * dsc, wl = Math.min(.8, wy1 - wy0 - .08);
  let dAcc = 0, dFade = 0, dAny = 0; const prevA = P.wipers.map(() => 0);
  const drop = (mist) => {
    const x = Math.random() * dW, y = Math.random() * dH, r = (mist ? .6 + Math.random() * .9 : 1 + Math.random() * Math.random() * 3.6) * dW / 512;
    dg.globalCompositeOperation = 'source-over';
    dg.fillStyle = mist ? 'rgba(214,222,228,.22)' : 'rgba(170,190,205,.3)'; dg.beginPath(); dg.arc(x, y, r, 0, 7); dg.fill();
    if (!mist) { dg.fillStyle = 'rgba(40,52,62,.22)'; dg.beginPath(); dg.arc(x, y + r * .35, r * .8, 0, 3.14); dg.fill(); dg.fillStyle = 'rgba(255,255,255,.5)'; dg.beginPath(); dg.arc(x - r * .3, y - r * .35, r * .3, 0, 7); dg.fill(); }
  };
  const wipeDrops = (dt, s) => {
    const rain = s.rain || 0, mist = !!s.fog && rain < .05;
    dAcc += dt * (rain > .05 ? 16 + rain * 90 : mist ? 14 : 0) * (1 + Math.min(1.5, s.kmh / 70));
    let dirty = false; while (dAcc >= 1) { dAcc--; drop(mist); dirty = true; dAny = 1; }
    if (dAny) { dFade += dt; if (dFade > .25) { dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = rain <= .05 && !mist ? 'rgba(0,0,0,.06)' : 'rgba(0,0,0,.035)'; dg.fillRect(0, 0, dW, dH); dFade = 0; dirty = true; } }
    P.wipers.forEach((w, i) => {
      const a0 = prevA[i], a1 = w.rotation.z; prevA[i] = a1; if (!dAny || Math.abs(a1 - a0) < 1e-4) return;
      const cx = dpx(w.position.x), cy = dpy(w.position.y), ca = (t) => Math.PI / 2 - t;        // blade at angle t points along (sin t, -cos t)
      dg.globalCompositeOperation = 'destination-out'; dg.fillStyle = '#000'; dg.beginPath(); dg.moveTo(cx, cy); dg.arc(cx, cy, (wl + .03) * dsc, ca(a0), ca(a1), a1 > a0); dg.closePath(); dg.fill(); dirty = true;
    });
    if (dirty) dTex.needsUpdate = true;
  };
  // the driver's display: speed, limit, effort, clock
  let cv = null, ctx = null, tex = null, scrT = 0;
  if (c.screen) {
    cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; ctx = cv.getContext('2d'); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sx = c.ctl === 'lever' ? dx + .34 : dx, m = new THREE.Mesh(new THREE.PlaneGeometry(.3, .19), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(sx - .02, top + .15, zF + .3); m.rotation.x = -.35; g.add(m);
    const bz = new Batch(); bz.add(T.box, sx - .02, top + .02, zF + .27, .34, .26, .05, 0x15171a, 0, -.35, 0, LIT); if (c.screen > 1) for (const ox of [-.74, .38]) { bz.add(T.box, sx + ox, top + .02, zF + .27, .32, .24, .05, 0x15171a, 0, -.35, 0, LIT); bz.add(T.box, sx + ox, top + .05, zF + .3, .28, .18, .02, 0x123a5a, 0, -.35, 0, 2); } g.add(mesh(bz));
  }
  const update = (dt, s) => {
    // s: { kmh, limit, notch, emg, a, rain, wipers, t, clock, sig, vmax, brake }
    const top2 = Math.max(120, Math.ceil(s.vmax / 20) * 20 + 20), ang = (f) => 2.3 - Math.min(1.02, Math.max(0, f)) * 4.6;
    if (P.extra) P.extra[0].rotation.z = ang(s.kmh / top2);
    if (P.needles[0]) P.needles[0].rotation.z = ang(s.kmh / top2); if (P.needles[1]) P.needles[1].rotation.z = ang(.72 - s.brake * .5 - (s.emg ? .2 : 0)); if (P.needles[2]) P.needles[2].rotation.z = ang(.5 + s.notch * .09);
    if (P.lever) P.lever.rotation.x += ((c.ctl === 'stand' ? .12 : -.16) * s.notch - P.lever.rotation.x) * Math.min(1, dt * 10); if (P.wheel) P.wheel.rotation.y += (-s.notch * .5 - P.wheel.rotation.y) * Math.min(1, dt * 8);
    P.chai.rotation.x = Math.max(-.5, Math.min(.5, s.a * .22));
    const sw = s.wipers ? Math.sin(s.t * (s.rain > .5 ? 5.6 : 4.4)) * .95 : 0; P.wipers.forEach((w, i) => { w.rotation.z += (sw * (i % 2 ? -1 : 1) + (s.wipers ? 0 : (i % 2 ? -1.3 : 1.3)) - w.rotation.z) * Math.min(1, dt * 12); });
    P.film.material.opacity += ((s.rain > .05 ? (s.wipers ? .05 : .14 + s.rain * .35) : s.fog ? (s.wipers ? .03 : .12) : 0) - P.film.material.opacity) * Math.min(1, dt * 1.5); P.film.visible = P.film.material.opacity > .01;
    wipeDrops(dt, s);
    scrT -= dt; if (ctx && scrT <= 0) {
      scrT = .2; const G = ctx; G.fillStyle = '#06131c'; G.fillRect(0, 0, 256, 160); G.fillStyle = '#0d2a3a'; G.fillRect(0, 0, 256, 24); G.fillStyle = '#8fd0ff'; G.font = '700 14px sans-serif'; G.textBaseline = 'middle'; G.textAlign = 'left'; G.fillText(s.clock, 8, 13); G.textAlign = 'right'; G.fillText('MAX ' + Math.round(s.limit), 248, 13);
      G.textAlign = 'center'; G.fillStyle = s.kmh > s.limit + 5 ? '#ff5a48' : '#e9f6ff'; G.font = '900 64px sans-serif'; G.fillText(Math.round(s.kmh), 104, 74); G.font = '700 14px sans-serif'; G.fillStyle = '#8fd0ff'; G.fillText('km/h', 104, 112);
      G.fillStyle = '#12303f'; G.fillRect(196, 34, 30, 108); const n = s.notch; G.fillStyle = n > 0 ? '#2bd66a' : '#ff6a5c'; if (n > 0) G.fillRect(196, 88 - n * 10.8, 30, n * 10.8); else if (n < 0) G.fillRect(196, 88, 30, -n * 10.8); G.fillStyle = '#e9f6ff'; G.fillRect(192, 87, 38, 2); G.font = '700 12px sans-serif'; G.fillText(s.emg ? 'EMG' : n > 0 ? 'TE ' + n : n < 0 ? 'BE ' + -n : 'N', 211, 150);
      G.fillStyle = ['#ff2418', '#ffc81f', '#ffc81f', '#2dff6a', '#3a4a55'][s.sig < 0 ? 4 : s.sig]; G.beginPath(); G.arc(24, 136, 10, 0, 7); G.fill(); G.fillStyle = '#8fd0ff'; G.textAlign = 'left'; G.fillText(s.sigD, 42, 137);
      tex.needsUpdate = true;
    }
  };
  return { group: g, eye: [c.eye[0], c.eye[1], zF + c.eye[2]], update };
}