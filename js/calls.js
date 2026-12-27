/* Bloom Studio — аудио/видеозвонки 1-на-1 через WebRTC + Supabase Realtime broadcast */
'use strict';

let _callChannel = null;
let _call = {};

function callSupported() {
  return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}
function nativeNotify(title, body) {
  try { if (window.AndroidBridge && typeof AndroidBridge.notify === 'function') AndroidBridge.notify(String(title || ''), String(body || '')); } catch (e) { /* ignore */ }
}
function ensureCallChannel() {
  if (_callChannel) return _callChannel;
  if (!Backend || Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return null;
  try {
    const ch = Backend.client.channel('bloom-calls', { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'call-signal' }, function (msg) {
      try { handleCallSignal(msg && msg.payload ? msg.payload : msg); } catch (e) { /* ignore */ }
    });
    _callChannel = ch.subscribe();
  } catch (e) { _callChannel = null; }
  return _callChannel;
}
function callSendSignal(data) {
  const ch = ensureCallChannel(); const me = meUser();
  if (!ch || !me) return;
  try {
    ch.send({ type: 'broadcast', event: 'call-signal', payload: Object.assign({ from: me.id }, data || {}) });
  } catch (e) { /* ignore */ }
}
function callOverlay() {
  let root = document.getElementById('call-overlay');
  if (root) return root;
  root = document.createElement('div');
  root.id = 'call-overlay';
  root.className = 'call-overlay';
  root.innerHTML = '<div class="call-card" role="dialog" aria-modal="true" aria-label="Звонок">' +
    '<div class="call-top"><strong id="call-name">Звонок</strong><span id="call-status">Соединение…</span></div>' +
    '<div class="call-videos"><video id="call-remote" autoplay playsinline></video><video id="call-local" autoplay playsinline muted></video></div>' +
    '<div class="call-actions" id="call-actions"></div></div>';
  root.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-call-action]') : null;
    if (!b) return;
    const a = b.dataset.callAction;
    if (a === 'accept') acceptCall();
    else if (a === 'decline') declineCall();
    else if (a === 'end') endCall(true, '');
    else if (a === 'mute') toggleCallMute();
    else if (a === 'video') toggleCallVideo();
    else if (a === 'switch') switchCallCamera();
  });
  document.body.appendChild(root);
  return root;
}
function callPeerName(id) {
  try { const u = userById(id); return (u && u.name) || 'Пользователь'; } catch (e) { return 'Пользователь'; }
}
function updateCallUI(mode) {
  const root = callOverlay();
  const nameEl = document.getElementById('call-name');
  const stEl = document.getElementById('call-status');
  const actions = document.getElementById('call-actions');
  const remote = document.getElementById('call-remote');
  const local = document.getElementById('call-local');
  if (nameEl) nameEl.textContent = callPeerName(_call.other) + (_call.video ? ' · видео' : ' · аудио');
  if (stEl) stEl.textContent = _call.status || (mode === 'incoming' ? 'Входящий звонок' : mode === 'outgoing' ? 'Звоним…' : mode === 'connected' ? 'На связи' : 'Соединение…');
  if (mode === 'incoming') {
    root.classList.add('incoming');
    if (remote) remote.style.display = 'none';
    if (local) local.style.display = 'none';
    if (actions) actions.innerHTML = '<button type="button" class="call-btn reject" data-call-action="decline" aria-label="Отклонить">' + icon('close') + '</button>' +
      '<button type="button" class="call-btn accept" data-call-action="accept" aria-label="Принять">' + icon('phone') + '</button>';
    return;
  }
  root.classList.remove('incoming');
  if (remote) remote.style.display = _call.video ? '' : 'none';
  if (local) local.style.display = _call.video ? '' : 'none';
  if (actions) {
    actions.innerHTML = '<button type="button" class="call-btn ghost' + (_call.muted ? ' active' : '') + '" data-call-action="mute" aria-label="' + (_call.muted ? 'Включить микрофон' : 'Выключить микрофон') + '" title="' + (_call.muted ? 'Включить микрофон' : 'Выключить микрофон') + '">' + icon('mic') + '</button>' +
      (_call.video ? '<button type="button" class="call-btn ghost" data-call-action="video" aria-label="Камера" title="Камера">' + icon('video') + '</button>' : '') +
      (_call.video ? '<button type="button" class="call-btn ghost" data-call-action="switch" aria-label="Перевернуть камеру" title="Перевернуть камеру">' + icon('refresh') + '</button>' : '') +
      '<button type="button" class="call-btn hangup" data-call-action="end" aria-label="Завершить звонок">' + icon('phone') + '</button>';
  }
}
function callSetStatus(text) {
  _call.status = text;
  const st = document.getElementById('call-status');
  if (st) st.textContent = text;
}
function callStartTimer() {
  if (_call.timer) clearInterval(_call.timer);
  _call.startedAt = Date.now();
  _call.timer = setInterval(function () {
    const s = Math.floor((Date.now() - _call.startedAt) / 1000);
    callSetStatus(fmtDur(s));
  }, 1000);
}
function callLocalStream(stream) {
  _call.stream = stream;
  const local = document.getElementById('call-local');
  if (local) { try { local.srcObject = stream; local.play().catch(function () { /* ignore */ }); } catch (e) { /* ignore */ } }
}
async function callGetMedia() {
  if (_call.stream) return _call.stream;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: _call.video ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false
    });
    callLocalStream(stream);
    return stream;
  } catch (err) {
    if (_call.video) {
      _call.video = false;
      callSetStatus('Камера недоступна — аудиозвонок');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      callLocalStream(stream);
      return stream;
    }
    throw err;
  }
}
function callSetupPeer() {
  if (_call.pc) return _call.pc;
  const defaultIce = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  const turnIce = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'turn:global.relay.metered.ca:80', username: 'fbf759c1ab44db8fe25e80d3', credential: 'LNKKY4gHTLt3B8fi' },
    { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'fbf759c1ab44db8fe25e80d3', credential: 'LNKKY4gHTLt3B8fi' },
    { urls: 'turn:global.relay.metered.ca:443', username: 'fbf759c1ab44db8fe25e80d3', credential: 'LNKKY4gHTLt3B8fi' },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'fbf759c1ab44db8fe25e80d3', credential: 'LNKKY4gHTLt3B8fi' }
  ];
  const custom = (Array.isArray(window.BLOOM_ICE_SERVERS) && window.BLOOM_ICE_SERVERS.length) ? window.BLOOM_ICE_SERVERS : [];
  const iceServers = [].concat(defaultIce, turnIce, custom);
  const pc = new RTCPeerConnection({ iceServers: iceServers });
  _call.pc = pc;
  _call.pendingIce = [];
  if (_call.stream) _call.stream.getTracks().forEach(function (t) { try { pc.addTrack(t, _call.stream); } catch (e) { /* ignore */ } });
  pc.onicecandidate = function (ev) {
    if (ev.candidate) callSendSignal({ type: 'ice', callId: _call.callId, to: _call.other, candidate: ev.candidate });
  };
  pc.ontrack = function (ev) {
    const remote = document.getElementById('call-remote');
    if (!remote) return;
    const [stream] = ev.streams && ev.streams.length ? ev.streams : [new MediaStream()];
    if (!ev.streams || !ev.streams.length) stream.addTrack(ev.track);
    remote.srcObject = stream;
    try { remote.play().catch(function () { /* ignore */ }); } catch (e) { /* ignore */ }
  };
  pc.onconnectionstatechange = function () {
    if (pc !== _call.pc) return;
    if (pc.connectionState === 'connected') {
      if (!_call.connected) { _call.connected = true; callSetStatus('На связи'); callStartTimer(); }
    } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      if (_call.connected) endCall(true, 'Связь потеряна');
    }
  };
  return pc;
}
async function callFlushIce() {
  if (!_call.pc || !_call.pc.remoteDescription) return;
  const q = _call.pendingIce || []; _call.pendingIce = [];
  for (let i = 0; i < q.length; i++) { try { await _call.pc.addIceCandidate(new RTCIceCandidate(q[i])); } catch (e) { /* ignore */ } }
}
async function callCreateOffer() {
  try {
    await callGetMedia();
    const pc = callSetupPeer();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    callSendSignal({ type: 'offer', callId: _call.callId, to: _call.other, video: _call.video, sdp: pc.localDescription });
  } catch (e) { toast('Не удалось начать звонок: ' + ((e && e.message) || e)); endCall(true, 'Ошибка'); }
}
function callSendPush(to, callId, video) {
  try {
    if (!to || typeof Backend === 'undefined' || !Backend.notify) return;
    const t = (state.threads || []).find(function (x) { return (x.participants || []).indexOf(to) !== -1 && (x.participants || []).indexOf(state.currentUserId) !== -1; });
    const base = t ? ('messages/' + t.id) : 'messages';
    const link = base + '?call=' + encodeURIComponent(callId) + '&from=' + encodeURIComponent(state.currentUserId) + '&video=' + (video ? '1' : '0');
    Backend.notify(to, 'messages', '📞 ВХОДЯЩИЙ ЗВОНОК — звонит вам', link).catch(function () {});
  } catch (e) { /* ignore */ }
}
function handleCallDeepLink() {
  try {
    const h = String(location.hash || '');
    if (h.indexOf('call=') === -1 || !state.currentUserId) return;
    const qi = h.indexOf('?'); if (qi === -1) return;
    const params = {};
    h.slice(qi + 1).split('&').forEach(function (p) { const kv = p.split('='); if (kv[0]) params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    const clean = h.slice(0, qi);
    try { history.replaceState(null, '', location.pathname + location.search + clean); } catch (e) { /* ignore */ }
    if (!params.call || !params.from || params.from === state.currentUserId) return;
    if (_call.callId) return;
    _call = { callId: params.call, other: params.from, role: 'callee', video: params.video === '1', pc: null, stream: null, pendingIce: [], connected: false, muted: false };
    updateCallUI('incoming');
    if (params.call_action === 'accept') setTimeout(function () { if (_call.callId) acceptCall(); }, 300);
    else if (params.call_action === 'decline') setTimeout(function () { if (_call.callId) declineCall(); }, 200);
    else toast('Входящий звонок от ' + callPeerName(params.from));
  } catch (e) { /* ignore */ }
}
function startCall(peerId, video) {
  if (!callSupported()) { toast('Звонки не поддерживаются на этом устройстве.'); return; }
  if (!Backend || Backend.mode !== 'supabase' || !Backend.client) { toast('Звонки доступны после входа в облачный аккаунт.'); return; }
  if (_call.callId) { toast('Вы уже разговариваете.'); return; }
  if (!peerId || peerId === state.currentUserId) { toast('Нельзя позвонить самому себе.'); return; }
  ensureCallChannel();
  _call = { callId: uid('call'), other: peerId, role: 'caller', video: !!video, pc: null, stream: null, pendingIce: [], connected: false, muted: false, timeout: null };
  updateCallUI('outgoing');
  callSendSignal({ type: 'invite', callId: _call.callId, to: peerId, video: !!video });
  callSendPush(peerId, _call.callId, !!video);
  const cid = _call.callId;
  _call.timeout = setTimeout(function () {
    if (_call.callId === cid && !_call.connected) { toast('Абонент не отвечает.'); endCall(true, ''); }
  }, 40000);
}
function acceptCall() {
  if (!_call.callId || _call.role !== 'callee') return;
  callSetStatus('Соединение…');
  try { _call.pc = null; } catch (e) { /* ignore */ }
  callGetMedia().then(function () {
    callSetupPeer();
    callSendSignal({ type: 'accept', callId: _call.callId, to: _call.other });
    updateCallUI('connecting');
  }).catch(function (e) {
    toast('Нет доступа к камере/микрофону: ' + ((e && e.message) || e));
    declineCall();
  });
}
function declineCall() {
  if (!_call.callId) { endCall(false, ''); return; }
  callSendSignal({ type: 'decline', callId: _call.callId, to: _call.other });
  endCall(false, '');
}
function toggleCallMute() {
  if (!_call.stream) return;
  _call.muted = !_call.muted;
  _call.stream.getAudioTracks().forEach(function (t) { t.enabled = !_call.muted; });
  updateCallUI(_call.connected ? 'connected' : (_call.role === 'caller' ? 'outgoing' : 'connecting'));
  toast(_call.muted ? 'Микрофон выключен.' : 'Микрофон включён.');
}
function toggleCallVideo() {
  if (!_call.stream) return;
  const tracks = _call.stream.getVideoTracks();
  if (!tracks.length) {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }).then(function (vs) {
      const vt = vs.getVideoTracks()[0]; if (!vt) return;
      _call.stream.addTrack(vt);
      if (_call.pc) { try { _call.pc.addTrack(vt, _call.stream); } catch (e) { /* ignore */ } }
      _call.video = true; callLocalStream(_call.stream); updateCallUI('connecting');
      toast('Камера включена. Для передачи видео собеседнику может потребоваться перезвонить.');
    }).catch(function (e) { toast('Камера недоступна: ' + ((e && e.message) || e)); });
    return;
  }
  const enabled = !tracks[0].enabled;
  tracks.forEach(function (t) { t.enabled = enabled; });
  toast(enabled ? 'Камера включена.' : 'Камера выключена.');
}
async function switchCallCamera() {
  if (!_call.stream) return;
  const tracks = _call.stream.getVideoTracks(); if (!tracks.length) return;
  const track = tracks[0];
  const cur = track.getSettings ? (track.getSettings().facingMode || 'user') : 'user';
  const next = cur === 'user' ? 'environment' : 'user';
  try {
    const vs = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: next } }, audio: false });
    const nt = vs.getVideoTracks()[0]; if (!nt) throw new Error('no camera');
    if (_call.pc) { const sender = _call.pc.getSenders().find(function (s) { return s.track && s.track.kind === 'video'; }); if (sender && sender.replaceTrack) await sender.replaceTrack(nt); }
    try { _call.stream.removeTrack(track); } catch (e) { /* ignore */ }
    try { track.stop(); } catch (e) { /* ignore */ }
    _call.stream.addTrack(nt);
    callLocalStream(_call.stream);
    toast(next === 'user' ? 'Фронтальная камера.' : 'Задняя камера.');
  } catch (e) {
    try { await track.applyConstraints({ facingMode: next }); toast(next === 'user' ? 'Фронтальная камера.' : 'Задняя камера.'); } catch (e2) { toast('Не удалось сменить камеру.'); }
  }
}
function endCall(notify, message) {
  const c = _call;
  if (!c || !c.callId) { const ov = document.getElementById('call-overlay'); if (ov && ov.parentNode) ov.parentNode.removeChild(ov); _call = {}; return; }
  if (notify && _callChannel) callSendSignal({ type: 'end', callId: c.callId, to: c.other });
  if (c.timer) clearInterval(c.timer);
  if (c.timeout) clearTimeout(c.timeout);
  try { if (c.stream && c.stream.getTracks) c.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
  try { if (c.pc) { c.pc.onicecandidate = null; c.pc.ontrack = null; c.pc.onconnectionstatechange = null; c.pc.close(); } } catch (e) { /* ignore */ }
  const ov = document.getElementById('call-overlay'); if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  _call = {};
  if (message) toast(message);
}
function handleCallSignal(p) {
  if (!p || !p.from || p.from === state.currentUserId) return;
  const me = state.currentUserId;
  if (p.type === 'invite') {
    if (p.to !== me || !p.callId) return;
    if (_call.callId) { callSendSignal({ type: 'busy', callId: p.callId, to: p.from }); return; }
    _call = { callId: p.callId, other: p.from, role: 'callee', video: !!p.video, pc: null, stream: null, pendingIce: [], connected: false, muted: false };
    updateCallUI('incoming');
    nativeNotify('Входящий звонок', callPeerName(p.from) + (p.video ? ' · видео' : ' · аудио'));
    toast('Входящий звонок от ' + callPeerName(p.from));
    return;
  }
  if (!_call.callId || p.callId !== _call.callId) return;
  if (p.type === 'accept') {
    if (_call.role !== 'caller' || _call.pc) return;
    callCreateOffer();
    return;
  }
  if (p.type === 'offer') {
    if (_call.role !== 'callee') return;
    (async function () {
      try {
        await callGetMedia();
        const pc = callSetupPeer();
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        await callFlushIce();
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        callSendSignal({ type: 'answer', callId: _call.callId, to: _call.other, sdp: pc.localDescription });
        updateCallUI('connecting');
      } catch (e) { toast('Не удалось принять звонок.'); endCall(true, ''); }
    })();
    return;
  }
  if (p.type === 'answer') {
    if (_call.role !== 'caller' || !_call.pc) return;
    _call.pc.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(callFlushIce).catch(function () { endCall(true, 'Ошибка соединения'); });
    return;
  }
  if (p.type === 'ice') {
    if (!p.candidate) return;
    if (_call.pc && _call.pc.remoteDescription) { try { _call.pc.addIceCandidate(new RTCIceCandidate(p.candidate)).catch(function () {}); } catch (e) { /* ignore */ } }
    else { (_call.pendingIce = _call.pendingIce || []).push(p.candidate); }
    return;
  }
  if (p.type === 'decline') { endCall(false, callPeerName(_call.other) + ' отклонил звонок.'); return; }
  if (p.type === 'busy') { endCall(false, callPeerName(_call.other) + ' сейчас разговаривает.'); return; }
  if (p.type === 'end') { endCall(false, 'Звонок завершён.'); return; }
}

/* Канал для входящих звонков поднимается после входа в аккаунт */
window.addEventListener('load', function () { setTimeout(function () { try { ensureCallChannel(); handleCallDeepLink(); } catch (e) { /* ignore */ } }, 1500); });
window.addEventListener('hashchange', function () { try { handleCallDeepLink(); } catch (e) { /* ignore */ } });
window.addEventListener('beforeunload', function () { try { if (_call.callId) endCall(true, ''); } catch (e) { /* ignore */ } });
