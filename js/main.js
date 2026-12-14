import * as THREE from 'three';
import { makeAtlas } from './signs.js';
import { RouteManager } from './route.js';
import { EnvironmentManager } from './environment.js';
import { StationManager } from './station.js';
import { Train } from './train.js';
import { VandeBharatTrain } from './vande-model.js';
import { buildSpec } from './consist.js';
import { TrainController } from './train-controls.js';
import { CameraController } from './camera.js';
import { FullscreenManager } from './fullscreen.js';
import { SettingsManager } from './settings.js';
import { UIManager } from './ui.js';
import { CareerManager } from './career.js';
import { configureGLBLoading } from './glb-models.js';

const OVERSPEED_GRACE_SEC = 5.0;

function waitFrames(count = 1) {
  return new Promise((resolve) => {
    let left = Math.max(1, count);
    const step = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function waitMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class IndianLocomotiveSimulator {
  constructor() {
    this.qualityLevels = ['medium', 'high', 'low'];
    this.isPaused = false;
    this.elapsedTime = 0;
    this.isReady = false;

    // Enforcement & safety telemetry
    this.overspeedActive = false;
    this.overspeedCountdown = OVERSPEED_GRACE_SEC;
    this.overspeedBeepCooldown = 0;
    this.isDerailed = false;
    this.derailSettleTimer = 0;
    this.derailReason = '';
    this.lastTrackedSignal = null;
    this.lastSignalCheckFrontS = null;
    this.passedSignalIds = new Set();
    this.cautionWarnedSigId = null;
    this.honkedCrossings = new Set();
    this.penalizedCrossings = new Set();
    this.warnedCrossingId = null;
    this.announcedZoneKey = null;

    // 3D Vande Bharat loading runner state (reuses single WebGLRenderer via scissor)
    this.loadingProgress = 0;
    this.loadingRunner = null;
    this.loading3dStageEl = null;

    // Menu showcase state using real environment.js countryside spot (never alters gameplay routes/stations)
    this.menuShowcaseS = 1400;
    this.isJourneyLaunching = false;
    this._menuTargetLook = new THREE.Vector3();
    // Fresh random in-game loading/menu scene angle each launch (front/three-quarter train view).
    this.menuOrbitAngle = [0.42, 0.48, 0.52, 0.56, 0.60][Math.floor(Math.random() * 5)];
    this.safeDriveRewardTimer = 0;
    this.animate = this.animate.bind(this);
  }

  initLoadingRunnerScene() {
    if (this.loadingRunner) return;
    const miniScene = new THREE.Scene();
    const miniCamera = new THREE.PerspectiveCamera(11.5, 6.4, 1, 260);
    miniCamera.position.set(16, 4.4, 62);
    miniCamera.lookAt(16, 2.35, 0);

    const sun = new THREE.DirectionalLight(0xfff4dd, 2.2);
    sun.position.set(18, 28, 34);
    miniScene.add(sun);
    const fill = new THREE.HemisphereLight(0xcbe8ff, 0x2a3444, 1.35);
    miniScene.add(fill);

    // Sleek straight track bed + OHE catenary wire along X axis
    const railMat = new THREE.MeshStandardMaterial({ color: 0xb6c2cf, metalness: 0.72, roughness: 0.28 });
    const sleeperMat = new THREE.MeshLambertMaterial({ color: 0x525d6b });
    const ballastMat = new THREE.MeshLambertMaterial({ color: 0x3b4048 });
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(170, 0.22, 3.6), ballastMat);
    ballast.position.set(8, 0.05, 0);
    miniScene.add(ballast);
    [-0.84, 0.84].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(170, 0.14, 0.08), railMat);
      rail.position.set(8, 0.23, rz);
      miniScene.add(rail);
    });
    for (let sx = -76; sx <= 92; sx += 1.8) {
      const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 2.6), sleeperMat);
      sleeper.position.set(sx, 0.16, 0);
      miniScene.add(sleeper);
    }
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 170, 6),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    wire.rotation.z = Math.PI / 2;
    wire.position.set(8, 6.56, 0);
    miniScene.add(wire);

    const runnerRoot = new THREE.Group();
    runnerRoot.rotation.y = -Math.PI / 2; // Align -Z nose toward +X (left -> right across bar)
    const miniTrain = new VandeBharatTrain(runnerRoot, buildSpec('vande'), 4);
    miniTrain.setPantoLift(1);
    miniTrain.place(
      { cx: () => 0, curv: () => 0, slope: () => 0, y: () => 0, roll: () => 0 },
      0,
      1,
      () => 0,
      0
    );
    miniTrain.group.position.y = 0.26;
    miniScene.add(runnerRoot);

    this.loading3dStageEl = document.getElementById('loading-3d-stage');
    this.loadingRunner = { scene: miniScene, camera: miniCamera, root: runnerRoot, train: miniTrain };
  }

  findCountrysideShowcaseS() {
    const R = this.routeManager;
    if (!R) return 1400;
    const maxS = Math.min(48000, (R.totalRouteM || 60000) - 900);
    const crossings = this.environment?.levelCrossings;
    const flyovers = this.environment?.flyoverMeshes;
    let fallbackS = 1400;
    let foundFallback = false;

    for (let s = 700; s < maxS; s += 200) {
      if (R.getStationNear(s, 380)) continue;
      if (R.getBridgeAt(s, 220)) continue;
      if (R.getTunnelAt(s, 260)) continue;
      if (Math.abs(R.curv(s)) > 0.0008) continue;
      if (crossings && crossings.some((lc) => Math.abs(lc.s - s) < 180)) continue;
      if (flyovers && flyovers.some((f) => Math.abs((f.userData?.s || 0) - s) < 220)) continue;
      if (!foundFallback) {
        fallbackS = s;
        foundFallback = true;
      }
      if (R.getUrbanFactor(s) <= 0.22) {
        return s;
      }
    }
    return fallbackS;
  }

  applyMenuShowcaseVisibility(active) {
    if (this.stationManager && this.stationManager.stationsGroup) {
      this.stationManager.stationsGroup.visible = !active;
    }
    if (active && this.environment && this.environment.aiTrains) {
      for (let i = 0; i < this.environment.aiTrains.length; i++) {
        const ai = this.environment.aiTrains[i];
        if (ai?.train?.group) ai.train.group.visible = false;
      }
    }
  }

  renderLoadingRunner3D(progressPct = 0) {
    if (!this.loadingRunner || !this.renderer) return;
    if (!this.loading3dStageEl) this.loading3dStageEl = document.getElementById('loading-3d-stage');
    if (!this.loading3dStageEl) return;

    const rect = this.loading3dStageEl.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 20) return;

    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    const x = Math.floor(rect.left);
    const yBottom = Math.floor(window.innerHeight - rect.bottom);

    const frac = Math.max(0, Math.min(1, progressPct / 100));
    this.loadingRunner.root.position.x = -10 + frac * 62;
    this.loadingRunner.camera.aspect = w / h;
    this.loadingRunner.camera.updateProjectionMatrix();

    const prevAutoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    this.renderer.setViewport(x, yBottom, w, h);
    this.renderer.setScissor(x, yBottom, w, h);
    this.renderer.setScissorTest(true);
    this.renderer.clearDepth();
    this.renderer.render(this.loadingRunner.scene, this.loadingRunner.camera);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    this.renderer.autoClear = prevAutoClear;
  }

  async init(onProgress = null) {
    const report = async (pct, status) => {
      this.loadingProgress = pct;
      if (typeof onProgress === 'function') onProgress(pct, status);
      await waitFrames(1);
    };

    await report(10, 'Initializing Game Engine...');
    this.settingsManager = new SettingsManager();
    this.careerManager = new CareerManager();
    const initialSettings = this.settingsManager.getAll();

    this.canvas = document.getElementById('sim-canvas');
    this.isTouch = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.38;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = initialSettings.realtimeShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Initialize the format decoders against the actual renderer before any
    // rolling-stock GLB requests are started.
    await configureGLBLoading(this.renderer).catch((error) => {
      // Keep the simulator bootable with its existing procedural rolling-stock fallback.
      console.error('[LocoPilot] GLB decoder initialization failed; procedural vehicles remain available.', error);
    });

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.3,
      6500
    );
    this.scene.add(this.camera);
    this.initLoadingRunnerScene();

    // Original Indian Railways sign/decal atlas from signs.js
    this.atlas = makeAtlas();

    await report(30, 'Initializing Route & Station Network...');
    this.routeManager = new RouteManager('dli-gkp');

    // Automatically select a valid corridor from the project's existing route
    // catalog on each fresh boot. No new station sequence or route geometry is
    // fabricated; the catalog remains the single source of truth.
    const routeCatalog = this.routeManager.getRoutesCatalog();
    if (Array.isArray(routeCatalog) && routeCatalog.length > 0) {
      const selectedRoute = routeCatalog[Math.floor(Math.random() * routeCatalog.length)];
      if (selectedRoute && selectedRoute.id) this.routeManager.setRoute(selectedRoute.id);
    }

    await report(50, 'Building Route Environment & Stations...');
    this.environment = new EnvironmentManager(this.scene, this.camera, this.renderer, this.routeManager, this.atlas, initialSettings);
    this.stationManager = new StationManager(this.scene, this.routeManager, this.atlas);
    this.menuShowcaseS = this.findCountrysideShowcaseS();

    await report(72, 'Preparing Locomotive & Consists...');
    const recommendedTrainType = this.routeManager.getActiveRoute()?.recommendedTrain || 'express';
    this.train = new Train(this.scene, this.atlas, this.routeManager, recommendedTrainType);
    this.train.s = this.menuShowcaseS;
    this.train.bharatTrain.place(this.routeManager, this.train.s, 1, () => 0, 0);
    if (typeof this.train.bharatTrain.setPantoLift === 'function') {
      this.train.bharatTrain.setPantoLift(1);
    }

    this.trainController = new TrainController();
    this.trainController.setTrainSpec(this.train.getSpec());
    this.trainController.setRouteMeta(this.routeManager.getActiveRoute());
    this.trainController.prepareAnnouncements(this.routeManager.stations.map((s) => s.code));
    this.trainController.onHornTriggered = () => this.handleHornCompliance();
    this.cameraController = new CameraController(this.camera, this.canvas, this.routeManager);
    this.fullscreenManager = new FullscreenManager(() => this.onViewportResize());

    // Preload real environment.js countryside chunks around menuShowcaseS for instant unobstructed view
    this.isPaused = true;
    this.isReady = true;
    this.lastTime = performance.now();
    this.applyMenuShowcaseVisibility(true);
    this.environment.updateChunks(this.menuShowcaseS, 24);
    this.updateMenuShowcaseCamera(0);
    this.environment.update(0.016, this.train.s, this.train.getPosition(), 0);
    this.environment.env.syncCamera();
    requestAnimationFrame(this.animate);

    await report(88, 'Preparing Routes & Cab Controls...');
    this.uiManager = new UIManager({
      routeManager: this.routeManager,
      trainController: this.trainController,
      cameraController: this.cameraController,
      fullscreenManager: this.fullscreenManager,
      settingsManager: this.settingsManager,
      getTrain: () => this.train,
      careerManager: this.careerManager,
      onStartJourney: async () => {
        await this.launchJourneyWithLoader();
      },
      onRestartJourney: () => {
        this.startRideAtOrigin(0);
      },
      onCycleQuality: () => this.cycleGraphicsQuality(),
      onCycleWeather: () => this.environment.cycleWeather(),
      onToggleSound: () => {
        const cur = this.settingsManager.getAll().audioEnabled;
        const updated = this.applySettingsPatch({ audioEnabled: !cur });
        return updated.audioEnabled;
      },
      onSelectTrain: (trainType, spec) => {
        this.train.rebuildConsist(trainType);
        this.train.s = this.menuShowcaseS;
        this.train.bharatTrain.place(this.routeManager, this.train.s, 1, () => 0, 0);
        this.trainController.setTrainSpec(spec);
        if (typeof this.train.bharatTrain.setPantoLift === 'function') {
          this.train.bharatTrain.setPantoLift(this.trainController.requiresPantograph ? 1 : 0);
        }
        this.uiManager.syncStatusReadouts();
      },
      onSelectRoute: (routeId) => this.switchRoute(routeId),
      onRotateShowcase: (delta) => {
        this.menuOrbitAngle = (this.menuOrbitAngle + delta) % (Math.PI * 2);
        this.updateMenuShowcaseCamera(this.elapsedTime);
        this.environment.env.syncCamera();
        this.renderer.render(this.scene, this.camera);
      },
      onTogglePause: (forceState) => {
        this.isPaused = typeof forceState === 'boolean' ? forceState : !this.isPaused;
        this.cameraController.setSuppressLook(this.isPaused);
        if (this.isPaused) this.trainController.stopHorn();
        return this.isPaused;
      },
      onSettingsChanged: (patch) => this.applySettingsPatch(patch),
      onRestoreDefaults: () => {
        const defaults = this.settingsManager.restoreDefaults();
        this.applyAllSettings(defaults, true);
        return defaults;
      }
    });

    // Apply loaded settings immediately on startup & pre-warm sky/scene/shaders
    this.applyAllSettings(initialSettings, false);
    this.applyMenuShowcaseVisibility(true);
    this.environment.updateChunks(this.menuShowcaseS, 24);
    this.updateMenuShowcaseCamera(0);
    this.environment.env.update(0.016, this.environment.hour, this.train.getPosition(), 0);
    this.environment.env.syncCamera();
    this.renderer.render(this.scene, this.camera);

    await report(100, 'Finalizing Game Systems...');
  }

  switchRoute(routeId) {
    const route = this.routeManager.setRoute(routeId);
    if (!route) return null;
    this.stationManager.rebuildForRoute();
    this.menuShowcaseS = this.findCountrysideShowcaseS();

    const isMenuVisible = Boolean(this.uiManager?.routeMenu && !this.uiManager.routeMenu.classList.contains('hidden'));
    const garageEl = document.getElementById('loco-garage-overlay');
    const isGarageVisible = Boolean(garageEl && !garageEl.classList.contains('hidden'));
    const showInCountryside = isMenuVisible || isGarageVisible;

    const origin = this.routeManager.stations[0];
    const targetS = showInCountryside ? this.menuShowcaseS : ((origin ? origin.s : 0) + 8);
    this.environment.rebuildForRoute(targetS);
    this.environment.updateChunks(targetS, 24);

    this.train.resetDerailment();
    this.train.s = targetS;
    this.train.bharatTrain.place(this.routeManager, this.train.s, 1, () => 0, 0);
    if (typeof this.train.bharatTrain.setPantoLift === 'function') {
      this.train.bharatTrain.setPantoLift(this.trainController.requiresPantograph ? 1 : 0);
    }
    this.applyMenuShowcaseVisibility(showInCountryside);

    this.trainController.setRouteMeta(route);
    this.trainController.lastAnnouncedCode = null;
    this.trainController.prepareAnnouncements(this.routeManager.stations.map((s) => s.code));
    this.honkedCrossings.clear();
    this.penalizedCrossings.clear();
    this.warnedCrossingId = null;
    this.announcedZoneKey = null;
    this.updateMenuShowcaseCamera(this.elapsedTime);
    this.environment.env.syncCamera();
    this.renderer.render(this.scene, this.camera);
    return route;
  }

  handleHornCompliance() {
    if (!this.environment || !this.train || this.isPaused || this.isDerailed) return;
    const crossing = this.environment.getUpcomingCrossing(this.train.s + 10);
    if (
      crossing &&
      crossing.distanceMeters <= 680 &&
      crossing.distanceMeters >= 4 &&
      !this.honkedCrossings.has(crossing.id)
    ) {
      this.honkedCrossings.add(crossing.id);
      this.careerManager.awardXp(25);
      if (this.uiManager) {
        this.uiManager.setAdvisory(
          `Horn acknowledged for Level Crossing (${crossing.id}) • +25 XP`,
          3400
        );
      }
    }
  }

  updateMenuShowcaseCamera(timeSec = 0) {
    if (!this.train || !this.camera || !this.routeManager) return;
    const locoPos = this.train.getPosition();
    const s = this.train.s;

    // Derive the locomotive's real forward direction from the route tangent.
    const dx = this.routeManager.cx(s + 4) - this.routeManager.cx(s - 4);
    const dz = (-(s + 4)) - (-(s - 4));
    const trackHeading = Math.atan2(dz, dx);
    const forward = new THREE.Vector3(Math.cos(trackHeading), 0, Math.sin(trackHeading)).normalize();
    const rightTrack = new THREE.Vector3(-forward.z, 0, forward.x).normalize();
    const swayX = Math.sin(timeSec * 0.28) * 0.16;
    const swayY = Math.cos(timeSec * 0.22) * 0.08;

    this.camera.fov = 44;
    this.camera.near = 0.3;
    this.camera.updateProjectionMatrix();

    const garageEl = document.getElementById('loco-garage-overlay');
    const isGarageOpen = Boolean(garageEl && !garageEl.classList.contains('hidden'));

    // Focus slightly near the front cab/nose so the front face & coaches frame cleanly
    const focusPoint = locoPos.clone()
      .add(forward.clone().multiplyScalar(2.0));
    focusPoint.y += 2.35;

    if (isGarageOpen) {
      const orbit = this.menuOrbitAngle ?? 0.48;
      const radius = 27.5;
      this.camera.position.copy(focusPoint)
        .add(forward.clone().multiplyScalar(radius * Math.cos(orbit)))
        .add(rightTrack.clone().multiplyScalar(radius * Math.sin(orbit) + swayX));
      this.camera.position.y = locoPos.y + 5.2 + swayY;
    } else {
      // Side-offset three-quarter front view from the left/open side of the rail corridor
      const orbit = THREE.MathUtils.clamp(this.menuOrbitAngle ?? 0.48, 0.36, 0.62);
      const cameraDistance = 24.5;
      const lateral = cameraDistance * Math.tan(orbit) + swayX;
      this.camera.position.copy(focusPoint)
        .add(forward.clone().multiplyScalar(cameraDistance))
        .add(rightTrack.clone().multiplyScalar(lateral));
      this.camera.position.y = locoPos.y + 4.9 + swayY;
    }

    // Measure unobstructed viewport left of the menu/garage panel.
    const loadingActive = document.getElementById('loading-screen')?.classList.contains('hidden') === false;
    let openFraction = 1.0;
    if (!loadingActive) {
      const panelEl = document.querySelector('#loco-garage-overlay:not(.hidden) .loco-garage-head')
        || document.querySelector('#route-menu .route-modal');
      if (panelEl && window.innerWidth > 0) {
        openFraction = THREE.MathUtils.clamp(panelEl.getBoundingClientRect().left / window.innerWidth, 0.28, 1.0);
      }
    }

    // Exact angular camera yaw rightwards so focusPoint projects cleanly to the left open space
    // (never clipped by the right-side menu card, even on wide mobile landscape viewports).
    const toFocus = focusPoint.clone().sub(this.camera.position);
    const horizLen = Math.hypot(toFocus.x, toFocus.z) || 1;
    const ux = toFocus.x / horizLen;
    const uz = toFocus.z / horizLen;
    const rx = -uz;
    const rz = ux;

    const desiredNDC = openFraction < 0.96 ? (openFraction * 0.80 - 1.0) : 0;
    const halfFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
    const theta = Math.atan(-desiredNDC * Math.tan(halfFovRad) * (this.camera.aspect || 1.77));
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const lookDirX = ux * cosT + rx * sinT;
    const lookDirZ = uz * cosT + rz * sinT;
    this._menuTargetLook.set(
      this.camera.position.x + lookDirX * horizLen,
      focusPoint.y,
      this.camera.position.z + lookDirZ * horizLen
    );
    this.camera.lookAt(this._menuTargetLook);
  }

  startRideAtOrigin(originIndex = 0) {
    const stations = this.routeManager.stations;
    const safeIdx = Math.max(0, Math.min(stations.length - 2, originIndex));
    const origin = stations[safeIdx];
    const destination = stations[safeIdx + 1];
    const finalDestination = stations[stations.length - 1];
    const activeRoute = this.routeManager.getActiveRoute();

    this.applyMenuShowcaseVisibility(false);
    this.routeManager.reset();
    this.stationManager.resetSignals();
    this.train.resetDerailment();
    this.train.s = origin.s + 8;
    this.environment.updateChunks(this.train.s, 24);
    this.train.bharatTrain.place(this.routeManager, this.train.s, 1, () => 0, 0);
    this.trainController.setTrainSpec(this.train.getSpec());
    this.trainController.setRouteMeta(activeRoute);
    this.trainController.resetForStart(origin.code, activeRoute);
    this.careerManager.beginRide(origin, destination, finalDestination, this.train.trainType);

    this.overspeedActive = false;
    this.overspeedCountdown = OVERSPEED_GRACE_SEC;
    this.overspeedBeepCooldown = 0;
    this.isDerailed = false;
    this.derailSettleTimer = 0;
    this.derailReason = '';
    this.lastTrackedSignal = null;
    this.lastSignalCheckFrontS = this.train.s + 10;
    this.passedSignalIds.clear();
    this.cautionWarnedSigId = null;
    this.honkedCrossings.clear();
    this.penalizedCrossings.clear();
    this.warnedCrossingId = null;
    this.announcedZoneKey = null;

    this.cameraController.setSuppressLook(false);
    this.uiManager.showCareerMission(origin, destination);
    this.uiManager.syncStatusReadouts();
    this.uiManager.syncCameraUI();
    this.isPaused = false;
    this.trainController.ensureAudio();
    this.trainController.applyAudioSettings(this.settingsManager.getAll());
    this.onViewportResize();
  }

  async launchJourneyWithLoader() {
    const loadingEl = document.getElementById('loading-screen');
    const progressFill = document.getElementById('loading-progress-fill');
    const progressBar = document.getElementById('loading-progressbar');
    const pctEl = document.getElementById('loading-pct');
    const statusEl = document.getElementById('loading-status');

    const updateCard = (pct, statusText) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      this.loadingProgress = clamped;
      if (progressFill) progressFill.style.width = `${clamped}%`;
      if (progressBar) progressBar.setAttribute('aria-valuenow', String(clamped));
      if (pctEl) pctEl.textContent = `${clamped}%`;
      if (statusEl && statusText) statusEl.textContent = statusText;
    };

    this.isJourneyLaunching = true;
    if (loadingEl) {
      await waitMs(220); // brief buffer to let the delegated Start launch jelly animation play
      updateCard(8, 'Preparing Locomotive & Consist...');
      loadingEl.classList.add('live-backdrop');
      loadingEl.classList.remove('hidden', 'is-exiting');
      loadingEl.classList.remove('yard-ready');
    }

    // Unlock Web Audio cleanly within user gesture before buffering tracks
    this.trainController.ensureAudio();
    this.trainController.applyAudioSettings(this.settingsManager.getAll());

    await waitMs(140);
    const activeRoute = this.routeManager.getActiveRoute();
    const originName = activeRoute?.stations?.[0]?.name || 'Origin Junction';
    updateCard(34, `Syncing ${originName} Yard & Signals...`);
    const originIndex = this.careerManager.chooseOrigin(this.routeManager.stations);
    this.startRideAtOrigin(originIndex);
    this.isPaused = true; // Hold gameplay physics until fade-out reveals cab HUD
    this.environment.update(0.016, this.train.s, this.train.getPosition(), 0);
    this.stationManager.update(0.016, this.elapsedTime, this.train.s);
    this.updateMenuShowcaseCamera(this.elapsedTime);
    this.environment.env.syncCamera();
    await waitFrames(1);
    if (loadingEl) loadingEl.classList.add('yard-ready');

    updateCard(64, 'Buffering Locomotive & Track Audio...');
    await this.trainController.snd.waitReady(1800);

    updateCard(86, 'Initializing 25kV Cab & Controls...');
    this.uiManager.syncStatusReadouts();
    this.uiManager.syncCameraUI();
    await waitMs(180);

    updateCard(100, 'Ready for Departure');
    await waitMs(220);

    // Fade and fully remove the loading layer BEFORE revealing the cab HUD.
    // This prevents the station-arrival banner/HUD text from ghosting through the 100% loader.
    if (loadingEl) {
      loadingEl.classList.add('is-exiting');
      await waitMs(400);
      loadingEl.classList.add('hidden');
      loadingEl.classList.remove('is-exiting');
    }

    this.isJourneyLaunching = false;
    if (this.uiManager && this.uiManager.hud) {
      this.uiManager.hud.classList.remove('hidden');
    }
    this.isPaused = false;
    this.cameraController.setSuppressLook(false);
  }

  triggerDerailment(reason, xpPenalty = 200) {
    if (this.isDerailed) return;
    this.isDerailed = true;
    this.derailSettleTimer = 2.8;
    this.derailReason = reason;
    this.trainController.derailed = true;
    this.trainController.emergencyBrake = true;
    this.trainController.brakeStage = 2;
    this.trainController.heldBrakeLevel = 1.0;
    this.trainController.tractionDelayTimer = 0;
    this.trainController.powerLevel = 0;
    this.trainController.playDerailmentCrash();
    this.careerManager.failRide(xpPenalty);
    this.uiManager.setAdvisory(`DERAILMENT: ${reason} (-${xpPenalty} XP)`, 7000);
    this.uiManager.syncStatusReadouts();
  }

  applySettingsPatch(patch) {
    const nextPatch = { ...patch };
    if (patch.graphicsQuality && patch.shadowQuality === undefined) {
      nextPatch.shadowQuality = patch.graphicsQuality;
      if (patch.realtimeShadows === undefined) {
        nextPatch.realtimeShadows = patch.graphicsQuality !== 'low';
      }
    }
    const updated = this.settingsManager.update(nextPatch);
    this.applyAllSettings(updated, true);
    return updated;
  }

  applyAllSettings(s, allowChunkRefresh = true) {
    const pixelRatioCaps = this.isTouch
      ? { high: 1.8, medium: 1.5, low: 1.1 }
      : { high: 2.0, medium: 1.6, low: 1.15 };
    const cap = pixelRatioCaps[s.graphicsQuality] || 1.2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.environment.applySettings(s, allowChunkRefresh);
    this.trainController.applyAudioSettings(s);
    this.cameraController.applySettings(s);
    if (this.uiManager && typeof this.uiManager.applyHudSettings === 'function') {
      this.uiManager.applyHudSettings(s);
    }
    this.onViewportResize();
  }

  cycleGraphicsQuality() {
    const cur = this.settingsManager.getAll().graphicsQuality;
    const idx = (this.qualityLevels.indexOf(cur) + 1) % this.qualityLevels.length;
    const level = this.qualityLevels[idx];
    this.applySettingsPatch({ graphicsQuality: level });
    return level;
  }

  onViewportResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (width <= 0 || height <= 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const level = this.settingsManager.getAll().graphicsQuality;
    const pixelRatioCaps = this.isTouch
      ? { high: 1.8, medium: 1.5, low: 1.1 }
      : { high: 2.0, medium: 1.6, low: 1.15 };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCaps[level] || 1.2));
    this.renderer.setSize(width, height, false);
  }

  animate(now) {
    requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.isPaused) {
      this.elapsedTime += dt;
      this.applyMenuShowcaseVisibility(false);
      const insideView = this.cameraController.mode === 'cabin' || this.cameraController.mode === 'coach';
      const curveCurv = this.routeManager.curv(this.train.s);
      const speedMps = this.trainController.update(
        dt,
        this.train.s,
        this.environment.env.w.rain,
        insideView,
        curveCurv
      );

      const telemetry = this.routeManager.update(-this.train.s, this.trainController.speedKmh);
      const nearStation = this.routeManager.getStationNear(this.train.s, 8);
      const isStopNear = telemetry.distToNextKm < 0.35 || this.trainController.doorsOpen;
      const upcomingSignal = this.stationManager.getUpcomingSignal(
        this.train.s + 10,
        isStopNear,
        dt,
        this.trainController.speedKmh
      );

      // 1. Station dispatch readiness + short randomized 3–8s departure clearance
      const departureState = this.trainController.updateDepartureFlow(dt, nearStation, upcomingSignal, {
        onRequestStarterClear: (code) => {
          return this.stationManager.clearStarterSignal(code);
        },
        onDepartureCleared: (st) => {
          this.uiManager.setAdvisory(
            `Departure cleared at ${st.name}! Release brake & notch UP to depart.`,
            5500
          );
        }
      });

      // 2. SPAD (Passing RED Signal) & Yellow Caution Enforcement (zero forced auto-stop!)
      const trainFrontS = this.train.s + 10;
      const stations = this.routeManager.stations;
      const previousFrontS = Number.isFinite(this.lastSignalCheckFrontS) ? this.lastSignalCheckFrontS : trainFrontS;
      if (!this.isDerailed && trainFrontS > previousFrontS) {
        for (const signal of this.stationManager.trackSignals) {
          if (
            signal.state === 'RED' &&
            previousFrontS <= signal.s &&
            trainFrontS > signal.s &&
            !this.passedSignalIds.has(signal.id)
          ) {
            this.passedSignalIds.add(signal.id);
            this.careerManager.deductXp(150);
            this.careerManager.markUnsafe();
            this.trainController.playWarningBeep(true);
            if (this.careerManager.activeRide) {
              this.careerManager.activeRide.spadCount = (this.careerManager.activeRide.spadCount || 0) + 1;
            }
            this.uiManager.setAdvisory('SPAD VIOLATION: Passed RED signal! (-150 XP)', 6500);
          }
        }
      }
      this.lastSignalCheckFrontS = trainFrontS;
      this.lastTrackedSignal = upcomingSignal;

      if (
        !this.isDerailed &&
        upcomingSignal.state === 'YELLOW' &&
        upcomingSignal.distanceMeters < 420 &&
        Math.abs(this.trainController.speedKmh) > 68 &&
        this.cautionWarnedSigId !== upcomingSignal.id
      ) {
        this.cautionWarnedSigId = upcomingSignal.id;
        this.trainController.playWarningBeep(false);
        this.uiManager.setAdvisory('YELLOW SIGNAL AHEAD — reduce speed under 65 km/h & prepare to stop.', 4800);
      }

      // 3. Level Crossing Approach Warning & Horn Compliance Check
      const upcomingCrossing = this.environment.getUpcomingCrossing(trainFrontS);
      let crossingWarning = false;
      if (upcomingCrossing && !this.isDerailed) {
        if (
          upcomingCrossing.distanceMeters <= 640 &&
          upcomingCrossing.distanceMeters >= 6 &&
          !this.honkedCrossings.has(upcomingCrossing.id)
        ) {
          crossingWarning = true;
          if (this.warnedCrossingId !== upcomingCrossing.id) {
            this.warnedCrossingId = upcomingCrossing.id;
            this.trainController.playWarningBeep(false);
            this.uiManager.setAdvisory(
              `RAILWAY CROSSING AHEAD (${upcomingCrossing.distanceMeters} m) — Blow HORN`,
              3600
            );
          }
        }
      }
      if (!this.isDerailed && this.environment.levelCrossings) {
        for (let i = 0; i < this.environment.levelCrossings.length; i++) {
          const lc = this.environment.levelCrossings[i];
          if (
            trainFrontS > lc.s + 16 &&
            trainFrontS < lc.s + 140 &&
            !this.honkedCrossings.has(lc.id) &&
            !this.penalizedCrossings.has(lc.id)
          ) {
            this.penalizedCrossings.add(lc.id);
            this.careerManager.deductXp(50);
            this.careerManager.markUnsafe();
            this.trainController.playWarningBeep(true);
            this.uiManager.setAdvisory(
              `MISSED LEVEL CROSSING HORN (${lc.id}) — -50 XP safety penalty`,
              4500
            );
          }
        }
      }

      // 4. Route-Aware Dynamic Speed Limits + Countdown Timer
      const limitProfile = this.routeManager.getSpeedLimitProfile(
        this.train.s,
        this.trainController.maxSpeedKmh,
        telemetry.nextStation
      );
      const currentLimit = Math.max(20, limitProfile.activeLimitKmh);
      const absSpeed = Math.abs(this.trainController.speedKmh);
      if (!this.isDerailed && absSpeed > currentLimit + 5) {
        const wasActive = this.overspeedActive;
        this.overspeedActive = true;
        this.careerManager.markUnsafe();
        const drainRate = absSpeed > currentLimit + 24 ? 1.8 : 1.0;
        this.overspeedCountdown = Math.max(0, this.overspeedCountdown - dt * drainRate);
        this.overspeedBeepCooldown -= dt;
        if (!wasActive || this.overspeedBeepCooldown <= 0) {
          this.overspeedBeepCooldown = 0.95;
          this.trainController.playWarningBeep(true);
        }
        this.uiManager.setAdvisory(
          `OVERSPEED (${Math.round(absSpeed)}/${currentLimit} km/h)! Reduce speed — XP penalty in ${this.overspeedCountdown.toFixed(1)}s`,
          1500
        );
        if (this.overspeedCountdown <= 0) {
          // Sustained overspeed is penalized, but it never flips/derails the
          // locomotive as a sudden scripted failure. Deduct once per minute
          // only while the player remains genuinely above the active limit.
          this.careerManager.deductXp(200);
          this.careerManager.markUnsafe();
          this.uiManager.setAdvisory(`SUSTAINED OVERSPEED — -200 XP. Reduce speed below ${currentLimit} km/h.`, 4200);
          this.overspeedCountdown = 60;
        }
      } else if (!this.isDerailed) {
        if (this.overspeedActive && absSpeed <= currentLimit + 2) {
          this.uiManager.setAdvisory('Speed back within permissible section limit.', 2500);
        }
        this.overspeedActive = false;
        this.overspeedCountdown = OVERSPEED_GRACE_SEC;
        this.overspeedBeepCooldown = 0;
      }

      // Balanced safe-driving XP: a reward every 30 seconds while driving safely (not exploitable while stopped).
      if (!this.isDerailed && !this.overspeedActive && Math.abs(this.trainController.speedKmh) >= 10 && Math.abs(this.trainController.speedKmh) <= currentLimit + 1 && !this.trainController.emergencyBrake) {
        this.safeDriveRewardTimer += dt;
        if (this.safeDriveRewardTimer >= 30) {
          this.safeDriveRewardTimer -= 30;
          this.careerManager.awardXp(20);
          this.uiManager.setAdvisory('Safe driving bonus • +20 XP', 2600);
        }
      } else { this.safeDriveRewardTimer = 0; }

      if (this.isDerailed && this.derailSettleTimer > 0) {
        this.derailSettleTimer -= dt;
        if (this.derailSettleTimer <= 0) {
          this.isPaused = true;
          this.uiManager.showCareerRideFailed(this.derailReason);
        }
      }

      // 5. Station Approach Guidance, Multi-Leg Stopping Precision & Terminus Completion
      const ride = this.careerManager.activeRide;
      if (ride && !ride.completed && !this.isDerailed) {
        const distToTarget = ride.endS - this.train.s;
        if (distToTarget <= 2500 && distToTarget > 1200) {
          const zKey = `${ride.destinationCode}-2500`;
          if (this.announcedZoneKey !== zKey) {
            this.announcedZoneKey = zKey;
            this.uiManager.setAdvisory(`APPROACHING ${ride.destinationCode} — Begin service braking`, 4500);
          }
        } else if (distToTarget <= 1200 && distToTarget > 450) {
          const zKey = `${ride.destinationCode}-1200`;
          if (this.announcedZoneKey !== zKey) {
            this.announcedZoneKey = zKey;
            this.uiManager.setAdvisory(`BRAKE ZONE FOR ${ride.destinationCode} — Reduce speed to 50 km/h`, 4200);
          }
        } else if (distToTarget <= 450 && distToTarget >= 20 && absSpeed > 5) {
          const zKey = `${ride.destinationCode}-450`;
          if (this.announcedZoneKey !== zKey) {
            this.announcedZoneKey = zKey;
            this.uiManager.setAdvisory(`ENTERING PLATFORM (${ride.destinationCode}) — Align at STOP mark`, 4000);
          }
        }

        if (this.train.s > ride.endS + 230) {
          const skippedCode = ride.destinationCode;
          this.careerManager.deductXp(75);
          this.trainController.playWarningBeep(true);
          const nextIdx = stations.findIndex((st) => st.s > this.train.s + 150);
          if (nextIdx !== -1) {
            const nextSt = stations[nextIdx];
            this.careerManager.advanceDestination(nextSt);
            this.announcedZoneKey = null;
            this.uiManager.setAdvisory(
              `STATION OVERSHOT (${skippedCode}) — -75 XP! Next stop updated to ${nextSt.name}.`,
              6500
            );
          } else {
            this.careerManager.failRide(120);
            this.isPaused = true;
            this.uiManager.showCareerRideFailed(`Overshot final destination ${skippedCode}`);
          }
        } else if (
          this.train.s >= ride.endS - 185 &&
          this.train.s <= ride.endS + 170 &&
          absSpeed < 1.5
        ) {
          const stopErrorM = Math.round(Math.abs(this.train.s - ride.endS));
          const stopXp = stopErrorM <= 45 ? 100 : stopErrorM <= 120 ? 60 : 25;
          const curTargetIdx = stations.findIndex((st) => st.code === ride.destinationCode);
          if (curTargetIdx !== -1 && curTargetIdx < stations.length - 1) {
            const nextSt = stations[curTargetIdx + 1];
            this.careerManager.advanceLeg(nextSt, stopXp);
            this.announcedZoneKey = null;
            this.uiManager.setAdvisory(
              `Precision Stop (${stopErrorM}m from mark) • +${stopXp} XP — Next: ${nextSt.name}`,
              5800
            );
            this.uiManager.renderCareer();
          } else if (this.careerManager.completeRide(stopXp)) {
            this.trainController.playRideCompleteFanfare();
            this.uiManager.showCareerRideComplete(ride);
          }
        }
      }

      // 6. Station approaching announcement at ~1.0 km in real route kilometers
      //    (Route world units s are scaled at ~180 units/km, so 900 units previously fired at ~4-5 km)
      if (telemetry.nextStation) {
        const worldDist = telemetry.nextStation.s - this.train.s;
        const activeRoute = this.routeManager.getActiveRoute();
        const totalS = stations.length > 1 ? (stations[stations.length - 1].s - stations[0].s) : 0;
        const worldPerKm = (totalS > 0 && activeRoute?.totalDistanceKm > 0)
          ? (totalS / activeRoute.totalDistanceKm)
          : 180;
        const distToNextKm = Number.isFinite(telemetry.distToNextKm)
          ? telemetry.distToNextKm
          : (worldDist / worldPerKm);

        if (distToNextKm <= 1.02 && distToNextKm > 0.18 && worldDist > 30 && absSpeed > 2) {
          this.trainController.announceApproaching(telemetry.nextStation, this.train.getSpec(), this.train.trainType);
        }
      }

      const camPos = this.cameraController.getPosition();
      const inTunnel = Boolean(this.routeManager.getTunnelAt(-camPos.z, 0));

      // Sync Cab Clock directly from Smooth 24-Hour Day-Night Cycle (default 08:00 morning start)
      const envHour = ((this.environment.hour % 24) + 24) % 24;
      const hr = Math.floor(envHour);
      const min = Math.floor((envHour - hr) * 60);
      const clockStr = `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

      const sigDistStr = upcomingSignal.distanceMeters >= 1000
        ? `${(upcomingSignal.distanceMeters / 1000).toFixed(1)} km`
        : `${upcomingSignal.distanceMeters} m`;

      this.train.update(dt, speedMps, {
        headlightOn: this.trainController.headlightOn,
        wiperOn: this.trainController.wiperOn,
        pantographUp: this.trainController.pantographUp,
        leftDoorsOpen: this.trainController.leftDoorsOpen,
        rightDoorsOpen: this.trainController.rightDoorsOpen,
        derailed: this.isDerailed,
        speedKmh: this.trainController.speedKmh,
        notch: this.trainController.notch,
        brakePct: this.trainController.brakePct,
        emergencyBrake: this.trainController.emergencyBrake,
        maxSpeedKmh: currentLimit,
        camMode: this.cameraController.mode,
        rain: this.environment.env.w.rain,
        fog: this.environment.env.w.vis < 700,
        night: this.environment.env.night,
        inTunnel,
        clockStr,
        sigAspect: upcomingSignal.aspectNum,
        sigDistStr,
        elapsedTime: this.elapsedTime,
        accel: this.trainController.smoothedAccel
      });

      this.environment.update(dt, this.train.s, this.train.getPosition(), speedMps, () => {
        this.trainController.playPassingTrain(insideView);
      });
      const nearSt = this.routeManager.getStationNear(this.train.s, 40);
      const crowdTarget = nearSt ? Math.max(0, 1 - absSpeed / 60) * (insideView ? 0.45 : 0.9) : 0;
      this.trainController.setStationCrowd(crowdTarget);
      this.stationManager.update(dt, this.elapsedTime, this.train.s);

      const sNow = this.settingsManager.getAll();
      const dayExp = sNow.sunlightEnabled ? (sNow.sunlightQuality === 'high' ? 1.48 : 1.40) : 1.18;
      const targetExp = inTunnel ? 0.82 : dayExp;
      this.renderer.toneMappingExposure += (targetExp - this.renderer.toneMappingExposure) * Math.min(1, dt * 4);

      this.uiManager.update(
        telemetry,
        upcomingSignal,
        this.elapsedTime,
        departureState,
        {
          active: this.overspeedActive,
          countdown: this.overspeedCountdown,
          limit: currentLimit,
          nextLimitKmh: limitProfile.nextLimitKmh,
          nextLimitDistM: limitProfile.nextLimitDistM,
          crossingWarning,
          clockStr,
          derailed: this.isDerailed
        }
      );
    }

    const loadingEl = document.getElementById('loading-screen');
    const isLoadingVisible = Boolean(loadingEl && !loadingEl.classList.contains('hidden'));
    const isMenuVisible = Boolean(this.uiManager && this.uiManager.routeMenu && !this.uiManager.routeMenu.classList.contains('hidden'));
    const garageEl = document.getElementById('loco-garage-overlay');
    const isGarageVisible = Boolean(garageEl && !garageEl.classList.contains('hidden'));

    if (isLoadingVisible || isMenuVisible || isGarageVisible) {
      if (this.isPaused) {
        this.elapsedTime += dt;
        if (!this.isJourneyLaunching) {
          if (this.train.s !== this.menuShowcaseS) {
            this.train.s = this.menuShowcaseS;
            this.train.bharatTrain.place(this.routeManager, this.train.s, 1, () => 0, 0);
            this.environment.updateChunks(this.menuShowcaseS, 24);
          }
          this.applyMenuShowcaseVisibility(true);
        }
        this.environment.update(dt, this.train.s, this.train.getPosition(), 0);
        if (!this.isJourneyLaunching) {
          this.applyMenuShowcaseVisibility(true);
        }
        this.stationManager.update(dt, this.elapsedTime, this.train.s);
      }
      this.updateMenuShowcaseCamera(this.elapsedTime);
    } else if (!this.isPaused) {
      this.cameraController.update(dt, this.train, this.trainController.speedKmh);
    }

    this.environment.env.syncCamera();
    this.renderer.render(this.scene, this.camera);

    if (isLoadingVisible) {
      this.renderLoadingRunner3D(this.loadingProgress);
    }
  }
}

async function bootSimulator() {
  if (window.simApp) return;

  // Best-effort app-like landscape/fullscreen launch. Mobile browsers may require a
  // user gesture, so failures are intentionally silent and the existing rotate UI remains.
  try {
    const rootEl = document.documentElement;
    if (!document.fullscreenElement && rootEl.requestFullscreen) {
      const fsRequest = rootEl.requestFullscreen();
      if (fsRequest && typeof fsRequest.catch === 'function') fsRequest.catch(() => {});
    }
  } catch (_) {}
  try {
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      const lockRequest = screen.orientation.lock('landscape');
      if (lockRequest && typeof lockRequest.catch === 'function') lockRequest.catch(() => {});
    }
  } catch (_) {}

  const splashEl = document.getElementById('splash-screen');
  const loadingEl = document.getElementById('loading-screen');
  const progressFill = document.getElementById('loading-progress-fill');
  const progressBar = document.getElementById('loading-progressbar');
  const pctEl = document.getElementById('loading-pct');
  const statusEl = document.getElementById('loading-status');

  const app = new IndianLocomotiveSimulator();
  window.simApp = app;

  let displayedPct = 0;
  const applyLoadingUI = (pct, statusText) => {
    displayedPct = Math.max(displayedPct, Math.min(100, Math.round(pct)));
    app.loadingProgress = displayedPct;
    if (progressFill) progressFill.style.width = `${displayedPct}%`;
    if (loadingEl && displayedPct >= 10) loadingEl.classList.add('yard-ready');
    if (progressBar) progressBar.setAttribute('aria-valuenow', String(displayedPct));
    if (pctEl) pctEl.textContent = `${displayedPct}%`;
    if (statusEl && statusText) statusEl.textContent = statusText;
  };

  const splashShownAt = performance.now();
  const minSplashMs = 2000;
  let splashClosed = false;

  const dismissSplash = async () => {
    if (splashClosed || !splashEl) return;
    splashClosed = true;
    splashEl.classList.add('is-exiting');
    await waitMs(420);
    splashEl.classList.add('hidden');
  };

  applyLoadingUI(4, 'Initializing Game Engine...');
  const elapsedSplash = performance.now() - splashShownAt;
  if (elapsedSplash < minSplashMs) {
    await waitMs(minSplashMs - elapsedSplash);
  }
  await dismissSplash();

  let stageStartedAt = performance.now();
  try {
    await app.init(async (pct, status) => {
      const sinceLast = performance.now() - stageStartedAt;
      const minStageMs = 160;
      if (sinceLast < minStageMs) {
        await waitMs(minStageMs - sinceLast);
      }
      stageStartedAt = performance.now();
      applyLoadingUI(pct, status);
    });
  } catch (err) {
    console.error('[LocoPilot Simulator India] Initialization error:', err);
    app.isReady = false;
    const message = (err && (err.stack || err.message)) ? String(err.stack || err.message) : 'Unknown startup error';
    applyLoadingUI(Math.min(displayedPct, 94), 'Game initialization failed — check connection and retry');
    if (loadingEl) {
      loadingEl.classList.remove('hidden', 'is-exiting');
      loadingEl.classList.add('boot-error');
      let panel = loadingEl.querySelector('.boot-error-panel');
      if (!panel) {
        panel = document.createElement('section');
        panel.className = 'boot-error-panel';
        panel.setAttribute('role', 'alert');
        const title = document.createElement('h2');
        title.textContent = 'Unable to initialize the simulator';
        const detail = document.createElement('pre');
        detail.className = 'boot-error-detail';
        detail.textContent = message.slice(0, 1800);
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'boot-error-retry';
        retry.textContent = 'RETRY LOADING';
        retry.addEventListener('click', () => window.location.reload());
        panel.append(title, detail, retry);
        loadingEl.appendChild(panel);
      }
    }
    return;
  }

  applyLoadingUI(100, 'Finalizing Game Systems...');
  await waitMs(320);

  if (loadingEl) {
    loadingEl.classList.remove('boot-error');
    loadingEl.classList.add('is-exiting');
    await waitMs(440);
    loadingEl.classList.add('hidden');
  }
}


// Delegated tap/click feedback for all buttons, including touch HUD controls.
if (!window.__locoPilotJellyHandlersInstalled) {
  window.__locoPilotJellyHandlersInstalled = true;
  const buttonFromEvent = (event) => event.target?.closest?.('button,[role="button"]');
  document.addEventListener('pointerdown', (event) => { const el = buttonFromEvent(event); if (el && !el.classList.contains('radial-center-hub')) el.classList.add('is-pressing'); }, {passive:true});
  const releasePress = (event) => { const el = buttonFromEvent(event); if (el) el.classList.remove('is-pressing'); };
  document.addEventListener('pointerup', releasePress, {passive:true});
  document.addEventListener('pointercancel', releasePress, {passive:true});
  document.addEventListener('click', (event) => {
    const el = buttonFromEvent(event); if (!el || el.classList.contains('radial-center-hub') || el.disabled) return;
    const start = el.matches('#start-journey-btn,.start-btn');
    el.classList.remove('is-jelly-pop','is-start-jelly'); void el.offsetWidth;
    el.classList.add(start ? 'is-start-jelly' : 'is-jelly-pop');
    window.setTimeout(() => el.classList.remove('is-jelly-pop','is-start-jelly'), start ? 700 : 520);
  }, {passive:true});
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootSimulator, { once: true });
} else {
  bootSimulator();
}