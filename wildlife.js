import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export function createWildlife(scene,park){
  const creatures=[];
  new GLTFLoader().load('/models/fox.glb',gltf=>{
    const size=new T.Box3().setFromObject(gltf.scene).getSize(new T.Vector3());
    const scale=.84/size.y;
    for(const [index,phase] of [0,2.8].entries()){
      const root=new T.Group(),model=clone(gltf.scene);
      root.add(model);
      model.scale.multiplyScalar(scale*(index?.81:1));
      const bounds=new T.Box3().setFromObject(model);
      model.position.y-=bounds.min.y;
      const mixer=new T.AnimationMixer(model);
      const walk=gltf.animations.find(clip=>clip.name.toLowerCase().includes('walk'));
      if(walk)mixer.clipAction(walk).play();
      scene.add(root);
      creatures.push({root,mixer,phase});
    }
  },undefined,error=>console.warn('Wildlife asset could not be loaded',error.message));
  let time=0;
  return (dt,p,interior)=>{
    time+=dt;
    for(const {root,mixer,phase} of creatures){
      root.visible=!interior&&Math.hypot(p.x-park.x,p.z-park.z)<75;
      if(!root.visible)continue;
      const angle=time*.43+phase;
      root.position.set(park.x+Math.cos(angle)*7,.16,park.z+Math.sin(angle)*4.5);
      root.rotation.y=Math.atan2(-Math.sin(angle)*7,Math.cos(angle)*4.5);
      mixer.update(dt);
    }
  };
}
