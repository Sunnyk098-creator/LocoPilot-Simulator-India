// Persistent Graphics, Lighting, Water, Environment & Sound Settings for Bharat Express
const STORAGE_KEY = 'bharat_express_settings_v1';

export const DEFAULT_SETTINGS = Object.freeze({
  // Graphics
  graphicsQuality: 'medium',     // 'low' | 'medium' | 'high'
  realtimeShadows: true,         // boolean
  shadowQuality: 'medium',       // 'low' | 'medium' | 'high'
  sunlightEnabled: true,         // boolean
  sunlightQuality: 'high',       // 'low' | 'high'
  waterWaves: true,              // boolean
  waterReflections: true,        // boolean

  // Environment
  environmentDetail: 'medium',   // 'low' | 'medium' | 'high'
  vegetationDensity: 'medium',   // 'low' | 'medium' | 'high'
  dayNightCycle: true,           // boolean (smooth 24h cycle starting morning)
  dayNightSpeed: 'normal',       // 'slow' (30m) | 'normal' (15m) | 'fast' (6m)
  timeOfDayPreset: 'auto',       // 'auto' | 'morning' | 'noon' | 'evening' | 'night'

  // Sound (0..100 integers + master enable)
  audioEnabled: true,
  masterVolume: 85,
  trainVolume: 85,
  hornVolume: 90,
  ambientVolume: 75,
  announcementsVolume: 90,
  sfxVolume: 80,

  // HUD
  hudOpacity: 96,                // 0..100 integer
  showSignalBanner: true,        // boolean
  showSpeedAlerts: true,         // boolean

  // Camera
  cameraDynamicFov: true,        // boolean
  cameraShake: true,             // boolean
  cameraSensitivity: 100,        // 40..180 integer

  // Controls
  controlSounds: true,           // boolean
  gradualDepartureBleed: true    // boolean
});

const CYCLE_SPEEDS = new Set(['slow', 'normal', 'fast']);
const DAY_PRESETS = new Set(['auto', 'morning', 'noon', 'evening', 'night']);
const LEVELS_3 = new Set(['low', 'medium', 'high']);
const LEVELS_2 = new Set(['low', 'high']);
const clampInt = (v, fb, min = 0, max = 100) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fb;
};

export function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;

  if (LEVELS_3.has(raw.graphicsQuality)) s.graphicsQuality = raw.graphicsQuality;
  if (typeof raw.realtimeShadows === 'boolean') s.realtimeShadows = raw.realtimeShadows;
  if (LEVELS_3.has(raw.shadowQuality)) s.shadowQuality = raw.shadowQuality;
  if (typeof raw.sunlightEnabled === 'boolean') s.sunlightEnabled = raw.sunlightEnabled;
  if (LEVELS_2.has(raw.sunlightQuality)) s.sunlightQuality = raw.sunlightQuality;
  if (typeof raw.waterWaves === 'boolean') s.waterWaves = raw.waterWaves;
  if (typeof raw.waterReflections === 'boolean') s.waterReflections = raw.waterReflections;

  if (LEVELS_3.has(raw.environmentDetail)) s.environmentDetail = raw.environmentDetail;
  if (LEVELS_3.has(raw.vegetationDensity)) s.vegetationDensity = raw.vegetationDensity;
  if (typeof raw.dayNightCycle === 'boolean') s.dayNightCycle = raw.dayNightCycle;
  if (CYCLE_SPEEDS.has(raw.dayNightSpeed)) s.dayNightSpeed = raw.dayNightSpeed;
  if (DAY_PRESETS.has(raw.timeOfDayPreset)) s.timeOfDayPreset = raw.timeOfDayPreset;

  if (typeof raw.audioEnabled === 'boolean') s.audioEnabled = raw.audioEnabled;
  s.masterVolume = clampInt(raw.masterVolume, s.masterVolume);
  s.trainVolume = clampInt(raw.trainVolume, s.trainVolume);
  s.hornVolume = clampInt(raw.hornVolume, s.hornVolume);
  s.ambientVolume = clampInt(raw.ambientVolume, s.ambientVolume);
  s.announcementsVolume = clampInt(raw.announcementsVolume, s.announcementsVolume);
  s.sfxVolume = clampInt(raw.sfxVolume, s.sfxVolume);

  s.hudOpacity = clampInt(raw.hudOpacity, s.hudOpacity, 0, 100);
  if (typeof raw.showSignalBanner === 'boolean') s.showSignalBanner = raw.showSignalBanner;
  if (typeof raw.showSpeedAlerts === 'boolean') s.showSpeedAlerts = raw.showSpeedAlerts;

  if (typeof raw.cameraDynamicFov === 'boolean') s.cameraDynamicFov = raw.cameraDynamicFov;
  if (typeof raw.cameraShake === 'boolean') s.cameraShake = raw.cameraShake;
  s.cameraSensitivity = clampInt(raw.cameraSensitivity, s.cameraSensitivity, 40, 180);

  if (typeof raw.controlSounds === 'boolean') s.controlSounds = raw.controlSounds;
  if (typeof raw.gradualDepartureBleed === 'boolean') s.gradualDepartureBleed = raw.gradualDepartureBleed;

  return s;
}

export class SettingsManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return sanitizeSettings(JSON.parse(raw));
    } catch (_) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  getAll() {
    return { ...this.data };
  }

  set(key, value) {
    if (!(key in DEFAULT_SETTINGS)) return this.data;
    this.data = sanitizeSettings({ ...this.data, [key]: value });
    this.save();
    return this.data;
  }

  update(patch) {
    this.data = sanitizeSettings({ ...this.data, ...patch });
    this.save();
    return this.data;
  }

  restoreDefaults() {
    this.data = { ...DEFAULT_SETTINGS };
    this.save();
    return this.data;
  }
}
