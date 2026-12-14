import { clamp, lerp, q5, smooth } from './util.js';

// Original Bharat Express stock train definitions (consumed directly by consist.js & trains.js)
export const TRAINS = {
  rajdhani: {
    name: 'Rajdhani Express',
    no: '12301',
    sub: 'WAP-7 + 10 LHB Rajdhani coaches',
    loco: 'wap7',
    rakeKind: 'raj',
    rake: ['eog', 'h', 'a', 'a', 'pc', 'b', 'b', 'b', 'b', 'eog'],
    vmax: 130,
    tr: 0.72,
    pw: 22,
    br: 0.92,
    pax: 680,
    sound: 'electric',
    fast: 1
  },
  shatabdi: {
    name: 'Shatabdi Express',
    no: '12002',
    sub: 'WAP-5 + 10 LHB Shatabdi Chair Cars',
    loco: 'wap5',
    rakeKind: 'sh',
    rake: ['eog', 'h', 'a', 'a', 'pc', 'a', 'a', 'a', 'a', 'eog'],
    vmax: 150,
    tr: 0.84,
    pw: 28,
    br: 0.98,
    pax: 780,
    sound: 'electric',
    fast: 1
  },
  vande: {
    name: 'Vande Bharat',
    no: '22436',
    sub: '8-car semi-high-speed Train 18',
    loco: 'vbcab',
    rakeKind: 'vb',
    rake: ['vb', 'vb', 'vb', 'vb', 'vb', 'vb', 'vbend'],
    vmax: 160,
    tr: 0.95,
    pw: 34,
    br: 1.05,
    pax: 530,
    sound: 'emu',
    fast: 1
  },
  express: {
    name: 'Express',
    no: '12556',
    sub: 'WAP-7 + 10 ICF AC & Sleeper coaches',
    loco: 'wap7',
    rakeKind: 'icf',
    rake: ['slr', 'a', 'b', 'b', 'pc', 's', 's', 's', 'gs', 'slr'],
    vmax: 110,
    tr: 0.65,
    pw: 18,
    br: 0.84,
    pax: 860,
    sound: 'electric',
    fast: 0
  },
  diesel: {
    name: 'Diesel Express',
    no: '12226',
    sub: 'WDM-3A ALCO + ICF passenger coaches',
    loco: 'wdm3a',
    rakeKind: 'icf',
    rake: ['eog', 'a', 'b', 'b', 'pc', 's', 's', 's', 'eog'],
    vmax: 110,
    tr: 0.60,
    pw: 14,
    br: 0.85,
    pax: 740,
    sound: 'diesel',
    fast: 0
  },
  duronto: {
    name: 'Duronto Express',
    no: '12264',
    sub: 'WAP-7 + Duronto LHB coaches',
    loco: 'wap7',
    rakeKind: 'dur',
    rake: ['eog', 'a', 'b', 'b', 'pc', 'b', 'b', 'b', 's', 'eog'],
    vmax: 130, tr: 0.72, pw: 22, br: 0.92, pax: 760, sound: 'electric', fast: 1
  },
  garib: {
    name: 'Garib Rath',
    no: '12203',
    sub: 'WAP-7 + Garib Rath AC coaches',
    loco: 'wap7',
    rakeKind: 'garib',
    rake: ['slr', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'slr'],
    vmax: 110, tr: 0.66, pw: 19, br: 0.84, pax: 900, sound: 'electric', fast: 0
  },
  tejas: {
    name: 'Tejas Express',
    no: '22120',
    sub: 'WAP-5 + Tejas LHB coaches',
    loco: 'wap5',
    rakeKind: 'tejas',
    rake: ['eog', 'a', 'b', 'b', 'pc', 'b', 'b', 'b', 'eog'],
    vmax: 130, tr: 0.82, pw: 26, br: 0.96, pax: 720, sound: 'electric', fast: 1
  },
  humsafar: {
    name: 'Humsafar Express',
    no: '12595',
    sub: 'WAP-7 + Humsafar AC 3-tier coaches',
    loco: 'wap7',
    rakeKind: 'hum',
    rake: ['eog', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'eog'],
    vmax: 130, tr: 0.70, pw: 21, br: 0.90, pax: 820, sound: 'electric', fast: 1
  },
  local: {
    name: 'MEMU',
    no: '64102',
    sub: '6-car suburban MEMU/EMU rake',
    loco: 'emucab',
    rakeKind: 'emu',
    rake: ['emu', 'emu', 'emu', 'emu', 'emuend'],
    vmax: 100,
    tr: 0.90,
    pw: 24,
    br: 1.0,
    pax: 1600,
    sound: 'emu',
    fast: 0
  },
  freight: {
    name: 'Freight',
    no: 'BOXN',
    sub: 'WAG-9H + 14 loaded coal, tank & CONCOR wagons',
    loco: 'wag9',
    rakeKind: 'freight',
    rake: ['boxn', 'boxn', 'boxn', 'tank', 'tank', 'cont', 'cont', 'bcn', 'bcn', 'boxn', 'boxn', 'cont', 'bcn', 'bvan'],
    vmax: 85,
    tr: 0.50,
    pw: 12,
    br: 0.62,
    pax: 0,
    sound: 'electric',
    fast: 0
  },
  steam: {
    name: 'Heritage Special',
    no: '7200',
    sub: 'WP Bullet-Nose Pacific + 7 Heritage coaches',
    loco: 'wp',
    rakeKind: 'heritage',
    rake: ['tender', 'oldslr', 'old', 'old', 'old', 'old', 'old', 'oldslr'],
    vmax: 90,
    tr: 0.48,
    pw: 11,
    br: 0.72,
    pax: 420,
    sound: 'steam',
    fast: 0
  }
};

// VARIABLE INDIAN RAILWAY STATION LAYOUT GENERATOR
// STRICT RULE: Platform 1 is ALWAYS on the LEFT (-X) of Track 1 (x = 0.0) when facing forward (-Z).
// Supports 2-track (Small), 4-track (Medium), 6-track (Large), and 8-track (Major Junction) stations!
export function buildStationLayout(trackCount) {
  const n = [2, 4, 6, 8].includes(trackCount) ? trackCount : 4;
  const tracks = [];
  const platforms = [];

  // Paired tracks separated by 5.2m; island platforms between pairs are 8.56m wide (track centers 12.0m apart -> exact +/- 1.72m clearance!)
  const pairs = n / 2;
  for (let p = 0; p < pairs; p++) {
    const base = p * 17.2;
    tracks.push(Number(base.toFixed(2)), Number((base + 5.2).toFixed(2)));
  }

  // Platform 1: ALWAYS on the LEFT of Track 1 (edge at -1.72m)
  const pf1W = n >= 8 ? 10.2 : n >= 6 ? 9.6 : n >= 4 ? 9.0 : 8.4;
  platforms.push({
    nums: [1],
    label: '1',
    x: Number((-1.72 - pf1W * 0.5).toFixed(2)),
    width: pf1W,
    leftFace: false,
    rightFace: true,
    isIsland: false
  });

  // Interior Island Platforms (PF 2/3, PF 4/5, PF 6/7)
  for (let p = 0; p < pairs - 1; p++) {
    const leftTrk = tracks[p * 2 + 1];
    const rightTrk = tracks[p * 2 + 2];
    const edgeL = leftTrk + 1.72;
    const edgeR = rightTrk - 1.72;
    const w = Number((edgeR - edgeL).toFixed(2));
    const cx = Number(((edgeL + edgeR) * 0.5).toFixed(2));
    const pfL = p * 2 + 2;
    const pfR = p * 2 + 3;
    platforms.push({
      nums: [pfL, pfR],
      label: `${pfL}/${pfR}`,
      x: cx,
      width: w,
      leftFace: true,
      rightFace: true,
      isIsland: true
    });
  }

  // Final Right-Hand Outer Platform (PF 2 for 2-track, PF 4 for 4-track, PF 6 for 6-track, PF 8 for 8-track)
  const lastTrk = tracks[tracks.length - 1];
  const lastW = n >= 8 ? 9.0 : 8.4;
  platforms.push({
    nums: [n],
    label: String(n),
    x: Number((lastTrk + 1.72 + lastW * 0.5).toFixed(2)),
    width: lastW,
    leftFace: true,
    rightFace: false,
    isIsland: false
  });

  const leftEdge = platforms[0].x - platforms[0].width * 0.5;
  const rightEdge = platforms[platforms.length - 1].x + platforms[platforms.length - 1].width * 0.5;

  return { trackCount: n, tracks, platforms, leftEdge, rightEdge };
}

export const OHE_CONTACT_Y = 6.31;  // Exact 25kV contact wire height aligned flush with WAP-4/WAP-7/WAG-9/Vande Bharat pantographs!
export const OHE_CATENARY_Y = 7.45; // Upper messenger catenary wire height at mast supports

export const ROUTE_STATIONS = [
  { name: 'Delhi Junction',      code: 'DLI',  hi: 'दिल्ली जंक्शन',   ur: 'دہلی جنکشن',     msl: 216.0, distanceKm: 0.0,   tracks: 8, size: 'major',  zone: 'NR',  zoneName: 'NORTHERN RAILWAY',      urbanR: 1380, halfLen: 210 },
  { name: 'Ghaziabad',           code: 'GZB',  hi: 'गाज़ियाबाद',      ur: 'غازی آباد',      msl: 214.0, distanceKm: 20.4,  tracks: 6, size: 'large',  zone: 'NR',  zoneName: 'NORTHERN RAILWAY',      urbanR: 1180, halfLen: 195 },
  { name: 'Moradabad',           code: 'MB',   hi: 'मुरादाबाद',       ur: 'مراد آباد',      msl: 198.0, distanceKm: 161.2, tracks: 6, size: 'large',  zone: 'NR',  zoneName: 'NORTHERN RAILWAY',      urbanR: 1080, halfLen: 195 },
  { name: 'Bareilly',            code: 'BE',   hi: 'बरेली',           ur: 'بریلی',          msl: 173.0, distanceKm: 251.5, tracks: 6, size: 'large',  zone: 'NR',  zoneName: 'NORTHERN RAILWAY',      urbanR: 1050, halfLen: 195 },
  { name: 'Maingal Ganj',        code: 'MINJ', hi: 'मैंगल गंज',       ur: 'مینگل گنج',      msl: 145.0, distanceKm: 371.3, tracks: 2, size: 'small',  zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 560,  halfLen: 160 },
  { name: 'Sitapur',             code: 'STP',  hi: 'सीतापुर',         ur: 'سیتا پور',       msl: 138.0, distanceKm: 413.1, tracks: 4, size: 'medium', zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 780,  halfLen: 180 },
  { name: 'Burhwal',             code: 'BUW',  hi: 'बुढ़वल',          ur: 'بڑھول',          msl: 121.0, distanceKm: 510.1, tracks: 4, size: 'medium', zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 680,  halfLen: 180 },
  { name: 'Gonda',               code: 'GD',   hi: 'गोंडा',           ur: 'گونڈہ',          msl: 112.0, distanceKm: 572.2, tracks: 6, size: 'large',  zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 980,  halfLen: 195 },
  { name: 'Basti',               code: 'BST',  hi: 'बस्ती',           ur: 'بستی',           msl: 92.0,  distanceKm: 660.6, tracks: 4, size: 'medium', zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 780,  halfLen: 180 },
  { name: 'Khalilabad',          code: 'KLD',  hi: 'खलीलाबाद',        ur: 'خلیل آباد',      msl: 85.0,  distanceKm: 690.2, tracks: 2, size: 'small',  zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 600,  halfLen: 160 },
  { name: 'Gorakhpur Junction',  code: 'GKP',  hi: 'गोरखपुर जंक्शन',  ur: 'گورکھپور جنکشن', msl: 78.0,  distanceKm: 724.1, tracks: 8, size: 'major',  zone: 'NER', zoneName: 'NORTH EASTERN RAILWAY', urbanR: 1400, halfLen: 210 }
];

export const TOTAL_ROUTE_KM = 724.1;
export const MAX_SPEED_KMH = 110;
export const KM_TO_WORLD_UNITS = 180;
export const TOTAL_ROUTE_M = TOTAL_ROUTE_KM * KM_TO_WORLD_UNITS;

// Extended track continuity well beyond both termini so tracks NEVER cut off in view!
export const TRACK_START_S = -2200;
export const TRACK_END_S = TOTAL_ROUTE_M + 3800;

export const APPROACH_ZONE_M = 1000;    // 1 km station approach & layout transition zone
export const MERGE_START_M = 520;       // Track merging begins ~500 m before small/medium stations
export const STATION_STRAIGHT_PAD = 90; // Dead-straight platform throat alignment

// 6 MONUMENTAL INDIAN RAILWAY STEEL TRUSS RIVER BRIDGES (Preserved & aligned with 4-track mainline)
export const ROUTE_BRIDGES = [
  { id: 'yamuna',   name: 'Old & New Yamuna Rail Bridge',        hi: 'यमुना रेल पुल',   s0: 1320,   s1: 1800,   spanLen: 60, style: 'dual', waterCol: 0x3f7586, depth: -11.0, waterY: -6.2 },
  { id: 'ganga',    name: 'Ganga Rail Bridge (Garhmukteshwar)',  hi: 'गंगा रेल पुल',    s0: 14200,  s1: 14800,  spanLen: 60, style: 'dual', waterCol: 0x4b7b7a, depth: -11.5, waterY: -6.4 },
  { id: 'ramganga', name: 'Ramganga Red Steel Truss Bridge',     hi: 'रामगंगा रेल पुल', s0: 34800,  s1: 35280,  spanLen: 60, style: 'red',  waterCol: 0x487675, depth: -10.5, waterY: -6.0 },
  { id: 'gomti',    name: 'Gomti Metallic Truss Bridge',         hi: 'गोमती रेल पुल',   s0: 55000,  s1: 55420,  spanLen: 60, style: 'grey', waterCol: 0x43747e, depth: -10.5, waterY: -6.0 },
  { id: 'ghaghara', name: 'Ghaghara Elgin Rail Bridge',          hi: 'घाघरा रेल पुल',   s0: 83000,  s1: 83600,  spanLen: 60, style: 'dual', waterCol: 0x4f7872, depth: -11.5, waterY: -6.4 },
  { id: 'rapti',    name: 'Rapti Rail Truss Bridge',             hi: 'राप्ती रेल पुल',  s0: 110000, s1: 110480, spanLen: 60, style: 'dual', waterCol: 0x45737d, depth: -10.8, waterY: -6.1 }
];

// Geographical biomes along DLI -> GKP for realistic varied terrain (plains, rolling hills, rocky mountains, river valleys)
const BIOME_STOPS = [
  { km: 0,     hillH: 22,  nearHill: 7,  rocky: 0.12, peaks: 0.22, tint: [1.04, 1.00, 0.94], name: 'Delhi Urban Fringe' },
  { km: 28,    hillH: 30,  nearHill: 9,  rocky: 0.16, peaks: 0.28, tint: [1.05, 1.02, 0.90], name: 'Yamuna Floodplain & Riverside' },
  { km: 68,    hillH: 42,  nearHill: 12, rocky: 0.22, peaks: 0.35, tint: [1.08, 1.04, 0.82], name: 'Golden Wheat & Mustard Fields' },
  { km: 112,   hillH: 58,  nearHill: 17, rocky: 0.30, peaks: 0.45, tint: [0.96, 1.08, 0.82], name: 'Sugarcane Countryside' },
  { km: 158,   hillH: 72,  nearHill: 21, rocky: 0.42, peaks: 0.58, tint: [0.92, 1.08, 0.86], name: 'Western UP Green Farmland' },
  { km: 205,   hillH: 96,  nearHill: 28, rocky: 0.58, peaks: 0.76, tint: [0.94, 1.04, 0.92], name: 'Shivalik Foothills' },
  { km: 250,   hillH: 118, nearHill: 34, rocky: 0.72, peaks: 0.88, tint: [0.98, 1.00, 0.98], name: 'Rocky Ridge & Hill Pass' },
  { km: 302,   hillH: 132, nearHill: 38, rocky: 0.82, peaks: 0.94, tint: [1.02, 0.98, 0.96], name: 'Rocky Upland Valley' },
  { km: 354,   hillH: 135, nearHill: 38, rocky: 0.84, peaks: 0.96, tint: [1.00, 0.98, 0.94], name: 'High Rocky Hills & Passes' },
  { km: 408,   hillH: 112, nearHill: 30, rocky: 0.68, peaks: 0.84, tint: [0.92, 1.06, 0.88], name: 'Forest-Covered Hill Belt' },
  { km: 458,   hillH: 72,  nearHill: 19, rocky: 0.38, peaks: 0.56, tint: [0.88, 1.10, 0.82], name: 'Lush Terai Grasslands' },
  { km: 510,   hillH: 60,  nearHill: 16, rocky: 0.32, peaks: 0.48, tint: [0.90, 1.08, 0.84], name: 'Terai Sugarcane & Paddy Fields' },
  { km: 562,   hillH: 52,  nearHill: 14, rocky: 0.28, peaks: 0.42, tint: [0.88, 1.08, 0.90], name: 'Ghaghara River Plains' },
  { km: 614,   hillH: 48,  nearHill: 13, rocky: 0.24, peaks: 0.38, tint: [0.86, 1.10, 0.90], name: 'River Wetlands & Green Banks' },
  { km: 668,   hillH: 54,  nearHill: 15, rocky: 0.28, peaks: 0.44, tint: [0.90, 1.08, 0.86], name: 'Eastern Terai Farmland' },
  { km: 724.1, hillH: 60,  nearHill: 16, rocky: 0.32, peaks: 0.52, tint: [0.92, 1.06, 0.86], name: 'Gorakhpur Green Belt' }
];

export const ROUTES_CATALOG = [
  {
    id: 'dli-gkp',
    label: 'DELHI → GORAKHPUR',
    shortCode: 'DLI → GKP',
    trainAssignment: 'Express',
    recommendedTrain: 'express',
    totalDistanceKm: 724.1,
    maxRouteSpeed: 130,
    corridorMode: 'exact',
    corridorNote: 'Full modeled Delhi–Gorakhpur broad gauge corridor',
    stations: ROUTE_STATIONS
  },
  {
    id: 'dli-lko',
    label: 'DELHI → LUCKNOW',
    shortCode: 'DLI → LKO',
    trainAssignment: '12004 Shatabdi Express',
    recommendedTrain: 'shatabdi',
    totalDistanceKm: 511.2,
    maxRouteSpeed: 130,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Authentic Moradabad/Lucknow division stops',
    stations: [
      { name: 'Delhi Junction', code: 'DLI', hi: 'दिल्ली जंक्शन', ur: 'دہلی جنکشن', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Ghaziabad', code: 'GZB', hi: 'गाज़ियाबाद', ur: 'غازی آباد', msl: 214, distanceKm: 20.4, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1180, halfLen: 195 },
      { name: 'Moradabad', code: 'MB', hi: 'मुरादाबाद', ur: 'مراد آباد', msl: 198, distanceKm: 161.2, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1080, halfLen: 195 },
      { name: 'Bareilly', code: 'BE', hi: 'बरेली', ur: 'بریلی', msl: 173, distanceKm: 251.5, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1050, halfLen: 195 },
      { name: 'Shahjahanpur', code: 'SPN', hi: 'शाहजहांपुर', ur: 'شاہجہاں پور', msl: 154, distanceKm: 322.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 760, halfLen: 180 },
      { name: 'Hardoi', code: 'HRI', hi: 'हरदोई', ur: 'ہردوئی', msl: 138, distanceKm: 388.4, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 720, halfLen: 180 },
      { name: 'Lucknow Charbagh', code: 'LKO', hi: 'लखनऊ चारबाग़', ur: 'لکھنؤ چارباغ', msl: 123, distanceKm: 511.2, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-bsb',
    label: 'DELHI → VARANASI',
    shortCode: 'NDLS → BSB',
    trainAssignment: 'Vande Bharat',
    recommendedTrain: 'vande',
    totalDistanceKm: 724.1,
    maxRouteSpeed: 160,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Authentic Vande Bharat stops',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Ghaziabad', code: 'GZB', hi: 'गाज़ियाबाद', ur: 'غازی آباد', msl: 214, distanceKm: 20.4, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1180, halfLen: 195 },
      { name: 'Kanpur Central', code: 'CNB', hi: 'कानपुर सेंट्रल', ur: 'کانپور سینٹرل', msl: 126, distanceKm: 413.1, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1280, halfLen: 205 },
      { name: 'Prayagraj Jn', code: 'PRYJ', hi: 'प्रयागराज जं.', ur: 'پریاگ راج جنکشن', msl: 98, distanceKm: 572.2, tracks: 6, size: 'large', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1120, halfLen: 195 },
      { name: 'Varanasi Jn', code: 'BSB', hi: 'वाराणसी जं.', ur: 'وارانسی جنکشن', msl: 81, distanceKm: 724.1, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-cnb',
    label: 'DELHI → KANPUR',
    shortCode: 'NDLS → CNB',
    trainAssignment: '12034 Kanpur Shatabdi',
    recommendedTrain: 'shatabdi',
    totalDistanceKm: 440.0,
    maxRouteSpeed: 150,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Stops per NCR main trunk catalog',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Ghaziabad', code: 'GZB', hi: 'गाज़ियाबाद', ur: 'غازی آباد', msl: 214, distanceKm: 20.4, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1180, halfLen: 195 },
      { name: 'Aligarh Jn', code: 'ALJN', hi: 'अलीगढ़ जं.', ur: 'علی گڑھ جنکشن', msl: 178, distanceKm: 126.0, tracks: 6, size: 'large', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 980, halfLen: 190 },
      { name: 'Tundla Jn', code: 'TDL', hi: 'टूंडला जं.', ur: 'ٹنڈلا جنکشن', msl: 168, distanceKm: 212.5, tracks: 4, size: 'medium', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 840, halfLen: 185 },
      { name: 'Etawah', code: 'ETW', hi: 'इटावा', ur: 'اٹاوہ', msl: 148, distanceKm: 296.0, tracks: 4, size: 'medium', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 760, halfLen: 180 },
      { name: 'Kanpur Central', code: 'CNB', hi: 'कानपुर सेंट्रल', ur: 'کانپور سینٹرل', msl: 126, distanceKm: 440.0, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-pryj',
    label: 'DELHI → PRAYAGRAJ',
    shortCode: 'NDLS → PRYJ',
    trainAssignment: '12418 Prayagraj Express',
    recommendedTrain: 'rajdhani',
    totalDistanceKm: 635.0,
    maxRouteSpeed: 130,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Authentic NCR stops',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Ghaziabad', code: 'GZB', hi: 'गाज़ियाबाद', ur: 'غازی آباد', msl: 214, distanceKm: 20.4, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1180, halfLen: 195 },
      { name: 'Aligarh Jn', code: 'ALJN', hi: 'अलीगढ़ जं.', ur: 'علی گڑھ جنکشن', msl: 178, distanceKm: 126.0, tracks: 6, size: 'large', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 980, halfLen: 190 },
      { name: 'Kanpur Central', code: 'CNB', hi: 'कानपुर सेंट्रल', ur: 'کانپور سینٹرل', msl: 126, distanceKm: 413.1, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1280, halfLen: 205 },
      { name: 'Fatehpur', code: 'FTP', hi: 'फतेहपुर', ur: 'فتح پور', msl: 110, distanceKm: 510.1, tracks: 4, size: 'medium', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 740, halfLen: 180 },
      { name: 'Prayagraj Jn', code: 'PRYJ', hi: 'प्रयागराज जं.', ur: 'پریاگ راج جنکشن', msl: 98, distanceKm: 635.0, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-jp',
    label: 'DELHI → JAIPUR',
    shortCode: 'DLI → JP',
    trainAssignment: '12414 Pooja Express',
    recommendedTrain: 'express',
    totalDistanceKm: 308.0,
    maxRouteSpeed: 130,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Stops per NWR 12414 timetable',
    stations: [
      { name: 'Delhi Junction', code: 'DLI', hi: 'दिल्ली जंक्शन', ur: 'دہلی جنکشن', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Gurugram', code: 'GGN', hi: 'गुरुग्राम', ur: 'گروگرام', msl: 217, distanceKm: 31.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1050, halfLen: 185 },
      { name: 'Rewari Jn', code: 'RE', hi: 'रेवाड़ी जं.', ur: 'ریواڑی جنکشن', msl: 245, distanceKm: 92.0, tracks: 6, size: 'large', zone: 'NWR', zoneName: 'NORTH WESTERN RAILWAY', urbanR: 920, halfLen: 190 },
      { name: 'Alwar Jn', code: 'AWR', hi: 'अलवर जं.', ur: 'الور جنکشن', msl: 271, distanceKm: 158.0, tracks: 4, size: 'medium', zone: 'NWR', zoneName: 'NORTH WESTERN RAILWAY', urbanR: 840, halfLen: 180 },
      { name: 'Bandikui Jn', code: 'BKI', hi: 'बांदीकुई जं.', ur: 'باندیکوئی جنکشن', msl: 294, distanceKm: 224.0, tracks: 4, size: 'medium', zone: 'NWR', zoneName: 'NORTH WESTERN RAILWAY', urbanR: 720, halfLen: 180 },
      { name: 'Jaipur Jn', code: 'JP', hi: 'जयपुर जं.', ur: 'جے پور جنکشن', msl: 431, distanceKm: 308.0, tracks: 8, size: 'major', zone: 'NWR', zoneName: 'NORTH WESTERN RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-asr',
    label: 'DELHI → AMRITSAR',
    shortCode: 'NDLS → ASR',
    trainAssignment: '12013 Amritsar Shatabdi',
    recommendedTrain: 'shatabdi',
    totalDistanceKm: 448.0,
    maxRouteSpeed: 130,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Stops per NR Punjab trunk catalog',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Panipat Jn', code: 'PNP', hi: 'पानीपत जं.', ur: 'پانی پت جنکشن', msl: 219, distanceKm: 92.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 820, halfLen: 180 },
      { name: 'Ambala Cantt', code: 'UMB', hi: 'अंबाला छावनी', ur: 'امبالہ چھاؤنی', msl: 276, distanceKm: 198.0, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1080, halfLen: 195 },
      { name: 'Ludhiana Jn', code: 'LDH', hi: 'लुधियाना जं.', ur: 'لدھیانہ جنکشن', msl: 247, distanceKm: 312.0, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1020, halfLen: 195 },
      { name: 'Jalandhar City', code: 'JUC', hi: 'जालंधर सिटी', ur: 'جالندھر سٹی', msl: 228, distanceKm: 371.3, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 980, halfLen: 190 },
      { name: 'Amritsar Jn', code: 'ASR', hi: 'अमृतसर जं.', ur: 'امرتسر جنکشن', msl: 234, distanceKm: 448.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-agc',
    label: 'DELHI → AGRA',
    shortCode: 'NDLS → AGC',
    trainAssignment: '12050 Gatimaan Express',
    recommendedTrain: 'vande',
    totalDistanceKm: 195.0,
    maxRouteSpeed: 160,
    corridorMode: 'preview',
    corridorNote: 'Shared Northern Corridor Preview (dedicated Agra alignment not yet modeled)',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Faridabad', code: 'FDB', hi: 'फरीदाबाद', ur: 'فرید آباد', msl: 198, distanceKm: 28.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1040, halfLen: 185 },
      { name: 'Palwal', code: 'PWL', hi: 'पलवल', ur: 'پلول', msl: 195, distanceKm: 58.0, tracks: 4, size: 'small', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 720, halfLen: 170 },
      { name: 'Mathura Jn', code: 'MTJ', hi: 'मथुरा जं.', ur: 'متھرا جنکشن', msl: 174, distanceKm: 141.0, tracks: 6, size: 'large', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1020, halfLen: 195 },
      { name: 'Agra Cantt', code: 'AGC', hi: 'आगरा छावनी', ur: 'آگرہ چھاؤنی', msl: 169, distanceKm: 195.0, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-pnbe',
    label: 'DELHI → PATNA',
    shortCode: 'NDLS → PNBE',
    trainAssignment: '12310 Tejas Rajdhani',
    recommendedTrain: 'rajdhani',
    totalDistanceKm: 724.1,
    maxRouteSpeed: 130,
    corridorMode: 'manifest',
    corridorNote: 'Compatible northern corridor • Tejas Rajdhani 12310 stop sequence',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Kanpur Central', code: 'CNB', hi: 'कानपुर सेंट्रल', ur: 'کانپور سینٹرل', msl: 126, distanceKm: 325.0, tracks: 8, size: 'major', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1220, halfLen: 200 },
      { name: 'Prayagraj Jn', code: 'PRYJ', hi: 'प्रयागराज जं.', ur: 'پریاگ راج جنکشن', msl: 98, distanceKm: 472.0, tracks: 6, size: 'large', zone: 'NCR', zoneName: 'NORTH CENTRAL RAILWAY', urbanR: 1120, halfLen: 195 },
      { name: 'Pt. DDU Jn', code: 'DDU', hi: 'पं. दीनदयाल उपाध्याय', ur: 'پنڈت دین دیال اپادھیائے', msl: 79, distanceKm: 586.0, tracks: 6, size: 'large', zone: 'ECR', zoneName: 'EAST CENTRAL RAILWAY', urbanR: 1080, halfLen: 195 },
      { name: 'Danapur', code: 'DNR', hi: 'दानापुर', ur: 'دانا پور', msl: 58, distanceKm: 690.2, tracks: 4, size: 'medium', zone: 'ECR', zoneName: 'EAST CENTRAL RAILWAY', urbanR: 840, halfLen: 180 },
      { name: 'Patna Jn', code: 'PNBE', hi: 'पटना जं.', ur: 'پٹنہ جنکشن', msl: 53, distanceKm: 724.1, tracks: 8, size: 'major', zone: 'ECR', zoneName: 'EAST CENTRAL RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  },
  {
    id: 'dli-ddn',
    label: 'DELHI → DEHRADUN',
    shortCode: 'NDLS → DDN',
    trainAssignment: '12017 Dehradun Shatabdi',
    recommendedTrain: 'shatabdi',
    totalDistanceKm: 305.0,
    maxRouteSpeed: 110,
    corridorMode: 'preview',
    corridorNote: 'Shared Northern Corridor Preview (dedicated Dehradun alignment not yet modeled)',
    stations: [
      { name: 'New Delhi', code: 'NDLS', hi: 'नई दिल्ली', ur: 'نئی دہلی', msl: 216, distanceKm: 0.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1380, halfLen: 210 },
      { name: 'Ghaziabad', code: 'GZB', hi: 'गाज़ियाबाद', ur: 'غازی آباد', msl: 214, distanceKm: 20.4, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1180, halfLen: 195 },
      { name: 'Meerut City', code: 'MTC', hi: 'मेरठ सिटी', ur: 'میرٹھ سٹی', msl: 220, distanceKm: 67.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 920, halfLen: 185 },
      { name: 'Muzaffarnagar', code: 'MOZ', hi: 'मुज़फ्फ़रनगर', ur: 'مظفر نگر', msl: 245, distanceKm: 122.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 820, halfLen: 180 },
      { name: 'Roorkee', code: 'RK', hi: 'रुड़की', ur: 'روڑکی', msl: 268, distanceKm: 212.0, tracks: 4, size: 'medium', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 840, halfLen: 180 },
      { name: 'Haridwar', code: 'HW', hi: 'हरिद्वार', ur: 'ہریدوار', msl: 314, distanceKm: 254.0, tracks: 6, size: 'large', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 980, halfLen: 190 },
      { name: 'Dehradun', code: 'DDN', hi: 'देहरादून', ur: 'دہرادون', msl: 640, distanceKm: 305.0, tracks: 8, size: 'major', zone: 'NR', zoneName: 'NORTHERN RAILWAY', urbanR: 1400, halfLen: 210 }
    ]
  }
];

export class RouteManager {
  constructor(initialRouteId = 'dli-gkp') {
    this.bridges = ROUTE_BRIDGES;
    this.stations = [];
    this.curves = [];
    this.legs = [];
    this.tunnels = [];
    this.activeRoute = ROUTES_CATALOG[0];
    this.totalDistanceKm = TOTAL_ROUTE_KM;
    this.totalRouteM = TOTAL_ROUTE_M;
    this.traveledKm = 0;
    this.currentStationIndex = 0;
    this.nextStationIndex = 1;
    this.lastArrivedStationIndex = -1;
    this.onStationArrival = null;

    this.setRoute(initialRouteId);
  }

  getRoutesCatalog() {
    return ROUTES_CATALOG;
  }

  getActiveRoute() {
    return this.activeRoute;
  }

  setRoute(routeId = 'dli-gkp') {
    const found = ROUTES_CATALOG.find((r) => r.id === routeId) || ROUTES_CATALOG[0];
    this.activeRoute = found;
    this.totalDistanceKm = found.totalDistanceKm;
    this.totalRouteM = found.totalDistanceKm * KM_TO_WORLD_UNITS;
    this.traveledKm = 0;
    this.currentStationIndex = 0;
    this.nextStationIndex = 1;
    this.lastArrivedStationIndex = -1;

    this.stations = found.stations.map((st, idx) => {
      const s = st.distanceKm * KM_TO_WORLD_UNITS;
      const layout = buildStationLayout(st.tracks);
      const platStartS = s - st.halfLen;
      const platEndS = s + st.halfLen;
      const approachStartS = platStartS - APPROACH_ZONE_M; // 1 km transition zone before station
      const mergeStartS = platStartS - MERGE_START_M;      // ~500 m track merging start
      const throatInS = platStartS - STATION_STRAIGHT_PAD;
      const throatOutS = platEndS + STATION_STRAIGHT_PAD;
      const exitEndS = platEndS + 860;                     // Smooth departure convergence/divergence
      return {
        ...st,
        idx,
        s,
        layout,
        platforms: st.tracks,
        major: st.size === 'major' || st.size === 'large',
        platStartS,
        platEndS,
        approachStartS,
        mergeStartS,
        throatInS,
        throatOutS,
        exitEndS
      };
    });

    this.bridges = ROUTE_BRIDGES.filter((br) => (
      br.s0 < this.totalRouteM + 300 &&
      !this.stations.some((st) => !(br.s1 < st.platStartS - 420 || br.s0 > st.platEndS + 420))
    ));

    this.curves = [];
    this.legs = [];
    this.tunnels = [];
    this._buildRouteCurvesAndLegs();
    return this.activeRoute;
  }

  _buildRouteCurvesAndLegs() {
    // Tunnels situated in hilly/mountainous countryside sections away from stations & bridges
    const tunnelKms = [85.0, 205.0, 315.0, 460.0, 615.0].filter((km) => km < this.totalDistanceKm - 12);
    this.tunnels = tunnelKms.map((km) => {
      const centerS = km * KM_TO_WORLD_UNITS;
      return { s0: centerS - 85, s1: centerS + 85, centerS, halfLen: 85 };
    }).filter((tz) => !this.stations.some((st) => Math.abs(st.s - tz.centerS) < st.halfLen + 260));

    // Collect strictly straight protected zones: station platforms + bridges + tunnels
    const blocked = [];
    for (const st of this.stations) {
      blocked.push([st.platStartS - 110, st.platEndS + 110]);
    }
    for (const br of this.bridges) {
      blocked.push([br.s0 - 90, br.s1 + 90]);
    }
    for (const tz of this.tunnels) {
      blocked.push([tz.s0 - 70, tz.s1 + 70]);
    }
    blocked.sort((a, b) => a[0] - b[0]);

    // Merge overlapping blocked intervals
    const mergedBlocked = [];
    for (const iv of blocked) {
      if (!mergedBlocked.length || iv[0] > mergedBlocked[mergedBlocked.length - 1][1]) {
        mergedBlocked.push([iv[0], iv[1]]);
      } else {
        mergedBlocked[mergedBlocked.length - 1][1] = Math.max(mergedBlocked[mergedBlocked.length - 1][1], iv[1]);
      }
    }

    // Build smooth, visible, C2-continuous sweeping left & right curves inside EVERY open interval!
    let curveDir = -1;
    let curveIndex = 0;
    const minCurveSpan = 560;

    for (let i = 0; i < mergedBlocked.length - 1; i++) {
      const openA = mergedBlocked[i][1] + 20;
      const openB = mergedBlocked[i + 1][0] - 20;
      const avail = openB - openA;
      if (avail < minCurveSpan) continue;

      // Divide long open stretches into sweeping 900m–1400m railway curves (realistic radii ~1000m–2400m)
      const count = Math.max(1, Math.min(8, Math.floor(avail / 1050)));
      const segLen = avail / count;
      for (let k = 0; k < count; k++) {
        const s0 = openA + k * segLen + 35;
        const s1 = openA + (k + 1) * segLen - 35;
        const L = s1 - s0;
        if (L < 460) continue;

        // Visible, graceful turn amplitude proportional to curve length (gentle max slope ~0.12..0.18 => 7–10 deg turns!)
        const rawAmp = clamp(L * 0.088 + ((curveIndex * 23) % 24), 48, 128);
        this.curves.push({ s0, s1, amp: curveDir * rawAmp });
        curveDir *= -1;
        curveIndex++;
      }
    }

    // Record inter-station legs for open-corridor left loop & traffic
    for (let i = 0; i < this.stations.length - 1; i++) {
      const stA = this.stations[i];
      const stB = this.stations[i + 1];
      this.legs.push({
        idx: i,
        from: stA,
        to: stB,
        s0: stA.s,
        s1: stB.s,
        loopStartS: stA.exitEndS + 160,
        loopEndS: stB.mergeStartS + 380 // L1 starts merging ~500m before station, completes before throat!
      });
    }
  }

  reset() {
    this.traveledKm = 0;
    this.currentStationIndex = 0;
    this.nextStationIndex = 1;
    this.lastArrivedStationIndex = -1;
  }

  cx(s) {
    let x = 0;
    for (let i = 0; i < this.curves.length; i++) {
      const c = this.curves[i];
      if (s <= c.s0) break;
      if (s >= c.s1) {
        x += c.amp;
      } else {
        const u = (s - c.s0) / (c.s1 - c.s0);
        x += c.amp * q5(u);
      }
    }
    return x;
  }

  slope(s) {
    for (let i = 0; i < this.curves.length; i++) {
      const c = this.curves[i];
      if (s > c.s0 && s < c.s1) {
        const L = c.s1 - c.s0;
        const u = (s - c.s0) / L;
        const dq = 30 * u * u * (u - 1) * (u - 1);
        return (c.amp * dq) / L;
      }
    }
    return 0;
  }

  curv(s) {
    for (let i = 0; i < this.curves.length; i++) {
      const c = this.curves[i];
      if (s > c.s0 && s < c.s1) {
        const L = c.s1 - c.s0;
        const u = (s - c.s0) / L;
        const d2q = 60 * u * (u - 1) * (2 * u - 1);
        return (c.amp * d2q) / (L * L);
      }
    }
    return 0;
  }

  getBiomeAt(s) {
    const km = clamp(s / KM_TO_WORLD_UNITS, 0, TOTAL_ROUTE_KM);
    let i = 0;
    while (i < BIOME_STOPS.length - 2 && BIOME_STOPS[i + 1].km <= km) i++;
    const a = BIOME_STOPS[i];
    const b = BIOME_STOPS[i + 1];
    const t = smooth(a.km, b.km, km);
    return {
      hillH: lerp(a.hillH, b.hillH, t),
      nearHill: lerp(a.nearHill, b.nearHill, t),
      rocky: lerp(a.rocky, b.rocky, t),
      peaks: lerp(a.peaks, b.peaks, t),
      tint: [lerp(a.tint[0], b.tint[0], t), lerp(a.tint[1], b.tint[1], t), lerp(a.tint[2], b.tint[2], t)],
      name: t < 0.5 ? a.name : b.name
    };
  }

  getBridgeAt(s, margin = 0) {
    for (let i = 0; i < this.bridges.length; i++) {
      const br = this.bridges[i];
      if (s >= br.s0 - margin && s <= br.s1 + margin) return br;
    }
    return null;
  }

  getTunnelAt(s, margin = 0) {
    for (let i = 0; i < this.tunnels.length; i++) {
      const t = this.tunnels[i];
      if (s >= t.s0 - margin && s <= t.s1 + margin) return t;
    }
    return null;
  }

  getStationNear(s, pad = 220) {
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (s >= st.platStartS - pad && s <= st.platEndS + pad) return st;
    }
    return null;
  }

  getUrbanFactor(s) {
    let u = 0;
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      const d = Math.abs(s - st.s);
      if (d < st.urbanR) {
        const v = (1 - smooth(st.urbanR * 0.35, st.urbanR, d)) * (st.major ? 1.0 : 0.58);
        if (v > u) u = v;
      }
    }
    if (s >= -300 && s < 1300) u = Math.max(u, 0.85);
    return u;
  }

  /**
   * Smooth lateral offset for Core Track 3 (M3: open +10.4m):
   * - At 4/6/8-track stations: smoothly widens across 1 km approach to +17.2m (framing Island PF 2/3)
   * - At 2-track stations: begins merging smoothly ~500m before station (+10.4m -> +5.2m into M2!)
   */
  getM3Offset(s) {
    let off = 10.4;
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (st.tracks >= 4) {
        if (s >= st.approachStartS && s <= st.exitEndS) {
          let b = 1;
          if (s < st.throatInS) b = q5((s - st.approachStartS) / (st.throatInS - st.approachStartS));
          else if (s > st.throatOutS) b = 1 - q5((s - st.throatOutS) / (st.exitEndS - st.throatOutS));
          off = 10.4 + 6.8 * b; // 10.4 -> 17.2m
          break;
        }
      } else {
        // Small 2-track station: M3 merges smoothly into M2 (+5.2m) starting ~500m before station!
        const mStart = st.mergeStartS;
        const mDone = st.throatInS;
        const eStart = st.throatOutS;
        const eDone = st.throatOutS + 520;
        if (s >= mStart && s <= eDone) {
          let b = 1;
          if (s < mDone) b = q5((s - mStart) / (mDone - mStart));
          else if (s > eStart) b = 1 - q5((s - eStart) / (eDone - eStart));
          off = 10.4 - 5.2 * b; // 10.4 -> 5.2m (merges cleanly into M2!)
          break;
        }
      }
    }
    return off;
  }

  /**
   * Smooth lateral offset for Core Track 4 (M4: open +15.6m):
   * - At 4/6/8-track stations: smoothly widens across 1 km approach to +22.4m (serving T4)
   * - At 2-track stations: begins merging smoothly ~520m before station (+15.6m -> +5.2m into M2!)
   */
  getM4Offset(s) {
    let off = 15.6;
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (st.tracks >= 4) {
        if (s >= st.approachStartS && s <= st.exitEndS) {
          let b = 1;
          if (s < st.throatInS) b = q5((s - st.approachStartS) / (st.throatInS - st.approachStartS));
          else if (s > st.throatOutS) b = 1 - q5((s - st.throatOutS) / (st.exitEndS - st.throatOutS));
          off = 15.6 + 6.8 * b; // 15.6 -> 22.4m
          break;
        }
      } else {
        const mStart = st.mergeStartS - 80;
        const mDone = st.throatInS - 40;
        const eStart = st.throatOutS + 40;
        const eDone = st.throatOutS + 580;
        if (s >= mStart && s <= eDone) {
          let b = 1;
          if (s < mDone) b = q5((s - mStart) / (mDone - mStart));
          else if (s > eStart) b = 1 - q5((s - eStart) / (eDone - eStart));
          off = 15.6 - 10.4 * b; // 15.6 -> 5.2m (merges cleanly into M3 then M2!)
          break;
        }
      }
    }
    return off;
  }

  /**
   * Returns ALL physical railway tracks active in chunk [c0, c1]:
   * - M1 (0.0m) & M2 (+5.2m): Continuous mainline across entire route (-2200m to +134km).
   * - M3 & M4: Continuous open 4-track mainline that smoothly merges into M2 ~500m before 2-track stations,
   *            and smoothly flares into T3/T4 across the 1 km approach to 4/6/8-track stations!
   * - Station T5, T6 (for 6-track & 8-track stations) and T7, T8 (for 8-track Major Junctions):
   *   Gradually diverge inside the 1 km approach zone via C2 quintic turnouts and smoothly merge back after departure!
   * - Optional Left Loop L1 (-5.2m) on long open legs: smoothly merges into M1 ~500m before stations so PF 1 is ALWAYS on the left!
   */
  getTracksInRange(c0, c1) {
    const out = [];
    const routeTrackEndS = Math.min(TRACK_END_S, (this.totalRouteM || TOTAL_ROUTE_M) + 3800);

    // Core continuous Tracks 1 & 2 (NEVER cut off!)
    out.push({ id: 'M1', priority: 0, isMain: true, s0: TRACK_START_S, s1: routeTrackEndS, off: () => 0.0, targetOff: null });
    out.push({ id: 'M2', priority: 1, isMain: true, s0: TRACK_START_S, s1: routeTrackEndS, off: () => 5.2, targetOff: null });

    // Core Track 3 & Track 4: active everywhere EXCEPT strictly inside 2-track station platforms (where they merged into M2!)
    const pushSplitCore = (id, priority, offFn, mergePadIn, mergePadOut) => {
      const gaps = [];
      for (const st of this.stations) {
        if (st.tracks === 2) {
          gaps.push([st.throatInS - mergePadIn, st.throatOutS + mergePadOut]);
        }
      }
      let cur = TRACK_START_S;
      for (let gi = 0; gi < gaps.length; gi++) {
        const [g0, g1] = gaps[gi];
        if (g0 > cur && g0 >= c0 - 10 && cur <= c1 + 10) {
          out.push({ id: `${id}_${gi}`, priority, isMain: true, s0: cur, s1: g0, off: offFn, targetOff: () => 5.2 });
        }
        cur = g1;
      }
      if (routeTrackEndS > cur && routeTrackEndS >= c0 - 10 && cur <= c1 + 10) {
        out.push({ id: `${id}_end`, priority, isMain: true, s0: cur, s1: routeTrackEndS, off: offFn, targetOff: () => 5.2 });
      }
    };

    pushSplitCore('M3', 2, (s) => this.getM3Offset(s), 0, 0);
    pushSplitCore('M4', 3, (s) => this.getM4Offset(s), 40, 40);

    // Variable Station Branch Tracks T5, T6 (6 & 8-track stations) and T7, T8 (8-track Major Junctions)!
    // All diverge smoothly inside the 1 km Station Approach Zone and merge smoothly back on exit!
    for (let si = 0; si < this.stations.length; si++) {
      const st = this.stations[si];
      if (st.tracks < 6) continue;

      const fanInA = st.idx === 0 ? TRACK_START_S : st.approachStartS + 60;
      const fanInB = st.throatInS;
      const fanOutA = st.throatOutS;
      const fanOutB = st.idx === this.stations.length - 1 ? routeTrackEndS : st.exitEndS;

      if (fanOutB < c0 - 10 || fanInA > c1 + 10) continue;

      // Helper: smoothly branches from parentFn(s) out to targetX at station, then merges back into parentFn(s)
      const makeBranch = (id, priority, s0, s1, inEnd, outStart, targetX, parentFn) => {
        if (s1 < c0 - 10 || s0 > c1 + 10) return;
        out.push({
          id,
          priority,
          isMain: false,
          s0,
          s1,
          off: (s) => {
            if (st.idx > 0 && s < inEnd) {
              const p = parentFn(s);
              return lerp(p, targetX, q5((s - s0) / (inEnd - s0)));
            }
            if (st.idx < this.stations.length - 1 && s > outStart) {
              const p = parentFn(s);
              return lerp(targetX, p, q5((s - outStart) / (s1 - outStart)));
            }
            return targetX;
          },
          targetOff: parentFn
        });
      };

      const m4Fn = (s) => this.getM4Offset(s);
      // T5 (+34.4m) & T6 (+39.6m) for 6-track and 8-track stations
      makeBranch(`T5_${st.code}`, 4, fanInA, fanOutB, fanInB, fanOutA, 34.4, m4Fn);
      makeBranch(`T6_${st.code}`, 5, fanInA + (st.idx > 0 ? 110 : 0), fanOutB - (st.idx < this.stations.length - 1 ? 80 : 0), fanInB, fanOutA, 39.6, (s) => {
        if (st.idx > 0 && s < fanInB) return lerp(m4Fn(s), 34.4, q5((s - fanInA) / (fanInB - fanInA)));
        if (st.idx < this.stations.length - 1 && s > fanOutA) return lerp(34.4, m4Fn(s), q5((s - fanOutA) / (fanOutB - fanOutA)));
        return 34.4;
      });

      // T7 (+51.6m) & T8 (+56.8m) for 8-track Major Junctions (DLI & GKP)!
      if (st.tracks >= 8) {
        const s0_7 = fanInA + (st.idx > 0 ? 220 : 0);
        const s1_7 = fanOutB - (st.idx < this.stations.length - 1 ? 140 : 0);
        const t6Fn = (s) => {
          const base5 = (st.idx > 0 && s < fanInB) ? lerp(m4Fn(s), 34.4, q5((s - fanInA) / (fanInB - fanInA)))
            : (st.idx < this.stations.length - 1 && s > fanOutA) ? lerp(34.4, m4Fn(s), q5((s - fanOutA) / (fanOutB - fanOutA))) : 34.4;
          if (st.idx > 0 && s < fanInB) return lerp(base5, 39.6, q5((s - (fanInA + 110)) / (fanInB - (fanInA + 110))));
          if (st.idx < this.stations.length - 1 && s > fanOutA) return lerp(39.6, base5, q5((s - fanOutA) / ((fanOutB - 80) - fanOutA)));
          return 39.6;
        };
        makeBranch(`T7_${st.code}`, 6, s0_7, s1_7, fanInB, fanOutA, 51.6, t6Fn);
        makeBranch(`T8_${st.code}`, 7, s0_7 + (st.idx > 0 ? 90 : 0), s1_7 - (st.idx < this.stations.length - 1 ? 60 : 0), fanInB, fanOutA, 56.8, (s) => {
          if (st.idx > 0 && s < fanInB) return lerp(t6Fn(s), 51.6, q5((s - s0_7) / (fanInB - s0_7)));
          if (st.idx < this.stations.length - 1 && s > fanOutA) return lerp(51.6, t6Fn(s), q5((s - fanOutA) / (s1_7 - fanOutA)));
          return 51.6;
        });
      }
    }

    // Open-Corridor Left Freight Loop L1 (-5.2m): diverges after station exit, merges smoothly into M1 ~500m before next station!
    for (let i = 0; i < this.legs.length; i++) {
      const L = this.legs[i];
      if (L.loopEndS - L.loopStartS < 1800) continue; // Only on long open legs
      if (L.loopEndS < c0 - 10 || L.loopStartS > c1 + 10) continue;
      const divEnd = L.loopStartS + 520;
      const mergeBeg = L.loopEndS - 500;
      out.push({
        id: `L1_${i}`,
        priority: 8,
        isMain: false,
        s0: L.loopStartS,
        s1: L.loopEndS,
        off: (s) => {
          if (s < divEnd) return -5.2 * q5((s - L.loopStartS) / (divEnd - L.loopStartS));
          if (s > mergeBeg) return -5.2 * (1 - q5((s - mergeBeg) / (L.loopEndS - mergeBeg)));
          return -5.2;
        },
        targetOff: () => 0.0
      });
    }

    return out;
  }

  /**
   * Exact railway clearance bounds [minX, maxX] relative to cx(s).
   * Guarantees terrain slopes, hills, rocks, trees & buildings NEVER intrude on tracks or station platforms!
   */
  getCorridorBounds(s) {
    let minX = -4.6;
    let maxX = 19.6;

    const st = this.getStationNear(s, 170);
    if (st) {
      // Clear station platforms + main building on left (-X) and outer platform + entrance on right (+X)
      const leftPad = st.major ? 28.0 : 20.0;
      const rightPad = st.major ? 16.0 : 14.0;
      return [st.layout.leftEdge - leftPad, st.layout.rightEdge + rightPad];
    }

    const trks = this.getTracksInRange(s - 6, s + 6);
    for (let i = 0; i < trks.length; i++) {
      const t = trks[i];
      if (s >= t.s0 && s <= t.s1) {
        const o = t.off(s);
        if (o - 4.6 < minX) minX = o - 4.6;
        if (o + 4.6 > maxX) maxX = o + 4.6;
      }
    }
    return [minX, maxX];
  }

  getApproachStage(s) {
    const br = this.getBridgeAt(s, 220);
    if (br) {
      return { stage: 'BR', label: `CROSSING ${br.name.toUpperCase()} (${br.hi})` };
    }
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      if (s >= st.platStartS && s <= st.platEndS) {
        return { stage: 'D', label: `STATION ENTRY · ${st.name} (${st.tracks} TRACKS · PF 1 ON LEFT)`, station: st };
      }
      if (s >= st.mergeStartS && s < st.platStartS) {
        const action = st.tracks === 2 ? '500m TRACK MERGE → 2 TRACKS' : `APPROACH ALIGNMENT → ${st.tracks} TRACKS`;
        return { stage: 'C', label: `${action} · ${Math.round(st.platStartS - s)}m to ${st.code}`, station: st };
      }
      if (s >= st.approachStartS && s < st.mergeStartS) {
        return { stage: 'A', label: `1 KM STATION APPROACH · ${st.name} (${st.tracks} TRACKS)`, station: st };
      }
    }
    return null;
  }

  getWorldZFromKm(km) {
    return -km * KM_TO_WORLD_UNITS;
  }

  getKmFromWorldZ(worldZ) {
    return Math.max(0, Math.min(this.totalDistanceKm, -worldZ / KM_TO_WORLD_UNITS));
  }

  /**
   * Computes realistic active speed limit along the route + upcoming limit transition preview.
   * Enforces lower yard/turnout speeds around departure & station entry, bridge caution zones,
   * and smooth mainline acceleration up to route/locomotive cap.
   */
  getSpeedLimitProfile(s, trainMaxKmh = 110, nextStopStation = null) {
    const routeCap = Math.min(trainMaxKmh || 110, this.activeRoute?.maxRouteSpeed || 130);
    const cruiseLimit = Math.max(40, Math.round(routeCap));

    const evalAt = (posS) => {
      let lim = cruiseLimit;
      let reason = 'Mainline Section';

      // Departure & station throat yard limits (35 km/h over points/switches -> 65 km/h outer exit -> mainline)
      for (let i = 0; i < this.stations.length; i++) {
        const st = this.stations[i];
        if (posS >= st.platStartS - 180 && posS <= st.platEndS + 340) {
          lim = Math.min(lim, 35);
          reason = 'Station Yard Limit';
        } else if (posS > st.platEndS + 340 && posS <= st.platEndS + 1500) {
          lim = Math.min(lim, 65);
          reason = 'Departure Turnout Zone';
        } else if (posS >= st.platStartS - 1200 && posS < st.platStartS - 180) {
          const isTarget = nextStopStation && nextStopStation.code === st.code;
          const cap = posS >= st.platStartS - 460 ? 50 : 75;
          if (isTarget || cap < lim) {
            lim = Math.min(lim, cap);
            reason = isTarget ? 'Station Approach' : 'Station Passing Caution';
          }
        }
      }

      // Steel bridge caution zones (80 km/h)
      for (let i = 0; i < this.bridges.length; i++) {
        const br = this.bridges[i];
        if (posS >= br.s0 - 240 && posS <= br.s1 + 120) {
          if (80 < lim) {
            lim = 80;
            reason = 'River Bridge Caution';
          }
        }
      }

      // Sharp curve & tunnel caution (90 km/h)
      for (let i = 0; i < this.tunnels.length; i++) {
        const tz = this.tunnels[i];
        if (posS >= tz.s0 - 180 && posS <= tz.s1 + 120 && 90 < lim) {
          lim = 90;
          reason = 'Tunnel Caution';
        }
      }

      return { limit: lim, reason };
    };

    const cur = evalAt(s);

    // Look ahead up to 3600m to detect the next speed limit transition
    let nextLimitKmh = cur.limit;
    let nextLimitDistM = null;
    let nextReason = cur.reason;
    const scanStep = 40;
    for (let d = scanStep; d <= 3600; d += scanStep) {
      const ahead = evalAt(s + d);
      if (ahead.limit !== cur.limit) {
        nextLimitKmh = ahead.limit;
        nextLimitDistM = d;
        nextReason = ahead.reason;
        break;
      }
    }

    return {
      activeLimitKmh: cur.limit,
      activeReason: cur.reason,
      nextLimitKmh,
      nextLimitDistM,
      nextReason,
      cruiseLimit
    };
  }

  update(worldZ, speedKmh) {
    const s = Math.max(0, -worldZ);
    this.traveledKm = this.getKmFromWorldZ(worldZ);

    let currIdx = 0;
    for (let i = 0; i < this.stations.length; i++) {
      if (this.traveledKm >= this.stations[i].distanceKm - 0.05) currIdx = i;
      else break;
    }

    this.currentStationIndex = currIdx;
    this.nextStationIndex = Math.min(this.stations.length - 1, currIdx + 1);

    const currentStation = this.stations[this.currentStationIndex];
    const nextStation = this.stations[this.nextStationIndex];
    const distFromCurrentKm = Math.max(0, this.traveledKm - currentStation.distanceKm);
    const distToNextKm = Math.max(0, nextStation.distanceKm - this.traveledKm);
    const progressPercent = (this.traveledKm / Math.max(0.1, this.totalDistanceKm)) * 100;

    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      const deltaM = Math.abs(s - st.s);
      if (deltaM <= 45 && Math.abs(speedKmh) < 12 && this.lastArrivedStationIndex !== i) {
        this.lastArrivedStationIndex = i;
        if (typeof this.onStationArrival === 'function') this.onStationArrival(st, i);
      } else if (deltaM > 210 && this.lastArrivedStationIndex === i) {
        this.lastArrivedStationIndex = -1;
      }
    }

    return {
      s,
      traveledKm: this.traveledKm,
      totalDistanceKm: this.totalDistanceKm,
      currentStation,
      nextStation,
      currentStationIndex: this.currentStationIndex,
      nextStationIndex: this.nextStationIndex,
      distFromCurrentKm,
      distToNextKm,
      progressPercent,
      approachStage: this.getApproachStage(s),
      biome: this.getBiomeAt(s)
    };
  }
}
