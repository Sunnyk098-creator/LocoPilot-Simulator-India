// Painted text: one atlas for every sign, board and train marking, plus the yellow station name boards.
import * as THREE from 'three';

const FONT = '"Noto Sans", "Kohinoor Devanagari", "Noto Sans Devanagari", "Nirmala UI", "Mangal", "Tamil Sangam MN", "Kohinoor Telugu", "Geeza Pro", system-ui, sans-serif';
const Y = '#f5c518', K = '#141414', W = '#f4f1e6', RED = '#b3261e', BLUE = '#1f4e9c', GRN = '#1c6b3a';

// id, w, h (px), bg, fg, lines, opts
const ENTRIES = [
  ['wheeler', 512, 96, '#efe6cf', RED, ['A. H. WHEELER & CO.', 'पुस्तक भंडार · BOOK STALL']],
  ['higgin', 512, 96, BLUE, W, ['HIGGINBOTHAMS', 'BOOKS · புத்தகங்கள்']],
  ['tea', 384, 96, RED, '#ffe9a6', ['चाय · कॉफ़ी', 'TEA · COFFEE · SNACKS']],
  ['water', 384, 96, BLUE, W, ['पीने का पानी', 'DRINKING WATER']],
  ['janaahar', 512, 96, GRN, W, ['जन आहार', 'JAN AAHAR · पूरी सब्ज़ी ₹20']],
  ['fruit', 384, 96, '#e07b16', W, ['फल एवं जूस', 'FRUIT & JUICE']],
  ['enquiry', 384, 96, Y, K, ['पूछताछ', 'ENQUIRY']],
  ['waiting', 512, 96, Y, K, ['प्रतीक्षालय', 'WAITING HALL']],
  ['ticket', 512, 96, Y, K, ['टिकट घर', 'BOOKING OFFICE']],
  ['parcel', 512, 96, Y, K, ['पार्सल कार्यालय', 'PARCEL OFFICE']],
  ['sm', 512, 96, Y, K, ['स्टेशन प्रबंधक', 'STATION MANAGER']],
  ['rpf', 512, 96, '#22335c', W, ['रेलवे सुरक्षा बल', 'RAILWAY PROTECTION FORCE']],
  ['exit', 384, 96, Y, K, ['निकास', 'WAY OUT']],
  ['milk', 384, 96, W, BLUE, ['दूध · लस्सी · छाछ', 'MILK PARLOUR']],
  ['cabinA', 256, 96, W, K, ['A', 'केबिन · CABIN']],
  ['cabinB', 256, 96, W, K, ['B', 'केबिन · CABIN']],
  ['trespass', 512, 128, W, RED, ['रेल लाइन पार करना', 'दण्डनीय अपराध है']],
  ['clean', 512, 96, GRN, W, ['स्वच्छ भारत · स्वच्छ रेल', 'KEEP YOUR STATION CLEAN']],
  ['ad1', 512, 160, '#17408b', '#ffd21f', ['शक्ति सीमेंट', 'मज़बूती का वादा']],
  ['ad2', 512, 160, '#f2efe4', '#c11d1d', ['गुप्ता कोचिंग क्लासेस', 'SSC · RAILWAY · BANK']],
  ['ad3', 512, 160, '#d81f26', '#fff', ['नीलकंठ सरिया', 'TMT 550 · घर की जान']],
  ['ad4', 512, 160, '#f7d117', '#7a1020', ['अंबे साड़ी सेंटर', 'शादी का सारा सामान']],
  ['ad5', 512, 160, '#0f6b3c', '#fff', ['CHETAK PUMP SETS', 'किसान का साथी']],
  ['ad6', 512, 160, '#7a0f2a', '#ffd76a', ['ஸ்ரீ முருகன் ஜுவல்லர்ஸ்', 'GOLD · SILVER']],
  ['ad7', 512, 160, '#104f8f', '#fff', ['శ్రీ లక్ష్మీ సిల్క్స్', 'PATTU SAREES']],
  ['ad8', 512, 160, '#fff', '#0b5aa8', ['बिजली बचाओ', 'देश बनाओ']],
  // old painted wall ads, the kind you saw from every train window (made-up names, the real genre)
  ['n1', 512, 160, '#f4efe0', '#0d5a2a', ['शाही हकीम दवाखाना', 'गुप्त रोगी निराश न हों · मिलें शाम 4 से 8']],
  ['n2', 512, 160, '#fff36a', '#c0141c', ['बवासीर · भगंदर', 'बिना ऑपरेशन शर्तिया इलाज']],
  ['n3', 512, 160, '#1a1a1a', '#ffffff', ['काला नाग दंत मंजन', 'दांत मज़बूत, मसूड़े चुस्त']],
  ['n4', 512, 160, '#ffffff', '#8b1a1a', ['बाबा जंगाली', 'प्रेम विवाह · सौतन · कारोबार · 101% गारंटी']],
  ['n5', 512, 160, '#c62828', '#fff2a8', ['पहलवान छाप सरिया', 'बाप का भरोसा, बेटे का घर']],
  ['n6', 512, 160, '#ffd21f', '#1b3a8a', ['30 दिन में इंग्लिश बोलें', 'राजधानी स्पोकन इंग्लिश · हाथरस']],
  ['n7', 512, 160, '#2a6b2f', '#ffffff', ['दाद खाज खुजली ?', 'लगाओ हरा मलहम · 5 रुपये']],
  ['n8', 512, 160, '#f7e7c4', '#6b2a12', ['सोना चांदी च्यवनप्राश', 'बूढ़े भी कहें: दिल मांगे और']],
  ['n9', 512, 160, '#0f3d7a', '#ffde59', ['चमन बहार हाजमा चूरन', 'खाओ जितना, पचाओ उतना']],
  ['n10', 512, 160, '#ffffff', '#0b5aa8', ['हम दो हमारे दो', 'छोटा परिवार सुखी परिवार']],
  ['n11', 512, 160, '#e8501a', '#ffffff', ['गोल्डन बनियान', 'पहनो और भूल जाओ']],
  ['n12', 512, 160, '#fef3d0', '#b3261e', ['मर्दाना ताकत ? हकीम लुक़मान', 'हर बुधवार स्टेशन रोड, कमरा नं. 3']],
  ['t1', 512, 160, '#c62828', '#ffffff', ['சிங்கம் மார்க் பனியன்', 'வெயிலுக்கு ஏற்றது']],
  ['t2', 512, 160, '#fff36a', '#0d5a2a', ['பாட்டி மூலிகை பல்பொடி', 'பல் உறுதி · ஈறு பலம்']],
  ['t3', 512, 160, '#0f3d7a', '#ffffff', ['முருகன் டுடோரியல்ஸ்', 'TNPSC · RAILWAY · BANK']],
  ['te1', 512, 160, '#2a6b2f', '#ffffff', ['శ్రీ వెంకటేశ్వర నాటు వైద్యశాల', 'అన్ని రోగాలకు చికిత్స']],
  ['te2', 512, 160, '#ffd21f', '#8b1a1a', ['గోల్డ్ స్టార్ బనియన్లు', 'ఎండకి చల్లగా']],
  ['te3', 512, 160, '#ffffff', '#c62828', ['లక్ష్మీ గణపతి సిమెంట్', 'బలమైన ఇల్లు']],
  ['horn', 384, 96, '#e8c21a', '#b01515', ['HORN OK PLEASE', 'बुरी नज़र वाले तेरा मुँह काला']],
  ['ns500', 128, 128, Y, K, ['500', 'm']], ['ns250', 128, 128, Y, K, ['250', 'm']], ['djo', 128, 128, Y, K, ['DJ', 'OPEN']], ['djc', 128, 128, Y, K, ['DJ', 'CLOSE']],
  ['wl', 128, 128, Y, K, ['W/L']], ['whi', 128, 128, Y, K, ['सी/फा']],
  ['sp15', 128, 128, Y, K, ['15']], ['sp30', 128, 128, Y, K, ['30']], ['sp50', 128, 128, Y, K, ['50']], ['sp75', 128, 128, Y, K, ['75']],
  ['term', 128, 128, Y, K, ['T/P']], ['caution', 256, 96, Y, K, ['सावधान →', 'CAUTION']], ['crv', 256, 96, Y, K, ['आगे मोड़', 'SHARP CURVE']],
  ['lc', 384, 128, W, RED, ['रुकिए · STOP', 'रेलवे फाटक']],
  ['ind1', 192, 64, '#0a0a0a', '#ff3b1f', ['A1'], { led: 1 }], ['ind2', 192, 64, '#0a0a0a', '#ff3b1f', ['B3'], { led: 1 }],
  ['ind3', 192, 64, '#0a0a0a', '#ff3b1f', ['S5'], { led: 1 }], ['ind4', 192, 64, '#0a0a0a', '#ff3b1f', ['GEN'], { led: 1 }],
  ['ind5', 192, 64, '#0a0a0a', '#ff3b1f', ['ENG'], { led: 1 }], ['clock', 192, 64, '#0a0a0a', '#ff3b1f', ['10:45'], { led: 1 }],
  ['board', 512, 96, '#0a0a0a', '#ffb000', ['12301 राजधानी एक्स. PF 1', '22436 वंदे भारत  PF 3  समय से'], { led: 1 }],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ['pf' + n, 128, 128, Y, K, [String(n)]]),
  // train markings
  ['wap7', 512, 64, '#f2f2ee', K, ['WAP-7  30281   गाज़ियाबाद GZB']],
  ['wap4', 512, 64, '#f0e2b0', K, ['WAP-4  22550   कानपुर CNB']],
  ['wag9', 512, 64, '#e8d21a', K, ['WAG-9H  31248   तुगलकाबाद TKD']],
  ['wdm', 512, 64, '#f0e2b0', K, ['WDM-3A  16581   लखनऊ LKO']],
  ['wp', 256, 64, '#8a1414', '#f2d27a', ['WP 7200']],
  ['ir', 256, 64, null, '#f2f2ee', ['भारतीय रेल']],
  ['dest', 512, 96, '#f4f4f0', K, ['नई दिल्ली - कन्याकुमारी', 'NEW DELHI - KANNIYAKUMARI']],
  ['c_a', 256, 64, '#f4f4f0', K, ['A1 · AC 2 TIER']], ['c_b', 256, 64, '#f4f4f0', K, ['B2 · AC 3 TIER']],
  ['c_h', 256, 64, '#f4f4f0', K, ['H1 · FIRST AC']], ['c_s', 256, 64, '#f4f4f0', K, ['S5 · शयनयान']],
  ['c_gs', 256, 64, '#f4f4f0', K, ['सामान्य · GENERAL']], ['c_pc', 256, 64, '#f4f4f0', K, ['रसोई यान · PANTRY']],
  ['vbname', 512, 64, null, '#17408b', ['वंदे भारत · VANDE BHARAT']],
  ['ladies', 256, 64, '#1c6b3a', '#fff', ['महिला · LADIES']],
  ['concor', 384, 96, '#1b4f9e', '#fff', ['CONCOR', 'भारतीय कंटेनर निगम']],
  // loco and coach decals from the reference sheets
  ['irbig', 512, 96, null, K, ['भारतीय रेल']],
  ['n37132', 192, 64, '#f6f6f2', K, ['37132']], ['n31248', 192, 64, '#f6f6f2', K, ['31248']], ['n30281', 192, 64, '#f6f6f2', K, ['30281']],
  ['irwap4', 512, 64, null, '#f2c21e', ['INDIAN RAILWAYS']],
  ['n22528', 192, 64, null, '#f2c21e', ['22528']],
  ['fwap7', 256, 64, null, K, ['WAP-7 37132']], ['fwag9', 256, 64, null, K, ['WAG-9 31248']], ['fwap5', 256, 64, null, K, ['WAP-5 30281']],
  ['fwap4', 256, 64, null, '#f2c21e', ['WAP-4 22528']],
  ['vbled', 384, 64, '#050505', '#ff8a1a', ['22436 NDLS-BSB'], { led: 1 }],
  ['coachno', 192, 64, null, K, ['LWACCN 18204']],
  ['c2a', 384, 96, null, '#f2c21e', ['वातानुकूलित 2 टियर', 'A.C. 2 TIER']], ['c3a', 384, 96, null, '#f2c21e', ['वातानुकूलित 3 टियर', 'A.C. 3 TIER']],
  ['m2a', 96, 64, null, '#f2c21e', ['2A']], ['m3a', 96, 64, null, '#f2c21e', ['3A']],
  ['iryel', 256, 64, null, '#f2c21e', ['भारतीय रेल']],
  ['flag', 96, 64, null, null, [], { draw: flag }],
  ['roundel', 128, 128, null, null, [], { draw: roundel }],
  ['grille', 128, 128, null, null, [], { draw: grille }],
  ['louvre', 128, 128, null, null, [], { draw: louvre }],
  ['curtain', 64, 128, null, null, [], { draw: curtain }],
  ['vent', 128, 64, null, null, [], { draw: vent }],
];

// picture decals, drawn straight into the atlas
function flag(g, x, y, w, h) {
  const t = h / 3; g.fillStyle = '#ff9933'; g.fillRect(x, y, w, t); g.fillStyle = '#ffffff'; g.fillRect(x, y + t, w, t); g.fillStyle = '#138808'; g.fillRect(x, y + 2 * t, w, h - 2 * t);
  const cx = x + w / 2, cy = y + h / 2, r = t * .42; g.strokeStyle = '#0a2c8c'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineWidth = 1; g.stroke(); }
}
function roundel(g, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2, R = w / 2 - 3;
  g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.fillStyle = '#1d3c8f'; g.beginPath(); g.arc(cx, cy, R - 5, 0, 7); g.fill();
  g.fillStyle = '#f4f2ea'; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.arc(cx + Math.cos(a) * (R - 13), cy + Math.sin(a) * (R - 13), 3, 0, 7); g.fill(); }
  g.beginPath(); g.arc(cx, cy, R - 21, 0, 7); g.fill();
  g.fillStyle = '#1d3c8f'; g.fillRect(cx - 22, cy - 6, 44, 18); g.fillRect(cx - 14, cy - 16, 22, 10); g.fillRect(cx + 10, cy - 20, 6, 14);
  g.beginPath(); g.moveTo(cx - 22, cy + 12); g.lineTo(cx - 30, cy + 12); g.lineTo(cx - 22, cy - 6); g.fill();
  for (const dx of [-14, 0, 14]) { g.beginPath(); g.arc(cx + dx, cy + 16, 5, 0, 7); g.fill(); }
  g.fillRect(cx - 34, cy + 22, 68, 3);
}
function grille(g, x, y, w, h) {
  g.fillStyle = '#b9bbb7'; g.fillRect(x, y, w, h); g.fillStyle = '#2a2c2f'; g.fillRect(x + 4, y + 4, w - 8, h - 8);
  g.strokeStyle = '#4a4d51'; g.lineWidth = 1.2;
  for (let i = 8; i < w - 4; i += 5) { g.beginPath(); g.moveTo(x + i, y + 4); g.lineTo(x + i, y + h - 4); g.stroke(); }
  for (let j = 8; j < h - 4; j += 5) { g.beginPath(); g.moveTo(x + 4, y + j); g.lineTo(x + w - 4, y + j); g.stroke(); }
  g.fillStyle = '#9a9c98'; g.fillRect(x + w / 2 - 1, y + 4, 2, h - 8); g.fillRect(x + 4, y + h / 2 - 1, w - 8, 2);
}
function louvre(g, x, y, w, h) {
  g.fillStyle = '#7d1c15'; g.fillRect(x, y, w, h);
  for (let j = 6; j < h - 6; j += 9) { g.fillStyle = '#2a0c09'; g.fillRect(x + 6, y + j, w - 12, 5); g.fillStyle = '#a3372c'; g.fillRect(x + 6, y + j + 5, w - 12, 2); }
}
function curtain(g, x, y, w, h) {
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, i % 2 ? '#24407a' : '#3a5fa4');
  g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = '#c9c3b2'; g.fillRect(x, y, w, 8);
}
function vent(g, x, y, w, h) {
  g.fillStyle = '#d9d6cc'; g.fillRect(x, y, w, h); g.fillStyle = '#5c5a55';
  for (let i = 10; i < w - 8; i += 8) g.fillRect(x + i, y + 10, 4, h - 20);
}
function drawEntry(g, x, y, w, h, bg, fg, lines, o = {}) {
  if (o.draw) { o.draw(g, x, y, w, h); if (!lines.length) return; }
  if (bg) { g.fillStyle = bg; g.fillRect(x, y, w, h); g.strokeStyle = fg; g.lineWidth = o.led ? 0 : 4; if (!o.led) g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => {
    let size = (h - 16) / n * (n === 1 ? .7 : (i === 0 ? .82 : .62));
    g.font = `${o.led ? 700 : 800} ${size}px ${o.led ? '"Courier New", monospace' : FONT}`;
    const mw = g.measureText(t).width; if (mw > w - 24) { size *= (w - 24) / mw; g.font = `800 ${size}px ${o.led ? '"Courier New", monospace' : FONT}`; }
    g.fillText(t, x + w / 2, y + h * (i + .5) / n + (n > 1 ? (i === 0 ? 4 : -3) : 0));
  });
}

export function makeAtlas() {
  const S = 2048, SH = 4096, c = document.createElement('canvas'); c.width = S; c.height = SH;   // tall enough for every board
  const g = c.getContext('2d'); g.clearRect(0, 0, S, SH);
  const r = {}; let x = 0, y = 0, rowH = 0;
  for (const [id, w, h, bg, fg, lines, o] of ENTRIES) {
    if (x + w > S) { x = 0; y += rowH + 4; rowH = 0; }
    drawEntry(g, x, y, w, h, bg, fg, lines, o);
    r[id] = [(x + 1) / S, 1 - (y + h - 1) / SH, (x + w - 1) / S, 1 - (y + 1) / SH]; r[id].asp = w / h;
    x += w + 4; rowH = Math.max(rowH, h);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, side: THREE.FrontSide });
  return { tex, mat, r };
}

// The big yellow board at the platform ends. Regional script on top outside the Hindi belt.
export function nameBoardMat(st) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const south = ['SR', 'SCR'].includes(st.zone) && st.alt;
  const lines = south ? [st.alt, st.hi, st.name.toUpperCase()] : st.alt ? [st.hi, st.name.toUpperCase(), st.alt] : [st.hi, st.name.toUpperCase()];
  const drawText = () => {
    g.fillStyle = K; g.textAlign = 'center'; g.textBaseline = 'middle';
    const top = 78, bot = 408, each = (bot - top) / lines.length;
    lines.forEach((t, i) => {
      let size = Math.min(each * .76, 138); g.font = `800 ${size}px ${FONT}`;
      const mw = g.measureText(t).width; if (mw > 900) { size *= 900 / mw; g.font = `800 ${size}px ${FONT}`; }
      g.fillText(t, 512, top + each * (i + .5));
    });
    g.font = `700 30px ${FONT}`; g.fillText(`समुद्र तल से ऊँचाई ${st.msl.toFixed(1)} मी.  ·  M.S.L. ${st.msl.toFixed(1)} m`, 512, 458);
  };
  // Lable.png supplies the reusable stylish board artwork; station name text stays dynamic.
  g.fillStyle = Y; g.fillRect(0, 0, 1024, 512);
  drawText();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const material = new THREE.MeshLambertMaterial({ map: tex });
  const artwork = new Image();
  artwork.onload = () => { g.clearRect(0, 0, 1024, 512); g.drawImage(artwork, 0, 0, 1024, 512); drawText(); tex.needsUpdate = true; };
  artwork.onerror = () => {};
  artwork.src = new URL('../Lable.png', import.meta.url).href;
  return material;
}

// wall ads by language: no Telugu boards in Agra. ADS.region is set by the world before each chunk is built.
const POOLS = {
  hi: ['ad1', 'ad2', 'ad3', 'ad4', 'ad5', 'ad8', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10', 'n11', 'n12'],
  ta: ['ad6', 't1', 't2', 't3', 'ad5', 'n10'],
  te: ['ad7', 'te1', 'te2', 'te3', 'ad5', 'n10'],
};
export const ADS = { region: 'delhi' };
export function adKey(f) {
  const reg = ADS.region || '', P = POOLS[/tamil|kanya/.test(reg) ? 'ta' : /telangana|andhra/.test(reg) ? 'te' : 'hi'];
  return P[Math.min(P.length - 1, Math.max(0, (f * P.length) | 0))];
}