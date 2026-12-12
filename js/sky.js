// Sky, sun, moon, stars, clouds, weather and the light they throw on the world.
// One Env per page. Call update() every frame with the hour of the day.
import * as THREE from 'three';
import { FX, glow, clamp, lerp, smooth } from './geo.js';

// time of day: [hour, sky top, horizon, sun colour, sun strength, ambient, night]
const TOD = [[0, 0x050916, 0x10182d, 0x8fa4d8, .22, .28, 1], [4.4, 0x091024, 0x1e253d, 0x8fa4d8, .22, .30, 1], [5.3, 0x2c3f6b, 0xc48464, 0xffa46b, .58, .48, .75], [5.9, 0x4574be, 0xf4b686, 0xffb278, 1.2, .68, .3], [6.8, 0x3a8be0, 0xe8eff9, 0xffe4bd, 2.05, .94, 0], [9, 0x1e6fd9, 0xc4e3fc, 0xfff5e2, 2.5, 1.1, 0],
  [12.5, 0x1967d2, 0xbfe0fc, 0xfffaf0, 2.75, 1.16, 0], [15.8, 0x2372da, 0xcce5fa, 0xfff1d6, 2.45, 1.1, 0], [17.3, 0x4b7fc6, 0xf2cfa0, 0xffca8a, 1.85, .88, 0], [18.2, 0x45548a, 0xf2965e, 0xff8a50, .95, .62, .35], [18.9, 0x202b52, 0x945252, 0xd67458, .38, .44, .8], [19.7, 0x0c132b, 0x26223e, 0x8fa4d8, .22, .32, 1], [24, 0x050916, 0x10182d, 0x8fa4d8, .22, .28, 1]];

// cover: cloud cover 0..1, dark: how heavy the clouds are, rain 0..1, vis: how far you can see (m), wind 0..1
export const WEATHER = {
  clear: { cover: .20, dark: 0, rain: 0, vis: 3200, wind: .2, label: 'Clear', icon: '☀️' },
  fair: { cover: .46, dark: .02, rain: 0, vis: 3000, wind: .28, label: 'Fair', icon: '🌤️' },
  haze: { cover: .30, dark: 0, rain: 0, vis: 1300, wind: .1, label: 'Haze', icon: '🌫️' },
  cloudy: { cover: .62, dark: .25, rain: 0, vis: 2400, wind: .45, label: 'Cloudy', icon: '⛅' },
  overcast: { cover: .96, dark: .5, rain: 0, vis: 1900, wind: .5, label: 'Overcast', icon: '☁️' },
  drizzle: { cover: .98, dark: .6, rain: .3, vis: 1200, wind: .5, label: 'Drizzle', icon: '🌦️' },
  rain: { cover: 1, dark: .78, rain: .75, vis: 700, wind: .7, label: 'Rain', icon: '🌧️' },
  storm: { cover: 1, dark: .95, rain: 1, vis: 480, wind: 1, bolt: 1, label: 'Thunderstorm', icon: '⛈️' },
  mist: { cover: .3, dark: .1, rain: 0, vis: 620, wind: .05, label: 'Mist', icon: '🌫️' },
  fog: { cover: .5, dark: .2, rain: 0, vis: 260, wind: 0, label: 'Fog', icon: '🌫️' },
};
// what the weather may turn into next: [name, weight]
const NEXT = {
  clear: [['fair', 5], ['haze', 1], ['clear', 1]], fair: [['clear', 2], ['cloudy', 4], ['fair', 1]], haze: [['clear', 2], ['fair', 3]],
  cloudy: [['fair', 3], ['overcast', 3], ['drizzle', 2]], overcast: [['cloudy', 3], ['drizzle', 3], ['rain', 2]], drizzle: [['overcast', 2], ['rain', 3], ['cloudy', 2]],
  rain: [['drizzle', 3], ['storm', 2], ['overcast', 2]], storm: [['rain', 4], ['drizzle', 1]], mist: [['fog', 2], ['fair', 3], ['clear', 2]], fog: [['mist', 4]],
};
const FOGGY = ['delhi', 'doab', 'awadh', 'purvanchal', 'bihar'], WET = ['kanya', 'konkan', 'andhra', 'tamil', 'satpura', 'vindhya'];

const _a = new THREE.Color(), _b = new THREE.Color(), _grey = new THREE.Color(), _bg = new THREE.Color(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _lx = new THREE.Vector3(), _ly = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export class Env {
  constructor(scene, camera, renderer) {
    this.scene = scene; this.camera = camera; this.renderer = renderer;
    this.hemi = new THREE.HemisphereLight(0xbfd8f2, 0x8a7a5a, 1);
    this.sun = new THREE.DirectionalLight(0xfff2dc, 2); this.sun.castShadow = true;
    // A visible 3D solar disc complements the sky shader and follows the same
    // ephemeris as the directional light, weather and day/night cycle.
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff0cf, toneMapped: false, fog: false })
    );
    this.sunDisc.name = 'LocoPilot-3D-Sun';
    this.sunDisc.frustumCulled = false;
    this.sunDisc.renderOrder = 2;
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const ctx = c.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 3, 64, 64, 64);
        grad.addColorStop(0, 'rgba(255,244,210,0.62)');
        grad.addColorStop(0.22, 'rgba(255,220,150,0.26)');
        grad.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
      })(),
      color: 0xffe2ad, transparent: true, depthWrite: false, toneMapped: false
    }));
    this.sunHalo.scale.set(76, 76, 1);
    this.sunHalo.renderOrder = 1;
    this.sunHalo.frustumCulled = false;
    scene.add(this.sunHalo, this.sunDisc);
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.bias = -.0005; sh.normalBias = .07; sh.camera.near = 10; sh.camera.far = 900;
    scene.add(this.hemi, this.sun, this.sun.target);
    scene.fog = new THREE.Fog(0xc4e3fc, 180, 2800);
    scene.background = new THREE.Color(0x8bc3f5);
    this.sunDir = new THREE.Vector3(.5, .8, .4); this.moonDir = new THREE.Vector3(-.5, .6, -.3); this.lightDir = new THREE.Vector3(.5, .8, .4);
    this.night = 0; this.hour = 12; this.t = 0; this.flash = 0; this.boltT = 8; this.wet = 0; this.onThunder = null; this.onChange = null;
    this.w = { ...WEATHER.fair }; this.name = 'fair'; this.target = WEATHER.fair; this.hold = 120; this.auto = false; this.rnd = Math.random; this.range = 110;
    const U = this.U = { top: { value: new THREE.Color(0x1e6fd9) }, mid: { value: new THREE.Color(0x63aef0) }, bot: { value: new THREE.Color(0xc4e3fc) }, sunCol: { value: new THREE.Color(0xfff5e2) }, sunDir: { value: this.sunDir }, moonDir: { value: this.moonDir },
      cloudLit: { value: new THREE.Color(0xffffff) }, cloudShade: { value: new THREE.Color(0xd2e1ef) }, cover: { value: .28 }, time: { value: 0 }, night: { value: 0 }, flash: { value: 0 }, sunVis: { value: 1 }, haze: { value: 0 }, drift: { value: new THREE.Vector2() } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(4800, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U,
      vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}`,
      fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 top, mid, bot, sunCol, sunDir, moonDir, cloudLit, cloudShade; uniform float cover, time, night, flash, sunVis, haze; uniform vec2 drift; varying vec3 vDir;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + vec2(17.0, 9.0); a *= .5; } return s; }
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  float lowBlend = smoothstep(0.0, 0.16, y);
  float highBlend = pow(smoothstep(0.08, 0.62, y), 0.78);
  vec3 col = mix(bot, mid, lowBlend);
  col = mix(col, top, highBlend);
  // Smooth continuous sub-horizon fade so no straight horizontal cutoff ever appears at d.y = 0
  float belowH = smoothstep(-0.24, 0.02, d.y);
  col = mix(bot * 0.92, col, belowH);

  float sd = max(dot(d, sunDir), 0.0), low = 1.0 - smoothstep(0.0, .5, sunDir.y);
  col += sunCol * sunVis * (pow(sd, 7.0) * .22 * (.35 + low) + pow(sd, 70.0) * .34 + pow(sd, 420.0) * .22);
  col = mix(col, sunCol, sunVis * low * .45 * pow(sd, 3.0) * (1.0 - smoothstep(0.0, .3, y)));
  vec3 sp = d * 170.0; float sr = h31(floor(sp));
  col += vec3(.9, .95, 1.0) * step(.991, sr) * smoothstep(.45, .1, length(fract(sp) - .5)) * (.55 + .45 * sin(time * 2.5 + sr * 90.0)) * night * (1.0 - cover) * smoothstep(.02, .3, d.y);
  float md = max(dot(d, moonDir), 0.0);
  col += vec3(.93, .96, 1.0) * (smoothstep(.99955, .9998, md) * 1.2 + pow(md, 400.0) * .3 + pow(md, 30.0) * .05) * night * (1.0 - cover * .85);
  // A soft luminous sun disc with a restrained warm corona; fade naturally at the horizon.
  float sunDisc = smoothstep(.99935, .99982, sd);
  col = mix(col, sunCol * 1.18, sunDisc * sunVis * smoothstep(-0.025, 0.045, d.y));
  col += sunCol * smoothstep(.9982, .99975, sd) * .42 * sunVis * smoothstep(-0.02, 0.04, d.y);

  float cloudVis = smoothstep(0.01, 0.20, d.y);
  if (cloudVis > 0.001) {
    vec2 uv = d.xz / (max(d.y, 0.0) + .14) * .82 + drift;
    // Multi-scale cloud field: broad cumulus masses, smaller billows, and soft edge breakup.
    float broad = fbm(uv * .78);
    float detail = fbm(uv * 2.65 + drift * 1.7);
    float fine = fbm(uv * 5.4 - drift * 2.1);
    float n = broad + (detail - .5) * .30 + (fine - .5) * .075;
    float thr = mix(.66, .34, cover);
    float c = smoothstep(thr, thr + .13, n);
    float thick = smoothstep(thr - .10, thr + .34, n);
    float lit = fbm(uv * 1.25 + sunDir.xz * .12);
    float silverLining = pow(max(dot(normalize(vec3(detail - .5, .35, fine - .5)), normalize(sunDir)), 0.0), 1.8);
    vec3 cl = mix(cloudLit, cloudShade, clamp(thick * .72 + (lit - broad) * 1.25 + .10, 0.0, 1.0));
    cl += sunCol * sunVis * (.12 + silverLining * .20) * (1.0 - thick);
    // Thin high cloud wisps are separate from the main cloud deck.
    float wisps = smoothstep(.58, .78, fbm(uv * 1.35 + drift * 2.8)) * (1.0 - smoothstep(.50, .82, broad));
    col = mix(col, cl, c * cloudVis * .98);
    col = mix(col, mix(cloudLit, top, .22), wisps * cloudVis * (1.0 - cover * .35) * .24);
  }
  col = mix(col, bot, clamp(haze * (1.25 - y * 1.15), 0.0, 1.0));
  col += vec3(.75, .8, 1.0) * flash * (.25 + .6 * cover);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
    this.sky.renderOrder = -100; this.sky.frustumCulled = false; scene.add(this.sky);
    this.buildRanges(); this.peaks = 0; this.peaksK = 0;
    // rain: streaks in a box that rides on the camera
    const n = this.rainN = 1800, pos = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * 46, y = Math.random() * 26 - 9, z = 3 - Math.random() * 46; pos.set([x, y, z, x, y - 1.2, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc4d2e0, transparent: true, opacity: .4, fog: false, depthWrite: false })); this.rain.visible = false; this.rain.frustumCulled = false; this.rain.renderOrder = 5; camera.add(this.rain);
    this.shadowsEnabled = true;
    this.shadowQuality = 'medium';
    this.sunlightEnabled = true;
    this.sunlightQuality = 'high';
    this.setQuality(0.8);
  }
  // q: 1 high, .8 medium, .5 low (preserves legacy signature while routing through shadow settings)
  setQuality(q) {
    this.shadowsEnabled = q > .6;
    this.shadowQuality = q > .9 ? 'high' : q > .6 ? 'medium' : 'low';
    this.applyShadowConfig();
  }
  setShadowConfig(enabled, quality = 'medium') {
    this.shadowsEnabled = Boolean(enabled);
    this.shadowQuality = quality;
    this.applyShadowConfig();
  }
  setSunlightConfig(enabled, quality = 'high') {
    this.sunlightEnabled = Boolean(enabled);
    this.sunlightQuality = quality === 'low' ? 'low' : 'high';
    this.applyShadowConfig();
  }
  setWaterConfig(waves, reflections) {
    FX.uWaterWaves.value = waves ? 1.0 : 0.0;
    FX.uWaterReflect.value = reflections ? 1.0 : 0.0;
  }
  applyShadowConfig() {
    const r = this.renderer;
    const active = this.shadowsEnabled && this.sunlightEnabled;
    r.shadowMap.enabled = active;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sun.castShadow = active;
    const size = this.shadowQuality === 'high' ? 2048 : this.shadowQuality === 'medium' ? 1024 : 512;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    this.range = this.shadowQuality === 'high' ? 115 : this.shadowQuality === 'medium' ? 88 : 64;
  }
  // set the weather. instant = no blend. hold = seconds before the automatic weather may change it.
  // over = fields to override, such as { vis: 95 } for a set-piece fog
  setWeather(name, instant = false, hold = 0, over = null) {
    if (!WEATHER[name]) name = 'fair'; const was = this.name; this.name = name; this.target = over ? { ...WEATHER[name], ...over } : WEATHER[name]; if (hold) this.hold = hold;
    if (instant) { Object.assign(this.w, this.target); this.wet = this.target.rain > .05 ? 1 : 0; }
    else if (was !== name && this.onChange) this.onChange(name, was);
  }
  // let the weather drift by itself. region = scenery region name, used to bias fog and rain.
  drift(dt, region) {
    this.hold -= dt; if (this.hold > 0) return;
    const h = this.hour; let opts = NEXT[this.name].slice();
    if (h > 3.5 && h < 7.6 && ['clear', 'fair', 'haze'].includes(this.name)) opts.push(['mist', FOGGY.includes(region) ? 9 : 2]);
    if ((this.name === 'fog' || this.name === 'mist') && h > 8.6) opts = [['fair', 3], ['haze', 2]];
    if (this.name === 'fog' && (h < 4 || h > 9)) opts = [['mist', 1]];
    if (WET.includes(region)) opts = opts.map(([k, w]) => [k, ['drizzle', 'rain', 'storm', 'overcast'].includes(k) ? w * 1.8 : w]);
    let tot = 0; for (const o of opts) tot += o[1]; let v = this.rnd() * tot, pick = opts[0][0]; for (const o of opts) { v -= o[1]; if (v <= 0) { pick = o[0]; break; } }
    this.setWeather(pick); this.hold = 75 + this.rnd() * 110;
  }
  buildRanges() {
    // two rings around the camera: a high snowy range at 3.7 km and a darker, lower ridge at 2.7 km in front of it
    const N = 900, pos = [], kk = [], nrm = [], idx = [], P = Math.PI * 2;
    const ring = (rad, base, amp, seed, snowAt, front) => {
      const h = (a) => {
        let v = 0; for (const [f, w, o] of [[2, .5, 1.3], [3, .35, 4.1], [7, .22, 2.2], [13, .13, 5.7], [29, .08, .9], [61, .05, 3.3], [97, .03, 2.6]]) v += Math.sin(a * f + o * seed) * w;
        const m = .65 + .35 * Math.sin(a * 1 + seed * 2.7);          // some arcs of the horizon carry the big massifs
        return base + amp * Math.pow(Math.max(0, v * .7 + .6), 1.4) * m + (1 - Math.abs(Math.sin(a * 53 + seed))) * amp * .09;
      };
      const o = pos.length / 3;
      for (let j = 0; j <= N; j++) {
        const a = j / N * P, y = h(a), dy = (h(a + .03) - h(a - .03)) / .06 / rad, x = Math.sin(a) * rad, z = Math.cos(a) * rad, tx = Math.cos(a), tz = -Math.sin(a);
        for (const yy of [-260, y]) { pos.push(x, yy, z); kk.push(front, snowAt, y); nrm.push(tx * dy, 0, tz * dy); }
      }
      for (let j = 0; j < N; j++) { const q = o + j * 2, r = q + 2; idx.push(q, r, q + 1, q + 1, r, r + 1); }
    };
    ring(3700, 140, 620, 1.7, 360, 0);
    ring(2700, 40, 260, 4.3, 9000, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(kk, 3)); g.setAttribute('tn', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      uniforms: { snow: { value: new THREE.Color() }, rock: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, hazeK: { value: .4 }, alpha: { value: 0 }, lightDir: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: 'attribute vec3 k; attribute vec3 tn; varying vec3 vK, vP; varying float vL; uniform vec3 lightDir; void main(){ vK = k; vP = position; vL = clamp(.82 + dot(tn, lightDir) * 1.2, .5, 1.15); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // ridges and gullies run down from the peaks: gullies hold the snow, ridges show dark rock, and one side of each ridge takes the light
      fragmentShader: `uniform vec3 snow, rock, haze; uniform float hazeK, alpha; varying vec3 vK, vP; varying float vL;
        void main(){ float a = atan(vP.x, vP.z), y = vP.y, f = vK.x > .5 ? .7 : 1.;
          float ph = a * 190. * f + sin(a * 31.) * 3. + y * .004, rib = sin(ph) * .65 + sin(a * 700. * f + 1.7 + y * .01) * .35;
          float sl = max(vK.y, vK.z - (vK.z - 120.) * .45) + sin(a * 23.) * 30. + sin(a * 71.) * 18. + rib * 85.;
          float sk = smoothstep(sl - 4., sl + 4., y), lit = vL * (.9 + .13 * cos(ph));
          vec3 rk = rock * (.75 + .45 * clamp(y / 600., 0., 1.)); if (vK.x > .5) rk = mix(rock, vec3(.13, .19, .14) * length(rock) * 2.2, .6) * .9;
          vec3 c = mix(rk, snow * (.92 + .08 * rib), sk) * lit;
          float hz = clamp(hazeK + vK.x * .1 + (1. - clamp(y / 700., 0., 1.)) * .45, 0., .94); c = mix(c, haze, hz);
          gl_FragColor = vec4(c, alpha); }` });
    this.ranges = new THREE.Mesh(g, m); this.ranges.frustumCulled = false; this.ranges.renderOrder = -5; this.ranges.visible = false; this.scene.add(this.ranges);
  }
  update(dt, hour, focus, speed = 0) {
    hour = ((hour % 24) + 24) % 24; this.hour = hour; this.t += dt; const W = this.w, T = this.target, U = this.U;
    const k = 1 - Math.exp(-dt / 14); for (const key of ['cover', 'dark', 'rain', 'wind']) W[key] += (T[key] - W[key]) * k; W.vis *= Math.pow(T.vis / W.vis, k);
    let i = 0; while (i < TOD.length - 2 && TOD[i + 1][0] <= hour) i++;
    const a = TOD[i], b = TOD[i + 1], t = (hour - a[0]) / (b[0] - a[0]), mix = (j, out) => out.setHex(a[j]).lerp(_b.setHex(b[j]), t), num = (j) => lerp(a[j], b[j], t);
    const night = num(6), amb = num(5), lum = clamp((amb - .2) / .85, .04, 1);
    // the sun crosses from east to west, the moon keeps the night
    const ang = (hour - 12.1) / 24 * Math.PI * 2; this.sunDir.set(-Math.sin(ang) * .9, Math.cos(ang) + .08, .36).normalize(); this.moonDir.set(Math.sin(ang) * .7, .3 - Math.cos(ang) * .75, -.42).normalize();
    const up = this.sunDir.y, sunK = smooth(-.02, .14, up), moonK = smooth(.02, -.12, up);
    this.lightDir.copy(sunK > 0 ? this.sunDir : this.moonDir); if (this.lightDir.y < .2) { this.lightDir.y = .2; this.lightDir.normalize(); }
    // sky colours — preserve crisp natural daytime blue sky in fair/clear weather, darkening only when overcast/stormy
    const fogK = 1 - smooth(280, 1500, W.vis), top = mix(1, U.top.value), bot = mix(2, U.bot.value), sunC = mix(3, U.sunCol.value);
    _grey.setRGB(.56, .6, .65).multiplyScalar(lum);
    const cloudGrey = W.cover * (0.14 + 0.72 * W.dark);
    top.lerp(_a.copy(_grey).multiplyScalar(.82 - W.dark * .42), cloudGrey);
    bot.lerp(_a.copy(_grey).multiplyScalar(1.08 - W.dark * .45), Math.max(W.cover * (0.12 + 0.65 * W.dark), fogK * .9));
    if (fogK > 0) top.lerp(bot, fogK * .85);
    U.mid.value.copy(bot).lerp(top, 0.56);
    U.cloudLit.value.setRGB(1, 1, 1).lerp(sunC, .25 + .35 * (1 - smooth(0, .5, up))).multiplyScalar(lum * (1.06 - W.dark * .48));
    U.cloudShade.value.copy(_grey).multiplyScalar(.84 - W.dark * .45).lerp(top, .28);
    if (this.scene.background) {
      this.scene.background.copy(_bg.copy(bot).lerp(U.mid.value, 0.45));
    }
    U.cover.value = W.cover; U.night.value = night; U.time.value = this.t; U.haze.value = fogK; U.sunVis.value = sunK * (1 - W.cover * .85) * (1 - fogK * .8);
    if (this.sunDisc && this.camera) {
      const sunVisible = this.sunlightEnabled !== false && U.sunVis.value > 0.035 && up > -0.035;
      this.sunDisc.visible = sunVisible;
      this.sunHalo.visible = sunVisible;
      this.sunDisc.position.copy(this.camera.position).addScaledVector(this.sunDir, 1420);
      this.sunHalo.position.copy(this.sunDisc.position);
      this.sunDisc.material.color.copy(sunC);
      this.sunHalo.material.color.copy(sunC);
    }
    U.drift.value.x += dt * (.004 + W.wind * .014); U.drift.value.y += dt * (.002 + W.wind * .006);
    // lightning
    this.flash = Math.max(0, this.flash - dt * 5);
    if (T.bolt && W.rain > .7) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 5 + this.rnd() * 14; this.flash = 1; this.flash2 = .12 + this.rnd() * .2; if (this.onThunder) this.onThunder(.6 + this.rnd() * 2.2); } }
    if (this.flash2 > 0) { this.flash2 -= dt; if (this.flash2 <= 0) this.flash = Math.max(this.flash, .8); }
    U.flash.value = this.flash;
    // light — crisp, naturally sunlit daytime illumination (preserves all existing material colors & textures!)
    const direct = (1 - W.cover * (.42 + .32 * W.dark)) * (1 - fogK * .52);
    const sunBoost = this.sunlightQuality === 'high' ? 1.28 : 1.10;
    const sunActive = this.sunlightEnabled ? 1.0 : 0.0;
    this.sun.color.copy(sunK > 0 ? sunC : _a.setHex(0x93a8dc));
    this.sun.intensity = sunActive * (sunK > 0 ? num(4) * sunK * sunBoost : .38 * moonK) * direct;
    this.sun.shadow.intensity = clamp(0.84 - W.cover * 0.52 - fogK * 0.40, 0.20, 0.74) * (sunK > 0 ? 1 : .65);
    const hemiBoost = this.sunlightEnabled ? (this.sunlightQuality === 'high' ? 1.16 : 1.08) : 1.08;
    this.hemi.intensity = Math.max(.48, amb * hemiBoost * (1 - W.dark * .30 * (1 - night * .7)) * (1 + W.cover * .12)) + this.flash * 2.5;
    this.hemi.color.copy(top).lerp(_a.setHex(0xffffff), .58);
    this.hemi.groundColor.setHex(0x968c6c).lerp(bot, .40);
    U.sunVis.value = sunActive * sunK * (1 - W.cover * .82) * (1 - fogK * .78);
    const fog = this.scene.fog; fog.color.copy(bot); fog.far = W.vis * (1 - night * .25); fog.near = W.vis < 500 ? 3 : W.vis < 1000 ? W.vis * .04 : W.vis * .09;
    this.night = night; glow.value = clamp(night + W.dark * .55 * (1 - night) + fogK * .4, 0, 1); this.vis = W.vis;
    // shared material uniforms (also feeds sun direction & radiance to realistic river water!)
    this.wet += ((W.rain > .05 ? Math.min(1, .4 + W.rain) : 0) - this.wet) * (1 - Math.exp(-dt / (W.rain > .05 ? 12 : 60)));
    const windAng = 0.52 + Math.sin(this.t * 0.075) * 0.42 + Math.cos(this.t * 0.029) * 0.24;
    FX.uTime.value = this.t; FX.uWind.value = W.wind; FX.uWindDir.value.set(Math.cos(windAng), Math.sin(windAng)); FX.uWet.value = this.wet; FX.uSkyC.value.copy(bot).multiplyScalar(.96);
    FX.uSunDir.value.copy(this.lightDir);
    FX.uSunCol.value.copy(this.sun.color).multiplyScalar(sunActive * (0.45 + 0.55 * sunK) * direct);
    const part = smooth(.12, .45, W.cover) * (1 - smooth(.72, .97, W.cover)); FX.uCloud.value.set(part * .62 * sunK, lerp(.74, .34, W.cover), FX.uCloud.value.z + dt * (.004 + W.wind * .016), FX.uCloud.value.w + dt * (.002 + W.wind * .007));
    // rain
    const R = this.rain; R.visible = W.rain > .03;
    if (R.visible) {
      R.material.opacity = (.22 + .36 * W.rain) * (1 - night * .45); R.geometry.setDrawRange(0, Math.floor(this.rainN * Math.min(1, W.rain * 1.15)) * 2);
      const p = R.geometry.attributes.position, A = p.array, fall = dt * (22 + 10 * W.rain), sx = .1 + W.wind * .4, sz = Math.min(1.4, speed * .035);
      for (let j = 0; j < A.length; j += 6) { let y = A[j + 1] - fall; if (y < -10) y += 26; A[j + 1] = y; A[j + 4] = y - 1.25; A[j + 3] = A[j] + sx; A[j + 5] = A[j + 2] + sz; }
      p.needsUpdate = true;
    }
    // follow the camera, and keep the shadow map centred on what is in view
    this.peaksK += (this.peaks - this.peaksK) * (1 - Math.exp(-dt / 6)); const RG = this.ranges, RU = RG.material.uniforms, show = this.peaksK * smooth(520, 1700, W.vis);
    RG.visible = show > .01;
    this.syncCamera();
    if (RG.visible) {
      RU.alpha.value = show;
      const lit = lum * (1 - W.cover * .35 * (1 + W.dark)) + this.flash * .5;
      RU.snow.value.setRGB(.95, .97, 1).lerp(sunC, .25 + .55 * (1 - smooth(.05, .45, up)) * sunK).multiplyScalar(lit * 1.05);
      RU.rock.value.setRGB(.2, .22, .27).multiplyScalar(lit); RU.haze.value.copy(bot); RU.hazeK.value = .18 + fogK * .5 + W.cover * .15;
      RU.lightDir.value.set(this.lightDir.x, 0, this.lightDir.z).normalize();
    }
    const cam = this.camera;
    if (focus) {
      // the shadow box grows in fixed 40 m steps (not every frame) so shadows do not swim as the camera rises and falls
      const r = this.range + Math.ceil(Math.min(160, Math.max(0, cam.position.y - 12) * 1.1) / 40) * 40, sc = this.sun.shadow.camera;
      if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix(); }
      cam.getWorldDirection(_f); _f.y = 0; if (_f.lengthSq() < .01) _f.set(0, 0, -1); _f.normalize();
      _v.copy(cam.position).addScaledVector(_f, r * .62); _v.y = 0; if (focus.distanceTo(_v) > r * 1.5) _v.lerp(focus, .5);
      // snap the shadow camera to whole texels in the light's own frame: no shimmer on platform roofs and columns as the train moves
      const tx = 2 * r / this.sun.shadow.mapSize.x; _lx.crossVectors(_up, this.lightDir).normalize(); _ly.crossVectors(this.lightDir, _lx).normalize();
      const px = _v.dot(_lx), py = _v.dot(_ly); _v.addScaledVector(_lx, Math.round(px / tx) * tx - px).addScaledVector(_ly, Math.round(py / tx) * tx - py);
      this.sun.target.position.copy(_v); this.sun.position.copy(_v).addScaledVector(this.lightDir, 420);
    }
  }
  syncCamera() {
    const cam = this.camera;
    if (!cam) return;
    this.sky.position.copy(cam.position);
    if (this.ranges && this.ranges.visible) {
      this.ranges.position.set(cam.position.x, cam.position.y - 40, cam.position.z);
    }
  }
}