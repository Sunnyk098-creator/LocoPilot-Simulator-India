// Station announcements in the Indian Railways style: the chime, then the station's languages in its real order
// (south: regional, English, Hindi; Maharashtra and Bengal: regional, Hindi, English; elsewhere Hindi, English).
// Each language is one recording of short pieces (audio/voice/<lang>.mp3, offsets in index.json): attention line,
// "train number", digits, train name, route ends, the from and to words, and a full platform sentence per number.
// The pieces are joined here, the way real station systems join their recorded clips.
const ORDER = { ta: ['ta', 'en', 'hi'], te: ['te', 'en', 'hi'], kn: ['kn', 'en', 'hi'], ml: ['ml', 'en', 'hi'], mr: ['mr', 'hi', 'en'], bn: ['bn', 'hi', 'en'] };
const BETWEEN = 1.2;   // seconds of quiet between one language and the next

export class Announcer {
  constructor(snd) { this.snd = snd; this.base = new URL('../audio/voice/', import.meta.url); this.idx = null; this.buf = {}; this.live = []; this.gen = 0; }
  index() { return this.idx || (this.idx = fetch(new URL('index.json', this.base)).then(r => r.json())); }
  lang(l) {
    const c = this.snd.ctx; if (!c) return Promise.reject(new Error('no audio'));
    return this.buf[l] || (this.buf[l] = fetch(new URL(l + '.mp3', this.base)).then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => c.decodeAudioData(a, ok, no))));
  }
  // start fetching what a route will need, so the first announcement is not late
  prepare(codes) { this.index().then(ix => { const ls = new Set(['chime', 'hi', 'en']); for (const c of codes) if (ix.station[c]) ls.add(ix.station[c]); for (const l of ls) this.lang(l).catch(() => {}); }).catch(() => {}); }
  // the pieces of one language, each with the pause after it; null if a piece is missing
  pieces(l, I, ix) {
    const has = ix.langs[l], d = [...I.no].map(n => 'd' + n), nP = 'p' + I.platform, end = I.terminus ? 'arr' : 'go';
    const digits = d.map((k, i) => [k, i < d.length - 1 ? .28 : .32]);
    const seq = l === 'en'
      ? [['attn', .5], ['label', .3], ...digits, ['t:' + I.train, .3], ['from', .12], ['s:' + I.from, .12], ['go', .12], ['s:' + I.to, .3], [nP, 0]]
      : [['attn', .55], ['label', .35], ...digits, ['s:' + I.from, .12], ['from', .3], ['s:' + I.to, .12], [end, .3], ['t:' + I.train, .3], [nP, 0]];
    return seq.every(([k]) => has[k]) ? seq : null;
  }
  halt() { for (const s of this.live) try { s.stop(); } catch (e) {} this.live = []; }
  stop() { this.gen++; this.halt(); }
  // I = { no: '12301', train: 'rajdhani', from: 'NDLS', to: 'CAPE', at: 'MAS', platform: 5, terminus: false }
  // resolves true if it spoke, false if it could not (the caller then plays the old recording)
  async play(I, gain = .75) {
    const c = this.snd.ctx, g = ++this.gen; if (!c) return false;
    const ix = await this.index(), reg = ix.station[I.at], order = ORDER[reg] || ['hi', 'en'];
    const plan = []; for (const l of order) { const p = this.pieces(l, I, ix); if (p) plan.push([l, p]); }
    if (!plan.length) return false;
    const [chime, ...bufs] = await Promise.all([this.lang('chime'), ...plan.map(([l]) => this.lang(l))]);
    if (g !== this.gen) return true;   // stopped, or a newer announcement started, while the clips loaded
    this.halt(); const out = c.createGain(); out.gain.value = gain; out.connect((this.snd.bus && this.snd.bus.announce) || this.snd.out);
    let t = c.currentTime + .05;
    const put = (bf, at, off = 0, dur) => { const s = c.createBufferSource(); s.buffer = bf; s.connect(out); s.start(at, off, dur); this.live.push(s); };
    put(chime, t); t += chime.duration + .1;
    plan.forEach(([l, seq], li) => {
      for (const [k, gap] of seq) { const [o, d] = ix.langs[l][k]; put(bufs[li], t, o, d); t += d - .1 + gap; }
      t += BETWEEN;
    });
    return true;
  }
}