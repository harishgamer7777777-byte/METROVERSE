import * as T from 'three';

export const coast={edge:-250,west:-920,north:38,south:124};
export const coastalLocations=[
  {name:'West Causeway',x:-150,z:80},
  {name:'Sable Beach',x:-239,z:66},
  {name:'Sable Marina',x:-271,z:80},
  {name:'Outer Buoy',x:-317,z:57},
  {name:'Whale Passage',x:-490,z:68},
  {name:'Pelagic Shoals',x:-552,z:104},
  {name:'Bluewater Reserve',x:-810,z:77}
];
export function isCoastal(x,z){
  return x>=coast.west&&x<=-148&&z>=coast.north&&z<=coast.south;
}
export function isWater(x,z){
  return isCoastal(x,z)&&x<coast.edge&&!(x>-282&&Math.abs(z-80)<4.3);
}
const boxGeo=new T.BoxGeometry(1,1,1);
const ovalGeo=new T.SphereGeometry(1,16,9);
const materials=new Map();
function mesh(parent,geometry,color,x,y,z,sx,sy,sz){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.52,side:T.DoubleSide}));
  const item=new T.Mesh(geometry,materials.get(color));
  item.position.set(x,y,z);
  item.scale.set(sx,sy,sz);
  parent.add(item);
  return item;
}
function palm(scene,x,z,angle){
  const palm=new T.Group();
  palm.position.set(x,0,z);
  palm.rotation.y=angle;
  scene.add(palm);
  for(let i=0;i<7;i++){
    const trunk=mesh(palm,new T.CylinderGeometry(.12-i*.006,.17-i*.007,.65,7),0x8e735a,i*i*.013,.3+i*.57,0,1,1,1);
    trunk.rotation.z=-i*.075;
  }
  for(let i=0;i<8;i++){
    const pivot=new T.Group();
    pivot.rotation.y=i*Math.PI/4;
    pivot.rotation.z=-.28;
    pivot.position.set(.48,4.03,0);
    palm.add(pivot);
    mesh(pivot,ovalGeo,i%2?0x4a8c58:0x5c9d5a,1.16,0,0,1.3,.07,.24);
  }
}
function boatShape(scene,personal,color){
  const model=new T.Group();
  const rows=personal?
    [[-1.22,.23],[-.92,.49],[.25,.5],[.83,.39],[1.35,.035]]:
    [[-2.06,.69],[-1.63,.98],[-.35,1.04],[.79,.87],[1.57,.45],[2.16,.025]];
  const pos=[],indices=[];
  for(const [z,w] of rows)pos.push(-w,.42,z,-w*.65,.045,z,w*.65,.045,z,w,.42,z);
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<4;j++){
    const a=i*4+j,b=i*4+(j+1)%4;
    indices.push(a,b,a+4,b,b+4,a+4);
  }
  const end=(rows.length-1)*4;
  indices.push(0,1,2,0,2,3,end,end+2,end+1,end,end+3,end+2);
  const hull=new T.BufferGeometry();
  hull.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  mesh(model,hull,color,0,0,0,1,1,1);
  if(personal){
    mesh(model,ovalGeo,0x222f3b,0,.52,-.35,.28,.15,.57);
    mesh(model,ovalGeo,0xe8edf0,0,.64,.57,.28,.31,.33);
    mesh(model,boxGeo,0x233245,0,.91,.55,.61,.07,.12);
  }else{
    mesh(model,boxGeo,0xbbb4a6,0,.44,-.37,1.43,.065,2.1);
    mesh(model,ovalGeo,0x29445c,0,.73,.4,.62,.37,.47);
    mesh(model,ovalGeo,0xead6ac,0,.55,-.85,.68,.2,.48);
    for(const side of [-1,1])mesh(model,boxGeo,0xe2e8e5,side*.83,.48,-.29,.08,.12,2.25);
  }
  const wakeGeo=new T.PlaneGeometry(personal?1.8:2.7,personal?5:7);
  const wakeMat=new T.MeshBasicMaterial({color:0xcdfff7,transparent:true,opacity:0,depthWrite:false});
  const wake=new T.Mesh(wakeGeo,wakeMat);
  wake.rotation.x=-Math.PI/2;
  const alpha=document.createElement('canvas');
  alpha.width=64;alpha.height=128;
  const c=alpha.getContext('2d');
  const fade=c.createLinearGradient(0,0,0,128);
  fade.addColorStop(0,'#000');fade.addColorStop(.42,'#bbb');fade.addColorStop(1,'#000');
  c.fillStyle=fade;c.beginPath();c.moveTo(0,0);c.lineTo(64,0);c.lineTo(39,128);c.lineTo(25,128);c.closePath();c.fill();
  wakeMat.alphaMap=new T.CanvasTexture(alpha);
  wake.position.set(0,.01,personal?-3.1:-4.7);
  model.add(wake);
  scene.add(model);
  return {model,wake};
}
function seaLife(scene){
  const whales=[[-485,65],[-553,104],[-790,76],[-868,99]].map(([x,z],i)=>{
    const root=new T.Group(),tail=new T.Group();
    scene.add(root);
    const skin=i?0x526779:0x39596c;
    mesh(root,ovalGeo,skin,0,-.3,.75,1.27,.77,3.95);
    mesh(root,ovalGeo,0xb1c3c4,0,-.72,1.06,.91,.43,2.54);
    mesh(root,ovalGeo,skin,0,-.43,-2.88,.58,.35,2.03);
    mesh(root,ovalGeo,skin,0,.19,-2.14,.16,.46,.58).rotation.x=-.5;
    for(const side of [-1,1]){
      mesh(root,ovalGeo,skin,side*1.21,-.45,.73,1.34,.13,.49).rotation.y=side*.36;
      mesh(root,ovalGeo,0x172937,side*.99,-.06,2.79,.055,.055,.07);
    }
    tail.position.set(0,-.35,-4.12);
    root.add(tail);
    for(const side of [-1,1])mesh(tail,ovalGeo,skin,side*.71,0,-.72,1.13,.15,.53).rotation.y=-side*.26;
    const spray=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(
      Array.from({length:24},(_,j)=>[Math.sin(j*2)*j*.025,j*.12,2+Math.cos(j*3)*j*.021]).flat(),3)),
      new T.PointsMaterial({color:0xd9f9f9,size:.115,transparent:true,opacity:.68,depthWrite:false}));
    root.add(spray);
    return {root,tail,spray,x,z,i};
  });
  const bodies=new T.InstancedMesh(ovalGeo, new T.MeshStandardMaterial({color:0x9bdbcc,roughness:.43}),60);
  const tails=new T.InstancedMesh(new T.ConeGeometry(.15,.28,5),new T.MeshStandardMaterial({color:0x4b9697}),60);
  bodies.frustumCulled=tails.frustumCulled=false;
  scene.add(bodies,tails);
  const dummy=new T.Object3D();
  return (time,p)=>{
    for(const whale of whales){
      const {root,tail,spray,x,z,i}=whale;
      root.visible=Math.hypot(p.x-x,p.z-z)<130;
      if(!root.visible)continue;
      const a=time*.11+i*2.7;
      const surface=Math.sin(time*.42+i*1.7);
      root.position.set(x+Math.cos(a)*16,-.53+surface*.62,z+Math.sin(a)*7);
      root.rotation.y=Math.atan2(-Math.sin(a)*16,Math.cos(a)*7);
      root.rotation.x=.08*Math.sin(time*.81+i);
      tail.rotation.x=Math.sin(time*2+i)*.34;
      spray.visible=surface>.86;
      spray.material.opacity=Math.max(0,(surface-.84)*3.8);
    }
    const schools=[[-419,53],[-510,92],[-573,107]];
    bodies.visible=tails.visible=schools.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<105);
    if(!bodies.visible)return;
    for(let i=0;i<60;i++){
      const [x,z]=schools[Math.floor(i/20)],a=time*.57+i*.46,r=2.5+(i%5)*.83;
      const heading=-a;
      dummy.position.set(x+Math.cos(a)*r,-.19+Math.sin(time*2+i)*.067,z+Math.sin(a)*r*.72);
      dummy.rotation.set(0,heading,0);
      dummy.scale.set(.11,.09,.31);
      dummy.updateMatrix();bodies.setMatrixAt(i,dummy.matrix);
      dummy.position.x-=Math.sin(heading)*.31;
      dummy.position.z-=Math.cos(heading)*.31;
      dummy.rotation.x=Math.PI/2;dummy.scale.setScalar(.8);
      dummy.updateMatrix();tails.setMatrixAt(i,dummy.matrix);
    }
    bodies.instanceMatrix.needsUpdate=tails.instanceMatrix.needsUpdate=true;
  };
}
export function buildCoast(scene,solid,body,physicsLib,sign){
  solid(-201,-.33,81,102,.66,86,0xe1c49b);
  solid(-585,-5.3,81,670,.6,86,0x528f92);
  solid(-255,.05,80,54,.21,8,0x947562);
  for(let x=-280;x<=-231;x+=4){
    mesh(scene,boxGeo,0xbc9d83,x,.173,80,.06,.012,7.9);
  }
  mesh(scene,boxGeo,0x394a52,-192,.015,80,83,.025,10.5);
  for(let x=-230;x<-151;x+=5)mesh(scene,boxGeo,0xf0ce83,x,.031,80,2.5,.012,.13);
  solid(-920,.3,81,1,8,87,0x2c6170).visible=false;
  for(const z of [37.5,124.5])solid(-535,.3,z,775,8,1,0x516d71).visible=false;
  for(const z of [52,108]){
    solid(-152,.7,z,1,1.4,39,0x74837c);
    for(let i=0;i<9;i++)palm(scene,-166-i*9,z+(i%2)*6,i*.73);
  }
  for(const [i,z] of [59,67,95,104].entries()){
    const x=-231+(i%2)*7;
    mesh(scene,new T.ConeGeometry(1.62,.51,12),i%2?0x70bdc0:0xe67364,x,2.18,z,1,1,1);
    mesh(scene,new T.CylinderGeometry(.046,.046,2.15,8),0xf3e9db,x,1.07,z,1,1,1);
    const seat=mesh(scene,boxGeo,0xf3deac,x,.22,z,.72,.17,1.71);
    seat.rotation.y=i*.3;
  }
  sign('SABLE COAST',-167,3,74,Math.PI/2,10);
  sign('SABLE MARINA',-242,2.8,83,Math.PI/2,8.5);
  for(const [x,z] of [[-297,56],[-317,57],[-322,104],[-286,109]]){
    mesh(scene,ovalGeo,0xf58e45,x,.23,z,.38,.67,.38);
    mesh(scene,ovalGeo,0xf3f0d4,x,.33,z,.4,.13,.4);
  }
  const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=96;
  const ctx=texCanvas.getContext('2d'),pixels=ctx.createImageData(96,96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const i=(y*96+x)*4;
    pixels.data[i]=128+Math.sin((x+y)*Math.PI/24+Math.sin(y*Math.PI/24))*23+Math.cos(x*Math.PI/8)*6;
    pixels.data[i+1]=128+Math.sin((x-y*2)*Math.PI/24+Math.cos(x*Math.PI/16))*22+Math.sin(y*Math.PI/8)*7;
    pixels.data[i+2]=238;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const normal=new T.CanvasTexture(texCanvas);
  normal.wrapS=normal.wrapT=T.RepeatWrapping;
  normal.repeat.set(35,8);
  const material=new T.MeshStandardMaterial({color:0x2e8c99,roughness:.47,metalness:.18,normalMap:normal,normalScale:new T.Vector2(.38,.38),transparent:true,opacity:.83,side:T.DoubleSide});
  const surface=new T.Mesh(new T.PlaneGeometry(671,86),material);
  surface.rotation.x=-Math.PI/2;
  surface.position.set(-585,-.12,81);
  scene.add(surface);
  const boats=[{name:'Marina Runabout',personal:false,color:0xf0ac59,x:-271,z:86,top:18,accel:7},
    {name:'Harbor Jet Ski',personal:true,color:0x66dcce,x:-277,z:74,top:24,accel:11,homeHeading:Math.PI},
    {name:'Sable Kayak',personal:true,style:'kayak',color:0xd28a52,x:-292,z:75,top:6,accel:3},
    {name:'Bluewater Airboat',personal:false,style:'airboat',color:0x8b9f71,x:-291,z:90,top:19,accel:8}].map(spec=>{
    const {model,wake}=boatShape(scene,spec.personal,spec.color);
    if(spec.style==='kayak'){
      for(const part of model.children.slice(1))part.visible=false;
      model.scale.set(.73,.73,1.53);
      const paddle=mesh(model,boxGeo,0xddd7bc,0,.57,-.02,1.77,.055,.093);
      paddle.rotation.y=.38;
    }
    if(spec.style==='airboat'){
      const guard=new T.TorusGeometry(.68,.055,7,24);
      mesh(model,guard,0x9da8a3,0,1.12,-1.27,1,1,1);
      const fan=new T.Group();
      fan.position.set(0,1.12,-1.24);
      model.add(fan);
      mesh(fan,boxGeo,0x34434a,0,0,0,1.16,.12,.05);
      mesh(fan,boxGeo,0x34434a,0,0,0,.12,1.16,.05);
      model.userData.fan=fan;
    }
    const physics=body(spec.x,0,spec.z,new physicsLib.Box(new physicsLib.Vec3(.54,.35,1.15)),0);
    physics.type=physicsLib.Body.KINEMATIC;
    const heading=spec.homeHeading??0;
    model.position.set(spec.x,0,spec.z);
    model.rotation.y=heading;
    physics.quaternion.setFromEuler(0,heading,0);
    return {...spec,mesh:model,wake,physics,boat:true,speed:0,heading,condition:100,rest:0,airborne:false};
  });
  return {boats,water:normal,animateWildlife:seaLife(scene)};
}
export function steerBoat(boat,forward,right,brake,dt){
  const p=boat.physics.position;
  boat.speed=T.MathUtils.clamp(boat.speed+forward*boat.accel*dt,-5,boat.top);
  boat.speed*=Math.exp(-dt*(brake?5:forward?.23:.85));
  const turn=-right*dt*(boat.personal?1.8:1.28)*T.MathUtils.clamp(boat.speed/3,-1,1);
  boat.heading+=turn;
  const nx=p.x+Math.sin(boat.heading)*boat.speed*dt,nz=p.z+Math.cos(boat.heading)*boat.speed*dt;
  if(isWater(nx,nz)&&nx<coast.edge-1.6&&nz>coast.north+1.5&&nz<coast.south-1.5&&nx>coast.west+1.5){
    p.x=nx;p.z=nz;
  }else boat.speed*=Math.exp(-dt*14);
  boat.physics.quaternion.setFromEuler(0,boat.heading,0);
  boat.physics.aabbNeedsUpdate=true;
  return turn;
}
export function renderCoast(zone,time,p){
  zone.animateWildlife(time,p);
  zone.water.offset.set(time*.034,time*.022);
  for(const [i,boat] of zone.boats.entries()){
    const p=boat.physics.position;
    if(boat.mesh.userData.fan)boat.mesh.userData.fan.rotation.z=time*(4+Math.abs(boat.speed)*1.1);
    boat.mesh.position.set(p.x,Math.sin(time*1.8+i)*.052-.03,p.z);
    boat.mesh.rotation.y=boat.heading;
    boat.mesh.rotation.z=Math.sin(time*1.36+i)*.034;
    boat.wake.material.opacity=Math.min(.55,Math.abs(boat.speed)/31);
  }
}
