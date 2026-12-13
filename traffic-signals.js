import * as T from 'three';
const cycle=26;
const col={red:0xff3e43,amber:0xffbe40,green:0x6ef79a};
export function phaseAt(x,z,time){
  const t=((time+(Math.abs(x/40)+Math.abs(z/40))*2.1)%cycle+cycle)%cycle;
  return {eastWest:t<8?'green':t<10?'amber':'red',
    northSouth:t>=15&&t<23?'green':t>=23&&t<25?'amber':'red',
    pedestrian:t>=10.4&&t<14.6,clock:t};
}
export function signalAhead(from,to,distance,roads,time){
  const dx=to[0]-from[0],dz=to[1]-from[1],axis=dx?0:1,sign=Math.sign(dx||dz);
  const side=roads.reduce((a,b)=>Math.abs(b-from[1-axis])<Math.abs(a-from[1-axis])?b:a);
  const coordinate=from[axis]+sign*distance;
  let nearest=null;
  for(const line of roads){
    const offset=(line-coordinate)*sign;
    if(offset<6.5||offset>35||(line-to[axis])*sign>4)continue;
    const phase=axis===0?phaseAt(line,side,time).eastWest:phaseAt(side,line,time).northSouth;
    if(!nearest||offset<nearest.offset)nearest={offset,phase};
  }
  return nearest;
}
export function buildSignals(scene,box,roads){
  const lights=[];
  const lens=new T.SphereGeometry(.115,12,8);
  for(const x of roads)for(const z of roads){
    if(Math.abs(x)!==120&&Math.abs(z)!==120&&Math.abs(x)!==40&&Math.abs(z)!==40&&(x||z))continue;
    for(const [i,[ox,oz,yaw]] of [[8,8,0],[-8,-8,Math.PI],[8,-8,Math.PI/2],[-8,8,-Math.PI/2]].entries()){
      const pole=new T.Group();
      pole.position.set(x+ox,0,z+oz);
      pole.rotation.y=yaw;
      scene.add(pole);
      box(pole,0,1.57,0,.12,3.14,.12,0x263840);
      box(pole,0,3.13,0,.36,.92,.24,0x17252c);
      const lamps={};
      for(const [j,name] of ['red','amber','green'].entries()){
        const material=new T.MeshStandardMaterial({color:col[name],emissive:col[name],emissiveIntensity:.06});
        const bulb=new T.Mesh(lens,material);
        bulb.position.set(0,3.41-j*.28,.15);
        pole.add(bulb);
        lamps[name]=material;
      }
      lights.push({x,z,lamps,axis:i<2?'northSouth':'eastWest'});
    }
  }
  let previous=-1;
  return time=>{
    const tick=Math.floor(time*12);
    if(previous===tick)return;
    previous=tick;
    for(const head of lights){
      const active=phaseAt(head.x,head.z,time)[head.axis];
      for(const [name,lamp] of Object.entries(head.lamps))lamp.emissiveIntensity=active===name?2.2:.06;
    }
  };
}
