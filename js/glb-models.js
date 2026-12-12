// Cached GLB rolling-stock visuals. Procedural meshes remain available as fallback.
// Compression support is configured once the game's real WebGLRenderer exists.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
const cache = new Map();
const MODELS_BASE = new URL('../models/', import.meta.url);

// These are the exact assets shipped in the existing project's /models directory.
const LOCOS = {
  wap7: 'wap7.glb',
  wap5: 'wap5.glb',
  wag9: 'wag9.glb',
  wdm3a: 'wdm3a.glb',
  emucab: 'memu.glb',
  emuend: 'memu.glb'
};
const COACHES = {
  dur: 'duronto.glb',
  tejas: 'tejas.glb',
  hum: 'humsafar.glb',
  garib: 'garib.glb',
  sh: 'blue passenger coach.glb',
  raj: 'red passenger coach.glb',
  icf: 'blue passenger coach.glb',
  emu: 'memu-t.glb'
};
const WAGONS = {
  boxn: 'boxn.glb'
};
const VANDE = {
  cab: 'vande bharat engine.glb',
  coach: 'vandhe bharat coach.glb'
};

let decoderInitPromise = null;
let ktx2Loader = null;
let decodersReady = false;

/**
 * Must be called once after WebGLRenderer creation and before trains are built.
 * Three.js 0.170.0 provides compatible GLTFLoader, KTX2Loader and MeshoptDecoder.
 */
export function configureGLBLoading(renderer) {
  if (!renderer) return Promise.reject(new Error('[LocoPilot] GLB decoder setup requires the active WebGLRenderer.'));
  if (decoderInitPromise) return decoderInitPromise;

  decoderInitPromise = (async () => {
    // EXT_meshopt_compression is required by the supplied train models.
    await MeshoptDecoder.ready;
    loader.setMeshoptDecoder(MeshoptDecoder);

    // KHR_texture_basisu images are embedded KTX2 textures. KTX2Loader uses the
    // version-matched Basis transcoder shipped by the pinned Three.js CDN.
    ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/basis/');
    ktx2Loader.detectSupport(renderer);
    loader.setKTX2Loader(ktx2Loader);
    decodersReady = true;

    console.info('[LocoPilot] GLB decoders ready: Meshopt + KTX2/Basis (Three.js 0.170.0).');
  })().catch((error) => {
    decoderInitPromise = null;
    decodersReady = false;
    ktx2Loader?.dispose?.();
    ktx2Loader = null;
    throw error;
  });

  return decoderInitPromise;
}

function modelURL(file) {
  return new URL(file, MODELS_BASE).href;
}

function loadModel(file) {
  const url = modelURL(file);
  if (!decodersReady) {
    return Promise.reject(new Error(`[LocoPilot] Cannot load ${url}: GLB decoders are not initialized. Ensure configureGLBLoading(renderer) succeeds before constructing trains.`));
  }
  if (!cache.has(file)) {
    const pending = new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf.scene),
        undefined,
        (error) => reject(new Error(`Failed to load ${url}: ${error?.message || error}`))
      );
    });
    cache.set(file, pending);
    // A failed request must not poison the cache permanently; a later train
    // spawn can retry after a transient network/server issue.
    pending.catch(() => {
      if (cache.get(file) === pending) cache.delete(file);
    });
  }
  return cache.get(file);
}

function fitModel(source, targetLength, targetHeight = 4.35, targetWidth = 3.35) {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  // Supplied rolling-stock assets use their longer dimension as the train axis.
  if (size.x > size.z) model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const dims = bounds.getSize(new THREE.Vector3());
  const long = Math.max(dims.x, dims.z, 0.001);
  const short = Math.max(Math.min(dims.x, dims.z), 0.001);
  // Fit the train's longitudinal, vertical and lateral axes independently.
  // Uniform scaling used to let a wide/tall source mesh become visibly too short,
  // leaving an oversized gap between adjacent vehicles after consist placement.
  const lengthScale = targetLength / long;
  const widthScale = targetWidth / short;
  const heightScale = targetHeight / Math.max(dims.y, 0.001);
  if (dims.x >= dims.z) {
    model.scale.multiply(new THREE.Vector3(lengthScale, heightScale, widthScale));
  } else {
    model.scale.multiply(new THREE.Vector3(widthScale, heightScale, lengthScale));
  }
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= bounds.min.y;
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if ('envMapIntensity' in material) material.envMapIntensity = Math.min(1.1, material.envMapIntensity || 0.8);
        material.needsUpdate = true;
      }
    }
  });
  return model;
}

export function attachVandeBharatGLB(vehicle, built, isCab = false, isRear = false) {
  const mount = vehicle?.m;
  if (!mount || !built) return;
  const file = isCab ? VANDE.cab : VANDE.coach;
  const keep = [built.pantoMesh, ...(built.doorPanels || []).map((panel) => panel.mesh)].filter(Boolean);

  loadModel(file).then((source) => {
    if (!mount.parent) return;
    // Preserve the existing animated doors and pantograph, but use the supplied
    // trainset GLB for the vehicle body, windows, underframe, bogies and nose.
    mount.updateMatrixWorld(true);
    // Keep animation attachments in their original inner-group coordinate space.
    const retained = new Set();
    for (const object of keep) object.traverse((child) => retained.add(child));
    mount.traverse((object) => {
      if (object.isMesh && !retained.has(object)) object.visible = false;
    });
    const model = fitModel(source, Math.max(8, vehicle.len - 0.12), 4.35, 3.35);
    if (isRear) model.rotation.y = Math.PI;
    model.name = `glb-${file}`;
    mount.add(model);
    vehicle.glbModel = model;
  }).catch((error) => {
    console.error(`[LocoPilot] Vande Bharat GLB load failed for ${vehicle.type} (${file}) at ${modelURL(file)}.`, error);
  });
}

export function attachRollingStockGLB(vehicle, spec, index = 0) {
  if (!vehicle?.m || !vehicle?.type) return;
  const isLoco = index === 0 || ['wap7', 'wap5', 'wap4', 'wag9', 'wdm3a', 'emucab', 'emuend'].includes(vehicle.type);
  const file = isLoco
    ? LOCOS[vehicle.type]
    : (spec.rakeKind === 'freight' ? WAGONS[vehicle.type] : COACHES[spec.rakeKind]);
  // No supplied GLB exists for WAP-4, tankers, BCN, containers or brake vans.
  // Keep those exact vehicle types on their existing procedural meshes; never
  // substitute a visually incompatible locomotive/coach/wagon model.
  if (!file) return;

  const mount = vehicle.m;
  const fallbackLevels = mount.levels ? [...mount.levels] : [];
  loadModel(file).then((source) => {
    // A train may have been rebuilt while the network request was in flight.
    if (!mount.parent) return;
    const model = fitModel(source, Math.max(8, vehicle.len - 0.12), isLoco ? 4.45 : 4.15, 3.35);
    // Remove only procedural LOD body meshes; retain gameplay attachments.
    for (const level of fallbackLevels) {
      if (level.object?.parent === mount) {
        mount.remove(level.object);
        level.object.visible = false;
      }
    }
    if (mount.levels) mount.levels.length = 0;
    model.name = `glb-${file}`;
    mount.add(model);
    vehicle.glbModel = model;
  }).catch((error) => {
    console.error(`[LocoPilot] GLB load failed for ${vehicle.type} (${file}) at ${modelURL(file)}; retaining the matching procedural vehicle.`, error);
  });
}
