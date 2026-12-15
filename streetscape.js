import * as T from 'three';

const cube=new T.BoxGeometry(1,1,1);
const colors={curb:0xadb3ab,paint:0xe6e5d2,steel:0x343e45,wood:0x875e46,leaves:0x43744a,
  trim:0x435057,concrete:0x9aabac,bulb:0xf0bf75};
export function dressStreets(scene,roads,blocks){
  const batches=new Map();
  const add=(name,x,y,z,w,h,d)=>{if(!batches.has(name))batches.set(name,[]);batches.get(name).push([x,y,z,w,h,d]);};
  for(const {x,z,park} of blocks){
    for(const side of [-1,1]){
      add('curb',x,.073,z+side*11.7,23.6,.13,.26);
      add('curb',x+side*11.7,.073,z,.26,.13,23.6);
    }
    if(Math.abs(x)>65||Math.abs(z)>65)continue;
    add('concrete',x+9,.31,z-11.7,2.15,.31,.93);
    add('leaves',x+9,.52,z-11.7,1.95,.18,.77);
    add('wood',x-6,.64,z-11.7,2.15,.12,.55);
    add('wood',x-6,.91,z-11.96,2.15,.36,.08);
    for(const edge of [-.8,.8])add('steel',x-6+edge,.37,z-11.7,.09,.45,.49);
    add('steel',x+11,.53,z-10.8,.38,.69,.42);
    if(park)add('wood',x+10,1.31,z+11.1,.12,2.25,.12);
  }
  for(const x of roads)for(const z of roads){
    if(Math.abs(x)>80||Math.abs(z)>80)continue;
    for(const side of [-1,1]){
      for(let i=-5;i<=5;i++){
        add('paint',x+i*1.01,.036,z+side*7.01,.48,.012,1.36);
        add('paint',x+side*7.01,.037,z+i*1.01,1.36,.012,.48);
      }
      add('paint',x+side*3.25,.039,z+side*8.5,6,.012,.15);
      add('paint',x+side*8.5,.041,z-side*3.25,.15,.012,6);
    }
    if(Math.abs(x)>45||Math.abs(z)>45)continue;
    for(const side of [-1,1]){
      const px=x+side*9,pz=z+side*9.2;
      add('steel',px,2.22,pz,.15,4.45,.15);
      add('steel',px-side*.66,4.4,pz,1.46,.12,.13);
      add('bulb',px-side*1.32,4.34,pz,.53,.11,.4);
    }
  }
  const dummy=new T.Object3D();
  for(const [name,items] of batches){
    const surface=new T.MeshStandardMaterial({color:colors[name],roughness:.83});
    if(name==='bulb')surface.emissive.setHex(0x583616);
    const group=new T.InstancedMesh(cube,surface,items.length);
    items.forEach(([x,y,z,w,h,d],i)=>{
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();group.setMatrixAt(i,dummy.matrix);
    });
    group.receiveShadow=true;
    scene.add(group);
  }
}
export function asphaltSurface(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(128,128);
  let seed=37;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const shade=158+(seed>>>27)*2;
    pixels.data[i]=shade;pixels.data[i+1]=shade;pixels.data[i+2]=shade;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(3,75);
  return new T.MeshStandardMaterial({color:0x485864,map:texture,roughness:.9});
}
