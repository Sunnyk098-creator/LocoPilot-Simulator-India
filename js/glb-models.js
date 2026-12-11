// Cached GLB rolling-stock visuals. The original procedural meshes remain as a fallback
// until a model has loaded successfully; train physics, spacing and route movement stay unchanged.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
// Resolve assets relative to this module, not the current page URL. This works
// from index.html/game.html, nested previews, local servers and Vercel deployments.
const modelURL = (file) => new URL(`./models/${file}`, import.meta.url).href;
const LOCOS = {
  wap7: 'wap7.glb', wap5: 'wap5.glb', wag9: 'wag9.glb', wdm3a: 'wdm3a.glb',
  vbcab: 'vande-bharat-engine.glb'
};
const COACHES = {
  freight: 'boxn.glb',
  dur: 'duronto.glb', tejas: 'tejas.glb', hum: 'humsafar.glb',
  garib: 'garib.glb', sh: 'blue-passenger-coach.glb',
  raj: 'red-passenger-coach.glb', icf: 'blue-passenger-coach.glb',
  vb: 'vandhe-bharat-coach.glb'
};
const cloneModel = (file) => {
  if (!cache.has(file)) {
    const url = modelURL(file);
    const pending = loader.loadAsync(url).then((gltf) => gltf.scene).catch((error) => {
      // Do not permanently cache a transient 404/network failure; later attempts
      // (for example after the local server is ready) must be able to retry.
      cache.delete(file);
      error.message = `${error?.message || 'GLB load failed'} (URL: ${url})`;
      throw error;
    });
    cache.set(file, pending);
  }
  return cache.get(file);
};

function fitModel(source, targetLength, targetHeight = 4.35, targetWidth = 3.35) {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  // GLB set uses Z as its long axis in the supplied assets; rotate only when X is longer.
  if (size.x > size.z) model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const dims = bounds.getSize(new THREE.Vector3());
  const long = Math.max(dims.x, dims.z, 0.001);
  const short = Math.min(dims.x, dims.z, 0.001);
  const scale = Math.min(targetLength / long, targetHeight / Math.max(dims.y, 0.001), targetWidth / Math.max(short, 0.001));
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= bounds.min.y;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if ('envMapIntensity' in m) m.envMapIntensity = Math.min(1.1, m.envMapIntensity || 0.8);
        m.needsUpdate = true;
      }
    }
  });
  return model;
}

export function attachRollingStockGLB(vehicle, spec, index = 0) {
  if (!vehicle?.m || !vehicle?.type) return;
  const isLoco = index === 0 || ['wap7','wap5','wag9','wdm3a'].includes(vehicle.type);
  const file = isLoco ? LOCOS[vehicle.type] : COACHES[spec.rakeKind];
  if (!file) return;
  const mount = vehicle.m;
  const fallbackLevels = mount.levels ? [...mount.levels] : [];
  cloneModel(file).then((source) => {
    // A train may have been rebuilt while the network request was in flight.
    if (!mount.parent) return;
    const model = fitModel(source, Math.max(8, vehicle.len - 0.6),
      isLoco ? 4.45 : 4.15, 3.35);
    // Remove only the procedural LOD body meshes; retain attached pantographs,
    // doors, lights and other gameplay objects added to the vehicle group.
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
    console.warn(`[LocoPilot] GLB unavailable (${file}); keeping procedural vehicle. URL: ${modelURL(file)}`, error);
  });
}
