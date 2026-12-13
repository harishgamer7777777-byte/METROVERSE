const SIGNALS={
  walk:'Walking to driver door',open:'Opening driver door',sit:'Taking the driver seat',
  close:'Closing driver door',rise:'Stepping out of the car'
};
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const smooth=value=>value*value*(3-2*value);
const lerp=(a,b,r)=>a+(b-a)*r;
export function roadPosition(car,x,z,y=.49){
  const p=car.physics.position,cos=Math.cos(car.heading),sin=Math.sin(car.heading);
  return {x:p.x+cos*x+sin*z,y,z:p.z-sin*x+cos*z};
}
export function driverSeat(car){return roadPosition(car,-.35,-.23,Math.max(0,car.physics.position.y-car.rest)-.13);}
function toLocal(car,point){
  const dx=point.x-car.physics.position.x,dz=point.z-car.physics.position.z;
  return {x:dx*Math.cos(car.heading)-dz*Math.sin(car.heading),z:dx*Math.sin(car.heading)+dz*Math.cos(car.heading)};
}
function outsideRoute(car,from){
  const here=toLocal(car,from),end=roadPosition(car,-1.72,-.12);
  if(here.x<-.99)return [end];
  const bypass=here.z>=0?2.65:-2.65;
  return [roadPosition(car,here.x>1?here.x:Math.max(-.92,here.x),bypass),roadPosition(car,-1.82,bypass),end];
}
function clearRoute(from,route,spaceClear){
  for(const to of route){
    const samples=Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.28);
    for(let i=1;i<=samples;i++){
      if(!spaceClear(lerp(from.x,to.x,i/samples),lerp(from.z,to.z,i/samples)))return false;
    }
    from=to;
  }
  return true;
}
export function makeDriverTransfer(car,from,direction,spaceClear){
  const stance=roadPosition(car,-1.72,-.12),seat=driverSeat(car);
  const sill=roadPosition(car,-.98,-.15,.54);
  const steps=[];
  if(direction==='enter'){
    const route=outsideRoute(car,from);
    if(!clearRoute(from,route,spaceClear))return null;
    let current=from;
    for(const point of route){
      const meters=Math.hypot(point.x-current.x,point.z-current.z);
      if(meters>.07)steps.push({type:'walk',to:point,time:meters/3.7});
      current=point;
    }
    steps.push({type:'open',time:.38,door:1.09},{type:'sit',to:sill,time:.25},
      {type:'sit',to:seat,time:.4},{type:'close',time:.35,door:0});
  }else{
    if(!spaceClear(stance.x,stance.z))return null;
    steps.push({type:'open',time:.36,door:1.09},{type:'rise',to:sill,time:.34},
      {type:'rise',to:stance,time:.41},{type:'close',time:.35,door:0});
  }
  return {car,direction,steps,from:{x:from.x,y:from.y,z:from.z},angle:0,step:0,time:0};
}
export function animateTransfer(transfer,dt){
  const part=transfer.steps[transfer.step];
  const time=transfer.time=Math.min(part.time,transfer.time+dt);
  const ratio=clamp(time/part.time,0,1),e=smooth(ratio);
  const point=transfer.from,to=part.to??point;
  const angle=lerp(transfer.angle,part.door??transfer.angle,e);
  const pose={
    point:{x:lerp(point.x,to.x,e),y:lerp(point.y,to.y,e),z:lerp(point.z,to.z,e)},
    angle,label:SIGNALS[part.type],walking:part.type==='walk',
    seated:part.type==='sit'||(transfer.direction==='enter'&&part.type==='close')||
      (transfer.direction==='exit'&&part.type==='open'),done:false
  };
  if(time>=part.time){
    transfer.from=pose.point;transfer.angle=angle;transfer.time=0;
    pose.done=++transfer.step===transfer.steps.length;
  }
  return pose;
}
