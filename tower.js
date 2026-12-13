import * as T from 'three';

export const towerLocation={name:'Harborline Tower',x:60,z:-9};
export const towerStops={lobby:{x:55,z:-17,y:.48},office:{x:55,z:-17,y:4.68}};
export function buildTower(scene,solid,body,C,box,sign){
  const floorHeight=4.2;
  const x=60,z=-20,shaftX=64.15,shaftZ=-22;
  const wall=0x60727b,trim=0x233442;
  // These perimeter collision meshes leave genuine openings at the lobby
  // entrance and in both upper slabs, so the same avatar traverses each floor.
  solid(50,4.2,z,.4,8.4,18.3,wall);
  solid(70,4.2,z,.4,8.4,18.3,wall);
  solid(x,4.2,-29,20,8.4,.4,wall);
  for(const sx of [54.4,65.6])solid(sx,4.2,-11,8.8,8.4,.35,wall);
  solid(x,5.53,-11,2.4,5.74,.35,wall);
  sign('HARBORLINE TOWER',x,3.65,-10.79,0,13);
  const {minX,maxX,minZ,maxZ}={minX:62.15,maxX:66.15,minZ:-24,maxZ:-20};
  // The first floor leaves open bays above both flights. The roof stays closed above them.
  for(const side of [51.8,68.2]){
    solid(side,floorHeight-.14,-24.5,3.6,.28,9,0x9aaab0);
  }
  for(const y of [floorHeight,2*floorHeight]){
    const edgeLeft=y===floorHeight?53.6:50;
    const edgeRight=y===floorHeight?66.4:70;
    for(const [left,right,back,front] of [[edgeLeft,minX,-29,-11],[maxX,edgeRight,-29,-11],[minX,maxX,-29,minZ],[minX,maxX,maxZ,-11]]){
      solid((left+right)/2,y-.14,(back+front)/2,right-left,.28,front-back,0x9aaab0);
    }
  }
  for(const y of [1.5,5.7]){
    for(const dx of [-7,-4,4,7])box(scene,x+dx,y,-10.79,2.5,1.36,.055,0x6399a9,0x14242c);
    solid(55,y-.93,-19.3,4,1.14,1.25,0x55646e);
    box(scene,55,y-.32,-19.3,4.15,.12,1.38,0xa9916d);
  }
  const flights=[{x:51.8,moving:true},{x:68.2,moving:false}];
  const run=7.5, rise=floorHeight, lower=-12.5, upper=lower-run, width=2.65;
  const angle=Math.atan2(rise,run);
  const stepCount=22;
  for(const flight of flights){
    // Continuous collision beneath the treads prevents the capsule snagging on risers.
    const ramp=body(flight.x,rise/2-.10,(lower+upper)/2,
      new C.Box(new C.Vec3(width/2,.09,Math.hypot(run,rise)/2)));
    ramp.quaternion.setFromEuler(angle,0,0);
    ramp.aabbNeedsUpdate=true;
    const stepDepth=run/stepCount;
    flight.treads=Array.from({length:stepCount},(_,i)=>{
      const progress=(i+.5)/stepCount;
      return box(scene,flight.x,progress*rise-.094,lower-progress*run,width,.16,stepDepth,
        flight.moving?0x383e44:0x7e9198);
    });
    for(const side of [-1,1]){
      const railX=flight.x+side*(width/2+.09);
      const rail=box(scene,railX,rise/2+.88,(lower+upper)/2,.12,.13,Math.hypot(run,rise),trim);
      rail.rotation.x=angle;
      const guard=body(railX,rise/2+.47,(lower+upper)/2,
        new C.Box(new C.Vec3(.06,.48,Math.hypot(run,rise)/2)));
      guard.quaternion.setFromEuler(angle,0,0);
      guard.aabbNeedsUpdate=true;
      for(const progress of [.1,.3,.5,.7,.9])
        box(scene,railX,progress*rise+.44,lower-progress*run,.09,.89,.09,trim);
    }
    sign(flight.moving?'ESCALATOR UP':'STAIRS',flight.x,2.5,-11.54,0,2.55);
  }
  for(const y of [.04,floorHeight+.04]){
    box(scene,59,y,-15,6,.06,3.2,0x395c68);
    for(const z of [-25.5,-27.2]){
      solid(58.6,y+.36,z,2.25,.68,.83,0x485964);
      box(scene,58.6,y+.73,z,2.4,.10,.94,0x96714f);
      box(scene,58.6,y+1.04,z-.23,.56,.44,.10,0x192832,0x274552);
      box(scene,58.6,y+.80,z+.15,.47,.045,.18,0x303a40);
      solid(60.5,y+.27,z,.65,.50,.67,0x4c7075);
      box(scene,60.5,y+.58,z-.30,.65,.71,.10,0x4c7075);
    }
    for(const x of [54.5,65.5]){
      solid(x,y+.32,-27.75,.61,.60,.61,0x9b7558);
      const plant=new T.Mesh(new T.IcosahedronGeometry(.56,1),new T.MeshStandardMaterial({color:0x3e7756,roughness:.85}));
      plant.position.set(x,y+.97,-27.75);
      scene.add(plant);
    }
  }
  box(scene,55,5.47,-19.7,.58,.48,.12,trim,0x214b59);
  for(const z of [-25,-14])solid(55,4.55,z,2.5,.7,1.65,0x546e75);
  for(const [dx,dz,w,d] of [[0,-28.8,20,.35],[0,-11.2,20,.35],[-9.8,-20,.35,18],[9.8,-20,.35,18]])
    solid(x+dx,8.9,dz,w,1,d,wall);
  box(scene,55,8.43,-17,7,.07,7,0x6c8b74);
  sign('ROOF TERRACE',55,10,-28.59,0,6);
  sign('LIFT · F',shaftX,2.8,-24.2,0,3.6);
  const door=box(scene,x,1.32,-10.98,2.32,2.64,.16,0x305664,0x10252f);
  const doorBody=body(x,1.32,-10.98,new C.Box(new C.Vec3(1.16,1.32,.08)));
  let opened=false;
  const deck=box(scene,shaftX,-.12,shaftZ,3.86,.24,3.86,trim);
  const platform=body(shaftX,-.12,shaftZ,new C.Box(new C.Vec3(1.93,.12,1.93)));
  let level=0,height=0,target=0,riding=false,carrying=false;
  const onDeck=p=>Math.abs(p.x-shaftX)<1.68&&Math.abs(p.z-shaftZ)<1.68&&Math.abs(p.y-height-.48)<.85;
  function doorNear(p){return p.y<1.4&&Math.abs(p.x-x)<1.9&&Math.abs(p.z+11)<2.2;}
  function toggleDoor(p){
    if(opened&&Math.abs(p.x-x)<1.45&&Math.abs(p.z+11)<.68)return;
    opened=!opened;
  }
  const callFloor=p=>Math.round((p.y-.48)/floorHeight);
  const canCall=p=>!riding&&!onDeck(p)&&Math.abs(p.x-shaftX)<1.7&&Math.abs(p.z+18.8)<1.05&&
    callFloor(p)>=0&&callFloor(p)<=2&&callFloor(p)!==level;
  function request(p){
    if(riding||(!onDeck(p)&&!canCall(p)))return false;
    carrying=onDeck(p);
    target=(carrying?(level+1)%3:callFloor(p))*floorHeight;
    riding=true;
    return true;
  }
  let beltTravel=0;
  function tick(dt,player){
    const belt=flights[0];
    beltTravel=(beltTravel+dt*1.15)%(run/stepCount);
    belt.treads.forEach((tread,i)=>{
      const distance=((i+.5)*run/stepCount+beltTravel)%run;
      tread.position.z=lower-distance;
      tread.position.y=distance/run*rise-.094;
    });
    const p=player.position;
    const distance=lower-p.z;
    if(Math.abs(p.x-belt.x)<width/2-.17&&distance>0.13&&distance<run-.04
      &&Math.abs(p.y-(distance/run*rise+.49))<.29&&player.velocity.y<.8){
      const shift=Math.min(dt*1.15,run+.06-distance);
      p.z-=shift;
      p.y+=shift/run*rise;
      player.aabbNeedsUpdate=true;
    }
    door.position.x=T.MathUtils.lerp(door.position.x,opened?62.51:60,1-Math.exp(-dt*9));
    doorBody.position.x=door.position.x;
    doorBody.aabbNeedsUpdate=true;
    if(!riding)return;
    const delta=Math.sign(target-height)*Math.min(Math.abs(target-height),dt*2.55);
    height+=delta;
    deck.position.y=platform.position.y=height-.12;
    platform.aabbNeedsUpdate=true;
    if(carrying){
      player.position.set(shaftX,height+.49,shaftZ);
      player.velocity.setZero();
      player.aabbNeedsUpdate=true;
    }
    if(Math.abs(height-target)<.001){level=Math.round(height/floorHeight);riding=false;}
  }
  function reset(){riding=false;target=height=level*floorHeight;deck.position.y=platform.position.y=height-.12;platform.aabbNeedsUpdate=true;}
  const inside=p=>p.x>50&&p.x<70&&p.z>-29&&p.z<-11;
  return {inside,doorNear,toggleDoor,isOpen:()=>opened,onDeck,canCall,request,tick,reset,riding:()=>riding&&carrying,level:()=>level};
}
