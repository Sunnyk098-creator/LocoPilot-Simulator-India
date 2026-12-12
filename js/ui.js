import { TRAIN_SPECS } from './train.js';
import { TRAIN_SERVICES } from './train-services.js';
import { THROTTLE_POSITIONS, BRAKE_STAGES } from './train-controls.js';

const SVG_STAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>';
const SVG_RAIL = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="14" rx="3"/><line x1="4" y1="11" x2="20" y2="11"/><line x1="8" y1="21" x2="6" y2="17"/><line x1="16" y1="21" x2="18" y2="17"/></svg>';
const SVG_GEAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
const SVG_EXIT = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
const SVG_CLOSE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
const SVG_BACK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';

const XP_UNLOCKS = {
  express: 0,
  diesel: 250,
  rajdhani: 600,
  shatabdi: 800,
  freight: 1000,
  vande: 1600,
  steam: 2200,
  local: 2800,
  duronto: 3200,
  garib: 3600,
  tejas: 4000,
  humsafar: 4400
};

export class UIManager {
  constructor({
    routeManager,
    trainController,
    cameraController,
    fullscreenManager,
    settingsManager,
    getTrain,
    careerManager,
    onStartJourney,
    onRestartJourney,
    onCycleQuality,
    onCycleWeather,
    onToggleSound,
    onSelectTrain,
    onSelectRoute,
    onRotateShowcase,
    onTogglePause,
    onSettingsChanged,
    onRestoreDefaults
  }) {
    this.routeManager = routeManager;
    this.controller = trainController;
    this.cameraController = cameraController;
    this.fullscreenManager = fullscreenManager;
    this.settingsManager = settingsManager;
    this.getTrain = getTrain;
    this.career = careerManager;
    this.onStartJourney = onStartJourney;
    this.onRestartJourney = onRestartJourney;
    this.onCycleQuality = onCycleQuality;
    this.onCycleWeather = onCycleWeather;
    this.onToggleSound = onToggleSound;
    this.onSelectTrain = onSelectTrain;
    this.onSelectRoute = onSelectRoute;
    this.onRotateShowcase = onRotateShowcase;
    this.onTogglePause = onTogglePause;
    this.onSettingsChanged = onSettingsChanged;
    this.onRestoreDefaults = onRestoreDefaults;

    this.customAdvisoryUntil = 0;
    this.showSpeedAlerts = true;
    this.settingsReturnTarget = 'pause';
    this.confirmMode = 'mainmenu';
    this.lastRouteDrawerRefresh = 0;
    this.lastTelemetry = null;
    this.displaySpeed = 0;
    this.displayBrakePct = 28;
    this.displayPowerPct = 0;
    this.lastGaugeTs = performance.now();

    // Radial door hotbar state
    this.radialOpen = false;
    this.radialHoldOrigin = null;

    this.cacheElements();
    this.createMenuOverlays();
    this.dialCtx = this.speedDialCanvas.getContext('2d');
    this.renderRouteMenuList();
    this.bindControls();
    this.bindSettingsControls();
    this.bindLeftControls();
    this.bindRightControls();
    this.bindRadialHotbar();
    this.syncTrainMenuState();
    this.syncRouteMenuHeader();
    this.syncCameraUI();
    this.syncStatusReadouts();
    if (this.settingsManager) {
      const s = this.settingsManager.getAll();
      this.syncSettingsUI(s);
      this.applyHudSettings(s);
    }
  }

  cacheElements() {
    // Main Menu
    this.routeMenu = document.getElementById('route-menu');
    this.menuFullscreenBtn = document.getElementById('menu-fullscreen-btn');
    this.menuRouteTitle = document.getElementById('menu-route-title');
    this.menuRouteSub = document.getElementById('menu-route-sub');
    this.menuDistStat = document.getElementById('menu-dist-stat');
    this.menuRouteNote = document.getElementById('menu-route-note');
    this.menuRouteStrip = document.getElementById('menu-route-strip');
    this.loadingRouteTag = document.getElementById('loading-route-tag');
    this.menuXpVal = document.getElementById('menu-xp-val');
    this.menuConsistStat = document.getElementById('menu-consist-stat');
    this.menuVmaxStat = document.getElementById('menu-vmax-stat');
    this.trainPickBtns = Array.from(document.querySelectorAll('.train-pick-btn'));
    this.startBtn = document.getElementById('start-journey-btn');
    this.menuSecondaryGrid = document.getElementById('menu-secondary-grid');
    this.menuHeroRoute = document.querySelector('.mhw-route');

    // Pause, Settings & Confirm
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.pauseMainView = document.getElementById('pause-main-view');
    this.pauseSettingsView = document.getElementById('pause-settings-view');
    this.pauseConfirmView = document.getElementById('pause-confirm-view');
    this.pauseConsistLabel = document.getElementById('pause-consist-label');
    this.resumeBtn = document.getElementById('resume-btn');
    this.pauseRestartBtn = document.getElementById('pause-restart-btn');
    this.pauseSettingsBtn = document.getElementById('pause-settings-btn');
    this.pauseRouteBtn = document.getElementById('pause-route-btn');
    this.pauseExitBtn = document.getElementById('pause-exit-btn');

    this.settingsBackBtn = document.getElementById('settings-back-btn');
    this.settingsFullscreenBtn = document.getElementById('settings-fullscreen-btn');
    this.settingsFsNote = document.getElementById('settings-fs-note');
    this.settingsRestoreBtn = document.getElementById('settings-restore-btn');
    this.settingsResumeBtn = document.getElementById('settings-resume-btn');
    this.settingsWeatherBtn = document.getElementById('settings-weather-btn');
    this.settingsWeatherLabel = document.getElementById('settings-weather-label');
    this.stabBtns = Array.from(document.querySelectorAll('.stab-btn'));
    this.stabPanels = Array.from(document.querySelectorAll('.stab-panel'));
    this.segGroups = Array.from(document.querySelectorAll('.seg-group'));
    this.toggleBtns = Array.from(document.querySelectorAll('.toggle-pill[data-toggle]'));
    this.sliderInputs = Array.from(document.querySelectorAll('input[data-slider]'));

    this.confirmBadge = document.getElementById('confirm-badge');
    this.confirmTitle = document.getElementById('confirm-title');
    this.confirmSub = document.getElementById('confirm-sub');
    this.confirmCancelBtn = document.getElementById('confirm-cancel-btn');
    this.confirmMainMenuBtn = document.getElementById('confirm-mainmenu-btn');

    // HUD Top Row
    this.hud = document.getElementById('hud');
    this.sigCard = document.getElementById('h-sig-card');
    this.sigLampR = document.getElementById('sig-lamp-r');
    this.sigLampY = document.getElementById('sig-lamp-y');
    this.sigLampG = document.getElementById('sig-lamp-g');
    this.hudStatusTag = document.getElementById('h-status-tag');
    this.hudClockText = document.getElementById('hud-clock-text');
    this.hudSigDist = document.getElementById('hud-sig-dist');
    this.hudSigState = document.getElementById('hud-sig-state');
    this.hudDispatchTimer = document.getElementById('hud-dispatch-timer');

    this.hudScore = document.getElementById('hud-score');
    this.hudXpText = document.getElementById('hud-xp-text');
    this.btnCamCycle = document.getElementById('btn-cam-cycle');
    this.hudCamLabel = document.getElementById('hud-cam-label');
    this.btnCabinToggle = document.getElementById('btn-cabin-toggle');
    this.hudCabinLabel = document.getElementById('hud-cabin-label');
    this.btnSwitchTrain = document.getElementById('btn-switch-train');
    this.btnHudSettings = document.getElementById('btn-hud-settings');
    this.hudPauseBtn = document.getElementById('hud-pause-btn');
    this.btnFullRoute = document.getElementById('btn-full-route');
    this.hudNextBrief = document.getElementById('hud-next-brief');

    // Advisory Banner, Limit Ahead & Arrival
    this.cabAdvisoryBanner = document.getElementById('cab-advisory-banner');
    this.cabAdvisoryText = document.getElementById('cab-advisory-text');
    this.hudNextLimit = document.getElementById('hud-next-limit');
    this.arrivalBanner = document.getElementById('arrival-banner');
    this.arrivalStationName = document.getElementById('arrival-station-name');
    this.arrivalSubtext = document.getElementById('arrival-subtext');

    // Drawers
    this.routeDrawer = document.getElementById('route-drawer');
    this.routeDrawerClose = document.getElementById('route-drawer-close');
    this.rdCorridorBadge = document.getElementById('rd-corridor-badge');
    this.rdTitle = document.getElementById('rd-title');
    this.rdCurrentSt = document.getElementById('rd-current-st');
    this.rdNextSt = document.getElementById('rd-next-st');
    this.rdProgressKm = document.getElementById('rd-progress-km');
    this.rdProgressPct = document.getElementById('rd-progress-pct');
    this.rdProgressFill = document.getElementById('rd-progress-fill');
    this.rdStationList = document.getElementById('rd-station-list');

    this.switchTrainDrawer = document.getElementById('switch-train-drawer');
    this.switchDrawerClose = document.getElementById('switch-drawer-close');
    this.switchTrainList = document.getElementById('switch-train-list');

    // Radial Hotbar
    this.doorRadialHotbar = document.getElementById('door-radial-hotbar');
    this.radialWheel = document.getElementById('radial-wheel');
    this.radialBackdrop = this.doorRadialHotbar.querySelector('.radial-backdrop');
    this.radialWedges = Array.from(this.doorRadialHotbar.querySelectorAll('.rad-wedge'));
    this.radialOpts = Array.from(this.doorRadialHotbar.querySelectorAll('.radial-opt'));
    this.radialCancelHub = document.getElementById('radial-cancel-hub');

    // Left Controls
    this.directionLever = document.getElementById('direction-lever');
    this.dirKnob = document.getElementById('dir-knob');
    this.lvDirLabel = document.getElementById('lv-dir-label');

    this.btnHorn = document.getElementById('btn-horn');

    this.btnDoorLeft = document.getElementById('btn-door-left');
    this.lblDoorLeft = document.getElementById('lbl-door-left');
    this.btnDoorRight = document.getElementById('btn-door-right');
    this.lblDoorRight = document.getElementById('lbl-door-right');
    this.btnPanto = document.getElementById('btn-panto');
    this.lblPantoTitle = document.getElementById('lbl-panto-title');
    this.lblPantoState = document.getElementById('lbl-panto-state');
    this.btnTrainLights = document.getElementById('btn-train-lights');
    this.lblTrainLights = document.getElementById('lbl-train-lights');

    // Bottom-Center Triple Gauges
    this.brakeArcVal = document.getElementById('brake-arc-val');
    this.brakeNeedle = document.getElementById('brake-needle');
    this.valBrakeMeter = document.getElementById('val-brake-meter');
    this.tagBrakeMeter = document.getElementById('tag-brake-meter');

    this.speedDialCanvas = document.getElementById('speed-dial');
    this.hudLimitBadge = document.getElementById('hud-limit');
    this.hudEbrkPill = document.getElementById('hud-ebrk-pill');
    this.hudOverspeedPill = document.getElementById('hud-overspeed-pill');

    this.powerArcVal = document.getElementById('power-arc-val');
    this.powerNeedle = document.getElementById('power-needle');
    this.valPowerMeter = document.getElementById('val-power-meter');
    this.tagPowerMeter = document.getElementById('tag-power-meter');

    // Right Controls
    this.btnReleaseBrake = document.getElementById('btn-release-brake');

    this.btnDepart = document.getElementById('btn-depart');
    this.departRingArc = document.getElementById('depart-ring-arc');
    this.departTitle = document.getElementById('depart-title');
    this.departSub = document.getElementById('depart-sub');

    this.btnEbrk = document.getElementById('btn-ebrk');
    this.brakeLever = document.getElementById('brake-lever');
    this.brakeKnob = document.getElementById('brake-knob');
    this.lvBrakeLabel = document.getElementById('lv-brake-label');

    this.throttleLever = document.getElementById('throttle-lever');
    this.throttleKnob = document.getElementById('throttle-knob');
    this.lvThrottleLabel = document.getElementById('lv-throttle-label');
  }

  createMenuOverlays() {
    // 1. Secondary Menu Action Grid (SVG only, zero emojis)
    if (this.menuSecondaryGrid) {
      this.menuSecondaryGrid.innerHTML = `
        <button type="button" id="menu-exp-btn" class="menu-sec-btn career-hi">${SVG_STAR}<span>CAREER XP</span></button>
        <button type="button" id="menu-garage-btn" class="menu-sec-btn garage-hi">${SVG_RAIL}<span>TRAIN GARAGE</span></button>
        <button type="button" id="menu-services-btn" class="menu-sec-btn">${SVG_RAIL}<span>TRAIN SERVICES</span></button>
        <button type="button" id="menu-settings-btn" class="menu-sec-btn">${SVG_GEAR}<span>SETTINGS</span></button>
        <button type="button" id="menu-exit-btn" class="menu-sec-btn danger-soft">${SVG_EXIT}<span>EXIT</span></button>
      `;
    }

    this.experienceBtn = document.getElementById('menu-exp-btn');
    this.servicesBtn = document.getElementById('menu-services-btn');
    this.garageBtn = document.getElementById('menu-garage-btn');
    this.settingsHomeBtn = document.getElementById('menu-settings-btn');
    this.exitHomeBtn = document.getElementById('menu-exit-btn');

    // 2. Career Overlay
    this.careerOverlay = document.createElement('section');
    this.careerOverlay.className = 'career-overlay hidden';
    this.careerOverlay.innerHTML = `
      <div class="career-card">
        <div class="career-top">
          <div>
            <small>LOCOPILOT SIMULATOR INDIA • LOCO PILOT PROFILE</small>
            <h2>CAREER EXPERIENCE</h2>
          </div>
          <button class="career-close" type="button" aria-label="Close Career">${SVG_CLOSE}</button>
        </div>
        <div class="career-stats"></div>
        <h3>TRAIN UNLOCK CATALOG</h3>
        <div class="career-catalog"></div>
        <div class="career-ride-reward"></div>
        <button class="career-back" type="button">${SVG_BACK}<span>BACK TO SIMULATOR</span></button>
      </div>
    `;
    document.body.appendChild(this.careerOverlay);
    this.careerStats = this.careerOverlay.querySelector('.career-stats');
    this.careerCatalog = this.careerOverlay.querySelector('.career-catalog');
    this.careerReward = this.careerOverlay.querySelector('.career-ride-reward');

    const closeCareer = () => {
      this.careerOverlay.classList.add('hidden');
      this.syncCameraLookSuppression();
    };
    this.careerOverlay.querySelector('.career-close').addEventListener('click', closeCareer);
    this.careerOverlay.querySelector('.career-back').addEventListener('click', closeCareer);

    if (this.experienceBtn) {
      this.experienceBtn.addEventListener('click', () => this.openCareerModal());
    }

    // 3. Real Train Services Reference Overlay
    this.servicesOverlay = document.createElement('section');
    this.servicesOverlay.className = 'career-overlay hidden';
    this.servicesOverlay.innerHTML = `
      <div class="career-card service-card">
        <div class="career-top">
          <div>
            <small>LOCOPILOT SIMULATOR INDIA • SERVICE REFERENCE</small>
            <h2>TRAIN ROUTES &amp; TIMETABLE</h2>
            <p class="service-note">Reference schedule across Indian Railways corridors. Currently modeled 3D world runs the DLI to GKP trunk line.</p>
          </div>
          <button class="career-close" type="button" aria-label="Close Services">${SVG_CLOSE}</button>
        </div>
        <div class="service-list"></div>
        <button class="career-back" type="button">${SVG_BACK}<span>BACK</span></button>
      </div>
    `;
    document.body.appendChild(this.servicesOverlay);

    const serviceList = this.servicesOverlay.querySelector('.service-list');
    serviceList.innerHTML = TRAIN_SERVICES.map((svc) => `
      <article class="service-row">
        <div class="service-heading"><b>${svc.name}</b><span>${svc.no}</span></div>
        <small>${svc.region}</small>
        <p>${svc.stops}</p>
        ${svc.schedule ? `<strong class="service-time">${svc.schedule}</strong>` : ''}
      </article>
    `).join('');

    const closeServices = () => {
      this.servicesOverlay.classList.add('hidden');
      this.syncCameraLookSuppression();
    };
    this.servicesOverlay.querySelector('.career-close').addEventListener('click', closeServices);
    this.servicesOverlay.querySelector('.career-back').addEventListener('click', closeServices);

    if (this.servicesBtn) {
      this.servicesBtn.addEventListener('click', () => {
        this.servicesOverlay.classList.remove('hidden');
        this.syncCameraLookSuppression();
      });
    }

    // Full-screen train garage. The existing real 3D locomotive remains in the live scene behind this overlay.
    this.garageOverlay = document.createElement('section');
    this.garageOverlay.className = 'loco-garage-overlay hidden';
    this.garageOverlay.innerHTML = `
      <div class="loco-garage-card">
        <header class="loco-garage-head"><div><small>LOCOMOTIVE COLLECTION</small><h2>TRAIN GARAGE</h2><p>Live 3D locomotive showcase on the left • Select unlocked trains</p></div><button class="garage-close" type="button" aria-label="Close garage">${SVG_CLOSE}</button></header>
        <div class="garage-orbit-controls"><button type="button" data-orbit="-1" aria-label="Rotate train left">${SVG_BACK}</button><span>360° LIVE MODEL VIEW</span><button type="button" data-orbit="1" aria-label="Rotate train right"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button></div>
        <div class="garage-train-list"></div><footer><span class="garage-save-note">Unlocked trains are saved to this device.</span><button class="garage-back" type="button">BACK TO MENU</button></footer>
      </div>`;
    document.body.appendChild(this.garageOverlay);
    this.garageTrainList = this.garageOverlay.querySelector('.garage-train-list');
    const closeGarage = () => { this.garageOverlay.classList.add('hidden'); this.syncCameraLookSuppression(); };
    this.garageOverlay.querySelector('.garage-close').addEventListener('click', closeGarage);
    this.garageOverlay.querySelector('.garage-back').addEventListener('click', closeGarage);
    this.garageOverlay.querySelectorAll('[data-orbit]').forEach((b) => b.addEventListener('click', () => {
      if (typeof this.onRotateShowcase === 'function') this.onRotateShowcase(Number(b.dataset.orbit) * Math.PI / 6);
    }));
    if (this.garageBtn) this.garageBtn.addEventListener('click', () => { this.renderTrainGarage(); this.garageOverlay.classList.remove('hidden'); this.syncCameraLookSuppression(); });

    if (this.settingsHomeBtn) {
      this.settingsHomeBtn.addEventListener('click', () => {
        this.settingsReturnTarget = 'menu';
        this.openSettingsModal('menu');
      });
    }

    if (this.exitHomeBtn) {
      this.exitHomeBtn.addEventListener('click', () => {
        this.settingsReturnTarget = 'menu';
        this.openConfirmModal('exit');
      });
    }

    this.renderCareer();
  }

  renderTrainGarage() {
    if (!this.garageTrainList) return;
    const order = ['express', 'diesel', 'rajdhani', 'shatabdi', 'duronto', 'garib', 'tejas', 'humsafar', 'freight', 'vande', 'steam', 'local'];
    const active = this.getTrain ? this.getTrain().trainType : 'express';
    const unlocked = this.career ? this.career.unlockedKeys() : ['express'];
    this.garageTrainList.innerHTML = order.map((key) => {
      const spec = TRAIN_SPECS[key]; if (!spec) return '';
      const isUnlocked = unlocked.includes(key);
      return `<button type="button" class="garage-train-card ${key === active ? 'active' : ''} ${isUnlocked ? '' : 'locked'}" data-garage-train="${key}" ${isUnlocked ? '' : 'disabled'}><span class="garage-train-swatch ${key}"></span><span class="garage-train-meta"><strong>${spec.name}</strong><small>${spec.sub} • ${spec.vmax} km/h</small></span><span class="garage-train-state">${key === active ? 'ACTIVE' : isUnlocked ? 'SELECT' : `${XP_UNLOCKS[key] || 0} XP`}</span></button>`;
    }).join('');
    this.garageTrainList.querySelectorAll('[data-garage-train]').forEach((btn) => btn.addEventListener('click', () => {
      const key = btn.dataset.garageTrain; const spec = TRAIN_SPECS[key]; if (!spec) return;
      this.applySelectedTrain(key, spec); this.renderTrainGarage();
      this.setAdvisory(`${spec.name} selected in Train Garage.`, 2200);
    }));
  }

  openCareerModal() {
    this.closeAllDrawers();
    this.renderCareer();
    this.careerOverlay.classList.remove('hidden');
    this.syncCameraLookSuppression();
  }

  renderCareer() {
    if (!this.career) return;
    const p = this.career.profile;
    this.careerStats.innerHTML = `
      <div><b>LEVEL ${this.career.level()}</b><small>Career Level</small></div>
      <div><b>${p.xp} XP</b><small>${this.career.xpToNext()} XP to next level</small></div>
      <div><b>INR ${p.money}</b><small>Balance</small></div>
      <div><b>${p.completedRides}</b><small>Completed rides</small></div>
      <div><b>${p.safeRides}</b><small>Safe rides</small></div>
      <div><b>${p.distanceKm.toFixed(1)} km</b><small>Total distance</small></div>
      <div><b>${p.failedRides}</b><small>Failed rides</small></div>
      <div><b>${p.stationsStopped}</b><small>Station stops</small></div>
    `;

    const labels = {
      express: 'Express',
      diesel: 'Diesel Express',
      rajdhani: 'Rajdhani Express',
      shatabdi: 'Shatabdi Express',
      duronto: 'Duronto Express',
      garib: 'Garib Rath',
      tejas: 'Tejas Express',
      humsafar: 'Humsafar Express',
      freight: 'Freight',
      vande: 'Vande Bharat',
      steam: 'Heritage Special',
      local: 'MEMU'
    };

    this.careerCatalog.innerHTML = Object.entries(XP_UNLOCKS).map(([key, required]) => {
      const unlocked = this.career.isUnlocked(key);
      return `
        <div class="career-train-row">
          <span>
            <b>${labels[key] || key}</b>
            <small>${unlocked ? 'UNLOCKED' : `LOCKED • ${required} XP required`}</small>
          </span>
          <button type="button" data-career-train="${key}" ${unlocked ? '' : 'disabled'}>${unlocked ? 'SELECT' : 'LOCKED'}</button>
        </div>
      `;
    }).join('');

    this.careerCatalog.querySelectorAll('[data-career-train]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.careerTrain;
        const spec = TRAIN_SPECS[key];
        if (!spec || !this.career.isUnlocked(key)) return;
        this.applySelectedTrain(key, spec);
        this.careerOverlay.classList.add('hidden');
        this.syncCameraLookSuppression();
        this.setAdvisory(`Career train selected: ${spec.name}`);
      });
    });

    const ride = this.career.activeRide;
    if (ride && ride.completed) {
      this.careerReward.innerHTML = `
        <div class="career-reward-card">
          <b>RIDE COMPLETE • ${ride.originCode} → ${ride.destinationCode}</b>
          <p>XP earned: +${ride.xpReward} • Reward: INR ${ride.moneyReward}</p>
          <p>Reward status: ${ride.collected ? 'COLLECTED' : 'READY TO COLLECT'}</p>
          <button type="button" class="career-collect" ${ride.collected ? 'disabled' : ''}>${ride.collected ? 'REWARD COLLECTED' : 'COLLECT REWARD'}</button>
          <button type="button" class="career-exit-train">EXIT TRAIN • RETURN TO PLATFORM MENU</button>
        </div>
      `;
      const collect = this.careerReward.querySelector('.career-collect');
      if (collect) {
        collect.addEventListener('click', () => {
          if (this.career.collectReward()) {
            this.syncTrainMenuState();
            this.renderCareer();
            this.setAdvisory('Ride reward collected and saved.');
          }
        });
      }
      const exitTrain = this.careerReward.querySelector('.career-exit-train');
      if (exitTrain) {
        exitTrain.addEventListener('click', () => {
          this.careerOverlay.classList.add('hidden');
          this.returnToMainMenu();
          this.setAdvisory('Exited completed ride. Select another train from the menu.');
        });
      }
    } else {
      this.careerReward.innerHTML = ride
        ? `<p class="career-active-ride">ACTIVE MISSION: ${ride.originCode} → ${ride.destinationCode} • ${ride.distanceKm.toFixed(1)} km</p>`
        : '<p class="career-active-ride">Start a journey to begin earning career XP and rewards.</p>';
    }

    this.syncTrainMenuState();
  }

  syncTrainMenuState() {
    const xp = this.career ? this.career.profile.xp : 0;
    if (this.menuXpVal) this.menuXpVal.textContent = `${xp} XP`;
    if (this.hudXpText) this.hudXpText.textContent = `${xp} XP`;

    const curTrain = this.getTrain ? this.getTrain().trainType : 'express';
    this.trainPickBtns.forEach((btn) => {
      const type = btn.dataset.train;
      const unlocked = !this.career || this.career.isUnlocked(type);
      btn.classList.toggle('active', type === curTrain);
      btn.classList.toggle('locked', !unlocked);
      const lockBadge = btn.querySelector('.tp-lock');
      if (lockBadge) {
        lockBadge.classList.toggle('unlocked', unlocked);
        lockBadge.textContent = unlocked ? 'READY' : `${XP_UNLOCKS[type] || 0} XP`;
      }
    });
  }

  renderRouteMenuList() {
    if (!this.menuRouteStrip || typeof this.routeManager.getRoutesCatalog !== 'function') return;
    const routes = this.routeManager.getRoutesCatalog();
    // Route is selected automatically by the simulator; hide manual route-picker UI while keeping catalog data intact.
    this.menuRouteStrip.style.display = 'none';
    const routeSectionLabel = this.menuRouteStrip.previousElementSibling;
    if (routeSectionLabel && routeSectionLabel.classList.contains('menu-section-label')) routeSectionLabel.style.display = 'none';
    const active = this.routeManager.getActiveRoute();
    const modeLabel = { exact: 'MODELED', manifest: 'CORRIDOR', preview: 'PREVIEW' };

    this.menuRouteStrip.innerHTML = routes.map((r) => `
      <button type="button" class="route-pick-btn ${r.id === active.id ? 'active' : ''}" data-route-id="${r.id}">
        <div class="rp-top">
          <strong>${r.label}</strong>
          <span class="rp-mode ${r.corridorMode}">${modeLabel[r.corridorMode] || 'CORRIDOR'}</span>
        </div>
        <small>${r.totalDistanceKm.toFixed(0)} km • ${r.trainAssignment}</small>
      </button>
    `).join('');

    this.menuRouteStrip.querySelectorAll('[data-route-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectRoute(btn.dataset.routeId);
      });
    });
  }

  selectRoute(routeId) {
    if (!routeId) return;
    const route = typeof this.onSelectRoute === 'function'
      ? this.onSelectRoute(routeId)
      : this.routeManager.setRoute(routeId);
    if (!route) return;

    if (this.menuRouteStrip) {
      this.menuRouteStrip.querySelectorAll('[data-route-id]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.routeId === route.id);
      });
    }

    // Switch to route's assigned locomotive automatically when unlocked
    const recKey = route.recommendedTrain;
    if (recKey && TRAIN_SPECS[recKey] && (!this.career || this.career.isUnlocked(recKey))) {
      this.applySelectedTrain(recKey, TRAIN_SPECS[recKey]);
    } else {
      this.syncRouteMenuHeader();
    }
    this.renderRouteDrawer();
  }

  syncRouteMenuHeader(overrideSpec = null) {
    const r = typeof this.routeManager.getActiveRoute === 'function'
      ? this.routeManager.getActiveRoute()
      : null;
    const curTrainKey = this.getTrain ? this.getTrain().trainType : 'express';
    const spec = overrideSpec || TRAIN_SPECS[curTrainKey] || TRAIN_SPECS.express;
    if (!r) return;

    const firstSt = r.stations[0];
    const lastSt = r.stations[r.stations.length - 1];
    if (this.menuRouteTitle) {
      this.menuRouteTitle.innerHTML = `${firstSt.code} <span class="gold">→</span> ${lastSt.code}`;
    }
    if (this.menuRouteSub) {
      this.menuRouteSub.textContent = `${firstSt.name} to ${lastSt.name} • ${spec.name}`;
    }
    if (this.menuDistStat) {
      this.menuDistStat.textContent = `${r.totalDistanceKm.toFixed(1)} km`;
    }
    if (this.menuRouteNote) {
      this.menuRouteNote.textContent = `${r.corridorNote} • ${r.stations.length} stops`;
    }
    if (this.menuHeroRoute) {
      this.menuHeroRoute.textContent = `${r.label} • ${spec.name.toUpperCase()}`;
    }
    if (this.pauseConsistLabel) {
      this.pauseConsistLabel.textContent = `${r.shortCode} • ${spec.name}`;
    }
    if (this.loadingRouteTag) {
      this.loadingRouteTag.textContent = `${r.shortCode} • ${r.totalDistanceKm.toFixed(1)} KM`;
    }
    if (this.rdCorridorBadge) {
      this.rdCorridorBadge.textContent = r.corridorMode === 'exact'
        ? `MODELED CORRIDOR • ${r.shortCode}`
        : `STATION MANIFEST • ${r.shortCode}`;
    }
  }

  applySelectedTrain(type, spec) {
    if (!spec) return;
    this.trainPickBtns.forEach((b) => b.classList.toggle('active', b.dataset.train === type));
    if (this.menuConsistStat) this.menuConsistStat.textContent = spec.sub.split('•')[0].trim().slice(0, 18);
    if (this.menuVmaxStat) this.menuVmaxStat.textContent = `${spec.vmax} km/h`;
    if (this.hudLimitBadge) this.hudLimitBadge.textContent = String(spec.vmax);
    if (typeof this.onSelectTrain === 'function') this.onSelectTrain(type, spec);
    this.syncRouteMenuHeader(spec);
    if (this.switchTrainDrawer && !this.switchTrainDrawer.classList.contains('hidden')) {
      this.populateSwitchTrainDrawer();
    }
  }

  showCareerMission(origin, destination) {
    this.setAdvisory(`MISSION: ${origin.name} → ${destination.name}. Hold DEPART 5s, release brake & notch UP.`, 7000);
    this.renderCareer();
  }

  showCareerSpeedWarning(limit) {
    this.setAdvisory(`SPEED LIMIT ${limit} km/h EXCEEDED. Reduce throttle & apply brakes immediately.`, 8000);
  }

  showCareerRideFailed(reason = 'Prolonged safety violation') {
    this.setAdvisory(`RIDE FAILED: ${reason}. XP deducted; restart journey or return to menu.`, 10000);
    this.renderCareer();
  }

  showCareerRideComplete(ride) {
    this.setAdvisory(`Mission complete! +${ride.xpReward} XP. Open Career XP to collect INR ${ride.moneyReward}.`, 10000);
    this.renderCareer();
  }

  setAdvisory(msg, holdMs = 3200) {
    if (this.cabAdvisoryText) this.cabAdvisoryText.textContent = msg;
    this.customAdvisoryUntil = performance.now() + holdMs;
  }

  syncCameraLookSuppression() {
    const menuOpen = this.routeMenu && !this.routeMenu.classList.contains('hidden');
    const pauseOpen = this.pauseOverlay && !this.pauseOverlay.classList.contains('hidden');
    const careerOpen = this.careerOverlay && !this.careerOverlay.classList.contains('hidden');
    const servicesOpen = this.servicesOverlay && !this.servicesOverlay.classList.contains('hidden');
    const drawerOpen =
      (this.routeDrawer && !this.routeDrawer.classList.contains('hidden')) ||
      (this.switchTrainDrawer && !this.switchTrainDrawer.classList.contains('hidden'));
    const radialOpen = this.radialOpen;
    this.cameraController.setSuppressLook(
      Boolean(menuOpen || pauseOpen || careerOpen || servicesOpen || drawerOpen || radialOpen)
    );
  }

  showPauseSubView(viewName) {
    this.pauseMainView.classList.toggle('hidden', viewName !== 'main');
    this.pauseSettingsView.classList.toggle('hidden', viewName !== 'settings');
    this.pauseConfirmView.classList.toggle('hidden', viewName !== 'confirm');
  }

  openPauseMenu(subView = 'main') {
    this.closeAllDrawers();
    this.closeRadialHotbar();
    this.settingsReturnTarget = 'pause';
    if (typeof this.onTogglePause === 'function') this.onTogglePause(true);
    if (this.settingsManager) this.syncSettingsUI(this.settingsManager.getAll());
    if (this.settingsResumeBtn) {
      const span = this.settingsResumeBtn.querySelector('span');
      if (span) span.textContent = 'RESUME';
    }
    this.showPauseSubView(subView);
    this.pauseOverlay.classList.remove('hidden');
    this.syncCameraLookSuppression();
  }

  openSettingsModal(source = 'pause') {
    this.settingsReturnTarget = source;
    if (source === 'pause' && typeof this.onTogglePause === 'function') {
      this.onTogglePause(true);
    }
    if (this.settingsManager) this.syncSettingsUI(this.settingsManager.getAll());
    if (this.settingsFsNote) this.settingsFsNote.classList.add('hidden');
    if (this.settingsResumeBtn) {
      const span = this.settingsResumeBtn.querySelector('span');
      if (span) span.textContent = source === 'menu' ? 'DONE' : 'RESUME';
    }
    this.showPauseSubView('settings');
    this.pauseOverlay.classList.remove('hidden');
    this.syncCameraLookSuppression();
  }

  openConfirmModal(mode = 'mainmenu') {
    this.confirmMode = mode;
    if (mode === 'exit') {
      this.confirmBadge.textContent = 'EXIT SIMULATOR';
      this.confirmTitle.textContent = 'Exit LocoPilot Simulator India?';
      this.confirmSub.textContent = 'Your saved career XP, unlocked trains, and simulator settings remain stored locally.';
      this.confirmMainMenuBtn.textContent = 'Confirm Exit';
    } else {
      this.confirmBadge.textContent = 'CONFIRM NAVIGATION';
      this.confirmTitle.textContent = 'Return to Main Menu?';
      this.confirmSub.textContent = 'Open the main route and locomotive selection screen. Saved career and settings stay intact.';
      this.confirmMainMenuBtn.textContent = 'Main Menu';
    }
    this.showPauseSubView('confirm');
    this.pauseOverlay.classList.remove('hidden');
    this.syncCameraLookSuppression();
  }

  closePauseMenu() {
    this.pauseOverlay.classList.add('hidden');
    if (this.settingsReturnTarget === 'pause' && typeof this.onTogglePause === 'function') {
      this.onTogglePause(false);
    }
    this.syncCameraLookSuppression();
  }

  returnToMainMenu() {
    this.controller.stopHorn();
    this.closeAllDrawers();
    this.closeRadialHotbar();
    this.pauseOverlay.classList.add('hidden');
    this.hud.classList.add('hidden');
    this.routeMenu.classList.remove('hidden');
    this.syncTrainMenuState();
    if (typeof this.onTogglePause === 'function') this.onTogglePause(false);
    this.syncCameraLookSuppression();
  }

  applyHudSettings(s) {
    if (!s) return;
    if (this.hud) {
      const rawOpacity = Number(s.hudOpacity ?? 96);
      const op = Number.isFinite(rawOpacity) ? Math.max(0, Math.min(1, rawOpacity / 100)) : 0.96;
      this.hud.style.setProperty('--hud-opacity', String(op));
    }
    if (this.sigCard) {
      this.sigCard.classList.toggle('hidden', s.showSignalBanner === false);
    }
    this.showSpeedAlerts = s.showSpeedAlerts !== false;
    if (this.cabAdvisoryBanner) {
      this.cabAdvisoryBanner.classList.toggle('hidden', !this.showSpeedAlerts);
    }
  }

  syncSettingsUI(s) {
    this.segGroups.forEach((grp) => {
      const key = grp.dataset.setting;
      const val = s[key];
      grp.querySelectorAll('button').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.val === val);
      });
    });

    this.toggleBtns.forEach((btn) => {
      const key = btn.dataset.toggle;
      const isOn = Boolean(s[key]);
      btn.classList.toggle('on', isOn);
      btn.textContent = isOn ? 'ON' : 'OFF';
    });

    this.sliderInputs.forEach((inp) => {
      const key = inp.dataset.slider;
      const v = s[key];
      if (v !== undefined) {
        inp.value = String(v);
        const badge = document.querySelector(`[data-slider-val="${key}"]`);
        if (badge) badge.textContent = `${v}%`;
      }
    });
  }

  bindSettingsControls() {
    this.fullscreenManager.registerButton(this.menuFullscreenBtn);
    this.fullscreenManager.registerButton(this.settingsFullscreenBtn, (res) => {
      if (!this.settingsFsNote) return;
      if (!res.ok && res.reason) {
        this.settingsFsNote.textContent = `${res.reason} Maximize your browser window if embedded fullscreen is restricted.`;
        this.settingsFsNote.classList.remove('hidden');
      } else {
        this.settingsFsNote.classList.add('hidden');
      }
    });

    this.stabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.stab;
        this.stabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.stabPanels.forEach((p) => p.classList.toggle('hidden', p.id !== `stab-${target}`));
      });
    });

    this.segGroups.forEach((grp) => {
      const key = grp.dataset.setting;
      grp.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.val;
          if (typeof this.onSettingsChanged === 'function') {
            const updated = this.onSettingsChanged({ [key]: val });
            if (updated) this.syncSettingsUI(updated);
          }
        });
      });
    });

    this.toggleBtns.forEach((btn) => {
      const key = btn.dataset.toggle;
      btn.addEventListener('click', () => {
        const cur = this.settingsManager ? this.settingsManager.getAll()[key] : btn.classList.contains('on');
        if (typeof this.onSettingsChanged === 'function') {
          const updated = this.onSettingsChanged({ [key]: !cur });
          if (updated) this.syncSettingsUI(updated);
        }
      });
    });

    this.sliderInputs.forEach((inp) => {
      const key = inp.dataset.slider;
      inp.addEventListener('input', () => {
        const v = Number(inp.value);
        const badge = document.querySelector(`[data-slider-val="${key}"]`);
        if (badge) badge.textContent = `${v}%`;
        if (typeof this.onSettingsChanged === 'function') {
          this.onSettingsChanged({ [key]: v });
        }
      });
    });

    if (this.settingsWeatherBtn && typeof this.onCycleWeather === 'function') {
      this.settingsWeatherBtn.addEventListener('click', () => {
        const w = this.onCycleWeather();
        if (w && this.settingsWeatherLabel) {
          this.settingsWeatherLabel.textContent = `Current: ${w.label}`;
        }
        if (w) this.setAdvisory(`Weather changed to ${w.label}.`);
      });
    }

    this.pauseSettingsBtn.addEventListener('click', () => this.openSettingsModal('pause'));
    this.settingsBackBtn.addEventListener('click', () => {
      if (this.settingsReturnTarget === 'menu') {
        this.pauseOverlay.classList.add('hidden');
        this.syncCameraLookSuppression();
      } else {
        this.showPauseSubView('main');
      }
    });
    this.settingsResumeBtn.addEventListener('click', () => {
      if (this.settingsReturnTarget === 'menu') {
        this.pauseOverlay.classList.add('hidden');
        this.syncCameraLookSuppression();
      } else {
        this.closePauseMenu();
      }
    });

    this.settingsRestoreBtn.addEventListener('click', () => {
      if (typeof this.onRestoreDefaults === 'function') {
        const defaults = this.onRestoreDefaults();
        if (defaults) this.syncSettingsUI(defaults);
        this.setAdvisory('Settings restored to default values.');
      }
    });

    this.pauseRestartBtn.addEventListener('click', () => {
      this.closePauseMenu();
      if (typeof this.onRestartJourney === 'function') {
        this.onRestartJourney();
      }
    });

    this.pauseRouteBtn.addEventListener('click', () => this.openConfirmModal('mainmenu'));
    this.pauseExitBtn.addEventListener('click', () => this.openConfirmModal('exit'));

    this.confirmCancelBtn.addEventListener('click', () => {
      if (this.settingsReturnTarget === 'menu') {
        this.pauseOverlay.classList.add('hidden');
        this.syncCameraLookSuppression();
      } else {
        this.showPauseSubView('main');
      }
    });

    this.confirmMainMenuBtn.addEventListener('click', () => {
      if (this.confirmMode === 'exit') {
        this.controller.stopHorn();
        if (this.career) this.career.save();
        if (this.settingsReturnTarget === 'menu') {
          this.pauseOverlay.classList.add('hidden');
          if (this.exitHomeBtn) {
            const span = this.exitHomeBtn.querySelector('span');
            if (span) span.textContent = 'SESSION SAVED';
          }
          try { window.close(); } catch (_) {}
        } else {
          this.returnToMainMenu();
          this.setAdvisory('Session saved cleanly.');
          try { window.close(); } catch (_) {}
        }
      } else {
        this.returnToMainMenu();
      }
    });
  }

  closeAllDrawers() {
    if (this.routeDrawer) this.routeDrawer.classList.add('hidden');
    if (this.switchTrainDrawer) this.switchTrainDrawer.classList.add('hidden');
    if (this.btnFullRoute) this.btnFullRoute.setAttribute('aria-expanded', 'false');
    if (this.btnSwitchTrain) this.btnSwitchTrain.classList.remove('drawer-open');
    this.syncCameraLookSuppression();
  }

  renderRouteDrawer(telemetry = null) {
    const t = telemetry || this.lastTelemetry || this.routeManager.update(-this.getTrain().s, this.controller.speedKmh);
    if (!t) return;

    const stations = this.routeManager.stations;
    const trainS = this.getTrain ? this.getTrain().s : 0;
    const totalKm = t.totalDistanceKm || this.routeManager.totalDistanceKm || 724.1;
    const pct = Math.max(0, Math.min(100, (t.traveledKm / Math.max(0.1, totalKm)) * 100));

    let curIdx = 0;
    for (let i = 0; i < stations.length; i++) {
      if (trainS >= stations[i].s - 30) curIdx = i;
    }
    const curStation = stations[curIdx];
    const nextStation = t.nextStation || stations[Math.min(stations.length - 1, curIdx + 1)];

    if (this.rdTitle) this.rdTitle.textContent = `Next: ${nextStation.name} (${nextStation.code})`;
    if (this.rdCurrentSt) this.rdCurrentSt.textContent = `${curStation.name} (${curStation.code})`;
    if (this.rdNextSt) this.rdNextSt.textContent = `${nextStation.name} (${nextStation.code}) • ${t.distToNextKm.toFixed(1)} km`;
    if (this.rdProgressKm) this.rdProgressKm.textContent = `${t.traveledKm.toFixed(1)} / ${totalKm.toFixed(1)} km`;
    if (this.rdProgressPct) this.rdProgressPct.textContent = `${pct.toFixed(1)}%`;
    if (this.rdProgressFill) this.rdProgressFill.style.width = `${pct.toFixed(1)}%`;

    if (this.rdStationList) {
      const nearSt = this.routeManager.getStationNear(trainS, 22);
      this.rdStationList.innerHTML = stations.map((st, idx) => {
        const isCurrent = nearSt ? nearSt.code === st.code : idx === curIdx && Math.abs(trainS - st.s) < 120;
        const isNext = !isCurrent && st.code === nextStation.code;
        const isPassed = !isCurrent && !isNext && st.s < trainS - 40;
        const cls = isCurrent ? 'current' : isNext ? 'next' : isPassed ? 'passed' : '';
        const tag = isCurrent
          ? 'PLATFORM'
          : isNext
            ? `${Math.max(0, (st.s - trainS) / 1000).toFixed(1)} km`
            : isPassed
              ? 'PASSED'
              : `${st.distanceKm.toFixed(1)} km`;
        return `
          <div class="rd-station-row ${cls}">
            <span class="rd-seq">${idx + 1}</span>
            <div class="rd-st-meta">
              <strong>${st.name} (${st.code})</strong>
              <small>${st.tracks} Tracks • ${st.distanceKm.toFixed(1)} km mark</small>
            </div>
            <span class="rd-st-tag">${tag}</span>
          </div>
        `;
      }).join('');
    }
  }

  populateSwitchTrainDrawer() {
    if (!this.switchTrainList) return;
    const curType = this.getTrain ? this.getTrain().trainType : 'express';
    const order = ['express', 'diesel', 'rajdhani', 'shatabdi', 'duronto', 'garib', 'tejas', 'humsafar', 'freight', 'vande', 'steam', 'local'];
    this.switchTrainList.innerHTML = order.map((key) => {
      const spec = TRAIN_SPECS[key];
      if (!spec) return '';
      const unlocked = !this.career || this.career.isUnlocked(key);
      const isCur = key === curType;
      const swatchMap = {
        express: 'red-cream',
        diesel: 'alco-orange',
        rajdhani: 'wap7-raj',
        shatabdi: 'shatabdi-blue',
        duronto: 'red-cream',
        garib: 'emu-purple',
        tejas: 'shatabdi-blue',
        humsafar: 'vande-blue',
        freight: 'wag9-green',
        vande: 'vande-blue',
        steam: 'wp-steam',
        local: 'emu-purple'
      };
      return `
        <button type="button" class="switch-train-item ${isCur ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-switch-train="${key}">
          <span class="swatch ${swatchMap[key] || 'red-cream'}" style="width:10px;height:26px;border-radius:4px;flex-shrink:0;"></span>
          <div class="tp-meta">
            <strong>${spec.name}</strong>
            <small>${spec.sub} • ${spec.vmax} km/h</small>
          </div>
          <span class="tp-lock ${unlocked ? 'unlocked' : ''}">${isCur ? 'ACTIVE' : unlocked ? 'SWITCH' : `${XP_UNLOCKS[key]} XP`}</span>
        </button>
      `;
    }).join('');

    this.switchTrainList.querySelectorAll('[data-switch-train]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.switchTrain;
        const spec = TRAIN_SPECS[key];
        if (!spec) return;
        if (this.career && !this.career.isUnlocked(key)) {
          this.setAdvisory(`${spec.name} requires ${XP_UNLOCKS[key] || 0} Career XP to unlock.`);
          return;
        }
        if (Math.abs(this.controller.speedKmh) >= 3) {
          this.setAdvisory('Reduce speed below 3 km/h before switching locomotive consist.');
          return;
        }
        this.applySelectedTrain(key, spec);
        this.closeAllDrawers();
        this.setAdvisory(`Active consist switched to ${spec.name}.`);
      });
    });
  }

  syncCameraUI() {
    const mode = this.cameraController.mode;
    const labels = { chase: '360° Chase', cabin: 'Cab POV', coach: 'Coach' };
    if (this.hudCamLabel) this.hudCamLabel.textContent = labels[mode] || 'Chase';

    const inCabin = mode === 'cabin';
    if (this.hudCabinLabel) this.hudCabinLabel.textContent = inCabin ? 'Exit Cabin' : 'Return to Cabin';
    if (this.btnCabinToggle) {
      this.btnCabinToggle.classList.toggle('active-toggle', inCabin);
      this.btnCabinToggle.title = inCabin ? 'Exit Cabin to Exterior Chase View' : 'Return to Locomotive Cabin';
    }
  }

  bindControls() {
    this.trainPickBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.train;
        const spec = TRAIN_SPECS[type];
        if (!spec) return;
        if (this.career && !this.career.isUnlocked(type)) {
          this.setAdvisory(`${spec.name} locked. Earn ${XP_UNLOCKS[type] || 0} XP to unlock.`);
          return;
        }
        this.applySelectedTrain(type, spec);
      });
    });

    this.startBtn.addEventListener('click', async () => {
      if (this._launchingJourney) return;
      this._launchingJourney = true;
      this.startBtn.disabled = true;
      try {
        this.routeMenu.classList.add('hidden');
        this.pauseOverlay.classList.add('hidden');
        this.closeAllDrawers();
        if (typeof this.onStartJourney === 'function') {
          await this.onStartJourney();
        } else {
          this.hud.classList.remove('hidden');
        }
      } finally {
        this._launchingJourney = false;
        this.startBtn.disabled = false;
      }
    });

    if (this.hudScore) {
      this.hudScore.addEventListener('click', () => this.openCareerModal());
    }

    if (this.btnCamCycle) {
      this.btnCamCycle.addEventListener('click', () => {
        this.cameraController.cycleMode();
        this.syncCameraUI();
      });
    }

    if (this.btnCabinToggle) {
      this.btnCabinToggle.addEventListener('click', () => {
        const nextMode = this.cameraController.mode === 'cabin' ? 'chase' : 'cabin';
        this.cameraController.setMode(nextMode);
        this.syncCameraUI();
      });
    }

    if (this.btnSwitchTrain) {
      this.btnSwitchTrain.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = !this.switchTrainDrawer.classList.contains('hidden');
        this.closeAllDrawers();
        if (!wasOpen) {
          this.populateSwitchTrainDrawer();
          this.switchTrainDrawer.classList.remove('hidden');
          this.btnSwitchTrain.classList.add('drawer-open');
          this.syncCameraLookSuppression();
        }
      });
    }

    if (this.switchDrawerClose) {
      this.switchDrawerClose.addEventListener('click', () => this.closeAllDrawers());
    }

    if (this.btnFullRoute) {
      this.btnFullRoute.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = !this.routeDrawer.classList.contains('hidden');
        this.closeAllDrawers();
        if (!wasOpen) {
          this.renderRouteDrawer();
          this.routeDrawer.classList.remove('hidden');
          this.btnFullRoute.setAttribute('aria-expanded', 'true');
          this.syncCameraLookSuppression();
        }
      });
    }

    if (this.routeDrawerClose) {
      this.routeDrawerClose.addEventListener('click', () => this.closeAllDrawers());
    }

    if (this.btnHudSettings) {
      this.btnHudSettings.addEventListener('click', () => this.openPauseMenu('settings'));
    }

    if (this.hudPauseBtn) {
      this.hudPauseBtn.addEventListener('click', () => this.openPauseMenu('main'));
    }

    if (this.resumeBtn) {
      this.resumeBtn.addEventListener('click', () => this.closePauseMenu());
    }

    // Dismiss floating drawers cleanly when tapping canvas
    const simCanvas = document.getElementById('sim-canvas');
    if (simCanvas) {
      simCanvas.addEventListener('pointerdown', () => {
        if (
          !this.routeDrawer.classList.contains('hidden') ||
          !this.switchTrainDrawer.classList.contains('hidden')
        ) {
          this.closeAllDrawers();
        }
      });
    }

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (this.radialOpen) {
          this.closeRadialHotbar();
          return;
        }
        if (!this.routeDrawer.classList.contains('hidden') || !this.switchTrainDrawer.classList.contains('hidden')) {
          this.closeAllDrawers();
          return;
        }
        if (!this.hud.classList.contains('hidden')) {
          if (this.pauseOverlay.classList.contains('hidden')) this.openPauseMenu('main');
          else this.closePauseMenu();
        }
        return;
      }
      if (this.hud.classList.contains('hidden') || !this.pauseOverlay.classList.contains('hidden')) return;

      if (e.code === 'KeyW' || e.code === 'ArrowUp') { this.controller.stepNotch(1); this.syncStatusReadouts(); }
      else if (e.code === 'KeyS' || e.code === 'ArrowDown') { this.controller.stepNotch(-1); this.syncStatusReadouts(); }
      else if (e.code === 'BracketLeft' || e.code === 'KeyQ') { this.controller.setBrakeStage(this.controller.brakeStage - 1); this.syncStatusReadouts(); }
      else if (e.code === 'BracketRight' || e.code === 'KeyA') { this.controller.setBrakeStage(this.controller.brakeStage + 1); this.syncStatusReadouts(); }
      else if (e.code === 'KeyR' && !e.repeat) { this.controller.ensureAudio(); this.controller.setBrakeRelease(true); this.syncStatusReadouts(); }
      else if (e.code === 'KeyP') { this.btnPanto.click(); }
      else if (e.code === 'KeyL') { if (this.btnTrainLights) this.btnTrainLights.click(); }
      else if (e.code === 'Space' && !e.repeat) { e.preventDefault(); this.controller.ensureAudio(); this.controller.startHorn(1); }
      else if (e.code === 'KeyD') { this.toggleDoorSide('both'); }
      else if (e.code === 'KeyE') { this.btnEbrk.click(); }
      else if (e.code === 'KeyC') { this.btnCamCycle.click(); }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.controller.stopHorn();
      else if (e.code === 'KeyR') { this.controller.setBrakeRelease(false); this.syncStatusReadouts(); }
    });

    this.routeManager.onStationArrival = (station) => this.showArrivalBanner(station);
  }

  bindLeftControls() {
    // 1. 3-Position Mechanical Direction Lever (FWD / N / REV)
    if (this.directionLever) {
      const track = this.directionLever.querySelector('.lv-track');
      let draggingDir = false;
      const applyDirFromY = (clientY) => {
        const rect = track.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
        const targetDir = frac < 0.33 ? 1 : frac < 0.67 ? 0 : -1;
        const res = this.controller.setDirection(targetDir);
        if (!res.ok) {
          this.setAdvisory(res.reason);
        } else if (!res.unchanged) {
          const names = { 1: 'FORWARD', 0: 'NEUTRAL', '-1': 'REVERSE' };
          this.setAdvisory(`Direction selector moved to ${names[String(res.reverser)]}.`, 2200);
        }
        this.syncStatusReadouts();
      };

      this.directionLever.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        draggingDir = true;
        try { this.directionLever.setPointerCapture(e.pointerId); } catch (_) {}
        applyDirFromY(e.clientY);
      });
      this.directionLever.addEventListener('pointermove', (e) => {
        if (draggingDir) applyDirFromY(e.clientY);
      });
      const stopDir = () => { draggingDir = false; };
      this.directionLever.addEventListener('pointerup', stopDir);
      this.directionLever.addEventListener('pointercancel', stopDir);
      this.directionLever.addEventListener('lostpointercapture', stopDir);
    }

    // 2. Single SVG Locomotive Horn Button (press/hold to blow realistic horn)
    if (this.btnHorn) {
      const startHornBtn = (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { this.btnHorn.setPointerCapture(e.pointerId); } catch (_) {}
        this.btnHorn.classList.add('active-horn');
        this.controller.ensureAudio();
        this.controller.startHorn(1);
      };
      const stopHornBtn = () => {
        this.btnHorn.classList.remove('active-horn');
        this.controller.stopHorn();
      };
      this.btnHorn.addEventListener('pointerdown', startHornBtn);
      this.btnHorn.addEventListener('pointerup', stopHornBtn);
      this.btnHorn.addEventListener('pointercancel', stopHornBtn);
      this.btnHorn.addEventListener('lostpointercapture', stopHornBtn);
      this.btnHorn.addEventListener('pointerleave', stopHornBtn);
      window.addEventListener('blur', stopHornBtn);
    }

    // 3. Separate Left Door & Right Door (Tap = Toggle Side | Hold >= 260ms = Center Radial Hotbar)
    this.bindDoorButton(this.btnDoorLeft, 'left');
    this.bindDoorButton(this.btnDoorRight, 'right');

    // 4. 25kV Pantograph Control
    if (this.btnPanto) {
      this.btnPanto.addEventListener('click', () => {
        if (!this.controller.requiresPantograph) {
          this.setAdvisory('Diesel / Steam locomotive does not use 25kV OHE pantograph.');
          return;
        }
        const up = this.controller.togglePantograph();
        this.setAdvisory(up ? 'Pantograph raised — 25kV OHE contact arc established.' : 'Pantograph lowered — 25kV traction isolated.');
        this.syncStatusReadouts();
      });
    }

    // 5. Locomotive Headlights & Track Beam Control
    if (this.btnTrainLights) {
      this.btnTrainLights.addEventListener('click', () => {
        const on = this.controller.toggleHeadlight();
        this.setAdvisory(on ? 'Train Lights ON — forward beam active.' : 'Train Lights OFF.', 2200);
        this.syncStatusReadouts();
      });
    }
  }

  toggleDoorSide(side, explicitOpen) {
    const res = this.controller.setDoorSide(side, explicitOpen);
    if (!res.ok) {
      this.setAdvisory(res.reason);
      return;
    }
    if (side === 'left') {
      this.setAdvisory(res.leftDoorsOpen ? 'Left coach doors OPEN.' : 'Left coach doors SHUT.', 2200);
    } else if (side === 'right') {
      this.setAdvisory(res.rightDoorsOpen ? 'Right coach doors OPEN.' : 'Right coach doors SHUT.', 2200);
    } else {
      this.setAdvisory(res.doorsOpen ? 'All coach doors OPEN.' : 'All coach doors CLOSED and locked.', 2200);
    }
    this.syncStatusReadouts();
  }

  bindDoorButton(btn, side) {
    if (!btn) return;
    let holdTimer = null;
    let holdTriggered = false;
    let activePointerId = null;
    let startX = 0;
    let startY = 0;
    let maxMove = 0;

    const cleanup = () => {
      clearTimeout(holdTimer);
      holdTimer = null;
      activePointerId = null;
      btn.classList.remove('radial-holding');
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePointerId = e.pointerId;
      holdTriggered = false;
      startX = e.clientX;
      startY = e.clientY;
      maxMove = 0;
      btn.classList.add('radial-holding');

      holdTimer = setTimeout(() => {
        if (activePointerId === null) return;
        holdTriggered = true;
        btn.classList.remove('radial-holding');
        this.openRadialHotbar({ startX, startY });
      }, 260);
    });

    const onWindowMove = (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (dist > maxMove) maxMove = dist;
      if (holdTriggered && this.radialOpen) {
        const rect = this.radialWheel.getBoundingClientRect();
        const wheelRadius = Math.max(rect.width, rect.height) * 0.56;
        const centerDist = Math.hypot(
          e.clientX - (rect.left + rect.width * 0.5),
          e.clientY - (rect.top + rect.height * 0.5)
        );
        if (centerDist <= wheelRadius) {
          this.highlightRadialAt(e.clientX, e.clientY);
        } else {
          this.clearRadialHighlight();
        }
      }
    };

    const onWindowUp = (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const wasHold = holdTriggered;
      const moved = maxMove;
      cleanup();
      if (!wasHold) {
        this.toggleDoorSide(side);
        return;
      }
      if (this.radialOpen && moved >= 44) {
        const rect = this.radialWheel.getBoundingClientRect();
        const wheelRadius = Math.max(rect.width, rect.height) * 0.60;
        const hit = this.getRadialTargetAt(e.clientX, e.clientY);
        if (hit.distFromCenter <= wheelRadius) {
          if (hit.distFromCenter >= 34 && hit.action) {
            this.applyRadialDoorAction(hit.action);
          }
          this.closeRadialHotbar();
        }
      }
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', (e) => {
      if (activePointerId !== null && e.pointerId === activePointerId) cleanup();
    });
  }

  openRadialHotbar(origin = null) {
    this.closeAllDrawers();
    this.radialOpen = true;
    this.radialHoldOrigin = origin;
    this.clearRadialHighlight();
    this.doorRadialHotbar.classList.remove('hidden');
    this.doorRadialHotbar.setAttribute('aria-hidden', 'false');
    this.syncCameraLookSuppression();
  }

  closeRadialHotbar() {
    this.radialOpen = false;
    this.radialHoldOrigin = null;
    this.clearRadialHighlight();
    this.doorRadialHotbar.classList.add('hidden');
    this.doorRadialHotbar.setAttribute('aria-hidden', 'true');
    this.syncCameraLookSuppression();
  }

  clearRadialHighlight() {
    this.radialWedges.forEach((w) => w.classList.remove('active-slice'));
    this.radialOpts.forEach((o) => o.classList.remove('active-slice'));
    if (this.radialCancelHub) this.radialCancelHub.classList.remove('active-slice');
  }

  getRadialTargetAt(clientX, clientY) {
    const rect = this.radialWheel.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const distFromCenter = Math.hypot(dx, dy);

    if (distFromCenter < 34) {
      return { wedge: 'cancel', action: 'cancel', distFromCenter };
    }
    if (Math.abs(dy) >= Math.abs(dx)) {
      return dy < 0
        ? { wedge: 'up', action: 'close-both', distFromCenter }
        : { wedge: 'down', action: 'open-both', distFromCenter };
    }
    return dx > 0
      ? { wedge: 'right', action: 'open-right', distFromCenter }
      : { wedge: 'left', action: 'open-left', distFromCenter };
  }

  highlightRadialAt(clientX, clientY) {
    this.clearRadialHighlight();
    const hit = this.getRadialTargetAt(clientX, clientY);
    if (hit.wedge === 'cancel') {
      if (this.radialCancelHub) this.radialCancelHub.classList.add('active-slice');
      return hit;
    }
    const wedgeEl = this.radialWedges.find((w) => w.dataset.wedge === hit.wedge);
    const optEl = this.radialOpts.find((o) => o.dataset.action === hit.action);
    if (wedgeEl) wedgeEl.classList.add('active-slice');
    if (optEl) optEl.classList.add('active-slice');
    return hit;
  }

  applyRadialDoorAction(action) {
    if (action === 'close-both') this.toggleDoorSide('both', false);
    else if (action === 'open-both') this.toggleDoorSide('both', true);
    else if (action === 'open-left') this.toggleDoorSide('left', true);
    else if (action === 'open-right') this.toggleDoorSide('right', true);
  }

  bindRadialHotbar() {
    if (!this.doorRadialHotbar) return;

    this.radialOpts.forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        this.applyRadialDoorAction(opt.dataset.action);
        this.closeRadialHotbar();
      });
    });

    const wedgeToAction = {
      up: 'close-both',
      right: 'open-right',
      down: 'open-both',
      left: 'open-left'
    };

    this.radialWedges.forEach((w) => {
      w.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = wedgeToAction[w.dataset.wedge];
        if (act) this.applyRadialDoorAction(act);
        this.closeRadialHotbar();
      });
    });

    if (this.radialCancelHub) {
      this.radialCancelHub.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeRadialHotbar();
      });
    }

    if (this.radialBackdrop) {
      this.radialBackdrop.addEventListener('click', () => this.closeRadialHotbar());
    }
  }

  bindRightControls() {
    // 1. Dedicated Release Brake Button (Tap = -25% step release, Hold = smooth continuous bleed)
    if (this.btnReleaseBrake) {
      const startRel = (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { this.btnReleaseBrake.setPointerCapture(e.pointerId); } catch (_) {}
        this.controller.ensureAudio();
        const res = this.controller.setBrakeRelease(true);
        if (res && res.emergencyBlocked) {
          this.setAdvisory('Emergency brake active — release Emergency Brake first.', 2400);
        }
        this.syncStatusReadouts();
      };
      const endRel = () => {
        this.controller.setBrakeRelease(false);
        this.syncStatusReadouts();
      };
      this.btnReleaseBrake.addEventListener('pointerdown', startRel);
      this.btnReleaseBrake.addEventListener('pointerup', endRel);
      this.btnReleaseBrake.addEventListener('pointercancel', endRel);
      this.btnReleaseBrake.addEventListener('lostpointercapture', endRel);
      window.addEventListener('blur', endRel);
    }

    // 2. RED HOLD TO DEPART Button (5s continuous hold + circular progress ring + brake bleed)
    if (this.btnDepart) {
      const startHold = (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { this.btnDepart.setPointerCapture(e.pointerId); } catch (_) {}
        this.controller.ensureAudio();
        this.controller.setDepartureHold(true);
      };
      const endHold = () => {
        this.controller.setDepartureHold(false);
      };
      this.btnDepart.addEventListener('pointerdown', startHold);
      this.btnDepart.addEventListener('pointerup', endHold);
      this.btnDepart.addEventListener('pointercancel', endHold);
      this.btnDepart.addEventListener('lostpointercapture', endHold);
    }

    // 3. Emergency Brake
    if (this.btnEbrk) {
      this.btnEbrk.addEventListener('click', () => {
        const active = this.controller.toggleEmergencyBrake();
        this.btnEbrk.classList.toggle('active-ebrk', active);
        this.hudEbrkPill.classList.toggle('on', active);
        this.setAdvisory(
          active ? 'EMERGENCY BRAKE APPLIED — Tap Emergency Brake again to release.' : 'Emergency brake released.'
        );
        this.syncStatusReadouts();
      });
    }

    // 4. 5-Position Throttle Lever
    if (this.throttleLever) {
      let draggingThrottle = false;
      const track = this.throttleLever.querySelector('.lv-track');
      const applyThrottleY = (clientY) => {
        const rect = track.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
        const pos = Math.round((1 - frac) * 4);
        this.controller.setThrottlePos(pos);
        this.syncStatusReadouts();
      };
      this.throttleLever.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        draggingThrottle = true;
        try { this.throttleLever.setPointerCapture(e.pointerId); } catch (_) {}
        applyThrottleY(e.clientY);
      });
      this.throttleLever.addEventListener('pointermove', (e) => {
        if (draggingThrottle) applyThrottleY(e.clientY);
      });
      const stopThrottle = () => { draggingThrottle = false; };
      this.throttleLever.addEventListener('pointerup', stopThrottle);
      this.throttleLever.addEventListener('pointercancel', stopThrottle);
      this.throttleLever.addEventListener('lostpointercapture', stopThrottle);
    }

    // 5. 3-Position Service Brake Lever (N / MNT / INC)
    if (this.brakeLever) {
      let draggingBrake = false;
      const track = this.brakeLever.querySelector('.lv-track');
      const applyBrakeY = (clientY) => {
        const rect = track.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
        const stage = Math.round(frac * 2);
        this.controller.setBrakeStage(stage);
        this.syncStatusReadouts();
      };
      this.brakeLever.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        draggingBrake = true;
        try { this.brakeLever.setPointerCapture(e.pointerId); } catch (_) {}
        applyBrakeY(e.clientY);
      });
      this.brakeLever.addEventListener('pointermove', (e) => {
        if (draggingBrake) applyBrakeY(e.clientY);
      });
      const stopBrake = () => { draggingBrake = false; };
      this.brakeLever.addEventListener('pointerup', stopBrake);
      this.brakeLever.addEventListener('pointercancel', stopBrake);
      this.brakeLever.addEventListener('lostpointercapture', stopBrake);
    }
  }

  drawSpeedometerDial(speedKmh, limitKmh) {
    const g = this.dialCtx;
    const c = 110;
    const r = 94;
    const maxDial = limitKmh > 130 ? 180 : limitKmh > 110 ? 140 : 120;
    const ang = (v) => Math.PI * 0.75 + Math.max(0, Math.min(1.03, v / maxDial)) * Math.PI * 1.5;

    g.clearRect(0, 0, 220, 220);

    // Outer bezel
    g.beginPath();
    g.arc(c, c, r + 9, 0, Math.PI * 2);
    g.fillStyle = '#090f17';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(255, 255, 255, 0.20)';
    g.stroke();

    // Base track arc
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.strokeStyle = '#1f2937';
    g.beginPath();
    g.arc(c, c, r - 9, ang(0), ang(maxDial));
    g.stroke();

    // Active speed arc
    if (speedKmh > 0.3) {
      g.strokeStyle = speedKmh > limitKmh ? '#ef4444' : '#2bd66a';
      g.beginPath();
      g.arc(c, c, r - 9, ang(0), ang(speedKmh));
      g.stroke();
    }

    // Speed limit marker tick
    const limAngle = ang(limitKmh);
    g.strokeStyle = '#ff3b30';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(c + Math.cos(limAngle) * (r - 17), c + Math.sin(limAngle) * (r - 17));
    g.lineTo(c + Math.cos(limAngle) * (r - 1), c + Math.sin(limAngle) * (r - 1));
    g.stroke();

    // Scale numerals
    g.fillStyle = '#cbd5e1';
    g.font = '700 12px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const step = maxDial >= 180 ? 30 : 20;
    for (let v = 0; v <= maxDial; v += step) {
      const a = ang(v);
      g.fillText(String(v), c + Math.cos(a) * (r - 29), c + Math.sin(a) * (r - 29));
    }

    // Smooth analog needle
    const needleAngle = ang(speedKmh);
    g.save();
    g.strokeStyle = speedKmh > limitKmh ? '#ff5247' : '#f5c518';
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(c - Math.cos(needleAngle) * 14, c - Math.sin(needleAngle) * 14);
    g.lineTo(c + Math.cos(needleAngle) * (r - 20), c + Math.sin(needleAngle) * (r - 20));
    g.stroke();
    g.restore();

    // Center dark badge behind digital speed readout
    g.beginPath();
    g.arc(c, c, 38, 0, Math.PI * 2);
    g.fillStyle = 'rgba(10, 16, 24, 0.94)';
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    g.stroke();

    g.fillStyle = '#ffffff';
    g.font = '800 34px "JetBrains Mono", monospace';
    g.fillText(String(Math.round(speedKmh)), c, c - 4);
    g.font = '700 10px "Plus Jakarta Sans", sans-serif';
    g.fillStyle = '#94a3b8';
    g.fillText('km/h', c, c + 20);
  }

  updateTripleMeters(dt, limitKmh) {
    const c = this.controller;
    const targetSpeed = Math.abs(c.speedKmh);
    const targetBrake = Math.max(0, Math.min(100, c.brakePct));
    const targetPower = Math.max(0, Math.min(100, Math.round((c.powerLevel || 0) * 100)));

    const alpha = Math.min(1, dt * 14);
    this.displaySpeed += (targetSpeed - this.displaySpeed) * alpha;
    this.displayBrakePct += (targetBrake - this.displayBrakePct) * alpha;
    this.displayPowerPct += (targetPower - this.displayPowerPct) * alpha;

    // 1. Brake Meter
    if (this.brakeArcVal) {
      this.brakeArcVal.style.strokeDashoffset = (100 - this.displayBrakePct).toFixed(1);
    }
    if (this.brakeNeedle) {
      const deg = -125 + (this.displayBrakePct / 100) * 250;
      this.brakeNeedle.setAttribute('transform', `rotate(${deg.toFixed(1)} 55 54)`);
    }
    if (this.valBrakeMeter) this.valBrakeMeter.textContent = `${Math.round(targetBrake)}%`;
    if (this.tagBrakeMeter) {
      const bMeta = BRAKE_STAGES[c.brakeStage] || BRAKE_STAGES[0];
      this.tagBrakeMeter.textContent = c.emergencyBrake
        ? 'EMG STOP'
        : c.releaseBrakeActive
          ? 'REL BLEED'
          : c.departureBrakeBleed > 0.02
            ? 'BLEEDING'
            : `BRK ${bMeta.short}`;
    }

    // 2. Speed Meter
    this.drawSpeedometerDial(this.displaySpeed, limitKmh);

    // 3. Power Meter
    if (this.powerArcVal) {
      this.powerArcVal.style.strokeDashoffset = (100 - this.displayPowerPct).toFixed(1);
    }
    if (this.powerNeedle) {
      const deg = -125 + (this.displayPowerPct / 100) * 250;
      this.powerNeedle.setAttribute('transform', `rotate(${deg.toFixed(1)} 55 54)`);
    }
    if (this.valPowerMeter) this.valPowerMeter.textContent = `${Math.round(targetPower)}%`;
    if (this.tagPowerMeter) {
      if (c.requiresPantograph && !c.pantographUp) this.tagPowerMeter.textContent = '25kV OFF';
      else if (c.reverser === 0) this.tagPowerMeter.textContent = 'NEUTRAL';
      else if (targetPower > 2) this.tagPowerMeter.textContent = 'TRACT ON';
      else this.tagPowerMeter.textContent = c.requiresPantograph ? '25kV IDLE' : 'ENG IDLE';
    }
  }

  syncStatusReadouts() {
    const c = this.controller;

    // Throttle Lever
    const tPos = Math.max(0, Math.min(4, c.throttlePos ?? 2));
    const tMeta = THROTTLE_POSITIONS[tPos] || THROTTLE_POSITIONS[2];
    const pwrPct = Math.round((c.powerLevel || 0) * 100);
    if (this.throttleKnob) {
      this.throttleKnob.style.top = `${10 + ((4 - tPos) / 4) * 80}%`;
    }
    if (this.lvThrottleLabel) {
      this.lvThrottleLabel.textContent = pwrPct > 2 && tPos >= 2 ? `${tMeta.short} ${pwrPct}%` : tMeta.short;
      this.lvThrottleLabel.className = `lv-lab ${tPos >= 3 || pwrPct > 2 ? 'p' : tPos <= 1 ? 'b' : ''}`;
    }

    // 3-Position Brake Lever (N / MNT / INC) + Release Brake Button
    const bStage = Math.max(0, Math.min(2, c.brakeStage ?? 0));
    const bMeta = BRAKE_STAGES[bStage] || BRAKE_STAGES[0];
    const brakePct = c.brakePct;
    if (this.brakeKnob) {
      this.brakeKnob.style.top = `${c.emergencyBrake ? 86 : 14 + (bStage / 2) * 72}%`;
    }
    if (this.lvBrakeLabel) {
      this.lvBrakeLabel.textContent = c.emergencyBrake ? 'EMG 100%' : `${bMeta.short} ${brakePct}%`;
      this.lvBrakeLabel.className = `lv-lab ${c.emergencyBrake || brakePct > 0 ? 'b' : 'p'}`;
    }
    if (this.btnReleaseBrake) {
      this.btnReleaseBrake.classList.toggle('releasing', Boolean(c.releaseBrakeActive));
      this.btnReleaseBrake.classList.toggle('is-empty', !c.emergencyBrake && brakePct <= 0);
    }

    // 3-Position Direction Lever
    const dirMap = { '1': { top: '14%', label: 'FWD', cls: 'p' }, '0': { top: '50%', label: 'NEUT', cls: '' }, '-1': { top: '86%', label: 'REV', cls: 'b' } };
    const dMeta = dirMap[String(c.reverser)] || dirMap['1'];
    if (this.dirKnob) this.dirKnob.style.top = dMeta.top;
    if (this.lvDirLabel) {
      this.lvDirLabel.textContent = dMeta.label;
      this.lvDirLabel.className = `lv-lab ${dMeta.cls}`;
    }

    // Emergency Brake Pills
    if (this.btnEbrk) this.btnEbrk.classList.toggle('active-ebrk', Boolean(c.emergencyBrake));
    if (this.hudEbrkPill) this.hudEbrkPill.classList.toggle('on', Boolean(c.emergencyBrake));

    // Pantograph Switch
    if (this.btnPanto) {
      if (c.requiresPantograph) {
        this.btnPanto.classList.toggle('active', c.pantographUp);
        this.btnPanto.classList.toggle('panto-warn', !c.pantographUp);
        if (this.lblPantoTitle) this.lblPantoTitle.textContent = 'PANTOGRAPH';
        if (this.lblPantoState) this.lblPantoState.textContent = c.pantographUp ? '25kV UP' : 'RAISE 25kV';
      } else {
        this.btnPanto.classList.add('active');
        this.btnPanto.classList.remove('panto-warn');
        if (this.lblPantoTitle) this.lblPantoTitle.textContent = c.trainSoundKind === 'steam' ? 'BOILER' : 'TRACTION';
        if (this.lblPantoState) this.lblPantoState.textContent = c.trainSoundKind === 'steam' ? 'STEAM ON' : 'DIESEL ON';
      }
    }

    // Train Headlights Switch
    if (this.btnTrainLights) {
      const lightsOn = Boolean(c.headlightOn);
      this.btnTrainLights.classList.toggle('active', lightsOn);
      this.btnTrainLights.classList.toggle('lights-on', lightsOn);
      if (this.lblTrainLights) this.lblTrainLights.textContent = lightsOn ? 'BEAM ON' : 'OFF';
    }

    // Left / Right Door Switches
    if (this.btnDoorLeft) this.btnDoorLeft.classList.toggle('door-open', Boolean(c.leftDoorsOpen));
    if (this.lblDoorLeft) this.lblDoorLeft.textContent = c.leftDoorsOpen ? 'OPEN' : 'SHUT';
    if (this.btnDoorRight) this.btnDoorRight.classList.toggle('door-open', Boolean(c.rightDoorsOpen));
    if (this.lblDoorRight) this.lblDoorRight.textContent = c.rightDoorsOpen ? 'OPEN' : 'SHUT';
  }

  showArrivalBanner(station) {
    const stations = this.routeManager.stations;
    const terminus = stations[stations.length - 1];
    this.arrivalStationName.textContent = `${station.name.toUpperCase()} (${station.code})`;
    this.arrivalSubtext.textContent =
      terminus && station.code === terminus.code
        ? `Terminus Reached — ${station.name}`
        : 'Platform Stop — Operate Left / Right Doors for passenger boarding';
    this.controller.playArrivalChime();
    this.arrivalBanner.classList.remove('hidden');

    clearTimeout(this.arrivalTimer);
    this.arrivalTimer = setTimeout(() => {
      this.arrivalBanner.classList.add('hidden');
    }, 4200);
  }

  update(routeTelemetry, upcomingSignal, elapsedTime = 0, departureState = null, overspeedInfo = null) {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastGaugeTs) / 1000));
    this.lastGaugeTs = now;
    this.lastTelemetry = routeTelemetry;

    const limitKmh = overspeedInfo?.limit || this.controller.maxSpeedKmh || 110;
    this.updateTripleMeters(dt, limitKmh);
    if (this.hudLimitBadge) {
      this.hudLimitBadge.textContent = String(Math.round(limitKmh));
    }
    this.syncStatusReadouts();

    // Top-Left Railway Signal Mast Indicator
    if (upcomingSignal) {
      const st = upcomingSignal.state;
      this.sigLampR.classList.toggle('active', st === 'RED');
      this.sigLampY.classList.toggle('active', st === 'YELLOW');
      this.sigLampG.classList.toggle('active', st === 'GREEN');

      this.hudSigState.textContent =
        st === 'GREEN' ? 'Proceed (GREEN)' : st === 'YELLOW' ? 'Caution (YELLOW)' : 'STOP (RED)';
      this.hudSigState.className = st.toLowerCase();
      this.hudSigDist.textContent =
        upcomingSignal.distanceMeters >= 1000
          ? `${(upcomingSignal.distanceMeters / 1000).toFixed(2)} km`
          : `${upcomingSignal.distanceMeters} m`;
    }

    // Station dispatch countdown: mirrors the same departure timer that clears the starter to GREEN.
    if (this.hudDispatchTimer) {
      const showDispatch = Boolean(departureState?.stoppedAtStation && !departureState?.cleared);
      this.hudDispatchTimer.classList.toggle('hidden', !showDispatch);
      this.hudDispatchTimer.classList.toggle('gate-open', Boolean(departureState?.gateOpen));
      if (showDispatch) {
        const seconds = Math.max(0, Math.ceil(Number(departureState.remainingSec) || 0));
        const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
        const ss = String(seconds % 60).padStart(2, '0');
        this.hudDispatchTimer.textContent = `${departureState.gateOpen ? 'GATE OPEN' : 'DISPATCH'} ${mm}:${ss}`;
      }
    }

    // Status Tag & Live Clock
    if (this.hudClockText && overspeedInfo?.clockStr) {
      this.hudClockText.textContent = overspeedInfo.clockStr;
    }
    if (overspeedInfo?.derailed) {
      this.hudStatusTag.textContent = 'DERAILED';
      this.hudStatusTag.className = 'warn';
    } else if (overspeedInfo?.active) {
      this.hudStatusTag.textContent = 'OVERSPEED';
      this.hudStatusTag.className = 'warn';
    } else if (this.controller.doorsOpen) {
      this.hudStatusTag.textContent = 'DOORS OPEN';
      this.hudStatusTag.className = 'warn';
    } else if (this.controller.requiresPantograph && !this.controller.pantographUp) {
      this.hudStatusTag.textContent = '25kV OFF';
      this.hudStatusTag.className = 'warn';
    } else if (departureState && departureState.atStation && !departureState.cleared) {
      this.hudStatusTag.textContent = 'WAIT DEPART';
      this.hudStatusTag.className = 'warn';
    } else {
      this.hudStatusTag.textContent = 'ON TIME';
      this.hudStatusTag.className = 'ok';
    }

    // Upcoming Speed Limit Lookahead Chip
    if (this.hudNextLimit) {
      const nextLim = overspeedInfo?.nextLimitKmh;
      const nextDist = overspeedInfo?.nextLimitDistM;
      if (nextLim && nextDist !== null && nextDist !== undefined && nextDist <= 2800) {
        this.hudNextLimit.textContent = `NEXT ${Math.round(nextLim)} km/h • ${Math.round(nextDist)} m`;
        this.hudNextLimit.classList.remove('hidden');
      } else {
        this.hudNextLimit.classList.add('hidden');
      }
    }

    // Top-Right Compact Route Tab Brief
    if (this.hudNextBrief && routeTelemetry?.nextStation) {
      this.hudNextBrief.textContent = `${routeTelemetry.nextStation.code} • ${routeTelemetry.distToNextKm.toFixed(1)} km`;
    }

    // Live refresh of expandable route drawer if open
    if (this.routeDrawer && !this.routeDrawer.classList.contains('hidden') && now - this.lastRouteDrawerRefresh > 400) {
      this.lastRouteDrawerRefresh = now;
      this.renderRouteDrawer(routeTelemetry);
    }

    // RED Hold to Depart Button + Circular SVG Ring
    if (this.btnDepart) {
      this.btnDepart.classList.remove('ready', 'holding', 'blocked', 'cleared');
      if (departureState && departureState.atStation) {
        if (departureState.cleared) {
          this.btnDepart.classList.add('cleared');
          if (this.departRingArc) this.departRingArc.style.strokeDashoffset = '0';
          if (this.departTitle) this.departTitle.textContent = 'DEPART CLEARED';
          if (this.departSub) this.departSub.textContent = 'Release brake & notch UP';
        } else if (departureState.holding) {
          this.btnDepart.classList.add('holding');
          const pct = Math.max(0, Math.min(100, (departureState.progress || 0) * 100));
          if (this.departRingArc) this.departRingArc.style.strokeDashoffset = String(100 - pct);
          if (departureState.gateOpen && departureState.blocker) {
            if (this.departTitle) this.departTitle.textContent = 'DISPATCH PAUSED';
            if (this.departSub) this.departSub.textContent = departureState.blocker;
          } else if (departureState.gateOpen) {
            if (this.departTitle) this.departTitle.textContent = `DISPATCH ${departureState.remainingSec}s`;
            if (this.departSub) this.departSub.textContent = 'Platform ready • Starter signal RED';
          } else {
            if (this.departTitle) this.departTitle.textContent = `PREPARING ${departureState.remainingSec}s`;
            if (this.departSub) this.departSub.textContent = 'Station departure checks';
          }
        } else if (departureState.blocker && !departureState.blocker.startsWith('Hold 5s')) {
          this.btnDepart.classList.add('blocked');
          if (this.departRingArc) this.departRingArc.style.strokeDashoffset = '100';
          if (this.departTitle) this.departTitle.textContent = 'DEPART BLOCKED';
          if (this.departSub) this.departSub.textContent = departureState.blocker;
        } else {
          this.btnDepart.classList.add('ready');
          if (this.departRingArc) this.departRingArc.style.strokeDashoffset = '100';
          if (this.departTitle) this.departTitle.textContent = 'HOLD TO DEPART';
          if (this.departSub) this.departSub.textContent = 'Stop, close doors & await dispatch';
        }
      } else {
        this.btnDepart.classList.add('cleared');
        if (this.departRingArc) this.departRingArc.style.strokeDashoffset = '100';
        if (this.departTitle) this.departTitle.textContent = 'LINE CLEAR';
        if (this.departSub) this.departSub.textContent = 'Mainline run';
      }
    }

    // Overspeed Countdown Pill
    if (this.hudOverspeedPill) {
      if (overspeedInfo?.derailed) {
        this.hudOverspeedPill.classList.remove('hidden');
        this.hudOverspeedPill.textContent = 'DERAILED';
      } else if (overspeedInfo?.active) {
        this.hudOverspeedPill.classList.remove('hidden');
        this.hudOverspeedPill.textContent = `OVERSPEED ${overspeedInfo.countdown.toFixed(1)}s`;
      } else {
        this.hudOverspeedPill.classList.add('hidden');
      }
    }

    // Advisory Banner
    if (this.cabAdvisoryBanner) {
      const highAlert = Boolean(
        overspeedInfo?.active ||
        overspeedInfo?.derailed ||
        overspeedInfo?.crossingWarning ||
        (upcomingSignal && upcomingSignal.state === 'RED' && upcomingSignal.distanceMeters < 450)
      );
      this.cabAdvisoryBanner.classList.toggle('alert', highAlert);
      this.cabAdvisoryBanner.classList.toggle('hidden', !this.showSpeedAlerts && !highAlert);
    }

    if (now > this.customAdvisoryUntil && routeTelemetry.approachStage) {
      this.cabAdvisoryText.textContent = routeTelemetry.approachStage.label;
    }

    // XP Counter Sync
    const careerXp = this.career ? this.career.profile.xp : Math.round(routeTelemetry.traveledKm * 25);
    if (this.hudXpText) this.hudXpText.textContent = `${careerXp} XP`;
    if (this.menuXpVal) this.menuXpVal.textContent = `${careerXp} XP`;
  }
}
