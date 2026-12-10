// The yard: build your own rake. Pick the engines (up to three up front in multiple, up to two bankers at the back),
// the coaches or wagons, the paint and the load. Weight, power and brakes come from real-ish numbers for each vehicle,
// then scale the game's tuned figures for that train, so the stock rakes drive exactly as before.
import { TRAINS } from './route.js';

export const LOCOS = {
  wap7: { name: 'WAP-7', kind: 'Electric, passenger', t: 123, kw: 4500, te: 322, hp: 6120, v: 130, sound: 'electric' },
  wap5: { name: 'WAP-5', kind: 'Electric, high speed', t: 78, kw: 4000, te: 258, hp: 5440, v: 160, sound: 'electric' },
  wap4: { name: 'WAP-4', kind: 'Electric, mixed', t: 113, kw: 3730, te: 300, hp: 5000, v: 110, sound: 'electric' },
  wag9: { name: 'WAG-9', kind: 'Electric, heavy freight', t: 123, kw: 4500, te: 460, hp: 6120, v: 100, sound: 'electric' },
  wdm3a: { name: 'WDM-3A', kind: 'ALCO diesel', t: 117, kw: 1940, te: 270, hp: 3100, v: 100, sound: 'diesel' },
  wp: { name: 'WP steam', kind: 'Steam Pacific + tender', t: 105, kw: 1200, te: 135, hp: 1600, v: 90, sound: 'steam' },
};
export const BANKERS = ['wag9', 'wdm3a', 'wap7', 'wap4'];
const TENDER_T = 70;

// coaches: tonnes empty, seats, brake factor by family
export const COACHES = {
  eog: { name: 'Power car', short: 'EOG', t: 52, seats: 0 },
  slr: { name: 'Guard + luggage', short: 'SLR', t: 40, seats: 30 },
  h: { name: 'First AC', short: '1A', t: 44, seats: 24 },
  a: { name: 'AC 2-tier', short: '2A', t: 46, seats: 52 },
  b: { name: 'AC 3-tier', short: '3A', t: 47, seats: 72 },
  pc: { name: 'Pantry car', short: 'PC', t: 44, seats: 0 },
  s: { name: 'Sleeper', short: 'SL', t: 45, seats: 80 },
  gs: { name: 'General', short: 'GS', t: 44, seats: 100 },
  old: { name: 'Heritage coach', short: 'HC', t: 42, seats: 56 },
  oldslr: { name: 'Heritage van', short: 'HV', t: 38, seats: 10 },
};
export const WAGONS = {
  boxn: { name: 'BOXN coal', short: 'BOXN', full: 81, empty: 25 },
  bcn: { name: 'BCN covered', short: 'BCN', full: 81, empty: 27 },
  tank: { name: 'Oil tanker', short: 'TANK', full: 79, empty: 27 },
  cont: { name: 'Container flat', short: 'BLC', full: 72, empty: 22 },
};
// paint: which family of coach it is, top speed of the coaches and what types that family builds
export const LIVERIES = {
  raj: { name: 'Rajdhani', col: '#b22a2e', fam: 'lhb' }, sh: { name: 'Shatabdi', col: '#3577c4', fam: 'lhb' }, dur: { name: 'Duronto', col: '#4c8e3b', fam: 'lhb' },
  tejas: { name: 'Tejas', col: '#e07d18', fam: 'lhb' }, hum: { name: 'Humsafar', col: '#2b5fa8', fam: 'lhb' },
  icf: { name: 'ICF blue', col: '#24468a', fam: 'icf' }, garib: { name: 'Garib Rath', col: '#2f7d47', fam: 'icf' },
  old: { name: 'Old maroon', col: '#7b2a22', fam: 'old' }, heritage: { name: 'Heritage', col: '#6e1f1f', fam: 'heritage' },
};
export const FAMS = {
  lhb: { v: 160, brk: 1, types: ['eog', 'h', 'a', 'b', 'pc', 's', 'gs'] },
  icf: { v: 110, brk: .85, types: ['slr', 'h', 'a', 'b', 'pc', 's', 'gs'] },
  old: { v: 100, brk: .8, types: ['slr', 's', 'gs'] },
  heritage: { v: 90, brk: .75, types: ['oldslr', 'old'] },
};
const SWAP = { eog: 'slr', slr: 'eog', oldslr: 'slr', old: 'gs', h: 'a', a: 'b', b: 's', pc: 's', s: 'gs', gs: 's' };
export const MAX_COACH = 24, MAX_WAGON = 58, MAX_FRONT = 3, MAX_REAR = 2;
const PAXT = .075;                                       // a passenger and their luggage, in tonnes

export const trainset = (id) => id === 'vande' || id === 'local';
const SET = { vande: { mid: 'vb', cab: 'vbcab', end: 'vbend', base: 15, min: 2, max: 18, t: 50 }, local: { mid: 'emu', cab: 'emucab', end: 'emuend', base: 4, min: 1, max: 13, t: 50 } };

// the stock rake of a train, as a yard card
export function stockConsist(id) {
  const sp = TRAINS[id] || TRAINS.rajdhani;
  if (trainset(id)) return { cars: SET[id].base + 2 };
  const c = { lead: sp.loco, front: 1, rear: 0, rearType: 'wag9', livery: sp.rakeKind, coaches: {}, loaded: true };
  for (const t of sp.rake) if (t !== 'tender' && t !== 'bvan') c.coaches[t] = (c.coaches[t] || 0) + 1;
  return c;
}
export function sameConsist(a, b) { return JSON.stringify(norm(a)) === JSON.stringify(norm(b)); }
function norm(c) { const o = { ...c, coaches: {} }; for (const k of Object.keys(c.coaches || {}).sort()) if (c.coaches[k] > 0) o.coaches[k] = c.coaches[k]; return o; }

// a safe copy of a saved card for this train (old saves, bad values)
export function cleanConsist(id, c) {
  const s = stockConsist(id); if (!c || typeof c !== 'object') return s;
  if (trainset(id)) { const S = SET[id]; return { cars: Math.max(S.min + 2, Math.min(S.max + 2, Math.round(+c.cars || s.cars))) }; }
  const fr = id === 'freight', o = { ...s, ...c, coaches: {} };
  if (!LOCOS[o.lead]) o.lead = s.lead; if (!BANKERS.includes(o.rearType)) o.rearType = 'wag9';
  o.front = Math.max(1, Math.min(MAX_FRONT, o.front | 0)); o.rear = Math.max(0, Math.min(MAX_REAR, o.rear | 0)); o.loaded = o.loaded !== false;
  if (fr) o.livery = 'freight'; else if (!LIVERIES[o.livery]) o.livery = s.livery;
  const ok = fr ? Object.keys(WAGONS) : FAMS[LIVERIES[o.livery].fam].types;
  let n = 0; for (const k of ok) { const v = Math.max(0, (c.coaches || {})[k] | 0); if (v) { o.coaches[k] = v; n += v; } }
  const max = fr ? MAX_WAGON : MAX_COACH; while (n > max) { const k = Object.keys(o.coaches).find(q => o.coaches[q] > 0); o.coaches[k]--; n--; }
  if (!n) o.coaches = { ...s.coaches };
  return o;
}
// change the paint: when the family changes, coaches it does not build swap for the nearest one it does
export function setLivery(c, liv) {
  const fam = FAMS[LIVERIES[liv].fam], out = {};
  for (const [k, n] of Object.entries(c.coaches)) { let t = k, g = 0; while (!fam.types.includes(t) && g++ < 6) t = SWAP[t] || fam.types[fam.types.length - 1]; if (!fam.types.includes(t)) t = fam.types[fam.types.length - 1]; out[t] = (out[t] || 0) + n; }
  return { ...c, livery: liv, coaches: out };
}

// standard marshalling: brake ends out, first and AC in the middle by the pantry, sleeper and general towards the ends
const ORDER = ['h', 'a', 'b', 'pc', 's', 'gs', 'old'];
function marshal(c) {
  const ends = (c.coaches.eog || 0) + (c.coaches.slr || 0) + (c.coaches.oldslr || 0), endT = c.coaches.eog ? 'eog' : c.coaches.slr ? 'slr' : 'oldslr';
  const mid = []; for (const t of ORDER) for (let i = 0; i < (c.coaches[t] || 0); i++) mid.push(t);
  const gs = mid.filter(t => t === 'gs'), rest = mid.filter(t => t !== 'gs'), half = Math.ceil(gs.length / 2);
  const body = [...gs.slice(0, half), ...rest, ...gs.slice(half)], front = Math.ceil(ends / 2), back = ends - front;
  const endsF = [], endsB = []; let left = { eog: c.coaches.eog || 0, slr: c.coaches.slr || 0, oldslr: c.coaches.oldslr || 0 };
  const take = () => { for (const k of ['eog', 'slr', 'oldslr']) if (left[k] > 0) { left[k]--; return k; } return endT; };
  for (let i = 0; i < front; i++) endsF.push(take()); for (let i = 0; i < back; i++) endsB.push(take());
  return [...endsF, ...body, ...endsB.reverse()];
}

// the train the sim and the renderer use; base = the stock spec, figures scaled from it
export function buildSpec(id, card) {
  const base = TRAINS[id] || TRAINS.rajdhani, c = cleanConsist(id, card), sp = { ...base, consist: c, trainId: id };
  if (trainset(id)) {
    const S = SET[id], mid = c.cars - 2; sp.rake = [...Array(mid).fill(S.mid), S.end];
    sp.pax = Math.round(base.pax * c.cars / (S.base + 2)); sp.custom = c.cars !== S.base + 2;
    sp.cars = c.cars; return withStats(sp, null);
  }
  const fr = id === 'freight', L = LOCOS[c.lead], rake = [];
  if (c.lead === 'wp') rake.push('tender');
  for (let i = 1; i < c.front; i++) { rake.push(c.lead); if (c.lead === 'wp') rake.push('tender'); }
  if (fr) { for (const k of Object.keys(WAGONS)) for (let i = 0; i < (c.coaches[k] || 0); i++) rake.push(k); rake.push('bvan'); }
  else rake.push(...marshal(c));
  for (let i = 0; i < c.rear; i++) rake.push(c.rearType + '@r');
  sp.loco = c.lead; sp.rake = rake; sp.rakeKind = fr ? 'freight' : c.livery; sp.sound = L.sound;
  sp.custom = !sameConsist(c, stockConsist(id));
  const ph = physics(id, c), p0 = physics(id, stockConsist(id));
  if (!sp.custom) { sp.rake = base.rake; sp.tonnes = sp.tonnes0 = ph.m; sp.net = ph.net; sp.vby = ph.vby; return withStats(sp, ph); }     // the stock rake drives exactly as it always has
  sp.tr = Math.min(1.25, base.tr * ph.te / ph.m / (p0.te / p0.m)); sp.pw = Math.min(60, base.pw * ph.kw / ph.m / (p0.kw / p0.m)); sp.br = Math.min(1.25, base.br * ph.bk / p0.bk);
  sp.tr0 = base.tr; sp.vmax = ph.v; sp.vby = ph.vby; sp.fast = base.fast && sp.vmax >= 120 ? 1 : 0;
  sp.pax = fr ? 0 : Math.round(base.pax * ph.seats / Math.max(1, p0.seats)); sp.tonnes = ph.m; sp.tonnes0 = p0.m; sp.net = ph.net;
  if (sp.custom) sp.sub = consistLine(sp);
  return withStats(sp, ph);
}
function physics(id, c) {
  const fr = id === 'freight', L = LOCOS[c.lead], B = LOCOS[c.rearType];
  let m = 0, te = 0, kw = 0, bk = 0, seats = 0, net = 0, v = L.v, vby = L.name;
  const add = (t, k) => { m += t; bk += t * k; };
  for (let i = 0; i < c.front; i++) { add(L.t + (c.lead === 'wp' ? TENDER_T : 0), .65); te += L.te; kw += L.kw; }
  for (let i = 0; i < c.rear; i++) { add(B.t, .65); te += B.te; kw += B.kw; if (B.v < v) { v = B.v; vby = B.name + ' banker'; } }
  if (fr) {
    for (const [k, n] of Object.entries(c.coaches)) { const w = WAGONS[k]; if (!w) continue; const t = c.loaded ? w.full : w.empty; add(t * n, c.loaded ? .55 : 1); net += c.loaded ? (w.full - w.empty) * n : 0; }
    add(16, .8); const wv = c.loaded ? 75 : 90; if (wv < v) { v = wv; vby = c.loaded ? 'loaded wagons' : 'empty wagons'; }
  } else {
    const fam = FAMS[LIVERIES[c.livery].fam];
    for (const [k, n] of Object.entries(c.coaches)) { const q = COACHES[k]; if (!q) continue; add((q.t + q.seats * PAXT) * n, fam.brk); seats += q.seats * n; }
    if (fam.v < v) { v = fam.v; vby = LIVERIES[c.livery].fam.toUpperCase() + ' coaches'; }
  }
  return { m: Math.round(m), te, kw, bk: bk / m, seats, net: Math.round(net), v, vby };
}
// what the driver sees in the yard: worked out with the sim's own force model
function withStats(sp, ph) {
  const vmax = sp.vmax / 3.6; let v = 0, t = 0, t100 = null; const v100 = Math.min(100, sp.vmax) / 3.6;
  while (t < 600 && v < v100) { const a = Math.min(sp.tr, sp.pw / Math.max(v, 1)) - (.011 + .000075 * v * v); if (a <= 0) break; v += a * .1; t += .1; } if (v >= v100) t100 = t;
  const vs = Math.min(100, sp.vmax) / 3.6, stop = vs * vs / (2 * sp.br) + vs * .8;
  const pull = Math.min(sp.tr, sp.pw / 8.3) - .011 - .000075 * 69, grade = pull > 0 ? pull / 9.81 : 0;
  sp.stats = { t: ph ? ph.m : null, len: 0, hp: null, t100, stopTo: Math.min(100, sp.vmax), stop: Math.round(stop), grade, vmax: sp.vmax, vby: sp.vby || '', pax: sp.pax, net: sp.net || 0 };
  if (ph && sp.consist) { const c = sp.consist; sp.stats.hp = LOCOS[c.lead].hp * c.front + (c.rear ? LOCOS[c.rearType].hp * c.rear : 0); sp.stats.locos = c.front + c.rear; }
  return sp;
}
export function consistLine(sp) {
  const c = sp.consist; if (!c) return sp.sub; if (sp.cars) return sp.cars + ' cars';
  const n = Object.values(c.coaches).reduce((a, b) => a + b, 0), L = LOCOS[c.lead];
  return (c.front > 1 ? c.front + ' x ' : '') + L.name + (c.rear ? ' + ' + (c.rear > 1 ? c.rear + ' x ' : '') + LOCOS[c.rearType].name + ' banker' : '') + ', ' + n + (sp.rakeKind === 'freight' ? (c.loaded ? ' loaded' : ' empty') + ' wagons' : ' coaches');
}
// a ghat a stock train climbs at 30 km/h, as "1 in N"
export const gradeText = (g) => g <= .001 ? 'stalls' : g >= .05 ? '1 in 20+' : '1 in ' + Math.round(1 / g);

// Cheat mode: no speed limits and no derailing. The caps come off (power, brakes, top speed) and air drag is
// lighter, so top speed is whatever your engines can push: stack WAP-5s and the dial keeps climbing.
export const CHEAT_DRAG = .000015;
export function cheatSpec(id, sp) {
  const out = { ...sp, cheat: true, fast: false, drag: CHEAT_DRAG };
  if (!trainset(id)) {
    const base = TRAINS[id] || TRAINS.rajdhani, ph = physics(id, sp.consist), p0 = physics(id, stockConsist(id));
    out.tr = Math.max(sp.tr, base.tr * ph.te / ph.m / (p0.te / p0.m)) * 1.4; out.pw = Math.max(sp.pw, base.pw * ph.kw / ph.m / (p0.kw / p0.m)) * 1.3;
  } else { out.tr = sp.tr * 1.4; out.pw = sp.pw * 1.3; }
  out.br = Math.max(sp.br, 1) * 2.4;                                                  // cheat brakes too, or nobody stops from 500
  let v = 1; for (let i = 0; i < 3000; i++) v = Math.max(1, v + (Math.min(out.tr, out.pw / v) - (.011 + CHEAT_DRAG * v * v)) * .5);
  out.vmax = Math.round(v * 3.6 / 5) * 5; out.vby = 'raw power'; return out;
}