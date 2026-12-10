// Real people. Six scanned and modelled people from models/*.glb (one file holds two women, split here into two),
// posed in code: walk, stand about, talk, phone, read, wave and sit. They stand in for the nearest box people
// on platforms and in villages (see people.js), fill the seats near you inside a coach and sit beside you in the cab.
// The models face +z with their left on +x, the same frame the box people use.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const PI = Math.PI, BASE = new URL('../models/', import.meta.url).href;
const FILES = [['avaturn', 0, 1.72], ['kurta', 0, 1.7], ['teen', 0, 1.68], ['saree', 1, 1.58], ['hoodie', 1, 1.6], ['south-pair', 1, 1.57]];
const ROLES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'];
const clean = (n) => n.replace(/^mixamorig[:_]?/i, '').replace(/_\d+$/, '');
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const D = {}; for (const r of ROLES) D[r] = new THREE.Quaternion();

export const H = { ready: false, men: [], women: [], all: [], shadows: true };
let loading = null;

// materials: plain Lambert so they take the same sun, lamps and fog as the rest of the world
function convert(root, cache) {
  root.traverse(o => {
    if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false;
    const one = (m) => { if (cache.has(m)) return cache.get(m); const hair = /hair|lash|brow/i.test(m.name), n = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, alphaTest: hair || m.transparent || m.alphaTest ? .5 : 0, side: hair ? THREE.DoubleSide : THREE.FrontSide, name: m.name }); if (n.map) n.map.colorSpace = THREE.SRGBColorSpace; cache.set(m, n); return n; };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  });
}
function bonesOf(root) { const b = {}; root.traverse(o => { if (o.isBone) { const n = clean(o.name); if (ROLES.includes(n) && !b[n]) b[n] = o; } }); return b; }
const under = (o, top) => { for (; o; o = o.parent) if (o === top) return true; return false; };

// one template: the model scaled so it stands `tall` metres with its feet on y 0, plus the rest pose of each bone
function template(name, fem, tall, root) {
  const wrap = new THREE.Group(); wrap.add(root); wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap), c = box.getCenter(new THREE.Vector3()), h = box.max.y - box.min.y, s = tall / h;
  root.position.set(-c.x, -box.min.y, -c.z); wrap.scale.setScalar(s); wrap.updateMatrixWorld(true);
  const bones = bonesOf(wrap), rest = {}, inv = new THREE.Quaternion().copy(wrap.getWorldQuaternion(new THREE.Quaternion())).invert();
  for (const r of ROLES) { const b = bones[r]; if (!b) continue; const pq = inv.clone().multiply(b.parent.getWorldQuaternion(new THREE.Quaternion())), bq = inv.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())); rest[r] = { A: pq.invert(), B: bq }; }
  const y = (r) => bones[r] ? bones[r].getWorldPosition(new THREE.Vector3()).y / s : 0;
  const thigh = y('LeftUpLeg') - y('LeftLeg'), hip = y('LeftUpLeg');
  return { name, fem, wrap, rest, thigh, hip, tall, s };
}
function split(name, fem, tall, scene) {
  scene.updateMatrixWorld(true); const hips = []; scene.traverse(o => { if (o.isBone && clean(o.name) === 'Hips' && !hips.some(h => under(o, h))) hips.push(o); });
  if (hips.length < 2) return [template(name, fem, tall, scene)];
  return hips.map((_, k) => {
    const c = SkeletonUtils.clone(scene), hs = []; c.traverse(o => { if (o.isBone && clean(o.name) === 'Hips' && !hs.some(h => under(o, h))) hs.push(o); });
    const keep = hs[k], drop = []; c.traverse(o => { if (o.isSkinnedMesh && !o.skeleton.bones.some(b => under(b, keep))) drop.push(o); });
    for (const h of hs) if (h !== keep) drop.push(h); for (const o of drop) o.parent.remove(o);
    return template(name + (k ? '-b' : '-a'), fem, tall + (k ? .03 : 0), c);
  });
}


// Lightweight articulated procedural people used when the optional reference GLBs are not bundled.
// Rounded capsule anatomy (not box stand-ins), shared primitive geometries/materials per variant.
function proceduralTemplate(name, fem, tall, paletteIndex) {
  const root = new THREE.Group();
  const skinColors = [0x9b6547, 0xb77a55, 0xc58a63, 0x80513b, 0xd09a72];
  const clothColors = [0x2c6eaa, 0x8b3d35, 0x47734b, 0x6c4c86, 0xd0a13a, 0x2e7778];
  const skin = new THREE.MeshLambertMaterial({ color: skinColors[paletteIndex % skinColors.length] });
  const cloth = new THREE.MeshLambertMaterial({ color: clothColors[(paletteIndex * 3 + (fem ? 2 : 0)) % clothColors.length] });
  const lower = new THREE.MeshLambertMaterial({ color: clothColors[(paletteIndex + 4) % clothColors.length] });
  const hair = new THREE.MeshLambertMaterial({ color: [0x17120f, 0x2b1b13, 0x33251b][paletteIndex % 3] });
  const shoe = new THREE.MeshLambertMaterial({ color: 0x302b28 });
  const capsule = new THREE.CapsuleGeometry(0.09, 0.22, 3, 7);
  const torsoGeo = new THREE.CapsuleGeometry(fem ? 0.17 : 0.19, fem ? 0.34 : 0.38, 4, 8);
  const headGeo = new THREE.SphereGeometry(0.115, 10, 8);
  const footGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const bone = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.position.set(x,y,z); parent.add(b); return b; };
  const mesh = (parent, geo, mat, x,y,z, sx=1,sy=1,sz=1) => { const m = new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow = true; m.frustumCulled = false; parent.add(m); return m; };
  const hips = bone('Hips', root, 0, 0.86, 0);
  mesh(hips, new THREE.SphereGeometry(0.16, 9, 7), lower, 0, 0, 0, 1, .72, .8);
  const spine = bone('Spine', hips, 0, .13, 0);
  mesh(spine, torsoGeo, cloth, 0, .17, 0, 1, 1, .82);
  const spine1 = bone('Spine1', spine, 0, .16, 0);
  const spine2 = bone('Spine2', spine1, 0, .16, 0);
  const neck = bone('Neck', spine2, 0, .17, 0);
  mesh(neck, new THREE.CylinderGeometry(.055,.06,.10,7), skin, 0,.04,0);
  const head = bone('Head', neck, 0, .08, 0);
  mesh(head, headGeo, skin, 0,.075,0, 1,1.08,.95);
  mesh(head, new THREE.SphereGeometry(.12,8,6), hair, 0,.145,-.018, 1,.48,1.02);
  // Subtle ear shapes and a nose give the head a readable silhouette from trackside distance.
  mesh(head, new THREE.SphereGeometry(.025,6,5), skin, -.112,.07,0);
  mesh(head, new THREE.SphereGeometry(.025,6,5), skin, .112,.07,0);
  mesh(head, new THREE.SphereGeometry(.018,6,5), skin, 0,.045,.105, .8,1,1.4);
  for (const side of ['Left','Right']) {
    const sign = side === 'Left' ? -1 : 1;
    const upLeg = bone(side+'UpLeg', hips, sign*.105, -.12, 0);
    mesh(upLeg, capsule, lower, 0,-.20,0, .92,1.35,.92);
    const leg = bone(side+'Leg', upLeg, 0,-.39,0);
    mesh(leg, capsule, lower, 0,-.19,0, .82,1.25,.82);
    const foot = bone(side+'Foot', leg, 0,-.38,.035);
    mesh(foot, footGeo, shoe, 0,-.025,.045, 1.25,.58,1.8);
    const arm = bone(side+'Arm', spine2, sign*.22,.09,0);
    mesh(arm, capsule, cloth, sign*.025,-.14,0, .72,1.05,.72);
    const fore = bone(side+'ForeArm', arm, sign*.035,-.27,0);
    mesh(fore, capsule, fem ? skin : cloth, 0,-.13,0, .62,.95,.62);
    mesh(fore, new THREE.SphereGeometry(.055,7,6), skin, 0,-.29,.01, .85,1.1,.8);
  }
  if (fem) {
    // A tapered knee-length kurta/saree-like outer garment silhouette, softly rounded.
    mesh(hips, new THREE.CylinderGeometry(.18,.27,.55,10,1), cloth, 0,-.23,0, 1,1,.82);
  }
  const box = new THREE.Box3().setFromObject(root), height = box.max.y-box.min.y;
  root.position.y -= box.min.y;
  const wrap = new THREE.Group(); wrap.add(root); wrap.scale.setScalar(tall/height); wrap.updateMatrixWorld(true);
  const bones = bonesOf(wrap), rest = {};
  const inv = wrap.getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const r of ROLES) { const b=bones[r]; if(!b) continue; const pq=inv.clone().multiply(b.parent.getWorldQuaternion(new THREE.Quaternion())), bq=inv.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion())); rest[r]={A:pq.invert(),B:bq}; }
  const y = r => bones[r] ? bones[r].getWorldPosition(new THREE.Vector3()).y/(tall/height) : 0;
  return { name, fem, wrap, rest, thigh:y('LeftUpLeg')-y('LeftLeg'), hip:y('LeftUpLeg'), tall, s:tall/height };
}
function makeProceduralSet() {
  return [proceduralTemplate('procedural-man-a',false,1.72,0), proceduralTemplate('procedural-man-b',false,1.69,1), proceduralTemplate('procedural-kurta',false,1.70,2), proceduralTemplate('procedural-woman-a',true,1.58,3), proceduralTemplate('procedural-woman-b',true,1.60,4), proceduralTemplate('procedural-child',true,1.22,1)];
}

export function loadHumans() {
  if (loading) return loading;
  const L = new GLTFLoader(), cache = new Map();
  loading = Promise.all(FILES.map(([f, fem, tall]) => L.loadAsync(BASE + f + '.glb').then(g => { convert(g.scene, cache); return split(f, fem, tall, g.scene); }).catch(e => { console.warn('human', f, e); return []; })))
    .then(list => { let templates = list.flat(); if (!templates.length) { console.warn('[Bharat Express] Reference GLB people were not bundled; using rounded procedural human models.'); templates = makeProceduralSet(); } for (const t of templates) { H.all.push(t); (t.fem ? H.women : H.men).push(t); } H.ready = H.all.length > 0; return H; });
  return loading;
}

// a posable copy of a template
export function makeHuman(tpl, sc = 1) {
  const root = SkeletonUtils.clone(tpl.wrap); root.scale.multiplyScalar(sc); root.matrixAutoUpdate = true;
  root.traverse(o => { if (o.isMesh) { o.castShadow = H.shadows; o.frustumCulled = false; } });
  return { root, tpl, sc, bones: bonesOf(root), y: 0 };
}
export function pickTemplate(fem, seed, kid) { const a = kid ? H.all.filter(t => t.name === (fem ? 'hoodie' : 'teen')) : fem ? H.women : H.men; return a.length ? a[((seed * 2654435761) >>> 0) % a.length] : H.all[0]; }

const rx = (q, a) => q.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), a)), ry = (q, a) => q.multiply(_q.setFromAxisAngle(_v.set(0, 1, 0), a)), rz = (q, a) => q.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), a));
// P: { walk (0..1), ph, sit, act, t, wave, hy, look (head down), lean, kid }
// Each delta is a rotation in the model's rest frame, carried along by the bones above it.
export function poseHuman(h, P) {
  for (const r of ROLES) D[r].identity();
  const t = P.t || 0, w = P.walk || 0, ph = P.ph || 0, sw = Math.sin(ph) * w;
  let aL = .1 + sw * .42, aR = .1 - sw * .42, bL = .18 + w * .25, bR = .18 + w * .25, dL = 1.32, dR = 1.32, hy = P.hy || 0, look = P.look || 0;
  const breathe = Math.sin(t * 1.7) * .015;
  rx(D.Spine, (P.lean || 0) + breathe + w * .06);
  if (P.sit) {
    for (const s of ['Left', 'Right']) { rx(D[s + 'UpLeg'], -1.5); rx(D[s + 'Leg'], 1.42); }
    rz(D.LeftUpLeg, .06); rz(D.RightUpLeg, -.06); aL = aR = -.12; bL = bR = 1.5; dL = dR = 1.25; rx(D.Spine, -.04);
  } else {
    const kL = w ? .12 + Math.max(0, Math.sin(ph + 1.3)) * .85 * w : .04, kR = w ? .12 + Math.max(0, Math.sin(ph + 1.3 + PI)) * .85 * w : .04;
    rx(D.LeftUpLeg, -sw * .48 - kL * .3); rx(D.RightUpLeg, sw * .48 - kR * .3); rx(D.LeftLeg, kL); rx(D.RightLeg, kR);
    if (!w) { rz(D.LeftUpLeg, .04); rz(D.RightUpLeg, -.04); }
  }
  const act = w ? -1 : P.act;
  if (P.wave) { dR = -1.15; aR = 0; bR = 0; rz(D.RightForeArm, -.35 + Math.sin(t * 8) * .45); hy += .15; }
  else if (act === 1) { aR = -.55 + Math.sin(t * 3.1) * .25; bR = .9 + Math.sin(t * 2.3) * .2; hy += Math.sin(t * 1.3) * .25; }      // talking with a hand
  else if (act === 2) { aR = -.25; dR = 1.12; bR = 2.55; hy += .2; }                                                                   // on the phone
  else if (act === 3) hy += Math.sin(t * .8) * .75;                                                                                     // looking about
  else if (act === 4) { aL = aR = -.32; bL = bR = 1.5; dL = dR = 1.2; }                                                               // hands together
  else if (act === 5) { aL = -.5; bL = 1.6; look += .35; rx(D.Spine1, .08); }                                                         // reading
  if (P.sit && act === 5) { aL = aR = -.45; bL = bR = 1.5; }
  rx(D.LeftArm, aL); rz(D.LeftArm, -dL); rx(D.RightArm, aR); rz(D.RightArm, dR);
  ry(D.LeftForeArm, -bL); ry(D.RightForeArm, bR);
  ry(D.Neck, hy * .4); ry(D.Head, hy * .6); rx(D.Head, look);
  const B = h.bones, R = h.tpl.rest;
  for (const r of ROLES) { const b = B[r], k = R[r]; if (b && k) b.quaternion.copy(k.A).multiply(D[r]).multiply(k.B); }
  h.y = P.sit ? -h.tpl.thigh * h.tpl.s * h.sc * .96 : w ? -Math.abs(Math.cos(ph)) * .02 : 0;
}

// ---------- standing in for the nearest box people ----------
const OK = { man: 1, woman: 1, kid: 1, wave: 1 };
export class Crowd {
  constructor(scene, q = 1) { this.scene = scene; this.pool = new Map(); this.used = []; this.t = 0; this.setQuality(q); loadHumans(); }
  setQuality(q) { this.max = q > .9 ? 26 : q > .6 ? 16 : 8; this.range = q > .9 ? 70 : 50; H.shadows = q > .6; }
  get(tpl, kid) {
    const key = tpl.name + (kid ? 'k' : ''), list = this.pool.get(key) || []; this.pool.set(key, list);
    let h = list.find(x => !x.busy); if (!h) { h = makeHuman(tpl, kid ? .72 : 1); h.root.visible = false; this.scene.add(h.root); list.push(h); }
    h.busy = true; return h;
  }
  // pick who gets a real body (a few times a second); everyone else stays a box person
  assign(list, cam) {
    if (!H.ready) return;
    const cx = cam.position.x, cz = cam.position.z, R2 = this.range * this.range, c = [];
    for (const a of list) { if (!OK[a.kind] || !a.vis) continue; const dx = a.px - cx, dz = a.pz - cz, d = dx * dx + dz * dz; if (d < R2 * (a.hum ? 1.2 : 1)) { a.hd = d - (a.hum ? 30 : 0); c.push(a); } }
    c.sort((p, q) => p.hd - q.hd); if (c.length > this.max) c.length = this.max;
    const keep = new Set(c);
    for (const a of this.used) if (!keep.has(a) && a.hum) { a.hum.busy = false; a.hum.root.visible = false; a.hum = null; }
    for (const a of c) if (!a.hum) a.hum = this.get(pickTemplate(a.fem, a.seed * 7 + (a.k * 1000 | 0), a.kind === 'kid'), a.kind === 'kid');
    this.used = c;
  }
  drive(t, T) {
    for (const a of this.used) {
      const h = a.hum; if (!h) continue; if (!a.vis) { h.root.visible = false; continue; }
      poseHuman(h, { walk: a.moving ? Math.min(1, .7 + (a.run || 1) * .3) : 0, ph: a.ph, act: a.act, t: t + a.k * 40, wave: a.kind === 'wave' && (a.near || !T.on), hy: 0 });
      h.root.visible = true; h.root.position.set(a.px, a.y + h.y, a.pz); h.root.rotation.set(0, a.h, 0); h.root.scale.setScalar(h.tpl.s * h.sc * (a.kind === 'kid' ? 1 : a.s));
    }
  }
  dispose() { for (const l of this.pool.values()) for (const h of l) this.scene.remove(h.root); this.pool.clear(); this.used = []; }
}

// ---------- seated passengers inside a coach or cab ----------
// seats: [{ x, y, z, ry, seed, fem }] in the group's frame; a box stand-in (fallback mesh) shows until the models load
export function seatHumans(group) {
  const S = group.userData.seats; if (!S || !S.length) return;
  const go = () => {
    if (group.userData.seated || !H.ready) return; group.userData.seated = true;
    const list = group.userData.sitters = [];
    for (const s of S) {
      const h = makeHuman(pickTemplate(s.fem, s.seed), 1); h.root.traverse(o => { if (o.isMesh) o.castShadow = false; });
      h.act = s.act !== undefined ? s.act : [0, 4, 3, 0, 5, 2, 4, 3, 1, 0][s.seed % 10]; h.k = (s.seed * .37) % 1; h.s = s;
      poseHuman(h, { sit: 1, act: h.act, t: h.k * 40 }); h.root.position.set(s.x, s.y + h.y, s.z); h.root.rotation.y = s.ry; h.root.scale.setScalar(h.tpl.s); group.add(h.root); list.push(h);
    }
    if (group.userData.fallback) group.userData.fallback.visible = false;
  };
  if (H.ready) go(); else loadHumans().then(go);
}
// a little life in the seats: heads turn, hands move. Only for the coach you are in.
export function liveSeats(group, t) {
  const L = group.userData.sitters; if (!L) return;
  for (const h of L) poseHuman(h, { sit: 1, act: h.act, t: t + h.k * 40, hy: Math.sin(t * .3 + h.k * 9) * .35 * (h.act === 3 ? 0 : 1) });
}