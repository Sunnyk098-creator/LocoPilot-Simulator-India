import * as THREE from 'three';

export class CameraController {
  constructor(camera, domElement, routeManager) {
    this.camera = camera;
    this.domElement = domElement;
    this.route = routeManager;
    this.mode = 'chase'; // 'chase' | 'cabin' | 'coach'

    // Clean 3/4 forward-looking chase angle: keeps train, pantograph, OHE wires, signals & track ahead clearly visible!
    this.chaseYaw = -0.15;
    this.chasePitch = 0.16;
    this.chaseDist = 20.5;

    this.lookYaw = 0.0;
    this.lookPitch = -0.05;

    this.isLooking = false;
    this.suppressLook = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.activePointers = new Map();
    this.pinchDistance = 0;

    this.smoothCamPos = new THREE.Vector3(-4.5, 7.6, 20.0);
    this.smoothLookAt = new THREE.Vector3(1.2, 3.0, -42.0);
    this.smoothHeading = 0;
    this.stationClearK = 0;
    this.smoothFov = 58;
    this.vibPhase = 0;
    this.initializedChase = false;

    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._targetCam = new THREE.Vector3();
    this._targetLook = new THREE.Vector3();
    this.cameraDynamicFov = true;
    this.cameraShake = true;
    this.cameraSensitivity = 1.0;
    this.bindEvents();
  }

  applySettings(settings) {
    if (!settings) return;
    if (typeof settings.cameraDynamicFov === 'boolean') this.cameraDynamicFov = settings.cameraDynamicFov;
    if (typeof settings.cameraShake === 'boolean') this.cameraShake = settings.cameraShake;
    if (Number.isFinite(settings.cameraSensitivity)) {
      this.cameraSensitivity = Math.max(0.4, Math.min(1.8, settings.cameraSensitivity / 100));
    }
  }

  cycleMode() {
    const order = ['chase', 'cabin', 'coach'];
    const nextIdx = (order.indexOf(this.mode) + 1) % order.length;
    this.setMode(order[nextIdx]);
    return this.mode;
  }

  setMode(newMode) {
    if (!['chase', 'cabin', 'coach'].includes(newMode)) return false;
    this.mode = newMode;

    if (newMode === 'chase') {
      this.chaseYaw = -0.15;
      this.chasePitch = 0.16;
      this.chaseDist = 20.5;
      this.initializedChase = false;
    } else if (newMode === 'cabin' || newMode === 'coach') {
      this.lookYaw = 0.0;
      this.lookPitch = -0.04;
    }
    return true;
  }

  setSuppressLook(flag) {
    this.suppressLook = Boolean(flag);
    if (this.suppressLook) this.isLooking = false;
  }

  bindEvents() {
    const pointerDistance = () => {
      const points = [...this.activePointers.values()];
      if (points.length < 2) return 0;
      return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    };

    this.domElement.addEventListener('pointerdown', (e) => {
      if (this.suppressLook) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size >= 2) {
        this.isLooking = false;
        this.pinchDistance = pointerDistance();
      } else {
        this.isLooking = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.suppressLook) return;
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.activePointers.size >= 2) {
        const nextDistance = pointerDistance();
        if (this.mode === 'chase' && this.pinchDistance > 0 && nextDistance > 0) {
          this.chaseDist = Math.max(5.5, Math.min(58, this.chaseDist - (nextDistance - this.pinchDistance) * 0.035));
        }
        this.pinchDistance = nextDistance;
        return;
      }
      if (!this.isLooking) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      const sens = this.cameraSensitivity || 1.0;
      if (this.mode === 'chase') {
        this.chaseYaw = ((this.chaseYaw - dx * 0.0045 * sens + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        this.chasePitch = Math.max(-1.30, Math.min(1.30, this.chasePitch + dy * 0.0035 * sens));
      } else {
        this.lookYaw = Math.max(-1.35, Math.min(1.35, this.lookYaw - dx * 0.0045 * sens));
        this.lookPitch = Math.max(-0.5, Math.min(0.35, this.lookPitch - dy * 0.0038 * sens));
      }
    });

    const finishPointer = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 1) {
        const point = [...this.activePointers.values()][0];
        this.lastPointerX = point.x;
        this.lastPointerY = point.y;
        this.isLooking = true;
      } else {
        this.isLooking = false;
      }
      this.pinchDistance = pointerDistance();
    };
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    this.domElement.addEventListener('wheel', (e) => {
      if (this.mode === 'chase') {
        this.chaseDist = Math.max(5.5, Math.min(58, this.chaseDist + e.deltaY * 0.015));
      }
    }, { passive: true });
  }

  rideVehicle(mesh, eye, yaw, pitch, vibX = 0, vibY = 0) {
    mesh.updateMatrixWorld(true);
    this._v.set(eye[0] + vibX, eye[1] + vibY, eye[2]);
    mesh.localToWorld(this._v);
    this.camera.position.copy(this._v);
    this.camera.quaternion.copy(mesh.quaternion).multiply(
      this._q.setFromEuler(this._e.set(pitch, yaw, 0, 'YXZ'))
    );
  }

  update(dt, train, speedKmh = 0) {
    const trainPos = train.getPosition();
    const locoHeading = train.getHeadingYaw();
    const L = train.getLocoObject();

    const absSpeed = Math.abs(speedKmh);
    const speedRatio = Math.min(1.25, absSpeed / 110);
    this.vibPhase += dt * (8 + absSpeed * 0.42);
    const vibAmp = this.cameraShake ? Math.min(0.016, Math.max(0, (absSpeed - 12) / 110) * 0.012) : 0;
    const vibX = Math.sin(this.vibPhase * 1.37) * vibAmp * 0.7;
    const vibY = (Math.cos(this.vibPhase * 2.13) + Math.sin(this.vibPhase * 3.4) * 0.4) * vibAmp;

    const targetNear = (this.mode === 'cabin' || this.mode === 'coach') ? 0.12 : 0.3;
    const baseFov = this.mode === 'cabin' ? 67 : this.mode === 'coach' ? 63 : 59;
    const fovBoost = this.cameraDynamicFov ? (this.mode === 'cabin' ? 7.5 : 6.0) * Math.min(1.15, speedRatio) : 0;
    const targetFov = baseFov + fovBoost;
    this.smoothFov += (targetFov - this.smoothFov) * Math.min(1, dt * 4.5);

    if (Math.abs(this.camera.fov - this.smoothFov) > 0.08 || Math.abs(this.camera.near - targetNear) > 0.01) {
      this.camera.fov = this.smoothFov;
      this.camera.near = targetNear;
      this.camera.updateProjectionMatrix();
    }

    if (this.mode === 'chase') {
      this.smoothHeading += (locoHeading - this.smoothHeading) * Math.min(1, dt * 5.5);

      // Smooth automatic sightline clearance inside stations so platform roofs & FOBs NEVER block the track ahead!
      const nearSt = this.route.getStationNear(train.s, 28);
      const targetClear = nearSt ? 1.0 : 0.0;
      this.stationClearK += (targetClear - this.stationClearK) * Math.min(1, dt * 2.8);

      const effDist = this.chaseDist * (1 - 0.22 * this.stationClearK);
      const effPitch = this.chasePitch * (1 - 0.28 * this.stationClearK);
      const effYaw = this.chaseYaw * (1 - 0.55 * this.stationClearK);

      const a = this.smoothHeading + effYaw;
      const fwdX = -Math.sin(this.smoothHeading);
      const fwdZ = -Math.cos(this.smoothHeading);
      const horizDist = effDist * Math.cos(effPitch);

      this._targetCam.set(
        trainPos.x + Math.sin(a) * horizDist,
        trainPos.y + Math.sin(effPitch) * effDist + (2.35 - 0.42 * this.stationClearK),
        trainPos.z + Math.cos(a) * horizDist
      );
      // Keep the free orbit above the rail/ground plane while allowing roof and
      // low-angle underframe inspection when terrain clearance permits.
      this._targetCam.y = Math.max(0.85, this._targetCam.y);

      // Keep camera cleanly outside PF 1 canopy edge when gliding through a station
      if (this.stationClearK > 0.1) {
        const cxCam = this.route.cx(-this._targetCam.z);
        if (this._targetCam.x < cxCam - 1.35) {
          this._targetCam.x = cxCam - 1.35 + (this._targetCam.x - (cxCam - 1.35)) * (1 - this.stationClearK);
        }
        this._targetCam.y = Math.min(this._targetCam.y, 7.6 - 1.25 * this.stationClearK);
      }

      this._targetLook.set(
        trainPos.x + fwdX * 42.0 + 0.85 * (1 - this.stationClearK),
        trainPos.y + 2.85,
        trainPos.z + fwdZ * 42.0
      );

      if (!this.initializedChase) {
        this.smoothCamPos.copy(this._targetCam);
        this.smoothLookAt.copy(this._targetLook);
        this.initializedChase = true;
      } else {
        const alphaXY = Math.min(1, dt * 9.0);
        const alphaZ = Math.min(1, dt * 22.0);
        this.smoothCamPos.x += (this._targetCam.x - this.smoothCamPos.x) * alphaXY;
        this.smoothCamPos.y += (this._targetCam.y - this.smoothCamPos.y) * alphaXY;
        this.smoothCamPos.z += (this._targetCam.z - this.smoothCamPos.z) * alphaZ;
        this.smoothLookAt.x += (this._targetLook.x - this.smoothLookAt.x) * alphaXY;
        this.smoothLookAt.y += (this._targetLook.y - this.smoothLookAt.y) * alphaXY;
        this.smoothLookAt.z += (this._targetLook.z - this.smoothLookAt.z) * alphaZ;
      }

      // Steel Truss Bridge Overhead Portal Clearance
      const camSForBridge = -this.smoothCamPos.z;
      const onBridge = this.route.getBridgeAt(camSForBridge, 18);
      if (onBridge) {
        const cxBr = this.route.cx(camSForBridge);
        if (this.smoothCamPos.x > cxBr - 8.5 && this.smoothCamPos.x < cxBr + 19.0 && this.smoothCamPos.y > 7.4 && this.smoothCamPos.y < 11.2) {
          this.smoothCamPos.y = 7.35;
        }
      }

      // Tunnel Ceiling & Side Wall Clamp
      const camS = -this.smoothCamPos.z;
      const inTunnel = this.route.getTunnelAt(camS, 6);
      if (inTunnel) {
        const cx = this.route.cx(camS);
        this.smoothCamPos.x = Math.max(cx - 3.0, Math.min(cx + 13.4, this.smoothCamPos.x));
        this.smoothCamPos.y = Math.min(6.4, this.smoothCamPos.y);
      }

      this.camera.position.set(this.smoothCamPos.x + vibX * 0.6, Math.max(0.85, this.smoothCamPos.y + vibY * 0.6), this.smoothCamPos.z);
      this.camera.lookAt(this.smoothLookAt);
      return;
    }

    if (this.mode === 'cabin' && L) {
      const eye = train.cab ? train.cab.eye : [-0.72, 2.78, -8.5];
      this.rideVehicle(L, eye, this.lookYaw, this.lookPitch, vibX * 0.85, vibY * 0.85);
      return;
    }

    if (this.mode === 'coach' && train.coach && train.coachV) {
      const E = train.coach.userData.eyes.L;
      this.rideVehicle(train.coachV.m, E.p, E.yaw + this.lookYaw, this.lookPitch, vibX * 0.7, vibY * 0.7);
    }
  }

  getPosition() {
    return this.camera.position;
  }
}
