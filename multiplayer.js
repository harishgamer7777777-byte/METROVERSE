export function setupCoop($, receive, disconnect) {
  let peer;
  let channel;
  let busy=false;
  const status=(message)=>{$('room-status').textContent=message;};
  $('online').onclick=()=>$('room').showModal();
  function attach(connection, link) {
    channel=link;
    channel.onopen=()=>{
      if(peer!==connection)return;
      $('online-status').hidden=false;
      status('Connected. Close this window and resume free roam.');
    };
    channel.onclose=()=>{
      if(peer!==connection)return;
      $('online-status').hidden=true;
      disconnect();
      status('Session ended. Create or reply to a new invite.');
    };
    channel.onmessage=({data})=>{
      if(peer!==connection||typeof data!=='string'||data.length>250)return;
      try {
        const state=JSON.parse(data);
        if([state.x,state.z,state.heading].every(Number.isFinite)&&Math.abs(state.x)<280&&Math.abs(state.z)<160){
          receive(state);
        }
      } catch {}
    };
  }
  function create() {
    const old=peer;
    peer=null;
    old?.close();
    disconnect();
    $('online-status').hidden=true;
    $('room-output').value='';
    if(!window.RTCPeerConnection)throw Error('This browser does not support direct multiplayer.');
    const connection=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
    peer=connection;
    connection.ondatachannel=({channel:link})=>attach(connection,link);
    connection.onconnectionstatechange=()=>{
      if(peer!==connection)return;
      if(['failed','disconnected','closed'].includes(connection.connectionState)){
        disconnect();
        $('online-status').hidden=true;
        status('Connection interrupted. Try a new invite or a different network.');
      }
    };
    return connection;
  }
  async function localCode(connection,description) {
    await connection.setLocalDescription(description);
    if(connection.iceGatheringState!=='complete'){
      await new Promise(resolve=>{
        const done=()=>{
          clearTimeout(timeout);
          connection.removeEventListener('icegatheringstatechange',change);
          resolve();
        };
        const change=()=>{if(connection.iceGatheringState==='complete')done();};
        const timeout=setTimeout(done,8000);
        connection.addEventListener('icegatheringstatechange',change);
        change();
      });
    }
    $('room-output').value=btoa(JSON.stringify(connection.localDescription));
  }
  function code(type){
    try{
      const value=JSON.parse(atob($('room-input').value.trim()));
      if(value.type===type&&typeof value.sdp==='string')return value;
    }catch{}
    throw Error('Paste a valid '+(type==='offer'?'invite':'reply')+' code.');
  }
  function run(operation){
    return async ()=>{
      if(busy)return;
      busy=true;
      try{await operation();}catch(error){status(error.message||'Connection could not be started.');}
      finally{busy=false;}
    };
  }
  $('host').onclick=run(async()=>{
    const connection=create();
    attach(connection,connection.createDataChannel('metroverse',{ordered:false,maxRetransmits:0}));
    status('Generating the invite…');
    await localCode(connection,await connection.createOffer());
    status('Send your share code to your friend. Paste their reply and select Connect reply.');
  });
  $('join').onclick=run(async()=>{
    const invite=code('offer');
    const connection=create();
    status('Generating the reply…');
    await connection.setRemoteDescription(invite);
    await localCode(connection,await connection.createAnswer());
    status('Send your share code back to the host.');
  });
  $('connect').onclick=run(async()=>{
    if(!peer||peer.signalingState!=='have-local-offer')throw Error('Create your invite first.');
    const reply=code('answer');
    status('Connecting to your friend…');
    await peer.setRemoteDescription(reply);
  });
  $('copy').onclick=run(async()=>{
    const output=$('room-output');
    if(!output.value)throw Error('Generate an invite or reply first.');
    output.select();
    try{await navigator.clipboard.writeText(output.value);status('Share code copied.');}
    catch{status('The share code is selected. Copy it using your browser.');}
  });
  return {
    publish(state){
      if(channel?.readyState==='open'&&channel.bufferedAmount<8_000){
        channel.send(JSON.stringify(state));
      }
    }
  };
}
