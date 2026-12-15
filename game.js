import { profileStorage } from './player-profiles.js';
import { mountImportedModel, buildImportedDistricts, updateImportedResidents } from './imported-models.js';
import { importedHandling, importedFlightLift } from './imported-physics.js';
import { furnishResidence } from './residences.js';
import * as T from 'three';
import { exportSave, reviewSave, importSave } from './saves.js';
import { proving, provingLocations, inProving, buildProving, buildContainerSkyway, buildRampPark, driftPad } from './proving-ground.js';
import { phaseAt, signalAhead, buildSignals } from './traffic-signals.js';
import { buildHome, housePin, bay, hillHomeOffset } from './home.js';
import { buildTower, towerLocation, towerStops } from './tower.js';
import { dressStreets, asphaltSurface } from './streetscape.js';
import { buildCityRoads, streetOffset, streetHalfWidth } from './city-roads.js';
import { cityPatrolZone, patrolSpawn, closestRoadNode, steerPatrol } from './road-pursuit.js';
import { makeDriverTransfer, animateTransfer, driverSeat, roadPosition } from './driver-entry.js';
import { createForest, forest, forestLocations, inForest, safariSpecies } from './forest.js';
import { buildCoast, coast, coastalLocations, isCoastal, isWater, steerBoat, renderCoast } from './marine.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRoadCar, animateRoadCar, renderHuman, turnDriverDoor } from './models.js';
import { createWildlife, createStreetDogs } from './wildlife.js';
import * as C from 'cannon-es';
import { setupCoop } from './multiplayer.js';

const $ = (id) => document.getElementById(id);
const world = new C.World({ gravity: new C.Vec3(0,-20,0) });
world.broadphase = new C.SAPBroadphase(world);
world.defaultContactMaterial.friction = 0;
const scene = new T.Scene();
const updateImportedDistricts = buildImportedDistricts(scene, (center, size) => {
  body(center.x,center.y,center.z,new C.Box(new C.Vec3(size.x/2,size.y/2,size.z/2)));
  const proxy=new T.Object3D();
  proxy.position.copy(center);
  proxy.scale.copy(size);
  obstacles.push(proxy);
});
const camera = new T.PerspectiveCamera(61,innerWidth/innerHeight,0.15,430);
const sky = new T.Color();
scene.fog = new T.Fog(sky,75,255);
const hemisphere = new T.HemisphereLight(0xb4dcff,0x817568,2);
const sun = new T.DirectionalLight(0xffedcf,2.5);
sun.position.set(-45,74,32);
scene.add(hemisphere,sun);
const obstacles = [];
const cube = new T.BoxGeometry(1,1,1);
const materials = new Map();
function material(color, glow = 0) {
  const key = color + ':' + glow;
  if (!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({color,emissive:glow}));
  return materials.get(key);
}
function box(parent,x,y,z,w,h,d,color,glow=0) {
  const mesh = new T.Mesh(cube,material(color,glow));
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  parent.add(mesh);
  return mesh;
}
function body(x,y,z,shape,mass=0) {
  const entity = new C.Body({ mass, shape, fixedRotation: true, position:new C.Vec3(x,y,z) });
  world.addBody(entity);
  return entity;
}
function solid(x,y,z,w,h,d,color) {
  const mesh = box(scene,x,y,z,w,h,d,color);
  body(x,y,z,new C.Box(new C.Vec3(w/2,h/2,d/2)));
  obstacles.push(mesh);
  return mesh;
}
const extent = 150;
box(scene,0,-0.26,0,310,0.5,310,0x283846);
body(0,-0.5,0,new C.Box(new C.Vec3(155,0.5,155)));
for (const sign of [-1,1]) {
  if(sign>0){
    solid(extent,1,-119,1,2,62,0x547482);
    solid(extent,1,-22,1,2,100,0x547482);
    solid(extent,1,102,1,2,96,0x547482);
  }
  else {
    solid(-extent,1,-39,1,2,222,0x547482);
    solid(-extent,1,119,1,2,62,0x547482);
  }
  if(sign>0)solid(0,1,extent,301,2,1,0x547482);
  else for(const x of [-79.5,79.5])solid(x,1,-extent,141,2,1,0x547482);
}
let seed=49;
function random() {
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
const windows = [];
const layout = [];
const stripes = [];
const lamps=[];
let pavementWetness=0;
const roads = [-120,-80,-40,0,40,80,120];
const paintSignals=buildSignals(scene,box,roads);
const asphalt=asphaltSurface();
buildCityRoads(scene,asphalt,roads);
for (const n of roads) {
  for (let q=-147;q<149;q+=4) {
    if (roads.some(r=>Math.abs(q-r)<8)) continue;
    for (const horizontal of [false,true]){
      const cross=n+streetOffset(n,q,horizontal);
      const derivative=(streetOffset(n,q+1,horizontal)-streetOffset(n,q-1,horizontal))*.5;
      stripes.push(horizontal?[q,cross,1.8,.12,-Math.atan(derivative)]:[cross,q,.12,1.8,Math.atan(derivative)]);
    }
  }
}
const laneMarkings = new T.InstancedMesh(cube,material(0xdbad65),stripes.length);
const stripeTransform = new T.Object3D();
stripes.forEach(([x,z,w,d,yaw],index)=>{
  stripeTransform.position.set(x,.026,z);
  stripeTransform.rotation.y=yaw;
  stripeTransform.scale.set(w,.015,d);
  stripeTransform.updateMatrix();
  laneMarkings.setMatrixAt(index,stripeTransform.matrix);
});
scene.add(laneMarkings);
const venues = [
  { name:'Central Metro',x:20,z:20,doorX:20,doorZ:8,kind:'metro',color:0x209a9d },
  { name:'Meridian Bank',x:20,z:-20,doorX:20,doorZ:-8,kind:'bank',color:0xb19d78 },
  { name:'Lumen Jewellery',x:-20,z:20,doorX:-20,doorZ:8,kind:'jewellery',color:0x805292 },
  { name:'Ari’s Apartment',district:'West of downtown',owner:0,x:-20,z:-20,doorX:-20,doorZ:-8,kind:'home',color:0x674f73 },
  { name:'Maya’s Loft',district:'East Avenue',owner:1,x:60,z:20,doorX:60,doorZ:8,kind:'home',color:0x97654f },
  { name:'Kai’s Townhouse',district:'West End',owner:2,x:-60,z:-20,doorX:-60,doorZ:-8,kind:'home',color:0x575686 },
  { name:'Harbor Metro',x:100,z:-100,doorX:100,doorZ:-88,kind:'metro',color:0x1a8391 },
  { name:'Metro General Hospital',x:60,z:60,doorX:60,doorZ:48,kind:'hospital',color:0x71949f },
  { name:'Metro Police Station',x:-20,z:60,doorX:-20,doorZ:48,kind:'police',color:0x4b6695 },
  { name:'Common Ground Café',x:-60,z:20,doorX:-60,doorZ:8,kind:'cafe',color:0xbb7958 },
  { name:'Ironline Gym',x:20,z:60,doorX:20,doorZ:48,kind:'gym',color:0x4e888d },
  { name:'Threadline Outfitters',x:-60,z:60,doorX:-60,doorZ:48,kind:'shop',color:0x946286 },
  {name:'Cedar Boxing Arena',x:-60,z:-60,doorX:-60,doorZ:-48,kind:'boxing',color:0x865458},
  {name:'Foundry Auto Showroom',x:60,z:100,doorX:60,doorZ:88,kind:'showroom',color:0x507782},
  {name:'Cedar Fruit Shop',x:-20,z:100,doorX:-20,doorZ:88,kind:'fruit',color:0x799760},
  {name:'Gripline Tyre Shop',x:100,z:60,doorX:100,doorZ:48,kind:'tyre',color:0x665d80},
  {name:'Oakline Renovations',x:-100,z:60,doorX:-100,doorZ:48,kind:'renovation',color:0xa78563},
  {name:'Afterglow Music Lounge',x:-100,z:100,doorX:-100,doorZ:88,kind:'lounge',color:0x775680}
];
const residenceNames=[
  'Ari’s Apartment','Maya’s Loft','Kai’s Townhouse','Amber Brick House','West End Coach House',
  'Cedar Porch Villa','Northgate Terrace','Foundry Garden Flat','Riverside Steps House','Meridian Courtyard',
  'Canal View House','Ironline Corner Home','Harbor Clerestory House','Market Mews','East Avenue Row House',
  'Lumen Workshop Loft','Sunroom Terrace','Willow Gable','Copper Bay House','Juniper Courtyard',
  'Crescent Bungalow','Pinecrest Narrow House','Meadow Glass House','Oak Lane Duplex','Stone Porch Villa',
  'Fern Gate House','Willow Orchard Cottage','East Grove House'
];
const numberedHome=(number,data)=>({...data,kind:'home',houseNumber:number,
  name:'House '+String(number).padStart(2,'0')+' · '+residenceNames[number-1]});
for(const venue of venues.filter(item=>item.kind==='home')){
  venue.houseNumber=venue.owner+1;
  venue.name='House '+String(venue.houseNumber).padStart(2,'0')+' · '+venue.name;
}
const homeColours=[0xa48675,0x8c9a9b,0xa79b85,0x729088,0x8f8597,0xb19d88];
let nextResidenceNumber=4;
for(let i=0;i<roads.length-1;i++)for(let j=0;j<roads.length-1;j++){
  const x=roads[i]+20,z=roads[j]+20;
  if((x===60&&z===-20)||(x===20&&z===-60)||(i+2*j)%7===0||venues.some(item=>item.x===x&&item.z===z))continue;
  const n=nextResidenceNumber++;
  const side=n%2?1:-1;
  const houseX=x+((n*7)%9-4)*.75,houseZ=z+((n*5)%7-3)*.73;
  venues.push(numberedHome(n,{x:houseX,z:houseZ,lotX:x,lotZ:z,doorX:houseX-2+(n%4)*1.25,
    doorZ:houseZ+side*12,color:homeColours[n%6],district:'Downtown',exterior:true}));
}
const willowLots=[
  {x:543,z:29,w:11,d:15,h:5,c:0xb3957b,wing:1},
  {x:579,z:22,w:15,d:11,h:8,c:0x789498,wing:-1},
  {x:655,z:24,w:12,d:16,h:6,c:0xbab299,wing:1},
  {x:685,z:43,w:13,d:8,h:5,c:0x9a7f78,wing:-1},
  {x:685,z:75,w:10,d:12,h:9,c:0x7f8eab,wing:1},
  {x:650,z:77,w:14,d:10,h:5,c:0xa49877,wing:-1},
  {x:602,z:77,w:13,d:13,h:7,c:0x8b9e91,wing:-1},
  {x:555,z:56,w:17,d:10,h:5,c:0xba9a82,wing:1},
  {x:701,z:-16,w:10,d:8,h:6,c:0x849da1,wing:-1},
  {x:532,z:102,w:12,d:11,h:4.7,c:0xa79d82,wing:1},
  {x:728,z:93,w:14,d:13,h:7.3,c:0x759395,wing:-1}
];
for(const lot of willowLots){
  const n=nextResidenceNumber++;
  const venue=numberedHome(n,{x:lot.x,z:lot.z,doorX:lot.x-lot.w*.25,doorZ:lot.z+lot.d/2+2.1,color:lot.c,district:'Willowbend'});
  lot.venue=venue;
  venues.push(venue);
}
function sign(text,x,y,z,rotation,width=13) {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#15232d';
  ctx.fillRect(0,0,512,96);
  ctx.fillStyle='#b2ffdf';
  ctx.font='bold 43px system-ui';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,256,48,488);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const signMesh=new T.Mesh(new T.PlaneGeometry(width,width*.19),new T.MeshBasicMaterial({map:texture}));
  signMesh.position.set(x,y,z);
  signMesh.rotation.y=rotation;
  scene.add(signMesh);
  return signMesh;
}
function residenceRoof(x,y,z,width,depth,number){
  const style=number%4;
  if(style===0||style===1){
    const pitch=style===0?.34:.24;
    for(const side of [-1,1]){
      const surface=box(scene,x+side*width/4,y+Math.tan(pitch)*width*.25,z,width*.52/Math.cos(pitch),.21,depth+.72,style===0?0x526469:0x996955);
      surface.rotation.z=-side*pitch;
    }
    return;
  }
  if(style===2){
    const roof=box(scene,x,y+.23,z,width+.68,.28,depth+.52,0x546b6d);
    roof.rotation.z=-.10;
    box(scene,x-width*.33,y+.21,z,width*.27,.67,depth*.80,0x697b79);
    return;
  }
  box(scene,x,y+.12,z,width+.67,.28,depth+.60,0x45565e);
  box(scene,x+width*.16,y+.51,z-depth*.10,width*.61,.54,depth*.62,0x728682);
}
function landmark(venue) {
  const {x,z,doorZ,kind,color,name}=venue;
  const side=Math.sign(doorZ-z);
  const front=z+side*8.1;
  if(venue.exterior){
    const n=venue.houseNumber,w=13+(n%5)*1.15,d=14+(n%3)*.75,h=4.6+(n%6)*1.35;
    solid(x,h/2,z,w,h,d,color);
    const wingSide=n%2?-1:1;
    solid(x+wingSide*w*.38,h*.27,z-side*d*.47,w*.52,h*.54,d*.65,color);
    residenceRoof(x,h+.24,z,w,d,n);
    box(scene,x+wingSide*w*.38,h*.54+.18,z-side*d*.47,w*.57,.36,d*.70,0x69787a);
    const facade=z+side*(d*.5+.04);
    for(let bay=0;bay<3+(n%2);bay++){
      const wx=x-w*.33+bay*w*.21;
      box(scene,wx,h*.69,facade,w*.12,1.22,.085,0x779ca6);
      box(scene,wx,h*.69-.66,facade,.97,.10,.19,0xbdb49d);
    }
    if(n%3===0){
      box(scene,x+w*.12,h*.49,facade+side*.65,w*.58,.23,1.28,0x677c7e);
      box(scene,x+w*.12,h*.49+.46,facade+side*1.21,w*.58,.75,.085,0xa2b3b3);
    }else if(n%3===1){
      box(scene,venue.doorX,2.63,facade+side*.8,3.8,.17,1.71,0x61736c);
      for(const sidePost of [-1,1])box(scene,venue.doorX+sidePost*1.64,1.35,facade+side*1.48,.12,2.5,.12,0x8c9280);
    }else box(scene,x-w*.28,h*.57,facade,w*.17,h*.60,.092,0x708d95);
    box(scene,venue.doorX,1.2,facade,2.2,2.40,.12,0x415761);
    box(scene,venue.doorX,.17,venue.doorZ-side*.62,3.35,.23,2.6,0xb2aa98);
    sign(venue.name,venue.doorX,3.2,facade+side*.16,side>0?0:Math.PI,11);
    return;
  }
  const h=kind==='home'?20:kind==='bank'?13:kind==='metro'?5:kind==='hospital'?16:kind==='police'?12:7;
  solid(x,h/2,z,18,h,16,color);
  box(scene,x,h+.35,z,19,.7,17,0x263548);
  box(scene,x,1.7,front,4.2,3.4,.2,0x193049);
  box(scene,x,3.6,front+side*.95,10,.26,1.9,0x9cabb0);
  for(const dx of [-6,6]) {
    box(scene,x+dx,1.9,front,3,2.8,.18,0x366780);
    if(kind==='bank') box(scene,x+dx*1.26,2.6,front+side*.8,.62,5.1,.62,0xd9cfbb);
  }
  for(let y=7;y<h-1;y+=3) box(scene,x,y,front,14,.78,.16,0x6e9fb5);
  sign(name,x,4.55,front+side*.18,side>0?0:Math.PI,14);
  if(kind==='police')box(scene,x,6.1,front,.95,.62,.21,0x87b4ff,0x335ca3);
  if(kind==='hospital'){
    box(scene,x,7.1,front,.65,2.3,.21,0xb63d52,0x64292f);
    box(scene,x,7.1,front,2.3,.65,.22,0xb63d52,0x64292f);
  }
  box(scene,x,.2,doorZ,4,.08,2,0x54a69c);
}
const treeTop = new T.IcosahedronGeometry(2,1);
for (let i=0;i<roads.length-1;i++) for (let j=0;j<roads.length-1;j++) {
  const x=roads[i]+20,z=roads[j]+20;
  if((i+j)%2===0){
    box(scene,x-11,2.05,z-11,.16,4.1,.16,0x394654);
    lamps.push(box(scene,x-11,4.12,z-10.78,.46,.16,.74,0xe6d29b,0x544222));
  }
  const venue=venues.find(candidate=>(candidate.lotX??candidate.x)===x&&(candidate.lotZ??candidate.z)===z);
  const towerBlock=(x===60&&z===-20)||(x===20&&z===-60);
  const park=!towerBlock&&!venue&&(i+2*j)%7===0;
  layout.push({x,z,park});
  box(scene,x,0.08,z,23.6,0.16,23.6,park?0x50735b:0x8b9da6);
  if(towerBlock)continue;
  if(venue){landmark(venue);continue;}
  if (park) {
    for (const dx of [-8,8]) for (const dz of [-8,8]) {
      solid(x+dx,1.25,z+dz,0.65,2.5,0.65,0x62432c);
      const crown=new T.Mesh(treeTop,material(0x367856));
      crown.position.set(x+dx,3.3,z+dz);
      scene.add(crown);
    }
    box(scene,x,0.17,z,2.4,0.05,24,0xc1b9a3);
    continue;
  }
  const style=(i*3+j)%5;
  const h=style===0?43+random()*12:8+Math.floor(random()*12)*2.5;
  const w=15+random()*5,d=15+random()*5;
  solid(x,h/2,z,w,h,d,[0x526b80,0x8f9ead,0x476476,0x647988][(i+j)%4]);
  box(scene,x,h+0.7,z,w*.53,1.4,d*.53,0x354958);
  if(style===0)box(scene,x,h+3,z,.25,5,.25,0x9fa5a8);
  if(style===1)box(scene,x,h+1.35,z,w*.8,2.7,d*.8,0x425d73);
  if(style===2)for(const side of [-1,1])box(scene,x+side*w*.32,h/2,z+d/2+.13,.35,h,.32,0x98aeb1);
  if(style===3)box(scene,x,h+.9,z,w*.66,1.8,d*.76,0x666e65);
  for(let y=2;y<h-0.8;y+=2.5) {
    for(const sign of [-1,1]) {
      for(const bay of [-.32,-.16,0,.16,.32]){
        windows.push([x+bay*w,y,z+sign*(d/2+.045),w*.124,1.15,.09]);
        windows.push([x+sign*(w/2+.045),y,z+bay*d,.09,1.15,d*.124]);
      }
    }
  }
}
const windowMaterial = material(0x618da0,0x121b20);
const glass = new T.InstancedMesh(cube,windowMaterial,windows.length);
const dummy=new T.Object3D();
windows.forEach(([x,y,z,w,h,d],index)=>{
  dummy.position.set(x,y,z);
  dummy.scale.set(w,h,d);
  dummy.updateMatrix();
  glass.setMatrixAt(index,dummy.matrix);
});
scene.add(glass);
dressStreets(scene,roads,layout);
const transitStops=[
  {name:'Cedar Bus Stop',x:-73,z:48,busZ:42.8},
  {name:'Foundry Bus Stop',x:47,z:48,busZ:42.8},
  {name:'East Avenue Bus Stop',x:87,z:-48,busZ:-42.8},
  {name:'West End Bus Stop',x:-33,z:-48,busZ:-42.8}
];
for(const {x,z} of transitStops){
  box(scene,x,2.42,z,4.1,.14,1.65,0x5a7482);
  for(const dx of [-1.89,1.89])box(scene,x+dx,1.2,z,.11,2.4,.13,0x6e8491);
  box(scene,x,.52,z+.43,2.6,.14,.47,0x526b78);
  box(scene,x,1.36,z+.7,3.62,1.73,.09,0x668692);
  sign('CITY BUS STOP',x,2.71,z-.8,Math.PI,3.8);
}
const cityBus=new T.Group();
scene.add(cityBus);
box(cityBus,0,.97,0,2.45,1.43,8.7,0x3a7775);
box(cityBus,0,2.03,0,2.43,.82,8.67,0xced9d3);
box(cityBus,0,2.09,4.36,2.04,.53,.045,0x354e60);
box(cityBus,0,2.54,0,2.49,.18,8.73,0x536674);
for(const side of [-1,1]){
  for(const z of [-2.55,2.65]){
    const wheel=new T.Mesh(new T.CylinderGeometry(.50,.50,.22,16),material(0x202931));
    wheel.rotation.z=Math.PI/2;
    wheel.position.set(side*1.12,.47,z);
    cityBus.add(wheel);
  }
  for(const z of [-3,-1.5,0,1.5,3])box(cityBus,side*1.224,2.04,z,.035,.52,1.23,0x476979);
  box(cityBus,side*.81,.98,4.36,.32,.19,.05,0xffedb8,0x785a32);
  box(cityBus,side*.88,.86,-4.36,.23,.18,.05,0xe15454,0x712329);
}
const busRoute=[
  {x:-117.2,z:42.8},...transitStops.slice(0,2).map(stop=>({x:stop.x,z:stop.busZ,stop})),
  {x:117.2,z:42.8},{x:117.2,z:-42.8},
  ...transitStops.slice(2).map(stop=>({x:stop.x,z:stop.busZ,stop})),{x:-117.2,z:-42.8}
];
let busLeg=1,busWait=0,busAt=null,busRider=false;
cityBus.position.set(busRoute[0].x,0,busRoute[0].z);
function busPrompt(){
  if(busRider){
    const next=Array.from({length:busRoute.length},(_,offset)=>busRoute[(busLeg+offset)%busRoute.length].stop).find(Boolean);
    return busAt?'Get off at '+busAt.name+' · F':'Next stop: '+next.name;
  }
  if(active||indoors||race||transfer||bout)return '';
  const stop=transitStops.find(candidate=>distanceTo(candidate.x,candidate.z)<4.5);
  return !stop?'':busAt===stop?'Board city bus · F':'Wait here for the city bus';
}
function useCityBus(){
  if(!busRider&&(!busAt||busPrompt()!=='Board city bus · F'))return false;
  if(busRider&&!busAt)return true;
  busRider=!busRider;
  if(!busRider)player.position.set(busAt.x,.52,busAt.z);
  else orbit=cityBus.rotation.y;
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
  return true;
}
function tickCityBus(dt){
  if(busWait>0)busWait=Math.max(0,busWait-dt);
  else{
    busAt=null;
    const target=busRoute[busLeg],p=cityBus.position;
    const dx=target.x-p.x,dz=target.z-p.z,distance=Math.hypot(dx,dz);
    if(distance>0){
      const travel=Math.min(distance,dt*13);
      cityBus.rotation.y=Math.atan2(dx,dz);
      p.x+=dx*travel/distance;
      p.z+=dz*travel/distance;
    }
    if(distance<=dt*13){
      p.set(target.x,0,target.z);
      busAt=target.stop??null;
      busWait=busAt?6:0;
      busLeg=(busLeg+1)%busRoute.length;
    }
  }
  if(busRider){
    player.position.set(cityBus.position.x,1.28,cityBus.position.z);
    player.velocity.setZero();
    player.aabbNeedsUpdate=true;
  }
}
const metroTerminals=venues.filter(venue=>venue.kind==='metro');
const railHeight=58;
const railVector=new T.Vector3(metroTerminals[1].doorX-metroTerminals[0].doorX,0,
  metroTerminals[1].doorZ-metroTerminals[0].doorZ);
const railLength=railVector.length();
const railAngle=Math.atan2(railVector.x,railVector.z);
const railBridge=new T.Group();
railBridge.rotation.y=railAngle;
railBridge.position.set((metroTerminals[0].doorX+metroTerminals[1].doorX)/2,railHeight,
  (metroTerminals[0].doorZ+metroTerminals[1].doorZ)/2);
scene.add(railBridge);
box(railBridge,0,-.44,0,4.4,.72,railLength+15,0x58646a);
for(const x of [-1.03,1.03])box(railBridge,x,-.045,0,.11,.13,railLength+15,0xaab2b2);
for(let z=-railLength/2;z<railLength/2;z+=4)
  box(railBridge,0,-.07,z,2.64,.10,.29,0x38464d);
for(const station of metroTerminals){
  box(scene,station.doorX,railHeight-.44,station.doorZ,9,.7,13,0x68717a);
  for(const dx of [-3.4,3.4])box(scene,station.doorX+dx,railHeight/2,station.doorZ+2,.65,railHeight,.65,0x67757b);
  sign(station.name.toUpperCase(),station.doorX,railHeight+2.4,station.doorZ+3,0,7);
}
const metroTrain=new T.Group();
scene.add(metroTrain);
for(const offset of [-5.9,5.9]){
  box(metroTrain,0,.30,offset,2.87,.53,11.25,0x526776);
  box(metroTrain,0,2.39,offset,2.87,.28,11.25,0x526776);
  box(metroTrain,0,1.67,offset+5.55,2.74,.92,.14,0x517585);
  box(metroTrain,0,1.67,offset-5.55,2.74,.92,.14,0x517585);
  for(const side of [-1,1]){
    box(metroTrain,side*1.41,.86,offset,.11,.53,11.10,0x4d9994);
    for(let i=-2;i<=2;i++){
      box(metroTrain,side*1.40,1.61,offset+i*1.84,.12,.80,.13,0x58717e);
      box(metroTrain,side*.97,.72,offset+i*1.84,.58,.20,1.45,0x776e89);
    }
  }
}
metroTrain.rotation.y=railAngle;
let metroFrom=0,metroClock=0,metroRider=false,metroArrived=false;
const metroDwell=7,metroTravel=12;
function metroPrompt(){
  if(metroRider)return metroArrived?'Exit at '+metroTerminals[metroFrom].name+' · F':'Riding to '+metroTerminals[1-metroFrom].name;
  if(active||indoors||race||bout||transfer||busRider)return '';
  const stop=availableVenue();
  if(stop?.kind!=='metro')return '';
  return stop===metroTerminals[metroFrom]&&metroClock<metroDwell?'Board elevated metro · F':'Wait for elevated metro · F';
}
function useMetro(){
  const prompt=metroPrompt();
  if(!prompt)return false;
  if(metroRider){
    if(metroArrived){
      const stop=metroTerminals[metroFrom];
      player.position.set(stop.doorX,.52,stop.doorZ);
      player.velocity.setZero();
      player.aabbNeedsUpdate=true;
      metroRider=false;
    }
  }else if(prompt.startsWith('Board')){
    metroRider=true;
    metroArrived=false;
    orbit=railAngle+(metroFrom?Math.PI:0);
    keys.clear();
    pointerKeys.clear();
  }else{
    const remaining=metroClock<metroDwell?metroDwell-metroClock+metroTravel:metroDwell+metroTravel-metroClock;
    sayCombat('Train arrives in '+Math.ceil(remaining)+' seconds');
  }
  return true;
}
function tickMetro(dt){
  metroClock+=dt;
  if(metroClock>=metroDwell+metroTravel){
    metroClock-=metroDwell+metroTravel;
    metroFrom=1-metroFrom;
    metroArrived=metroRider;
  }
  if(metroClock>=metroDwell)metroArrived=false;
  const from=metroTerminals[metroFrom],to=metroTerminals[1-metroFrom];
  const progress=T.MathUtils.smoothstep(metroClock,metroDwell,metroDwell+metroTravel);
  metroTrain.position.set(T.MathUtils.lerp(from.doorX,to.doorX,progress),railHeight,
    T.MathUtils.lerp(from.doorZ,to.doorZ,progress));
  if(metroRider){
    player.position.set(metroTrain.position.x+Math.sin(railAngle)*4,railHeight+1,metroTrain.position.z+Math.cos(railAngle)*4);
    player.velocity.setZero();
    player.aabbNeedsUpdate=true;
  }
}
tickMetro(0);
const fuelStops=[
  {name:'Cedar Fuel Stop',x:-40,z:-53},
  {name:'East Avenue Fuel Stop',x:80,z:54},
  {name:'Foundry Fuel Stop',x:79,z:-227}
];
for(const stop of fuelStops){
  const side=stop.x<0?-1:1;
  const x=stop.x+side*(stop.z<-150?6.7:7.8);
  box(scene,x,1.03,stop.z,.53,2.06,.65,0x3f786f);
  box(scene,x-side*.28,1.29,stop.z,.04,.48,.43,0xb9ddce);
  box(scene,x,2.23,stop.z,1.22,.15,1.16,0x486a76);
  sign('FUEL',x,2.76,stop.z,0,2.6);
}
function fuelPrompt(){
  if(!active?.roadLights||race||active.airborne)return '';
  const station=fuelStops.find(stop=>distanceTo(stop.x,stop.z)<5.2);
  if(station&&active.fuel<99.8)return 'Refuel · F · 6 HPX Money';
  if(active.fuel<=0)return 'Request emergency fuel · F';
  return '';
}
function useFuelStop(){
  if(!fuelPrompt())return false;
  if(Math.abs(active.speed)>1.4){sayCombat('Stop the vehicle before refuelling');return true;}
  if(fuelStops.some(stop=>distanceTo(stop.x,stop.z)<5.2)&&campaign.credits>=6){
    campaign.credits-=6;
    active.fuel=100;
    saveCampaign();
    sayCombat('Fuel tank full · 6 HPX Money');
  }else if(active.fuel<=0){
    active.fuel=14;
    sayCombat('Roadside assistance added emergency fuel');
  }else sayCombat('Refuelling costs 6 HPX Money');
  active.lowFuelWarned=false;
  return true;
}
function consumeRoadFuel(car,dt,throttle){
  if(race)return throttle;
  const heavy=['loader','haul','tanker'].includes(car.modelSpec?.variant);
  if(car.fuel>0){
    const rate=car.bike?.63:heavy?1.38:1;
    car.fuel=Math.max(0,car.fuel-dt*rate*(.021+Math.abs(car.speed)*.009+Math.abs(throttle)*.065));
  }
  if(car.fuel<=16&&!car.lowFuelWarned){
    car.lowFuelWarned=true;
    sayCombat('Low fuel · Find a marked fuel stop');
  }
  return car.fuel>0?throttle:0;
}
const tower=buildTower(scene,solid,body,C,box,sign);
const home=buildHome(scene,solid,body,C,box,sign);
const castleTrail={name:'Fernwild Castle Ascent',x:740,z:-105};
const castlePin={name:'Fernwild Summit Castle',x:877,z:-105};
const castleY=30;
const castleContains=(x,z)=>x>=744&&x<=953&&z>=-138&&z<=-73;
function castleGround(x,z){
  if(x>=865&&x<=953&&z>=-138&&z<=-73)return castleY;
  if(x>=745&&x<865&&Math.abs(z+105)<6.1)return (x-745)/4;
  return 0;
}
const castleSlope=Math.atan2(30,120),castleRun=Math.hypot(120,30);
const ascent=box(scene,805,14.8,-105,12,.36,castleRun,0x727b74);
ascent.rotation.y=Math.PI/2;
ascent.rotateX(-castleSlope);
const ascentBody=body(805,14.8,-105,new C.Box(new C.Vec3(6,.18,castleRun/2)));
ascentBody.quaternion.setFromEuler(0,Math.PI/2,0);
const ascentPitch=new C.Quaternion();
ascentPitch.setFromEuler(-castleSlope,0,0);
ascentBody.quaternion.mult(ascentPitch,ascentBody.quaternion);
ascentBody.aabbNeedsUpdate=true;
solid(909,14.85,-105.5,88,30.3,65,0x647465);
for(const z of [-111,-99]){
  const edge=box(scene,805,15.37,z,.14,.45,castleRun,0x9d9c86);
  edge.rotation.y=Math.PI/2;
  edge.rotateX(-castleSlope);
  const barrier=body(805,15.37,z,new C.Box(new C.Vec3(.08,.225,castleRun/2)));
  barrier.quaternion.copy(ascentBody.quaternion);
  barrier.aabbNeedsUpdate=true;
}
for(const x of [758,778,798,818,838,858]){
  const height=castleGround(x,-105);
  box(scene,x,(height-1)/2,-105,2.6,Math.max(1,height-1),10.8,0x59645e);
}
sign('SUMMIT CASTLE',738,2.8,-110,0,8);
const castleStone=0x999784,castleTrim=0xb2ab93;
for(const z of [-134,-77])solid(909,castleY+3.5,z,78,7,.65,castleStone);
solid(948,castleY+3.5,-105.5,.65,7,57,castleStone);
for(const z of [-124.25,-86.75])solid(870,castleY+3.5,z,.67,7,20.5,castleStone);
solid(870,castleY+5.6,-105.5,.73,2.8,17,castleStone);
for(const x of [874,943])for(const z of [-129,-82]){
  solid(x,castleY+5,z,6,10,6,castleTrim);
  for(const dx of [-2.4,0,2.4])for(const dz of [-2.4,2.4])
    box(scene,x+dx,castleY+10.44,z+dz,.85,.88,.85,0x7f8378);
}
for(const x of [883,889,895,901,907,913,919,925,931,937])for(const z of [-134,-77])
  box(scene,x,castleY+7.36,z,.88,.72,.86,castleTrim);
box(scene,904,castleY+.018,-105.5,62,.035,51,0xa9a795);
sign('FERNWILD SUMMIT CASTLE',869.58,castleY+4.9,-105.5,-Math.PI/2,15);
for(const z of [-120,-92])solid(927,castleY+4,z,26,8,.48,castleStone);
solid(940,castleY+4,-106,.48,8,28,castleStone);
for(const z of [-115.5,-96.5])solid(914,castleY+4,z,.48,8,9.1,castleStone);
solid(914,castleY+5.7,-106,.48,4.6,9.9,castleStone);
const keepRoof=box(scene,927,castleY+8.15,-106,26.7,.38,28.7,0x5f6663);
for(const z of [-115,-97]){
  solid(925,castleY+.49,z,8.3,.98,2.15,0x82664c);
  for(const x of [922,925,928])box(scene,x,castleY+1.1,z,.59,.24,.56,0xd3b77a);
}
box(scene,926,castleY+.065,-106,19,.035,4,0x814b4f);
const keepRise=3.4,keepRun=11,keepAngle=Math.atan2(keepRise,keepRun);
solid(935.5,castleY+keepRise-.13,-115.27,7.6,.26,8.54,castleTrim);
const keepStair=body(936,castleY+keepRise/2-.1,-105.5,new C.Box(new C.Vec3(1.45,.11,Math.hypot(keepRun,keepRise)/2)));
keepStair.quaternion.setFromEuler(keepAngle,0,0);
keepStair.aabbNeedsUpdate=true;
for(let step=0;step<22;step++){
  const t=(step+.5)/22;
  box(scene,936,castleY+t*keepRise-.068,-100-t*keepRun,2.9,.13,.5,castleTrim);
}
const treasures=[
  {id:'courtyard',name:'Courtyard Coins',x:895,z:-99,y:castleY,reward:20},
  {id:'hall',name:'Keep Jewels',x:931,z:-104,y:castleY,reward:35},
  {id:'gallery',name:'Summit Crown',x:935.5,z:-116.5,y:castleY+keepRise,reward:65}
];
for(const reward of treasures){
  const {x,z,y}=reward;
  box(scene,x,y+.31,z,1.04,.59,.72,0x775747);
  reward.hinge=new T.Group();
  reward.hinge.position.set(x,y+.61,z-.34);
  scene.add(reward.hinge);
  box(reward.hinge,0,.045,.34,1.06,.12,.72,0x9b7751);
  box(scene,x,y+.48,z+.37,.18,.20,.045,0xe5c572,0x927542);
  reward.gem=new T.Mesh(new T.OctahedronGeometry(.22),material(0x8ce0cf,0x3d937f));
  reward.gem.position.set(x,y+1.1,z);
  scene.add(reward.gem);
}
function castleTreasure(){
  if(active||indoors||race||bout||busRider||metroRider)return null;
  return treasures.find(item=>!campaign.castleTreasures.includes(item.id)&&
    distanceTo(item.x,item.z)<2.2&&Math.abs(player.position.y-(item.y+.48))<.87);
}
function collectCastleTreasure(){
  const item=castleTreasure();
  if(!item)return false;
  campaign.castleTreasures.push(item.id);
  campaign.credits+=item.reward;
  saveCampaign();
  sayCombat(item.name+' found · +'+item.reward+' HPX Money');
  return true;
}
function tickCastle(dt,time,p){
  keepRoof.visible=!(p.x>914&&p.x<940&&p.z>-120&&p.z<-92);
  for(const item of treasures){
    const opened=campaign.castleTreasures.includes(item.id);
    item.hinge.rotation.x=T.MathUtils.lerp(item.hinge.rotation.x,opened?-1.13:0,1-Math.exp(-dt*8));
    item.gem.visible=!opened&&distanceTo(item.x,item.z,p)<42;
    if(item.gem.visible)item.gem.rotation.y=time*.0017;
  }
}

function actorShape(radius) {
  return new C.Sphere(radius);
}
const player = body(0,.48,10,actorShape(.48),70);
const avatar = new T.Group();
scene.add(avatar);
box(avatar,0,.6,0,.69,.80,.42,0x35d4ab);
box(avatar,0,1.18,0,.49,.48,.46,0xe7b194);
box(avatar,0,1.4,0,.55,.14,.51,0x202a40);
const legs=[-.2,.2].map(x=>box(avatar,x,.06,0,.29,.55,.29,0x192d4d));
for(const x of [-.44,.44]) box(avatar,x,.59,0,.16,.61,.22,0x35d4ab);
const looks=[
  {name:'Ari',shirt:0x35d4ab,skin:'#e7b194',hair:'#202a40',eyes:'#593c2c',style:0,face:1.01,build:1.03,height:1.04,haircut:'swept'},
  {name:'Maya',shirt:0xe98761,skin:'#ad745a',hair:'#241f2a',eyes:'#312527',style:1,face:.94,build:.91,height:.98,haircut:'long'},
  {name:'Kai',shirt:0x8f9bff,skin:'#ca9071',hair:'#292428',eyes:'#3e514f',style:2,face:1.1,build:1.18,height:1.08,haircut:'crop'},
  {name:'Nila',shirt:0x9274c8,skin:'#89513c',hair:'#20191e',eyes:'#382326',style:1,face:1.08,build:1.10,height:.96,haircut:'braid'},
  {name:'Tara',shirt:0xd2884b,skin:'#c29774',hair:'#392a25',eyes:'#52614a',style:1,face:1.03,build:.97,height:1.05,haircut:'bob'}
];
function paintFace(ctx,look,portrait=false){
  ctx.save();
  ctx.scale(ctx.canvas.width/80,ctx.canvas.height/80);
  ctx.fillStyle=portrait?'#20364a':look.skin;
  ctx.fillRect(0,0,80,80);
  const ellipse=(x,y,w,h,color)=>{
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fillStyle=color;
    ctx.fill();
  };
  if(portrait){
    ellipse(40,83,31*(look.build??1),25,'#'+look.shirt.toString(16));
    ellipse(40,40,28*(look.face??1),35,look.skin);
  }
  ctx.fillStyle=look.hair;
  ctx.beginPath();
  if(look.style===1){
    ctx.moveTo(12,55);ctx.quadraticCurveTo(1,5,33,5);ctx.quadraticCurveTo(79,-3,70,59);
    ctx.lineTo(62,30);ctx.quadraticCurveTo(38,28,34,15);ctx.lineTo(19,33);
  }else{
    ctx.moveTo(11,32);ctx.lineTo(10,14);ctx.quadraticCurveTo(24,0,64,7);
    ctx.lineTo(71,26);ctx.lineTo(56,19);ctx.lineTo(look.style===2?28:35,28);ctx.lineTo(24,18);
  }
  ctx.closePath();
  ctx.fill();
  for(const x of [27,53]){
    ellipse(x,41,7,4.5,'#f9eee5');
    ellipse(x,41,3.3,4.1,look.eyes);
    ellipse(x+1,39.5,1.15,1.15,'#fffdfa');
    ctx.fillStyle=look.hair;
    ctx.fillRect(x-6,33,12,2);
  }
  if(look.style===2){
    ctx.strokeStyle='#263244';
    ctx.lineWidth=2;
    ctx.strokeRect(18,35,18,13);
    ctx.strokeRect(44,35,18,13);
    ctx.beginPath();ctx.moveTo(36,39);ctx.lineTo(44,39);ctx.stroke();
  }
  ellipse(40,53,3.3,1.6,'#92533f');
  ctx.strokeStyle='#683c36';
  ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(32,60);ctx.quadraticCurveTo(40,66,49,59);ctx.stroke();
  if(look.style===0)for(const [x,y] of [[20,50],[23,53],[26,51],[54,51],[57,53],[60,50]])ellipse(x,y,1,1,'#985742');
  ctx.restore();
}
const faces=looks.map(look=>{
  const canvas=document.createElement('canvas');
  canvas.width=128;
  canvas.height=128;
  paintFace(canvas.getContext('2d'),look);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:texture});
});
const facePanel=new T.Mesh(new T.PlaneGeometry(.46,.46),faces[0]);
facePanel.position.set(0,1.18,.234);
avatar.add(facePanel);
function dress(mesh,index) {
  const look=looks[index]||looks[0];
  mesh.userData.appearance={face:look.face,build:look.build,height:look.height,haircut:look.haircut,eyes:look.eyes,shape:index};
  for(const part of [0,5,6])mesh.children[part].material=material(look.shirt);
  mesh.children[1].material=material(look.skin);
  mesh.children[2].material=material(look.hair);
  mesh.children[7].material=faces[index]||faces[0];
}
const portrait=$('portrait').getContext('2d');
let portraitAtlas=null;
function renderCharacterPortrait(index,look){
  if(!portraitAtlas){paintFace(portrait,look,true);return;}
  const width=portraitAtlas.naturalWidth/3,height=portraitAtlas.naturalHeight/2;
  portrait.clearRect(0,0,portrait.canvas.width,portrait.canvas.height);
  portrait.drawImage(portraitAtlas,(index%3)*width+2,Math.floor(index/3)*height+2,
    width-4,height-4,0,0,portrait.canvas.width,portrait.canvas.height);
}
fetch('/hpx-portraits.b64').then(async response=>{
  if(!response.ok)return;
  const image=new Image();
  image.src='data:image/png;base64,'+(await response.text()).trim();
  await image.decode();
  portraitAtlas=image;
  const index=Math.round(T.MathUtils.clamp(Number($('character').value)||0,0,looks.length-1));
  renderCharacterPortrait(index,looks[index]);
}).catch(()=>{});
try{$('character').value=profileStorage.getItem('metroverse-character')||'0';}catch{}
function chooseCharacter(){
  const index=T.MathUtils.clamp(Number($('character').value)||0,0,looks.length-1);
  const look=looks[index]||looks[0];
  const home=venues.find(venue=>venue.owner===index)||venues.find(venue=>venue.owner===0);
  dress(avatar,index);
  renderCharacterPortrait(index,look);
  $('portrait').setAttribute('aria-label',look.name+' portrait');
  $('home-preview').textContent=index>2?look.name+' · Solo free roam':home.name+' · '+home.district;
  try{profileStorage.setItem('metroverse-character',String(index));}catch{}
}
$('character').onchange=chooseCharacter;
chooseCharacter();

for(const [index,venue] of venues.entries()){
  if(venue.kind==='metro')continue;
  const distributedHome=venue.houseNumber>3;
  const x=distributedHome?1760+(venue.houseNumber%6)*26:173+(index%3)*25;
  const z=distributedHome?420+Math.floor(venue.houseNumber/6)*26:-20+Math.floor(index/3)*25;
  venue.room={x,z};
  const outward=Math.sign(venue.doorZ-venue.z);
  function entry(px,pz,side){
    const leaf=box(scene,px,1.2,pz,2.18,2.4,.12,venue.color);
    for(const dx of [-1.24,1.24])box(scene,px+dx,1.28,pz,.22,2.56,.3,0x384855);
    box(scene,px,2.49,pz,2.7,.24,.3,0x384855);
    return {x:px,z:pz,side,leaf,open:false};
  }
  venue.entry=entry(venue.doorX,venue.doorZ-.72*outward,outward);
  venue.exit=entry(x,z-5.6,1);
  solid(x,-.25,z,19,.5,17,0xbac2bd);
  solid(x,2,z-8.5,19,4,.6,0x5a6f82);
  solid(x,2,z+8.5,19,4,.6,0x5a6f82);
  for(const side of [-1,1])solid(x+side*9.5,2,z,.6,4,17,0x526884);
  sign(venue.name,x,3,z+8.17,Math.PI,10);
  box(scene,x,.025,z-5.6,4,.05,2,0x59c9ac);
  if(venue.kind==='lounge'){
    box(scene,x,.045,z+1,10,.075,8,0x392c55);
    solid(x,.34,z+6,11,.68,3,0x4b4058);
    for(const side of [-1,1]){
      solid(x+side*6.2,.56,z+1,2.1,1.12,4.5,0x634969);
      box(scene,x+side*4.6,2.48,z+6.4,.24,2.3,.24,0xd292e8,0x74548e);
      box(scene,x+side*4.2,1.24,z+5.8,.65,1.12,.45,0x20202d);
    }
    for(let tile=-4;tile<=4;tile++)box(scene,x+tile*.9,.094,z+2,.72,.025,.72,0x9771ad,0x62416f);
    sign('AFTERGLOW LIVE',x,2.45,z+8.16,Math.PI,9);
  }
  if(venue.kind==='boxing'){
    box(scene,x,.09,z+2,8,.18,8,0x465985);
    for(const dx of [-4,4])for(const dz of [-2,6])box(scene,x+dx,.78,z+dz,.16,1.55,.16,0xc7d2d8);
    for(const y of [.53,.88,1.23]){
      for(const dx of [-4,4])box(scene,x+dx,y,z+2,.045,.045,8,0xe26c61);
      for(const dz of [-2,6])box(scene,x,y,z+dz,8,.045,.045,0xe26c61);
    }
  }
  if(venue.kind==='showroom'){
    for(const [offset,color,style] of [[-5,0xe95050,'coupe'],[5,0x54b2a9,'utility']]){
      const display=createRoadCar(color,style);
      display.position.set(x+offset,.17,z+3.6);
      display.rotation.y=.38;
      scene.add(display);
    }
  }
  if(['fruit','tyre','renovation'].includes(venue.kind)){
    for(const dx of [-3,0,3]){
      solid(x+dx,.52,z+3.2,2,1.04,1,0x947a61);
      if(venue.kind==='tyre'){
        const tyre=new T.Mesh(new T.TorusGeometry(.26,.115,10,20),material(0x29353d));
        tyre.position.set(x+dx,1.42,z+3.2);
        scene.add(tyre);
        continue;
      }
      for(let i=0;i<3;i++)box(scene,x+dx+(i-1)*.49,1.23,z+3.2,.36,.38,.42,
        venue.kind==='fruit'?[0xe6664d,0xf2ab48,0x829c52][i]:[0x9b8067,0xb2a08a,0xcbba9d][i]);
    }
  }
  if(venue.kind==='home'){
    venue.furnishings=furnishResidence(venue,scene,solid,body,C,box,sign);
  } else if(['cafe','gym','shop'].includes(venue.kind)){
    solid(x,.48,z+3.8,8,.96,1.4,venue.color);
    for(const side of [-1,1]){
      solid(x+side*5.9,.45,z+.4,2.5,.9,1.6,0x586d7b);
      box(scene,x+side*5.9,1.03,z+.4,1.8,.25,.9,venue.color);
    }
  } else if(venue.kind==='police'){
    solid(x,.48,z+3.6,8,.96,1.4,0x526e8d);
    for(const dx of [-6,6]){
      solid(x+dx,.32,z-1,2.1,.64,3.2,0x576e84);
      box(scene,x+dx,.84,z-1.9,2.1,.45,.42,0x576e84);
    }
  } else if(venue.kind==='hospital'){
    solid(x,.48,z+3.5,7,.96,1.25,0x3f7590);
    sign('Reception',x,2.45,z+7.9,Math.PI,7);
    for(const dx of [-5,5]){
      solid(x+dx,.31,z-1,2.4,.62,3.1,0x6b96aa);
      box(scene,x+dx,.65,z-1.8,1.85,.18,.9,0xe2edf0);
      box(scene,x+dx,.61,z-.4,2.25,.14,1.85,0xb6d7da);
    }
  } else {
    solid(x, .55,z+3.6,12,1.1,2,venue.kind==='bank'?0x826e54:0x7c6688);
    for(const offset of [-4,0,4]){
      box(scene,x+offset,1.26,z+3.6,2,.28,.95,0xafd8de);
      if(venue.kind==='jewellery')box(scene,x+offset,1.46,z+3.6,.31,.25,.31,0xf4cb58,0x72551c);
    }
  }
}
const remoteAvatar=avatar.clone(true);
scene.add(remoteAvatar);
remoteAvatar.visible=false;
const coop=setupCoop($,({x,z,heading,look,driving})=>{
  remoteAvatar.visible=true;
  remoteAvatar.position.set(x,.5,z);
  remoteAvatar.rotation.y=heading;
  remoteAvatar.scale.setScalar(driving?1.24:1);
  dress(remoteAvatar,look);
},()=>{remoteAvatar.visible=false;});
let indoors=null;
const locals=[];
const policeStation=venues.find(venue=>venue.kind==='police');
const localNames=['Anika','Ravi','Isha','Dev','Kavya','Vik','Sam','Zoya','Meera','Noah','Priya','Leena'];
const homeLines=[
  'Ravi upstairs says my music is too loud. His delivery boxes are blocking our stairs again.',
  'Anika has a point about the boxes, but she was playing music past midnight.' ,
  'I just got back from the metro. Harbor Station is busy today.',
  'The apartment is a good place to catch up before your next dispatch.'
];
const streetLines=[
  'Press M to find the metro, shops, and Circuit Gate.',
  'The new circuit runs two laps. Bring your best cornering.',
  'The people who live here usually gather inside after a trip downtown.',
  'Meridian Bank and Lumen Jewellery are near the central intersection.'
];
function addLocal(x,z,index,home=null,radius=0,line){
  const model=avatar.clone(true);
  const localLook=[3,0,1,2,4,2,0,3,1,0,4,1][index%localNames.length];
  dress(model,localLook);
  const appearance=model.userData.appearance;
  model.userData.appearance={...appearance,face:appearance.face*(.94+(index%5)*.027),
    build:appearance.build*(.92+(index%6)*.036),shape:index%11};
  model.children[0].material=material(home===policeStation?0x334e9a:[0xbf657c,0x2d829e,0xe3b563,0x619470,0x8181af][index%5]);
  model.scale.setScalar(.87+(index%4)*.07);
  model.visible=false;
  scene.add(model);
  const phase=index*.9;
  locals.push({model,x,z,home,radius,phase,routeDistance:phase*7,walkDistance:0,walkSpeed:0,
    name:localNames[index%localNames.length],line,downUntil:0});
}
for(const [index,block] of layout.entries()){
  addLocal(block.x,block.z,index,null,11.65,streetLines[index%streetLines.length]);
  if(index%2===0)addLocal(block.x,block.z,index+13,null,11.2,streetLines[(index+1)%streetLines.length]);
}
addLocal(-4.8,10,2,null,0,streetLines[1]);
addLocal(5.1,16,5,null,0,streetLines[0]);
addLocal(-5.1,-11,8,null,0,streetLines[3]);
for(const home of venues.filter(venue=>venue.kind==='home'&&Number.isInteger(venue.owner))){
  for(const [index,[dx,dz]] of [[-5,-2],[2,-4],[4,1],[-1,3]].entries()){
    addLocal(home.room.x+dx,home.room.z+dz,home.owner*4+index,home,0,homeLines[index]);
  }
}
addLocal(policeStation.room.x-3,policeStation.room.z+1,0,policeStation,0,'This is Metro Police headquarters.');
addLocal(policeStation.room.x+3,policeStation.room.z+1,4,policeStation,0,'You can find the station on your city map.');
let localTime=0,lastTalk=0;
function updateLocals(dt){
  localTime+=dt;
  const p=position();
  for(const local of locals){
    const {model,x,z,home,radius,phase}=local;
    model.visible=local.downUntil<=localTime&&!race&&home===indoors&&Math.abs(x-p.x)<52&&Math.abs(z-p.z)<52;
    if(!model.visible){local.walkSpeed=0;continue;}
    if(!home&&radius){
      if(weather()==='Rain'&&!local.umbrella){
        const cover=new T.Group();
        cover.position.set(.24,1.35,0);
        const canopy=new T.Mesh(new T.ConeGeometry(.59,.22,12),material(0x455a70));
        canopy.position.y=.27;
        cover.add(canopy);
        box(cover,0,.01,0,.035,.5,.035,0x394651);
        model.add(cover);
        local.umbrella=cover;
      }
      if(local.umbrella)local.umbrella.visible=weather()==='Rain';
    }
    let dx=0,dz=0;
    if(radius){
      const t=local.routeDistance%(radius*8);
      const side=Math.floor(t/(radius*2));
      const offset=t%(radius*2)-radius;
      dx=[offset,radius,-offset,-radius][side];
      dz=[-radius,offset,radius,-offset][side];
      const heading=[Math.PI/2,0,-Math.PI/2,Math.PI][side];
      const turn=Math.atan2(Math.sin(heading-model.rotation.y),Math.cos(heading-model.rotation.y));
      model.rotation.y+=turn*(1-Math.exp(-dt*11));
    }else{
      model.rotation.y=Math.atan2(p.x-x,p.z-z);
    }
    const targetX=x+dx,targetZ=z+dz;
    const gapX=targetX-p.x,gapZ=targetZ-p.z;
    const gap=Math.hypot(gapX,gapZ);
    const clearance=active&&!active.aircraft&&!active.boat?1.8:.8;
    const pace=radius?1.35*T.MathUtils.smoothstep(gap,clearance*.82,clearance+1.1):0;
    local.walkSpeed=T.MathUtils.lerp(local.walkSpeed,pace,1-Math.exp(-dt*7));
    const step=local.walkSpeed*dt;
    local.routeDistance+=step;
    local.walkDistance+=step;
    model.position.set(targetX,radius?.66:.5,targetZ);
    for(const leg of [3,4])model.children[leg].rotation.x=Math.sin(local.walkDistance*5.4+leg*Math.PI)*Math.min(.4,local.walkSpeed*.30);
  }
}
function nearbyLocal(){
  if(active||race)return null;
  return locals.filter(local=>local.model.visible)
    .find(local=>distanceTo(local.model.position.x,local.model.position.z)<3);
}
function talk(){
  if(paused)return;
  const local=nearbyLocal();
  if(!local&&!partnerNearby())return;
  lastTalk=localTime+6;
  const partner=looks[partnerIndex()];
  const comment=profile().hygiene<55?'Let’s make a stop at home so you can freshen up.':campaign.memory==='Help first'?'You came back for me that first night. I haven’t forgotten.':campaign.memory==='Take the lead'?'You called the shots on our first job. Try letting me lead this one.':'I’m with you. Tell me if you want me to hold here.';
  $('conversation').textContent=local?local.name+': '+local.line:partner.name+': '+comment;
  $('conversation').hidden=false;
}
$('talk').onclick=talk;
function availableVenue(){
  if(active)return null;
  if(indoors)return distanceTo(indoors.room.x,indoors.room.z-5.6)<3?indoors:null;
  return venues.find(venue=>distanceTo(venue.doorX,venue.doorZ)<3);
}
function venueDoor(){
  const venue=availableVenue();
  if(!venue?.entry)return null;
  const door=indoors?venue.exit:venue.entry;
  const p=position();
  return Math.abs(p.x-door.x)<1.9&&Math.abs(p.z-door.z)<2.1?door:null;
}
function tickVenueDoors(dt){
  for(const venue of venues){
    if(!venue.entry)continue;
    for(const door of [venue.entry,venue.exit]){
      door.leaf.position.x=T.MathUtils.lerp(door.leaf.position.x,door.x+(door.open?2.28:0),1-Math.exp(-dt*10));
    }
  }
  if(active||race||transfer||bout||busRider)return;
  const venue=availableVenue();
  if(!venue?.entry)return;
  const door=indoors?venue.exit:venue.entry;
  const p=player.position;
  const depth=(p.z-door.z)*door.side;
  if(Math.abs(p.x-door.x)>.86||depth>-.13||depth<-1.55||p.y>1.1)return;
  if(!door.open||Math.abs(door.leaf.position.x-door.x)<1.85){
    p.z=door.z+door.side*.18;
    if(player.velocity.z*door.side<0)player.velocity.z=0;
    player.aabbNeedsUpdate=true;
    return;
  }
  door.open=false;
  if(indoors){
    indoors=null;
    player.position.set(venue.doorX,.52,venue.doorZ+venue.entry.side*.75);
  }else{
    indoors=venue;
    onJobVenue(venue);
    player.position.set(venue.room.x,.52,venue.room.z-4);
  }
  orbit=0;
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
}
function residenceAction(){
  if(active||!indoors?.furnishings)return null;
  return indoors.furnishings.points.find(point=>Math.abs(player.position.y-(point.y+.48))<.9&&distanceTo(point.x,point.z)<1.2)??null;
}
function useResidence(){
  const action=residenceAction();
  if(!action)return false;
  if(action.type==='tv'){
    const television=indoors.furnishings.television;
    television.visible=!television.visible;
    sayCombat(television.visible?'Television on':'Television off');
    return true;
  }
  if(action.type==='shower')profile().hygiene=100;
  else profile().energy=100;
  saveCampaign();
  sayCombat(action.type==='shower'?'Shower complete':action.type==='cook'?'Meal cooked · Energy restored':'Rested · Progress saved');
  return true;
}
function useVenue(){
  if(paused||bout)return;
  if(useScenicFlight()||useFerry()||useMetro()||useCityBus())return;
  if(home.climbing())return;
  if(tower.riding())return;
  if(useFuelStop()||useFoundry())return;
  const homeAction=homePrompt();
  if(homeAction){performHomeAction(homeAction);return;}
  if(jobAction()){performJobAction();return;}
  if(useResidence())return;
  const willowAction=willowHomeAction();
  if(willowAction){
    if(willowAction.type==='tv'){
      willowScreen.visible=!willowScreen.visible;
      sayCombat(willowScreen.visible?'Willowbend TV on':'Willowbend TV off');
    }else{
      if(willowAction.type==='shower')profile().hygiene=100;
      else profile().energy=100;
      saveCampaign();
      sayCombat(willowAction.type==='shower'?'Shower complete':'Energy restored at Willowbend');
    }
    return;
  }
  if(collectCastleTreasure()||petStreetDog()||collectPostcard()||useDive()||useGolf()||useLeisure())return;
  if(!active&&tower.request(position()))return;
  const sighting=safariSpot();
  if(sighting){recordSighting(sighting);return;}
  if(activityAvailable()){
    if(indoors.kind==='showroom')openGarage();
    else if(indoors.kind==='boxing')openBoxing();
    else openActivities();
    return;
  }
  if(race){leaveRace();return;}
  if(!job&&!active&&!indoors&&distanceTo(circuitGate.x,circuitGate.z)<4){enterRace();return;}

}
$('venue').onclick=useVenue;
$('venue').addEventListener('pointerdown',event=>{
  if(!bout)return;
  $('venue').setPointerCapture(event.pointerId);
  pointerKeys.set(event.pointerId,'KeyF');
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  $('venue').addEventListener(event,ev=>pointerKeys.delete(ev.pointerId));

function makeRoadLights(mesh,bike){
  const brake=[],signal=[];
  for(const side of [-1,1]){
    const x=side*(bike?.17:.71),z=bike?-.94:-1.89;
    brake.push(box(mesh,x,bike?.69:.51,z,bike?.12:.26,.073,.038,0xf64545,0xa02b28));
    signal.push([
      box(mesh,x*1.18,bike?.70:.49,z,.11,.071,.044,0xffae36,0xfab146),
      box(mesh,x*1.19,bike?.79:.49,-z,.11,.071,.044,0xffae36,0xfab146)
    ]);
  }
  for(const lamp of [...brake,...signal.flat()])lamp.visible=false;
  return {brake,signal,mode:0};
}
function updateRoadLights(car,time,daylight){
  if(!car.roadLights)return;
  const {brake,signal,mode}=car.roadLights;
  const enabled=!car.robot?.enabled;
  for(const lamp of brake)lamp.visible=enabled&&car===active&&(car.braking||(daylight<.42&&headlamps));
  const flash=Math.floor(time/400)%2===0;
  for(const [index,side] of signal.entries())for(const lamp of side)
    lamp.visible=enabled&&flash&&(mode===3||mode===index+1);
}
function cycleVehicleSignals(){
  if(paused||!active?.roadLights||active.robot?.enabled)return;
  const lights=active.roadLights;
  lights.mode=(lights.mode+1)%4;
  sayCombat(['Indicators off','Left indicator','Right indicator','Hazard lights'][lights.mode]);
}
function makeCar(x,z,color,heading,visualOnly=false,variant=null) {
  const heavy=['loader','haul','tanker'].includes(variant);
  let equipment=null;
  const mesh=createRoadCar(color,heavy?'pickup':variant==='razor'||variant==='strada'?'coupe':variant);
  if(heavy){
    box(mesh,0,.10,-.15,1.95,.20,3.34,0x26303a);
    if(variant==='loader'){
      box(mesh,0,1.36,-.31,1.30,.85,1.03,0x374b55);
      box(mesh,0,1.83,-.31,1.47,.15,1.18,color);
      const boom=new T.Group();
      boom.position.set(0,.68,.43);
      mesh.add(boom);
      for(const x of [-.72,.72]){
        const arm=box(boom,x,.05,.66,.18,.22,1.52,color);
        arm.rotation.x=.22;
      }
      box(boom,0,-.36,1.52,1.88,.37,.48,0x424d54);
      for(let i=-2;i<=2;i++)box(boom,i*.32,-.47,1.76,.22,.09,.23,0x707c81);
      const load=box(boom,0,-.14,1.53,1.53,.32,.36,0xa78c69);
      load.visible=false;
      equipment={type:'bucket',boom,load,on:false,loaded:false};
    }else{
      box(mesh,0,1.27,.89,1.6,.88,1.11,color);
      box(mesh,0,1.37,1.45,1.29,.36,.04,0x345365);
      if(variant==='tanker'){
        const tank=new T.Mesh(new T.CylinderGeometry(.67,.67,2.08,22),material(0xbac9ce));
        tank.rotation.x=Math.PI/2;
        tank.position.set(0,1.08,-.58);
        mesh.add(tank);
        for(const x of [-.65,.65])box(mesh,x,1.08,-.58,.06,.18,1.65,0x3599c1);
        const spray=new T.Group();
        spray.position.set(0,.33,-1.84);
        mesh.add(spray);
        const droplets=Array.from({length:16},()=>box(spray,0,0,0,.036,.04,.086,0x9bcce3,0x446772));
        spray.visible=false;
        equipment={type:'spray',spray,droplets,on:false,water:100,nextPatch:0};
      }else{
        box(mesh,0,1.22,-.62,1.83,1.31,2.0,0x566f80);
        for(let i=-4;i<=4;i++)for(const x of [-.93,.93])
          box(mesh,x,1.23,-.62+i*.20,.045,1.22,.05,0x78909d);
      }
    }
  }
  if(variant==='razor'){
    box(mesh,0,.29,1.73,1.67,.075,.42,0x182027);
    for(const x of [-.58,.58])box(mesh,x,.70,-1.52,.09,.46,.12,0x222a30);
    box(mesh,0,.95,-1.54,1.91,.09,.38,0x222a30);
  }
  if(variant==='strada'){
    for(const x of [-.67,.67]){
      box(mesh,x,.59,-1.33,.20,.058,.48,0x262a31);
      box(mesh,x,.33,-1.83,.18,.13,.14,0x8b969d);
    }
    box(mesh,0,.71,-1.67,1.52,.10,.21,color);
  }
  scene.add(mesh);
  if(visualOnly){mesh.visible=false;return {mesh};}
  const physics=body(x,1.12,z,new C.Box(new C.Vec3(1.03,.63,heavy?2.10:1.86)),heavy?1850:920);
  const car=vehicleDynamics(mesh,physics,heading);
  car.modelSpec={color,variant};
  car.equipment=equipment;
  car.roadLights=makeRoadLights(mesh,false);
  car.steeringRate=heavy?1.19:variant==='razor'?1.57:variant==='strada'?1.93:1.85;
  return car;
}
const utilityButton=document.createElement('button');
utilityButton.type='button';
utilityButton.hidden=true;
utilityButton.style.cssText='position:fixed;right:12px;top:32%;z-index:6';
utilityButton.onclick=toggleWorkEquipment;
document.body.append(utilityButton);
function toggleWorkEquipment(){
  const tool=active?.equipment;
  if(paused||!tool||active.robot?.enabled||active.airborne)return;
  const stopped=Math.abs(active.speed)<1.6;
  if(tool.type==='bucket'&&distanceTo(aggregateBay.x,aggregateBay.z)<4.2&&stopped&&!tool.loaded){
    tool.loaded=true;
    tool.on=true;
    tool.load.visible=true;
    sayCombat('Aggregate loaded · Deliver to Northline Aggregate Drop');
    return;
  }
  if(tool.type==='bucket'&&distanceTo(aggregateDrop.x,aggregateDrop.z)<4.2&&stopped&&tool.loaded){
    tool.loaded=false;
    tool.on=false;
    tool.load.visible=false;
    recordLeisure('aggregateLoads',20,'Aggregate delivered · +20 HPX Money');
    return;
  }
  if(tool.type==='spray'&&distanceTo(waterFill.x,waterFill.z)<4.2&&stopped&&tool.water<99){
    tool.water=100;
    tool.on=false;
    sayCombat('Water tank refilled');
    return;
  }
  if(tool.type==='spray'&&!tool.water){sayCombat('Tank empty · Refill at Northline Water Fill');return;}
  tool.on=!tool.on;
  sayCombat(tool.type==='bucket'?(tool.on?'Loader bucket raised':'Loader bucket lowered'):(tool.on?'Water spray on':'Water spray off'));
}
function updateWorkEquipment(car,dt,time){
  const tool=car.equipment;
  if(!tool)return;
  const on=car===active&&tool.on&&!car.robot?.enabled;
  if(tool.boom)tool.boom.rotation.x=T.MathUtils.lerp(tool.boom.rotation.x,on?-.65:0,1-Math.exp(-dt*6));
  if(tool.spray){
    tool.spray.visible=on&&tool.water>0;
    if(on&&dt>0&&tool.water>0){
      tool.water=Math.max(0,tool.water-dt*6.5);
      tool.nextPatch=Math.max(0,tool.nextPatch-dt);
      const p=car.physics.position;
      if(!tool.nextPatch&&Math.abs(car.speed)<13&&!car.airborne&&roadSurface(p.x,p.z)==='asphalt'){
        markWetRoad(p.x-Math.sin(car.heading)*2.5,p.z-Math.cos(car.heading)*2.5);
        tool.nextPatch=.36;
      }
      if(!tool.water){tool.on=false;sayCombat('Water tank empty');}
    }
    if(tool.spray.visible)tool.droplets.forEach((drop,index)=>{
      const age=(time*.0025+index*.131)%1;
      drop.position.set(((index%8)-3.5)*age*.31,.12+.36*age-.68*age*age,-age*2.9);
    });
  }
}
const transformButton=document.createElement('button');
transformButton.type='button';
transformButton.hidden=true;
transformButton.style.cssText='position:fixed;top:48%;right:12px;z-index:6';
transformButton.onclick=toggleVehicleForm;
document.body.append(transformButton);
function toggleVehicleForm(){
  const car=active;
  if(paused||!car||car.boat||car.aircraft||car.airborne||transfer||race)return;
  if(!car.robot){
    const originalParts=[...car.mesh.children];
    const rig=new T.Group(),paint=car.modelSpec?.color??0xe8b956;
    car.mesh.add(rig);
    box(rig,0,1.66,0,.95,.72,.52,paint);
    box(rig,0,2.22,0,.47,.43,.46,0x374b5d);
    box(rig,0,2.25,.24,.36,.09,.045,0x8af5ed,0x8af5ed);
    const limbs=[];
    for(const side of [-1,1]){
      for(const [x,y,h] of [[side*.65,1.91,.76],[side*.28,1.30,1.08]]){
        const joint=new T.Group();
        joint.position.set(x,y,0);
        rig.add(joint);
        box(joint,0,-h*.5,0,.31,h,.35,paint);
        box(joint,0,-h+.04,.10,.36,.18,.48,0x263542);
        limbs.push(joint);
      }
    }
    car.robot={rig,limbs,originalParts,visibleParts:[],enabled:false,time:0};
  }
  const robot=car.robot;
  robot.enabled=!robot.enabled;
  if(robot.enabled){
    robot.visibleParts=robot.originalParts.filter(part=>part.visible);
    for(const part of robot.visibleParts)part.visible=false;
  }else for(const part of robot.visibleParts)part.visible=true;
  robot.rig.visible=robot.enabled;
  sayCombat(robot.enabled?'Robot form · B to switch back':'Vehicle form');
}

function vehicleDynamics(mesh,physics,heading,bike=false){
  physics.linearDamping=.05;
  const car={mesh,physics,heading,bike,rest:bike ? .48 : .63,speed:0,condition:100,fuel:100,lowFuelWarned:false,impact:0,steer:0,bounce:0,airborne:false,airTime:0,pitch:0,top:27,accel:14};
  physics.addEventListener('collide',({contact,body:other})=>{
    if(car!==active||race||Math.abs(contact.ni.y)>.48||other===player)return;
    const force=Math.abs(contact.getImpactVelocityAlongNormal());
    if(force<5.5||car.impact>.28)return;
    car.condition=Math.max(15,car.condition-Math.round(force*.8));
    car.impact=.42;
    car.bounce=Math.min(.19,force*.009);
    car.speed*=.55;
  });
  return car;
}
function makeBike(x,z,model,heading){
  const mesh=new T.Group();
  scene.add(mesh);
  const radius=['dirt','rally'].includes(model.variant) ? .39 : .34;
  const tire=new T.CylinderGeometry(radius,radius,.18,12);
  const hub=new T.CylinderGeometry(radius*.55,radius*.55,.19,12);
  const wheels=[];
  for(const side of [-1,1]){
    const fork=new T.Group();
    fork.position.set(0,radius,side*.68);
    mesh.add(fork);
    const wheel=new T.Mesh(tire,material(0x171d24));
    const rim=new T.Mesh(hub,material(0xb6c5cc));
    wheel.rotation.z=rim.rotation.z=Math.PI/2;
    fork.add(wheel,rim);
    wheels.push({fork,wheel,rim,front:side>0});
  }
  box(mesh,0,.6,0,.26,.21,1.16,model.color);
  box(mesh,0,.83,-.23,.36,.13,.56,0x202835);
  box(mesh,0,.79,.32,.33,.25,.49,model.color);
  box(mesh,0,1.07,.63,.61,.08,.1,0x384c58);
  box(mesh,0,.84,.77,.22,.1,.11,0xe6fbff,0x527b8a);
  box(mesh,0,.48,0,.28,.27,.42,0x58636c);
  if(model.variant==='cruiser'){
    box(mesh,0,.77,.24,.51,.30,.58,model.color);
    for(const x of [-.29,.29])box(mesh,x,.37,-.35,.11,.14,1.09,0xa7b5bf);
    box(mesh,0,1.05,.56,.65,.065,.08,0x252b35);
  }
  if(model.variant==='scooter'){
    box(mesh,0,.51,.08,.50,.13,.70,0x34404a);
    box(mesh,0,.74,.44,.52,.53,.31,model.color);
    box(mesh,0,.72,-.41,.50,.40,.51,model.color);
  }
  if(model.variant==='circuit'){
    const nose=box(mesh,0,.90,.49,.48,.28,.57,model.color);
    nose.rotation.x=-.27;
    const screen=box(mesh,0,1.09,.43,.34,.18,.08,0x345468);
    screen.rotation.x=-.52;
    for(const x of [-.22,.22]){
      box(mesh,x,.65,.32,.10,.39,.74,model.color);
      box(mesh,x,.53,.21,.11,.07,.32,0xf4efe7);
    }
  }
  if(model.variant==='rally'){
    box(mesh,0,.72,.69,.24,.075,.64,model.color);
    box(mesh,0,1.05,.62,.37,.27,.13,0xeee8d9);
    box(mesh,0,.35,0,.43,.11,.58,0x9da5ab);
  }
  const rider=avatar.clone(true);
  dress(rider,Number($('character').value));
  rider.scale.setScalar(.68);
  rider.position.set(0,.7,-.18);
  rider.children[3].rotation.x=-1;
  rider.children[4].rotation.x=-1;
  rider.visible=false;
  mesh.add(rider);
  const physics=body(x,.65,z,new C.Box(new C.Vec3(.33,.48,1)),185);
  const bike=vehicleDynamics(mesh,physics,heading,true);
  bike.rider=rider;
  bike.roadLights=makeRoadLights(mesh,true);
  bike.steeringRate=model.variant==='circuit'?1.72:model.variant==='rally'?2.47:2.25;
  bike.wheelGeometries=[tire,hub];
  bike.wheels=wheels;
  bike.wheelRadius=radius;
  return bike;
}
let garageOverride=false;
const models=[
  {name:'Metro Compact',desc:'Balanced city hatchback',variant:'compact',color:0xb689ed,top:25,accel:14},
  {name:'Harbor Pickup',desc:'Heavy utility truck',variant:'pickup',color:0xebb065,top:23,accel:12},
  {name:'Volt Coupe',desc:'Fast sports car',variant:'coupe',color:0x53dfbe,top:34,accel:18},
  {name:'Ridge 4×4',desc:'All-purpose utility car',variant:'utility',color:0xe76a69,top:27,accel:15},
  {name:'Comet Street Bike',desc:'Light and quick motorcycle',variant:'street',color:0x60b5ed,top:32,accel:19,bike:true},
  {name:'Razor GT',desc:'Wedge supercar with a fixed rear wing',variant:'razor',color:0xe8be42,top:44,accel:22},
  {name:'Strada Veloce',desc:'Italian-style road supercar with quick turn-in',variant:'strada',color:0xd23146,top:41,accel:21},
  {name:'Circuit GP',desc:'Full-fairing race bike tuned for fast sweepers',variant:'circuit',color:0x2f77e7,top:43,accel:24,bike:true},
  {name:'Apex Rally 450',desc:'Tall enduro bike with quick low-speed steering',variant:'rally',color:0xf87922,top:31,accel:20,bike:true},
  {name:'Foundry Service Van',desc:'Utility van with slower acceleration',variant:'van',color:0xe1ab4c,top:22,accel:10},
  {name:'Ridge Rescue Pickup',desc:'Quick-response utility truck',variant:'pickup',color:0xe84b3e,top:29,accel:16},
  {name:'Sable Sprint R',desc:'Lightweight track coupe',variant:'coupe',color:0xef8354,top:38,accel:23},
  {name:'Fernwild Expedition',desc:'Forest utility 4×4',variant:'utility',color:0x788f50,top:26,accel:17},
  {name:'Quarry Backhoe',desc:'Construction loader with bucket',variant:'loader',color:0xeab637,top:15,accel:9},
  {name:'Foundry Freight Truck',desc:'Heavy box truck',variant:'haul',color:0xc25743,top:21,accel:8},
  {name:'Sable Water Lorry',desc:'Utility truck with a cylindrical water tank',variant:'tanker',color:0x5aadd6,top:20,accel:8},
  {name:'Nightline Cruiser',desc:'Low road bike with twin exhaust',variant:'cruiser',color:0x683a51,top:29,accel:14,bike:true},
  {name:'Metro Step-Through',desc:'Compact city scooter',variant:'scooter',color:0x8ed4ab,top:18,accel:12,bike:true},
  {name:'Westfield H-12 Helicopter',desc:'Vertical lift and hover',variant:'h12',aircraft:'heli',color:0x438a80,top:22,accel:9},
  {name:'Air Guard F-45 Jet',desc:'Fast fictional fighter',variant:'f45',aircraft:'jet',color:0x838e9e,top:48,accel:18},
  {name:'Sable Twin Transport',desc:'Twin-engine runway aircraft',variant:'twin',aircraft:'plane',color:0xdcd8c0,top:33,accel:12},
  {name:'Cedar Club Coupe',desc:'Light retro coupe with quick steering',variant:'coupe',color:0x9d584a,top:32,accel:19},
  {name:'Marina Shuttle',desc:'Utility passenger van',variant:'van',color:0x5a869f,top:24,accel:11},
  {name:'Nightline Sprint',desc:'High-geared road cruiser',variant:'cruiser',color:0x34494c,top:34,accel:18,bike:true},
  {name:'Fernwild Scrambler',desc:'Off-road motorcycle tuned for loose terrain',variant:'rally',color:0xbd955c,top:27,accel:22,bike:true},
  {name:'Trail Dirt Bike',desc:'Stunt motorcycle',variant:'dirt',color:0xffa73f,top:28,accel:17,bike:true},
  {name:'Ferrari Daytona SP3',desc:'Mid-engine supercar',variant:'strada',color:0xd23146,top:43,accel:22,asset:'ferrari'},
  {name:'Koenigsegg Gemera',desc:'Four-seat performance coupe',variant:'coupe',color:0x7f8f9c,top:45,accel:24,asset:'gemera'},
  {name:'Lamborghini Diablo GT',desc:'Classic racing-inspired supercar',variant:'razor',color:0xe8be42,top:40,accel:20,asset:'diablo'},
  {name:'Scania Touring 2026',desc:'Full-size passenger coach',variant:'van',color:0x62aae1,top:19,accel:8,asset:'scania'},
  {name:'C-17B Globemaster III',desc:'Heavy transport aircraft',variant:'twin',aircraft:'plane',color:0xb1b4b8,top:36,accel:12,asset:'globemaster'},
  {name:'F-15 Eagle',desc:'Runway fighter aircraft',variant:'f45',aircraft:'jet',color:0x939da7,top:48,accel:18,asset:'eagle'}
];

function mountGarageModel(vehicle, model) {
  if (!model?.asset) return;
  const aircraft = Boolean(model.aircraft);
  const tuning = importedHandling[model.asset];
  vehicle.importedHandling = tuning;
  if (!aircraft) {
    const collider = vehicle.physics;
    for (const shape of [...collider.shapes]) collider.removeShape(shape);
    collider.addShape(new C.Box(new C.Vec3(tuning.width / 2, tuning.height / 2, tuning.length / 2)));
    collider.mass = tuning.mass;
    collider.updateMassProperties();
    collider.aabbNeedsUpdate = true;
    vehicle.rest = tuning.height / 2;
    vehicle.steeringRate = tuning.steering;
  }
  const lights = vehicle.roadLights;
  const keep = lights ? [...lights.brake,...lights.signal.flat()] : [];
  mountImportedModel(vehicle.mesh, model.asset, aircraft ? 9 : tuning.length, aircraft ? 10 : tuning.width, 0, {
    vehicle: aircraft ? 'aircraft' : 'road',
    rotation: aircraft ? Math.PI : 0,
    keep,
    onMount(pivot, fallback) {
      const robot = vehicle.robot;
      if (!robot) return;
      robot.originalParts.push(pivot);
      if (robot.enabled) {
        pivot.visible = false;
        robot.visibleParts = robot.visibleParts.filter(part => !fallback.includes(part));
        robot.visibleParts.push(pivot);
      }
    }
  });
}
const cars=[
  makeCar(2.8,8,0xe54765,0),
  makeCar(-2.8,-34,0xffbc59,Math.PI),
  makeCar(50,2.8,0x65b4ef,Math.PI/2),
  makeCar(-55,-2.8,0x8ef5c6,-Math.PI/2),
  makeCar(83,46,0x9d83ef,0)
];
let streetTime=0;
let nextTrafficImport=0;
const traffic=Array.from({length:18},(_,index)=>{
  const paint=[0x5a8ebd,0xefce8b,0x70ad9b,0xb88eab,0xe5e7de,0xb8694e];
  const model=makeCar(0,0,paint[index%paint.length],0,true).mesh;
  const physics=body(145,.63,145,new C.Box(new C.Vec3(1,.63,1.8)));
  const r=[120,80,40][Math.floor(index/6)];
  const lane=index%2?-3.15:3.15;
  const route=[[-r+lane,-r+lane],[r-lane,-r+lane],[r-lane,r-lane],[-r+lane,r-lane]];
  if(index%2)route.reverse();
  const imported=index===4?'ferrari':['gemera',null,'diablo',null,null,null][index%6];
  return {model,physics,route,r,imported,leg:Math.floor(index/2)%4,distance:12+(index*23)%(r*2-24),heading:0,speed:0};
});
function updateTraffic(dt){
  streetTime+=dt;
  paintSignals(streetTime);
  const p=position();
  for(const car of traffic){
    const from=car.route[car.leg],to=car.route[(car.leg+1)%4];
    const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz);
    const signal=signalAhead(from,to,car.distance,roads,streetTime);
    const onlyAhead=car.distance+6.2;
    const px=from[0]+dx*Math.min(1,onlyAhead/length),pz=from[1]+dz*Math.min(1,onlyAhead/length);
    const occupied=(!indoors&&Math.hypot(p.x-px,p.z-pz)<4.6)||
      cars.some(other=>Math.hypot(other.physics.position.x-px,other.physics.position.z-pz)<3.6)||
      traffic.some(other=>other!==car&&other.model.visible&&Math.hypot(other.physics.position.x-px,other.physics.position.z-pz)<3.2);
    const stop=signal&&signal.phase!=='green'?Math.max(0,signal.offset-8.1):Infinity;
    const desired=occupied?0:Math.min(9,Math.sqrt(11*stop));
    car.speed=T.MathUtils.lerp(car.speed,desired,1-Math.exp(-dt*(desired<car.speed?7:2.3)));
    if(car.speed<.045)car.speed=0;
    const next=car.distance+Math.min(car.speed*dt,stop);
    let x=from[0]+dx*Math.min(1,next/length),z=from[1]+dz*Math.min(1,next/length);
    const horizontal=dx!==0;
    const street=horizontal?Math.sign(z)*car.r:Math.sign(x)*car.r;
    const along=horizontal?x:z;
    const offset=streetOffset(street,along,horizontal);
    if(horizontal)z+=offset;else x+=offset;
    car.distance=next;
    const slope=(streetOffset(street,along+1,horizontal)-streetOffset(street,along-1,horizontal))*.5;
    const heading=horizontal?Math.atan2(dx,dx*slope):Math.atan2(dz*slope,dz);
    const angle=Math.atan2(Math.sin(heading-car.heading),Math.cos(heading-car.heading));
    car.heading+=angle*Math.min(1,dt*11);
    car.physics.position.set(x,.63,z);
    car.physics.quaternion.setFromEuler(0,car.heading,0);
    car.physics.aabbNeedsUpdate=true;
    const playerDistance=Math.hypot(p.x-x,p.z-z);
    car.model.visible=!indoors&&playerDistance<130;
    car.model.position.set(x,0,z);
    car.model.rotation.y=car.heading;
    if(car.model.visible)animateRoadCar(car.model,car.speed,0,dt);
    if(car.imported&&!car.importRequested&&playerDistance<38&&streetTime>=nextTrafficImport){
      car.importRequested=true;
      nextTrafficImport=streetTime+1.2;
      mountImportedModel(car.model,car.imported,4.25,2.02,0,{vehicle:'road'}).then(loaded=>{
        if(!loaded)car.importRequested=false;
      });
    }
    if(car.distance>=length){car.distance-=length;car.leg=(car.leg+1)%4;}
  }
  world.broadphase.dirty=true;
}
const ambulance=makeCar(42.8,11,0xeceef1,0,false,'van');
box(ambulance.mesh,0,1.36,.48,1.7,.14,.25,0xe34956,0x76262d);
for(const side of [-1,1]){
  box(ambulance.mesh,side*.967,.99,-.36,.05,.15,.56,0xc24858);
  box(ambulance.mesh,side*.967,.99,-.36,.055,.46,.15,0xc24858);
}
cars.push(ambulance);
const sea=buildCoast(scene,solid,body,C,sign);
const diveSite={name:'Sable Wreck Dive',x:-310,z:90};
const wreck=box(scene,-310,-4.08,90,4.2,1.24,7.8,0x746a59);
wreck.rotation.z=.18;
box(scene,-310,-3.39,90,1.9,.37,2.7,0x595f56);
const diveMarker=new T.Mesh(new T.TorusGeometry(.48,.07,10,20),new T.MeshBasicMaterial({color:0x9ef5d6}));
diveMarker.position.set(-310,-2.85,91);
scene.add(diveMarker);
let diving=false,diveAir=30;
function divePrompt(){
  if(active||indoors||race||busRider||metroRider||!waterHere())return '';
  if(diving&&distanceTo(diveSite.x,91)<2.25&&player.position.y<-2.2&&!campaign.wreckLogged)return 'Log the wreck · F';
  if(diving)return 'Surface · F · Air '+Math.ceil(diveAir)+' s';
  return distanceTo(diveSite.x,diveSite.z)<27?'Dive below the surface · F':'';
}
function useDive(){
  if(!divePrompt())return false;
  if(diving&&distanceTo(diveSite.x,91)<2.25&&player.position.y<-2.2&&!campaign.wreckLogged){
    campaign.wreckLogged=true;
    campaign.credits+=25;
    diveMarker.visible=false;
    saveCampaign();
    sayCombat('Wreck logged · +25 HPX Money');
  }else if(diving){diving=false;}
  else if(diveAir>=25){diving=true;}
  else sayCombat('Catch your breath at the surface');
  return true;
}
buildProving(scene,(x,y,z,w,h,d,color)=>{
  if(z===-388&&w===192){
    solid(-54,y,z,84,h,d,color);
    return solid(54,y,z,84,h,d,color);
  }
  return solid(x,y,z,w,h,d,color);
},body,C,box,sign);
const airportNorth=-1420,airportSouth=-388;
const airportDepth=airportSouth-airportNorth,airportCenter=(airportNorth+airportSouth)/2;
const waterfrontBounds={left:904,right:1314,north:-955,south:-515};
const inWaterfront=(x,z)=>x>=waterfrontBounds.left&&x<waterfrontBounds.right&&z>waterfrontBounds.north&&z<waterfrontBounds.south;
const airportContains=(x,z)=>(x>-96&&x<904&&z>=airportNorth&&z<=-388)||inWaterfront(x,z);
solid(404,-.27,airportCenter,1000,.54,airportDepth,0x597363);
solid(-96,.65,airportCenter,.8,1.3,airportDepth,0x77848a);
solid(904,.65,(airportNorth-955)/2,.8,1.3,206,0x77848a);
solid(904,.65,(-515-388)/2,.8,1.3,127,0x77848a);
solid(1109,-.27,-735,410,.54,440,0x667967);
solid(1314,.65,-735,.8,1.3,440,0x77848a);
for(const z of [-955,-515])solid(1109,.65,z,410,1.3,.8,0x77848a);
solid(404,.65,airportNorth,1000,1.3,.8,0x77848a);
const runwaySouth=-408,runwayNorth=-1408;
box(scene,-78,.054,(runwaySouth+runwayNorth)/2,32,.075,runwaySouth-runwayNorth,0x363f49);
box(scene,0,.056,-406,19,.07,37,0x424b52);
box(scene,-38,.057,-421,97,.07,18,0x424b52);
sign('WESTFIELD INTERNATIONAL · AIRPORT GATE',0,4,-399,0,19);
for(let z=runwaySouth-5;z>runwayNorth;z-=14){
  box(scene,-78,.103,z,.24,.022,5.5,0xeee2bd);
  for(const x of [-92,-64])box(scene,x,.094,z,.18,.12,.18,0x75daff,0x75daff);
}
for(const z of [-515,-815,-1090]){
  box(scene,31,.053,z,204,.06,12,0x464e52);
  solid(112,3,z-12,24,6,16,0x687984);
  box(scene,112,2.14,z-3.94,18,4.15,.14,0x394b53);
}
const worksGate={name:'Northline Works District',x:150,z:-515};
const worksWorkshop={name:'Northline Machine Shop',x:211,z:-507};
const worksDepot={name:'Northline Freight Depot',x:269,z:-529};
const aggregateBay={name:'Northline Aggregate Bay',x:139,z:-526};
const aggregateDrop={name:'Northline Aggregate Drop',x:259,z:-558};
const waterFill={name:'Northline Water Fill',x:238,z:-550};
for(const [site,color] of [[aggregateBay,0x8c7d61],[aggregateDrop,0x687b80],[waterFill,0x568b92]]){
  box(scene,site.x,.065,site.z,7,.10,7,color);
  for(const side of [-1,1])box(scene,site.x+side*3.3,.123,site.z,.12,.035,6.6,0xe9cc83);
  sign(site.name,site.x,2.5,site.z-4.1,0,7);
}
for(const [x,z,radius] of [[139,-529,.85],[141,-529.2,.65],[137,-529,.66]]){
  const heap=new T.Mesh(new T.ConeGeometry(radius,.83,9),material(0xa68a65));
  heap.position.set(x,.44,z);
  scene.add(heap);
}
const wetPatches=Array.from({length:48},()=>{
  const surface=new T.Mesh(new T.CircleGeometry(2.2,12),new T.MeshBasicMaterial({
    color:0x293f4c,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
  }));
  surface.rotation.x=-Math.PI/2;
  surface.visible=false;
  scene.add(surface);
  return {surface,x:0,z:0,life:0};
});
let nextWetPatch=0;
function markWetRoad(x,z){
  const patch=wetPatches[nextWetPatch];
  nextWetPatch=(nextWetPatch+1)%wetPatches.length;
  patch.x=x;
  patch.z=z;
  patch.life=26;
  patch.surface.position.set(x,.105,z);
  patch.surface.material.opacity=.29;
  patch.surface.visible=true;
}
function localizedWetness(x,z){
  let wet=0;
  for(const patch of wetPatches){
    if(!patch.life)continue;
    const distance=Math.hypot(x-patch.x,z-patch.z);
    if(distance<2.65)wet=Math.max(wet,(1-distance/2.65)*Math.min(1,patch.life/7));
  }
  return wet;
}
function tickRoadPatches(dt){
  for(const patch of wetPatches){
    if(!patch.life)continue;
    patch.life=Math.max(0,patch.life-dt);
    patch.surface.material.opacity=.29*Math.min(1,patch.life/7);
    patch.surface.visible=patch.life>0;
  }
}
const worksRoads=[[172,-515,126,12],[240,-535,12,52],[258,-558,88,12]];
for(const [x,z,w,d] of worksRoads)box(scene,x,.056,z,w,.068,d,0x404a50);
const waterfrontRoad=willowRoad([[276,-558],[281,-593],[280,-620],[301,-643],[362,-653],
  [433,-630],[503,-650],[566,-641],[617,-655],[684,-663],[756,-637],[830,-646],[904,-651],
  [967,-636],[1037,-653],[1092,-628],[1161,-645],[1227,-663],[1270,-706]],false,16);
const nycConnector=willowRoad([[1037,-653],[1029,-674],[1021,-692],[1020,-708],[1020,-737]],false,10);
const nycCenter={id:'nyc-annex',name:'New York Waterfront',x:1020,z:-792,desc:'Drive or walk into the uploaded New York street grid'};
const nycGate={id:'nyc-gate',name:'New York Gateway',x:1020,z:-708,desc:'Street-level entrance from the HPX waterfront boulevard'};
for(const x of [1013.4,1026.6]){
  box(scene,x,3.2,-708,.48,6.4,.60,0x3b5064);
  box(scene,x+.02,3.2,-707.67,.12,6.15,.08,0x47e7e0,0x1ea5b7);
  for(const z of [-681,-693,-716])box(scene,x,.13,z,.22,.17,2.8,0x5fdfff,0x198aa9);
}
box(scene,1020,6.65,-708,13.6,.54,.71,0x546781);
sign('NEW YORK · METRO LINK',1020,7.29,-707.58,0,12);
for(const [x,z,w,d,h,color] of [
  [933,-592,16,13,6,0xa78567],[969,-604,23,15,9,0x75928d],[1001,-573,14,24,6,0x9c786b],
  [1032,-610,18,18,13,0x73849a],[1071,-591,26,14,8,0xa3997c],[1110,-582,15,15,5,0x997c72],
  [1150,-598,12,24,7,0x778c93],[1188,-616,22,15,11,0x9a856d],[1230,-616,28,13,15,0x627a88],
  [1262,-583,15,21,9,0xa69b88],[1258,-793,21,18,24,0x607d8c],[1269,-863,14,23,17,0x778b96]
]){
  solid(x,h/2,z,w,h,d,color);
  box(scene,x+w*.14,h+.36,z-d*.08,w*.62,.72,d*.74,0x435964);
  for(let y=2;y<h-.8;y+=3)box(scene,x,y,z+d/2+.04,w*.70,.68,.10,0x6c9ba9);
}
box(scene,177,.055,-815,112,.07,15,0x464e52);
sign('WESTFIELD MODEL CAMPUS',205,3,-805,0,13);
sign('NEW YORK WATERFRONT',628,3,-662,0,10);
for(let x=131;x<236;x+=8)box(scene,x,.099,-515,3.6,.018,.15,0xe2c697);
sign('NORTHLINE WORKS',150,3.4,-523,0,13);
function buildWorksHall(location,depth,width,height,facing){
  const {x,z}=location;
  const center=z-facing*depth/2;
  const sides=(width-5)/2;
  solid(x,height+.18,center,width,.36,depth,0x69757b);
  solid(x,height/2,z-facing*depth,width,height,.36,0x52636a);
  for(const side of [-1,1]){
    solid(x+side*(width/2-.18),height/2,center,.36,height,depth,0x52636a);
    solid(x+side*(2.5+sides/2),height/2,z,sides,height,.32,0x677781);
    for(const offset of [3.8,7.6,11.4]){
      if(offset<width/2-1.25)box(scene,x+side*offset,height*.71,z+facing*.18,1.9,.93,.06,0x8da8aa);
    }
  }
  solid(x,(height+3)/2,z,5,height-3,.35,0x52636a);
  box(scene,x,.055,center,width-.7,.065,depth-.4,0xa5a69c);
  sign(location.name.toUpperCase(),x,3.35,z+facing*.20,facing>0?0:Math.PI,width*.7);
  return center;
}
const shopCenter=buildWorksHall(worksWorkshop,21,23,5.5,-1);
for(const side of [-1,1]){
  solid(worksWorkshop.x+side*7,.57,shopCenter,2.25,1.14,6,0x5a6670);
  for(const offset of [-1.9,0,1.9])box(scene,worksWorkshop.x+side*7,1.29,shopCenter+offset,1.68,.28,.75,0x9b7351);
}
const depotCenter=buildWorksHall(worksDepot,25,30,6.3,1);
for(const side of [-1,1])for(const offset of [-5,0,5]){
  solid(worksDepot.x+side*9,1.18,depotCenter+offset,4.75,2.36,3.7,0x8e7559);
  box(scene,worksDepot.x+side*9,1.22,depotCenter+offset+1.87,4.1,.10,.075,0xbcaa8a);
}
for(const [x,z] of [[161,-542],[178,-548],[198,-549]]){
  solid(x,1.35,z,4.8,2.7,12,0x697975);
  box(scene,x,1.2,z+6.02,4.45,2.23,.08,0xa48e6e);
}
const airfield={name:'Westfield Airport',x:-78,z:-467};
const airbase={name:'Westfield Air Guard Base',x:-78,z:-643};
const apron={name:'Aircraft Spawn Apron',x:-78,z:-462};
box(scene,-62,.048,-465,47,.06,50,0x505c65);
sign('AIRCRAFT SPAWN APRON',-54,3.4,-445,0,12);
for(const [x,z,label] of [[-58,-646,'AIR GUARD HANGAR']]){
  solid(x,2.7,z,11,5.4,14,0x496373);
  for(const dx of [-3.6,0,3.6])box(scene,x+dx,2.2,z+7.05,2.8,2.3,.14,0x729db0);
  sign(label,x,4.6,z+7.12,0,10);
}
// Open central entrance, ground concourse, and stair access to the viewing gallery.
const terminalX=-43,terminalZ=-484;
solid(terminalX,8.35,terminalZ,36,.5,30,0x657b86);
for(const side of [-1,1]){
  solid(terminalX+side*18,4.05,terminalZ,.4,8.1,30,0x546d7c);
  solid(terminalX+side*10.25,3.96,-469,15.5,7.92,.35,0x516e7d);
  for(const x of [6,10,14])box(scene,terminalX+side*x,5.72,-468.78,3.08,1.63,.08,0x88acb4);
}
solid(terminalX,4.05,-499,36,8.1,.36,0x516e7d);
solid(terminalX,5.76,-469,5.2,4.55,.36,0x516e7d);
sign('WESTFIELD INTERNATIONAL',terminalX,5.12,-468.76,0,23);
box(scene,terminalX,.048,terminalZ,35,.04,29,0xc3c5b6);
solid(terminalX,3.86,-495,35.55,.28,8,0x7c8f96);
for(const x of [-55,-48,-39]){
  solid(x,.59,-489,4.4,1.18,1.45,0x586c75);
  box(scene,x,1.22,-489,4.65,.12,1.58,0xbca17d);
  box(scene,x,1.57,-489.2,.71,.48,.12,0x283e48);
}
for(const x of [-56,-49,-42,-37]){
  solid(x,.26,-475,3.4,.52,.73,0x546b77);
  box(scene,x,.66,-475.29,3.4,.5,.14,0x546b77);
  solid(x,4.25,-495,2.8,.5,.7,0x546b77);
}
const stairX=-29.5,run=12,rise=4,angle=Math.atan2(rise,run);
const stairs=body(stairX,1.88,-485,new C.Box(new C.Vec3(1.55,.12,Math.hypot(run,rise)/2)));
stairs.quaternion.setFromEuler(angle,0,0);
stairs.aabbNeedsUpdate=true;
for(let step=0;step<24;step++){
  const fraction=(step+.5)/24;
  box(scene,stairX,fraction*rise-.075,-479-fraction*run,3.1,.15,.5,0x85959a);
}
for(const x of [stairX-1.57,stairX+1.57]){
  const rail=box(scene,x,2.85,-485,.08,.10,Math.hypot(run,rise),0x303f45);
  rail.rotation.x=angle;
  for(const f of [.05,.25,.45,.65,.85])box(scene,x,.43+f*rise,-479-f*run,.07,.86,.07,0x303f45);
}
sign('VIEWING GALLERY',stairX,2.5,-478.7,0,5);
sign('DEPARTURES · EVERY 2 HOURS',-48,3,-498.72,0,13);
function aircraftMesh(model,color=model.color){
  const mesh=new T.Group();
  const rotor=model.aircraft==='heli';
  box(mesh,0,.62,0,rotor?.97:1.07,.81,rotor?2.4:4.6,color);
  box(mesh,0,1.02,.65,.79,.40,1.15,0x42657a);
  box(mesh,0,.88,-2.1,.33,.34,1.5,color);
  box(mesh,0,1.32,-2.64,.13,.75,.49,color);
  if(rotor){
    const blade=new T.Group();
    blade.position.y=1.55;
    mesh.add(blade);
    box(blade,0,0,0,5.2,.07,.17,0x26343c);
    box(blade,0,0,0,.17,.07,5.2,0x26343c);
    mesh.userData.rotor=blade;
  }else{
    const span=model.aircraft==='jet'?4.8:6.4;
    box(mesh,0,.45,-.32,span,.15,1.15,color);
    box(mesh,0,.76,-2.55,2.5,.13,.57,color);
    for(const x of [-1.15,1.15])box(mesh,x,.32,-.22,.45,.39,1.3,0x404959);
  }
  return mesh;
}
function makeAircraft(model,color){
  const mesh=aircraftMesh(model,color);
  scene.add(mesh);
  const physics=body(apron.x,.63,apron.z,new C.Box(new C.Vec3(.55,.63,2)));
  physics.collisionResponse=false;
  const craft=vehicleDynamics(mesh,physics,Math.PI);
  craft.aircraft=model.aircraft;
  craft.steeringRate=1;
  return craft;
}
function fly(dt,throttle,turn,descend,climb){
  const craft=active,p=craft.physics.position;
  const heli=craft.aircraft==='heli';
  const onGround=p.y<=craft.rest+.08;
  craft.speed=T.MathUtils.clamp(craft.speed+dt*(throttle*craft.accel-(descend&&onGround?15:1)),0,craft.top);
  const turnRate=craft.importedHandling?.turn??(heli?1.7:1.12);
  craft.heading-=turn*dt*turnRate;
  orbit-=turn*dt*turnRate;
  const climbInput=!descend&&(climb||throttle>0);
  const lift=craft.importedHandling
    ? importedFlightLift(craft.importedHandling,craft.speed/craft.top,climbInput,descend)
    : heli?(descend||throttle<0?-6:climbInput?7:0):descend?-8:craft.speed>craft.top*.47&&climbInput?(craft.aircraft==='jet'?14:8):-2.8;
  p.y=T.MathUtils.clamp(p.y+lift*dt,craft.rest,115);
  const travel=craft.speed*dt;
  const nextX=p.x+Math.sin(craft.heading)*travel;
  const nextZ=p.z+Math.cos(craft.heading)*travel;
  const eastLimit=nextZ<=-391?900:90;
  const southLimit=nextX>90?-391:-156;
  p.x=T.MathUtils.clamp(nextX,-90,eastLimit);
  p.z=T.MathUtils.clamp(nextZ,airportNorth+3,Math.min(airportSouth-3,southLimit));
  craft.physics.quaternion.setFromEuler(0,craft.heading,0);
  craft.steer=T.MathUtils.lerp(craft.steer,turn,Math.min(1,dt*6));
  craft.flightPitch=p.y<=craft.rest+.02?0:T.MathUtils.clamp(-lift*.025,-.26,.23);
  craft.physics.aabbNeedsUpdate=true;
  craft.airborne=p.y>1;
}
for(const station of venues.filter(venue=>venue.kind==='metro')){
  const side=Math.sign(station.doorZ-station.z);
  const z=station.doorZ+side*.8;
  box(scene,station.doorX,2.24,z,5.8,.18,2.4,0x31616b);
  for(const x of [-2.7,2.7])box(scene,station.doorX+x,1.15,z,.16,2.25,.16,0x486973);
  box(scene,station.doorX+1.9,.51,z,.85,.14,.44,0xa6ccd0);
  sign('METRO · CENTRAL / HARBOR',station.doorX,2.62,z+side*.1,side>0?0:Math.PI,5.9);
}
const scheduledFlight=aircraftMesh({aircraft:'plane',color:0xf3e6d4});
scene.add(scheduledFlight);
const westfieldGate={name:'Westfield Passenger Gate',x:-67,z:-473};
const flightStairs=new T.Group();
flightStairs.position.set(-76.65,0,-480);
scene.add(flightStairs);
for(let i=0;i<8;i++)box(flightStairs,2.4-i*.30,.07+i*.10,0,.32,.14+i*.20,1.06,0x8a9da4);
sign('PASSENGER GATE',-66,2.9,-186,0,8);
function createTravelers(count){
  return Array.from({length:count},(_,i)=>{
    const person=avatar.clone(true);
    dress(person,i%looks.length);
    person.visible=false;
    scene.add(person);
    return person;
  });
}
const airportTravelers=createTravelers(8);
let airportState='Arrivals';
function animateTraveler(actor,dt,walking,phase,seated=false){
  for(const leg of [3,4])actor.children[leg].rotation.x=walking?Math.sin(phase+leg*Math.PI)*.5:0;
  renderHuman(actor,dt,{seated});
}
function tickAirport(dt){
  const stage=(hour*60)%120;
  const approaching=stage<27,boarding=stage>=27&&stage<84;
  const departing=stage>=84&&stage<111;
  airportState=approaching?'Arrivals':boarding?'Boarding':departing?'Departing':'Awaiting next flight';
  scheduledFlight.visible=approaching||boarding||departing;
  flightStairs.visible=boarding;
  if(approaching){
    const t=stage/27;
    scheduledFlight.position.set(-78,.12+(1-t)**2*34,-642+162*t);
    scheduledFlight.rotation.y=0;
  }else if(boarding){
    scheduledFlight.position.set(-78,.12,-480);
    scheduledFlight.rotation.y=Math.PI;
  }else{
    const t=Math.max(0,(stage-84)/27);
    scheduledFlight.position.set(-78,.12+t*t*38,-480-165*t);
    scheduledFlight.rotation.y=Math.PI;
  }
  for(const [i,person] of airportTravelers.entries()){
    const t=(stage-28-i*4.9)/15;
    person.visible=boarding&&t<1;
    if(!person.visible)continue;
    const x=t<0?-65+i%2*.7:T.MathUtils.lerp(-65,-77.02,Math.min(1,t));
    const z=t<0?-477-i*.72:T.MathUtils.lerp(-477-i*.72,-480,Math.min(1,t));
    const up=T.MathUtils.smoothstep(t,.80,1)*.84;
    person.position.set(x,.5+up,z);
    person.rotation.y=-Math.PI/2;
    animateTraveler(person,dt,t>=0,stage*2.1+i);
  }
}
const ferryMarina={name:'Sable Marina Ferry',x:-278,z:80,shipX:-288,shipZ:80};
const ferryPier={name:'Bluewater Ferry Pier',x:-448,z:77,shipX:-455,shipZ:77};
const ferryStops=[ferryMarina,ferryPier];
solid(-449,-.14,77,13,.44,7.4,0x9b8368);
for(const x of [-453.8,-444.2])for(const z of [73.7,80.3])solid(x,-2.3,z,.26,4.8,.26,0x6a7474);
sign('SABLE FERRY',-278,2.05,78,0,5.2);
sign('BLUEWATER PIER',-449,2.15,75,0,6.2);
const ferryDeck=new T.Group();
scene.add(ferryDeck);
box(ferryDeck,0,.27,0,11.0,.51,4.15,0x416976);
box(ferryDeck,0,.57,0,10.5,.12,3.8,0xb69f80);
box(ferryDeck,1.6,1.52,0,4.05,1.44,2.66,0x7798a0);
box(ferryDeck,1.6,2.29,0,4.2,.15,2.8,0xd0d4be);
for(const z of [-1.42,1.42]){
  box(ferryDeck,1.7,1.63,z,3.2,.38,.11,0x314b5b);
  box(ferryDeck,-2.2,.81,z,.91,.36,.56,0x526a76);
}
for(const z of [-1.93,1.93])box(ferryDeck,0,.84,z,10.6,.14,.08,0xe0d2ae);
let ferryFrom=0,ferryTime=0,ferryRider=false,ferryArrived=false;
const ferryWait=11,ferryTravel=22,ferryTravelers=createTravelers(5);
function ferryPlatform(x,z){return x>-455.5&&x<-442.5&&Math.abs(z-77)<3.7;}
function ferryPrompt(){
  if(ferryRider)return ferryArrived?'Disembark ferry · F':'Ferry crossing';
  if(active||indoors||race||bout||transfer||busRider||metroRider)return '';
  const stop=ferryStops.find(place=>distanceTo(place.x,place.z)<3.5);
  if(!stop)return '';
  return stop===ferryStops[ferryFrom]&&ferryTime<ferryWait?'Board ferry · F':'Check ferry arrival · F';
}
function useFerry(){
  const action=ferryPrompt();
  if(!action)return false;
  if(ferryRider){
    if(ferryArrived){
      ferryRider=false;
      const stop=ferryStops[ferryFrom];
      player.position.set(stop.x,.57,stop.z);
      player.aabbNeedsUpdate=true;
      player.velocity.setZero();
    }
  }else if(action==='Board ferry · F'){
    ferryRider=true;
    ferryArrived=false;
    keys.clear();
    pointerKeys.clear();
  }else sayCombat('Ferry arrives in '+Math.ceil(ferryWait+ferryTravel-ferryTime)+' seconds');
  return true;
}
function tickFerry(dt){
  ferryTime+=dt;
  if(ferryTime>=ferryWait+ferryTravel){
    ferryTime-=ferryWait+ferryTravel;
    ferryFrom=1-ferryFrom;
    ferryArrived=ferryRider;
  }
  if(ferryTime>=ferryWait)ferryArrived=false;
  const from=ferryStops[ferryFrom],to=ferryStops[1-ferryFrom];
  const travel=T.MathUtils.smoothstep(ferryTime,ferryWait,ferryWait+ferryTravel);
  const x=T.MathUtils.lerp(from.shipX,to.shipX,travel),z=T.MathUtils.lerp(from.shipZ,to.shipZ,travel);
  ferryDeck.position.set(x,.10,z);
  for(const [i,person] of ferryTravelers.entries()){
    const step=T.MathUtils.clamp((ferryTime-i*1.28)/4.2,0,1);
    const railX=x-2.75+i*.34,railZ=z+(i%2?.83:-.83);
    person.visible=!indoors&&distanceTo(x,z)<135;
    if(!person.visible)continue;
    person.position.set(T.MathUtils.lerp(from.x-.42*i,railX,step),.54+step*.34,T.MathUtils.lerp(from.z,railZ,step));
    person.rotation.y=-Math.PI/2;
    animateTraveler(person,dt,step>0&&step<1,ferryTime*10+i,step===1);
  }
  if(ferryRider){
    player.position.set(x-2.5,1.05,z+.12);
    player.velocity.setZero();
    player.aabbNeedsUpdate=true;
  }
}
ferryDeck.position.set(ferryMarina.shipX,.10,ferryMarina.shipZ);
const forestVisitors=createTravelers(6);
let visitorTime=0;
function tickForestVisitors(dt){
  visitorTime+=dt;
  for(const [i,person] of forestVisitors.entries()){
    const t=visitorTime*.21+i*1.07;
    person.visible=!indoors&&distanceTo(202,-74)<68;
    if(!person.visible)continue;
    person.position.set(202+8*Math.sin(t),.52,-75+3*Math.cos(t));
    person.rotation.y=Math.atan2(8*Math.cos(t),-3*Math.sin(t));
    animateTraveler(person,dt,true,visitorTime*8+i);
  }
}
const sightseeingGate={name:'Westfield Sightseeing Flight',x:-67,z:-209};
const charter=aircraftMesh({aircraft:'plane',color:0x77a7b2});
charter.position.set(-78,.14,-209);
charter.rotation.y=Math.PI;
scene.add(charter);
sign('SIGHTSEEING FLIGHT',sightseeingGate.x,2.7,-211,0,8);
let scenicRide=null;
const scenicDuration=38;
function scenicPrompt(){
  if(scenicRide)return scenicRide.landed?'Leave sightseeing flight · F':'Scenic flight · '+Math.ceil(scenicDuration-scenicRide.time)+' s to landing';
  if(active||indoors||race||job||bout||transfer||busRider||metroRider||ferryRider||home.climbing())return '';
  return distanceTo(sightseeingGate.x,sightseeingGate.z)<3.4?'Board sightseeing flight · F':'';
}
function useScenicFlight(){
  if(!scenicPrompt())return false;
  if(scenicRide){
    if(!scenicRide.landed)return true;
    scenicRide=null;
    player.position.set(sightseeingGate.x,.52,sightseeingGate.z);
  }else{
    scenicRide={time:0,landed:false};
    orbit=Math.PI;
    sayCombat('Westfield scenic tour · Sit back and look around');
  }
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
  return true;
}
function tickScenicFlight(dt){
  if(!scenicRide)return;
  scenicRide.time=Math.min(scenicDuration,scenicRide.time+dt);
  const t=scenicRide.time/scenicDuration;
  const angle=t*Math.PI*2;
  const x=-78+108*(1-Math.cos(angle)),z=-209-217*Math.sin(angle);
  const y=.14+75*Math.sin(Math.PI*t)**1.38;
  scenicRide.landed=t===1;
  charter.position.set(x,y,z);
  charter.rotation.order='YXZ';
  charter.rotation.y=Math.atan2(108*Math.sin(angle),-217*Math.cos(angle));
  charter.rotation.z=-.17*Math.sin(Math.PI*t);
  charter.rotation.x=Math.sin(angle)*.14;
  player.position.set(x,y+1.04,z);
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
}
function transitClock(minutes){
  return String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
}
const motorPark={name:'Foundry Motor Park',x:32,z:-186};
const foundryService={name:'Foundry Service Bay',x:79,z:-215};
const fernRally={name:'Fernwild Off-Road Rally',x:537,z:-80};
const fernGates=[[537,-80],[582,-107],[631,-105],[668,-76],[632,-53],[566,-51],[537,-67]];
const foundryGates=[[12,-183],[55,-183],[58,-207],[55,-231],[10,-231],[0,-207],[0,-183]];
const motorRoads=[[29,-183,58,11],[58,-207,11,48],[29,-231,58,11],[68.5,-215,21,8]];
for(const [x,z,w,d] of motorRoads)box(scene,x,.049,z,w,.025,d,0x3d464c);
for(const z of [-183,-231]){
  for(let x=11;x<52;x+=6)box(scene,x,.070,z,2.6,.014,.12,0xe9c575);
}
for(let z=-190;z>-225;z-=5)box(scene,58,.070,z,.12,.014,2.4,0xe9c575);
for(const [x,z] of [[25,-201],[25,-217],[80,-204]]){
  solid(x,2.7,z,13,5.4,9,0x66747c);
  box(scene,x,5.57,z,13.6,.34,9.5,0x343f48);
  for(const dx of [-3.4,0,3.4])box(scene,x+dx,1.8,z+4.54,2.85,3.2,.08,0x2e4453);
  box(scene,x,4.1,z+4.6,11,.24,.18,0xf18d43,0x61401e);
}
sign('FOUNDRY MOTOR PARK',32,3.4,-193,0,11);
box(scene,79,.07,-215,15,.12,10,0x50616b);
for(const x of [73,85])box(scene,x,.14,-215,.16,.025,9,0xe3ae51);
sign('SERVICE BAY',79,3,-209,Math.PI,9);
const foundryBeacon=box(scene,0,.15,0,2,.22,2,0xe9ae54,0xe9ae54);
foundryBeacon.visible=false;
let foundryTrial=null,foundryBest=0;
try{foundryBest=Number(profileStorage.getItem('hpx-foundry-lap'))||0;}catch{}
function foundryAction(){
  if(!active||active.boat||active.aircraft||race)return '';
  if(foundryTrial)return foundryTrial.fern?'Cancel Fernwild rally · F':'Cancel Foundry lap · F';
  if(distanceTo(foundryService.x,foundryService.z)<5)return 'Repair vehicle · F';
  if(distanceTo(...fernGates[0])<5)return 'Start Fernwild rally · F';
  if(distanceTo(...foundryGates[0])<5)return 'Start Foundry time trial · F';
  return '';
}
function useFoundry(){
  if(!foundryAction())return false;
  if(foundryTrial){foundryTrial=null;foundryBeacon.visible=false;return true;}
  if(distanceTo(foundryService.x,foundryService.z)<5){
    if(Math.abs(active.speed)>1.4){sayCombat('Stop in the service bay first');return true;}
    active.condition=100;
    if(campaign.tyreVoucher){active.newTyres=true;campaign.tyreVoucher=false;saveCampaign();}
    sayCombat(active.newTyres?'Repaired · Fresh tyres fitted':'Vehicle fully repaired');
    return true;
  }
  const fern=distanceTo(...fernGates[0])<5;
  foundryTrial={vehicle:active,gate:1,time:0,fern};
  sayCombat(fern?'Fernwild rally started':'Foundry time trial started');
  return true;
}
function tickFoundry(dt){
  if(!foundryTrial)return;
  if(active!==foundryTrial.vehicle||race||!(foundryTrial.fern?inForest:inProving)(position().x,position().z)){
    foundryTrial=null;foundryBeacon.visible=false;return;
  }
  const trial=foundryTrial;
  trial.time+=dt;
  const gates=trial.fern?fernGates:foundryGates;
  const gate=gates[trial.gate%gates.length];
  foundryBeacon.position.set(gate[0],.18,gate[1]);
  foundryBeacon.visible=true;
  if(distanceTo(...gate)>=4.8)return;
  trial.gate++;
  if(trial.gate<=gates.length){
    sayCombat((trial.fern?'Fernwild split ':'Foundry split ')+(trial.gate-1)+' · '+trial.time.toFixed(2)+' s');
    return;
  }
  if(trial.fern){
    let best=trial.time;
    try{
      const key='hpx-fernwild-rally';
      best=Math.min(Number(profileStorage.getItem(key))||Infinity,trial.time);
      profileStorage.setItem(key,String(best));
    }catch{}
    sayCombat('Fernwild rally '+trial.time.toFixed(2)+' s · Best '+best.toFixed(2)+' s');
    foundryTrial=null;
    foundryBeacon.visible=false;
    return;
  }
  if(!foundryBest||trial.time<foundryBest){
    foundryBest=trial.time;
    try{profileStorage.setItem('hpx-foundry-lap',String(foundryBest));}catch{}
  }
  sayCombat('Lap '+trial.time.toFixed(2)+' s · Best '+foundryBest.toFixed(2)+' s');
  foundryTrial=null;
  foundryBeacon.visible=false;
}
const safari=createForest(scene,solid,body,C,sign,obstacles);
const willowBounds={left:495,right:746,north:-33,south:122};
const inWillow=(x,z)=>x>=willowBounds.left&&x<=willowBounds.right&&z>=willowBounds.north&&z<=willowBounds.south;
const willowGate={name:'Willowbend Forest Road',x:563,z:-34};
const willowHome={name:'House 30 · Willowbend Split-Wing House',x:617.3,z:14.8};
const willowSquare={name:'Willowbend Crescent',x:683,z:58};
solid(620.5,-.32,44.5,251,.64,155,0x6a8063);
solid(745,.55,44.5,.65,1.1,155,0x53685d);
for(const [z,length] of [[7.5,81],[96,52]])solid(496,.55,z,.65,1.1,length,0x53685d);
solid(620.5,.55,121.6,250,1.1,.45,0x53685d);
for(const [x,width] of [[523.5,57],[660.75,168.5]])solid(x,.55,-32.7,width,1.1,.45,0x53685d);
function willowRoad(points,closed,width){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,.041,z)),closed,'centripetal');
  const samples=curve.getSpacedPoints(Math.ceil(curve.getLength()/2.2));
  const vertices=[],triangles=[];
  for(let i=0;i<samples.length;i++){
    const p=samples[i];
    const tangent=curve.getTangentAt(i/(samples.length-1));
    for(const side of [-1,1])vertices.push(p.x+tangent.z*width*.5*side,p.y,p.z-tangent.x*width*.5*side);
    if(i){const j=i*2;triangles.push(j-2,j-1,j,j-1,j+1,j);}
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const street=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x48525a,roughness:.89,side:T.DoubleSide}));
  scene.add(street);
  for(let i=3;i<samples.length-1;i+=4){
    const p=samples[i],next=samples[i+1];
    const dash=box(scene,p.x,.069,p.z,.13,.018,2.1,0xe4ce95);
    dash.rotation.y=Math.atan2(next.x-p.x,next.z-p.z);
  }
  return samples;
}
const coastHighway={name:'Eastlink Highway',x:309,z:75};
const cityHighwayExit={name:'Eastlink · Downtown Exit',x:148,z:40};
const willowHighwayExit={name:'Eastlink · Willowbend Exit',x:498,z:58};
const inHighway=(x,z)=>x>=148&&x<=500&&z>=16&&z<=106;
solid(324,-.32,61,352,.64,90,0x6a8063);
for(const z of [16.3,105.7])solid(324,.51,z,352,1.02,.42,0x65726b);
const highwayRoute=willowRoad([[145,40],[193,42],[236,48],[274,62],[309,75],[352,82],[397,73],[443,53],[478,55],[518,61],[529,60]],false,20);
for(let i=2;i<highwayRoute.length-2;i++){
  const point=highwayRoute[i],next=highwayRoute[i+1];
  const dx=next.x-point.x,dz=next.z-point.z,span=Math.hypot(dx,dz);
  for(const side of [-1,1]){
    const edge=box(scene,point.x+side*dz/span*9.20,.080,point.z-side*dx/span*9.20,.12,.016,2.28,0xe9e1c9);
    edge.rotation.y=Math.atan2(dx,dz);
  }
}
function highwayGuide(x,z,direction,lines){
  for(const dz of [-3.1,3.1])box(scene,x,2.92,z+dz,.14,5.84,.14,0x879492);
  for(const [index,line] of lines.entries())sign(line,x,4.9-index*1.05,z,direction,10.0);
}
highwayGuide(173,53,-Math.PI/2,['EASTLINK HIGHWAY →','WILLOWBEND / FERNWILD']);
highwayGuide(356,66,Math.PI/2,['← DOWNTOWN','HOSPITAL / CENTRAL METRO']);
highwayGuide(475,70,-Math.PI/2,['WILLOWBEND EXIT →','CRESCENT / HOUSES 18–28']);
highwayGuide(512,45,Math.PI/2,['← EASTLINK','DOWNTOWN / WESTFIELD']);
for(const [x,z,w,d,h,c] of [[195,22,13,7,4.2,0x8e9b96],[235,72,12,10,6.3,0xb09b86],[285,35,17,9,5.4,0xa38d83],[386,96,12,8,4.8,0x749199],[447,22,20,9,7,0x9a937d]]){
  solid(x,h/2,z,w,h,d,c);
  box(scene,x-w*.16,h+.22,z,w*.8,.44,d+.35,0x586b71);
  box(scene,x+w*.22,1.77,z+d*.5+.03,w*.30,1.77,.09,0x698f9f);
}
const willowApproach=willowRoad([[563,-80],[563,-34],[564,-13],[548,13]],false,11);
const willowLoop=willowRoad([[548,13],[578,-2],[645,1],[697,21],[712,65],[677,97],[613,101],[557,82],[522,47]],true,12);
const willowBranch=willowRoad([[697,21],[724,12],[715,-10]],false,8.2);
const willowRoutes=[highwayRoute,willowApproach,willowLoop,willowBranch];
function willowPaved(x,z){
  return willowRoutes.some(route=>route.some(mark=>Math.hypot(mark.x-x,mark.z-z)<6.35));
}
sign('WILLOWBEND',559,3.1,-39,0,8);

for(const lot of willowLots){
  const {x,z,w,d,h,c,wing,venue}=lot;
  solid(x,h/2,z,w,h,d,c);
  solid(x+wing*(w*.46),h*.23,z+d*.38,w*.61,h*.46,d*.61,c);
  residenceRoof(x,h+.19,z,w,d,venue.houseNumber);
  box(scene,x+wing*w*.46,h*.46+.19,z+d*.38,w*.66,.36,d*.66,0x687e79);
  for(const dx of [-w*.28,w*.10,w*.33]){
    box(scene,x+dx,h*.69,z+d/2+.012,1.37,1.22,.056,0x759caa);
  }
  box(scene,x-w*.25,1.26,z+d/2+.08,1.49,2.52,.14,0x45565c);
  solid(x-w*.42,.28,z+d*.87,1,.56,1,0x8b795f);
  sign(venue.name,venue.doorX,3.25,z+d/2+.18,0,9);
  const crown=new T.Mesh(new T.IcosahedronGeometry(1.03,1),material(0x537a52));
  crown.position.set(x-w*.42,1.08,z+d*.87);
  scene.add(crown);
}
solid(619,1.45,34,18,2.9,.32,0x9da895);
solid(610,1.45,25,.31,2.9,18,0x9da895);
solid(628,1.45,29.75,.31,2.9,8.5,0x9da895);
solid(613.07,1.45,16,6.15,2.9,.32,0x9da895);
solid(623.23,1.45,16,9.55,2.9,.32,0x9da895);
solid(617.3,2.72,16,2.3,.36,.32,0x9da895);
solid(632.2,1.45,19.8,8.4,2.9,.33,0x83958e);
solid(632.2,1.45,25.5,8.4,2.9,.33,0x83958e);
solid(636.25,1.45,22.65,.30,2.9,5.7,0x83958e);
const splitRoofA=box(scene,619,3.07,25,18.6,.32,18.6,0x537578);
const splitRoofB=box(scene,632,3.65,22.65,8.9,.32,6.35,0x6b7565);
box(scene,621,.022,24,21.5,.035,14.5,0xa4aa99);
solid(613.5,.35,30.5,4,.70,1.29,0x566b70);
box(scene,613.5,.89,31.08,3.85,.42,.25,0x566b70);
solid(619,.32,27,3.12,.64,1.31,0x87715b);
solid(625.6,.47,30.8,3.1,.94,1.6,0x6c8277);
box(scene,625.6,1.02,30.8,3.25,.14,1.72,0xbdbaa4);
box(scene,626.12,1.109,30.8,.91,.047,.67,0x5d7b84);
box(scene,626.42,1.28,31.11,.083,.32,.10,0xc5d3cf);
box(scene,624.86,1.12,30.7,.65,.054,.51,0x263841);
solid(626.7,.91,32.93,1.4,1.82,.84,0xbec8bc);
box(scene,626.49,1.23,32.49,.08,.44,.055,0x5c7074);
box(scene,613.8,1.35,27.9,2.65,1.34,.11,0x24333e);
const willowScreen=box(scene,613.8,1.35,27.835,2.50,1.19,.02,0x7598ac,0x374e78);
willowScreen.visible=false;
box(scene,623.2,.060,22.02,1.82,.12,1.77,0x90a4a7);
solid(623.98,1.08,21.45,.08,2.16,1.22,0x79939a);
box(scene,623.76,1.88,21.82,.29,.10,.22,0xb9c7c5);
box(scene,624.3,.79,19.68,1.05,.18,.55,0xc5d1c9);
box(scene,624.3,1.36,19.39,.80,.70,.06,0x8eaeb2);
solid(632.8,.37,23.5,3.55,.74,2.61,0x666f84);
box(scene,632.8,.82,24.25,2.55,.18,.73,0xd8d8cb);
box(scene,620.8,.07,11.0,5.2,.10,9.6,0x968c76);
sign('SPLIT-WING HOUSE',617.8,3.35,15.76,Math.PI,9);
const willowDoorMesh=box(scene,617.3,1.26,16,2.3,2.52,.17,0x435f61);
const willowDoorBody=body(617.3,1.26,16,new C.Box(new C.Vec3(1.15,1.26,.085)));
let willowDoorOpen=false;
function atWillowDoor(){
  return !active&&!indoors&&distanceTo(617.3,16)<2.05;
}
function toggleWillowDoor(){
  if(willowDoorOpen&&Math.abs(player.position.z-16)<.56)return;
  willowDoorOpen=!willowDoorOpen;
}
function tickWillow(dt,p){
  willowDoorMesh.position.x=T.MathUtils.lerp(willowDoorMesh.position.x,willowDoorOpen?614.90:617.3,1-Math.exp(-dt*9));
  willowDoorBody.position.x=willowDoorMesh.position.x;
  willowDoorBody.aabbNeedsUpdate=true;
  const inside=p.x>610&&p.x<636.2&&p.z>16&&p.z<34&&p.y<3.4;
  splitRoofA.visible=splitRoofB.visible=!inside;
}
const willowPark={x:673,z:60};
for(const [x,z] of [[665,57],[676,66],[673,52],[683,61],[667,68]]){
  solid(x,.79,z,.23,1.58,.23,0x6c5f49);
  const tree=new T.Mesh(new T.IcosahedronGeometry(1.47,1),material(0x537953));
  tree.position.set(x,2.39,z);
  scene.add(tree);
}
for(const z of [55,65]){
  box(scene,672,.42,z,3.3,.19,.62,0x927d64);
  box(scene,672,.74,z+.25,3.3,.49,.10,0x927d64);
}
sign('CRESCENT GARDEN',willowPark.x,1.9,willowPark.z-5,0,5.3);
addLocal(669,61,21,null,2.7,'I take the long way round the crescent when I walk home.');
addLocal(680,55,18,null,1.65,'The lane beside the garden bends back toward the forest road.');
addLocal(620.5,12.1,24,null,0,'The split-wing house has a small lounge and a bedroom in the side wing.');
function willowHomeAction(){
  if(active||indoors||player.position.x<610||player.position.x>636.2||player.position.z<16||player.position.z>34)return null;
  if(atWillowBed())return {type:'rest',label:'Rest at Willowbend'};
  const choices=[
    {type:'cook',label:'Cook at Willowbend',x:625.1,z:29.38},
    {type:'shower',label:'Use Willowbend shower',x:622.6,z:22.67},
    {type:'tv',label:'Switch Willowbend TV',x:613.8,z:28.98}
  ];
  return choices.find(choice=>distanceTo(choice.x,choice.z)<1.14)??null;
}
function atWillowBed(){
  return !active&&!indoors&&player.position.x>628.2&&distanceTo(631.3,22.52)<2.3;
}
for(const boat of sea.boats){
  boat.rider=avatar.clone(true);
  boat.rider.scale.setScalar(.83);
  boat.rider.position.set(0,.24,boat.personal?-.49:-.89);
  boat.rider.visible=false;
  boat.mesh.add(boat.rider);
}
const waterHere=()=>!active&&!indoors&&!ferryRider&&!ferryPlatform(player.position.x,player.position.z)&&isWater(player.position.x,player.position.z);
const ramps=[
  {name:'Downtown Stunt Ramp',x:0,z:67,angle:-.26,width:5.7,length:12},
  {name:'West End Stunt Ramp',x:-40,z:-65,angle:.31,width:5.9,length:13},
  {name:'East Avenue Launch',x:80,z:104,angle:-.33,width:6.3,length:14},
  {name:'Foundry Container Jump',x:-48,z:-337,angle:-.34,width:9,length:29}
];
const skywayPlatforms=buildContainerSkyway(scene,solid,body,C,box,sign);
buildRampPark(scene,solid,body,C,box,sign);
let driftScore=0,driftBest=0,driftCooldown=0;
let skywayStage=0,skywayVehicle=null;
function tickContainerSkyway(){
  const vehicle=active;
  const p=position();
  if(!vehicle||vehicle.aircraft||vehicle.boat||Math.abs(p.x+73)>6.2||p.z>-265||p.z<-386){
    skywayStage=0;
    skywayVehicle=null;
    return;
  }
  if(skywayVehicle!==vehicle){skywayVehicle=vehicle;skywayStage=0;}
  const platform=skywayPlatforms[skywayStage];
  if(!platform||vehicle.airborne||p.z>platform.start-.7||p.z<platform.end+.7||
    Math.abs(p.y-vehicle.rest-platform.height)>.6)return;
  skywayStage++;
  if(skywayStage===skywayPlatforms.length)sayCombat('Container Skyway complete · 3 gaps cleared');
  else sayCombat('Container Skyway · Deck '+skywayStage+' of '+skywayPlatforms.length);
}
for(const {name,x,z,angle,width,length} of ramps){
  const thickness=.36,y=Math.sin(Math.abs(angle))*length/2-.47;
  const mesh=box(scene,x,y,z,width,thickness,length,0x546b80);
  mesh.rotation.x=angle;
  obstacles.push(mesh);
  const collider=body(x,y,z,new C.Box(new C.Vec3(width/2,thickness/2,length/2)));
  collider.quaternion.setFromEuler(angle,0,0);
  collider.aabbNeedsUpdate=true;
  for(const stripe of [-1,1]){
    const edge=box(scene,x+stripe*(width/2-.2),y+.2,z,.23,.045,length,0xffbc63,0x292116);
    edge.rotation.x=angle;
  }
  sign(name,x+width*.73,2.1,z-Math.sign(-angle)*5,angle<0?Math.PI:0,5.9);
}
for(const [x,z,color] of [[-64,-316,0x995345],[-32,-316,0x487889],[-64,-352,0xb98142],[-32,-352,0x537268]]){
  solid(x,1.35,z,3.15,2.7,11.8,color);
  for(let i=-5;i<=5;i++)box(scene,x+1.585,1.35,z+i,.05,2.3,.11,0x33434c);
}
const hillPin={name:'Foundry Hill Trail',x:58,z:-300};
for(const [z,angle] of [[-312,.19],[-337,-.19]]){
  const slope=box(scene,58,2.27,z,17,.36,25.5,0x7e7156);
  slope.rotation.x=angle;
  const collider=body(58,2.27,z,new C.Box(new C.Vec3(8.5,.18,12.75)));
  collider.quaternion.setFromEuler(angle,0,0);
  collider.aabbNeedsUpdate=true;
}
const circuitGate={name:'Circuit Gate',x:0,z:33};
const trackZ=235, trackX=57, trackDepth=31, raceLaps=2, raceGates=8;
const raceCar=makeCar(trackX,trackZ-5,0x59d7ab,0);
const rivals=[
  {model:makeCar(0,0,0xf3a345,0,true).mesh,period:31},
  {model:makeCar(0,0,0xe56188,0,true).mesh,period:35},
  {model:makeCar(0,0,0x6589ed,0,true).mesh,period:39}
];
const trackMarker=new T.Mesh(new T.CylinderGeometry(2.9,3.8,8,24,1,true),
  new T.MeshBasicMaterial({color:0xffce67,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false}));
trackMarker.visible=false;
scene.add(trackMarker);
let race=null,bestRace=0;
try{bestRace=Number(profileStorage.getItem('metroverse-race-best'))||0;}catch{}
function flatRing(inner,outer,x,z,color,height){
  const mesh=new T.Mesh(new T.RingGeometry(inner,outer,96),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  mesh.rotation.x=-Math.PI/2;
  mesh.scale.set(x,z,1);
  mesh.position.set(0,height,trackZ);
  scene.add(mesh);
}
solid(0,-.3,trackZ,146,.6,96,0x46765e);
flatRing(.72,1.18,trackX,trackDepth,0x272f38,.026);
flatRing(.72,.755,trackX,trackDepth,0xc8624e,.032);
flatRing(1.15,1.18,trackX,trackDepth,0xe5dfcf,.032);
for(const side of [-1,1]){
  solid(side*71,1,trackZ,1.1,2,95,0x244853);
  solid(0,1,trackZ+side*46.5,143,2,1.1,0x244853);
  box(scene,side*50,1,trackZ+side*40,20,2,5,0x426379);
  box(scene,side*50,2.14,trackZ+side*40,19,.28,6,0x789baf);
}
for(let i=0;i<8;i++)box(scene,43.6+i*2.8,.045,trackZ,2.8,.038,1.55,i%2?0xeeeeed:0x141922);
sign('HPX CIRCUIT',0,5,trackZ-43,0,29);
sign('CIRCUIT GATE',0,4,37,Math.PI,10);
box(scene,0,.045,circuitGate.z,4.6,.05,3.5,0x3f9a8a);
function racePoint(angle){
  return {x:Math.cos(angle)*trackX,z:trackZ+Math.sin(angle)*trackDepth};
}
function enterRace(){
  active=raceCar;
  world.removeBody(player);
  startRace();
}
function startRace(){
  race={time:-3,gates:0,finish:0,rank:0};
  raceCar.physics.position.set(trackX,.75,trackZ-5);
  raceCar.physics.velocity.setZero();
  raceCar.speed=0;
  raceCar.heading=0;
  orbit=0;
}
function leaveRace(){
  if(!race)return;
  race=null;
  trackMarker.visible=false;
  for(const rival of rivals)rival.model.visible=false;
  raceCar.physics.velocity.setZero();
  raceCar.physics.position.set(trackX,.75,trackZ-5);
  active=null;
  player.position.set(circuitGate.x,.52,circuitGate.z-3);
  player.velocity.setZero();
  world.addBody(player);
  orbit=0;
}
function updateRace(dt){
  const {physics}=raceCar;
  race.time+=dt;
  const gate=racePoint((race.gates%raceGates)*Math.PI*2/raceGates);
  trackMarker.visible=!race.finish;
  trackMarker.position.set(gate.x,4,gate.z);
  if(race.time>=0&&!race.finish&&distanceTo(gate.x,gate.z,physics.position)<8){
    race.gates++;
    if(race.gates>raceGates*raceLaps){
      race.finish=race.time;
      race.rank=1+rivals.filter(rival=>rival.period*raceLaps<race.finish).length;
      if(!bestRace||race.finish<bestRace){
        bestRace=race.finish;
        try{profileStorage.setItem('metroverse-race-best',String(bestRace));}catch{}
      }
    }
  }
  for(const [i,rival] of rivals.entries()){
    const angle=-.19-i*.12+Math.max(0,race.time)/rival.period*Math.PI*2;
    const p=racePoint(angle);
    const lane=1+(i-1)*.077;
    rival.model.visible=true;
    rival.model.position.set(p.x*lane,0,trackZ+(p.z-trackZ)*lane);
    rival.model.rotation.y=Math.atan2(-Math.sin(angle)*trackX,Math.cos(angle)*trackDepth);
    animateRoadCar(rival.model,Math.PI*(trackX+trackDepth)/rival.period,0,dt);
  }
}
function showRaceHud(){
  const lap=Math.min(raceLaps,1+Math.floor(Math.max(0,race.gates-1)/raceGates));
  $('progress').textContent='CIRCUIT · LAP '+lap+' / '+raceLaps;
  $('objective').textContent=race.finish?'Finished · position '+race.rank+' / 4':race.time<0?'Starting in '+Math.ceil(-race.time):'HPX Circuit';
  $('detail').textContent=race.finish?'Press R to race again or F to return to the city.':'Drive through the amber gates. Grass reduces grip.';
  $('distance').textContent=race.finish?race.finish.toFixed(1)+' s':Math.max(0,race.time).toFixed(1)+' s';
  $('route-status').textContent=bestRace?'Personal best · '+bestRace.toFixed(1)+' s':'Three AI rivals · two laps';
  marker.visible=false;
}
const tasks=[
  {title:'First dispatch',detail:'Walk into the pickup beacon.',x:0,z:26},
  {title:'Cross-town courier',detail:'Drive through the beacon on East Avenue.',x:58,z:0,car:true},
  {title:'Riverside relay',detail:'Deliver the package to the north checkpoint.',x:80,z:-80},
  {title:'Midnight circuit',limit:64,mode:'car',route:[[80,-40],[40,-40],[40,40],[-40,40],[-40,0]]},
  {title:'Park courier sprint',limit:62,mode:'foot',route:[[-40,0],[-40,-40],[0,-40],[0,0],[20,8]]},
  {title:'Last train delivery',limit:82,mode:'foot',route:[[20,8],[100,-88,'Ride from Central Metro to Harbor Metro.'],[120,-80],[120,-40],[80,-40],[80,0]]}
];
const marker=new T.Group();
const beam = new T.Mesh(new T.CylinderGeometry(1.65,2.55,7,16,1,true),new T.MeshBasicMaterial({color:0xffbe52,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));
beam.position.y=3.53;
marker.add(beam);
const ring = new T.Mesh(new T.RingGeometry(2.25,2.65,32),new T.MeshBasicMaterial({color:0xffcf66,side:T.DoubleSide}));
ring.rotation.x=-Math.PI/2;
ring.position.y=.09;
marker.add(ring);
scene.add(marker);
let mission=0,checkpoint=0,remaining=0,retry=false;
try{mission=Math.min(tasks.length,Math.max(0,Number.parseInt(profileStorage.getItem('metroverse-mission'),10)||0));}catch{}
let active=null,paused=true,started=false,orbit=0,pitch=.42,facing=0,hour=8,steps=0;
let view=0,waypoint=null;
const cameraViews=['Chase','Wide','Face','First person'];
let jumpQueued=false;
const keys=new Set();
const pointerKeys=new Map();
let photoMode=false,photoCapture=false;
const photoPanel=document.createElement('aside');
photoPanel.id='photo-tools';
photoPanel.hidden=true;
photoPanel.innerHTML='<label>Frame <input type="range" min="35" max="85" value="61" aria-label="Photo field of view"></label><button type="button" id="capture-photo">Save PNG</button><button type="button" id="close-photo">Exit photo mode</button><span id="photo-status" role="status"></span>';
document.body.append(photoPanel);
const photoStyle=document.createElement('style');
photoStyle.textContent=`
  .hpx-photo :is(header,#mission,#radar,#status,#combat,#action,#venue,#talk,#pause,#touch,#team-tools,#conversation,#reticle,#dispatch-banner,#online-status){visibility:hidden}
  #photo-tools{position:fixed;z-index:10;left:50%;bottom:max(15px,env(safe-area-inset-bottom));transform:translateX(-50%);width:max-content;max-width:96vw;display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;padding:.55rem .7rem;background:#101e2dec;border:1px solid #8fbab877;border-radius:.7rem;color:#e7f9f2}
  #photo-tools label{display:flex;align-items:center;gap:.38rem}
  #photo-tools input[type=range]{width:clamp(68px,19vw,145px)}
  #photo-tools button{min-height:42px;padding:.4rem .57rem}
  #photo-status:empty{display:none}
`;
document.head.append(photoStyle);
const photoZoom=photoPanel.querySelector('input');
function togglePhotoMode(){
  if(!photoMode&&(paused||!renderer||dispatchCall.open||mapDialog.open||jobMenu.open||garage.open||activities.open||phone.open||puzzle.open||saveDialog.open||$('room').open))return;
  photoMode=!photoMode;
  photoPanel.hidden=!photoMode;
  document.body.classList.toggle('hpx-photo',photoMode);
  $('photo-status').textContent='';
  keys.clear();
  pointerKeys.clear();
  clearThumbstick();
  camera.fov=photoMode?Number(photoZoom.value):61;
  camera.updateProjectionMatrix();
  if(photoMode)$('capture-photo').focus();
}
photoZoom.oninput=()=>{camera.fov=Number(photoZoom.value);camera.updateProjectionMatrix();};
$('capture-photo').onclick=()=>{photoCapture=true;$('photo-status').textContent='Preparing photo…';};
$('close-photo').onclick=togglePhotoMode;
function savePhotoFrame(){
  if(!photoCapture)return;
  photoCapture=false;
  try{
    renderer.domElement.toBlob(blob=>{
      if(!blob){$('photo-status').textContent='Photo could not be saved.';return;}
      const link=document.createElement('a');
      const url=URL.createObjectURL(blob);
      link.href=url;
      link.download='HPX-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1500);
      $('photo-status').textContent='Photo ready';
    },'image/png');
  }catch{$('photo-status').textContent='Photo could not be saved.';}
}
const gamepadKeys=new Set();
const thumbInput={x:0,y:0,id:null};
function clearThumbstick(){
  thumbInput.x=thumbInput.y=0;
  thumbInput.id=null;
  $('thumb-nub')?.style.setProperty('transform','translate(0,0)');
}
function thumbVector(x,y){
  const magnitude=Math.hypot(x,y);
  if(magnitude<.13)return {x:0,y:0};
  const strength=(Math.min(1,magnitude)-.13)/.87;
  return {x:x/magnitude*strength,y:y/magnitude*strength};
}
const nowDown=(...codes)=>codes.some(code=>keys.has(code)||gamepadKeys.has(code)||[...pointerKeys.values()].includes(code));
let padButtons=[];
function pollController(enabled){
  gamepadKeys.clear();
  const pad=Array.from(navigator.getGamepads?.()??[]).find(candidate=>candidate?.mapping==='standard');
  if(!pad){padButtons=[];return;}
  const pressed=pad.buttons.map(button=>button.pressed);
  if(enabled){
    if(pad.axes[1]<-.24||pressed[12]||active&&pressed[7])gamepadKeys.add('KeyW');
    if(pad.axes[1]>.24||pressed[13])gamepadKeys.add('KeyS');
    if(pad.axes[0]<-.24||pressed[14])gamepadKeys.add('KeyA');
    if(pad.axes[0]>.24||pressed[15])gamepadKeys.add('KeyD');
    if(pressed[6]||pressed[4])gamepadKeys.add('ShiftLeft');
    if(bout&&pressed[6])gamepadKeys.add('KeyF');
    for(const [index,action] of [[0,interact],[1,useVenue],[2,()=>{if(bout)boxingPunch();else if(!active)jumpQueued=true;}],[3,cycleView]]){
      if(pressed[index]&&!padButtons[index])action();
    }
  }
  padButtons=pressed;
}
const focus=new T.Vector3(),eye=new T.Vector3(),delta=new T.Vector3();
const ray=new T.Raycaster();
const minimap=$('map').getContext('2d');
function position(){return active?active.physics.position:player.position}
function distanceTo(x,z,p=position()){return Math.hypot(x-p.x,z-p.z)}
function nearestCar(){
  return [...cars,...sea.boats].reduce((best,car)=>{
    const distance=distanceTo(car.physics.position.x,car.physics.position.z);
    if(distance>=(car.boat?7.6:4))return best;
    return !best||distance<distanceTo(best.physics.position.x,best.physics.position.z)?car:best;
  },null);
}
let transfer=null,transferPose=null;
function isRoadCar(car){return Boolean(car&&!car.bike&&!car.boat&&!car.aircraft);}
function beginTransfer(car,direction){
  if(Math.abs(car.speed)>1.6){sayCombat('Stop the car before using the driver door');return;}
  const from=direction==='exit'?driverSeat(car):player.position;
  const safe=(x,z)=>(Math.max(Math.abs(x),Math.abs(z))<149||isCoastal(x,z)||inForest(x,z)||inProving(x,z)||airportContains(x,z)||castleContains(x,z)||inWillow(x,z)||inHighway(x,z))&&
    !isWater(x,z)&&obstacles.every(mesh=>mesh.position.y+mesh.scale.y/2<Math.max(home.groundAt(x,z),castleGround(x,z))+.22||
      Math.abs(x-mesh.position.x)>mesh.scale.x/2+.39||Math.abs(z-mesh.position.z)>mesh.scale.z/2+.39)&&
    cars.every(other=>other===car||Math.hypot(x-other.physics.position.x,z-other.physics.position.z)>1.62);
  const sequence=makeDriverTransfer(car,from,direction,safe);
  if(!sequence){sayCombat('Clear the driver side before opening the door');return;}
  for(const step of sequence.steps){
    if(step.to&&(step.type==='walk'||step.type==='rise'||step.to.y===.54))step.to.y+=Math.max(home.groundAt(step.to.x,step.to.z),castleGround(step.to.x,step.to.z));
  }
  car.speed=0;
  car.physics.velocity.setZero();
  player.velocity.setZero();
  jumpQueued=false;
  transfer=sequence;
  transferPose=null;
}
function tickTransfer(dt){
  const {car,direction}=transfer;
  const result=animateTransfer(transfer,dt);
  transferPose=result;
  const dx=result.point.x-player.position.x,dz=result.point.z-player.position.z;
  player.position.set(result.point.x,result.point.y,result.point.z);
  player.aabbNeedsUpdate=true;
  facing=result.walking&&Math.hypot(dx,dz)>.002?Math.atan2(dx,dz):car.heading;
  for(const [i,leg] of legs.entries())leg.rotation.x=result.walking?Math.sin(localTime*13+i*Math.PI)*.52:0;
  turnDriverDoor(car.mesh,result.angle);
  if(!result.done)return;
  if(direction==='enter'){
    world.removeBody(player);
    active=car;
    orbit=car.heading;
  }else{
    active=null;
    world.addBody(player);
    orbit=car.heading;
  }
  player.velocity.setZero();
  transfer=null;
  transferPose=null;
}
function cancelTransfer(){
  if(transfer)turnDriverDoor(transfer.car.mesh,0);
  transfer=null;
  transferPose=null;
}
function interact(){
  if(scenicRide||ferryRider||home.climbing()||busRider||metroRider)return;
  if(bout&&!paused){finishBout('Left the ring');return;}
  if(paused||race||transfer||tower.riding())return;
  if(atWillowDoor()){toggleWillowDoor();return;}
  if(!active&&home.atEntry(position())){home.toggleEntry(position());return;}
  if(!active&&tower.doorNear(position())){tower.toggleDoor(position());return;}
  const entrance=venueDoor();
  if(entrance){entrance.open=!entrance.open;return;}
  const aircraft=!active&&nearestCar();
  if(aircraft?.aircraft){
    active=aircraft;
    orbit=aircraft.heading;
    player.velocity.setZero();
    return;
  }
  if(active?.aircraft){
    if(active.airborne||active.speed>1.3){sayCombat('Land on the runway and stop before leaving');return;}
    player.position.set(active.physics.position.x+2.3,.52,active.physics.position.z);
    player.velocity.setZero();
    player.aabbNeedsUpdate=true;
    active=null;
    return;
  }
  if(active?.robot?.enabled){toggleVehicleForm();return;}
  if(isRoadCar(active)){if(!active.airborne)beginTransfer(active,'exit');return;}
  if(!active&&!safari.doorNear(position())){
    const candidate=nearestCar();
    if(isRoadCar(candidate)){beginTransfer(candidate,'enter');return;}
  }
  if(!active&&safari.doorNear(position())){safari.toggleDoor(position());world.broadphase.dirty=true;return;}
  if(active){
    if(active.airborne)return;
    const {physics,heading}=active;
    const options=[1,-1,0].map(side=>({
      x:physics.position.x+(side?Math.cos(heading)*side*2.1:-Math.sin(heading)*2.65),
      z:physics.position.z+(side?-Math.sin(heading)*side*2.1:-Math.cos(heading)*2.65)
    }));
    const spot=options.find(({x,z})=>(Math.max(Math.abs(x),Math.abs(z))<149||isCoastal(x,z)||inForest(x,z)||inProving(x,z)||airportContains(x,z)||castleContains(x,z)) &&
      obstacles.every(mesh=>mesh.position.y+mesh.scale.y/2<.22||Math.abs(x-mesh.position.x)>mesh.scale.x/2+.53 ||
        Math.abs(z-mesh.position.z)>mesh.scale.z/2+.53) &&
      cars.every(car=>car===active||Math.hypot(x-car.physics.position.x,z-car.physics.position.z)>2.4));
    if(!spot)return;
    player.position.set(spot.x,isWater(spot.x,spot.z)?-.42:Math.max(home.groundAt(spot.x,spot.z),castleGround(spot.x,spot.z))+.52,spot.z);
    player.velocity.setZero();
    world.addBody(player);
    active.speed=0;
    active=null;
  }else{
    active=nearestCar()||null;
    if(!active)return;
    world.removeBody(player);
    orbit=active.heading;
  }
}
function reset(){
  scenicRide=null;
  charter.position.set(-78,.14,-209);
  charter.rotation.set(0,Math.PI,0);
  ferryRider=false;
  home.cancelClimb();
  diving=false;
  diveAir=30;
  metroRider=false;
  clearLeisure();
  golfRun=null;
  golfBall.visible=false;
  busRider=false;
  if(bout)finishBout('Bout ended');
  tower.reset();
  foundryTrial=null;
  foundryBeacon.visible=false;
  cancelTransfer();
  keys.clear();
  pointerKeys.clear();
  jumpQueued=false;
  trapApproach=null;
  if(race){startRace();return;}
  indoors=null;
  checkpoint=0;
  remaining=0;
  retry=false;
  if(active){
    const car=active;
    if(car.boat)car.physics.position.set(car.x,0,car.z);
    else car.physics.position.set(3,1.12,10);
    car.physics.velocity.setZero();
    car.speed=0;
    car.heading=car.homeHeading??0;
    car.physics.quaternion.setFromEuler(0,car.heading,0);
    car.physics.angularVelocity.setZero();
    car.physics.aabbNeedsUpdate=true;
    car.condition=100;
    car.impact=0;
    active=null;
    world.addBody(player);
  }
  player.position.set(0,.52,10);
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
  world.broadphase.dirty=true;
  orbit=0;
}
function setPaused(value){
  clearThumbstick();
  paused=value;
  keys.clear();
  pointerKeys.clear();
  jumpQueued=false;
  $('overlay').hidden=!value;
  $('pause').hidden=value;
  $('touch').hidden=value;
  $('action').hidden=true;
  $('venue').hidden=true;
  $('talk').hidden=true;
  $('conversation').hidden=true;
  $('start').textContent=started?'Resume game':'Enter city';
}
$('start').onclick=()=>{started=true;setPaused(false)};
$('pause').onclick=()=>setPaused(true);
$('jump').onclick=()=>{if(!paused&&!active)jumpQueued=true;};
let touchFlightClimb=false;
$('jump').addEventListener('pointerdown',event=>{
  if(!active?.aircraft||paused)return;
  event.currentTarget.setPointerCapture(event.pointerId);
  touchFlightClimb=true;
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  $('jump').addEventListener(event,()=>{touchFlightClimb=false;});
}
$('action').onclick=()=>{if(race?.finish)startRace();else interact();};
function cycleView(){
  view=(view+1)%cameraViews.length;
  $('camera-view').textContent=cameraViews[view];
  $('camera-view').setAttribute('aria-label','Change camera view: '+cameraViews[view]);
}
$('camera-view').onclick=cycleView;
const mapDialog=$('city-map');
$('open-map').onclick=()=>{
  keys.clear();
  pointerKeys.clear();
  for(const [index,button] of [...destinations.children].entries()){
    const place=locations[index];
    button.textContent=place.name+' · '+Math.round(distanceTo(place.x,place.z))+' m';
  }
  drawOverview();
  mapDialog.showModal();
};
window.addEventListener('keydown',event=>{
  if(photoMode){if(event.code==='Escape'||event.code==='KeyO'){event.preventDefault();togglePhotoMode();}return;}
  if(event.code==='KeyO'&&!event.repeat){togglePhotoMode();return;}
  if(dispatchCall.open||mapDialog.open||$('room').open||jobMenu.open||puzzle.open||garage.open||phone.open||activities.open||saveDialog.open)return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(event.code)&&!paused)event.preventDefault();
  keys.add(event.code);
  if(event.repeat)return;
  if(event.code==='Escape'&&started)setPaused(!paused);
  if(event.code==='Space'&&!paused&&!active)jumpQueued=true;
  if(event.code==='KeyE')interact();
  if(event.code==='KeyB')toggleVehicleForm();
  if(event.code==='KeyF')useVenue();
  if(event.code==='KeyG')talk();
  if(event.code==='KeyQ')cycleWeapon();
  if(/^Digit[1-4]$/.test(event.code))equipWeapon(Number(event.code.at(-1))%4);
  if(event.code==='KeyV'||event.code==='KeyP')openGarage();
  if(event.code==='KeyL')toggleHeadlamps();
  if(event.code==='KeyH')horn();
  if(event.code==='KeyJ')cycleVehicleSignals();
  if(event.code==='KeyK')toggleWorkEquipment();
  if(event.code==='KeyU')toggleEngineSound();
  if(event.code==='KeyT')switchLead();
  if(event.code==='KeyY')togglePartner();
  if(event.code==='KeyI')openPhone();
  if(event.code==='KeyX')fireWeapon();
  if(event.code==='KeyC'&&!paused)cycleView();
  if(event.code==='KeyM'&&!paused)$('open-map').click();
  if(event.code==='KeyR'&&!paused)reset();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>{if(started)setPaused(true)});
document.querySelectorAll('[data-key]').forEach(button=>{
  button.onpointerdown=event=>{
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointerKeys.set(event.pointerId,button.dataset.key);
  };
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(type,event=>pointerKeys.delete(event.pointerId));
  }
});
const touchRoot=$('touch');
const directionalPad=touchRoot.querySelector('.pad');
const thumbstick=document.createElement('div');
thumbstick.id='thumbstick';
thumbstick.setAttribute('role','img');
thumbstick.setAttribute('aria-label','Drag the thumbstick to walk or drive');
const thumbNub=document.createElement('span');
thumbNub.id='thumb-nub';
thumbstick.append(thumbNub);
touchRoot.insertBefore(thumbstick,directionalPad);
function updateThumbstick(event){
  const rect=thumbstick.getBoundingClientRect();
  const reach=rect.width*.36;
  const input=thumbVector((event.clientX-rect.left-rect.width/2)/reach,(rect.top+rect.height/2-event.clientY)/reach);
  thumbInput.x=input.x;
  thumbInput.y=input.y;
  thumbNub.style.transform='translate('+input.x*reach+'px,'+(-input.y*reach)+'px)';
}
thumbstick.onpointerdown=event=>{
  if(paused||thumbInput.id!==null)return;
  event.preventDefault();
  thumbInput.id=event.pointerId;
  thumbstick.setPointerCapture(event.pointerId);
  updateThumbstick(event);
};
thumbstick.onpointermove=event=>{if(thumbInput.id===event.pointerId)updateThumbstick(event);};
for(const name of ['pointerup','pointercancel','lostpointercapture'])
  thumbstick.addEventListener(name,event=>{if(thumbInput.id===event.pointerId)clearThumbstick();});
const mobileQuick=document.createElement('details');
mobileQuick.className='mobile-quick';
const quickTitle=document.createElement('summary');
quickTitle.textContent='Quick actions';
mobileQuick.append(quickTitle);
function addQuickAction(name,run,close=true){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=name;
  button.onclick=()=>{
    clearThumbstick();
    if(close)mobileQuick.open=false;
    run();
  };
  mobileQuick.append(button);
  return button;
}
addQuickAction('Map',()=>$('open-map').click());
addQuickAction('Jobs',()=>$('open-jobs').click());
addQuickAction('Phone',openPhone);
addQuickAction('Garage',openGarage);
addQuickAction('Camera',cycleView);
addQuickAction('Photo mode',togglePhotoMode);
addQuickAction('Centre camera',()=>{
  orbit=active?.heading??facing;
  pitch=.56;
});
let touchMode='stick',touchHand='left',touchLook='normal';
try{
  const saved=JSON.parse(profileStorage.getItem('hpx-touch-layout')||'null');
  if(saved){touchMode=saved.mode==='pad'?'pad':'stick';touchHand=saved.hand==='right'?'right':'left';touchLook=saved.look==='slow'?'slow':'normal';}
}catch{}
const modeButton=addQuickAction('Movement',()=>{touchMode=touchMode==='stick'?'pad':'stick';applyTouchLayout();},false);
const handButton=addQuickAction('Movement side',()=>{touchHand=touchHand==='left'?'right':'left';applyTouchLayout();},false);
const lookButton=addQuickAction('Swipe speed',()=>{touchLook=touchLook==='normal'?'slow':'normal';applyTouchLayout();},false);
function applyTouchLayout(){
  touchRoot.classList.toggle('right-handed-move',touchHand==='right');
  thumbstick.hidden=touchMode!=='stick';
  directionalPad.hidden=touchMode!=='pad';
  modeButton.textContent=touchMode==='stick'?'Movement: thumbstick':'Movement: arrow pad';
  handButton.textContent='Movement side: '+touchHand;
  lookButton.textContent='Swipe speed: '+touchLook;
  try{profileStorage.setItem('hpx-touch-layout',JSON.stringify({mode:touchMode,hand:touchHand,look:touchLook}));}catch{}
}
touchRoot.append(mobileQuick);
applyTouchLayout();
const touchStyle=document.createElement('style');
touchStyle.textContent=`
  #thumbstick{width:clamp(100px,27vw,132px);aspect-ratio:1;position:relative;display:grid;place-items:center;border-radius:50%;border:1px solid #aee5d977;background:#102333b8;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none}
  #thumb-nub{width:46%;aspect-ratio:1;border:1px solid #e1fff1a8;border-radius:50%;background:#73b8b0c7;box-shadow:0 3px 28px #0007;pointer-events:none}
  #touch.right-handed-move{flex-direction:row-reverse}
  #touch{bottom:max(16px,env(safe-area-inset-bottom))}
  #touch .mobile-quick{position:absolute;bottom:calc(100% + .5rem);right:0;pointer-events:auto;max-width:min(15rem,70vw);border:1px solid #80a7ab78;border-radius:.75rem;background:#132636ed;color:white}
  #touch .mobile-quick summary{padding:.65rem .8rem;cursor:pointer;touch-action:manipulation;min-height:44px}
  #touch .mobile-quick button{display:block;margin:.28rem;width:calc(100% - .56rem);text-align:left}
  #touch.right-handed-move .mobile-quick{left:0;right:auto}
  #touch .mobile-quick[open]{max-height:min(48vh,430px);overflow:auto;touch-action:pan-y}
  #touch .mobile-quick[open] button{touch-action:pan-y}
  @media (pointer:coarse),(max-width:700px){
    #touch .drive-pad button{min-width:68px;min-height:52px}
    #action,#venue{min-height:44px;max-width:62vw;white-space:normal}
    #touch{z-index:7}
  }
`;
document.head.append(touchStyle);
let drag=null;
$('world').onpointerdown=event=>{
  if(paused||drag)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:0};
  $('world').setPointerCapture(event.pointerId);
};
$('world').onpointermove=event=>{
  if(!drag||drag.id!==event.pointerId)return;
  drag.moved+=Math.hypot(event.clientX-drag.x,event.clientY-drag.y);
  const sensitivity=event.pointerType==='touch'&&touchLook==='slow'?.59:1;
  orbit-=(event.clientX-drag.x)*.006*sensitivity;
  pitch=T.MathUtils.clamp(pitch+(event.clientY-drag.y)*.005*sensitivity,.2,1.05);
  drag.x=event.clientX;
  drag.y=event.clientY;
};
$('world').onpointerup=event=>{
  if(drag?.id===event.pointerId&&drag.moved<5&&event.pointerType==='mouse'&&event.button===0)fireWeapon();
};
$('world').onlostpointercapture=()=>{drag=null};

function objective(){
  const task=tasks[mission];
  if(!task?.route)return task;
  const [x,z,hint]=task.route[checkpoint];
  return {x,z,hint,car:task.mode==='car',foot:task.mode==='foot'};
}
function updateMissions(){
  const task=tasks[mission];
  const target=objective();
  if(!paused&&!mapDialog.open&&target&&distanceTo(target.x,target.z)<(task.route?5:3.6)&&
      (!target.car||active)&&(!target.foot||!active)){
    if(task.route&&checkpoint<task.route.length-1){
      if(!checkpoint){
        remaining=task.limit;
        if(task.title==='Midnight circuit')hour=23;
      }
      checkpoint++;
      retry=false;
    }else{
      mission++;
      checkpoint=0;
      remaining=0;
      retry=false;
      try{profileStorage.setItem('metroverse-mission',String(mission));}catch{}
    }
  }
  const next=tasks[mission];
  const point=objective();
  marker.visible=Boolean(point)&&!indoors;
  if(point)marker.position.set(point.x,0,point.z);
  $('progress').textContent=next?'MISSION '+String(mission+1).padStart(2,'0')+' / 06':'6 / 6 MISSIONS';
  $('objective').textContent=next?.title||'All six missions complete';
  $('detail').textContent=point?.hint||next?.detail||(point?(point.car?'Drive through the amber checkpoint.':'Reach the amber checkpoint on foot.'):'Free roam is open.');
  $('distance').textContent=point&&!indoors?Math.round(distanceTo(point.x,point.z))+' m':'';
  $('route-status').textContent=next?.route?(retry?'Time expired. Return to checkpoint 1.':
    'Checkpoint '+(checkpoint+1)+' / '+next.route.length+' · '+(checkpoint?Math.ceil(remaining)+' s left':next.limit+' s once started')):'';
}
function hasSupport(entity,rest){
  return (entity.position.y<rest+.15&&Math.abs(entity.velocity.y)<1.3)||
    world.contacts.some(({bi,bj,ni})=>(bi===entity&&ni.y<-.6)||(bj===entity&&ni.y>.6));
}
let bestAir=0,airNotice=0;
try{bestAir=Number(profileStorage.getItem('metroverse-airtime'))||0;}catch{}
function updateAir(car,dt){
  const airborne=!hasSupport(car.physics,car.rest)&&car.physics.position.y>car.rest+.24;
  if(airborne)car.airTime+=dt;
  else if(car.airTime>.22){
    airNotice=3;
    if(car.airTime>bestAir){
      bestAir=car.airTime;
      try{profileStorage.setItem('metroverse-airtime',String(bestAir));}catch{}
    }
    car.airTime=0;
  }else car.airTime=0;
  car.airborne=airborne;
}
function roadSurface(x,z){
  if(inHighway(x,z))return willowPaved(x,z)?'asphalt':'grass';
  if(inWillow(x,z))return willowPaved(x,z)?'asphalt':'grass';
  if(castleContains(x,z))return castleGround(x,z)>.04?'concrete':'grass';
  if(inForest(x,z))return home.groundAt(x,z)>.08?'concrete':Math.abs(z+80)<6.25?'gravel':'grass';
  if(isCoastal(x,z))return Math.abs(z-80)<5?'asphalt':'sand';
  if(inProving(x,z)){
    if(x<-96)return 'asphalt';
    const paved=(Math.abs(x)<8.5||Math.abs(z+272)<6.5||Math.abs(x+47)<7.5&&Math.abs(z+254)<48||
      Math.abs(x+73)<6.5&&z<-200||Math.abs(x-72)<8&&z<-260||
      Math.hypot(x-48,z+266)<31||motorRoads.some(([rx,rz,w,d])=>Math.abs(x-rx)<w/2&&Math.abs(z-rz)<d/2));
    return paved?'asphalt':'grass';
  }
  if(airportContains(x,z))return Math.abs(x+78)<16||Math.abs(z+421)<10&&x<11||Math.abs(x)<10&&z>-425||Math.abs(z+815)<8&&x<260||Math.abs(z+515)<6&&x<134||
    worksRoads.some(([rx,rz,w,d])=>Math.abs(x-rx)<w/2&&Math.abs(z-rz)<d/2)||
    (x>260&&z<-550&&waterfrontRoad.some(point=>(point.x-x)**2+(point.z-z)**2<39))||
    (x>1007&&x<1033&&z>-732&&z<-652)||(x>930&&x<1150&&z>-861&&z<-722)?'asphalt':'grass';
  return roads.some(road=>Math.abs(x-road-streetOffset(road,z,false))<streetHalfWidth||
    Math.abs(z-road-streetOffset(road,x,true))<streetHalfWidth)?'asphalt':'concrete';
}
const surfaceHandling={
  asphalt:{speed:1,grip:9,resistance:0},
  concrete:{speed:.88,grip:7.6,resistance:.13},
  gravel:{speed:.81,grip:5.5,resistance:.32},
  grass:{speed:.65,grip:4.3,resistance:.57},
  sand:{speed:.60,grip:3.5,resistance:.72}
};
function move(dt){
  const forward=T.MathUtils.clamp(Number(nowDown('KeyW','ArrowUp'))-Number(nowDown('KeyS','ArrowDown'))+thumbInput.y,-1,1);
  const right=T.MathUtils.clamp(Number(nowDown('KeyD','ArrowRight'))-Number(nowDown('KeyA','ArrowLeft'))+thumbInput.x,-1,1);
  const boost=nowDown('ShiftLeft','ShiftRight')||(Boolean(active)&&nowDown('Space'));
  if(active?.aircraft){
    fly(dt,forward,right,nowDown('ShiftLeft','ShiftRight'),nowDown('Space')||touchFlightClimb);
  }else if(active?.boat){
    orbit+=steerBoat(active,forward,right,boost,dt);
    world.broadphase.dirty=true;
  }else if(active){
    const car=active;
    const throttle=consumeRoadFuel(car,dt,forward);
    car.braking=boost||forward<0&&car.speed>.7||forward>0&&car.speed<-.7;
    const onGrass=race&&Math.hypot(car.physics.position.x/trackX,(car.physics.position.z-trackZ)/trackDepth)<.73;
    const surface=onGrass?'grass':race?'asphalt':roadSurface(car.physics.position.x,car.physics.position.z);
    const handling=surfaceHandling[surface];
    const offRoad=['dirt','rally','utility'].includes(car.modelSpec?.variant);
    car.surface=surface;
    const groundLimit=offRoad&&surface!=='asphalt'?Math.min(1,handling.speed+.13):handling.speed;
    const maxSpeed=onGrass?9:car.top*groundLimit*(.63+.37*car.condition/100);
    car.speed=T.MathUtils.clamp(car.speed+throttle*dt*car.accel*(car.airborne?.12:1),-8,maxSpeed);
    car.speed*=Math.exp(-dt*(boost?7:throttle?.32+handling.resistance:1.13+handling.resistance));
    car.steer=T.MathUtils.lerp(car.steer,right,1-Math.exp(-dt*15));
    const turn=car.steer*dt*(car.airborne?.44:car.steeringRate)*T.MathUtils.clamp(car.speed/4,-1,1)*(1-.27*Math.abs(car.speed)/27);
    car.heading-=turn;
    orbit-=turn;
    car.physics.quaternion.setFromEuler(0,car.heading,0);
    car.physics.aabbNeedsUpdate=true;
    const moisture=Math.max(pavementWetness,.88*localizedWetness(car.physics.position.x,car.physics.position.z));
    const wetGrip=1-moisture*(car.newTyres?.15:.37);
    const grip=handling.grip*wetGrip*(car.importedHandling?.grip??1)*(offRoad&&surface!=='asphalt'?1.16:1);
    const velocity=car.physics.velocity;
    const fx=Math.sin(car.heading),fz=Math.cos(car.heading);
    const longitudinal=velocity.x*fx+velocity.z*fz;
    const lateral=velocity.x*fz-velocity.z*fx;
    const inDriftArena=Math.hypot(car.physics.position.x-driftPad.x,car.physics.position.z-driftPad.z)<driftPad.radius;
    if(inDriftArena&&!car.airborne&&Math.abs(longitudinal)>5&&Math.abs(lateral)>1.2&&(boost||driftScore>0)){
      const prior=Math.floor(driftScore/50);
      driftScore+=Math.abs(lateral)*dt*12;
      driftCooldown=.75;
      if(Math.floor(driftScore/50)>prior)sayCombat('Drift combo · '+Math.floor(driftScore)+' points');
    }else if(driftScore>0&&(driftCooldown-=dt)<=0){
      driftBest=Math.max(driftBest,Math.floor(driftScore));
      sayCombat('Drift '+Math.floor(driftScore)+' · Session best '+driftBest);
      driftScore=0;
    }
    const driveResponse=1-Math.exp(-dt*(car.airborne?.24:car.braking?12:8));
    const nextForward=T.MathUtils.lerp(longitudinal,car.speed,driveResponse);
    const nextLateral=lateral*Math.exp(-dt*(car.airborne?.16:boost?grip*.48:grip));
    velocity.x=fx*nextForward+fz*nextLateral;
    velocity.z=fz*nextForward-fx*nextLateral;
    const rampContact=world.contacts.find(({bi,bj,ni})=>
      (bi===car.physics&&ni.y<-.72||bj===car.physics&&ni.y>.72)&&Math.abs(ni.y)<.993);
    if(rampContact&&!car.airborne){
      const n=rampContact.ni,v=car.physics.velocity;
      const slopeSpeed=T.MathUtils.clamp(-(n.x*v.x+n.z*v.z)/n.y,-7,7);
      v.y=T.MathUtils.lerp(v.y,slopeSpeed,1-Math.exp(-dt*10));
    }
  }else{
    const x=Math.sin(orbit)*forward-Math.cos(orbit)*right;
    const z=Math.cos(orbit)*forward+Math.sin(orbit)*right;
    const swimming=waterHere();
    const rate=(swimming?(boost?4.9:3.65):boost?8+profile().energy*.02+profile().fitness*.12:5.7)/Math.max(1,Math.hypot(x,z));
    const grounded=hasSupport(player,.48);
    if(swimming){
      diveAir=T.MathUtils.clamp(diveAir+dt*(diving?-1:6),0,30);
      if(diving&&!diveAir){diving=false;sayCombat('Low air · Surfacing');}
      const shore=T.MathUtils.smoothstep(player.position.x,coast.edge-4.5,coast.edge);
      const dock=player.position.x>-282&&player.position.x<coast.edge?
        T.MathUtils.smoothstep(8.2-Math.abs(player.position.z-80),0,4):0;
      const target=diving?-2.72:-.57+Math.max(shore*.97,dock*1.34);
      player.velocity.y=T.MathUtils.clamp((target-player.position.y)*8,-3,dock>.4?5.2:4);
      if(jumpQueued&&Math.max(shore,dock)>.5)player.velocity.y=4;
    }else{
      diving=false;
      if(jumpQueued&&grounded)player.velocity.y=6.9;
    }
    jumpQueued=false;
    const response=1-Math.exp(-dt*(swimming?7:grounded?25:6));
    player.velocity.x=T.MathUtils.lerp(player.velocity.x,x*rate,response);
    player.velocity.z=T.MathUtils.lerp(player.velocity.z,z*rate,response);
    if(forward||right){
      facing=Math.atan2(x,z);
      steps+=dt*(boost?18:12);
    }
    legs.forEach((leg,index)=>{leg.rotation.x=(forward||right)?Math.sin(steps+index*Math.PI)*.58:0});
  }
  world.step(1/60,dt,4);
  if(active&&!active.boat&&!active.aircraft){
    if(isWater(active.physics.position.x,active.physics.position.z)){
      active.physics.position.x=coast.edge+3;
      active.physics.position.y=active.rest+.45;
      active.physics.velocity.setZero();
      active.speed=0;
      sayCombat('Road vehicle recovered to shore');
    }
    updateAir(active,dt);
    const actual=active.physics.velocity.x*Math.sin(active.heading)+active.physics.velocity.z*Math.cos(active.heading);
    if(Math.abs(actual)<Math.abs(active.speed)*.45 && Math.abs(active.speed)>5)active.speed=actual*.55;
  }
}
function drawMap(){
  const p=position(), scale=.91;
  const mx=x=>85+(x-p.x)*scale, mz=z=>85+(z-p.z)*scale;
  minimap.fillStyle='#172635';
  minimap.fillRect(0,0,170,170);
  minimap.fillStyle='#4b675c';
  minimap.fillRect(mx(-96),mz(airportNorth),1000*scale,airportDepth*scale);
  minimap.fillRect(mx(waterfrontBounds.left),mz(waterfrontBounds.north),
    (waterfrontBounds.right-waterfrontBounds.left)*scale,(waterfrontBounds.south-waterfrontBounds.north)*scale);
  minimap.fillRect(mx(proving.left),mz(proving.north),(proving.right-proving.left)*scale,(proving.south-proving.north)*scale);
  minimap.fillStyle='#a2a9af';
  for(const [x,z,w,d] of motorRoads)minimap.fillRect(mx(x-w/2),mz(z-d/2),w*scale,d*scale);
  minimap.fillStyle='#a5a99a';
  minimap.fillRect(mx(-8.5),mz(-383),17*scale,234*scale);
  minimap.fillRect(mx(-76),mz(-278.5),153*scale,13*scale);
  minimap.fillStyle='#365941';
  minimap.fillRect(mx(149),mz(16),351*scale,90*scale);
  minimap.fillRect(mx(495),mz(-33),251*scale,155*scale);
  minimap.fillRect(mx(forest.west),mz(forest.north),(forest.east-forest.west)*scale,(forest.south-forest.north)*scale);
  minimap.fillStyle='#a69370';
  minimap.fillRect(mx(forest.west),mz(-85),(forest.east-forest.west)*scale,12.5*scale);
  minimap.strokeStyle='#aeb4ad';
  minimap.lineWidth=3;
  for(const route of willowRoutes){
    minimap.beginPath();
    route.forEach((p,i)=>i?minimap.lineTo(mx(p.x),mz(p.z)):minimap.moveTo(mx(p.x),mz(p.z)));
    minimap.stroke();
  }
  for(const {root} of safari.animals){
    if(root.visible)minimap.fillRect(mx(root.position.x)-2,mz(root.position.z)-2,4,4);
  }
  minimap.fillStyle='#276a80';
  minimap.fillRect(mx(coast.west),mz(coast.north),(coast.edge-coast.west)*scale,86*scale);
  minimap.fillStyle='#b59d75';
  minimap.fillRect(mx(-250),mz(38),100*scale,86*scale);
  minimap.fillStyle='#dcc5a0';
  minimap.fillRect(mx(-282),mz(76),32*scale,8*scale);
  for(const boat of sea.boats)minimap.fillRect(mx(boat.physics.position.x)-2,mz(boat.physics.position.z)-2,4,4);
  if(race){
    const drawDot=(x,z,r,color)=>{
      minimap.fillStyle=color;
      minimap.beginPath();
      minimap.arc(85+x,85+z-trackZ,r,0,Math.PI*2);
      minimap.fill();
    };
    minimap.beginPath();
    minimap.strokeStyle='#718291';
    minimap.lineWidth=17;
    minimap.ellipse(85,85,trackX,trackDepth,0,0,Math.PI*2);
    minimap.stroke();
    const gate=racePoint((race.gates%raceGates)*Math.PI*2/raceGates);
    drawDot(gate.x,gate.z,4,'#ffd475');
    for(const rival of rivals)drawDot(rival.model.position.x,rival.model.position.z,3,'#ed9b72');
    drawDot(p.x,p.z,4,'#78ffdc');
    return;
  }
  if(indoors){minimap.fillStyle='#b2ffdf';minimap.font='13px system-ui';minimap.textAlign='center';minimap.fillText(indoors.name,85,85,125);return;}
  for(const road of roads){
    minimap.fillStyle='#31475a';
    minimap.fillRect(mx(road-6.5),mz(-150),13*scale,300*scale);
    minimap.fillRect(mx(-150),mz(road-6.5),300*scale,13*scale);
  }
  for(const block of layout){
    minimap.fillStyle=block.park?'#31594b':'#465e70';
    minimap.fillRect(mx(block.x-11),mz(block.z-11),22*scale,22*scale);
  }
  for(const venue of venues){minimap.fillStyle=venue.kind==='metro'?'#73e0d3':'#c2aaf0';minimap.fillRect(mx(venue.x)-2,mz(venue.z)-2,4,4);}
  const task=jobTarget()||objective();
  if(waypoint){
    drawRoute(minimap,p,waypoint,mx,mz);
    const x=T.MathUtils.clamp(mx(waypoint.x),6,164),z=T.MathUtils.clamp(mz(waypoint.z),6,164);
    minimap.fillStyle='#78ffdc';
    minimap.fillRect(x-3,z-3,6,6);
  }
  if(task){
    minimap.fillStyle='#ffd475';
    minimap.beginPath();
    minimap.arc(T.MathUtils.clamp(mx(task.x),6,164),T.MathUtils.clamp(mz(task.z),6,164),4,0,Math.PI*2);
    minimap.fill();
  }
  minimap.fillStyle='#b2c5dc';
  for(const car of [...cars,...traffic])minimap.fillRect(mx(car.physics.position.x)-1.5,mz(car.physics.position.z)-1.5,3,3);
  const teammate=partnerIndex();
  if(teammate!==null&&partners[teammate].venue===indoors){
    const point=partners[teammate];
    minimap.fillStyle='#c4a3ff';
    minimap.fillRect(mx(point.x)-2,mz(point.z)-2,4,4);
  }
  minimap.fillStyle='#fa7f7b';
  for(const cruiser of policeCars)if(cruiser.model.visible)minimap.fillRect(mx(cruiser.point.x)-2.5,mz(cruiser.point.z)-2.5,5,5);
  minimap.save();
  minimap.translate(85,85);
  minimap.rotate(-(active?.heading??facing));
  minimap.fillStyle='#78ffdc';
  minimap.beginPath();
  minimap.moveTo(0,6);minimap.lineTo(-4,-4);minimap.lineTo(4,-4);
  minimap.fill();
  minimap.restore();
}

const parkHabitat=layout.find(block=>block.park);
const marketPin={name:'Cedar Park Market',x:parkHabitat.x,z:parkHabitat.z};
for(const side of [-1,1])for(const row of [-1,0,1]){
  const x=marketPin.x+side*4.2,z=marketPin.z+row*4;
  solid(x,.55,z,2.45,1.1,1.25,0x927657);
  for(const dx of [-1.12,1.12])box(scene,x+dx,1.45,z,.09,2.8,.09,0x566572);
  for(let i=0;i<7;i++)box(scene,x+(i-3)*.36,2.65,z,.36,.10,2.15,
    i%2?0xf4dcaa:(side<0?0xa84d55:0x4f837d));
  for(let i=0;i<3;i++)box(scene,x+(i-1)*.65,1.20,z,.52,.22,.49,0x829356);
}
sign('CEDAR PARK MARKET',marketPin.x,2.6,marketPin.z+9,0,9);
const hoopCourt={name:'Cedar Half Court',x:marketPin.x,z:marketPin.z-10};
const fishingPier={name:'Sable Fishing Pier',x:-268,z:80};
box(scene,hoopCourt.x,.192,hoopCourt.z,5,.045,5,0x577d77);
box(scene,hoopCourt.x,1.5,hoopCourt.z-2.1,.12,3,.12,0x667782);
box(scene,hoopCourt.x,2.48,hoopCourt.z-1.99,1.59,.86,.12,0xecdfc7);
const hoop=new T.Mesh(new T.TorusGeometry(.28,.027,8,24),material(0xe88347));
hoop.rotation.x=-Math.PI/2;
hoop.position.set(hoopCourt.x,2.02,hoopCourt.z-1.62);
scene.add(hoop);
const sportBall=new T.Mesh(new T.SphereGeometry(.13,14,10),material(0xbb6637));
const fishingFloat=new T.Mesh(new T.SphereGeometry(.125,10,8),material(0xe87962));
scene.add(sportBall,fishingFloat);
sportBall.visible=fishingFloat.visible=false;
let leisure=null;
function leisurePrompt(){
  if(active||indoors||race||transfer||bout||busRider)return '';
  if(leisure?.type==='shot')return '';
  if(leisure?.type==='aim')return 'Shoot ball · F · Power '+Math.round(100*leisure.power)+'%';
  if(leisure?.type==='fish')return leisure.biting?'Fish biting! Reel in · F':'Fishing · Wait for the float';
  if(distanceTo(hoopCourt.x,hoopCourt.z)<2)return 'Pick up basketball · F';
  if(distanceTo(fishingPier.x,fishingPier.z)<3)return 'Cast fishing line · F';
  return '';
}
function clearLeisure(){
  leisure=null;
  sportBall.visible=fishingFloat.visible=false;
}
function recordLeisure(key,reward,message){
  campaign[key]=(Number(campaign[key])||0)+1;
  campaign.credits+=reward;
  saveCampaign();
  sayCombat(message);
}
function useLeisure(){
  if(!leisurePrompt())return false;
  if(leisure?.type==='aim'){
    const p=player.position;
    leisure={type:'shot',time:0,origin:new T.Vector3(p.x,1.37,p.z),power:leisure.power};
    sportBall.visible=true;
  }else if(leisure?.type==='fish'){
    if(leisure.biting){
      recordLeisure('fishCaught',5,'Catch logged · +5 HPX Money');
      clearLeisure();
    }else sayCombat('Watch for the float to dip');
  }else if(distanceTo(hoopCourt.x,hoopCourt.z)<2){
    leisure={type:'aim',time:0,power:0};
    sayCombat('Shoot near 70% power');
  }else{
    leisure={type:'fish',time:0,biteAt:2.6+Math.random()*2.8,biting:false};
    fishingFloat.position.set(-274,.02,84.9);
    fishingFloat.visible=true;
  }
  return true;
}
function tickLeisure(dt){
  if(!leisure)return;
  const state=leisure;
  const anchor=state.type==='fish'?fishingPier:hoopCourt;
  if(active||indoors||race||distanceTo(anchor.x,anchor.z)>5){clearLeisure();return;}
  state.time+=dt;
  if(state.type==='aim')state.power=(1-Math.cos(state.time*5))/2;
  if(state.type==='fish'){
    state.biting=state.time>=state.biteAt;
    fishingFloat.position.y=(state.biting?-.13:.02)+.055*Math.sin(state.time*8);
    if(state.time>state.biteAt+1.2){sayCombat('The fish got away');clearLeisure();}
  }
  if(state.type==='shot'){
    const t=Math.min(1,state.time/.83);
    const error=(state.power-.7)*1.55;
    sportBall.position.copy(state.origin).lerp(hoop.position,t);
    sportBall.position.x+=error*t;
    sportBall.position.y+=Math.sin(t*Math.PI)*1.24;
    if(t===1){
      if(Math.abs(error)<.18)recordLeisure('basketsMade',3,'Basket scored · +3 HPX Money');
      else sayCombat('Missed the basket');
      clearLeisure();
    }
  }
}
const golfGreen={name:'Sable Mini Golf',x:-219,z:111};
const golfCup={x:-228,z:111};
box(scene,-223.25,.041,111,12.5,.065,4.4,0x69875a);
for(const z of [108.88,113.12])solid(-223.25,.16,z,12.4,.32,.18,0x93856c);
box(scene,golfCup.x,.085,golfCup.z,.36,.025,.36,0x252c29);
box(scene,golfCup.x,1.02,golfCup.z,.037,1.91,.038,0xe9e5d9);
box(scene,golfCup.x+.25,1.8,golfCup.z,.5,.28,.044,0xd67e62);
const golfBall=new T.Mesh(new T.SphereGeometry(.081,12,9),material(0xf1f2e9));
scene.add(golfBall);
golfBall.visible=false;
let golfRun=null;
function golfPrompt(){
  if(active||indoors||race||transfer||bout||busRider||Math.hypot(position().x+223.25,position().z-111)>8)return '';
  if(!golfRun)return distanceTo(golfGreen.x,golfGreen.z)<2?'Start mini golf · F':'';
  if(golfRun.velocity.lengthSq()>.025)return 'Ball rolling';
  return 'Putt toward flag · F · Power '+Math.round(golfRun.power*100)+'%';
}
function useGolf(){
  if(!golfPrompt())return false;
  if(!golfRun){
    golfBall.position.set(golfGreen.x,.167,golfGreen.z);
    golfBall.visible=true;
    golfRun={strokes:0,elapsed:0,power:.1,velocity:new T.Vector2()};
    sayCombat('Turn your view to aim. Press F near 65% power from the tee.');
  }else if(golfRun.velocity.lengthSq()<=.025){
    const speed=1.2+golfRun.power*10;
    golfRun.velocity.set(Math.sin(orbit)*speed,Math.cos(orbit)*speed);
    golfRun.strokes++;
  }
  return true;
}
function tickGolf(dt){
  if(!golfRun)return;
  if(!golfPrompt()){golfRun=null;golfBall.visible=false;return;}
  const round=golfRun,ball=golfBall.position;
  if(round.velocity.lengthSq()<=.025){
    round.velocity.set(0,0);
    round.elapsed+=dt;
    round.power=.1+.9*(1-Math.cos(round.elapsed*4))/2;
    return;
  }
  ball.x+=round.velocity.x*dt;
  ball.z+=round.velocity.y*dt;
  for(const [axis,min,max,key] of [['x',-229.4,-217.1,'x'],['z',109.03,112.97,'y']]){
    if(ball[axis]<min||ball[axis]>max){
      ball[axis]=T.MathUtils.clamp(ball[axis],min,max);
      round.velocity[key]*=-.52;
    }
  }
  round.velocity.multiplyScalar(Math.exp(-dt*.83));
  if(Math.hypot(ball.x-golfCup.x,ball.z-golfCup.z)<.23&&round.velocity.length()<2.4){
    campaign.golfBest=Math.min(campaign.golfBest||Infinity,round.strokes);
    recordLeisure('golfRounds',8,'Holed in '+round.strokes+' · Best '+campaign.golfBest+' · +8 HPX Money');
    golfRun=null;
    golfBall.visible=false;
  }
}
const updateWildlife=createWildlife(scene,parkHabitat);
const streetDogs=createStreetDogs(scene);
function nearbyStreetDog(){
  return !active&&!indoors&&!race&&!bout&&!busRider&&!metroRider?streetDogs.nearby(position()):null;
}
function petStreetDog(){
  const dog=nearbyStreetDog();
  if(!dog)return false;
  streetDogs.pet(dog);
  sayCombat(dog.name+' wags their tail');
  return true;
}
const postcards=[
  {id:'cedar',name:'Cedar Market Postcard',x:marketPin.x,z:marketPin.z+8},
  {id:'tower',name:'Harborline Postcard',x:towerLocation.x,z:towerLocation.z},
  {id:'sable',name:'Sable Beach Postcard',x:-239,z:66},
  {id:'marina',name:'Marina Postcard',x:-263,z:80},
  {id:'fernwild',name:'Fernwild Postcard',x:590,z:-80},
  {id:'westfield',name:'Westfield Postcard',x:terminalX,z:-182},
  {id:'northline',name:'Northline Postcard',x:worksGate.x,z:worksGate.z},
  {id:'foundry',name:'Foundry Postcard',x:motorPark.x,z:motorPark.z}
];
for(const postcard of postcards){
  const marker=new T.Group();
  marker.position.set(postcard.x,.86,postcard.z);
  scene.add(marker);
  box(marker,0,0,0,.55,.35,.065,0xffd28a,0x8f602a);
  box(marker,0,.035,.036,.40,.17,.009,0x588988);
  postcard.marker=marker;
}
function nearbyPostcard(){
  if(active||indoors||race||metroRider||busRider||bout)return null;
  return postcards.find(card=>card.marker.visible&&distanceTo(card.x,card.z)<2.1);
}
function collectPostcard(){
  const card=nearbyPostcard();
  if(!card)return false;
  campaign.postcards.push(card.id);
  card.marker.visible=false;
  campaign.credits+=5;
  const complete=campaign.postcards.length===postcards.length;
  if(complete)campaign.credits+=25;
  saveCampaign();
  sayCombat(complete?'Postcard collection complete · +30 HPX Money':card.name+' collected · +5 HPX Money');
  return true;
}
const locations=[
  nycCenter,nycGate,
  {id:'waterfront-east',name:'East Waterfront Overlook',x:1270,z:-706,desc:'East end of the waterfront boulevard'},
  {id:'westfield-annex',name:'Westfield Airport Model Campus',x:210,z:-815,desc:'Enlarged uploaded airport model within Westfield International'},
  ...postcards,
  ...venues.filter(venue=>venue.owner===0),
  ...venues.filter(venue=>venue.owner!==0),
  circuitGate,
  ...ramps,
  ...coastalLocations,
  ...ferryStops,
  ...forestLocations,
  fernRally,
  diveSite,
  marketPin,
  hoopCourt,
  fishingPier,
  golfGreen,
  ...provingLocations,
  ...transitStops,
  ...fuelStops,
  motorPark,
  airfield,
  westfieldGate,
  sightseeingGate,
  apron,
  {name:'Westfield Terminal Entrance',x:terminalX,z:-182},
  airbase,
  worksGate,
  worksWorkshop,
  worksDepot,
  aggregateBay,
  aggregateDrop,
  waterFill,
  foundryService,
  hillPin,
  towerLocation,
  {...housePin,name:'House 29 · HPX Hilltop Home & Garage'},
  castleTrail,
  castlePin,
  willowGate,
  coastHighway,
  cityHighwayExit,
  willowHighwayExit,
  willowHome,
  willowSquare,
  {name:'Hilltop Home Driveway',x:664.5,z:-78},
  {name:'Downtown Spawn',x:0,z:10},
  {name:'North Riverside',x:80,z:-80},
  {name:'East Avenue',x:58,z:0},
  {name:'Cedar Park · Wildlife',x:parkHabitat.x-12,z:parkHabitat.z}
].map(location=>({name:location.name,x:location.doorX??location.x,z:location.doorZ??location.z}));
const overview=$('overview').getContext('2d');
const destinations=$('map-locations');
const mapSearch=document.createElement('input');
mapSearch.type='search';
mapSearch.placeholder='Search map destinations';
mapSearch.setAttribute('aria-label','Search map destinations');
destinations.before(mapSearch);
const mapCount=document.createElement('small');
mapCount.setAttribute('role','status');
mapSearch.after(mapCount);
mapSearch.addEventListener('input',filterDestinations);
function filterDestinations(){
  const terms=mapSearch.value.trim().toLowerCase().split(/\s+/);
  let count=0;
  for(const [index,button] of [...destinations.children].entries()){
    button.hidden=!terms.every(term=>locations[index].name.toLowerCase().includes(term));
    if(!button.hidden)count++;
  }
  mapCount.textContent=count?count+' destinations':'No destinations match';
}
function selectWaypoint(location){
  waypoint=location;
  $('map-hint').textContent=location?'Waypoint set for '+location.name+'. Follow the mint square on your minimap.':'Choose a destination to mark it in mint on your minimap.';
  if(location?.name===castlePin.name)$('map-hint').textContent='Follow Castle Ascent from the east end of Fernwild. The summit ramp rises 30 m.';
  if(location?.name===housePin.name)$('map-hint').textContent='Follow Hilltop Home Driveway off the Fernwild trail and park at the entrance.';
  [...destinations.children].forEach((button,index)=>button.setAttribute('aria-pressed',String(locations[index]===location)));
  drawOverview();
}
locations.forEach((location,index)=>{
  const button=document.createElement('button');
  button.textContent=(index+1)+'. '+location.name;
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>{selectWaypoint(location);mapDialog.close();};
  destinations.append(button);
});
filterDestinations();
$('clear-waypoint').onclick=()=>selectWaypoint(null);
function drawRoute(ctx,p,target,mapX,mapZ){
  const nearest=value=>roads.reduce((best,road)=>Math.abs(value-road)<Math.abs(value-best)?road:best);
  const startRoad=nearest(p.z),endRoad=nearest(target.z),vertical=nearest(target.x);
  const route=[airfield,airbase,apron,westfieldGate].includes(target)&&p.z>airportSouth?
    [[0,p.z],[0,-421],[-78,-421],[target.x,target.z]]:
    target.id==='westfield-annex'?
    [...(p.z>airportSouth?[[0,p.z],[0,-421],[-78,-421]]:[]),[-78,-815],[target.x,target.z]]:
    target===nycCenter||target===nycGate?
    [...(p.z>-550?[[-78,-515],[240,-515],[240,-558]]:[]),
      ...(p.z>-675?waterfrontRoad.filter((mark,index)=>index%5===0&&mark.x>=Math.min(p.x,1016)&&mark.x<=1037)
        .map(mark=>[mark.x,mark.z]):[]),
      ...(p.z>-734?nycConnector.filter((mark,index)=>index%4===0&&mark.z<=Math.min(-653,p.z+5)&&mark.z>=Math.max(-737,target.z))
        .map(mark=>[mark.x,mark.z]):[]),[target.x,target.z]]:
    target.id==='waterfront-east'?
    [...(p.z>-550?[[-78,-515],[240,-515],[240,-558]]:[]),
      ...waterfrontRoad.filter((mark,index)=>index%5===0&&mark.x>=Math.min(p.x,target.x-20)&&mark.x<=target.x)
        .map(mark=>[mark.x,mark.z]),[target.x,target.z]]:
    (inWillow(target.x,target.z)||inHighway(target.x,target.z))&&p.x<149?
    [[p.x,startRoad],[120,startRoad],[120,40],...highwayRoute.filter((mark,index)=>index%8===0&&mark.x<target.x).map(mark=>[mark.x,mark.z]),[target.x,target.z]]:
    inWillow(target.x,target.z)?[...(p.x<149?[[p.x,startRoad],[120,startRoad],[120,-80]]:[]),...(inWillow(p.x,p.z)?[]:[[563,-80],[563,-33],[548,13]]),[target.x,target.z]]:target.x>=740&&target.z<-98&&target.z>-112?
    [...(p.x<149?[[p.x,startRoad],[120,startRoad],[120,-80]]:[]),[695,-105],[745,-105],[target.x,target.z]]:target.z<-495&&target.x>130&&p.z>-495?
    [...(p.z>-150?[[p.x,startRoad],[0,startRoad],[0,-150]]:[]),[-78,-365],[-78,-515],[target.x,-515],[target.x,target.z]]:p.z<-150&&target.z<-150?[[target.x,target.z]]:target.z<-150?
    [[p.x,startRoad],[0,startRoad],[0,-150],[0,target.z],[target.x,target.z]]:p.z<-150?
    [[0,p.z],[0,-120],[vertical,-120],[vertical,endRoad],[target.x,target.z]]:p.x>149&&target.x>149?[[p.x,-80],[target.x,-80],[target.x,target.z]]:target.x>149?
    [[p.x,startRoad],[120,startRoad],[120,-80],[target.x,-80],[target.x,target.z]]:p.x>149?
    [[p.x,-80],[120,-80],[120,endRoad],[target.x,endRoad],[target.x,target.z]]:p.x<-149&&target.x<-149?[[target.x,target.z]]:target.x<-149?
    [[p.x,startRoad],[-120,startRoad],[-120,80],[-150,80],[-230,80],[target.x,target.z]]:p.x<-149?
    [[-230,80],[-120,80],[-120,endRoad],[target.x,endRoad],[target.x,target.z]]:
    [[p.x,startRoad],[vertical,startRoad],[vertical,endRoad],[target.x,endRoad],[target.x,target.z]];
  ctx.beginPath();
  ctx.strokeStyle='#77eec388';
  ctx.lineWidth=2;
  ctx.moveTo(mapX(p.x),mapZ(p.z));
  for(const [x,z] of route)ctx.lineTo(mapX(x),mapZ(z));
  ctx.stroke();
}
function drawOverview(){
  overview.setTransform(2,0,0,2,0,0);
  const mapX=value=>value<-250?124.25+(value+250)*.165:value>150?250.25+(value-150)*.085:203+value*.315;
  const mapZ=value=>value<-388?59+(value+388)*.05:253+value*.50;
  overview.fillStyle='#142233';
  overview.fillRect(0,0,360,360);
  overview.fillStyle='#4b675c';
  overview.fillRect(mapX(-96),mapZ(airportNorth),mapX(904)-mapX(-96),mapZ(-388)-mapZ(airportNorth));
  overview.fillRect(mapX(waterfrontBounds.left),mapZ(waterfrontBounds.north),mapX(waterfrontBounds.right)-mapX(waterfrontBounds.left),mapZ(waterfrontBounds.south)-mapZ(waterfrontBounds.north));
  overview.fillStyle='#adb8bd';
  overview.fillRect(mapX(-94),mapZ(runwayNorth),mapX(-62)-mapX(-94),mapZ(runwaySouth)-mapZ(runwayNorth));
  overview.beginPath();
  overview.strokeStyle='#a2a9af';
  overview.lineWidth=2;
  waterfrontRoad.forEach((p,i)=>i?overview.lineTo(mapX(p.x),mapZ(p.z)):overview.moveTo(mapX(p.x),mapZ(p.z)));
  overview.stroke();
  overview.beginPath();
  overview.strokeStyle='#65d5da';
  overview.moveTo(mapX(1037),mapZ(-653));
  for(const p of nycConnector)overview.lineTo(mapX(p.x),mapZ(p.z));
  overview.lineTo(mapX(nycCenter.x),mapZ(nycCenter.z));
  overview.stroke();
  overview.fillStyle='#a2a9af';
  for(const [x,z,w,d] of worksRoads)
    overview.fillRect(mapX(x-w/2),mapZ(z-d/2),mapX(x+w/2)-mapX(x-w/2),Math.max(1,mapZ(z+d/2)-mapZ(z-d/2)));
  overview.fillRect(mapX(proving.left),mapZ(proving.north),mapX(proving.right)-mapX(proving.left),mapZ(proving.south)-mapZ(proving.north));
  overview.fillStyle='#a2a9af';
  for(const [x,z,w,d] of motorRoads)overview.fillRect(mapX(x-w/2),mapZ(z-d/2),w*.315,d*.50);
  overview.fillStyle='#a5a99a';
  overview.fillRect(mapX(-8.5),mapZ(-383),17*.315,234*.50);
  overview.fillRect(mapX(-76),mapZ(-278.5),153*.315,13*.50);
  overview.fillStyle='#324f36';
  overview.fillRect(mapX(745),mapZ(-138),mapX(953)-mapX(745),65*.50);
  overview.fillRect(mapX(forest.west),mapZ(forest.north),mapX(forest.east)-mapX(forest.west),(forest.south-forest.north)*.50);
  overview.fillStyle='#8a8067';
  overview.fillRect(mapX(forest.west),mapZ(-85),mapX(forest.east)-mapX(forest.west),12.5*.50);
  overview.fillStyle='#567263';
  overview.fillRect(mapX(149),mapZ(16),mapX(500)-mapX(149),90*.50);
  overview.fillRect(mapX(495),mapZ(-33),mapX(746)-mapX(495),155*.50);
  overview.strokeStyle='#b2b5a2';
  overview.lineWidth=2.6;
  for(const route of willowRoutes){
    overview.beginPath();
    route.forEach((p,i)=>i?overview.lineTo(mapX(p.x),mapZ(p.z)):overview.moveTo(mapX(p.x),mapZ(p.z)));
    overview.stroke();
  }
  overview.fillStyle='#275b70';
  overview.fillRect(mapX(coast.west),mapZ(coast.north),mapX(coast.edge)-mapX(coast.west),86*.50);
  overview.fillStyle='#a38d68';
  overview.fillRect(mapX(-250),mapZ(38),100*.315,86*.50);
  overview.fillStyle='#d0b28d';
  overview.fillRect(mapX(-282),mapZ(76),32*.315,8*.50);
  for(const road of roads){
    overview.fillStyle='#36526a';
    overview.fillRect(mapX(road-6.5),mapZ(-150),4.1,183);
    overview.fillRect(mapX(-150),mapZ(road-6.5),94.5,8);
  }
  overview.fillRect(mapX(-233),mapZ(75),26.15,6.2);
  for(const block of layout){
    overview.fillStyle=block.park?'#356653':'#455e76';
    overview.fillRect(mapX(block.x-12),mapZ(block.z-12),7.56,14.64);
  }
  const dot=(x,z,r,color)=>{
    overview.fillStyle=color;
    overview.beginPath();
    overview.arc(mapX(x),mapZ(z),r,0,Math.PI*2);
    overview.fill();
  };
  if(waypoint&&!indoors&&!race)drawRoute(overview,position(),waypoint,mapX,mapZ);
  const target=jobTarget()||objective();
  if(target)dot(target.x,target.z,7,'#ffd475');
  if(!indoors){const p=race?circuitGate:position();dot(p.x,p.z,5,'#fff');}
  locations.forEach((location,index)=>{
    dot(location.x,location.z,8,waypoint===location?'#78ffdc':'#b9cafa');
    overview.fillStyle='#142233';
    overview.textAlign='center';
    overview.textBaseline='middle';
    overview.font='bold 10px system-ui';
    overview.fillText(String(index+1),mapX(location.x),mapZ(location.z));
  });
  overview.fillStyle='#c9d9ed';
  overview.textAlign='left';
  overview.textBaseline='top';
  overview.font='bold 12px system-ui';
  overview.fillText('N ↑',11,8);
}
const jobMenu=$('jobs'), puzzle=$('puzzle');
const bank=venues.find(venue=>venue.kind==='bank');
const hospital=venues.find(venue=>venue.kind==='hospital');
const pickup={x:36,z:7};
const parking={x:60,z:42};
const hideout={x:-20,z:8};
const consoleStation={x:bank.room.x-5,z:bank.room.z+.4,room:bank};
const parcelStation={x:bank.room.x+5,z:bank.room.z+.4,room:bank};
const reception={x:hospital.room.x,z:hospital.room.z+1,room:hospital};
const parcel=box(scene,parcelStation.x,.38,parcelStation.z,.76,.7,.58,0xdfad58,0x3d2910);
const consolePad=box(scene,consoleStation.x,.47,consoleStation.z,.88,.94,.7,0x466c83,0x174848);
box(scene,consoleStation.x,.97,consoleStation.z,.82,.07,.48,0x87dbcb,0x428271);
const patient=avatar.clone(true);
dress(patient,1);
patient.position.set(pickup.x,.5,pickup.z);
patient.rotation.y=Math.PI*.4;
patient.children[3].rotation.x=-.5;
patient.children[4].rotation.x=-.5;
scene.add(patient);
const staff=avatar.clone(true);
dress(staff,2);
staff.children[0].material=material(0xe4f1ed);
staff.position.set(hospital.room.x,.5,hospital.room.z+4.55);
staff.rotation.y=Math.PI;
scene.add(staff);
let job=null, jobResult='', jobNotice=0, pattern=[], matched=0;
const symbols=['Circle','Square','Triangle','Star'];
const relayGym=venues.find(venue=>venue.kind==='gym');
const relayHome=venues.find(venue=>venue.owner===0);
const courierFruit=venues.find(venue=>venue.kind==='fruit');
const courierCafe=venues.find(venue=>venue.kind==='cafe');
const jobRoom=venue=>({x:venue.room.x,z:venue.room.z+.25,room:venue});
const dispatchJobs={
  northline:{name:'Northline Parts Transfer',pay:55,stops:[
    {target:{x:worksWorkshop.x,z:-498},detail:'Walk into Northline Machine Shop and collect the parts manifest.',action:'Collect parts manifest',next:'northlineDrop',time:80},
    {id:'northlineDrop',target:{x:worksDepot.x,z:-538},detail:'Deliver the manifest inside Northline Freight Depot.',action:'Sign freight manifest'}
  ]},
  produce:{name:'Market Produce Run',pay:55,stops:[
    {target:jobRoom(courierFruit),detail:'Enter Cedar Fruit Shop and collect the produce crate.',action:'Collect produce crate',next:'produceDrop',time:140},
    {id:'produceDrop',target:jobRoom(courierCafe),detail:'Deliver the crate to Common Ground Café.',action:'Hand over produce'}
  ]},
  cab:{name:'Cross-City Taxi',pay:65,stops:[
    {target:{x:-73,z:42.8},detail:'Bring a car to Cedar Bus Stop and pull over.',action:'Pick up passenger',ride:'car',next:'cabDrop',time:100},
    {id:'cabDrop',target:{x:87,z:-42.8},detail:'Drop your passenger at East Avenue Bus Stop. Smooth driving earns a bonus.',action:'Drop off passenger',ride:'car'}
  ]},
  ridge:{name:'Fernwild Trail Inspection',pay:60,stops:[
    {target:{x:548,z:-80},detail:'Travel to the Long Meadow trail sign.',action:'Inspect trail entrance',next:'ridgeDrop'},
    {id:'ridgeDrop',target:{x:700,z:-79,y:5.65},detail:'Climb East Ridge Lookout to report trail conditions.',action:'Log ridge inspection'}
  ]},
  bluewater:{name:'Bluewater Supply Run',pay:75,stops:[
    {target:{x:-271,z:86},detail:'Hold a boat near the marina and take on supplies.',action:'Load watercraft supplies',ride:'boat',next:'bluewaterDrop',time:130},
    {id:'bluewaterDrop',target:{x:-810,z:77},detail:'Stop your boat at the Bluewater Reserve waypoint.',action:'Release supply marker',ride:'boat'}
  ]},
  runway:{name:'Westfield Runway Check',pay:85,stops:[
    {target:apron,detail:'Spawn and board an aircraft at Westfield, then stop on the apron.',action:'Start runway check',ride:'aircraft',next:'runwayDrop',time:150},
    {id:'runwayDrop',target:{x:-78,z:-1320},detail:'Fly north along Westfield’s runway, land near the far marker, and stop.',action:'Log runway landing',ride:'aircraft'}
  ]}
};
const stages={
  towerPickup:{target:towerStops.lobby,detail:'Enter Harborline Tower and collect a parcel at reception.',action:'Collect office parcel'},
  towerDelivery:{target:towerStops.office,detail:'Take the lift to floor 1 and deliver the parcel at the office desk.',action:'Deliver office parcel'},
  safariObserve:{target:{x:252,z:-104},detail:'Approach each of the five dinosaurs on foot and press F when Observe appears.'},
  safariReport:{target:{x:201,z:-53.65},detail:'Return to the research desk inside Fernwild Visitor Center.',action:'File safari report'},
  buoyOut:{target:{x:-317,z:57},detail:'Board a watercraft at Sable Marina, then reach the outer buoy.'},
  buoyTurn:{target:{x:-322,z:104},detail:'Round the southern buoy on your boat.'},
  buoyHome:{target:{x:-273,z:89},detail:'Return to the marina approach to finish the delivery.'},
  duoSignal:{target:{x:relayGym.room.x,z:relayGym.room.z+1,room:relayGym},lead:1,detail:'Maya needs to collect the dispatch key at Ironline Gym. Leave Ari near the bank if you want to split up.',action:'Collect dispatch key'},
  duoParcel:{target:{x:bank.room.x,z:bank.room.z+1,room:bank},lead:0,detail:'Claim the sealed relay parcel inside Meridian Bank.',action:'Collect relay parcel'},
  duoHome:{target:{x:relayHome.room.x,z:relayHome.room.z+.3,room:relayHome},together:true,detail:'Regroup and bring both partners inside Ari’s apartment to finish the relay.',action:'Finish Night Relay'},
  bank:{target:{x:bank.doorX,z:bank.doorZ},detail:'Go to Meridian Bank and enter through the front door.'},
  console:{target:consoleStation,detail:'Use the symbol console inside the bank.',action:'Use symbol console'},
  loot:{target:parcelStation,detail:'Take the gold case from the vault area.',action:'Take gold case'},
  escape:{target:hideout,detail:'Leave the bank and hand off the case outside Lumen Jewellery.',action:'Hand off case'},
  patient:{target:pickup,detail:'Speak to the injured pedestrian beside the ambulance.',action:'Assist patient'},
  board:{target:{x:42.8,z:11},detail:'Get in the ambulance to start the hospital run.'},
  drive:{target:parking,detail:'Drive the ambulance to the hospital bay and stop.'},
  hospital:{target:{x:hospital.doorX,z:hospital.doorZ},detail:'Exit the ambulance and go through the hospital entrance.'},
  handoff:{target:reception,detail:'Speak to the receptionist to hand over the patient.',action:'Hand over patient'}
};
const jobNames={vault:'The Meridian Job',medical:'Emergency Run',duo:'Night Relay',harbor:'Sable Channel Run',safari:'Fernwild Safari Survey',tower:'Downtown Office Delivery'};
for(const [kind,dispatch] of Object.entries(dispatchJobs)){
  jobNames[kind]=dispatch.name;
  dispatch.stops.forEach(stage=>{stages[stage.id??kind]=stage;});
  const button=document.createElement('button');
  button.type='button';
  button.textContent=dispatch.name+' · '+dispatch.pay+' HPX Money';
  button.onclick=()=>startJob(kind);
  jobMenu.querySelector('#cancel-job').before(button);
}
const chapters=[
  {name:'First Shift',brief:'Build a reputation downtown with two deliveries.',jobs:['tower','produce']},
  {name:'People on the Move',brief:'Take a taxi fare and help the hospital respond.',jobs:['cab','medical']},
  {name:'Out Past the City',brief:'Survey the wildlife and inspect the high trail.',jobs:['safari','ridge']},
  {name:'Beyond the Breakwater',brief:'Learn the channel, then carry supplies offshore.',jobs:['harbor','bluewater']},
  {name:'Last Dispatch',brief:'Work with your partner, finish the Meridian job, and check the far runway.',jobs:['duo','vault','runway']}
];
function jobCleared(kind){
  try{return Number(profileStorage.getItem('metroverse-job-'+kind))>0;}catch{return false;}
}
function nextChapterTask(){
  for(const chapter of chapters){
    const kind=chapter.jobs.find(item=>!jobCleared(item));
    if(kind)return {chapter,kind};
  }
  return null;
}
const campaignBrief=document.createElement('p');
const campaignNext=document.createElement('button');
campaignNext.type='button';
jobMenu.querySelector('#cancel-job').before(campaignBrief,campaignNext);
campaignNext.onclick=()=>{
  const progress=nextChapterTask();
  if(progress)startJob(progress.kind);
};
function refreshChapters(){
  const progress=nextChapterTask();
  campaignNext.hidden=!progress;
  if(!progress){campaignBrief.textContent='All five HPX chapters complete.';return;}
  const {chapter,kind}=progress;
  campaignBrief.textContent='Chapter '+(chapters.indexOf(chapter)+1)+' / '+chapters.length+' · '+chapter.name+' — '+chapter.brief;
  campaignNext.textContent='Continue story · '+jobNames[kind];
}
function jobTarget(){
  if(job?.phase==='safariObserve'){
    const next=safariSpecies.find(spec=>!job.sightings.has(spec.name));
    if(next)return safari.animals.find(animal=>animal.spec===next).root.position;
  }
  const target=stages[job?.phase]?.target;
  if(job?.phase==='board'&&!active)return ambulance.physics.position;
  if(target?.room&&indoors!==target.room)return {x:target.room.doorX,z:target.room.doorZ};
  return target;
}
const dispatchVoices={
  vault:['Mika · Dispatch','Meet me at Meridian Bank. Get inside first, then I’ll guide you through the next step.'],
  medical:['Sana · Emergency Dispatch','We have a patient waiting at the pickup marker. Find them, then use the ambulance to bring them to Metro General.'],
  duo:['Maya · Relay','We’re doing this together. I’ll collect the key at Ironline Gym, then Ari takes the parcel.'],
  harbor:['Jon · Sable Marina','Meet me at the marina. Take a boat through the marked channel and bring it home.'],
  safari:['Leena · Fernwild Research','We need a field survey. Find the five animals and report your sightings to the visitor centre.'],
  tower:['Harborline Reception','There’s a parcel waiting in the lobby. Come in through the front doors and I’ll tell you where it goes.'],
  produce:['Nila · Cedar Fruit Shop','I have a crate ready at the shop. Bring it to Common Ground Café once you pick it up.'],
  cab:['Ravi · City Transport','A fare is waiting at Cedar Bus Stop. Bring a car and pull over when you get there.'],
  ridge:['Leena · Fernwild Research','Check the Long Meadow trail entrance, then head to East Ridge Lookout to finish the report.'],
  bluewater:['Jon · Sable Marina','Bring a boat to the marina. Once you load the supplies, head out to Bluewater Reserve.'],
  runway:['Westfield Tower','Get an aircraft ready on the apron. We need a flight and a full stop near the far runway marker.'],
  northline:['Northline Freight Desk','The Machine Shop has a parts manifest. Pick it up and get it signed at the Freight Depot.']
};
const callStyle=document.createElement('style');
callStyle.textContent=`
  #dispatch-call{width:min(31rem,calc(100vw - 2rem));max-height:calc(100dvh - 2rem);margin:auto;padding:1.35rem;color:#eff9ff;background:linear-gradient(145deg,#1e3940,#111d2c 65%);border:1px solid #50737a;border-radius:1.3rem;box-shadow:0 24px 120px #000b}
  #dispatch-call::backdrop{background:#07131d9c;backdrop-filter:blur(6px)}
  #dispatch-call h2{font-size:clamp(1.35rem,4vw,2rem);margin:.4rem 0;font-weight:750}
  #dispatch-call p{color:#d3e4ed;line-height:1.53;margin:.85rem 0 1.1rem}
  #dispatch-call .dispatch-kind{color:#91dfcf;font-size:.78rem;letter-spacing:.09em;text-transform:uppercase}
  #dispatch-call .dispatch-actions{display:flex;gap:.55rem;flex-wrap:wrap}
  #dispatch-call .dispatch-actions button{position:static;min-height:2.65rem;padding:.55rem .8rem}
  #dispatch-call .dispatch-actions button:first-child{background:#a7eed8;border-color:#a7eed8;color:#10282a}
  #dispatch-banner{position:fixed;top:16%;left:50%;transform:translateX(-50%);max-width:90vw;z-index:8;padding:.76rem 1.05rem;border-radius:.65rem;border:1px solid #78d7be77;background:#111e2ded;color:#e5fff5;text-align:center;pointer-events:none;box-shadow:0 12px 40px #050c1588}
  #dispatch-banner:not([hidden]){animation:hpx-dispatch-arrive .32s ease-out both}
  #dispatch-banner strong,#dispatch-banner span{display:block}
  #dispatch-banner strong{color:#91dfcf;font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;margin-bottom:.25rem}
  @keyframes hpx-dispatch-arrive{from{opacity:0;transform:translate(-50%,-.8rem)}to{opacity:1;transform:translate(-50%,0)}}
  @media(prefers-reduced-motion:reduce){#dispatch-banner:not([hidden]){animation:none}}
`;
document.head.append(callStyle);
const dispatchCall=document.createElement('dialog');
dispatchCall.id='dispatch-call';
dispatchCall.setAttribute('aria-labelledby','dispatch-caller');
dispatchCall.setAttribute('aria-describedby','dispatch-transcript');
dispatchCall.innerHTML='<div class="dispatch-kind" id="dispatch-kind"></div><h2 id="dispatch-caller"></h2><p id="dispatch-transcript"></p><div class="dispatch-actions"><button id="dispatch-accept" type="button">Accept job</button><button id="dispatch-listen" type="button">Play voice</button><button id="dispatch-decline" type="button">Decline</button></div>';
const dispatchBanner=document.createElement('div');
dispatchBanner.id='dispatch-banner';
dispatchBanner.setAttribute('role','status');
dispatchBanner.hidden=true;
dispatchBanner.innerHTML='<strong></strong><span></span>';
document.body.append(dispatchCall,dispatchBanner);
let pendingDispatch=null,dispatchTimer=0,dispatchSpeech=null;
function stopDispatchVoice(){
  if(dispatchSpeech){window.speechSynthesis?.cancel();dispatchSpeech=null;}
}
function playDispatchVoice(){
  if(!pendingDispatch||!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function')return;
  stopDispatchVoice();
  const voice=new SpeechSynthesisUtterance($('dispatch-transcript').textContent);
  voice.lang='en';
  voice.rate=.92;
  dispatchSpeech=voice;
  voice.onend=voice.onerror=()=>{if(dispatchSpeech===voice)dispatchSpeech=null;};
  window.speechSynthesis.speak(voice);
}
function showDispatchBanner(label,message){
  dispatchBanner.hidden=true;
  dispatchBanner.firstElementChild.textContent=label;
  dispatchBanner.lastElementChild.textContent=message;
  requestAnimationFrame(()=>{dispatchBanner.hidden=false;});
  dispatchTimer=4.6;
}
$('dispatch-listen').onclick=playDispatchVoice;
$('dispatch-decline').onclick=()=>dispatchCall.close();
dispatchCall.addEventListener('close',()=>{
  pendingDispatch=null;
  stopDispatchVoice();
  keys.clear();
  pointerKeys.clear();
});
$('dispatch-accept').onclick=()=>{
  if(!pendingDispatch)return;
  const kind=pendingDispatch;
  dispatchCall.close();
  beginDispatchJob(kind);
  showDispatchBanner('Job accepted',jobNames[kind]);
};
function startJob(kind){
  if(race||!jobNames[kind]||dispatchCall.open)return;
  pendingDispatch=kind;
  const [caller,brief]=dispatchVoices[kind]??['HPX Dispatch','Check the marked destination when you’re ready.'];
  $('dispatch-kind').textContent='Incoming call · '+jobNames[kind];
  $('dispatch-caller').textContent=caller;
  $('dispatch-transcript').textContent=brief;
  $('dispatch-accept').textContent=job?'Accept and replace current job':'Accept job';
  $('dispatch-listen').hidden=!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function';
  keys.clear();
  pointerKeys.clear();
  jobMenu.close();
  dispatchCall.showModal();
  if(!$('dispatch-listen').hidden)playDispatchVoice();
}
function beginDispatchJob(kind){
  job={kind,phase:dispatchJobs[kind]?kind:kind==='vault'?'bank':kind==='duo'?'duoSignal':kind==='harbor'?'buoyOut':kind==='safari'?'safariObserve':kind==='tower'?'towerPickup':'patient',time:0,sightings:new Set()};
  if(kind==='duo'&&lead>=2){lead=0;syncTeamLook();}
  jobResult='';
  onJobVenue(indoors);
  jobMenu.close();
}
function onJobVenue(venue){
  if(!job)return;
  if(job.phase==='bank'&&venue===bank)job.phase='console';
  if(job.phase==='hospital'&&venue===hospital)job.phase='handoff';
}
function endJob(message,completed=false){
  if(completed&&job){
    const reward=dispatchJobs[job.kind]?.pay!==undefined?dispatchJobs[job.kind].pay+(job.bonus??0):job.kind==='duo'?60:40;
    showDispatchBanner('Job complete',jobNames[job.kind]+' · +'+reward+' HPX Money');
    campaign.credits+=reward;
    if(job.kind==='duo')addBond(12);
    saveCampaign();
    try{
      const key='metroverse-job-'+job.kind;
      profileStorage.setItem(key,String((Number(profileStorage.getItem(key))||0)+1));
    }catch{}
  }
  job=null;
  jobResult=message;
  jobNotice=8;
}
$('open-jobs').onclick=()=>{
  if(race)return;
  keys.clear();
  pointerKeys.clear();
  $('cancel-job').hidden=!job;
  refreshChapters();
  jobMenu.showModal();
};
$('start-vault').onclick=()=>startJob('vault');
$('start-medical').onclick=()=>startJob('medical');
$('start-duo').onclick=()=>startJob('duo');
$('start-harbor').onclick=()=>startJob('harbor');
$('start-safari').onclick=()=>startJob('safari');
$('start-tower').onclick=()=>startJob('tower');
$('cancel-job').onclick=()=>{endJob('City job ended.');jobMenu.close();};
function jobAction(){
  const stage=stages[job?.phase];
  const ride=stage?.ride;
  const correctRide=!ride?!active:ride==='car'?isRoadCar(active):Boolean(active?.[ride]);
  return correctRide&&(!ride||Math.abs(active.speed)<1.8&&!active.airborne)&&stage?.action&&(stage.lead===undefined||stage.lead===lead)&&(!stage.together||partnerNearby())&&(stage.target.room||null)===indoors&&
    distanceTo(stage.target.x,stage.target.z)<(ride?9:3)&&(stage.target.y===undefined||Math.abs(player.position.y-stage.target.y)<1);
}
function performJobAction(){
  const dispatch=dispatchJobs[job.kind];
  if(dispatch){
    const stage=stages[job.phase];
    if(stage.next){
      job.phase=stage.next;
      job.time=stage.time??0;
      if(job.kind==='cab'){job.cab=active;job.initialCondition=active.condition;}
      sayCombat(stage.action+' complete');
    }else{
      job.bonus=job.kind==='cab'&&job.cab===active&&active.condition>=job.initialCondition?15:0;
      endJob(dispatch.name+' complete · +'+(dispatch.pay+job.bonus)+' HPX Money',true);
    }
    return;
  }
  if(job.phase==='towerPickup')job.phase='towerDelivery';
  else if(job.phase==='towerDelivery')endJob('Downtown Office Delivery complete · +40 HPX Money.',true);
  else if(job.phase==='safariReport'){
    endJob('Fernwild Safari Survey complete · +40 HPX Money.',true);
  }else if(job.phase==='duoSignal'){
    job.phase='duoParcel';
    teamMessage(campaign.memory==='Help first'?'Maya: You covered my shift. I’ll return the favour.':'Maya: Key secured. Your turn, Ari.');
  }else if(job.phase==='duoParcel'){
    job.phase='duoHome';
  }else if(job.phase==='duoHome'){
    endJob('Night Relay complete · +60 HPX Money · bond increased.',true);
  }else if(job.phase==='console'){
    keys.clear();
    pointerKeys.clear();
    pattern=Array.from({length:4},()=>symbols[Math.floor(Math.random()*symbols.length)]);
    matched=0;
    $('pattern').textContent='Repeat: '+pattern.join(' → ');
    $('puzzle-result').textContent='0 / 4 symbols';
    puzzle.showModal();
  }else if(job.phase==='loot'){
    job.phase='escape';
    job.time=52;
  }else if(job.phase==='escape'){
    endJob('The Meridian Job complete. Case delivered.',true);
  }else if(job.phase==='patient'){
    job.phase='board';
  }else if(job.phase==='handoff'){
    endJob('Emergency Run complete. Patient handed over.',true);
  }
}
for(const symbol of symbols){
  const button=document.createElement('button');
  button.textContent=symbol;
  button.onclick=()=>{
    if(job?.phase!=='console')return;
    if(symbol!==pattern[matched]){
      matched=0;
      $('puzzle-result').textContent='Start the symbol sequence again.';
    }else if(++matched===pattern.length){
      job.phase='loot';
      puzzle.close();
    }else $('puzzle-result').textContent=matched+' / 4 symbols';
  };
  $('symbols').append(button);
}
function updateJob(dt){
  if(jobNotice>0)jobNotice=Math.max(0,jobNotice-dt);
  if(!job)return;
  if(job.kind==='cab'&&job.cab&&active!==job.cab){endJob('Taxi shift ended when you left the cab.');return;}
  if(job.kind==='harbor'&&active?.boat&&distanceTo(stages[job.phase].target.x,stages[job.phase].target.z)<5){
    if(job.phase==='buoyOut')job.phase='buoyTurn';
    else if(job.phase==='buoyTurn')job.phase='buoyHome';
    else endJob('Sable Channel Run complete · +40 HPX Money.',true);
    return;
  }
  if(job.phase==='board'&&active===ambulance){
    job.phase='drive';
    job.time=96;
  }else if(job.phase==='drive'&&active===ambulance&&distanceTo(parking.x,parking.z)<6&&Math.abs(active.speed)<3){
    job.phase='hospital';
  }
  if(job.time>0){
    job.time=Math.max(0,job.time-dt);
    if(!job.time)endJob('Time expired. Open Jobs to try again.');
  }
}
function showJobHud(){
  const target=jobTarget();
  const stage=stages[job.phase];
  $('progress').textContent='CITY JOB';
  $('objective').textContent=jobNames[job.kind];
  $('detail').textContent=stage.lead!==undefined&&stage.lead!==lead?'Switch to '+looks[stage.lead].name+' with T. '+stage.detail:stage.detail;
  $('distance').textContent=indoors&&stage.target.room!==indoors?'Exit to street':Math.round(distanceTo(target.x,target.z))+' m';
  $('route-status').textContent=job.kind==='safari'?job.sightings.size+' / '+safariSpecies.length+' observed':job.time?Math.ceil(job.time)+' s left':'';
  marker.visible=!indoors||stage.target.room===indoors;
  marker.position.set(target.x,target.y===undefined?0:target.y-.48,target.z);
}
const arsenal=[
  {name:'Unarmed'},
  {name:'Pulse Blaster',range:36,damage:1,interval:.28,color:0xffdf83},
  {name:'Scatter Blaster',range:23,damage:1,interval:.58,color:0xff8e78,spread:.045},
  {name:'Arc Launcher',range:58,damage:2,interval:.78,color:0x8addff}
];
let equipped=0,wanted=0,heat=0,cooldown=0,health=100,playerHit=0,combatNotice='',noticeClock=0;
const weaponMesh=new T.Group();
weaponMesh.position.set(-.48,.65,.43);
avatar.add(weaponMesh);
const weaponBarrel=box(weaponMesh,0,0,.09,.17,.16,.48,0x4c7290);
box(weaponMesh,0,-.11,-.02,.12,.21,.14,0x1d314c);
box(weaponMesh,0,.027,.29,.19,.11,.07,0x9cf3e2,0x356857);
weaponMesh.visible=false;
const patrol=Array.from({length:6},(_,index)=>{
  const mesh=avatar.clone(true);
  dress(mesh,(index+1)%3);
  mesh.children[0].material=material(0x334e9a);
  mesh.children[2].material=material(0x183154);
  mesh.children.at(-1).visible=true;
  mesh.visible=false;
  scene.add(mesh);
  return {mesh,hp:2,returnAt:0,shootAt:0,venue:null};
});
const shotRay=new T.Raycaster();
const shotOrigin=new T.Vector3(),shotDirection=new T.Vector3(),shotEnd=new T.Vector3();
const tracerMaterial=new T.LineBasicMaterial({color:0xffdf83,transparent:true});
const tracers=Array.from({length:5},()=>{
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
  const line=new T.Line(geometry,tracerMaterial.clone());
  line.frustumCulled=false;
  line.visible=false;
  scene.add(line);
  return {line,life:0};
});
function sayCombat(message){
  combatNotice=message;
  noticeClock=2.8;
}
let policeDelay=0;
function raiseHeat(amount){
  if(!wanted)policeDelay=9;
  wanted=Math.min(6,wanted+amount);
  heat=22+wanted*5;
}
function equipWeapon(index){
  if(paused||active||race)return;
  equipped=index;
  if(equipped){
    facing=orbit;
    weaponBarrel.material=material(arsenal[equipped].color);
  }
}
function cycleWeapon(){equipWeapon((equipped+1)%arsenal.length);}
$('equip').onclick=cycleWeapon;
$('fire').onclick=()=>fireWeapon();
$('fire').onpointerdown=event=>{
  $('fire').setPointerCapture(event.pointerId);
  pointerKeys.set(event.pointerId,'KeyX');
  fireWeapon();
};
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  $('fire').addEventListener(event,ev=>pointerKeys.delete(ev.pointerId));
}
function traceShot(weapon,shift,trace){
  camera.getWorldDirection(shotDirection);
  shotDirection.x+=Math.cos(orbit)*shift;
  shotDirection.z-=Math.sin(orbit)*shift;
  shotDirection.normalize();
  shotOrigin.copy(camera.position);
  shotRay.set(shotOrigin,shotDirection);
  shotRay.far=weapon.range;
  const wall=shotRay.intersectObjects(obstacles,false)[0];
  let impact=wall?.distance??weapon.range;
  let victim=null;
  const possible=[
    ...locals.filter(local=>local.model.visible).map(local=>({mesh:local.model,local})),
    ...patrol.filter(unit=>unit.mesh.visible).map(unit=>({mesh:unit.mesh,unit}))
  ];
  for(const target of possible){
    const hit=shotRay.intersectObject(target.mesh,true)[0];
    if(hit&&hit.distance<impact){impact=hit.distance;victim=target;}
  }
  if(victim?.local){
    victim.local.downUntil=localTime+26;
    victim.local.model.visible=false;
    raiseHeat(1);
    sayCombat(victim.local.home===policeStation?'Station officer down':'Civilian down');
  }else if(victim?.unit){
    victim.unit.hp-=weapon.damage;
    if(victim.unit.hp<=0){
      victim.unit.returnAt=localTime+12;
      victim.unit.mesh.visible=false;
      raiseHeat(1);
      sayCombat('Patrol officer down');
    }
  }else if(wall&&indoors===policeStation){
    raiseHeat(1);
  }
  shotEnd.copy(shotOrigin).addScaledVector(shotDirection,impact);
  const positions=trace.line.geometry.attributes.position;
  const p=position();
  positions.setXYZ(0,p.x-Math.cos(orbit)*.44+Math.sin(orbit)*.43,p.y+.65,p.z+Math.sin(orbit)*.44+Math.cos(orbit)*.43);
  positions.setXYZ(1,shotEnd.x,shotEnd.y,shotEnd.z);
  positions.needsUpdate=true;
  trace.line.material.color.setHex(weapon.color);
  trace.line.material.opacity=1;
  trace.life=.15;
  trace.line.visible=true;
}
function fireWeapon(){
  if(scenicRide||ferryRider||home.climbing()||busRider)return;
  if(bout){boxingPunch();return;}
  if(paused||active||transfer||race||waterHere()||!equipped||cooldown||mapDialog.open||jobMenu.open||puzzle.open||garage.open)return;
  const weapon=arsenal[equipped];
  cooldown=weapon.interval;
  const offsets=weapon.spread?[-2,-1,0,1,2]:[0];
  for(const [index,offset] of offsets.entries())traceShot(weapon,offset*(weapon.spread||0),tracers[index]);
  if(!indoors&&distanceTo(policeStation.doorX,policeStation.doorZ)<11&&wanted<1)raiseHeat(1);
}
const policeBoltGeometry=new T.SphereGeometry(.115,8,6);
const policeBoltMaterial=new T.MeshBasicMaterial({color:0xff7357});
const policeBolts=Array.from({length:15},()=>{
  const mesh=new T.Mesh(policeBoltGeometry,policeBoltMaterial);
  mesh.visible=false;
  scene.add(mesh);
  return {mesh,velocity:new T.Vector3(),life:0,venue:null};
});
const policeRay=new T.Raycaster();
const policeDirection=new T.Vector3(),policeTarget=new T.Vector3(),policeOrigin=new T.Vector3();
function officerFire(unit,p){
  const bolt=policeBolts.find(candidate=>candidate.life<=0);
  if(!bolt)return;
  policeOrigin.copy(unit.mesh.position);
  policeOrigin.y+=.93;
  policeTarget.set(p.x,p.y+(active?.2:.53),p.z);
  policeDirection.subVectors(policeTarget,policeOrigin);
  const distance=policeDirection.length();
  if(distance<.5||distance>22)return;
  policeDirection.normalize();
  policeRay.set(policeOrigin,policeDirection);
  policeRay.far=distance;
  if(policeRay.intersectObjects(obstacles,false).length)return;
  bolt.mesh.position.copy(policeOrigin).addScaledVector(policeDirection,.4);
  bolt.mesh.visible=true;
  bolt.velocity.copy(policeDirection).multiplyScalar(16+wanted*1.5);
  bolt.life=1.55;
  bolt.venue=indoors;
  unit.shootAt=localTime+1.7-wanted*.12;
}
function stopBolt(bolt){
  bolt.life=0;
  bolt.mesh.visible=false;
}
function tickPoliceBolts(dt){
  const p=position();
  policeTarget.set(p.x,p.y+(active?.2:.53),p.z);
  for(const bolt of policeBolts){
    if(bolt.life<=0)continue;
    bolt.life-=dt;
    if(bolt.life<=0||bolt.venue!==indoors||race){stopBolt(bolt);continue;}
    policeDirection.copy(bolt.velocity).normalize();
    const travel=bolt.velocity.length()*dt;
    policeRay.set(bolt.mesh.position,policeDirection);
    policeRay.far=travel;
    if(policeRay.intersectObjects(obstacles,false).length){stopBolt(bolt);continue;}
    bolt.mesh.position.addScaledVector(policeDirection,travel);
    if(bolt.mesh.position.distanceTo(policeTarget)<(active?1.35:.83)){
      health=Math.max(0,health-(active?8:16));
      if(active)active.condition=Math.max(15,active.condition-5);
      playerHit=.36;
      stopBolt(bolt);
    }
  }
}
function clearPatrol(){
  wanted=0;
  policeDelay=0;
  heat=0;
  for(const bolt of policeBolts)stopBolt(bolt);
  for(const unit of patrol){unit.mesh.visible=false;unit.returnAt=0;}
}
function placePatrol(unit,index,p){
  unit.hp=2;
  unit.venue=indoors;
  unit.shootAt=localTime+2.25+index*.36;
  if(indoors){
    unit.mesh.position.set(indoors.room.x+(index%3-1)*1.75,.5,indoors.room.z-6+Math.floor(index/3)*1.2);
  }else if(index<policeCars.length&&policeCars[index].model.visible&&Math.hypot(policeCars[index].point.x-p.x,policeCars[index].point.z-p.z)<28){
    const cruiser=policeCars[index];
    const door=roadPosition(cruiser,-1.8,0,.5);
    unit.mesh.position.set(door.x,.5,door.z);
  }else{
    const road=roads.reduce((a,b)=>Math.abs(a-p.z)<Math.abs(b-p.z)?a:b);
    const side=p.x>100?-1:1;
    unit.mesh.position.set(T.MathUtils.clamp(p.x+side*(12+index*4),-140,140),.5,road+(index%3-1)*1.7);
  }
  unit.mesh.visible=true;
}
function updatePatrol(dt){
  cooldown=Math.max(0,cooldown-dt);
  playerHit=Math.max(0,playerHit-dt);
  if(nowDown('KeyX'))fireWeapon();
  tickPoliceBolts(dt);
  if(!wanted)health=Math.min(100,health+dt*10);
  noticeClock=Math.max(0,noticeClock-dt);
  for(const trace of tracers){
    trace.life=Math.max(0,trace.life-dt);
    trace.line.visible=trace.life>0;
    trace.line.material.opacity=trace.life/.15;
  }
  if(!wanted)return;
  if(policeDelay>0){policeDelay=Math.max(0,policeDelay-dt);return;}
  heat-=dt;
  if(heat<=0){
    clearPatrol();
    sayCombat('Search ended');
    return;
  }
  const p=position();
  const fits=(x,z)=>obstacles.every(mesh=>Math.abs(x-mesh.position.x)>mesh.scale.x/2+.38||
      Math.abs(z-mesh.position.z)>mesh.scale.z/2+.38||mesh.position.y+mesh.scale.y/2<.48);
  patrol.forEach((unit,index)=>{
    const mesh=unit.mesh;
    if(index>=wanted||race||unit.returnAt>localTime){mesh.visible=false;return;}
    if(!mesh.visible||unit.venue!==indoors)placePatrol(unit,index,p);
    const dx=p.x-mesh.position.x,dz=p.z-mesh.position.z;
    const distance=Math.hypot(dx,dz);
    mesh.rotation.y=Math.atan2(dx,dz);
    if(distance>1.7){
      const step=dt*(3.35+index*.25)/Math.max(distance,.01);
      const x=mesh.position.x+dx*step,z=mesh.position.z+dz*step;
      if(fits(x,mesh.position.z))mesh.position.x=x;
      if(fits(mesh.position.x,z))mesh.position.z=z;
    }
    if(localTime>=unit.shootAt&&!race)officerFire(unit,p);
    for(const leg of [3,4])mesh.children[leg].rotation.x=distance>1.7?Math.sin(localTime*8+leg*Math.PI)*.5:0;
  });
  if(health<=0){
    clearPatrol();
    if(job)endJob('Job interrupted by the patrol.');
    reset();
    health=100;
    equipped=0;
    sayCombat('Downed · returned downtown');
  }
}
function showCombatHud(){
  const visible=!paused&&!race;
  $('combat').hidden=!visible;
  $('equip').hidden=Boolean(active);
  $('garage-button').hidden=Boolean(active);
  $('equip').textContent=arsenal[equipped].name+' · Q';
  $('fire').hidden=!bout&&(!equipped||Boolean(active));
  $('fire').textContent=bout?'Punch':'Fire';
  $('reticle').hidden=!visible||!equipped||Boolean(active);
  const cruisers=policeCars.filter(unit=>unit.model.visible).length;
  $('wanted').textContent=policeDelay>0?'Police responding in '+Math.ceil(policeDelay)+' s · Wanted '+wanted+' / 6':(wanted?'Wanted '+wanted+' / 6 · '+Math.ceil(heat)+' s · Health ' +Math.ceil(health)+'%'+(cruisers?' · Patrol cars '+cruisers:''):'')+
    (noticeClock?(wanted?' · ':'')+combatNotice:'');
}
const garage=$('garage');
let garageVehicle=null,homeStoredCar=null;
const parkingKey='hpx-home-parking';
function homePrompt(){
  if(paused||race||indoors||transfer||tower.riding())return '';
  if(active&&isRoadCar(active)&&active!==ambulance&&home.parked(position())&&Math.abs(active.speed)<.8)return 'park';
  if(home.atGarage(position()))return 'shutter';
  if(!active&&home.ladderPrompt(position()))return 'ladder';
  if(!active&&home.atBed(position()))return 'rest';
  if(!active&&home.atKitchen(position()))return 'meal';
  if(!active&&home.atShower(position()))return 'shower';
  if(!active&&home.atTV(position()))return 'tv';
  return '';
}
function performHomeAction(action){
  if(action==='ladder'){
    if(home.startClimb(position())){keys.clear();pointerKeys.clear();clearThumbstick();facing=Math.PI;}
    return;
  }
  if(action==='tv'){
    sayCombat(home.toggleTV()?'HPX News on':'TV off');
    return;
  }
  if(action==='meal'||action==='shower'){
    if(action==='meal')profile().energy=100;
    else profile().hygiene=100;
    saveCampaign();
    sayCombat(action==='meal'?'Meal eaten · Energy restored':'Shower complete · Hygiene restored');
    return;
  }
  if(action==='shutter'){
    home.toggleGarage(position());
    return;
  }
  if(action==='rest'){
    profile().energy=100;
    profile().hygiene=100;
    campaign.homeCheckpoint=true;
    saveCampaign();
    sayCombat('Rested at home · Home return unlocked');
    return;
  }
  const car=active;
  const p=position();
  const state={...car.modelSpec,name:car.name||'Road car',x:p.x,z:p.z,heading:car.heading,condition:car.condition,fuel:car.fuel,top:car.top,accel:car.accel};
  try{
    profileStorage.setItem(parkingKey,JSON.stringify(state));
    homeStoredCar=car;
    saveCampaign();
    sayCombat('Vehicle saved in your home garage');
  }catch{sayCombat('Browser storage is unavailable');}
}
try{
  const saved=JSON.parse(profileStorage.getItem(parkingKey));
  if(saved&&Math.abs(saved.x-24.5)<1.9&&Math.abs(saved.z+57)<2.2){
    saved.x+=hillHomeOffset.x;
    saved.z+=hillHomeOffset.z;
  }
  if(saved&&home.parked(saved)&&[saved.x,saved.z,saved.heading,saved.color].every(Number.isFinite)){
    homeStoredCar=makeCar(saved.x,saved.z,saved.color,saved.heading,false,saved.variant);
    homeStoredCar.name=saved.name;
    mountGarageModel(homeStoredCar,models.find(model=>model.name===saved.name));
    homeStoredCar.physics.position.y=hillHomeOffset.y+homeStoredCar.rest;
    if(Number.isFinite(saved.fuel))homeStoredCar.fuel=T.MathUtils.clamp(saved.fuel,0,100);
    homeStoredCar.condition=T.MathUtils.clamp(saved.condition||100,15,100);
    homeStoredCar.top=T.MathUtils.clamp(saved.top||27,15,45);
    homeStoredCar.accel=T.MathUtils.clamp(saved.accel||14,6,25);
    homeStoredCar.physics.quaternion.setFromEuler(0,saved.heading,0);
    cars.push(homeStoredCar);
  }
}catch{}
const tuningKits={
  acceleration:{label:'Sport gearing',price:42},
  grip:{label:'All-surface tyres',price:36}
};
const tuningLabel=document.createElement('label');
tuningLabel.textContent='Tuning';
const tuningSelect=document.createElement('select');
tuningSelect.setAttribute('aria-label','Vehicle tuning');
for(const [key,label] of [['factory','Factory'],...Object.entries(tuningKits).map(([id,kit])=>[id,kit.label+' · '+kit.price+' HPX Money'])]){
  const option=document.createElement('option');
  option.value=key;
  option.textContent=label;
  tuningSelect.append(option);
}
tuningLabel.append(tuningSelect);
$('garage-options').before(tuningLabel);
const garagePrice=model=>model===models[0]?0:Math.round(model.top*2.5+model.accel);
const garageAccess=model=>garageOverride||!garagePrice(model)||campaign.ownedVehicles.includes(model.name);
function garageBalance(){
  return 'HPX Money: '+campaign.credits+(garageOverride?' · Full garage access':'');
}
const favoriteVehicleLabel=document.createElement('label');
favoriteVehicleLabel.textContent='Quick-spawn favourite';
const favoriteVehicleSelect=document.createElement('select');
favoriteVehicleSelect.setAttribute('aria-label','Favourite vehicle');
const noFavorite=document.createElement('option');
noFavorite.value='';
noFavorite.textContent='Choose a favourite';
favoriteVehicleSelect.append(noFavorite);
for(const model of models){
  const option=document.createElement('option');
  option.value=option.textContent=model.name;
  favoriteVehicleSelect.append(option);
}
favoriteVehicleLabel.append(favoriteVehicleSelect);
const quickSpawn=document.createElement('button');
quickSpawn.type='button';
quickSpawn.textContent='Spawn favourite';
$('garage-options').before(favoriteVehicleLabel,quickSpawn);
favoriteVehicleSelect.onchange=()=>{
  campaign.favoriteVehicle=favoriteVehicleSelect.value;
  saveCampaign();
  updateQuickSpawn();
};
quickSpawn.onclick=()=>{
  const model=models.find(item=>item.name===campaign.favoriteVehicle);
  if(model&&garageAccess(model))spawnVehicle(model);
};
function updateQuickSpawn(){
  favoriteVehicleSelect.value=campaign.favoriteVehicle||'';
  const model=models.find(item=>item.name===campaign.favoriteVehicle);
  quickSpawn.disabled=!model||!garageAccess(model)||Boolean(indoors);
}
function openGarage(){
  if(scenicRide||ferryRider||home.climbing()||metroRider||busRider||paused||active||transfer||race||garage.open)return;
  keys.clear();
  pointerKeys.clear();
  $('garage-status').textContent=indoors?.kind==='showroom'?'Showroom · Buy with HPX Money. Spawn outside. '+garageBalance():indoors?'Go outside to spawn a vehicle.':garageBalance();
  $('garage-search').value='';
  filterGarage();
  updateQuickSpawn();
  garage.showModal();
}
$('garage-button').onclick=openGarage;
$('garage-search').addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.target.value.trim().toLowerCase()!=='hash')return;
  event.preventDefault();
  garageOverride=true;
  updateQuickSpawn();
  garageCategory.value='all';
  event.target.value='';
  $('garage-status').textContent=garageBalance();
  filterGarage();
});
function spawnVehicle(model){
  if(model.aircraft&&(!airportContains(position().x,position().z)||distanceTo(apron.x,apron.z)>16)){
    selectWaypoint(locations.find(location=>location.name===apron.name));
    $('garage-status').textContent='Aircraft spawn spot marked. Close the garage, follow the mint marker, then open the garage again.';
    return;
  }
  if(!garageAccess(model)){
    const price=garagePrice(model);
    if(campaign.credits<price){
      $('garage-status').textContent='Need '+price+' HPX Money to unlock '+model.name+'. '+garageBalance();
      return;
    }
    campaign.credits-=price;
    campaign.ownedVehicles.push(model.name);
    saveCampaign();
    updateQuickSpawn();
    filterGarage();
    $('garage-status').textContent=model.name+' unlocked. Select it again to spawn. '+garageBalance();
    return;
  }
  if(active||indoors||race){
    $('garage-status').textContent='Find an outdoor spot on foot.';
    return;
  }
  const offsets=[0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4];
  const p=position();
  const point=offsets.map(offset=>({x:p.x+Math.sin(orbit+offset)*3.15,z:p.z+Math.cos(orbit+offset)*3.15}))
    .find(({x,z})=>(Math.max(Math.abs(x),Math.abs(z))<146||(inForest(x,z)&&Math.abs(z+80)<4)||inProving(x,z)||airportContains(x,z)||castleContains(x,z))&&
      obstacles.every(mesh=>mesh.position.y+mesh.scale.y/2<Math.max(home.groundAt(x,z),castleGround(x,z))+.1||Math.abs(x-mesh.position.x)>mesh.scale.x/2+1.6||
        Math.abs(z-mesh.position.z)>mesh.scale.z/2+1.6)&&
      cars.every(car=>car===garageVehicle||distanceTo(x,z,car.physics.position)>3.1));
  if(!point&&!model.aircraft){$('garage-status').textContent='There is no room beside you. Move into an open street.';return;}
  const kit=model.aircraft?'factory':tuningSelect.value;
  const tuningKey=model.name+'|'+kit;
  const tuningCost=tuningKits[kit]?.price??0;
  const needsKit=tuningCost&&!campaign.vehicleKits.includes(tuningKey)&&!garageOverride;
  if(needsKit&&campaign.credits<tuningCost){
    $('garage-status').textContent='Need '+tuningCost+' HPX Money for '+tuningKits[kit].label+'. '+garageBalance();
    return;
  }
  if(garageVehicle&&garageVehicle!==homeStoredCar){
    cars.splice(cars.indexOf(garageVehicle),1);
    world.removeBody(garageVehicle.physics);
    scene.remove(garageVehicle.mesh);
    garageVehicle.wheelGeometries?.forEach(geometry=>geometry.dispose());
  }
  const paint=$('garage-paint').value;
  const color=paint?Number.parseInt(paint,16):model.color;
  const vehicle=model.aircraft?makeAircraft(model,color):model.bike?makeBike(point.x,point.z,{...model,color},orbit):
    makeCar(point.x,point.z,color,orbit,false,model.variant);
  if(paint&&partnerNearby())addBond(1);
  if(!model.aircraft)vehicle.physics.position.y=Math.max(home.groundAt(point.x,point.z),castleGround(point.x,point.z))+vehicle.rest+.18;
  vehicle.name=model.name;
  mountGarageModel(vehicle,model);
  vehicle.modelSpec={color,variant:model.variant};
  vehicle.top=model.top;
  vehicle.accel=kit==='acceleration'?Math.min(25,model.accel+2.4):model.accel;
  vehicle.newTyres=kit==='grip';
  if(needsKit){
    campaign.credits-=tuningCost;
    campaign.vehicleKits.push(tuningKey);
    saveCampaign();
  }
  vehicle.physics.quaternion.setFromEuler(0,vehicle.heading,0);
  vehicle.physics.aabbNeedsUpdate=true;
  garageVehicle=vehicle;
  cars.push(vehicle);
  garage.close();
  sayCombat(model.name+' spawned · E to '+(model.bike?'mount':'enter'));
}
for(const model of models){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=model.name;
  const desc=document.createElement('small');
  desc.textContent=model.desc+' · '+Math.round(model.top*3.6)+' km/h · Accel '+model.accel.toFixed(0)+' m/s²';
  button.append(desc);
  button.onclick=()=>spawnVehicle(model);
  $('garage-options').append(button);
}
let recorded=new Set();
try{recorded=new Set(JSON.parse(profileStorage.getItem('metroverse-safari'))||[]);}catch{}
function safariSpot(){
  if(active||paused||!inForest(position().x,position().z))return null;
  return safari.observe(position(),job?.phase==='safariObserve'?job.sightings:recorded);
}
function recordSighting(animal){
  const {name,info}=animal.spec;
  recorded.add(name);
  try{profileStorage.setItem('metroverse-safari',JSON.stringify([...recorded]));}catch{}
  if(job?.phase==='safariObserve'){
    job.sightings.add(name);
    if(job.sightings.size===safariSpecies.length)job.phase='safariReport';
  }
  lastTalk=localTime+8;
  $('conversation').textContent='Logged '+name+' · '+info;
  $('conversation').hidden=false;
}
const phone=$('phone'),activities=$('activities'),saveDialog=$('save-dialog');
const partners=[{x:2,z:10,venue:null},{x:-2,z:10,venue:null}];
const companion=avatar.clone(true);
companion.visible=false;
companion.children.at(-1).visible=false;
scene.add(companion);
let lead=Number($('character').value)||0,following=true,teamNotice='',teamNoticeTime=0;
const initialProfile=()=>({energy:100,hygiene:100,fitness:0,shirt:null});
const campaign={castleTreasures:[],postcards:[],vehicleKits:[],ownedVehicles:[],bond:28,credits:120,memory:'',profiles:looks.map(()=>initialProfile())};
try{
  const saved=JSON.parse(profileStorage.getItem('metroverse-campaign'));
  if(saved){
    campaign.renovated=saved.renovated===true;
    campaign.favoriteVehicle=models.some(model=>model.name===saved.favoriteVehicle)?saved.favoriteVehicle:'';
    campaign.homeCheckpoint=saved.homeCheckpoint===true;
    campaign.castleTreasures=Array.isArray(saved.castleTreasures)?treasures.filter(item=>saved.castleTreasures.includes(item.id)).map(item=>item.id):[];
    campaign.aggregateLoads=Math.max(0,Number(saved.aggregateLoads)||0);
    campaign.postcards=Array.isArray(saved.postcards)?postcards.filter(card=>saved.postcards.includes(card.id)).map(card=>card.id):[];
    for(const card of postcards)card.marker.visible=!campaign.postcards.includes(card.id);
    campaign.wreckLogged=saved.wreckLogged===true;
    diveMarker.visible=!campaign.wreckLogged;
    campaign.golfBest=Math.max(0,Number(saved.golfBest)||0);
    campaign.golfRounds=Math.max(0,Number(saved.golfRounds)||0);
    campaign.fishCaught=Math.max(0,Number(saved.fishCaught)||0);
    campaign.basketsMade=Math.max(0,Number(saved.basketsMade)||0);
    campaign.tyreVoucher=saved.tyreVoucher===true;
    campaign.vehicleKits=Array.isArray(saved.vehicleKits)?saved.vehicleKits.filter(value=>
      models.some(model=>Object.keys(tuningKits).some(kit=>value===model.name+'|'+kit))):[];
    campaign.ownedVehicles=Array.isArray(saved.ownedVehicles)?models.filter(model=>saved.ownedVehicles.includes(model.name)).map(model=>model.name):[];
    campaign.bond=T.MathUtils.clamp(Number(saved.bond)||0,0,100);
    campaign.credits=Math.max(0,Number(saved.credits)||0);
    campaign.memory=typeof saved.memory==='string'?saved.memory:'';
    for(const [index,profile] of campaign.profiles.entries())Object.assign(profile,saved.profiles?.[index]||{});
  }
}catch{}
function updateHomeDecor(){
  for(const venue of venues.filter(venue=>venue.kind==='home'&&venue.houseNumber<=3)){
    if(!venue.renovationPiece){
      venue.renovationPiece=box(scene,venue.room.x-2.8,2.339,venue.room.z+4.3,2.4,.045,3.4,0x488a83);
    }
    venue.renovationPiece.visible=Boolean(campaign.renovated);
  }
}
updateHomeDecor();
const balanceText=$('hpx-wallet-value'),balanceChange=$('hpx-wallet-change');
const balanceFormat=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
let shownBalance=campaign.credits,balanceTimer;
balanceText.textContent=balanceFormat.format(shownBalance);
function saveCampaign(){
  const delta=campaign.credits-shownBalance;
  if(delta){
    shownBalance=campaign.credits;
    balanceText.textContent=balanceFormat.format(shownBalance);
    balanceChange.textContent=(delta>0?'+':'−')+balanceFormat.format(Math.abs(delta));
    balanceChange.dataset.gain=String(delta>0);
    balanceChange.hidden=false;
    clearTimeout(balanceTimer);
    balanceTimer=setTimeout(()=>{balanceChange.hidden=true;},3300);
  }
  try{profileStorage.setItem('metroverse-campaign',JSON.stringify(campaign));}catch{}
}
function profile(){return campaign.profiles[lead]||campaign.profiles[0];}
function bondName(){return ['Acquaintances','Partners','Trusted','In Sync'][Math.min(3,Math.floor(campaign.bond/25))];}
function addBond(amount){
  campaign.bond=T.MathUtils.clamp(campaign.bond+amount,0,100);
  saveCampaign();
}
function teamMessage(message){
  teamNotice=message;
  teamNoticeTime=5;
}
function partnerIndex(){return lead<2?1-lead:null;}
function partnerNearby(){
  const other=partnerIndex();
  if(other===null)return false;
  const point=partners[other];
  return point.venue===indoors&&distanceTo(point.x,point.z)<12;
}
function styleFigure(model,index){
  dress(model,index);
  const shirt=campaign.profiles[index]?.shirt;
  if(shirt!==null&&Number.isFinite(shirt))for(const part of [0,5,6])model.children[part].material=material(shirt);
}
function syncTeamLook(){
  $('character').value=String(lead);
  chooseCharacter();
  styleFigure(avatar,lead);
  const look=looks[lead]||looks[0];
  renderCharacterPortrait(lead,{...look,shirt:profile().shirt??look.shirt});
  const other=partnerIndex();
  if(other!==null)styleFigure(companion,other);
}
$('character').onchange=()=>{
  if(active){$('character').value=String(lead);return;}
  lead=Number($('character').value)||0;
  syncTeamLook();
};
syncTeamLook();
function switchLead(){
  if(paused||active||transfer||race||wanted){teamMessage('Switch leads when on foot and clear of patrols.');return;}
  if(lead>=2){
    lead=0;
  }else{
    partners[lead]={x:player.position.x,z:player.position.z,venue:indoors};
    const next=1-lead;
    const point=partners[next];
    lead=next;
    if(!following||point.venue===indoors){
      indoors=point.venue;
      player.position.set(point.x,.52,point.z);
      player.velocity.setZero();
    }
  }
  onJobVenue(indoors);
  syncTeamLook();
  teamMessage(looks[lead].name+' is leading');
}
function togglePartner(){
  if(lead>=2){teamMessage('Switch to Ari or Maya to use partner commands.');return;}
  following=!following;
  teamMessage(looks[1-lead].name+(following?' is following':' is holding position'));
}
$('swap-lead').onclick=switchLead;
$('hold-partner').onclick=togglePartner;
const fatigueMarks=new T.Group();
for(const side of [-1,1])box(fatigueMarks,side*.079,1.125,.243,.055,.013,.012,0x805b68);
avatar.add(fatigueMarks);
fatigueMarks.visible=false;
let saveClock=0;
function updateTeam(dt){
  const other=partnerIndex();
  const p=position();
  if(other!==null){
    const point=partners[other];
    if(following){
      const gap=distanceTo(point.x,point.z);
      if(point.venue!==indoors||gap>32||active){
        point.x=p.x-Math.sin(orbit)*2.7;
        point.z=p.z-Math.cos(orbit)*2.7;
        point.venue=indoors;
      }else if(gap>2.5){
        const dx=p.x-point.x,dz=p.z-point.z;
        const step=Math.min(7*dt,gap-2.3)/gap;
        const fits=(x,z)=>obstacles.every(mesh=>mesh.position.y+mesh.scale.y/2<.48||
          Math.abs(x-mesh.position.x)>mesh.scale.x/2+.3||Math.abs(z-mesh.position.z)>mesh.scale.z/2+.3);
        if(fits(point.x+dx*step,point.z))point.x+=dx*step;
        if(fits(point.x,point.z+dz*step))point.z+=dz*step;
        companion.rotation.y=Math.atan2(dx,dz);
        for(const leg of [3,4])companion.children[leg].rotation.x=Math.sin(localTime*9+leg*Math.PI)*.46;
      }else for(const leg of [3,4])companion.children[leg].rotation.x=0;
    }
    companion.visible=!race&&point.venue===indoors&&(!active||!following);
    companion.position.set(point.x,.51,point.z);
  }else companion.visible=false;
  teamNoticeTime=Math.max(0,teamNoticeTime-dt);
  const stats=profile();
  const running=!active&&nowDown('ShiftLeft','ShiftRight')&&nowDown('KeyW','KeyA','KeyS','KeyD');
  stats.energy=Math.max(0,stats.energy-dt*(running?.22:.046));
  stats.hygiene=Math.max(0,stats.hygiene-dt*(running?.16:.033));
  fatigueMarks.visible=stats.energy<42&&!active;
  saveClock+=dt;
  if(saveClock>=20){saveClock=0;saveCampaign();}
}
window.addEventListener('pagehide',saveCampaign);
let reviewedSave=null;
$('save-tools').onclick=()=>{
  reviewedSave=null;
  $('save-code').value='';
  $('save-status').textContent='';
  $('save-apply').hidden=true;
  saveDialog.showModal();
};
$('save-code').oninput=()=>{
  reviewedSave=null;
  $('save-apply').hidden=true;
};
$('save-export').onclick=()=>{
  try{
    saveCampaign();
    $('save-code').value=exportSave(profileStorage);
    $('save-code').select();
    $('save-status').textContent='Backup ready to copy.';
    reviewedSave=null;
    $('save-apply').hidden=true;
  }catch{$('save-status').textContent='Browser storage is unavailable.';}
};
$('save-review').onclick=()=>{
  try{
    reviewedSave=reviewSave($('save-code').value);
    $('save-status').textContent='Valid backup. '+reviewedSave.length+' fields can be applied to this browser.';
  }catch(error){
    reviewedSave=null;
    $('save-status').textContent=error.message;
  }
  $('save-apply').hidden=!reviewedSave;
};
$('save-apply').onclick=()=>{
  if(!reviewedSave)return;
  try{
    importSave(profileStorage,reviewedSave);
    window.removeEventListener('pagehide',saveCampaign);
    location.reload();
  }catch{$('save-status').textContent='Import could not be saved.';}
};
const forecast=['Fog','Clear','Overcast','Rain'];
function weather(){return forecast[Math.floor(hour/6)%forecast.length];}
const radioTracks=[
  {name:'Harbor Ambient',tempo:.42,notes:[48,55,60,62,60,55,53,55],wave:'sine'},
  {name:'Afterglow Pulse',tempo:.23,notes:[45,57,48,60,52,64,48,60],wave:'triangle'}
];
let radioStation=-1,radioStep=0,radioDelay=0;
const radioButton=document.createElement('button');
radioButton.type='button';
radioButton.textContent='Radio · Off';
radioButton.onclick=()=>{
  radioStation=(radioStation+2)%(radioTracks.length+1)-1;
  radioStep=0;
  radioDelay=0;
  radioButton.textContent='Radio · '+(radioTracks[radioStation]?.name??'Off');
  if(radioStation<0)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{audio??=new Audio();void audio.resume().catch(()=>{});}catch{}
};
$('phone-money').after(radioButton);
function tickRadio(dt){
  if(radioStation<0||!audio||audio.state!=='running')return;
  radioDelay-=dt;
  if(radioDelay>0)return;
  const track=radioTracks[radioStation];
  const time=audio.currentTime,osc=audio.createOscillator(),volume=audio.createGain();
  osc.type=track.wave;
  osc.frequency.value=440*2**((track.notes[radioStep++%track.notes.length]-69)/12);
  volume.gain.setValueAtTime(.0001,time);
  volume.gain.exponentialRampToValueAtTime(.023,time+.035);
  volume.gain.exponentialRampToValueAtTime(.0001,time+track.tempo);
  osc.connect(volume).connect(audio.destination);
  osc.start(time);
  osc.stop(time+track.tempo+.02);
  radioDelay=track.tempo;
}
const progressJournal=document.createElement('details');
const journalTitle=document.createElement('summary');
journalTitle.textContent='Progress journal';
const journalList=document.createElement('ul');
progressJournal.append(journalTitle,journalList);
$('phone-money').after(progressJournal);
function refreshJournal(){
  const rows=[
    'Jobs completed: '+Object.keys(jobNames).filter(jobCleared).length+' / '+Object.keys(jobNames).length,
    'Vehicle models unlocked: '+(campaign.ownedVehicles.length+1)+' / '+models.length,
    'Castle treasures: '+campaign.castleTreasures.length+' / '+treasures.length,
    'Postcards collected: '+campaign.postcards.length+' / '+postcards.length,
    'Dinosaur sightings: '+recorded.size+' / '+safariSpecies.length,
    'Wreck survey: '+(campaign.wreckLogged?'complete':'available at Sable Wreck Dive'),
    'Mini-golf best: '+(campaign.golfBest?campaign.golfBest+' strokes':'no score'),
    'Basketball: '+(campaign.basketsMade??0)+' baskets',
    'Fishing: '+(campaign.fishCaught??0)+' catches',
    'Aggregate loads delivered: '+(campaign.aggregateLoads??0)
  ];
  journalList.replaceChildren();
  for(const row of rows){
    const item=document.createElement('li');
    item.textContent=row;
    journalList.append(item);
  }
}
const missionRecap=document.createElement('details');
const recapTitle=document.createElement('summary');
recapTitle.textContent='Current job briefing';
const recapText=document.createElement('p');
missionRecap.append(recapTitle,recapText);
const returnHomeButton=document.createElement('button');
returnHomeButton.type='button';
returnHomeButton.textContent='Return to hilltop home';
returnHomeButton.onclick=()=>{
  if(scenicRide||ferryRider||!campaign.homeCheckpoint||job||active||race||bout||transfer||wanted||busRider||metroRider)return;
  indoors=null;
  clearLeisure();
  diving=false;
  diveAir=30;
  const x=664.5,z=-101.8;
  player.position.set(x,home.groundAt(x,z)+.54,z);
  player.velocity.setZero();
  player.aabbNeedsUpdate=true;
  orbit=Math.PI;
  phone.close();
  sayCombat('Back at the hilltop driveway');
};
const phonePhoto=document.createElement('button');
phonePhoto.type='button';
phonePhoto.textContent='Photo mode';
phonePhoto.onclick=()=>{phone.close();togglePhotoMode();};
$('phone-team').after(missionRecap,returnHomeButton,phonePhoto);
function openPhone(){
  if(paused||phone.open)return;
  refreshJournal();
  missionRecap.hidden=!job;
  missionRecap.open=false;
  if(job)recapText.textContent=jobNames[job.kind]+' — '+stages[job.phase].detail;
  returnHomeButton.hidden=!campaign.homeCheckpoint;
  returnHomeButton.disabled=Boolean(scenicRide||ferryRider||job||active||race||bout||transfer||wanted||busRider||metroRider);
  returnHomeButton.title=returnHomeButton.disabled?'Available on foot during free roam':'';
  keys.clear();
  pointerKeys.clear();
  const next=Math.floor(hour/6)+1;
  const stats=profile();
  $('phone-team').textContent=looks[lead].name+' · '+(partnerIndex()===null?'Solo':bondName()+' · Bond '+campaign.bond+'/100 · '+(following?'Partner following':'Partner holding'));
  $('phone-condition').textContent='Energy '+Math.ceil(stats.energy)+'% · Hygiene '+Math.ceil(stats.hygiene)+'% · Fitness '+stats.fitness;
  $('phone-weather').textContent='Westfield: '+airportState+' · Elevated metro shuttles between Central and Harbor | Now '+weather()+' · '+forecast[next%4]+' forecast at '+String(next*6%24).padStart(2,'0')+':00';
  const completed=Object.keys(jobNames).filter(jobCleared).length;
  const chapter=nextChapterTask()?.chapter;
  $('phone-money').textContent='HPX Money '+campaign.credits+' · Jobs '+completed+'/'+Object.keys(jobNames).length+
    (chapter?' · Chapter '+(chapters.indexOf(chapter)+1)+'/5':' · Story complete')+' · Baskets '+(campaign.basketsMade??0)+' · Fish '+(campaign.fishCaught??0)+' · Golf best '+(campaign.golfBest||'—');
  $('phone-safari').textContent='Field guide · '+(recorded.size?[...recorded].join(', '):'No sightings logged');
  $('phone-memory').textContent=campaign.memory?'Origin choice: '+campaign.memory:'Choose how your partnership began. This changes partner dialogue.';
  phone.showModal();
}
$('open-phone').onclick=openPhone;
for(const [id,choice] of [['remember-kind','Help first'],['remember-bold','Take the lead']]){
  $(id).onclick=()=>{campaign.memory=choice;saveCampaign();$('phone-memory').textContent='Origin choice: '+choice;};
}
let bout=null;
function finishBout(reason){
  if(!bout)return;
  scene.remove(bout.opponent);
  bout=null;
  sayCombat(reason);
}
function openBoxing(){
  if(bout)return;
  keys.clear();
  pointerKeys.clear();
  $('activity-place').textContent='Cedar Boxing Arena';
  $('activity-hint').textContent='Choose an opponent for a 60-second bout.';
  const list=$('activity-options');
  list.replaceChildren();
  for(const [index,name] of ['Ravi “Quickstep”','Nila “North Star”','Dev “Ironline”'].entries()){
    const button=document.createElement('button');
    button.textContent=name;
    button.onclick=()=>{
      const opponent=avatar.clone(true);
      dress(opponent,[0,3,2][index]);
      opponent.visible=true;
      scene.add(opponent);
      const {x,z}=indoors.room;
      opponent.position.set(x,.64,z+3.8);
      player.position.set(x,.68,z-.4);
      player.velocity.setZero();
      player.aabbNeedsUpdate=true;
      orbit=0;
      bout={opponent,name,index,x,z,time:60,health:100,rivalHealth:100,stamina:100,
        windup:0,rivalDelay:1.1,strike:0,rivalStrike:0,score:0,rivalScore:0};
      activities.close();
      sayCombat('WASD move · X punch · F guard · E leave ring');
    };
    list.append(button);
  }
  activities.showModal();
}
function boxingPunch(){
  const b=bout;
  if(paused||!b||b.strike>0||b.stamina<14||nowDown('KeyF'))return;
  b.strike=.46;
  b.stamina-=14;
  if(player.position.distanceTo(b.opponent.position)>1.45)return;
  if(b.rivalDelay>.9&&!b.windup)return;
  b.rivalHealth-=12;
  b.score++;
  b.windup=0;
  b.rivalDelay=.60;
}
function tickBout(dt){
  if(!bout)return;
  const b=bout,p=player.position,q=b.opponent.position;
  p.x=T.MathUtils.clamp(p.x,b.x-3.55,b.x+3.55);
  p.z=T.MathUtils.clamp(p.z,b.z-1.55,b.z+5.55);
  player.aabbNeedsUpdate=true;
  b.time-=dt;
  b.strike=Math.max(0,b.strike-dt);
  b.rivalStrike=Math.max(0,b.rivalStrike-dt);
  b.stamina=Math.min(100,b.stamina+dt*(nowDown('KeyF')?9:24));
  const dx=p.x-q.x,dz=p.z-q.z,distance=Math.hypot(dx,dz);
  if(distance>.001){
    let travel=b.windup?0:T.MathUtils.clamp(distance-1.08,-.7,1)*dt*(1.5+b.index*.47);
    q.x=T.MathUtils.clamp(q.x+dx/distance*travel,b.x-3.52,b.x+3.52);
    q.z=T.MathUtils.clamp(q.z+dz/distance*travel,b.z-1.52,b.z+5.52);
    b.opponent.rotation.y=Math.atan2(dx,dz);
    facing=Math.atan2(-dx,-dz);
  }
  b.rivalDelay-=dt;
  if(b.windup>0){
    b.windup-=dt;
    if(b.windup<=0){
      b.windup=0;
      b.rivalStrike=.24;
      if(distance<1.48&&!nowDown('KeyF')){b.health-=8+2*b.index;b.rivalScore++;}
      b.rivalDelay=.82+b.index*.06;
    }
  }else if(b.rivalDelay<=0&&distance<1.35)b.windup=.53-b.index*.075;
  renderHuman(b.opponent,dt,{aim:b.windup>0||b.rivalStrike>0});
  if(b.time>0&&b.health>0&&b.rivalHealth>0)return;
  const win=b.rivalHealth<=0||(b.health>0&&b.score>b.rivalScore);
  if(win){campaign.credits+=30;saveCampaign();}
  finishBout(win?'Bout won · +30 HPX Money':b.health>0&&b.score===b.rivalScore?'Bout drawn':'Bout lost');
}
const activityList={
  boxing:[],showroom:[],lounge:[{name:'Enjoy the lounge and recharge',cost:12,energy:25,bond:5}],
  fruit:[{name:'Buy a fruit basket',cost:8,energy:22}],
  tyre:[{name:'Buy a tyre service voucher',cost:15,tyres:true}],
  renovation:[{name:'Refurnish the upstairs bedroom',cost:25,renovate:true}],
  home:[{name:'Shower',cost:0,hygiene:100},{name:'Rest',cost:0,energy:100}],
  cafe:[{name:'Meal and drinks',cost:14,energy:28,bond:8}],
  gym:[{name:'Train together',cost:10,energy:-12,hygiene:-22,fitness:1,bond:7}],
  shop:[{name:'Teal jacket',cost:18,shirt:0x55c6b6,bond:4},{name:'Coral streetwear',cost:18,shirt:0xf07c71,bond:4},{name:'Indigo hoodie',cost:18,shirt:0x777ed0,bond:4}]
};
function activityAvailable(){
  return !active&&Boolean(activityList[indoors?.kind])&&distanceTo(indoors.room.x,indoors.room.z+.25)<2.8;
}
function openActivities(){
  if(!activityAvailable())return;
  keys.clear();
  pointerKeys.clear();
  $('activity-place').textContent=indoors.name;
  const updateHint=()=>{$('activity-hint').textContent='HPX Money '+campaign.credits+' · '+(partnerNearby()?'Your partner is here':'Solo visit');};
  updateHint();
  const list=$('activity-options');
  list.replaceChildren();
  for(const activity of activityList[indoors.kind]){
    const button=document.createElement('button');
    button.textContent=activity.name+(activity.cost?' · '+activity.cost+' HPX Money':'');
    button.onclick=()=>{
      if(campaign.credits<activity.cost){$('activity-hint').textContent='You need more HPX Money. Complete a city job to earn some.';return;}
      const stats=profile();
      campaign.credits-=activity.cost;
      if(activity.tyres)campaign.tyreVoucher=true;
      if(activity.renovate){campaign.renovated=true;updateHomeDecor();}
      if(activity.energy)stats.energy=T.MathUtils.clamp(stats.energy+activity.energy,0,100);
      if(activity.hygiene)stats.hygiene=T.MathUtils.clamp(stats.hygiene+activity.hygiene,0,100);
      if(activity.fitness)stats.fitness=Math.min(8,stats.fitness+activity.fitness);
      if(activity.shirt)stats.shirt=activity.shirt;
      if(activity.bond&&partnerNearby())addBond(activity.bond);
      syncTeamLook();
      saveCampaign();
      teamMessage(activity.name+' complete');
      activities.close();
    };
    list.append(button);
  }
  activities.showModal();
}
const garageCategory=document.createElement('select');
garageCategory.setAttribute('aria-label','Filter vehicle type');
for(const [value,label] of [['all','All vehicle types'],['road','Cars and trucks'],['bike','Bikes and scooters'],['aircraft','Aircraft'],['owned','Unlocked vehicles']]){
  const option=document.createElement('option');
  option.value=value;
  option.textContent=label;
  garageCategory.append(option);
}
$('garage-search').after(garageCategory);
garageCategory.onchange=filterGarage;
function filterGarage(){
  const query=$('garage-search').value.trim().toLowerCase();
  for(const [index,button] of [...$('garage-options').children].entries()){
    const model=models[index];
    button.firstChild.textContent=model.name+(garageAccess(model)?' · Spawn':' · Unlock '+garagePrice(model)+' HPX Money');
    const type=garageCategory.value;
    const matches=type==='all'||(type==='road'&&!model.bike&&!model.aircraft)||
      (type==='bike'&&model.bike)||(type==='aircraft'&&model.aircraft)||(type==='owned'&&garageAccess(model));
    button.hidden=!matches||!button.textContent.toLowerCase().includes(query);
  }
}
$('garage-search').oninput=filterGarage;
let audio,headlamps=true,engineSound=false,engineTone=null;
const drivingControls=document.createElement('div');
drivingControls.style.cssText='position:fixed;right:12px;top:39%;z-index:6;display:grid;gap:.35rem';
const signalButton=document.createElement('button');
const engineButton=document.createElement('button');
for(const button of [signalButton,engineButton]){
  button.type='button';
  button.hidden=true;
  drivingControls.append(button);
}
signalButton.textContent='Indicators · J';
signalButton.onclick=cycleVehicleSignals;
engineButton.textContent='Engine audio · U';
engineButton.onclick=toggleEngineSound;
document.body.append(drivingControls);
function toggleEngineSound(){
  if(!active?.roadLights||paused)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio){sayCombat('Engine audio is unavailable in this browser');return;}
  try{
    audio??=new Audio();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
    if(!engineTone){
      const source=audio.createOscillator(),filter=audio.createBiquadFilter(),volume=audio.createGain();
      source.type='triangle';
      filter.type='lowpass';
      volume.gain.value=0;
      source.connect(filter).connect(volume).connect(audio.destination);
      source.start();
      engineTone={source,filter,volume};
    }
    engineSound=!engineSound;
    sayCombat(engineSound?'Engine audio on':'Engine audio off');
  }catch{sayCombat('Engine audio could not start');}
}
function updateEngineSound(playing){
  signalButton.hidden=engineButton.hidden=paused||!active?.roadLights;
  if(!engineTone)return;
  const car=playing&&engineSound&&active?.roadLights?active:null;
  const engineTime=audio.currentTime;
  const load=nowDown('KeyW','ArrowUp')?.9:.28;
  const rev=car?22+Math.abs(car.speed)*(car.bike?4.1:2.55)+load*21:25;
  engineTone.source.frequency.setTargetAtTime(rev,engineTime,.095);
  engineTone.filter.frequency.setTargetAtTime(rev*3.5,engineTime,.095);
  engineTone.volume.gain.setTargetAtTime(!car?0:car.robot?.enabled?.008:car.bike?.042:.029,engineTime,.10);
}
const headlight=new T.SpotLight(0xf5e7ca,0,32,.37,.65,1.45);
scene.add(headlight,headlight.target);
function toggleHeadlamps(){
  if(!active||paused)return;
  headlamps=!headlamps;
  sayCombat(headlamps?'Headlights on':'Headlights off');
}
function horn(){
  if(!active||paused)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
    audio??=new Audio();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
    const time=audio.currentTime;
    const volume=audio.createGain();
    volume.gain.setValueAtTime(.0001,time);
    volume.gain.linearRampToValueAtTime(.08,time+.018);
    volume.gain.exponentialRampToValueAtTime(.0001,time+.28);
    volume.connect(audio.destination);
    for(const frequency of [327,421]){
      const note=audio.createOscillator();
      note.type='triangle';
      note.frequency.value=frequency;
      note.connect(volume);
      note.start(time);
      note.stop(time+.28);
    }
  }catch{}
}
const policeCars=Array.from({length:2},(_,index)=>{
  const model=createRoadCar(index===0?0x263957:0x364865,'utility');
  const lights=[box(model,-.24,1.49,.04,.35,.14,.22,0x4d8cff,0x2767f5),
    box(model,.24,1.49,.04,.35,.14,.22,0xff605d,0xe63431)];
  for(const light of lights)light.material=light.material.clone();
  box(model,-.94,.65,-.04,.035,.22,.64,0xe8ebda);
  box(model,.94,.65,-.04,.035,.22,.64,0xe8ebda);
  model.visible=false;
  scene.add(model);
  const physics=body(0,.63,0,new C.Box(new C.Vec3(.98,.63,1.87)));
  physics.type=C.Body.KINEMATIC;
  world.removeBody(physics);
  return {model,physics,lights,point:{x:0,z:0},node:null,next:null,previous:null,heading:0};
});
function updateCruisers(dt){
  const p=position(),target=closestRoadNode(p);
  const count=!indoors&&!race&&!policeDelay&&cityPatrolZone(p)?wanted>=4?2:wanted>=2?1:0:0;
  for(const [i,unit] of policeCars.entries()){
    if(i>=count){
      if(unit.model.visible){world.removeBody(unit.physics);unit.model.visible=false;}
      unit.node=null;
      continue;
    }
    if(!unit.node){
      const spawn=patrolSpawn(p,i&&policeCars[0].model.visible?policeCars[0].point:null);
      if(!spawn)continue;
      unit.node=spawn;
      unit.point={...spawn};
      unit.next=null;
      unit.previous=null;
      unit.physics.position.set(spawn.x,.63,spawn.z);
      world.addBody(unit.physics);
      unit.model.visible=true;
    }
    const distance=Math.hypot(unit.point.x-p.x,unit.point.z-p.z);
    const stopped=!active&&distance<10;
    const pace=stopped?0:17+i*2+Math.min(wanted,6)*.42;
    if(pace)steerPatrol(unit,target,dt,pace);
    unit.physics.position.set(unit.point.x,.63,unit.point.z);
    unit.physics.quaternion.setFromEuler(0,unit.heading,0);
    unit.physics.aabbNeedsUpdate=true;
    unit.model.position.set(unit.point.x,0,unit.point.z);
    unit.model.rotation.y=unit.heading;
    animateRoadCar(unit.model,pace,0,dt);
    for(const [j,light] of unit.lights.entries())light.material.emissiveIntensity=(Math.floor(localTime*8)+j+i)%2?3:.2;
  }
  if(count)world.broadphase.dirty=true;
}
const crossingWalker=avatar.clone(true);
dress(crossingWalker,1);
crossingWalker.children.at(-1).visible=false;
scene.add(crossingWalker);
let trapApproach=null,trapRecord=0;
try{trapRecord=Number(profileStorage.getItem('hpx-speed-trap'))||0;}catch{}
function tickSpeedTrap(){
  if(!active||active.boat||Math.abs(position().x)>8.5||position().z>-290){
    trapApproach=null;
    return;
  }
  const z=position().z;
  if(trapApproach!==null&&(trapApproach<-338&&z>=-338||trapApproach>-338&&z<=-338)){
    const kmh=Math.round(Math.abs(active.speed)*3.6);
    if(kmh>trapRecord){
      trapRecord=kmh;
      try{profileStorage.setItem('hpx-speed-trap',String(kmh));}catch{}
    }
    sayCombat('Speed trap: '+kmh+' km/h · Best '+trapRecord+' km/h');
  }
  trapApproach=z;
}
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas:$('world'),antialias:devicePixelRatio<1.6,powerPreference:'high-performance'});
}catch{
  $('intro').textContent='WebGL 2 is unavailable in this browser. Enable hardware acceleration or open the game in another browser.';
}
const resolutionCaps={"low":0.6,"medium":0.8,"performance":1,"high":1.25,"detail":1.65,"cinematic":2};
let adaptiveScale=1,frameAverage=1/60,nextResolutionCheck=0;
function resize(){
  const cap=resolutionCaps[$('graphics').value]??resolutionCaps.performance;
  renderer.setPixelRatio(Math.max(.5,Math.min(cap,devicePixelRatio)*adaptiveScale));
  renderer.shadowMap.enabled=cap>=1.25&&adaptiveScale>=.88;
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
const skyDome=new T.Mesh(new T.SphereGeometry(385,32,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{day:{value:1},haze:{value:0},cloudClock:{value:0},cloudCover:{value:0},sunDir:{value:new T.Vector3()},moonDir:{value:new T.Vector3()}},
  vertexShader:`
    varying vec3 direction;
    void main(){
      direction=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform float day;
    uniform float haze;
    uniform float cloudClock;
    uniform float cloudCover;
    uniform vec3 sunDir;
    uniform vec3 moonDir;
    varying vec3 direction;
    void main(){
      vec3 ray=normalize(direction);
      float altitude=max(0.0,ray.y);
      float solar=max(0.0,dot(ray,sunDir));
      vec3 top=mix(vec3(.008,.014,.043),vec3(.12,.39,.69),day);
      vec3 horizon=mix(vec3(.062,.086,.14),vec3(.69,.82,.91),day);
      vec3 light=mix(horizon,top,pow(altitude,.42));
      float twilight=1.0-smoothstep(.0,.34,abs(sunDir.y));
      light+=vec3(.59,.19,.058)*twilight*pow(solar,7.0)*exp(-altitude*4.0);
      light=mix(light,vec3(.38,.44,.51),haze*.53);
      light+=vec3(1.0,.72,.36)*pow(solar,55.0)*.24*(1.0-haze);
      light=mix(light,vec3(1.0,.87,.62),smoothstep(.99982,.99994,solar)*(1.0-haze));
      float lunar=dot(ray,moonDir);
      light+=vec3(.20,.28,.39)*pow(max(0.0,lunar),94.0)*.16*(1.0-day);
      light=mix(light,vec3(.88,.91,.95),smoothstep(.99978,.99988,lunar)*(1.0-day)*(1.0-haze));
      vec2 drift=ray.xz/(max(.06,altitude)+.27)+vec2(cloudClock*.009,cloudClock*.002);
      float shapes=sin(drift.x*3.1+sin(drift.y*2.7))*.46+
        sin(drift.y*5.2-drift.x*2.05)*.31+
        sin(drift.x*8.2+drift.y*6.7)*.14+
        sin(drift.x*14.8-drift.y*10.4)*.09;
      float clouds=smoothstep(.35-cloudCover*.66,.67-cloudCover*.55,shapes)*smoothstep(.02,.14,altitude);
      vec3 cloudTone=mix(vec3(.035,.049,.079),mix(vec3(.76,.81,.85),vec3(.34,.39,.46),cloudCover),day);
      light=mix(light,cloudTone,clouds*.86);
      gl_FragColor=vec4(light,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
}));
skyDome.frustumCulled=false;
skyDome.renderOrder=-100;
scene.add(skyDome);
const starPositions=[];
for(let i=0;i<480;i++){
  const y=.035+(Math.sin(i*87.917)*.5+.5)*.96;
  const a=i*2.399963;
  const r=Math.sqrt(1-y*y);
  starPositions.push(Math.cos(a)*r*375,y*375,Math.sin(a)*r*375);
}
const starGeometry=new T.BufferGeometry();
starGeometry.setAttribute('position',new T.Float32BufferAttribute(starPositions,3));
const stars=new T.Points(starGeometry,new T.PointsMaterial({color:0xc9dbff,size:1.1,transparent:true,depthWrite:false,fog:false}));
stars.frustumCulled=false;
scene.add(stars);
const neutralSun=new T.Color(0xfff1dc);
const beachVisitors=[];
for(const [index,spec] of [
  [-232,59,'walk'],[-241,99,'walk'],[-226,106,'walk'],[-235,63,'sit'],
  [-244,92,'sit'],[-221,100,'sit'],[-258,60,'swim'],[-263,106,'swim'],
  [-233,108,'sit'],[-230,53,'walk']
].entries()){
  const [x,z,activity]=spec;
  const person=avatar.clone(true);
  dress(person,[3,4,1,0,2,3,1,4,2,0][index]);
  scene.add(person);
  beachVisitors.push({person,x,z,activity});
  if(activity==='sit'){
    box(scene,x,.036,z,2.2,.045,1.15,[0xb77467,0x6c9aa7,0xd0ae7e][index%3]);
  }
}
for(const [x,z,color] of [[-237,65,0xc57b65],[-241,95,0xbcb185],[-223,102,0x82a4aa],[-230,109,0xad8785]]){
  box(scene,x,1.1,z,.085,2.2,.085,0x827767);
  const shade=new T.Mesh(new T.ConeGeometry(2.05,.48,20),material(color));
  shade.position.set(x,2.25,z);
  scene.add(shade);
}
const coastalBirds=[];
for(let i=0;i<7;i++){
  const bird=new T.Group();
  const wings=[-1,1].map(side=>{
    const joint=new T.Group();
    bird.add(joint);
    box(joint,side*.48,0,-.06,.99,.055,.31,0xe7e6dc);
    box(joint,side*.92,0,-.10,.22,.05,.18,0x57666e);
    return joint;
  });
  box(bird,0,0,0,.22,.19,.62,0xd1d3c8);
  box(bird,0,-.025,.42,.105,.088,.29,0xc3a074);
  scene.add(bird);
  coastalBirds.push({bird,wings});
}
function updateBeach(dt,p){
  const fair=hour>=7&&hour<21&&weather()!=='Rain';
  for(const [i,{bird,wings}] of coastalBirds.entries()){
    bird.visible=fair&&!indoors&&!race&&Math.abs(p.x+252)<180&&Math.abs(p.z-80)<140;
    if(!bird.visible)continue;
    const angle=hour*3+i*.89;
    bird.position.set(-253+Math.cos(angle)*22,6.5+i*.47+Math.sin(angle*2)*.83,80+Math.sin(angle)*31);
    bird.rotation.y=Math.atan2(-22*Math.sin(angle),31*Math.cos(angle));
    wings[0].rotation.z=-(wings[1].rotation.z=Math.sin(angle*13)*.38);
  }
  for(const [i,{person,x,z,activity}] of beachVisitors.entries()){
    person.visible=fair&&!indoors&&!race&&Math.hypot(p.x-x,p.z-z)<105;
    if(!person.visible)continue;
    const phase=hour*4+i*1.38;
    const moving=activity!=='sit';
    const swim=activity==='swim';
    person.position.set(x+(swim?Math.sin(phase*.55)*2:0),swim?.06:.5,z+(moving?Math.sin(phase)*5:0));
    person.rotation.y=activity==='sit'?-Math.PI/2:Math.cos(phase)>0?0:Math.PI;
    person.rotation.x=swim?-.69:0;
    for(const leg of [3,4])person.children[leg].rotation.x=moving?Math.sin(phase*9+leg*Math.PI)*.49:0;
    renderHuman(person,dt,{seated:!moving,swimming:swim,talking:!moving});
  }
}
let last=performance.now();
let nextHud=0;
let nextImportUpdate=0;
const tripMeters=new WeakMap();
function frame(time){
  const dt=Math.min(.05,(time-last)/1000);
  last=time;
  const streamModels=time>=nextImportUpdate;
  if(streamModels){
    nextImportUpdate=time+85;
    updateImportedDistricts(position());
  }
  if(dispatchTimer>0){
    dispatchTimer=Math.max(0,dispatchTimer-dt);
    if(!dispatchTimer)dispatchBanner.hidden=true;
  }
  const playing=!photoMode&&!paused&&!dispatchCall.open&&!mapDialog.open&&!jobMenu.open&&!puzzle.open&&!garage.open&&!phone.open&&!activities.open&&!$('room').open&&!saveDialog.open;
  if(playing&&!document.hidden){
    frameAverage+=.035*(dt-frameAverage);
    if(time>=nextResolutionCheck){
      nextResolutionCheck=time+2800;
      const scale=frameAverage>.024?Math.max(.55,adaptiveScale-.12):
        frameAverage<.0175?Math.min(1,adaptiveScale+.04):adaptiveScale;
      if(scale!==adaptiveScale){adaptiveScale=scale;resize();}
    }
  }
  if(!playing&&thumbInput.id!==null)clearThumbstick();
  pollController(playing);
  updateEngineSound(playing);
  if(playing){
    if(position().y<-14&&!isWater(position().x,position().z)){reset();sayCombat('Recovered to downtown');}
    airNotice=Math.max(0,airNotice-dt);
    if(checkpoint&&!race&&!job){
      remaining=Math.max(0,remaining-dt);
      if(!remaining){checkpoint=0;retry=true;}
    }
    if(!race)updateTraffic(dt);
    updateCruisers(dt);
    if(home.tick(dt,position()))world.broadphase.dirty=true;
    tower.tick(dt,player);
    tickVenueDoors(dt);
    tickWillow(dt,position());
    world.broadphase.dirty=true;
    if(transfer)tickTransfer(dt);
    else if(home.climbing())home.climbStep(dt,player);
    else if(!scenicRide&&!ferryRider&&!metroRider&&!busRider&&!tower.riding()&&(!race||race.time>=0))move(dt);
    if(race)updateRace(dt);else updateJob(dt);
    tickBout(dt);
    tickSpeedTrap();
    tickContainerSkyway();
    tickAirport(dt);
    tickScenicFlight(dt);
    tickFerry(dt);
    tickForestVisitors(dt);
    tickCityBus(dt);
    tickRoadPatches(dt);
    tickMetro(dt);
    tickLeisure(dt);
    tickGolf(dt);
    tickRadio(dt);
    if(active&&Number.isFinite(active.speed))tripMeters.set(active,(tripMeters.get(active)??0)+Math.abs(active.speed)*dt);
    tickFoundry(dt);
    updatePatrol(dt);
    hour=(hour+dt/14)%24;
    pavementWetness=T.MathUtils.lerp(pavementWetness,weather()==='Rain'?1:0,1-Math.exp(-dt*(weather()==='Rain'?.12:.026)));
  }
  updateLocals(playing?dt:0);
  updateImportedResidents(locals,position(),streamModels);
  updateTeam(playing?dt:0);
  if(!playing)home.tick(0,position());
  const walkPhase=phaseAt(0,40,streetTime);
  crossingWalker.visible=!indoors&&!race&&distanceTo(0,40)<70;
  if(crossingWalker.visible){
    const progress=T.MathUtils.clamp((walkPhase.clock-10.4)/4.2,0,1);
    const direction=Math.floor((streetTime+2.1)/26)%2?-1:1;
    crossingWalker.position.set(direction*(-7+14*progress),.49,47);
    crossingWalker.rotation.y=direction*Math.PI/2;
    for(const [i,leg] of crossingWalker.children.slice(3,5).entries()){
      leg.rotation.x=walkPhase.pedestrian?Math.sin(streetTime*12+i*Math.PI)*.5:0;
    }
    renderHuman(crossingWalker,dt);
  }
  renderCoast(sea,time/1000,position());
  safari.tick(playing?dt:0,position());
  for(const boat of sea.boats){
    boat.rider.visible=boat===active&&view!==3;
    if(boat.rider.visible){dress(boat.rider,Number($('character').value));renderHuman(boat.rider,dt,{seated:true});}
  }
  updateWildlife(playing?dt:0,position(),indoors||race);
  streetDogs.update(playing?dt:0,position(),indoors||race);
  tickCastle(playing?dt:0,time,position());
  patient.visible=job?.phase==='patient'||job?.phase==='board';
  parcel.visible=job?.phase==='loot';
  consolePad.material.emissiveIntensity=job?.phase==='console'?2:.5;
  const p=position();
  const angle=(hour-6)*Math.PI/12;
  const daylight=T.MathUtils.smoothstep(Math.sin(angle),-.17,.33);
  const solar=skyDome.material.uniforms.sunDir.value.set(Math.cos(angle),Math.sin(angle),-.24).normalize();
  skyDome.material.uniforms.moonDir.value.copy(solar).negate();
  skyDome.material.uniforms.day.value=daylight;
  skyDome.material.uniforms.cloudClock.value=hour*14;
  skyDome.material.uniforms.cloudCover.value=weather()==='Rain'?.86:weather()==='Overcast'?.65:weather()==='Fog'?.44:.14;
  skyDome.material.uniforms.haze.value=weather()==='Clear'?0:weather()==='Fog'?.9:.63;
  stars.material.opacity=(1-daylight)*(weather()==='Clear'?.82:.17);
  stars.visible=stars.material.opacity>.05;
  if(diving)scene.fog.color.setHex(0x275d6d);
  else scene.fog.color.setRGB(.055+daylight*.52,.077+daylight*.59,.13+daylight*.66);
  updateBeach(playing?dt:0,p);
  hemisphere.intensity=(.65+daylight*1.6)*(weather()==='Clear'?1:.79);
  scene.fog.near=weather()==='Fog'?32:75;
  scene.fog.far=diving?24:weather()==='Fog'?120:weather()==='Rain'?185:255;
  if(diving)scene.fog.near=1;
  $('weather-fx').hidden=weather()!=='Rain'||Boolean(indoors);
  sun.intensity=daylight*2.7;
  sun.color.setHex(0xffbd81).lerp(neutralSun,Math.min(1,Math.max(0,solar.y)*2.7));
  asphalt.roughness=.88-.4*pavementWetness;
  sun.target.position.set(p.x,0,p.z);
  sun.position.set(p.x+solar.x*82,Math.max(11,solar.y*82),p.z+solar.z*82);
  windowMaterial.emissive.setHex(daylight<.45?0x9d632a:0x121b20);
  lamps[0].material.emissiveIntensity=1+4*(1-daylight);
  const inDriverSeat=isRoadCar(active)&&!transfer;
  const actorPosition=inDriverSeat?driverSeat(active):player.position;
  avatar.visible=!scenicRide&&(Boolean(transfer)||inDriverSeat&&view!==3||!active&&(view!==3||paused||Boolean(equipped)));
  avatar.position.set(actorPosition.x,actorPosition.y,actorPosition.z);
  avatar.scale.y=T.MathUtils.lerp(avatar.scale.y,(inDriverSeat||transferPose?.seated) ? .82 : 1,1-Math.exp(-dt*15));
  avatar.rotation.y=inDriverSeat?active.heading:equipped&&!active&&!transfer?orbit:facing;
  const swimming=waterHere();
  avatar.rotation.x=T.MathUtils.lerp(avatar.rotation.x,swimming?.91:0,1-Math.exp(-dt*9));
  if(swimming)companion.visible=false;
  weaponMesh.visible=Boolean(equipped)&&!active&&!transfer;
  if(renderer.shadowMap.enabled&&avatar.visible)avatar.traverse(part=>{if(part.isMesh)part.castShadow=true;});
  if(avatar.visible)renderHuman(avatar,dt,{aim:home.climbing()|| (bout?bout.strike>0||nowDown('KeyF'):Boolean(equipped)&&!swimming&&!transfer&&!active),seated:inDriverSeat||Boolean(transferPose?.seated),swimming,air:!tower.inside(p)&&player.position.y>.8,talking:!$('conversation').hidden});
  for(const person of [companion,remoteAvatar,patient,staff,...locals.map(local=>local.model),...patrol.map(unit=>unit.mesh)]){
    if(person.visible&&Math.hypot(person.position.x-p.x,person.position.z-p.z)<55)renderHuman(person,dt);
  }
  headlight.intensity=active&&headlamps?9+28*(1-daylight):0;
  if(active){
    const x=Math.sin(active.heading),z=Math.cos(active.heading);
    headlight.position.set(p.x+x*1.65,p.y+.23,p.z+z*1.65);
    headlight.target.position.set(p.x+x*20,.25,p.z+z*20);
  }
  for(const car of [...cars,raceCar]){
    car.mesh.visible=car!==active||view!==3||isRoadCar(car);
    car.impact=Math.max(0,car.impact-dt);
    car.bounce*=Math.exp(-dt*8);
    const lift=Math.max(0,car.physics.position.y-car.rest);
    car.mesh.position.set(car.physics.position.x,lift+car.bounce,car.physics.position.z);
    if(car.rider){
      car.rider.visible=car===active;
      if(car.rider.visible)renderHuman(car.rider,dt,{seated:true});
    }
    if(car.robot?.enabled){
      const robot=car.robot;
      if(playing)robot.time+=dt*Math.abs(car.speed)*1.1;
      robot.limbs.forEach((limb,i)=>{
        limb.rotation.x=Math.sin(robot.time+i*Math.PI/2)*Math.min(.55,Math.abs(car.speed)*.055);
      });
    }
    if(car.mesh.userData.rotor&&playing)car.mesh.userData.rotor.rotation.y+=dt*(car===active?22:2);
    updateRoadLights(car,time,daylight);
    updateWorkEquipment(car,playing?dt:0,time);
    animateRoadCar(car.mesh,car.speed,car.steer,playing?dt:0);
    if(renderer.shadowMap.enabled&&car===active)car.mesh.traverse(part=>{if(part.isMesh)part.castShadow=true;});
    for(const {fork,wheel,rim,front} of car.wheels||[]){
      if(front)fork.rotation.y=-car.steer*.33;
      if(playing){wheel.rotateY(-car.speed*dt/car.wheelRadius);rim.quaternion.copy(wheel.quaternion);}
    }
    car.mesh.rotation.order='YXZ';
    car.mesh.rotation.y=car.heading;
    car.mesh.rotation.z=car===active?car.steer*Math.abs(car.speed)*(car.bike?.016:.004):0;
    const targetPitch=car.aircraft?car.flightPitch??0:T.MathUtils.clamp(-car.physics.velocity.y*.037,-.3,.32);
    car.pitch=T.MathUtils.lerp(car.pitch,car===active?targetPitch:0,1-Math.exp(-dt*8));
    car.mesh.rotation.x=car.pitch+car.bounce*.5;
  }
  utilityButton.hidden=paused||!active?.equipment||Boolean(active?.robot?.enabled);
  const workTool=active?.equipment;
  utilityButton.textContent=workTool?.type==='bucket'?
    (workTool.loaded?(distanceTo(aggregateDrop.x,aggregateDrop.z)<4.2?'Unload aggregate · K':'Loaded bucket · K'):
      distanceTo(aggregateBay.x,aggregateBay.z)<4.2?'Load aggregate · K':'Loader bucket · K'):
    workTool?.type==='spray'?(distanceTo(waterFill.x,waterFill.z)<4.2&&workTool.water<99?'Refill water · K':'Water '+Math.ceil(workTool.water)+'% · K'):'Water spray · K';
  transformButton.hidden=!active||Boolean(active.boat)||Boolean(active.aircraft)||Boolean(race)||paused;
  transformButton.textContent=active?.robot?.enabled?'Vehicle form · B':'Robot form · B';
  $('impact').style.opacity=String(Math.max(playerHit,active?.impact??0)*.9);
  const jumpHeight=diving?-2.6:Math.max(0,p.y-(active?.rest??.5));
  const faceView=view===2;
  const firstPerson=view===3;
  focus.set(p.x,(active?1.3:faceView?1.55:1.36)+jumpHeight,p.z);
  if(equipped&&!active&&!swimming&&!transfer){
    const yawX=Math.sin(orbit),yawZ=Math.cos(orbit);
    const aimY=(.42-pitch)*11-.94;
    focus.set(p.x,1.62+jumpHeight,p.z);
    delta.set(-yawX,.18,-yawZ).normalize();
    ray.set(focus,delta);
    ray.far=3.15;
    const obstruction=ray.intersectObjects(obstacles,false)[0];
    const range=obstruction?Math.max(.3,obstruction.distance-.22):3.15;
    eye.copy(focus).addScaledVector(delta,range);
    eye.x-=yawZ*.67;
    eye.z+=yawX*.67;
    focus.set(eye.x+yawX*16,eye.y+aimY,eye.z+yawZ*16);
  }else if(firstPerson&&!transfer){
    if(inDriverSeat){
      const cockpit=roadPosition(active,-.35,-.07,.84+jumpHeight);
      eye.set(cockpit.x,cockpit.y,cockpit.z);
    }else eye.set(p.x,(active?1.65:1.7)+jumpHeight,p.z);
    focus.set(eye.x+Math.sin(orbit)*15,eye.y+(pitch-.42)*8,eye.z+Math.cos(orbit)*15);
  }else{
    const reach=transfer?4.1:faceView?(active?7:2.7):(safari.inside(p)||tower.inside(p)||home.inHouse(p))?3.4:view===1?14:active?9.5:6.5;
    if(faceView){
      const heading=(active?.heading??facing)+.12;
      delta.set(Math.sin(heading),.12,Math.cos(heading)).normalize();
    }
    else delta.set(-Math.sin(orbit)*Math.cos(pitch),Math.sin(pitch),-Math.cos(orbit)*Math.cos(pitch));
    ray.set(focus,delta);
    ray.far=reach;
    const hit=ray.intersectObjects(obstacles,false)[0];
    eye.copy(focus).addScaledVector(delta,hit?Math.max(.34,hit.distance-.18):reach);
  }
  camera.position.lerp(eye,1-Math.exp(-dt*19));
  camera.lookAt(focus);
  if(time>=nextHud){
    nextHud=time+85;
    showCombatHud();
    if(race)showRaceHud();else if(job)showJobHud();else {
      updateMissions();
      if(jobNotice)$('route-status').textContent=jobResult;
    }
    $('open-jobs').hidden=Boolean(race);
    const nearby=!active&&nearestCar();
    const willowDoor=atWillowDoor();
    const homeDoor=!active&&home.atEntry(position());
    const homeAction=homePrompt();
    const towerDoor=!active&&tower.doorNear(position());
    const door=!active&&safari.doorNear(position());
    const lift=!active&&!tower.riding()&&tower.onDeck(position());
    const callLift=!active&&tower.canCall(position());
    $('mode').textContent=bout?('BOXING · '+Math.ceil(bout.time)+'s · HP '+Math.max(0,bout.health)+' / '+Math.max(0,bout.rivalHealth)+' · Stamina '+Math.floor(bout.stamina)+(bout.windup?' · GUARD!':'')):active?.aircraft?'FLIGHT · '+Math.round(position().y)+' m · W climb / Shift descend':transfer?(transferPose?.label||'Driver door'):active?.boat?'BOATING':swimming?'SWIMMING':active?.airborne?'AIRBORNE':race?'RACING':active?.bike?'RIDING':active?'DRIVING':'ON FOOT';
    $('speed').textContent=active?Math.round(Math.abs(active.speed)*(active.boat?1.94384:3.6))+(active.boat?' kn':' km/h')+' · '+((tripMeters.get(active)??0)/1000).toFixed(2)+' km'+(active.surface?' · '+active.surface:'')+(active.roadLights?' · Fuel '+Math.ceil(active.fuel)+'%':''):'';
    const entrance=venueDoor();
    $('action').hidden=paused||Boolean(transfer)||Boolean(active?.airborne)||(race?!race.finish:!active&&!nearby&&!door&&!towerDoor&&!homeDoor&&!willowDoor&&!entrance&&!bout);
    $('action').textContent=bout?'Leave ring · E':race?'Race again · R':active?.aircraft?'Leave aircraft · E':nearby?.aircraft?'Board aircraft · E':willowDoor?(willowDoorOpen?'Close Willowbend door · E':'Open Willowbend door · E'):homeDoor?(home.doorOpen()?'Close home door · E':'Open home door · E'):towerDoor?(tower.isOpen()?'Close tower door · E':'Open tower door · E'):entrance?(entrance.open?'Walk through doorway':'Open building door · E'):door?(safari.doorOpen()?'Close visitor center door · E':'Open visitor center door · E'):active?.boat?'Leave boat · E':nearby?.boat?'Board '+nearby.name+' · E':active?.bike?'Dismount · E':active?'Open door and exit · E':nearby?.bike?'Mount bike · E':'Open driver door · E';
    $('boost').textContent=active?.aircraft?'Descend / Brake':active?'Brake':'Sprint';
    $('jump').hidden=Boolean(active&&!active.aircraft);
    $('jump').textContent=active?.aircraft?'Climb':'Jump';
    $('jump').setAttribute('aria-label',active?.aircraft?'Climb':'Jump');
    $('condition').hidden=!active||Boolean(race);
    $('condition').textContent=active?'Condition '+active.condition+'%'+(active.airborne?' · Air '+active.airTime.toFixed(1)+' s':airNotice?' · Best air '+bestAir.toFixed(1)+' s':''):'';
    $('clock').textContent=String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.floor(hour%1*60)).padStart(2,'0');
    const venue=availableVenue();
    const atGate=!job&&!active&&!indoors&&distanceTo(circuitGate.x,circuitGate.z)<4;
    const jobPrompt=jobAction();
    const activity=activityAvailable();
    const sighting=safariSpot();
    $('team-tools').hidden=paused||Boolean(active);
    $('hold-partner').textContent=following?'Hold · Y':'Follow · Y';
    $('team-summary').textContent=teamNoticeTime?teamNotice:(partnerIndex()===null?looks[lead].name+' · Solo':looks[lead].name+' + '+looks[1-lead].name+' · '+bondName());
    const foundry=fuelPrompt()||foundryAction();
    const bus=scenicPrompt()||ferryPrompt()||metroPrompt()||busPrompt();
    const postcard=nearbyPostcard();
    const dog=nearbyStreetDog();
    const treasure=castleTreasure();
    const furnishing=residenceAction()||willowHomeAction();
    const outdoorActivity=furnishing?furnishing.label+' · F':treasure?'Open '+treasure.name+' chest · F':dog?'Pet '+dog.name+' · F':postcard?'Collect postcard · F':divePrompt()||golfPrompt()||leisurePrompt();
    $('venue').hidden=paused||!(outdoorActivity||bus||bout||foundry||atGate||race||jobPrompt||activity||sighting||lift||callLift||homeAction);
    $('venue').textContent=(jobPrompt?'':outdoorActivity)||bus|| (bout?'Hold guard · F':foundry|| (homeAction==='park'?'Save parked vehicle · F':homeAction==='shutter'?(home.garageOpen()?'Close garage · F':'Open garage · F'):homeAction==='rest'?'Rest and save · F':homeAction==='ladder'?(home.ladderPrompt(position())==='up'?'Climb to roof · F':'Climb down · F'):homeAction==='meal'?'Eat at home · F':homeAction==='shower'?'Use shower · F':homeAction==='tv'?'Switch TV · F':jobPrompt?stages[job.phase].action+' · F':lift?('Take lift to '+['lobby','floor 1','roof'][(tower.level()+1)%3]+' · F'):callLift?'Call lift · F':sighting?'Observe '+sighting.spec.name+' · F':activity?(indoors.kind==='boxing'?'Pair for boxing · F':indoors.kind==='showroom'?'Browse vehicles · F':'Shop or activities · F'):race?'Return to city · F':atGate?'Enter circuit · F':''));
    coop.publish({x:p.x,z:p.z,heading:active?.heading??facing,look:Number($('character').value),driving:Boolean(active)});
    const local=nearbyLocal();
    $('talk').hidden=paused||(!local&&!partnerNearby())||Boolean(active);
    $('talk').textContent=local?'Talk to '+local.name+' · G':'Talk to partner · G';
    $('conversation').hidden=paused||localTime>=lastTalk;
    $('waypoint-status').hidden=!waypoint||Boolean(indoors)||Boolean(race);
    $('waypoint-status').textContent=waypoint?waypoint.name+' · '+Math.round(distanceTo(waypoint.x,waypoint.z))+' m':'';
    drawMap();
  }
  marker.scale.setScalar(1+Math.sin(time/245)*.05);
  skyDome.position.copy(camera.position);
  stars.position.copy(camera.position);
  renderer.render(scene,camera);
  savePhotoFrame();
  requestAnimationFrame(frame);
}
if(renderer){
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.24;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:10,far:140});
  sun.shadow.bias=-.00016;
  sun.shadow.normalBias=.12;
  scene.add(sun.target);
  const reflection=new T.PMREMGenerator(renderer);
  const environment=new RoomEnvironment();
  scene.environment=reflection.fromScene(environment,.025).texture;
  scene.environmentIntensity=.65;
  reflection.dispose();
  environment.dispose();
  try{$('graphics').value=profileStorage.getItem('metroverse-graphics')||'performance';}catch{}
  $('graphics').onchange=()=>{
    resize();
    try{profileStorage.setItem('metroverse-graphics',$('graphics').value);}catch{}
  };
  resize();
  window.addEventListener('resize',resize);
  camera.position.set(0,4,4);
  $('start').disabled=false;
  setPaused(true);
  requestAnimationFrame(frame);
}
