import * as T from 'three';
export const hillHomeOffset={x:640,y:5.4,z:-54};
export const housePin={name:'HPX Hilltop Home & Garage',x:654.4,z:-101.5};
export const bay={x:664.5,z:-111};
export function buildHome(scene,placeSolid,placeBody,C,placeBox,placeSign){
  const {x:dx,y:dy,z:dz}=hillHomeOffset;
  const solid=(x,y,z,...rest)=>placeSolid(x+dx,y+dy,z+dz,...rest);
  const body=(x,y,z,...rest)=>placeBody(x+dx,y+dy,z+dz,...rest);
  const box=(parent,x,y,z,...rest)=>placeBox(parent,x+dx,y+dy,z+dz,...rest);
  const sign=(label,x,y,z,...rest)=>placeSign(label,x+dx,y+dy,z+dz,...rest);
  placeSolid(660,2.58,-120.75,28,5.64,34.5,0x677e62);
  const run=26,angle=Math.atan2(dy,run),length=Math.hypot(run,dy);
  const drive=placeBox(scene,664.5,dy/2-.15,-90.5,9.4,.26,length,0x5a6467);
  drive.rotation.x=angle;
  const approach=placeBody(664.5,dy/2-.15,-90.5,new C.Box(new C.Vec3(4.7,.13,length/2)));
  approach.quaternion.setFromEuler(angle,0,0);
  approach.aabbNeedsUpdate=true;
  for(const x of [646.3,673.7])placeSolid(x,dy+.44,-120.75,.27,.88,34,0x53666c);
  placeSolid(660,dy+.44,-137.7,27.5,.88,.27,0x53666c);
  placeSign('HPX HILLTOP HOME',659.2,2.3,-78,0,9);
  function groundAt(x,z){
    if(x>646&&x<674&&z>-138&&z<-103.5)return dy;
    if(Math.abs(x-664.5)<4.7&&z>=-103.5&&z<=-77.5)return Math.max(0,(-77.5-z)/26*dy);
    return 0;
  }
  const wood=0x876b5d,wall=0xa79886,roofColor=0x384a51;
  solid(12,1.7,-69,4,3.4,.35,wall);
  solid(23.7,1.7,-69,12.6,3.4,.35,wall);
  solid(15.7,3.05,-69,3.2,.7,.35,wall);
  solid(20,1.7,-82,20,3.4,.35,wall);
  for(const x of [10,30])solid(x,1.7,-75.5,.4,3.4,13,wall);
  const annexRoof=box(scene,20,3.55,-75.5,21,.37,13.6,roofColor);
  body(20,3.55,-75.5,new C.Box(new C.Vec3(10.5,.185,6.8)));
  for(const x of [18.4,19.6])box(scene,x,1.99,-82.63,.10,4.27,.11,0x65757a);
  for(let y=.28;y<4.05;y+=.29)box(scene,19,y,-82.63,1.18,.069,.12,0xacb7b7);
  for(const x of [10,30])solid(x,4.15,-75.5,.20,.83,13.0,0x7d8c88);
  for(const [x,width] of [[14,8],[25.4,9.2]])solid(x,4.15,-82.12,width,.83,.20,0x7d8c88);
  for(const x of [14.3,24.3]){
    solid(x,4.0,-71.5,3.1,.46,.61,0x687a75);
    box(scene,x,4.27,-71.8,3.1,.43,.12,0x687a75);
  }
  sign('ROOF LADDER · F',20.6,2.34,-82.77,Math.PI,4.6);
  const bottom={x:19+dx,y:dy+.49,z:-82.89+dz};
  const top={x:19+dx,y:dy+4.224,z:-81.55+dz};
  let climb=null;
  function ladderPrompt(p){
    if(climb)return '';
    if(Math.abs(p.x-top.x)>1.56||Math.abs(p.z-top.z)>2.45)return '';
    if(Math.abs(p.y-top.y)<.68)return 'down';
    if(Math.abs(p.y-bottom.y)<.68&&Math.abs(p.z-bottom.z)<1.35)return 'up';
    return '';
  }
  function startClimb(p){
    const route=ladderPrompt(p);
    if(!route)return false;
    climb={from:{x:p.x,y:p.y,z:p.z},down:route==='down',time:0};
    return true;
  }
  function climbStep(dt,player){
    if(!climb)return;
    climb.time=Math.min(3.1,climb.time+dt);
    const q=climb.time/3.1,from=climb.from,target=climb.down?bottom:top;
    const vertical=climb.down?T.MathUtils.clamp((q-.20)/.80,0,1):Math.min(1,q/.8);
    const horizontal=climb.down?Math.min(1,q/.2):T.MathUtils.clamp((q-.80)/.20,0,1);
    player.position.set(T.MathUtils.lerp(from.x,target.x,q),
      T.MathUtils.lerp(from.y,target.y,vertical),T.MathUtils.lerp(from.z,target.z,horizontal));
    player.velocity.setZero();
    player.aabbNeedsUpdate=true;
    if(q===1)climb=null;
  }
  box(scene,20,.025,-75.5,19.5,.04,12.5,0x9da49a);
  for(const z of [-79.8,-76.7,-73.6]){
    solid(28.2,.48,z,2.45,.96,2.6,0x70776c);
    box(scene,28.2,1.01,z,2.62,.13,2.72,0xaaa493);
  }
  box(scene,28.2,1.095,-76.7,1.03,.09,.82,0x5b747a);
  box(scene,28.95,1.26,-76.7,.10,.34,.11,0xaeb8b2);
  solid(28.25,.96,-71.05,2.08,1.92,1.67,0x9ba9a9);
  box(scene,27.17,1.2,-70.9,.075,.55,.09,0x384b55);
  solid(22,.65,-73.8,3.32,.12,2.22,0x936e53);
  for(const x of [20.65,23.35])for(const z of [-74.65,-72.95])
    box(scene,x,.33,z,.13,.66,.13,0x463b35);
  for(const z of [-75.55,-72.03])for(const x of [21,23]){
    solid(x,.24,z,.76,.48,.75,0x696457);
    box(scene,x,.63,z+(z<-74?-.29:.29),.71,.43,.13,0x696457);
  }
  box(scene,15.2,.06,-76.8,7.9,.045,5.1,0x466e6d);
  solid(14.1,.38,-78.7,5.1,.76,1.54,0x657b77);
  box(scene,14.1,.93,-79.27,5.03,.51,.37,0x557374);
  solid(15.55,.27,-76.5,3.28,.54,1.4,0x8f7158);
  box(scene,15.55,1.13,-73,3.65,1.56,.14,0x202933);
  const tvFace=new T.Mesh(new T.PlaneGeometry(3.36,1.31),new T.MeshBasicMaterial({color:0x739dae}));
  tvFace.position.set(15.55+dx,1.13+dy,-73.079+dz);
  tvFace.rotation.y=Math.PI;
  tvFace.visible=false;
  scene.add(tvFace);
  const tvText=sign('HPX NEWS',15.55,1.1,-73.085,Math.PI,2.6);
  tvText.visible=false;
  box(scene,11.24,.06,-74.2,1.84,.1,2.05,0x99b2b3);
  box(scene,10.4,1.08,-74.2,.14,2.01,2.04,0x6d9498);
  box(scene,11.26,1.08,-73.23,1.80,2.01,.12,0x72979b);
  box(scene,10.52,1.83,-74.4,.27,.10,.21,0xbacbc7);
  box(scene,10.52,.95,-74.3,.12,.14,.31,0xbacbc7);
  solid(15.55,.32,-73,4.12,.64,.76,0x555d61);
  solid(10.95,.95,-71.1,1.33,1.9,1.75,0xa08a71);
  for(const [x,z] of [[11.1,-81.1],[25.1,-80.9],[25.7,-71.0]]){
    box(scene,x,.29,z,.61,.58,.62,0x9a7864);
    const plant=new T.Mesh(new T.IcosahedronGeometry(.43,1),new T.MeshStandardMaterial({color:0x567955}));
    plant.position.set(x+dx,.87+dy,z+dz);
    scene.add(plant);
  }
  for(const [x,z] of [[15.5,-76.9],[23.95,-74.0],[28.1,-77.1]]){
    box(scene,x,3.32,z,.72,.12,.72,0xe7d9b0,0xc6a46e);
  }
  sign('LOUNGE',13.5,2.73,-81.8,0,5);
  sign('KITCHEN & DINING',25.2,2.72,-81.8,0,6);
  for(const x of [10,20,30])solid(x,1.7,-59.5,.4,3.4,19,wall);
  for(const [x,width] of [[11.75,3.5],[17.67,4.66],[20.95,1.9],[28.7,2.6]]){
    solid(x,1.7,-50,width,3.4,.36,wall);
  }
  solid(14.39,2.97,-50,1.83,.86,.36,wall);
  solid(24.5,3.03,-50,5.2,.74,.36,wall);
  const roof=box(scene,20,3.48,-59.5,21,.32,20.2,roofColor);
  const fascia=sign('HILLTOP HOME',15,3.84,-49.74,0,8);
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
  const inHouse=p=>p.x>10.35+dx&&p.x<29.65+dx&&p.z>-81.8+dz&&p.z<-50.15+dz;
  const atEntry=p=>Math.abs(p.x-14.4-dx)<1.45&&Math.abs(p.z+50-dz)<2.6&&p.y>dy-1;
  const atGarage=p=>Math.abs(p.x-24.5-dx)<3.55&&Math.abs(p.z+50-dz)<4.2&&p.y>dy-1.5;
  const parked=p=>Math.abs(p.x-bay.x)<1.9&&Math.abs(p.z-bay.z)<2.2;
  const atBed=p=>p.x<19+dx&&Math.hypot(p.x-14.25-dx,p.z+63-dz)<2.65;
  function tick(dt,p){
    const step=1-Math.exp(-dt*8);
    panel.position.x=T.MathUtils.lerp(panel.position.x,entry?dx+12.48:dx+14.4,step);
    panelBody.position.x=panel.position.x;
    panelBody.aabbNeedsUpdate=true;
    shutter.position.y=T.MathUtils.lerp(shutter.position.y,garage?dy+4.47:dy+1.4,step);
    shutterBody.position.y=shutter.position.y;
    shutterBody.aabbNeedsUpdate=true;
    for(const {y,mesh} of slats)mesh.position.y=y+shutter.position.y-1.4;
    fascia.visible=roof.visible=annexRoof.visible=!(inHouse(p)&&p.y<dy+3.7);
    return Math.abs(panel.position.x-(entry?dx+12.48:dx+14.4))>.001||
      Math.abs(shutter.position.y-(garage?dy+4.47:dy+1.4))>.001;
  }
  function toggleEntry(p){
    if(entry&&Math.abs(p.z+50-dz)<.68)return;
    entry=!entry;
  }
  function toggleGarage(p){
    if(garage&&Math.abs(p.z+50-dz)<2.15)return;
    garage=!garage;
  }
  const serviceAt=(p,x,z)=>inHouse(p)&&Math.hypot(p.x-(x+dx),p.z-(z+dz))<1.5;
  function toggleTV(){tvFace.visible=tvText.visible=!tvFace.visible;return tvFace.visible;}
  return {ladderPrompt,startClimb,climbStep,climbing:()=>Boolean(climb),cancelClimb:()=>{climb=null;},atKitchen:p=>serviceAt(p,26.2,-76.7),atTV:p=>serviceAt(p,16.5,-74.4),atShower:p=>serviceAt(p,11.65,-74.35),toggleTV,groundAt,inHouse,atEntry,atGarage,parked,atBed,tick,toggleEntry,toggleGarage,doorOpen:()=>entry,garageOpen:()=>garage};
}
