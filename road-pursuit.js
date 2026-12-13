const lanes=[-120,-80,-40,0,40,80,120];
const nodes=lanes.flatMap(x=>lanes.map(z=>({x,z})));
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const manhattan=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const key=p=>p.x+','+p.z;
export function cityPatrolZone(p){return Math.max(Math.abs(p.x),Math.abs(p.z))<145;}
export function patrolSpawn(p,other){
  const options=nodes.filter(node=>range(node,p)>39&&range(node,p)<105&&(!other||range(node,other)>32));
  return options.sort((a,b)=>range(a,p)-range(b,p))[0];
}
export function closestRoadNode(p){
  return nodes.reduce((best,node)=>range(p,node)<range(p,best)?node:best,nodes[0]);
}
export function roadHop(node,previous,target){
  const adjacent=nodes.filter(candidate=>manhattan(candidate,node)===40);
  const best=adjacent.sort((a,b)=>
    manhattan(a,target)+(previous&&key(a)===key(previous)?10:0)-
    manhattan(b,target)-(previous&&key(b)===key(previous)?10:0));
  if(manhattan(node,target)<=1&&best.length>1)return best.find(candidate=>!previous||key(candidate)!==key(previous))??best[0];
  return best[0];
}
export function steerPatrol(unit,target,dt,pace){
  if(!unit.next)unit.next=roadHop(unit.node,unit.previous,target);
  const p=unit.point,dx=unit.next.x-p.x,dz=unit.next.z-p.z;
  const distance=Math.hypot(dx,dz);
  const heading=Math.atan2(dx,dz);
  if(distance<=pace*dt){
    p.x=unit.next.x;p.z=unit.next.z;
    unit.previous=unit.node;unit.node=unit.next;unit.next=null;
  }else{
    p.x+=dx/distance*dt*pace;p.z+=dz/distance*dt*pace;
  }
  const delta=Math.atan2(Math.sin(heading-unit.heading),Math.cos(heading-unit.heading));
  unit.heading+=delta*Math.min(1,dt*12);
  return p;
}
