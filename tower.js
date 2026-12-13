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
  for(const y of [floorHeight,2*floorHeight]){
    for(const [left,right,back,front] of [[50,minX,-29,-11],[maxX,70,-29,-11],[minX,maxX,-29,minZ],[minX,maxX,maxZ,-11]]){
      solid((left+right)/2,y-.14,(back+front)/2,right-left,.28,front-back,0x9aaab0);
    }
  }
  for(const y of [1.5,5.7]){
    for(const dx of [-7,-4,4,7])box(scene,x+dx,y,-10.79,2.5,1.36,.055,0x6399a9,0x14242c);
    solid(55,y-.93,-19.3,4,1.14,1.25,0x55646e);
    box(scene,55,y-.32,-19.3,4.15,.12,1.38,0xa9916d);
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
  function tick(dt,player){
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
