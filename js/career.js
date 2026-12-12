// Persistent career progression integrated with the existing Bharat Express route and stock.
const STORAGE_KEY = 'bharatExpressCareer_v1';
export const CAREER_TRAIN_UNLOCKS = {
  express: 0, diesel: 250, rajdhani: 600, shatabdi: 800, freight: 1000, vande: 1600, steam: 2200, local: 2800,
  duronto: 3200, garib: 3600, tejas: 4000, humsafar: 4400
};
const DEFAULT_PROFILE = {
  xp: 0, money: 0, completedRides: 0, safeRides: 0, failedRides: 0,
  stationsStopped: 0, distanceKm: 0, collectedRewards: 0, rewardLedger: [], lastOriginIndex: -1, unlockedTrains: ['express']
};
export class CareerManager {
  constructor() {
    this.profile = this.load();
    this.activeRide = null;
    // Migrate older local career records and persist the unlock list on this device.
    this.save();
  }
  load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROFILE };
      const safe = { ...DEFAULT_PROFILE, ...parsed };
      for (const k of Object.keys(DEFAULT_PROFILE)) {
        if (k !== 'rewardLedger' && k !== 'lastOriginIndex' && (!Number.isFinite(safe[k]) || safe[k] < 0)) safe[k] = DEFAULT_PROFILE[k];
      }
      if (!Array.isArray(safe.rewardLedger)) safe.rewardLedger = [];
      if (!Array.isArray(safe.unlockedTrains)) safe.unlockedTrains = Object.keys(CAREER_TRAIN_UNLOCKS).filter(k => safe.xp >= CAREER_TRAIN_UNLOCKS[k]);
      safe.unlockedTrains = [...new Set([...safe.unlockedTrains, ...Object.keys(CAREER_TRAIN_UNLOCKS).filter(k => safe.xp >= CAREER_TRAIN_UNLOCKS[k])])];
      return safe;
    } catch (_) { return { ...DEFAULT_PROFILE }; }
  }
  save() { try { this.profile.unlockedTrains = [...new Set([...(this.profile.unlockedTrains || ['express']), ...Object.keys(CAREER_TRAIN_UNLOCKS).filter(k => this.profile.xp >= CAREER_TRAIN_UNLOCKS[k])])]; localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile)); } catch (_) {} }
  level() { return 1 + Math.floor(this.profile.xp / 500); }
  xpToNext() { return 500 - (this.profile.xp % 500); }
  isUnlocked(trainKey) { return this.profile.xp >= (CAREER_TRAIN_UNLOCKS[trainKey] ?? 999999); }
  unlockedKeys() { return (this.profile.unlockedTrains || Object.keys(CAREER_TRAIN_UNLOCKS).filter(k => this.isUnlocked(k))).filter(k => this.isUnlocked(k)); }
  chooseOrigin() {
    this.profile.lastOriginIndex = 0;
    this.save();
    return 0;
  }
  beginRide(origin, destination, finalDestination, trainKey) {
    const fin = finalDestination || destination;
    this.activeRide = {
      id: `ride-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      originCode: origin.code,
      destinationCode: destination.code,
      finalDestinationCode: fin.code,
      finalEndS: fin.s,
      trainKey,
      startS: origin.s,
      endS: destination.s,
      completed: false,
      collected: false,
      safe: true,
      skippedCount: 0,
      spadCount: 0,
      stopsCompleted: 0,
      distanceKm: Math.max(0, fin.distanceKm - origin.distanceKm)
    };
  }
  advanceLeg(nextStation, legXp = 0) {
    const r = this.activeRide;
    if (!r || !nextStation) return;
    r.destinationCode = nextStation.code;
    r.endS = nextStation.s;
    r.stopsCompleted = (r.stopsCompleted || 0) + 1;
    this.profile.stationsStopped += 1;
    if (legXp > 0) this.profile.xp += Math.round(legXp);
    this.save();
  }
  advanceDestination(nextStation) {
    const r = this.activeRide;
    if (!r || !nextStation) return;
    r.destinationCode = nextStation.code;
    r.endS = nextStation.s;
    r.distanceKm = Math.max(0, nextStation.distanceKm - (r.startS / 180));
    r.skippedCount = (r.skippedCount || 0) + 1;
    r.safe = false;
  }
  awardXp(amount = 25) {
    const delta = Math.max(0, Math.round(amount));
    this.profile.xp += delta;
    this.save();
    return this.profile.xp;
  }
  deductXp(amount = 50) {
    const delta = Math.max(0, Math.round(amount));
    this.profile.xp = Math.max(0, this.profile.xp - delta);
    this.save();
    return this.profile.xp;
  }
  completeRide(stopBonusXp = 0) {
    const r = this.activeRide;
    if (!r || r.completed) return false;
    r.completed = true;
    r.xpReward = 150 + 50 + (r.safe ? 100 : 0) + Math.max(0, Math.round(stopBonusXp));
    r.moneyReward = Math.round(300 + r.distanceKm * 4);
    this.profile.xp += r.xpReward;
    this.profile.completedRides += 1;
    if (r.safe) this.profile.safeRides += 1;
    this.profile.stationsStopped += 1;
    this.profile.distanceKm += r.distanceKm;
    this.save();
    return true;
  }
  collectReward() {
    const r = this.activeRide;
    if (!r || !r.completed || r.collected || this.profile.rewardLedger.includes(r.id)) return false;
    this.profile.money += r.moneyReward;
    this.profile.collectedRewards += 1;
    this.profile.rewardLedger.push(r.id);
    if (this.profile.rewardLedger.length > 200) this.profile.rewardLedger.splice(0, this.profile.rewardLedger.length - 200);
    r.collected = true;
    this.save();
    return true;
  }
  markUnsafe() { if (this.activeRide) this.activeRide.safe = false; }
  failRide(penaltyXp = 100) {
    this.profile.failedRides += 1;
    this.profile.xp = Math.max(0, this.profile.xp - Math.max(0, Math.round(penaltyXp)));
    this.save();
    this.activeRide = null;
  }
}
