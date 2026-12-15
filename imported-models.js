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
  const { axis = 'z', node, vehicle, keep = [], onMount, rotation = 0, groundNode } = options;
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
    const scale = length / size[axis];
    const reference=groundNode&&model.getObjectByName(groundNode);
    const baseY=reference?new T.Box3().setFromObject(reference).max.y:bounds.min.y;
    alignment.position.set(-center.x, -baseY, -center.z);
    pivot.scale.setScalar(Math.min(scale, width / size.x));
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

export function updateImportedResidents(locals, player, streamModels) {
  for (const [index, local] of locals.entries()) {
    const person = local.model;
    if (!person.visible || Math.hypot(person.position.x - player.x, person.position.z - player.z) > 45) continue;
    if (local.importedVisual) {
      const { pivot, legs } = local.importedVisual;
      const stride = Math.min(1, local.walkSpeed / 1.35);
      const step = local.walkDistance * 5.4;
      pivot.position.y = (-.5 + Math.abs(Math.sin(step)) * stride * .022)/person.scale.y;
      for (let i=0;i<legs.length;i++) legs[i].rotation.x = Math.sin(step+i*Math.PI)*stride*.42;
      continue;
    }
    if (!streamModels || local.importRequested || performance.now() < (local.importRetryAt ?? 0)) continue;
    local.importRequested = true;
    const number = String(index % 20 + 1).padStart(2, '0');
    mountImportedModel(person, 'npc-pack', 1.87/person.scale.y, Infinity, -.5/person.scale.y, {
      axis: 'y',
      node: 'NPC ' + number,
      keep: local.umbrella ? [local.umbrella] : [],
      onMount(pivot) { local.importedVisual = { pivot, legs: rigResident(pivot) }; }
    }).then(loaded => {
      if (loaded) return;
      local.importRequested = false;
      local.importRetryAt = performance.now() + 5000;
    });
    break;
  }
}

function rigResident(pivot) {
  pivot.updateWorldMatrix(true,true);
  const inverse=pivot.matrixWorld.clone().invert();
  const bounds=new T.Box3();
  const sources=[];
  pivot.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry.clone();
    for(const name of ['position','normal','tangent']){
      const attribute=geometry.getAttribute(name);
      if(!attribute||attribute.array instanceof Float32Array)continue;
      const values=new Float32Array(attribute.count*attribute.itemSize);
      for(let i=0;i<attribute.count;i++)for(let axis=0;axis<attribute.itemSize;axis++)
        values[i*attribute.itemSize+axis]=attribute.getComponent(i,axis);
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,attribute.itemSize));
    }
    geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox);
    sources.push({geometry,material:mesh.material});
  });
  if(bounds.isEmpty())return [];
  const height=bounds.max.y-bounds.min.y;
  const hips=bounds.min.y+height*.48;
  const root=new T.Bone();
  const legs=[new T.Bone(),new T.Bone()];
  for(const [index,leg] of legs.entries()){
    leg.position.set((index?1:-1)*(bounds.max.x-bounds.min.x)*.16,hips,0);
    root.add(leg);
  }
  pivot.clear();
  pivot.add(root);
  for(const {geometry,material} of sources){
    const points=geometry.getAttribute('position');
    const indices=new Uint16Array(points.count*4);
    const weights=new Float32Array(points.count*4);
    for(let i=0;i<points.count;i++){
      const legWeight=1-T.MathUtils.smoothstep(points.getY(i),hips-height*.06,hips+height*.035);
      indices[i*4+1]=points.getX(i)<0?1:2;
      weights[i*4]=1-legWeight;
      weights[i*4+1]=legWeight;
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    const mesh=new T.SkinnedMesh(geometry,material);
    pivot.add(mesh);
    pivot.updateWorldMatrix(true,true);
    mesh.bind(new T.Skeleton([root,...legs]),mesh.matrixWorld);
    mesh.frustumCulled=false;
  }
  return legs;
}

export function buildImportedDistricts(scene, addCollider) {
  const districts = [
    { key: 'nyc', x: 1075, z: -792, length: 310, width: 330 },
    { key: 'airport', x: 445, z: -899, length: 420, width: 470 }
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
        const newYork=district.key==='nyc';
        mountImportedModel(district.anchor, district.key, district.length, district.width, newYork?.045:0, {
          groundNode:newYork?'CITY_Road_Network':undefined,
          onMount(pivot) {
            pivot.updateWorldMatrix(true, true);
            const bounds = new T.Box3();
            const size = new T.Vector3();
            const center = new T.Vector3();
            const skyline=[];
            pivot.traverse(mesh => {
              if (!mesh.isMesh) return;
              const building=mesh.name.startsWith('CITY_Bldg_')||mesh.parent?.name.startsWith('CITY_Bldg_');
              if(newYork&&!building)return;
              mesh.geometry.computeBoundingBox();
              bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
              bounds.getSize(size);
              if (size.y < 3 || size.x < 2 || size.z < 2 ||
                  size.x > 65 || size.z > 65 || bounds.min.y > 8) return;
              bounds.getCenter(center);
              if(newYork){
                skyline.push({center:center.clone(),size:size.clone()});
                size.x*=.84;
                size.z*=.84;
              }
              addCollider(center, size);
            });
            if(newYork) lightSkyline(district.anchor,skyline);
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

function lightSkyline(anchor,buildings){
  if(!buildings.length)return;
  const material=new T.MeshBasicMaterial({color:0xffffff});
  const accents=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,buildings.length*2);
  const matrix=new T.Object3D();
  const color=new T.Color();
  buildings.forEach(({center,size},i)=>{
    for(const side of [-1,1]){
      matrix.position.copy(center).sub(anchor.position);
      matrix.position.x+=side*size.x*.49;
      matrix.position.z+=size.z*.505;
      matrix.scale.set(.13,size.y*.83,.12);
      matrix.updateMatrix();
      const index=i*2+Number(side>0);
      accents.setMatrixAt(index,matrix.matrix);
      accents.setColorAt(index,color.setHex((i+Number(side>0))%3===0?0xd483ff:0x62f5ff));
    }
  });
  anchor.add(accents);
}
