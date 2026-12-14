import * as T from 'three';

const palettes=[
  {walls:0xb8a68f,wood:0x8e6047,fabric:0x60768b,tile:0xaaa79a},
  {walls:0x96a99d,wood:0x7c6a51,fabric:0xb18361,tile:0xc0bcb0},
  {walls:0xa5a5b4,wood:0x645b59,fabric:0x829382,tile:0xb4bdc5},
  {walls:0xb5a898,wood:0x87684e,fabric:0x816878,tile:0xbac0af},
  {walls:0x9caab3,wood:0x76604c,fabric:0xac9167,tile:0xb9c7c5},
  {walls:0xb0a18d,wood:0x726f61,fabric:0x608b8d,tile:0xc1b29c}
];

export function furnishResidence(venue,scene,solid,body,C,box,sign){
  const {x,z}=venue.room;
  const number=venue.houseNumber;
  const {walls,wood,fabric,tile}=palettes[(number-1)%palettes.length];
  const side=number%2?1:-1;
  const variation=(number%5-2)*.35;
  const X=local=>x+local*side;
  const furniture=(local,y,depth,w,h,d,color)=>solid(X(local),y,z+depth,w,h,d,color);
  const accent=(local,y,depth,w,h,d,color,glow=0)=>box(scene,X(local),y,z+depth,w,h,d,color,glow);
  const marker=(label,local,y,depth)=>sign(label,X(local),y,z+depth,0,3.4);
  const kitchenZ=-3.4+variation;
  const bathZ=4.7+variation*.6;
  const loft=number<=3||number%4===0;
  const bedY=loft?2.30:0;
  const bedX=-5.78;
  const bedZ=loft?5.4:4.15+variation;

  accent(4.9,.027,-2.8,7.2,.05,7.9,tile);
  accent(-4.7,.031,-2.7,7.3,.05,4.2,fabric);
  accent(-5.2,.035,4.15,7.4,.06,6.1,wood);
  furniture(8.15,.49,kitchenZ,1.46,.98,5.35,wood);
  accent(8.12,1.055,kitchenZ,1.59,.15,5.43,tile);
  accent(8.11,1.145,kitchenZ+.95,.79,.05,.72,0x71868c);
  accent(8.68,1.27,kitchenZ+.96,.089,.24,.105,0xc4d2d0);
  accent(8.16,1.15,kitchenZ-1.25,.94,.06,.79,0x273641);
  for(const dx of [-.22,.22])for(const dz of [-.22,.22])accent(8.16+dx,1.188,kitchenZ-1.25+dz,.16,.023,.16,0x667477);
  furniture(8.12,1.01,-6.55,1.4,2.02,1.08,0xc0c7c0);
  accent(7.38,1.17,-6.55,.09,.44,.10,0x586b70);
  accent(8.12,2.05,kitchenZ,1.30,.72,4.45,walls);
  for(const offset of [-1.5,0,1.5])accent(7.45,2.05,kitchenZ+offset,.05,.49,.07,0xb7bcb1);
  const diningX=4.25+variation;
  accent(diningX,.81,-.68,2.55,.16,1.45,wood);
  for(const dx of [-1.04,1.04])for(const dz of [-.55,.55])accent(diningX+dx,.38,-.68+dz,.12,.76,.13,wood);
  for(const dz of [-1.2,1.2]){
    furniture(diningX,.24,-.68+dz,.69,.48,.71,fabric);
    accent(diningX,.59,-.68+dz+Math.sign(dz)*.28,.65,.48,.13,fabric);
  }
  accent(diningX,.92,-.70,.44,.025,.40,0xe8dbbd);
  accent(diningX+.53,.986,-.68,.14,.17,.14,0x748d8f);

  const sofaX=(loft?-4.45:-5.15)+variation;
  furniture(sofaX,.32,-4.29,4.1,.64,1.18,fabric);
  accent(sofaX,.78,-4.76,4.0,.49,.33,fabric);
  accent(sofaX-1.82,.62,-4.28,.31,.44,1.13,fabric);
  accent(sofaX+1.82,.62,-4.28,.31,.44,1.13,fabric);
  accent(sofaX-.87,.72,-4.28,.65,.20,.42,0xbda88b);
  accent(sofaX+1.08,.71,-4.25,.62,.19,.41,0xc6c1ac);
  furniture(sofaX,.23,-2.33,2.08,.46,.95,wood);
  accent(sofaX-.42,.48,-2.1,.53,.045,.29,0x8f685b);
  furniture(sofaX,.33,-.40,3.32,.66,.59,wood);
  accent(sofaX,1.27,-.40,2.72,1.35,.11,0x25323b);
  const television=accent(sofaX,1.28,-.467,2.55,1.19,.019,0x82adb5,0x294653);
  television.visible=false;
  accent(-8.22,1.33,-2.31,.085,2.25,.09,wood);
  accent(-8.22,2.30,-2.31,.57,.27,.55,0xd1baa1,0x7d7351);

  if(loft){
    const run=5.7;
    const rise=bedY;
    const angle=-Math.atan2(rise,run);
    furniture(-4.48,rise-.13,4.72,9.46,.26,6.9,wood);
    const stair=body(X(-7.95),rise/2-.105,z-1.52,new C.Box(new C.Vec3(.87,.105,Math.hypot(run,rise)/2)));
    stair.quaternion.setFromEuler(angle,0,0);
    stair.aabbNeedsUpdate=true;
    for(let i=0;i<15;i++){
      const f=(i+.5)/15;
      accent(-7.95,rise*f-.06,-4.37+run*f,1.72,.13,run/15,wood);
    }
    furniture(-3.55,rise+.36,1.35,6.62,.72,.10,wood);
    marker('UPSTAIRS BEDROOM',-7.91,2.1,-4.04);
  }else{
    furniture(-.91,1.16,4.98,.19,2.32,4.32,walls);
    furniture(-4.16,.46,6.94,3.28,.92,.55,wood);
  }
  furniture(bedX,bedY+.28,bedZ,2.72,.56,3.16,wood);
  accent(bedX,bedY+.66,bedZ,2.55,.22,2.92,0xe2dace);
  accent(bedX,bedY+.78,bedZ-.28,2.49,.11,1.99,fabric);
  for(const d of [-.59,.59])accent(bedX+d,bedY+.83,bedZ+1.01,.91,.17,.51,0xf0e5cd);
  furniture(-3.87,bedY+.36,bedZ+.8,.67,.72,.68,wood);
  accent(-3.87,bedY+.82,bedZ+.8,.25,.22,.24,0xe8cfa4,0x9e7951);
  if(!loft)furniture(-8.24,1.04,6.03,1.39,2.08,1.72,wood);

  accent(5.68,.04,bathZ,5.65,.05,5.10,tile);
  furniture(3.15,1.13,bathZ+.56,.20,2.26,3.52,walls);
  furniture(5.47,1.15,7.28,4.55,2.30,.20,walls);
  furniture(8.07,.45,bathZ+.14,1.44,.90,1.12,wood);
  accent(8.07,.96,bathZ+.14,1.50,.13,1.15,0xd3d5cc);
  accent(8.16,1.29,bathZ+.14,.064,.37,.08,0xb1b9b6);
  accent(8.86,1.66,bathZ+.14,.055,.74,.95,0x9dbec3);
  furniture(5.02,.24,bathZ+1.24,.64,.48,.86,0xe8e8de);
  accent(5.02,.61,bathZ+1.57,.64,.30,.31,0xd6ddda);
  accent(7.88,.09,bathZ-1.35,1.54,.153,1.58,0x91a7a8);
  accent(7.10,1.13,bathZ-1.35,.10,2.1,1.53,0x64838c);
  accent(8.56,1.87,bathZ-1.27,.22,.10,.31,0xabb9b5);
  accent(8.56,1.25,bathZ-1.27,.064,1.24,.062,0x93a5a4);

  for(const [local,depth,color] of [[-2.05,-3.6,0x567b67],[3.21,-5.12,0x547456],[7.27,6.94,0x68855f]]){
    accent(local,.27,depth,.43,.54,.45,wood);
    const plant=new T.Mesh(new T.IcosahedronGeometry(.31,1),new T.MeshStandardMaterial({color,roughness:.85}));
    plant.position.set(X(local),.69,z+depth);
    scene.add(plant);
  }
  for(let i=0;i<3;i++){
    const color=(number+i)%2?fabric:walls;
    accent(-6.9+i*1.3,1.72+(i%2)*.21,-8.16,.78,.62,.061,wood);
    accent(-6.9+i*1.3,1.72+(i%2)*.21,-8.118,.69,.53,.027,color);
  }
  marker('KITCHEN',5.6,2.1,-6.9);
  marker('BATHROOM',6.28,2.22,7.11);
  return {
    points:[
      {type:'cook',label:'Cook a meal',x:X(6.62),y:0,z:z+kitchenZ},
      {type:'shower',label:'Use shower',x:X(6.19),y:0,z:z+bathZ-1.35},
      {type:'rest',label:'Rest and save',x:X(bedX+1.87),y:bedY,z:z+bedZ-.34},
      {type:'tv',label:'Switch TV',x:X(sofaX),y:0,z:z-1.02}
    ],
    television
  };
}
