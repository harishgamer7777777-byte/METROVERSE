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

export function createStreetDogs(scene){
  const basic=new Map();
  const block=new T.BoxGeometry(1,1,1),round=new T.SphereGeometry(1,12,8);
  function part(parent,geometry,color,x,y,z,sx,sy,sz){
    if(!basic.has(color))basic.set(color,new T.MeshStandardMaterial({color,roughness:.9}));
    const mesh=new T.Mesh(geometry,basic.get(color));
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    parent.add(mesh);
    return mesh;
  }
  const dogs=[
    {x:-34,z:9,name:'Chai',coat:0xa77651,mark:0xe7c6a2},
    {x:46,z:-9,name:'Pepper',coat:0x504641,mark:0xd8bc9d},
    {x:-84,z:48,name:'Biscuit',coat:0xcc9c60,mark:0xf0d4ae},
    {x:-212,z:78,name:'Pebble',coat:0x78716a,mark:0xcdc3b8}
  ].map((dog,index)=>{
    const root=new T.Group(),legs=[];
    const chest=part(root,round,dog.coat,0,.43,-.02,.22,.22,.43);
    part(root,round,dog.mark,0,.37,.21,.15,.15,.2);
    const head=part(root,round,dog.coat,0,.61,.32,.16,.15,.19);
    part(root,round,dog.mark,0,.54,.47,.115,.086,.13);
    part(root,round,0x29272a,0,.57,.572,.054,.036,.033);
    for(const side of [-1,1]){
      const ear=part(root,block,dog.coat,side*.122,.713,.275,.079,.19,.06);
      ear.rotation.z=side*.29;
      part(root,round,0x202229,side*.107,.626,.438,.022,.023,.014);
      for(const z of [-.268,.246]){
        const pivot=new T.Group();
        pivot.position.set(side*.132,.34,z);
        root.add(pivot);
        part(pivot,round,dog.coat,0,-.128,0,.061,.16,.068);
        part(pivot,round,dog.mark,0,-.259,.031,.064,.051,.087);
        legs.push(pivot);
      }
    }
    const tail=new T.Group();
    tail.position.set(0,.465,-.36);
    root.add(tail);
    const tip=part(tail,round,dog.coat,0,.135,-.13,.049,.064,.206);
    tip.rotation.x=.75;
    root.scale.setScalar(.88+index*.10);
    scene.add(root);
    return {...dog,root,legs,tail,chest,head,phase:index*1.9,greet:0};
  });
  let time=0;
  function update(dt,p,hidden){
    time+=dt;
    for(const dog of dogs){
      dog.root.visible=!hidden&&Math.hypot(p.x-dog.x,p.z-dog.z)<56;
      if(!dog.root.visible)continue;
      dog.greet=Math.max(0,dog.greet-dt);
      const phase=time*.49+dog.phase;
      if(!dog.greet){
        dog.root.position.set(dog.x+Math.sin(phase)*2.1,.17,dog.z+Math.sin(phase*.5)*1.3);
        dog.root.rotation.y=Math.atan2(Math.cos(phase)*2.1,Math.cos(phase*.5)*.65);
      }else{
        dog.root.rotation.y=Math.atan2(p.x-dog.root.position.x,p.z-dog.root.position.z);
      }
      dog.tail.rotation.y=Math.sin(time*(dog.greet?17:7)+dog.phase)*(dog.greet?.83:.31);
      dog.chest.position.y=.43+Math.sin(time*8)*.013;
      dog.head.rotation.z=dog.greet?Math.sin(time*3)*.10:0;
      dog.legs.forEach((joint,i)=>{joint.rotation.x=dog.greet?0:Math.sin(time*9+i*Math.PI/2)*.29;});
    }
  }
  function nearby(p){
    return dogs.find(dog=>dog.root.visible&&Math.hypot(p.x-dog.root.position.x,p.z-dog.root.position.z)<2.2);
  }
  function pet(dog){dog.greet=3.8;}
  return {update,nearby,pet};
}
