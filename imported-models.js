import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const assets = new Map();
const assetRoot = import.meta.env.BASE_URL + 'models/';

async function loadFerrari() {
  const parts = await Promise.all([0, 1, 2].map(async index => {
    const response = await fetch(assetRoot + 'ferrari-' + index + '.bin');
    if (!response.ok) throw new Error('Ferrari download failed: ' + response.status);
    return new Uint8Array(await response.arrayBuffer());
  }));
  const bytes = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return loader.parseAsync(bytes.buffer, assetRoot);
}

function loadAsset(key) {
  if (!assets.has(key)) {
    const request = key === 'ferrari' ? loadFerrari() : loader.loadAsync(assetRoot + key + '.glb');
    assets.set(key, request.catch(error => {
      assets.delete(key);
      throw error;
    }));
  }
  return assets.get(key);
}

export function mountImportedModel(parent, key, length, width, ground, options = {}) {
  const { axis = 'z', node, vehicle, keep = [], onMount, rotation = 0 } = options;
  const fallback = parent.children.filter(part => !keep.includes(part));
  return loadAsset(key).then(({ scene }) => {
    if (!parent.parent) return;
    const source = node ? scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(node)) : scene;
    if (!source) throw new Error('Missing source node: ' + node);
    const model = source.clone();
    if (node) {
      source.updateWorldMatrix(true, false);
      source.matrixWorld.decompose(model.position, model.quaternion, model.scale);
    }
    const pivot = new T.Group();
    const alignment = new T.Group();
    alignment.rotation.y = rotation;
    pivot.add(alignment);
    alignment.add(model);
    pivot.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(pivot);
    const size = bounds.getSize(new T.Vector3());
    if (vehicle && (vehicle === 'aircraft' ? size.z > size.x * 1.08 : size.x > size.z)) {
      alignment.rotation.y += Math.PI / 2;
      pivot.updateMatrixWorld(true);
      bounds.setFromObject(pivot);
      bounds.getSize(size);
    }
    if (bounds.isEmpty() || !Number.isFinite(size[axis]) || size[axis] <= 0 || size.x <= 0) {
      throw new Error('Invalid model bounds');
    }
    const center = bounds.getCenter(new T.Vector3());
    const scale = Math.min(length / size[axis], width / size.x);
    alignment.position.set(-center.x, -bounds.min.y, -center.z);
    pivot.scale.setScalar(scale);
    pivot.position.y = ground;
    parent.add(pivot);
    for (const part of fallback) part.visible = false;
    onMount?.(pivot, fallback);
    return true;
  }).catch(error => {
    console.warn('HPX model could not load: ' + key, error);
    return false;
  });
}

export function updateImportedResidents(locals, player, time, streamModels) {
  for (const [index, local] of locals.entries()) {
    const person = local.model;
    if (!person.visible || Math.hypot(person.position.x - player.x, person.position.z - player.z) > 45) continue;
    if (local.importedVisual) {
      const step = time * 7 + local.phase;
      local.importedVisual.position.y = -.5 + (local.radius ? Math.abs(Math.sin(step)) * .035 : 0);
      local.importedVisual.rotation.z = local.radius ? Math.sin(step) * .026 : 0;
      continue;
    }
    if (!streamModels || local.importRequested || performance.now() < (local.importRetryAt ?? 0)) continue;
    local.importRequested = true;
    const number = String(index % 20 + 1).padStart(2, '0');
    mountImportedModel(person, 'npc-pack', 1.72, .88, -.5, {
      axis: 'y',
      node: 'NPC ' + number,
      keep: local.umbrella ? [local.umbrella] : [],
      onMount(pivot) { local.importedVisual = pivot; }
    }).then(loaded => {
      if (loaded) return;
      local.importRequested = false;
      local.importRetryAt = performance.now() + 5000;
    });
    break;
  }
}

export function buildImportedDistricts(scene, addCollider) {
  const districts = [
    { key: 'nyc', x: 635, z: -765, length: 300, width: 330 },
    { key: 'airport', x: 280, z: -755, length: 260, width: 280 }
  ];
  for (const district of districts) {
    district.anchor = new T.Group();
    district.anchor.position.set(district.x, -.02, district.z);
    scene.add(district.anchor);
  }
  return player => {
    for (const district of districts) {
      const distance = Math.hypot(player.x - district.x, player.z - district.z);
      district.anchor.visible = distance < 500;
      if (!district.loaded && distance < 430 && performance.now() >= (district.retryAt ?? 0)) {
        district.loaded = true;
        mountImportedModel(district.anchor, district.key, district.length, district.width, 0, {
          onMount(pivot) {
            pivot.updateWorldMatrix(true, true);
            const bounds = new T.Box3();
            const size = new T.Vector3();
            const center = new T.Vector3();
            pivot.traverse(mesh => {
              if (!mesh.isMesh) return;
              mesh.geometry.computeBoundingBox();
              bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
              bounds.getSize(size);
              if (size.y < 3 || size.x < 2 || size.z < 2 ||
                  size.x > 65 || size.z > 65 || bounds.min.y > 8) return;
              addCollider(bounds.getCenter(center), size);
            });
          }
        }).then(loaded => {
          if (loaded) return;
          district.loaded = false;
          district.retryAt = performance.now() + 5000;
        });
      }
    }
  };
}
