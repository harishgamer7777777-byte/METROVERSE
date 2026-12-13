import * as T from 'three';
export const housePin={name:'HPX House & Garage',x:20,z:-48};
export const bay={x:24.5,z:-57};
export function buildHome(scene,solid,body,C,box,sign){
  const wood=0x876b5d,wall=0xa79886,roofColor=0x384a51;
  solid(20,1.7,-69,20,3.4,.35,wall);
  for(const x of [10,20,30])solid(x,1.7,-59.5,.4,3.4,19,wall);
  for(const [x,width] of [[11.75,3.5],[17.67,4.66],[20.95,1.9],[28.7,2.6]]){
    solid(x,1.7,-50,width,3.4,.36,wall);
  }
  solid(14.39,2.97,-50,1.83,.86,.36,wall);
  solid(24.5,3.03,-50,5.2,.74,.36,wall);
  const roof=box(scene,20,3.48,-59.5,21,.32,20.2,roofColor);
  const fascia=sign('HPX HOUSE',15,3.84,-49.74,0,8);
  box(scene,24.5,.04,-48,5.5,.035,7,0x697981);
  box(scene,24.5,.047,-57,4.6,.04,5.4,0x425951);
  for(const side of [-1,1])box(scene,24.5+side*2.25,.071,-57,.10,.015,5.45,0xe7c786);
  sign('GARAGE · F',24.5,3.84,-49.74,0,6);
  sign('REST · F',15.5,2.35,-68.77,0,5);
  solid(14.25,.37,-65.6,3.6,.74,3.4,wood);
  box(scene,14.25,.78,-65.6,3.4,.13,3.15,0xc8e0d8);
  box(scene,14.25,.87,-66.65,2.7,.17,.63,0xf4efdc);
  solid(17.5,.48,-55,2.6,.96,1.28,0x5a6b69);
  solid(12.9,.44,-57,2.77,.88,1.23,0x627b80);
  box(scene,15.2,.043,-59,7.7,.034,5.1,0x567875);
  const panel=box(scene,14.4,1.23,-50,1.79,2.46,.15,0x4d696e);
  const panelBody=body(14.4,1.23,-50,new C.Box(new C.Vec3(.895,1.23,.075)));
  const shutter=box(scene,24.5,1.4,-50,5.05,2.8,.19,0x647982);
  const shutterBody=body(24.5,1.4,-50,new C.Box(new C.Vec3(2.525,1.4,.095)));
  const slats=[];
  for(let y=.23;y<2.8;y+=.31)slats.push({y,mesh:box(scene,24.5,y,-49.894,5.05,.035,.025,0x324d59)});
  let entry=false,garage=false;
  const inHouse=p=>p.x>10.35&&p.x<29.65&&p.z>-68.8&&p.z<-50.15;
  const atEntry=p=>Math.abs(p.x-14.4)<1.45&&Math.abs(p.z+50)<2.6;
  const atGarage=p=>Math.abs(p.x-24.5)<3.55&&Math.abs(p.z+50)<4.2;
  const parked=p=>Math.abs(p.x-bay.x)<1.9&&Math.abs(p.z-bay.z)<2.2;
  const atBed=p=>p.x<19&&Math.hypot(p.x-14.25,p.z+63)<2.65;
  function tick(dt,p){
    const step=1-Math.exp(-dt*8);
    panel.position.x=T.MathUtils.lerp(panel.position.x,entry?12.48:14.4,step);
    panelBody.position.x=panel.position.x;
    panelBody.aabbNeedsUpdate=true;
    shutter.position.y=T.MathUtils.lerp(shutter.position.y,garage?4.47:1.4,step);
    shutterBody.position.y=shutter.position.y;
    shutterBody.aabbNeedsUpdate=true;
    for(const {y,mesh} of slats)mesh.position.y=y+shutter.position.y-1.4;
    fascia.visible=roof.visible=!inHouse(p);
    return Math.abs(panel.position.x-(entry?12.48:14.4))>.001||
      Math.abs(shutter.position.y-(garage?4.47:1.4))>.001;
  }
  function toggleEntry(p){
    if(entry&&Math.abs(p.z+50)<.68)return;
    entry=!entry;
  }
  function toggleGarage(p){
    if(garage&&Math.abs(p.z+50)<2.15)return;
    garage=!garage;
  }
  return {inHouse,atEntry,atGarage,parked,atBed,tick,toggleEntry,toggleGarage,doorOpen:()=>entry,garageOpen:()=>garage};
}
