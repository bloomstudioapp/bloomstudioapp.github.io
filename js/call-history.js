(function(){
  function key(){ return 'bloom-call-history-v1'; }
  function readAll(){ try { var a=JSON.parse(localStorage.getItem(key())||'[]'); return Array.isArray(a)?a:[]; } catch(e){ return []; } }
  function write(a){ try { localStorage.setItem(key(),JSON.stringify(a.slice(0,200))); } catch(e){ } }
  function add(peerId,dir,status,video,dur){ if(!peerId) return; var a=readAll(); a.unshift({peerId:peerId,dir:dir,status:status||'ok',video:!!video,dur:dur||0,at:Date.now()}); write(a); }
  window.callHistoryFor=function(peerId){ return readAll().filter(function(x){ return x.peerId===peerId; }).slice(0,30); };
  var oStart=window.startCall, oAccept=window.acceptCall, oDecline=window.declineCall, oEnd=window.endCall;
  if(typeof oStart==='function') window.startCall=function(peerId,video){ add(peerId,'out','outgoing',video,0); return oStart.apply(this,arguments); };
  if(typeof oAccept==='function') window.acceptCall=function(){ try { if(typeof _call!=='undefined' && _call.other) add(_call.other,'in','incoming',_call.video,0); } catch(e){} return oAccept.apply(this,arguments); };
  if(typeof oDecline==='function') window.declineCall=function(){ try { if(typeof _call!=='undefined' && _call.other) add(_call.other,'in','missed',_call.video,0); } catch(e){} return oDecline.apply(this,arguments); };
  if(typeof oEnd==='function') window.endCall=function(notify,message){ try { if(typeof _call!=='undefined' && _call.other && _call.startedAt) add(_call.other,'out','ended',_call.video,Math.round((Date.now()-_call.startedAt)/1000)); } catch(e){} return oEnd.apply(this,arguments); };
})();
