import * as T from 'three';

const surfaces=new Map();
function mat(color,roughness=.7,metalness=0){
  const key=[color,roughness,metalness].join('/');
  if(!surfaces.has(key))surfaces.set(key,new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide}));
  return surfaces.get(key);
}
const smooth=new T.SphereGeometry(1,14,10);
const fine=new T.SphereGeometry(1,22,16);
const tireGeo=new T.CylinderGeometry(.345,.345,.245,26);
const wheelGeo=new T.CylinderGeometry(.252,.252,.254,18);
const unit=new T.BoxGeometry(1,1,1);
function shape(parent,geometry,surface,x,y,z,sx=1,sy=1,sz=1){
  const item=new T.Mesh(geometry,surface);
  item.position.set(x,y,z);
  item.scale.set(sx,sy,sz);
  parent.add(item);
  return item;
}
function oval(parent,surface,x,y,z,sx,sy,sz,geometry=smooth){
  return shape(parent,geometry,surface,x,y,z,sx,sy,sz);
}
function pivot(parent,x,y,z){
  const joint=new T.Group();
  joint.position.set(x,y,z);
  parent.add(joint);
  return joint;
}
const actors=new WeakMap();
const collarGeometry=new T.TorusGeometry(1,.10,5,20);
function torsoGeometry(){
  const profile=[[.27,.138,.094],[.33,.166,.104],[.47,.186,.117],[.57,.212,.127],[.65,.242,.129],[.705,.229,.113],[.753,.156,.083],[.785,.079,.066]];
  const positions=[],indices=[],segments=20;
  for(const [y,width,depth] of profile)for(let i=0;i<segments;i++){
    const angle=Math.PI*2*i/segments;
    positions.push(Math.cos(angle)*width,y,Math.sin(angle)*depth);
  }
  for(let row=0;row<profile.length-1;row++)for(let i=0;i<segments;i++){
    const a=row*segments+i,b=row*segments+(i+1)%segments;
    indices.push(a,a+segments,b,b,a+segments,b+segments);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const shirtGeometry=torsoGeometry();
const eyes=mat(0xf2eee6,.48),pupil=mat(0x272631,.4),pants=mat(0x303f56,.86),shoes=mat(0x1a2029);

export function renderHuman(actor,dt,pose={}){
  let model=actors.get(actor);
  if(!model){
    const borrowed=actor.children.find(child=>child.name==='MetroHumanRig');
    if(borrowed)actor.remove(borrowed);
    const rig=new T.Group();
    rig.name='MetroHumanRig';
    const initial=mat(0x829790);
    const shirt=shape(rig,shirtGeometry,initial,0,0,0);
    const collar=shape(rig,collarGeometry,initial,0,.779,.008,.08,.07,.07);
    collar.rotation.x=Math.PI/2;
    const hips=oval(rig,pants,0,.32,-.006,.173,.124,.096);
    const neck=oval(rig,initial,0,.829,0,.065,.126,.066);
    const head=pivot(rig,0,1.044,.008);
    const skull=oval(head,initial,0,.022,0,.118,.169,.111,fine);
    const jaw=oval(head,initial,0,-.067,.024,.096,.076,.092,fine);
    const hair=oval(head,initial,0,.095,-.023,.123,.112,.109,fine);
    const nose=oval(head,initial,0,-.009,.109,.022,.032,.032,fine);
    const lips=oval(head,mat(0x895550),0,-.053,.119,.032,.009,.012);
    const skin=[neck,skull,jaw,nose];
    const brow=[],tufts=[],irises=[];
    const rearHair=oval(head,initial,0,-.047,-.084,.119,.159,.078,fine);
    const braid=oval(head,initial,.068,-.166,-.119,.038,.16,.045,fine);
    const legs=[],arms=[];
    for(const side of [-1,1]){
      skin.push(oval(head,initial,side*.117,-.005,-.001,.023,.045,.027));
      oval(head,eyes,side*.042,.029,.1,.027,.013,.018);
      irises.push(oval(head,pupil,side*.042,.029,.116,.011,.011,.006));
      brow.push(oval(head,initial,side*.042,.055,.106,.026,.006,.01));
      tufts.push(oval(head,initial,side*.077,.105,.051,.05,.069,.063));
      const hip=pivot(rig,side*.101,.282,-.004);
      oval(hip,pants,0,-.137,0,.077,.2,.071);
      const knee=pivot(hip,0,-.337,0);
      oval(knee,pants,0,-.128,0,.059,.17,.056);
      oval(knee,shoes,0,-.29,.041,.059,.048,.114);
      const shoulder=pivot(rig,side*.237,.689,0);
      const upper=oval(shoulder,initial,side*.012,-.12,0,.068,.173,.061);
      const elbow=pivot(shoulder,side*.026,-.254,0);
      skin.push(oval(elbow,initial,0,-.09,0,.046,.126,.048));
      skin.push(oval(elbow,initial,0,-.212,.011,.036,.06,.027));
      for(let finger=0;finger<4;finger++){
        skin.push(oval(elbow,initial,(finger-1.5)*.014,-.25,.018,.009,.025,.009));
      }
      skin.push(oval(elbow,initial,-side*.031,-.218,.028,.011,.023,.013));
      shoulder.rotation.z=side*.12;
      arms.push({shoulder,elbow,upper});
      legs.push({hip,knee});
    }
    for(const old of actor.children.slice(0,8))old.visible=false;
    actor.add(rig);
    model={rig,shirt,collar,hips,head,hair,brow,tufts,skin,arms,legs,lips,skull,jaw,nose,irises,rearHair,braid,clock:0};
    actors.set(actor,model);
  }
  const old=actor.children;
  const skin=old[1].material.color.getHex();
  const shirt=mat(old[0].material.color.getHex(),.85);
  const hair=mat(old[2].material.color.getHex(),.81);
  model.shirt.material=shirt;
  const collarColor=old[0].material.color.clone().multiplyScalar(.53).getHex();
  model.collar.material=mat(collarColor,.86);
  model.hair.material=hair;
  model.rearHair.material=model.braid.material=hair;
  const look=actor.userData.appearance??{};
  const signature=[look.face,look.build,look.height,look.haircut,look.eyes,look.shape].join('/');
  if(model.appearance!==signature){
    model.appearance=signature;
    const shapeId=look.shape??0,face=look.face??1,build=look.build??1;
    model.rig.scale.set(build,look.height??1,.92+(build-1)*.40);
    model.head.scale.set(face/build,1+(shapeId%4-1.5)*.035,1+(shapeId%3-1)*.07);
    model.jaw.scale.set(.093+(shapeId%5)*.006,.071+(shapeId%3)*.008,.091);
    model.nose.scale.set(.019+(shapeId%4)*.003,.028+(shapeId%5)*.003,.028+(shapeId%3)*.006);
    model.hair.scale.y=look.haircut==='crop'?.078:look.haircut==='swept'?.133:.108;
    model.rearHair.visible=['long','bob','braid'].includes(look.haircut);
    model.rearHair.scale.y=look.haircut==='long'?.177:look.haircut==='bob'?.117:.106;
    model.braid.visible=look.haircut==='braid';
    for(const [index,iris] of model.irises.entries()){
      iris.material=look.eyes?mat(look.eyes,.41):pupil;
      iris.position.x=(index?1:-1)*(.039+(shapeId%6)*.0017);
    }
    model.lips.scale.x=.027+(shapeId%5)*.003;
  }
  for(const mesh of [...model.brow,...model.tufts])mesh.material=hair;
  for(const mesh of model.skin)mesh.material=mat(skin,.76);
  model.clock+=dt;
  const blend=1-Math.exp(-dt*15);
  const target=(object,key,value)=>object.rotation[key]=T.MathUtils.lerp(object.rotation[key],value,blend);
  for(const [i,leg] of model.legs.entries()){
    const stride=old[3+i].rotation.x;
    const swimBeat=pose.swimming?Math.sin(model.clock*5+i*Math.PI):0;
    const lift=pose.air?.48:0;
    target(leg.hip,'x',pose.swimming?swimBeat*.23:pose.seated?-1.12:pose.air?-.26:stride*.7);
    target(leg.knee,'x',pose.seated?1.08:Math.max(0,stride)*.79+lift);
    const arm=model.arms[i];
    arm.upper.material=shirt;
    target(arm.shoulder,'x',pose.swimming?-1.12+swimBeat*.86:pose.aim||pose.seated?-1.13:-stride*.55);
    target(arm.elbow,'x',pose.swimming?-.47:pose.aim?-.28:pose.seated?-.57:-.09-Math.abs(stride)*.31);
  }
  model.rig.position.y=pose.seated?.12:-.06+Math.sin(model.clock*2.3)*.008;
  target(model.head,'y',pose.aim?0:Math.sin(model.clock*.71)*.09);
  model.lips.scale.y=.008+(pose.talking?Math.abs(Math.sin(model.clock*17))*.007:0);
}

// A loft through transverse sections keeps the panels continuous at the bonnet,
// doors, and bumpers without exposing a physics collider as render geometry.
function loft(rows,skip=()=>false,cap=true){
  const vertices=[],faces=[];
  for(const [z,w,bottom,shoulder,crown] of rows){
    vertices.push(-w*.83,bottom,z,-w,shoulder,z,-w*.76,crown,z,
      w*.76,crown,z,w,shoulder,z,w*.83,bottom,z);
  }
  for(let section=0;section<rows.length-1;section++)for(let side=0;side<6;side++){
    if(skip(section,side))continue;
    const a=section*6+side,b=section*6+(side+1)%6;
    faces.push(a,b,b+6,a,b+6,a+6);
  }
  for(let i=1;cap&&i<5;i++){
    const end=(rows.length-1)*6;
    faces.push(0,i+1,i,end,end+i,end+i+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
const shells=new Map();
const tread=mat(0x161a1d,.94),rim=mat(0xb3bbc5,.29,.78),dark=mat(0x131e2a,.41,.14);
const clear=mat(0x274458,.22,.32),trim=mat(0x22303a,.47,.42);
const lamp=new T.MeshStandardMaterial({color:0xe6f5ff,emissive:0x93b7cc,emissiveIntensity:.5});
const red=new T.MeshStandardMaterial({color:0xe8464a,emissive:0x8f101c,emissiveIntensity:.65});
function shell(variant){
  const type=variant||'sedan';
  if(!shells.has(type)){
    const sport=type==='coupe',high=type==='utility'||type==='pickup'||type==='van';
    const belt=high?.76:sport?.6:.67;
    const roof=type==='van'?1.47:high?1.34:sport?1.02:1.15;
    const deck=type==='pickup'?-1.27:high?-1.35:-1.13;
    const hullRows=[[-1.87,.71,.25,.42,belt-.11],[-1.64,.88,.25,.54,belt],
      [-1.13,.96,.24,.51,belt+.012],[-.42,.94,.25,.54,belt],
      [.53,.92,.25,.56,belt],[1.16,.94,.25,.52,belt-.025],
      [1.63,.86,.23,.43,belt-.09],[1.88,.68,.28,.38,belt-.15]];
    const hull=loft(hullRows,(section,side)=>section===3&&side<2);
    const door=loft(hullRows.slice(3,5),(_section,side)=>side>1,false).translate(.94,0,-.53);
    const canopyRows=[[deck,.77,belt-.02,belt+.028,belt+.07],[-.72,.755,belt,roof-.15,roof-.08],
      [-.43,.73,belt,roof-.06,roof],[.27,.705,belt,roof-.065,roof-.017],
      [.52,.73,belt,roof-.14,roof-.07],[.85,.73,belt-.04,belt+.05,belt+.08]];
    const canopy=loft(canopyRows,(section,side)=>(section===2||section===3)&&side<2);
    const window=loft(canopyRows.slice(2,5),(_section,side)=>side>1,false).translate(.94,0,-.53);
    const top=loft([[-.65,.625,roof-.104,roof-.084,roof-.07],[-.41,.65,roof-.06,roof-.018,roof+.008],
      [.24,.63,roof-.076,roof-.026,roof-.01],[.43,.60,roof-.10,roof-.087,roof-.067]]);
    shells.set(type,{hull,canopy,top,belt,roof,door,window});
  }
  return shells.get(type);
}
const wheelsByCar=new WeakMap(),doorsByCar=new WeakMap();
const driverGlass=new T.MeshPhysicalMaterial({color:0x334d5d,roughness:.19,transparent:true,opacity:.43,side:T.DoubleSide,depthWrite:false});
const upholstery=mat(0x46505a,.72);
const steeringWheel=new T.TorusGeometry(.128,.022,8,24);
export function createRoadCar(color,variant){
  const mesh=new T.Group(),finish=mat(color,.25,.48),form=shell(variant);
  shape(mesh,form.hull,finish,0,0,0);
  shape(mesh,form.canopy,driverGlass,0,0,0);
  shape(mesh,form.top,finish,0,0,0);
  shape(mesh,unit,upholstery,0,.36,-.17,1.44,.08,.96);
  for(const side of [-1,1]){
    oval(mesh,upholstery,side*.32,.43,-.22,.24,.11,.27);
    oval(mesh,upholstery,side*.32,.65,-.46,.24,.29,.095);
  }
  const wheel=shape(mesh,steeringWheel,trim,-.32,.77,.38);
  wheel.rotation.x=-.25;
  shape(mesh,unit,dark,0,.64,.49,1.31,.15,.21);
  const hinge=pivot(mesh,-.94,0,.53);
  shape(hinge,form.door,finish,0,0,0);
  shape(hinge,form.window,driverGlass,0,0,0);
  shape(hinge,unit,trim,-.015,form.belt-.039,-.78,.04,.035,.16);
  doorsByCar.set(mesh,hinge);
  shape(mesh,unit,dark,0,.385,1.866,.91,.17,.036);
  shape(mesh,unit,trim,0,.245,1.72,1.43,.09,.23);
  shape(mesh,unit,trim,0,.24,-1.68,1.44,.10,.21);
  shape(mesh,unit,mat(0xc3d1d1),0,.355,-1.867,.33,.105,.025);
  const wheels=[];
  for(const side of [-1,1]){
    oval(mesh,lamp,side*.65,.475,1.778,.222,.061,.066);
    oval(mesh,red,side*.64,form.belt-.131,-1.775,.216,.052,.065);
    oval(mesh,finish,side*.825,form.belt+.12,.46,.112,.062,.124);
    if(side>0)shape(mesh,unit,trim,side*.893,form.belt-.065,-.23,.02,.025,.14);
    for(const axle of [-1.11,1.11]){
      const steer=pivot(mesh,side*.842,.35,axle);
      const hub=pivot(steer,0,0,0);
      shape(hub,tireGeo,tread,0,0,0).rotation.z=Math.PI/2;
      shape(hub,wheelGeo,rim,0,0,0).rotation.z=Math.PI/2;
      for(let spoke=0;spoke<5;spoke++){
        const angle=spoke*Math.PI*.4;
        const beam=shape(hub,unit,dark,side*.133,Math.cos(angle)*.125,Math.sin(angle)*.125,.012,.19,.035);
        beam.rotation.x=angle;
      }
      wheels.push({steer,hub,front:axle>0});
    }
  }
  wheelsByCar.set(mesh,wheels);
  return mesh;
}
export function animateRoadCar(mesh,speed,steering,dt){
  for(const wheel of wheelsByCar.get(mesh)||[]){
    wheel.hub.rotation.x=(wheel.hub.rotation.x+speed*dt/.345)%(Math.PI*2);
    if(wheel.front)wheel.steer.rotation.y=-steering*.44;
  }
}

export function turnDriverDoor(mesh,angle){
  const joint=doorsByCar.get(mesh);
  if(joint)joint.rotation.y=angle;
}
