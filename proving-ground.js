import * as T from 'three';
export const proving={left:-338,right:96,north:-388,south:-149};
export const driftPad={name:'Foundry Drift Arena',x:-287,z:-184,radius:30};
export const rampPark={name:'Foundry 36-Ramp Park',x:-217,z:-214};
export const provingLocations=[
  {name:'North Proving Grounds',x:0,z:-153},
  {name:'Velocity Straight',x:0,z:-338},
  {name:'Skid Circle',x:48,z:-266},
  {name:'Launch Alley',x:-47,z:-250},
  {name:'Foundry Container Skyway',x:-73,z:-257},
  {name:'Foundry Mega Ramp',x:72,z:-366},
  rampPark,driftPad
];
export function inProving(x,z){
  return x>proving.left&&x<proving.right&&z>proving.north&&z<proving.south;
}
export function buildContainerSkyway(scene,solid,body,C,box,sign){
  const asphalt=0x404e57, deck=0x768a90, orange=0xffaa50;
  const slope=(x,start,end,low,high,width)=>{
    const length=Math.hypot(end-start,high-low);
    const angle=Math.atan2(high-low,start-end);
    const y=(high+low)/2-.16,z=(start+end)/2;
    const mesh=box(scene,x,y,z,width,.32,length,deck);
    mesh.rotation.x=angle;
    const collider=body(x,y,z,new C.Box(new C.Vec3(width/2,.16,length/2)));
    collider.quaternion.setFromEuler(angle,0,0);
    collider.aabbNeedsUpdate=true;
    for(const side of [-1,1]){
      const stripe=box(scene,x+side*(width/2-.27),y+.18,z,.22,.04,length,orange);
      stripe.rotation.x=angle;
    }
  };
  const x=-73;
  box(scene,x,.045,-250,13,.075,100,asphalt);
  slope(x,-266,-292,0,5.9,11);
  const platforms=[
    {start:-292,end:-306,height:5.9,color:0xa95848},
    {start:-310,end:-324,height:5.05,color:0x4c8294},
    {start:-329,end:-343,height:4.18,color:0xb78548},
    {start:-349,end:-364,height:3.28,color:0x558574}
  ];
  for(const [index,{start,end,height,color}] of platforms.entries()){
    const z=(start+end)/2,d=start-end;
    solid(x,height/2,z,11,height,d,color);
    for(const side of [-1,1]){
      box(scene,x+side*5.05,height+.035,z,.24,.06,d,orange);
      for(let rib=1;rib<d;rib+=2)box(scene,x+side*5.52,height*.47,start-rib,.045,height*.88,.15,0x526068);
    }
    if(index<platforms.length-1)slope(x,end+2.6,end,height,height+.40,10.6);
  }
  slope(x,-385,-364,0,3.28,11);
  box(scene,72,.045,-322,16,.075,122,asphalt);
  slope(72,-343,-305,0,8.1,14);
  sign('CONTAINER SKYWAY',x+8,3.3,-262,Math.PI,8.5);
  sign('MEGA RAMP · SOUTHBOUND',72-9,3.5,-354,0,9);
  return platforms;
}
export function buildProving(scene,solid,body,C,box,sign){
  const asphalt=0x39454d,paint=0xe7ddbe,grass=0x577262,rail=0x738499;
  solid(0,-.27,-268.5,192,.54,239,grass);
  solid(0,.7,-388,192,1.4,.8,rail);
  solid(96,.7,-268.5,.8,1.4,239,rail);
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

export function buildRampPark(scene,solid,body,C,box,sign){
  const asphalt=0x424b53,trim=0xf0a445;
  solid(-217,-.27,-268.5,242,.54,239,0x586d60);
  solid(-338,.65,-268.5,.7,1.3,239,0x738499);
  solid(-217,.65,-388,242,1.3,.7,0x738499);
  solid(-217,.65,-149.6,242,1.3,.7,0x738499);
  box(scene,-217,.025,-301,236,.05,170,asphalt);
  box(scene,-217,.029,-205,236,.05,13,asphalt);
  box(scene,-180,.027,-183,14,.05,46,asphalt);
  const styles=[
    {name:'Speed table',rise:1.1,run:9,width:8,color:0x69858a},
    {name:'Kicker',rise:3.5,run:9,width:7,color:0xbc7457},
    {name:'Long launch',rise:4.8,run:19,width:10,color:0x668a79},
    {name:'Double-stage',rise:3.6,run:15,width:9,color:0x8b789c},
    {name:'Side-bank',rise:2.0,run:13,width:10,color:0xa08a58},
    {name:'Tabletop',rise:2.7,run:11,width:10,color:0x6b819d}
  ];
  const slope=(x,z,a,b,run,width,color,reverse=false)=>{
    const angle=Math.atan2(b-a,run)*(reverse?-1:1);
    const length=Math.hypot(run,b-a),y=(a+b)/2-.16;
    box(scene,x,y,z,width,.32,length,color).rotation.x=angle;
    const collider=body(x,y,z,new C.Box(new C.Vec3(width/2,.16,length/2)));
    collider.quaternion.setFromEuler(angle,0,0);
    collider.aabbNeedsUpdate=true;
    for(const side of [-1,1])
      box(scene,x+side*(width*.5-.2),y+.18,z,.20,.04,length,trim).rotation.x=angle;
  };
  for(let column=0;column<6;column++){
    const style=styles[column],x=-316+column*39;
    sign(style.name,x,3.6,-217,Math.PI,8.5);
    for(let row=0;row<6;row++){
      const z=-231-row*26.6;
      const reverse=row%2===1;
      const rise=style.rise*(.74+row*.092),run=style.run*(.88+row*.046);
      const width=style.width+(row%3)*.7;
      const direction=reverse?1:-1;
      if(column===3){
        slope(x,z-direction*run*.25,0,rise*.34,run/2,width,style.color,reverse);
        slope(x,z+direction*run*.25,rise*.34,rise,run/2,width,style.color,reverse);
      }else{
        slope(x,z,0,rise,run,width,style.color,reverse);
        const exit=z+direction*run/2;
        if(column===5)solid(x,rise/2,exit+direction*2,width,rise,4,style.color);
        if(column===4)solid(x+width*.45,rise*.32,exit+direction*1.4,2.3,rise*.64,3.5,style.color);
      }
      sign(String(column*6+row+1).padStart(2,'0'),x-8,1.4,z,0,2.4);
    }
  }
  const surface=new T.Mesh(new T.CircleGeometry(driftPad.radius,56),new T.MeshStandardMaterial({color:asphalt}));
  surface.rotation.x=-Math.PI/2;
  surface.position.set(driftPad.x,.06,driftPad.z);
  scene.add(surface);
  for(const radius of [10,19,28]){
    const ring=new T.Mesh(new T.RingGeometry(radius-.12,radius+.12,56),
      new T.MeshBasicMaterial({color:trim,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(driftPad.x,.067,driftPad.z);
    scene.add(ring);
  }
  sign('DRIFT ARENA · HANDBRAKE',driftPad.x,3.2,-157,Math.PI,13);
}
