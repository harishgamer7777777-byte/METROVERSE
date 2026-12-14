const numeric={ 'metroverse-character':[0,4], 'metroverse-mission':[0,6], 'metroverse-race-best':[0,100000],
  'metroverse-airtime':[0,100], 'hpx-speed-trap':[0,300], 'hpx-foundry-lap':[0,100000], 'hpx-fernwild-rally':[0,100000],
  ...Object.fromEntries(['vault','medical','duo','harbor','safari','tower','produce','cab','ridge','bluewater','runway','northline'].map(k=>['metroverse-job-'+k,[0,100000]])) };
const presets=['low','medium','performance','high','detail','cinematic'];
const finite=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const species=['Apatosaurus','Triceratops','Tyrannosaurus','Stegosaurus','Parasaurolophus'];
const structured=['metroverse-safari','metroverse-campaign','hpx-home-parking'];
const keys=[...Object.keys(numeric),'metroverse-graphics','hpx-compact-hud','hpx-touch-layout',...structured];
const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function check(key,raw){
  if(typeof raw!=='string'||raw.length>8000)return false;
  if(owns(numeric,key)){
    const [min,max]=numeric[key],value=Number(raw);
    return raw.trim()!==''&&finite(value,min,max)&&
      (!['metroverse-character','metroverse-mission'].includes(key)||Number.isInteger(value));
  }
  if(key==='metroverse-graphics')return presets.includes(raw);
  if(key==='hpx-compact-hud')return raw==='true'||raw==='false';
  try{
    const d=JSON.parse(raw);
    if(key==='hpx-touch-layout')return Boolean(d)&&['stick','pad'].includes(d.mode)&&['left','right'].includes(d.hand)&&['normal','slow'].includes(d.look);
    if(key==='metroverse-safari')return Array.isArray(d)&&d.length<=species.length&&d.every(x=>species.includes(x));
    if(key==='metroverse-campaign')return Boolean(d)&&finite(d.bond,0,100)&&finite(d.credits,0,10000000)&&
      ['', 'Help first','Take the lead'].includes(d.memory)&&Array.isArray(d.profiles)&&[3,5].includes(d.profiles.length)&&
      d.profiles.every(p=>p&&finite(p.energy,0,100)&&finite(p.hygiene,0,100)&&finite(p.fitness,0,8)&&(p.shirt===null||finite(p.shirt,0,0xffffff)));
    if(key==='hpx-home-parking')return Boolean(d)&&typeof d.name==='string'&&d.name.length<=80&&
      [null,'compact','pickup','coupe','utility','van','razor','strada','loader','haul','tanker'].includes(d.variant)&&((finite(d.x,22.6,26.4)&&finite(d.z,-59.2,-54.8))||
      (finite(d.x,662.6,666.4)&&finite(d.z,-113.2,-108.8)))&&finite(d.heading,-10000,10000)&&finite(d.condition,15,100)&&
      finite(d.top,15,45)&&finite(d.accel,6,25)&&finite(d.color,0,0xffffff);
  }catch{return false;}
  return false;
}
export function exportSave(storage){
  return JSON.stringify({format:'HPX',version:1,progress:Object.fromEntries(keys.flatMap(key=>{
    const raw=storage.getItem(key);
    return check(key,raw)?[[key,raw]]:[];
  }))},null,2);
}
export function reviewSave(code){
  if(typeof code!=='string'||code.length>32000)throw Error('Save code is too large.');
  let save;
  try{save=JSON.parse(code);}catch{throw Error('Paste a valid HPX save code.');}
  if(save?.format!=='HPX'||save.version!==1||!save.progress||Array.isArray(save.progress)||typeof save.progress!=='object')
    throw Error('This save format is unsupported.');
  const entries=Object.entries(save.progress);
  if(!entries.length||entries.some(([key,raw])=>!keys.includes(key)||!check(key,raw)))throw Error('The save contains invalid HPX progress.');
  return entries;
}
export function importSave(storage,entries){
  const backup=entries.map(([key])=>[key,storage.getItem(key)]);
  try{for(const [key,raw] of entries)storage.setItem(key,raw);}
  catch(error){
    for(const [key,raw] of backup){
      try{if(raw===null)storage.removeItem(key);else storage.setItem(key,raw);}catch{}
    }
    throw error;
  }
}
