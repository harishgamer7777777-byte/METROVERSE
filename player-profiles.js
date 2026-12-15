const listKey='hpx-local-profiles';
const selectedKey='hpx-active-profile';
const defaultProfile={id:'default',name:'Original player'};
const storage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>window.localStorage.removeItem(key)};
let profiles=[defaultProfile];
let selected='default';
try{
  const raw=JSON.parse(storage.getItem(listKey)||'[]');
  if(Array.isArray(raw)){
    profiles.push(...raw.filter(item=>item&&/^[a-z0-9-]{10,48}$/.test(item.id)&&
      typeof item.name==='string'&&item.name.length>0&&item.name.length<=24).slice(0,20));
  }
  const saved=storage.getItem(selectedKey);
  if(profiles.some(item=>item.id===saved))selected=saved;
}catch{}
const storageKey=key=>selected==='default'?key:'hpx-profile:'+selected+':'+key;
export const profileStorage={
  getItem:key=>storage.getItem(storageKey(key)),
  setItem:(key,value)=>storage.setItem(storageKey(key),value),
  removeItem:key=>storage.removeItem(storageKey(key))
};
export function setupPlayerProfiles(){
  const select=document.querySelector('#player-profile');
  const action=document.querySelector('#switch-player-profile');
  const create=document.querySelector('#create-player-profile');
  const input=document.querySelector('#new-player-name');
  const message=document.querySelector('#player-profile-status');
  for(const player of profiles){
    const option=document.createElement('option');
    option.value=player.id;
    option.textContent=player.name;
    select.append(option);
  }
  select.value=selected;
  action.disabled=true;
  select.onchange=()=>{action.disabled=select.value===selected;};
  function activate(id){
    storage.setItem(selectedKey,id);
    window.location.reload();
  }
  action.onclick=()=>{
    if(select.value===selected)return;
    try{activate(select.value);}catch{message.textContent='This browser could not switch profiles.';}
  };
  create.onclick=()=>{
    const name=input.value.trim();
    if(!name){message.textContent='Enter a player name first.';return;}
    if(profiles.length>=21){message.textContent='This browser already has the maximum of 21 profiles.';return;}
    if(profiles.some(player=>player.name.toLowerCase()===name.toLowerCase())){
      message.textContent='That player name is already in use on this browser.';
      return;
    }
    const id=globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    try{
      storage.setItem(listKey,JSON.stringify([...profiles.slice(1),{id,name}]));
      activate(id);
    }catch{message.textContent='This browser could not save a new profile.';}
  };
}
