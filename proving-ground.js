import * as T from 'three';
export const proving={left:-96,right:96,north:-388,south:-149};
export const provingLocations=[
  {name:'North Proving Grounds',x:0,z:-153},
  {name:'Velocity Straight',x:0,z:-338},
  {name:'Skid Circle',x:48,z:-266},
  {name:'Launch Alley',x:-47,z:-250}
];
export function inProving(x,z){
  return x>proving.left&&x<proving.right&&z>proving.north&&z<proving.south;
}
export function buildProving(scene,solid,body,C,box,sign){
  const asphalt=0x39454d,paint=0xe7ddbe,grass=0x577262,rail=0x738499;
  solid(0,-.27,-268.5,192,.54,239,grass);
  solid(0,.7,-388,192,1.4,.8,rail);
  for(const x of [-96,96])solid(x,.7,-268.5,.8,1.4,239,rail);
  for(const x of [-52.5,52.5])solid(x,.7,-150,87,1.4,.8,rail);
  box(scene,0,.017,-266,17,.038,234,asphalt);
  box(scene,0,.019,-272,153,.04,13,asphalt);
  box(scene,-47,.021,-254,15,.04,96,asphalt);
  const pad=new T.Mesh(new T.CircleGeometry(31,64),new T.MeshStandardMaterial({color:asphalt,roughness:.9}));
  pad.rotation.x=-Math.PI/2;
  pad.position.set(48,.043,-266);
  scene.add(pad);
  for(const [r,color] of [[29,paint],[22,0xd89b50],[10,paint]]){
    const ring=new T.Mesh(new T.RingGeometry(r-.095,r+.095,64),new T.MeshStandardMaterial({color,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(48,.052,-266);
    scene.add(ring);
  }
  for(let z=-158;z>-380;z-=6)box(scene,0,.048,z,.15,.018,2.65,paint);
  for(const x of [-7.7,7.7])box(scene,x,.045,-266,.12,.02,230,paint);
  for(let x=-7.5,i=0;i<10;i++,x+=1.5)box(scene,x,.052,-338,1.45,.024,1.55,i%2?0xf1eee4:0x222b31);
  for(const [i,z] of [-238,-277].entries()){
    const x=-47,length=i?14:11,angle=i?.26:.19;
    const side=i?1:-1;
    const y=Math.sin(angle)*length/2-.23;
    const ramp=box(scene,x,y,z,7.8,.36,length,0x627882);
    ramp.rotation.x=side*angle;
    const collider=body(x,y,z,new C.Box(new C.Vec3(3.9,.18,length/2)));
    collider.quaternion.setFromEuler(side*angle,0,0);
    collider.aabbNeedsUpdate=true;
    for(const dx of [-3.55,3.55]){
      const edge=box(scene,x+dx,y+.2,z,.22,.042,length,0xeea65c);
      edge.rotation.x=side*angle;
    }
  }
  sign('HPX PROVING GROUNDS',0,4.6,-159,0,13);
  sign('VELOCITY STRAIGHT',0,4.2,-344,0,10);
  sign('SKID CIRCLE',54,3,-232,0,8);
  sign('LAUNCH ALLEY',-47,3,-215,0,8);
  for(const x of [-8.5,8.5])box(scene,x,1.8,-344,.19,3.6,.2,rail);
}
