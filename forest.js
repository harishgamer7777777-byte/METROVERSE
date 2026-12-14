import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const forest={west:148,east:745,north:-141,south:-33};
export const forestLocations=[
  {name:'Fernwild Long Meadow',x:590,z:-80},
  {name:'East Ridge Lookout',x:700,z:-79},
  {name:'East Safari Gate',x:151,z:-80},
  {name:'Fernwild Visitor Center',x:201,z:-69},
  {name:'Sauropod Glade',x:253,z:-104},
  {name:'Horns Meadow',x:285,z:-61},
  {name:'Rex Ridge',x:317,z:-105},
  {name:'Fernwild Hill Lookout',x:432,z:-80},
  {name:'Crestwood Hollow',x:442,z:-110},
  {name:'Stegosaur Basin',x:410,z:-53}
];
export const safariSpecies=[
  {name:'Apatosaurus',model:'Apatosaurus',x:252,z:-104,height:4.2,color:0x78945f,info:'A long-necked herbivore from the Late Jurassic.'},
  {name:'Triceratops',model:'Triceratops',x:284,z:-63,height:2.5,color:0xad865d,info:'A horned herbivore from the Late Cretaceous.'},
  {name:'Tyrannosaurus',model:'Trex',x:316,z:-104,height:4.3,color:0x9d7654,info:'A large theropod from the Late Cretaceous.'},
  {name:'Stegosaurus',model:'Stegosaurus',x:412,z:-54,height:3.1,color:0x988367,info:'A plated herbivore from the Late Jurassic.'},
  {name:'Parasaurolophus',model:'Parasaurolophus',x:443,z:-110,height:3.65,color:0xa88358,info:'A crested hadrosaur from the Late Cretaceous.'}
];
export const inForest=(x,z)=>x>=forest.west&&x<=forest.east&&z>=forest.north&&z<=forest.south;
const revision='9e12c244ad281d644b94e01f23c07bc0f4b46709';
const asset=name=>'https://huggingface.co/datasets/codepawl/quaternius-glb/resolve/'+revision+'/engine/animateddinosaurs__'+name+'/animateddinosaurs__'+name+'.glb';
const unit=new T.BoxGeometry(1,1,1);
const materials=new Map();
function material(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.8,side:T.DoubleSide}));
  return materials.get(color);
}
function mesh(parent,geometry,color,x,y,z,sx=1,sy=1,sz=1){
  const thing=new T.Mesh(geometry,material(color));
  thing.position.set(x,y,z);
  thing.scale.set(sx,sy,sz);
  parent.add(thing);
  return thing;
}
const piece=(parent,color,x,y,z,w,h,d)=>mesh(parent,unit,color,x,y,z,w,h,d);
function tube(points){
  const vertices=[],indices=[],sides=14;
  for(const [i,[x,y,z,rx,ry]] of points.entries()){
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
    const theta=Math.atan2(next[1]-prev[1],next[2]-prev[2]);
    for(let j=0;j<sides;j++){
      const a=j/sides*Math.PI*2;
      vertices.push(x+rx*Math.cos(a),y+ry*Math.sin(a)*Math.cos(theta),z-ry*Math.sin(a)*Math.sin(theta));
    }
  }
  for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
function fallback(root,spec){
  const long=spec.model==='Apatosaurus',horned=spec.model==='Triceratops';
  const plated=spec.model==='Stegosaurus';
  const tall=long?1.5:horned||plated?1.17:1.64;
  const spine=[
    [0,tall,-3.1,.022,.023],[0,tall+.04,-1.85,.14,.15],[0,tall+.03,-.95,.52,.48],
    [0,tall+.07,-.22,.67,.65],[0,tall,.48,.59,.56],
    [0,tall+.22,1.03,.33,.33],[0,tall+(long?1.28:.62),1.57,.21,.23],
    [0,tall+(long?2.12:.92),1.92,.32,.32],[0,tall+(long?2.1:.81),2.43,.21,.185]
  ];
  mesh(root,tube(spine),spec.color,0,0,0);
  const h=tall+(long?2.12:.92);
  const eye=new T.SphereGeometry(.052,10,8);
  for(const side of [-1,1]){
    mesh(root,eye,0x27271a,side*.29,h+.085,2.09);
    if(horned){
      mesh(root,tube([[side*.31,h-.03,1.72,.11,.11],[side*.43,h+.37,1.96,.083,.085],[side*.51,h+.54,2.32,.005,.005]]),0xd1b991,0,0,0);
    }
  }
  if(plated)for(let i=0;i<6;i++)mesh(root,tube([[0,tall+.48,-1.6+i*.39,.14,.23],[0,tall+.96,-1.48+i*.39,.018,.05]]),0xaa6f40,0,0,0);
  const legs=[];
  for(const side of [-1,1])for(const za of horned||long||plated?[-.69,.69]:[-.6]){
    const group=new T.Group();
    group.position.set(side*.42,tall-.16,za);
    root.add(group);
    mesh(group,tube([[0,.18,0,.2,.21],[side*.05,-.37,.13,.18,.18],[side*.07,-.76,.05,.13,.13],[side*.06,-tall+.28,.14,.10,.11],[side*.06,-tall+.2,.37,.09,.07]]),spec.color,0,0,0);
    legs.push(group);
  }
  return legs;
}
function cameraClear(ray,from,to,objects){
  const direction=to.clone().sub(from);
  ray.set(from,direction.normalize());
  ray.far=from.distanceTo(to)-.25;
  return !ray.intersectObjects(objects,false).length;
}
export function createForest(scene,solid,body,C,sign,obstacles){
  solid(446.5,-.45,-87,597,.9,109,0x5b7048);
  solid(446.5,1,forest.north,597,2,.8,0x485b43);
  for(const [x,width] of [[350,404],[659.5,171]])solid(x,1,forest.south,width,2,.8,0x485b43);
  for(const [z,width] of [[-126.5,29],[-65.5,65]])solid(forest.east,1,z,.75,2,width,0x485b43);
  for(const [z,length] of [[-113,56],[-49,32]])solid(150,1,z,.75,2,length,0x506246);
  piece(scene,0x797461,315.5,.026,-80,331,.035,12.5);
  const ramp=piece(scene,0x778067,407,2.38,-80,33,1,11);
  ramp.rotation.z=.171;
  const rampBody=body(407,2.38,-80,new C.Box(new C.Vec3(16.5,.5,5.5)));
  rampBody.quaternion.setFromEuler(0,0,.171);
  rampBody.aabbNeedsUpdate=true;
  sign('HILL LOOKOUT',433,7,-85,0,7);
  mesh(scene,new T.BoxGeometry(280,.055,9),0xc0ac85,600,.027,-80);
  for(const [x,z,angle] of [[682,-79,-.17],[714,-79,.17]]){
    const slope=mesh(scene,new T.BoxGeometry(15,.32,32.46),0x8c7757,x,2.58,z);
    slope.rotation.z=0;
    slope.rotation.y=Math.PI/2;
    slope.rotateX(angle);
    const collider=body(x,2.58,z,new C.Box(new C.Vec3(7.5,.16,16.23)));
    collider.quaternion.setFromEuler(0,Math.PI/2,0);
    collider.quaternion.mult(new C.Quaternion().setFromEuler(angle,0,0),collider.quaternion);
    collider.aabbNeedsUpdate=true;
  }
  sign('FERNWILD LONG MEADOW',548,2.9,-86,0,10);
  solid(435,2.55,-80,23,5.1,12,0x59694f);
  piece(scene,0x8c8069,201,.032,-66,13,.028,17);
  for(let x=153;x<478;x+=9)piece(scene,0xe1c283,x,.052,-80,3,.018,.13);
  sign('FERNWILD SAFARI',159,4.6,-76,-Math.PI/2,12.5);
  const fascia=sign('VISITOR CENTER',201,3.5,-64.73,Math.PI,11);
  for(const x of [195.1,206.9]){
    solid(x,1.53,-65,9.8,3.06,.42,0x76634d);
    piece(scene,0x324d53,x,1.61,-65.23,4.2,1.36,.065);
  }
  solid(201,2.72,-65,2.25,.68,.43,0x76634d);
  for(const x of [190,212])solid(x,1.55,-56.5,.46,3.1,17.3,0x7e6c51);
  solid(201,1.55,-48,22.4,3.1,.46,0x7e6c51);
  piece(scene,0xaba088,201,.023,-56.6,21.7,.04,16.6);
  const roof=piece(scene,0x535b49,201,3.23,-56.5,23.5,.29,18.15);
  const desk=solid(201,.58,-52.2,5.2,1.16,1.12,0x715b49);
  piece(scene,0xced9ba,201,1.19,-52.2,5.3,.069,1.2);
  sign('RESEARCH DESK',201,2.5,-48.28,Math.PI,6.6);
  const hingeX=199.91,z=-65,w=2.17;
  const panel=piece(scene,0x594432,hingeX+w/2,1.16,z,w,2.32,.16);
  const glazing=piece(scene,0x567271,hingeX+1.04,1.69,z-.091,1.61,.68,.031);
  const handle=piece(scene,0xc9b99e,hingeX+1.94,1.08,z-.112,.21,.073,.062);
  const collider=body(hingeX+w/2,1.16,z,new C.Box(new C.Vec3(w/2,1.16,.08)));
  obstacles.push(panel);
  let open=false,angle=0;
  function doorNear(p){
    return Math.abs(p.x-201)<2&&Math.abs(p.z-z)<2.45;
  }
  function toggleDoor(p){
    if(open&&Math.abs(p.x-201)<1.18&&Math.abs(p.z-z)<.67)return;
    open=!open;
  }
  const inside=p=>p.x>190&&p.x<212&&p.z>-65&&p.z<-48;
  function doorFrame(p,dt){
    angle=T.MathUtils.lerp(angle,open?1.48:0,1-Math.exp(-dt*8));
    const place=(mesh,r,offset)=>{
      mesh.position.x=hingeX+Math.cos(angle)*r-Math.sin(angle)*offset;
      mesh.position.z=z+Math.sin(angle)*r+Math.cos(angle)*offset;
      mesh.rotation.y=-angle;
    };
    place(panel,w/2,0);
    place(glazing,1.04,-.091);
    place(handle,1.94,-.112);
    collider.position.copy(panel.position);
    collider.quaternion.setFromEuler(0,-angle,0);
    collider.aabbNeedsUpdate=true;
    roof.visible=fascia.visible=!inside(p);
  }
  const treePositions=[];
  let seed=127;
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<480;i++){
    const x=153+random()*586,z=-138+random()*102;
    const clear=forestLocations.some(location=>Math.hypot(location.x-x,location.z-z)<12.5);
    if(clear||(x>643&&x<677&&z<-76&&z>-139)||(x>688&&Math.abs(z+105)<8)||Math.abs(z+80)<9.6||(x>187&&x<215&&z>-75&&z<-45))continue;
    treePositions.push([x,z,4+random()*6]);
  }
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.115,.23,1,7),material(0x5e4d35),treePositions.length);
  const leaves=new T.InstancedMesh(new T.ConeGeometry(1,1,8),material(0x396144),treePositions.length*2);
  const dummy=new T.Object3D();
  treePositions.forEach(([x,z,h],i)=>{
    dummy.position.set(x,h*.27,z);
    dummy.scale.set(1.55,h*.55,1.55);
    dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    for(let level=0;level<2;level++){
      dummy.position.set(x,h*(.67+level*.19),z);
      dummy.scale.set(h*(.27-level*.06),h*.58,h*(.25-level*.05));
      dummy.updateMatrix();leaves.setMatrixAt(i*2+level,dummy.matrix);
    }
    if(i%4===0)body(x,.52,z,new C.Cylinder(.22,.31,1.04,7));
  });
  scene.add(trunks,leaves);
  const loader=new GLTFLoader(),ray=new T.Raycaster(),origin=new T.Vector3(),target=new T.Vector3();
  const animals=safariSpecies.map(spec=>{
    const root=new T.Group(),base=new T.Group();
    const legs=fallback(base,spec);
    root.add(base);
    scene.add(root);
    root.position.set(spec.x,0,spec.z);
    return {spec,root,base,legs,mixer:null,source:'original',started:false};
  });
  let age=0;
  function tick(dt,p){
    age+=dt;
    doorFrame(p,dt);
    for(const [i,animal] of animals.entries()){
      const {spec,root,base,legs}=animal;
      const distance=Math.hypot(spec.x-p.x,spec.z-p.z);
      root.visible=distance<108;
      if(distance<160&&!animal.started){
        animal.started=true;
        loader.load(asset(spec.model),gltf=>{
          const model=gltf.scene;
          const dimensions=new T.Box3().setFromObject(model).getSize(new T.Vector3());
          model.scale.multiplyScalar(spec.height/Math.max(.01,dimensions.y));
          const bounds=new T.Box3().setFromObject(model);
          model.position.y-=bounds.min.y;
          model.position.z-=(bounds.min.z+bounds.max.z)*.5;
          animal.mixer=new T.AnimationMixer(model);
          const walk=gltf.animations.find(clip=>/walk/i.test(clip.name));
          if(walk)animal.mixer.clipAction(walk).play();
          base.visible=false;
          root.add(model);
          animal.source='glb';
        },undefined,()=>{});
      }
      if(!root.visible)continue;
      const a=age*(i===2?.25:.18)+i*2;
      const x=spec.x+Math.cos(a)*6,z=spec.z+Math.sin(a)*4;
      root.position.set(x,.015,z);
      root.rotation.y=Math.atan2(-Math.sin(a)*6,Math.cos(a)*4);
      animal.mixer?.update(dt*.66);
      if(base.visible)legs.forEach((leg,index)=>leg.rotation.x=Math.sin(age*3+index*Math.PI)*.31);
    }
  }
  function observe(p,seen){
    origin.set(p.x,p.y+.8,p.z);
    return animals.filter(animal=>!seen.has(animal.spec.name)&&animal.root.visible)
      .find(({root})=>Math.hypot(p.x-root.position.x,p.z-root.position.z)<18&&
        cameraClear(ray,origin,target.set(root.position.x,1.45,root.position.z),obstacles));
  }
  return {tick,inside,doorNear,toggleDoor,doorOpen:()=>open,observe,desk,animals};
}
