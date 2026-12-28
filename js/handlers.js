/* Bloom Studio — actions, forms, event wiring, init */
'use strict';

let _storyTimer = null;
function clearStoryTimer() { if (_storyTimer) { clearTimeout(_storyTimer); _storyTimer = null; } }

/* ---------- голосовые сообщения: запись и воспроизведение ---------- */
let _voiceRec = null;
let _voiceHold = null;
let _voicePendingHold = null;
let _voiceAudio = null, _voiceAudioId = null, _voiceAudioDur = 0;
let _vnote = null;

function voiceElapsedMs(r) {
  if (!r) return 0;
  return Math.max(0, (r.elapsedBefore || 0) + (r.paused ? 0 : (Date.now() - (r.startedAt || Date.now()))));
}
function syncVoiceRecUI() {
  const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
  const mic = document.querySelector('.composer-bar .mic-btn');
  if (mic) {
    mic.classList.toggle('rec', !!ui.rec);
    mic.innerHTML = icon(ui.rec ? 'square' : 'mic');
    mic.setAttribute('aria-label', ui.rec ? 'Идёт запись голосового сообщения' : 'Записать голосовое сообщение');
    mic.setAttribute('aria-pressed', ui.rec ? 'true' : 'false');
    mic.setAttribute('title', ui.rec ? 'Идёт запись' : 'Удерживайте — голосовое');
  }
}
function pickAudioMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  for (let i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* ignore */ } }
  return '';
}
async function startVoiceRec(opts) {
  opts = opts || {};
  if (_voiceRec) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Запись голоса не поддерживается этим браузером.');
    _voiceHold = null; _voicePendingHold = null;
    return;
  }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { _voiceHold = null; _voicePendingHold = null; toast('Не удалось получить доступ к микрофону. Разрешите его в настройках браузера.'); return; }
  let mr;
  try { const mime = pickAudioMime(); mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
  catch (e) { try { stream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e2) { /* ignore */ } _voiceHold = null; _voicePendingHold = null; toast('Не удалось начать запись.'); return; }
  const rec = { recorder: mr, stream: stream, chunks: [], startedAt: Date.now(), elapsedBefore: 0, paused: false, timer: null, cancelled: false, threadId: opts.threadId || ui.param, locked: !!opts.locked, autoSend: false };
  mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) rec.chunks.push(ev.data); };
  mr.onstop = function () {
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    try { (rec.stream.getTracks() || []).forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
    if (rec.cancelled) return;
    const dur = Math.max(1, Math.round((rec.elapsedBefore || 0) / 1000));
    const blob = new Blob(rec.chunks, { type: mr.mimeType || 'audio/webm' });
    if (!blob.size) { toast('Запись пустая — попробуйте ещё раз.'); return; }
    const fr = new FileReader();
    fr.onload = function () {
      const voice = { data: String(fr.result), dur: dur, threadId: rec.threadId };
      if (rec.autoSend) {
        if (typeof sendVoiceNow === 'function') sendVoiceNow(rec.threadId, voice);
      } else {
        ui.voice = voice;
        syncVoiceRecUI();
        if (typeof onVoiceReady === 'function') { try { onVoiceReady(); } catch (e2) { /* ignore */ } }
      }
    };
    fr.onerror = function () { toast('Не удалось сохранить запись.'); };
    fr.readAsDataURL(blob);
  };
  _voiceRec = rec;
  ui.rec = { startedAt: rec.startedAt, elapsedBefore: 0, paused: false, locked: rec.locked, cancelIntent: false, threadId: rec.threadId };
  try { mr.start(200); } catch (e) { _voiceRec = null; ui.rec = null; try { stream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e2) { /* ignore */ } toast('Не удалось начать запись.'); return; }
  rec.timer = setInterval(function () {
    if (!_voiceRec || _voiceRec !== rec || rec.paused) return;
    const el = $('#rec-time');
    if (el) el.textContent = fmtDur(Math.floor(voiceElapsedMs(rec) / 1000));
  }, 250);
  if (_voicePendingHold) {
    const h = _voicePendingHold; _voicePendingHold = null;
    if (h.cancel) { stopVoiceRec(true); return; }
    rec.locked = true; ui.rec.locked = true;
  }
  syncVoiceRecUI();
}
function stopVoiceRec(cancel, autoSend) {
  const r = _voiceRec; if (!r) return;
  _voiceRec = null;
  r.cancelled = !!cancel;
  r.autoSend = !!autoSend;
  r.elapsedBefore = voiceElapsedMs(r);
  r.paused = true;
  if (r.timer) { clearInterval(r.timer); r.timer = null; }
  try { if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop(); } catch (e) { /* ignore */ }
  try { (r.stream.getTracks() || []).forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  ui.rec = null;
  _voiceHold = null; _voicePendingHold = null;
  syncVoiceRecUI();
}
function toggleVoiceRecPause() {
  const r = _voiceRec; if (!r) return;
  if (r.paused) {
    try { if (r.recorder && r.recorder.state === 'paused' && r.recorder.resume) r.recorder.resume(); } catch (e) { /* ignore */ }
    r.paused = false; r.startedAt = Date.now();
    if (ui.rec) { ui.rec.paused = false; ui.rec.startedAt = r.startedAt; }
  } else {
    if (!r.recorder || typeof r.recorder.pause !== 'function') { toast('Пауза при записи не поддерживается этим браузером.'); return; }
    r.elapsedBefore += Date.now() - r.startedAt;
    try { r.recorder.pause(); } catch (e) { /* ignore */ }
    r.paused = true;
    if (ui.rec) { ui.rec.paused = true; ui.rec.elapsedBefore = r.elapsedBefore; }
  }
  syncVoiceRecUI();
}
function resetVoiceBtn(btn, dur) {
  if (!btn) return;
  btn.classList.remove('playing');
  const ic = btn.querySelector('.vp-ic'); if (ic) ic.innerHTML = icon('play');
  const bd = btn.querySelector('.vp-dur'); if (bd) bd.textContent = fmtDur(dur || 0);
  const bars = btn.querySelectorAll('.vp-bars i');
  for (let i = 0; i < bars.length; i++) bars[i].classList.remove('on');
}
function stopVoicePlayback() {
  if (_voiceAudio) { try { _voiceAudio.pause(); } catch (e) { /* ignore */ } }
  if (_voiceAudioId) {
    const btn = document.querySelector('.voice-play[data-id="' + _voiceAudioId + '"]');
    resetVoiceBtn(btn, _voiceAudioDur);
  }
  _voiceAudio = null; _voiceAudioId = null; _voiceAudioDur = 0;
}
function toggleVoicePlayback(el) {
  const thread = state.threads.find(x => x.id === el.dataset.thread); if (!thread) return;
  const m = thread.messages.find(x => x.id === el.dataset.id); if (!m || !m.audio) return;
  if (_voiceAudio && _voiceAudioId === m.id) {
    if (_voiceAudio.paused) {
      applyMediaRate(_voiceAudio, getMediaSpeed('bloom-voice-speed', 1));
      _voiceAudio.play().then(function () {
        el.classList.add('playing');
        const ic = el.querySelector('.vp-ic'); if (ic) ic.innerHTML = icon('pause');
      }).catch(function () { toast('Не удалось воспроизвести голосовое сообщение.'); });
    } else {
      _voiceAudio.pause();
      el.classList.remove('playing');
      const ic = el.querySelector('.vp-ic'); if (ic) ic.innerHTML = icon('play');
    }
    return;
  }
  stopVoicePlayback();
  document.querySelectorAll('.circle-msg video').forEach(function (v) {
    if (!v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
    const b = v.closest ? v.closest('.circle-msg') : null; if (b) b.classList.remove('playing');
  });
  const a = new Audio(m.audio);
  applyMediaRate(a, getMediaSpeed('bloom-voice-speed', 1));
  _voiceAudio = a; _voiceAudioId = m.id; _voiceAudioDur = m.audioDur || 0;
  const btn = el;
  const bars = btn.querySelectorAll('.vp-bars i');
  a.addEventListener('timeupdate', function () {
    const d = (a.duration && isFinite(a.duration) && a.duration > 0) ? a.duration : (m.audioDur || 1);
    const prog = Math.max(0, Math.min(1, a.currentTime / d));
    const n = Math.round(prog * bars.length);
    for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i < n);
    const bd = btn.querySelector('.vp-dur');
    if (bd) bd.textContent = fmtDur(Math.max(0, Math.ceil(d - a.currentTime)));
  });
  a.addEventListener('ended', function () {
    resetVoiceBtn(btn, m.audioDur || 0);
    if (_voiceAudio === a) { _voiceAudio = null; _voiceAudioId = null; _voiceAudioDur = 0; }
  });
  a.addEventListener('error', function () { toast('Не удалось воспроизвести голосовое сообщение.'); resetVoiceBtn(btn, m.audioDur || 0); });
  a.play().then(function () {
    btn.classList.add('playing');
    const ic = btn.querySelector('.vp-ic'); if (ic) ic.innerHTML = icon('pause');
  }).catch(function () { toast('Не удалось воспроизвести голосовое сообщение.'); resetVoiceBtn(btn, m.audioDur || 0); });
}
function circleVideoToggle(el) {
  const btn = el; const vid = btn.querySelector('video'); if (!vid) return;
  if (!vid.paused) { vid.pause(); btn.classList.remove('playing'); return; }
  stopVoicePlayback();
  document.querySelectorAll('.circle-msg video').forEach(function (v) {
    if (v !== vid && !v.paused) { try { v.pause(); } catch (e) { /* ignore */ } }
    const b = v.closest ? v.closest('.circle-msg') : null; if (b && v !== vid) b.classList.remove('playing');
  });
  if (_voiceRec) stopVoiceRec(true);
  try { vid.muted = false; } catch (e) { /* ignore */ }
  applyMediaRate(vid, getMediaSpeed('bloom-circle-speed', 1));
  vid.onended = function () { btn.classList.remove('playing'); };
  const p = vid.play();
  btn.classList.add('playing');
  if (p && p.catch) p.catch(function () { btn.classList.remove('playing'); toast('Не удалось воспроизвести видеосообщение.'); });
}

/* ---------- видеосообщения-кружки ---------- */
function pickVideoMime() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  const list = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];
  for (let i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* ignore */ } }
  return '';
}
function vnoteMaskDef(id) { return VNOTE_MASKS.find(x => x.id === id) || VNOTE_MASKS[0]; }
function vnoteFilterDef(id) { return VNOTE_FILTERS.find(x => x.id === id) || VNOTE_FILTERS[0]; }
function vnNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
function vnStarPath(ctx, x, y, r, inner) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * (inner || 0.35);
    const a = -Math.PI / 2 + i * Math.PI / 4;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function vnHeartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x, y, x - s, y - s * 0.2, x - s, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y + s * 0.85, x, y + s * 1.05, x, y + s * 1.35);
  ctx.bezierCurveTo(x, y + s * 1.05, x + s, y + s * 0.85, x + s, y + s * 0.35);
  ctx.bezierCurveTo(x + s, y - s * 0.2, x, y, x, y + s * 0.35);
  ctx.closePath();
}
function drawVnoteMask(ctx, id, t) {
  if (!id || id === 'none') return;
  const W = 360;
  ctx.save();
  if (id === 'santa') {
    const bob = Math.sin(t * 2.4) * 4;
    for (let i = 0; i < 18; i++) {
      const x = (i * 59 + Math.sin(t * 0.9 + i) * 16 + W) % W;
      const y = ((t * (24 + (i % 4) * 8) + i * 43) % (W + 30)) - 15;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 2 + i);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const topY = 4 + bob;
    ctx.fillStyle = '#e5394f';
    ctx.beginPath();
    ctx.moveTo(112, 66);
    ctx.quadraticCurveTo(150, 36 + bob * 0.5, 184, topY);
    ctx.quadraticCurveTo(220, 40 + bob * 0.5, 248, 66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(184, topY - 2, 17, 0, Math.PI * 2); ctx.fill();
    const bx = 92, by = 58 + bob * 0.25, bw = 176, bh = 30, br = 15;
    ctx.beginPath();
    ctx.moveTo(bx + br, by); ctx.lineTo(bx + bw - br, by);
    ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + br);
    ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - br, by + bh);
    ctx.lineTo(bx + br, by + bh);
    ctx.quadraticCurveTo(bx, by + bh, bx, by + br);
    ctx.quadraticCurveTo(bx, by, bx + br, by);
    ctx.fill();
    ctx.fillStyle = 'rgba(224,57,79,.25)';
    ctx.fillRect(bx + 10, by + bh - 3, bw - 20, 3);
  } else if (id === 'glasses') {
    const hue = (t * 130) % 360;
    const col = 'hsl(' + hue + ',100%,62%)';
    const bob = Math.sin(t * 1.8) * 2;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = col; ctx.shadowBlur = 18;
    ctx.strokeStyle = col;
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    const y = 128 + bob;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(82, y, 82, 48, 16); else ctx.rect(82, y, 82, 48);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(196, y, 82, 48, 16); else ctx.rect(196, y, 82, 48);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(164, y + 22); ctx.quadraticCurveTo(180, y + 14, 196, y + 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(82, y + 20); ctx.lineTo(58, y + 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(278, y + 20); ctx.lineTo(302, y + 8); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(96, y + 10); ctx.lineTo(114, y + 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(210, y + 10); ctx.lineTo(228, y + 10); ctx.stroke();
  } else if (id === 'cat') {
    const w = Math.sin(t * 2.2) * 2;
    function ear(cx, flip) {
      ctx.save(); ctx.translate(cx, 72); ctx.rotate(flip * (0.08 + w * 0.02));
      ctx.fillStyle = '#2a2a33';
      ctx.beginPath(); ctx.moveTo(-34, 34); ctx.lineTo(0, -46); ctx.lineTo(38, 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9fb8';
      ctx.beginPath(); ctx.moveTo(-18, 24); ctx.lineTo(0, -22); ctx.lineTo(22, 24); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ear(118, 1); ear(242, -1);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      const ox = side < 0 ? 84 : 276;
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 14 + Math.sin(t * 2.8 + i) * 2;
        ctx.beginPath(); ctx.moveTo(ox, 250 + off * 0.4); ctx.lineTo(ox - side * -44, 240 + off * 1.2); ctx.stroke();
      }
    }
  } else if (id === 'crown') {
    const bob = Math.sin(t * 2) * 3;
    const y = 48 + bob;
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = 'rgba(255,209,102,.75)'; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(118, y + 44); ctx.lineTo(104, y - 4); ctx.lineTo(144, y + 22);
    ctx.lineTo(180, y - 16); ctx.lineTo(216, y + 22); ctx.lineTo(256, y - 4);
    ctx.lineTo(242, y + 44); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f4b400';
    ctx.fillRect(118, y + 38, 124, 10);
    ctx.fillStyle = '#ff5a76'; ctx.beginPath(); ctx.arc(180, y + 24, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6fb7ff'; ctx.beginPath(); ctx.arc(128, y + 38, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5bd6a2'; ctx.beginPath(); ctx.arc(232, y + 38, 4.5, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = t * 1.6 + i * 0.9;
      const sx = 180 + Math.cos(a) * (72 + (i % 3) * 8);
      const sy = y + 16 + Math.sin(a * 1.3) * 24;
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 3 + i));
      ctx.fillStyle = '#fff3b0';
      vnStarPath(ctx, sx, sy, 5 + (i % 2) * 3); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (id === 'hearts') {
    for (let i = 0; i < 10; i++) {
      const x = 30 + ((i * 71 + Math.sin(t * 0.9 + i) * 22 + 360) % 300);
      const y = 360 - ((t * (32 + (i % 3) * 8) + i * 43) % 390);
      const s = 9 + (i % 3) * 4;
      ctx.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(t * 2.6 + i));
      ctx.fillStyle = ['#ff4d7d', '#ff8fb1', '#ffd166'][i % 3];
      vnHeartPath(ctx, x, y, s); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (id === 'snow') {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
    for (let i = 0; i < 38; i++) {
      const x = (i * 53 + Math.sin(t * 0.8 + i) * 18 + 360) % 360;
      const y = ((t * (28 + (i % 5) * 7) + i * 61) % 400) - 20;
      const r = 1.8 + (i % 4) * 0.8;
      ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 2 + i);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (i % 5 === 0) {
        ctx.beginPath();
        ctx.moveTo(x - r * 2, y); ctx.lineTo(x + r * 2, y);
        ctx.moveTo(x, y - r * 2); ctx.lineTo(x, y + r * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  } else if (id === 'stars') {
    const colors = ['#ffd166', '#ffffff', '#ff8fb1', '#7ad7ff'];
    for (let i = 0; i < 14; i++) {
      const baseX = (i * 97 + 23) % 340 + 10;
      const baseY = (i * 53 + 17) % 310 + 20;
      const x = baseX + Math.sin(t * 1.1 + i) * 16;
      const y = baseY + Math.cos(t * 1.3 + i * 1.7) * 12;
      const r = (4 + (i % 3) * 2) * (0.7 + 0.35 * Math.abs(Math.sin(t * 3.2 + i)));
      ctx.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(t * 2.8 + i * 0.8));
      ctx.fillStyle = colors[i % colors.length];
      vnStarPath(ctx, x, y, r, 0.28); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (id === 'party') {
    const colors = ['#ff5a76', '#ffd166', '#5bd6a2', '#6fb7ff', '#c084fc', '#ffffff'];
    for (let i = 0; i < 44; i++) {
      const x = (i * 47 + Math.sin(t * 1.4 + i) * 22 + 360) % 370 - 5;
      const y = ((t * (48 + (i % 6) * 12) + i * 57) % 410) - 25;
      const rot = t * (2.2 + (i % 4)) + i;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3 + i);
      ctx.fillStyle = colors[i % colors.length];
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-2.5, -7, 5, 14);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
function videoNoteSyncUI() {
  const vn = _vnote; if (!vn) return;
  const hide = function (id, hidden) { const el = document.getElementById(id); if (el) el.hidden = !!hidden; };
  const stage = document.getElementById('vnote-stage');
  if (stage) stage.classList.toggle('recording', vn.state === 'recording' || vn.state === 'paused');
  hide('vnote-status', !(vn.state === 'recording' || vn.state === 'paused'));
  const pauseBtn = document.getElementById('vnote-pause');
  if (pauseBtn) {
    pauseBtn.hidden = !(vn.state === 'recording' || vn.state === 'paused');
    pauseBtn.innerHTML = icon(vn.state === 'paused' ? 'play' : 'pause') + (vn.state === 'paused' ? 'Продолжить' : 'Пауза');
  }
  const stopBtn = document.getElementById('vnote-stop');
  if (stopBtn) stopBtn.hidden = !(vn.state === 'recording' || vn.state === 'paused');
  hide('vnote-send', vn.state !== 'preview');
  hide('vnote-options', vn.state === 'preview');
  hide('vnote-controls', vn.state === 'preview');
  hide('vnote-preview-controls', vn.state !== 'preview');
  const torchBtn = document.getElementById('vnote-torch');
  if (torchBtn) { torchBtn.classList.toggle('active', !!vn.torch); torchBtn.disabled = vn.state === 'finishing' || vn.state === 'starting'; }
  const flipBtn = document.getElementById('vnote-flip');
  if (flipBtn) flipBtn.disabled = vn.state === 'finishing' || vn.state === 'starting';
  const mirrorBtn = document.getElementById('vnote-mirror');
  if (mirrorBtn) { mirrorBtn.classList.toggle('active', !!vn.mirror); mirrorBtn.disabled = vn.state === 'finishing' || vn.state === 'starting'; mirrorBtn.innerHTML = icon('refresh') + (vn.mirror ? 'Зеркало' : 'Без зеркала'); }
  const hint = document.getElementById('vnote-hint');
  let htext = '';
  if (vn.state === 'starting') htext = 'Открываем камеру…';
  else if (vn.state === 'preview') htext = 'Просмотрите кружок и нажмите «Отправить».';
  else if (vn.state === 'paused') htext = 'Запись на паузе — нажмите «Продолжить» или «Стоп».';
  else if (vn.state === 'recording') htext = 'Идёт запись кружка · до ' + Math.round(vn.maxDur) + ' сек. Маску и фильтр можно менять на лету.';
  else if (vn.state === 'finishing') htext = 'Сохраняем запись…';
  else htext = 'Нажмите на иконку видео в чате — съёмка начнётся сразу.';
  if (hint) hint.textContent = htext;
  document.querySelectorAll('#vnote-options [data-action="vnote-mask"]').forEach(function (b) { b.classList.toggle('active', b.dataset.mask === vn.mask); });
  document.querySelectorAll('#vnote-options [data-action="vnote-filter"]').forEach(function (b) { b.classList.toggle('active', b.dataset.filter === vn.filter); });
}
function createVnoteState(tid) {
  return { threadId: tid, state: 'starting', mask: 'none', filter: 'none', torch: false, facing: 'user', mirror: true, chunks: [], elapsedBefore: 0, startedAt: 0, dur: 0, durSec: 0, maxDur: 60, stream: null, recStream: null, canvasStream: null, recorder: null, timer: null, raf: 0, lastFrame: 0, fxStart: 0, canvas: null, ctx: null, blobUrl: '', dataUrl: '', mime: '', blob: null };
}
function vnoteFrame(vn, ts) {
  if (_vnote !== vn) return;
  const now = (typeof ts === 'number') ? ts : vnNow();
  if (now - vn.lastFrame >= 30) {
    vn.lastFrame = now;
    const videoEl = document.getElementById('vnote-video');
    const ctx = vn.ctx;
    const SZ = 640;
    if (ctx && videoEl && videoEl.readyState >= 2) {
      try {
        const vw = videoEl.videoWidth || 720, vh = videoEl.videoHeight || 720;
        const side = Math.min(vw, vh), sx = (vw - side) / 2, sy = (vh - side) / 2;
        ctx.clearRect(0, 0, SZ, SZ);
        ctx.save();
        try { ctx.filter = vnoteFilterDef(vn.filter).css; } catch (e) { /* ignore */ }
        if (vn.mirror) { ctx.translate(SZ, 0); ctx.scale(-1, 1); }
        ctx.drawImage(videoEl, sx, sy, side, side, 0, 0, SZ, SZ);
        ctx.restore();
        ctx.save();
        ctx.scale(SZ / 360, SZ / 360);
        drawVnoteMask(ctx, vn.mask, (now - vn.fxStart) / 1000);
        ctx.restore();
      } catch (e) { /* ignore frame error */ }
    }
  }
  vn.raf = requestAnimationFrame(function (t2) { vnoteFrame(vn, t2); });
}
async function openVideoNote() {
  if (ui.view !== 'messages' || !ui.param) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Камера недоступна в этом браузере.'); return; }
  if (typeof MediaRecorder === 'undefined') { toast('Запись видео не поддерживается этим браузером.'); return; }
  if (_voiceRec) stopVoiceRec(true);
  stopVoicePlayback();
  closeVideoNote();
  ui.emojiOpen = false;
  ui.modal = { type: 'video-note', threadId: ui.param };
  _vnote = createVnoteState(ui.param);
  renderModal();
  await initVideoNoteCamera();
}
async function initVideoNoteCamera() {
  const vn = _vnote; if (!vn) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: vn.facing }, width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: true
    });
  } catch (e) {
    if (_vnote !== vn) return;
    toast('Не удалось открыть камеру или микрофон: ' + ((e && e.message) || e));
    closeVideoNote();
    if (ui.modal && ui.modal.type === 'video-note') { ui.modal = null; renderModal(); }
    return;
  }
  if (_vnote !== vn) { try { stream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ } return; }
  vn.stream = stream;
  const v = document.getElementById('vnote-video');
  const c = document.getElementById('vnote-canvas');
  let canCanvas = false;
  if (c) {
    try {
      c.width = 640; c.height = 640;
      const ctx = c.getContext('2d');
      if (ctx && typeof c.captureStream === 'function') { vn.canvas = c; vn.ctx = ctx; canCanvas = true; }
    } catch (e) { canCanvas = false; }
  }
  if (v) {
    try { v.srcObject = stream; v.muted = true; v.controls = false; v.playsInline = true; v.style.display = canCanvas ? 'none' : 'block'; v.style.transform = vn.mirror ? 'scaleX(-1)' : 'none'; } catch (e) { /* ignore */ }
    try { await v.play(); } catch (e) { /* ignore */ }
  }
  if (c) c.style.display = canCanvas ? 'block' : 'none';
  vn.fxStart = vnNow();
  vn.lastFrame = 0;
  if (canCanvas) vn.raf = requestAnimationFrame(function (ts) { vnoteFrame(vn, ts); });
  vn.state = 'idle';
  videoNoteSyncUI();
  startVideoNoteRecording();
}
function closeVideoNote() {
  const vn = _vnote; if (!vn) return;
  _vnote = null;
  if (vn.timer) { clearInterval(vn.timer); vn.timer = null; }
  if (vn.raf) { try { cancelAnimationFrame(vn.raf); } catch (e) { /* ignore */ } vn.raf = 0; }
  try { if (vn.recorder && vn.recorder.state !== 'inactive') vn.recorder.stop(); } catch (e) { /* ignore */ }
  try { if (vn.stream && vn.stream.getTracks) vn.stream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  try { if (vn.recStream && vn.recStream.getTracks) vn.recStream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  try { if (vn.canvasStream && vn.canvasStream.getTracks) vn.canvasStream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  try { if (vn.blobUrl) URL.revokeObjectURL(vn.blobUrl); } catch (e) { /* ignore */ }
  const v = document.getElementById('vnote-video'); if (v) { try { v.pause(); v.srcObject = null; } catch (e) { /* ignore */ } }
}
function vnoteFailClose(msg) {
  toast(msg);
  closeVideoNote();
  if (ui.modal && ui.modal.type === 'video-note') { ui.modal = null; renderModal(); }
}
function startVideoNoteRecording() {
  const vn = _vnote; if (!vn || vn.state !== 'idle' || !vn.stream) return;
  const audioTracks = vn.stream.getAudioTracks ? vn.stream.getAudioTracks() : [];
  let recStream = vn.stream, canvasStream = null;
  if (vn.canvas && typeof vn.canvas.captureStream === 'function') {
    try {
      canvasStream = vn.canvas.captureStream(30);
      const mixed = new MediaStream();
      canvasStream.getVideoTracks().forEach(t => mixed.addTrack(t));
      audioTracks.forEach(t => mixed.addTrack(t));
      recStream = mixed;
      vn.canvasStream = canvasStream;
    } catch (e) { canvasStream = null; recStream = vn.stream; vn.canvasStream = null; }
  }
  let mr = null;
  try {
    const mime = pickVideoMime();
    const opts = { videoBitsPerSecond: 1500000, audioBitsPerSecond: 128000 };
    if (mime) opts.mimeType = mime;
    mr = new MediaRecorder(recStream, opts);
  } catch (e) {
    try { const mime2 = pickVideoMime(); mr = mime2 ? new MediaRecorder(recStream, { mimeType: mime2 }) : new MediaRecorder(recStream); } catch (e2) { mr = null; }
  }
  if (!mr) { vnoteFailClose('Не удалось начать запись видео на этом устройстве.'); return; }
  vn.recorder = mr; vn.recStream = recStream; vn.chunks = []; vn.state = 'recording'; vn.startedAt = Date.now(); vn.elapsedBefore = 0; vn.dur = 0;
  mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) vn.chunks.push(ev.data); };
  mr.onerror = function () { if (_vnote === vn) { if (vn.state === 'recording' || vn.state === 'paused') stopVideoNoteRecording(); } };
  mr.onstop = function () { finishVideoNoteRecording(vn, mr); };
  try { mr.start(250); } catch (e) { vnoteFailClose('Не удалось начать запись видео на этом устройстве.'); return; }
  vn.timer = setInterval(function () {
    if (_vnote !== vn || vn.state === 'paused') return;
    const ms = vn.elapsedBefore + (Date.now() - vn.startedAt);
    vn.dur = ms;
    const el = document.getElementById('vnote-time'); if (el) el.textContent = fmtDur(Math.floor(ms / 1000));
    if (ms >= vn.maxDur * 1000) stopVideoNoteRecording();
  }, 200);
  videoNoteSyncUI();
}
function finishVideoNoteRecording(vn, mr) {
  if (vn.timer) { clearInterval(vn.timer); vn.timer = null; }
  if (vn.raf) { try { cancelAnimationFrame(vn.raf); } catch (e) { /* ignore */ } vn.raf = 0; }
  try { if (vn.stream && vn.stream.getTracks) vn.stream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  try { if (vn.recStream && vn.recStream.getTracks) vn.recStream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  try { if (vn.canvasStream && vn.canvasStream.getTracks) vn.canvasStream.getTracks().forEach(t => { if (t.stop) t.stop(); }); } catch (e) { /* ignore */ }
  if (_vnote !== vn) return;
  const blob = new Blob(vn.chunks, { type: (mr && mr.mimeType) || 'video/webm' });
  vn.chunks = [];
  if (!blob.size) { vnoteFailClose('Запись пустая — попробуйте ещё раз.'); return; }
  try { if (vn.blobUrl) URL.revokeObjectURL(vn.blobUrl); vn.blobUrl = URL.createObjectURL(blob); } catch (e) { vn.blobUrl = ''; }
  vn.blob = blob; vn.mime = blob.type || 'video/webm';
  vn.durSec = Math.max(1, Math.round((vn.dur || 0) / 1000));
  const canvasEl = document.getElementById('vnote-canvas'); if (canvasEl) canvasEl.style.display = 'none';
  const videoEl = document.getElementById('vnote-video');
  if (videoEl) {
    try { videoEl.style.display = 'block'; videoEl.srcObject = null; videoEl.muted = false; videoEl.controls = false; videoEl.loop = false; videoEl.style.transform = 'none'; videoEl.src = vn.blobUrl; } catch (e) { /* ignore */ }
    bindVnotePreview(vn, videoEl);
    try { const p = videoEl.play(); if (p && p.catch) p.catch(function () { /* ignore */ }); } catch (e) { /* ignore */ }
  }
  vn.state = 'finishing'; videoNoteSyncUI();
  const fr = new FileReader();
  fr.onload = function () { if (_vnote !== vn) return; vn.dataUrl = String(fr.result); vn.state = 'preview'; videoNoteSyncUI(); };
  fr.onerror = function () { if (_vnote !== vn) return; toast('Не удалось подготовить видео.'); vn.state = 'preview'; videoNoteSyncUI(); };
  fr.readAsDataURL(blob);
}
function pauseVideoNoteRecording() {
  const vn = _vnote; if (!vn || !vn.recorder) return;
  if (vn.state === 'recording') {
    if (typeof vn.recorder.pause !== 'function') { toast('Пауза при записи не поддерживается этим браузером.'); return; }
    vn.elapsedBefore += Date.now() - vn.startedAt;
    try { vn.recorder.pause(); } catch (e) { /* ignore */ }
    vn.state = 'paused';
  } else if (vn.state === 'paused') {
    try { vn.recorder.resume(); } catch (e) { /* ignore */ }
    vn.startedAt = Date.now();
    vn.state = 'recording';
  }
  videoNoteSyncUI();
}
function stopVideoNoteRecording() {
  const vn = _vnote; if (!vn || (vn.state !== 'recording' && vn.state !== 'paused')) return;
  if (vn.state === 'recording') vn.elapsedBefore += Date.now() - vn.startedAt;
  vn.dur = vn.elapsedBefore;
  vn.state = 'finishing';
  try { if (vn.recorder && vn.recorder.state !== 'inactive') vn.recorder.stop(); } catch (e) { finishVideoNoteRecording(vn, vn.recorder || {}); }
  videoNoteSyncUI();
}
async function toggleVnoteTorch() {
  const vn = _vnote; if (!vn || !vn.stream) return;
  const tracks = vn.stream.getVideoTracks ? vn.stream.getVideoTracks() : [];
  const track = tracks[0]; if (!track) return;
  let caps = {};
  try { caps = track.getCapabilities ? track.getCapabilities() : {}; } catch (e) { /* ignore */ }
  if (!caps || !caps.torch) { toast('Вспышка недоступна на этой камере или устройстве.'); return; }
  try { await track.applyConstraints({ advanced: [{ torch: !vn.torch }] }); vn.torch = !vn.torch; videoNoteSyncUI(); }
  catch (e) { toast('Не удалось переключить вспышку: ' + ((e && e.message) || e)); }
}
function retakeVideoNote() { openVideoNote(); }
function bindVnotePreview(vn, videoEl) {
  const seek = document.getElementById('vnote-seek');
  const timeEl = document.getElementById('vnote-preview-time');
  const playBtn = document.getElementById('vnote-preview-play');
  const update = function () {
    const d = (videoEl.duration && isFinite(videoEl.duration) && videoEl.duration > 0) ? videoEl.duration : (vn.durSec || 1);
    const cur = videoEl.currentTime || 0;
    if (seek && document.activeElement !== seek) seek.value = String(Math.round((cur / d) * 1000));
    if (timeEl) timeEl.textContent = fmtDur(Math.floor(cur)) + ' / ' + fmtDur(Math.max(1, Math.round(d)));
    if (playBtn) playBtn.innerHTML = icon(videoEl.paused ? 'play' : 'pause');
  };
  videoEl.onplay = update; videoEl.onpause = update;
  videoEl.onended = function () { try { videoEl.pause(); videoEl.currentTime = 0; } catch (e) { /* ignore */ } update(); };
  videoEl.ontimeupdate = update; videoEl.onloadedmetadata = update;
  if (seek && !seek._vnoteBound) {
    seek._vnoteBound = true;
    seek.addEventListener('input', function () {
      const v = document.getElementById('vnote-video');
      if (v && v.duration && isFinite(v.duration)) v.currentTime = (Number(seek.value) / 1000) * v.duration;
    });
  }
  update();
}
function switchVnoteCamera() {
  const vn = _vnote; if (!vn) return;
  const tid = vn.threadId, mask = vn.mask, filter = vn.filter;
  const nextFacing = vn.facing === 'user' ? 'environment' : 'user';
  closeVideoNote();
  ui.modal = { type: 'video-note', threadId: tid };
  const nv = createVnoteState(tid);
  nv.facing = nextFacing; nv.mirror = nextFacing === 'user'; nv.mask = mask; nv.filter = filter;
  _vnote = nv;
  renderModal();
  initVideoNoteCamera();
  toast(nextFacing === 'environment' ? 'Включена задняя камера.' : 'Включена фронтальная камера.');
}
function openCircleViewer(threadId, msgId, originEl) {
  const t = state.threads.find(x => x.id === threadId);
  const m = t && t.messages.find(x => x.id === msgId);
  if (!m || !m.video) return;
  stopVoicePlayback();
  closeVideoNote();
  let from = null;
  try {
    const src = originEl || document.querySelector('.circle-msg[data-thread="' + threadId + '"][data-id="' + msgId + '"]');
    if (src) { const r = src.getBoundingClientRect(); if (r.width && r.height) from = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }
  } catch (e) { from = null; }
  ui.modal = { type: 'circle-view', threadId: threadId, msgId: msgId };
  renderModal();
  bindCircleViewer();
  if (from) {
    const stage = document.querySelector('.circle-viewer-stage');
    const bd = document.querySelector('.circle-backdrop');
    if (stage) {
      const tr = stage.getBoundingClientRect();
      const dx = from.x - (tr.left + tr.width / 2), dy = from.y - (tr.top + tr.height / 2);
      const sc = from.w / Math.max(1, tr.width);
      stage.style.setProperty('--cv-dx', dx.toFixed(1) + 'px');
      stage.style.setProperty('--cv-dy', dy.toFixed(1) + 'px');
      stage.style.setProperty('--cv-sc', sc.toFixed(3));
      stage.classList.add('from-origin');
      if (bd) bd.classList.add('zoom-in');
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        stage.classList.remove('from-origin');
        if (bd) bd.classList.remove('zoom-in');
      }); });
    }
  }
}
function closeCircleViewer() {
  const v = document.getElementById('circle-view-video');
  if (v) { try { v.pause(); } catch (e) { /* ignore */ } }
}
function bindCircleViewer() {
  const v = document.getElementById('circle-view-video'); if (!v) return;
  const seek = document.getElementById('circle-view-seek');
  const timeEl = document.getElementById('circle-view-time');
  const playBtn = document.getElementById('circle-view-play');
  const spBtn = document.getElementById('circle-view-speed');
  const update = function () {
    const d = (v.duration && isFinite(v.duration) && v.duration > 0) ? v.duration : 1;
    const cur = v.currentTime || 0;
    if (seek && document.activeElement !== seek) seek.value = String(Math.round((cur / d) * 1000));
    if (timeEl) timeEl.textContent = fmtDur(Math.floor(cur)) + ' / ' + fmtDur(Math.max(1, Math.round(d)));
    if (playBtn) playBtn.innerHTML = icon(v.paused ? 'play' : 'pause');
  };
  v.onplay = update; v.onpause = update; v.ontimeupdate = update; v.onloadedmetadata = update;
  v.onended = function () { try { v.pause(); v.currentTime = 0; } catch (e) { /* ignore */ } update(); };
  v.addEventListener('click', function () { if (v.paused) v.play().catch(function () { /* ignore */ }); else v.pause(); });
  if (seek && !seek._circleBound) {
    seek._circleBound = true;
    seek.addEventListener('input', function () {
      const vv = document.getElementById('circle-view-video');
      if (vv && vv.duration && isFinite(vv.duration)) vv.currentTime = (Number(seek.value) / 1000) * vv.duration;
    });
  }
  if (spBtn) spBtn.textContent = fmtSpeed(getMediaSpeed('bloom-circle-speed', 1));
  applyMediaRate(v, getMediaSpeed('bloom-circle-speed', 1));
  const p = v.play(); if (p && p.catch) p.catch(function () { toast('Не удалось воспроизвести видеосообщение.'); });
  update();
}

function syncStoryTimer() {
  clearStoryTimer();
  if (!ui.modal || ui.modal.type !== 'story') return;
  _storyTimer = setTimeout(function () {
    _storyTimer = null;
    if (!ui.modal || ui.modal.type !== 'story') return;
    if (ui.storyIdx < state.stories.length - 1) { ui.storyIdx++; render(); }
    else closeModal();
  }, 5000);
}
function openPalette() { ui.modal = { type: 'palette' }; renderModal(); }

const ACTIONS = {
  backdrop(el, e) { if (e.target === el) closeModal(); },
  'close-modal'() { closeModal(); },
  'skip-content'(el, e) { if (e && e.preventDefault) e.preventDefault(); const v = $('#view'); if (v && typeof v.focus === 'function') v.focus(); },
  'open-palette'() { openPalette(); },
  'palette-go'(el) {
    const c = PALETTE_COMMANDS.find(x => x.id === el.dataset.cmd); if (!c) return;
    if (c.action) { closeModal(); const fn = ACTIONS[c.action]; if (fn) fn(); return; }
    closeModal();
    if (c.path === 'explore-search') { ui.focusExploreSearch = true; go('explore'); return; }
    if (!state.currentUserId && authRequiredPath(c.path)) { toast('Войдите, чтобы продолжить.'); go('auth'); return; }
    if (c.path.indexOf('create/') === 0) {
      const tab = c.path.split('/')[1];
      ui.createTab = tab; ui.modal = null; ui.pending = ((formDrafts[tab] && formDrafts[tab].images) || []).slice();
      go('create'); return;
    }
    handleNav(c.path);
  },
  'to-top'() { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); } },
  'feed-more'() { ui.feedLimit = (ui.feedLimit || 6) + 6; render(); },
  'toggle-theme'() {
    state.settings.theme = resolvedTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(); save(); render();
  },
  'set-theme'(el) {
    const v = el.dataset.theme;
    if (['light', 'dark', 'system'].indexOf(v) === -1) return;
    state.settings.theme = v; applyTheme(); save(); render();
    toast(v === 'system' ? 'Тема следует настройке устройства.' : (v === 'dark' ? 'Включена тёмная тема.' : 'Включена светлая тема.'));
  },
  'toggle-pass'(el) {
    const id = el.getAttribute('data-for') || 'af-pass';
    const inp = document.getElementById(id);
    if (!inp) return;
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    el.setAttribute('aria-pressed', show ? 'true' : 'false');
    const label = show ? 'Скрыть пароль' : 'Показать пароль';
    el.setAttribute('aria-label', label);
    el.setAttribute('title', label);
    el.innerHTML = icon(show ? 'eye-off' : 'eye');
    try { inp.focus(); } catch (e) { /* ignore */ }
  },
  logout() {
    ui.modal = { type: 'confirm', title: 'Выйти из аккаунта?', text: 'Вы вернётесь на экран входа. Данные останутся в сохранности.', confirmAction: 'do-logout', confirmLabel: 'Выйти', label: 'Выход' };
    renderModal();
  },
  async 'do-logout'() {
    await authSignOut();
    ui.modal = null; ui.pending = []; ui.attach = null; ui.msgRef = null; ui.replyTo = null; ui.recovering = false; ui.profileFor = null; ui.profileTab = null;
    renderModal();
    location.hash = '#/auth'; applyRoute(); render();
  },
  'reset-demo'() {
    ui.modal = { type: 'confirm', title: 'Сбросить демо-данные?', text: 'Публикации, заказы, сообщения и настройки вернутся к исходному демо-набору. Загруженные фото будут удалены.', confirmAction: 'do-reset', confirmLabel: 'Сбросить', label: 'Сброс данных' };
    renderModal();
  },
  'do-reset'() {
    state = seedState(); save();
    ['post', 'story', 'product', 'service'].forEach(k => clearFormDraft(k));
    ui.modal = null; ui.profileFor = null; ui.profileTab = null; ui.pending = []; ui.attach = null; ui.msgRef = null; ui.replyTo = null;
    ui.exploreQuery = ''; ui.exploreCat = 'Все'; ui.shopCat = 'Все'; ui.reviewOrder = null; ui.ratingSel = 0; ui.storyIdx = 0; ui.feedLimit = 6;
    applyTheme(); applyRoute(); render({ top: true });
    toast('Демо-данные восстановлены.');
  },
  'export-data'() {
    const me = meUser(); if (!me) return;
    const data = {
      exportedAt: new Date().toISOString(),
      profile: { name: me.name, handle: me.handle, bio: me.bio, dirs: me.dirs, links: me.links, avatar: me.avatar || null },
      posts: state.posts.filter(p => p.userId === me.id),
      works: state.works.filter(w => w.userId === me.id),
      products: state.products.filter(p => p.userId === me.id),
      services: state.services.filter(s => s.userId === me.id),
      ordersAsBuyer: state.orders.filter(o => o.buyerId === me.id),
      ordersAsSeller: state.orders.filter(o => o.sellerId === me.id),
      reviewsWritten: state.reviews.filter(r => r.buyerId === me.id),
      reviewsReceived: state.reviews.filter(r => r.sellerId === me.id),
      messages: state.threads.filter(t => t.participants.indexOf(me.id) !== -1).map(t => ({ with: threadPeer(t).name, messages: t.messages })),
      reports: (state.reports || []).filter(r => r.userId === me.id)
    };
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'bloom-studio-my-data.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 3000);
      toast('Файл с вашими данными скачан.');
    } catch (e) { toast('Не удалось выгрузить данные.'); }
  },
  'delete-account'() {
    ui.modal = { type: 'confirm', title: 'Удалить аккаунт?', text: 'Аккаунт, публикации, работы, товары, заказы и сообщения будут удалены без возможности восстановления.', confirmAction: 'do-delete-account', confirmLabel: 'Удалить навсегда', label: 'Удаление аккаунта' };
    renderModal();
  },
  async 'do-delete-account'() {
    const me = meUser(); if (!me) return;
    try {
      if (Backend.mode === 'supabase') await deleteMyAccount();
    } catch (e) { toast('Не удалось удалить аккаунт: ' + ((e && e.message) || e)); return; }
    if (Backend.mode === 'demo') {
      state.posts = state.posts.filter(p => p.userId !== me.id);
      state.works = state.works.filter(w => w.userId !== me.id);
      state.products = state.products.filter(p => p.userId !== me.id);
      state.services = state.services.filter(s => s.userId !== me.id);
      state.users = state.users.filter(u => u.id !== me.id);
      Object.keys(state.auth || {}).forEach(k => { if (state.auth[k].userId === me.id) delete state.auth[k]; });
    }
    await authSignOut();
    ui.modal = null; ui.pending = []; ui.attach = null; ui.msgRef = null; ui.recovering = false;
    renderModal(); location.hash = '#/auth'; applyRoute(); render();
    toast('Аккаунт удалён.');
  },

  /* auth */
  'demo-login'() {
    if (Backend.mode !== 'demo') { toast('Демо-доступ доступен только в демо-режиме.'); return; }
    state.currentUserId = 'u_mira'; save(); ui.modal = null;
    toast('Вы вошли как Мира (демо-доступ).');
    go('home');
  },
  'browse-guest'() {
    if (Backend.mode === 'supabase') {
      toast('Загружаем открытые публикации…');
      dbLoadGuest().then(function () {
        state.currentUserId = null;
        go('home');
      }).catch(function (e) {
        toast('Не удалось загрузить ленту: ' + ((e && e.message) || e));
      });
      return;
    }
    state.currentUserId = null;
    go('home');
  },
  'use-demo'() { switchToDemo(); },
  'use-supabase'() { switchToSupabase(); },
  async 'auth-reset'() {
    const f = $('#auth-form');
    const em = f ? f.querySelector('[name="email"]') : null;
    const email = String(em ? em.value : '').trim().toLowerCase();
    const err = $('#auth-error'), ok = $('#auth-ok');
    const fail = m => { if (ok) ok.classList.remove('show'); if (err) { err.textContent = m; err.classList.add('show'); } };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Сначала укажите email, затем нажмите «Забыли пароль?».');
    const res = await authResetPassword(email);
    if (res.error) return fail(res.error);
    if (err) err.classList.remove('show');
    if (ok) { ok.textContent = 'Письмо для восстановления пароля отправлено на ' + email + '. Проверьте почту.'; ok.classList.add('show'); }
    toast('Проверьте почту.');
  },
  async 'auth-magic'() {
    const f = $('#auth-form');
    const em = f ? f.querySelector('[name="email"]') : null;
    const email = String(em ? em.value : '').trim().toLowerCase();
    const err = $('#auth-error'), ok = $('#auth-ok');
    const fail = m => { if (ok) ok.classList.remove('show'); if (err) { err.textContent = m; err.classList.add('show'); } };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Сначала укажите email, затем нажмите «Войти по ссылке на почту».');
    const res = await authMagicLink(email);
    if (res.error) return fail(res.error);
    if (err) err.classList.remove('show');
    if (ok) { ok.textContent = 'Мы отправили ссылку для входа на ' + email + '. Откройте письмо и перейдите по ссылке — вход выполнится автоматически.'; ok.classList.add('show'); }
    toast('Проверьте почту.');
  },
  'auth-mode'(el) {
    const f = $('#auth-form');
    if (f) {
      const g = n => { const e = f.querySelector('[name="' + n + '"]'); return e ? e.value : ''; };
      ui.authEmail = g('email'); ui.authName = g('name'); ui.authHandle = g('handle');
    }
    ui.authMode = el.dataset.mode; render();
  },

  /* feed */
  'story-open'(el) {
    const list = state.stories.slice().sort((a, b) => b.at - a.at);
    const i = list.findIndex(s => s.id === el.dataset.id);
    if (i === -1) return;
    ui.storyIdx = i; ui.modal = { type: 'story' }; render();
  },
  'story-prev'() { if (ui.storyIdx > 0) { ui.storyIdx--; render(); } },
  async 'story-like'(el) { if (!needAuth('Войдите, чтобы отмечать истории.')) return; await dbToggleStoryLike(el.dataset.id); },
  'story-next'() {
    const n = state.stories.length;
    if (ui.storyIdx < n - 1) { ui.storyIdx++; render(); }
  },
  'quick-create'(el) {
    if (!needAuth('Войдите, чтобы создавать публикации, товары и услуги.')) return;
    const tab = el.dataset.tab || 'post';
    if (ui.view === 'create') readCreateForm(ui.createTab);
    ui.createTab = tab; ui.pending = ((formDrafts[tab] && formDrafts[tab].images) || []).slice(); ui.modal = null; renderModal();
    go('create');
  },
  async 'like-post'(el) { if (!needAuth('Войдите, чтобы отмечать работы.')) return; await dbToggleLike(el.dataset.id); },
  'post-likes'(el) { ui.modal = { type: 'post-likes', id: el.dataset.id, label: 'Кто поставил лайк' }; renderModal(); },
  'post-views'(el) { ui.modal = { type: 'post-views', id: el.dataset.id, label: 'Кто посмотрел' }; renderModal(); },
  'story-music-clear'() { const inp = document.getElementById('f-story-music'); if (inp) inp.value = ''; formDrafts.story.musicLabel = ''; persistFormDrafts(); render(); },
  'story-music-pick'(el) {
    const label = el.dataset.label || '';
    const inp = document.getElementById('f-story-music'); if (inp) inp.value = label;
    if (ui.view === 'create') { readCreateForm('story'); persistFormDrafts(); }
    render(); toast(label ? ('Выбран трек: ' + label) : 'Музыка убрана.');
  },
  'story-music-more'() { ui.musicSuggestPage = (ui.musicSuggestPage || 0) + 6; render(); },
  async 'save-post'(el) { if (!needAuth('Войдите, чтобы сохранять публикации.')) return; await dbToggleSave(el.dataset.id); },
  'share-post'(el) {
    const link = 'bloom.studio/post/' + el.dataset.id;
    const fallback = () => toast('Ссылка на публикацию: ' + link);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('https://' + link).then(() => toast('Ссылка на публикацию скопирована: ' + link), fallback);
    else fallback();
  },
  'open-post'(el) { ui.modal = { type: 'post', id: el.dataset.id, label: 'Публикация' }; renderModal(); },
  'delete-post'(el) {
    ui.modal = { type: 'confirm', title: 'Удалить публикацию?', text: 'Публикация исчезнет из ленты и профиля. Это действие нельзя отменить.', confirmAction: 'do-delete-post', confirmLabel: 'Удалить', label: 'Удаление публикации', postId: el.dataset.id };
    renderModal();
  },
  async 'do-delete-post'() {
    const id = ui.modal && ui.modal.postId; if (!id) return;
    const ok = await dbDeletePost(id);
    if (ok) { ui.modal = null; renderModal(); toast('Публикация удалена.'); render(); }
  },
  'search-tag'(el) {
    ui.exploreTab = 'works'; ui.exploreCat = 'Все'; ui.exploreQuery = el.dataset.tag || '';
    go('explore');
  },

  /* explore */
  'explore-tab'(el) { ui.exploreTab = el.dataset.tab; ui.exploreCat = 'Все'; if (ui.exploreTab === 'ideas' && !ui.ideas) ui.ideas = generateIdeaSet(6, ui.ideasQuery, ui.ideasCat && ui.ideasCat !== 'Все' ? ui.ideasCat : null); setHashSilently('#/explore/' + ui.exploreTab); render(); },
  'ideas-generate'() {
    const inp = document.getElementById('ideas-prompt');
    ui.ideasQuery = ((inp && inp.value) || ui.ideasQuery || '').trim().slice(0, 80);
    if (ui.ideasQuery) ui.ideasCat = 'Все';
    ui.ideas = generateIdeaSet(6, ui.ideasQuery, ui.ideasCat && ui.ideasCat !== 'Все' ? ui.ideasCat : null);
    render(); toast(ui.ideasQuery ? 'Идеи по запросу готовы.' : 'ИИ придумал новые идеи.');
  },
  'ideas-cat'(el) {
    const cat = el.dataset.cat || 'Все';
    ui.ideasCat = cat;
    ui.ideasQuery = '';
    const inp = document.getElementById('ideas-prompt'); if (inp) inp.value = '';
    ui.ideas = generateIdeaSet(6, '', cat === 'Все' ? null : cat);
    render();
  },
  'idea-copy'(el) {
    const idea = (ui.ideas || []).find(x => x.id === el.dataset.id); if (!idea) return;
    const text = idea.title + ' — ' + idea.text;
    const ok = () => toast('Идея скопирована.');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => toast(text.slice(0, 90)));
    else toast(text.slice(0, 90));
  },
  'idea-to-create'(el) {
    const idea = (ui.ideas || []).find(x => x.id === el.dataset.id); if (!idea) return;
    formDrafts.post = formDrafts.post || defaultFormDrafts().post;
    formDrafts.post.text = idea.title + '\n' + idea.text;
    if (typeof persistFormDrafts === 'function') persistFormDrafts();
    ui.createTab = 'post'; ui.pending = []; ui.modal = null; renderModal(); go('create');
    toast('Идея перенесена в описание публикации.');
  },
  'explore-cat'(el) { ui.exploreCat = el.dataset.cat; render(); },
  'open-work'(el) { ui.modal = { type: 'work', id: el.dataset.id, label: 'Работа' }; renderModal(); },
  'open-product'(el) { ui.modal = { type: 'product', id: el.dataset.id, label: 'Товар' }; renderModal(); },
  'open-service'(el) { ui.modal = { type: 'service', id: el.dataset.id, label: 'Услуга' }; renderModal(); },
  'open-ref'(el) {
    const kind = el.dataset.kind;
    ui.modal = { type: kind === 'product' ? 'product' : 'service', id: el.dataset.id, label: kind === 'product' ? 'Товар' : 'Услуга' };
    renderModal();
  },
  async 'toggle-follow'(el) { if (!needAuth('Войдите, чтобы подписываться на авторов.')) return; await dbToggleFollow(el.dataset.id); },

  /* create */
  'create-tab'(el) {
    if (ui.view === 'create') readCreateForm(ui.createTab);
    ui.createTab = el.dataset.tab;
    ui.pending = ((formDrafts[ui.createTab] && formDrafts[ui.createTab].images) || []).slice();
    render();
  },
  'remove-pending'(el) {
    ui.pending.splice(Number(el.dataset.i), 1);
    const box = $('#pending-thumbs');
    if (box) box.innerHTML = thumbsHTML(); else render();
    if (ui.view === 'create') {
      readCreateForm(ui.createTab); persistFormDrafts();
      const ds = $('#draft-status'); if (ds) ds.innerHTML = icon('check') + 'Черновик сохранён · ' + fmtTime(formDrafts.savedAt);
    }
  },
  'reset-form'() {
    clearFormDraft(ui.createTab); ui.pending = []; render();
    toast('Черновик очищен.');
  },

  /* shop & orders */
  'shop-tab'(el) {
    ui.shopTab = el.dataset.tab; ui.reviewOrder = null; ui.ratingSel = 0;
    setHashSilently(ui.shopTab === 'products' ? '#/shop' : '#/shop/' + ui.shopTab);
    render();
  },
  'shop-cat'(el) { ui.shopCat = el.dataset.cat; render(); },
  'order-product'(el) { if (!needAuth('Войдите, чтобы оформить заказ.')) return; createOrder('product', el.dataset.id); },
  'order-service'(el) { if (!needAuth('Войдите, чтобы отправить заявку.')) return; createOrder('service', el.dataset.id); },
  async 'order-accept'(el) {
    const o = state.orders.find(x => x.id === el.dataset.id); const me = meUser();
    if (!o || !me || o.sellerId !== me.id || o.status !== 'new') return;
    if (await dbSetOrderStatus(o, 'accepted')) { toast('Заказ принят. Покупатель увидит новый статус.'); render(); }
  },
  async 'order-decline'(el) {
    const o = state.orders.find(x => x.id === el.dataset.id); const me = meUser();
    if (!o || !me || o.sellerId !== me.id || o.status !== 'new') return;
    if (await dbSetOrderStatus(o, 'declined')) { toast('Заказ отклонён.'); render(); }
  },
  async 'order-done'(el) {
    const o = state.orders.find(x => x.id === el.dataset.id); const me = meUser();
    if (!o || !me || o.sellerId !== me.id || o.status !== 'accepted') return;
    if (await dbSetOrderStatus(o, 'done')) { toast('Отмечено как выполненное. Покупатель может подтвердить получение.'); render(); }
  },
  async 'order-complete'(el) {
    const o = state.orders.find(x => x.id === el.dataset.id); const me = meUser();
    if (!o || !me || o.buyerId !== me.id || o.status !== 'done') return;
    if (await dbSetOrderStatus(o, 'completed')) { toast('Получение подтверждено. Теперь можно оставить отзыв.'); render(); }
  },
  async 'order-demo-confirm'(el) {
    if (Backend.mode !== 'demo') return;
    const o = state.orders.find(x => x.id === el.dataset.id); const me = meUser();
    if (!o || o.sellerId !== me.id || o.status !== 'done') return;
    if (await dbSetOrderStatus(o, 'completed')) {
      notify(me.id, 'orders', o.buyerId, 'подтвердил получение заказа «' + o.title + '». Заказ завершён.', 'shop/orders');
      save(); toast('Покупатель подтвердил получение (демо). Заказ завершён.'); render();
    }
  },
  async 'order-chat'(el) {
    const o = state.orders.find(x => x.id === el.dataset.id); if (!o) return;
    const me = meUser();
    const peerId = o.sellerId === me.id ? o.buyerId : o.sellerId;
    const ref = o.refId ? { type: o.kind === 'product' ? 'product' : 'service', id: o.refId } : null;
    await openChatWith(peerId, 'Здравствуйте! Пишу по заказу «' + o.title + '».', ref);
  },
  'order-review-open'(el) { ui.reviewOrder = el.dataset.id; ui.ratingSel = 0; render(); },
  'order-review-cancel'() { ui.reviewOrder = null; ui.ratingSel = 0; render(); },
  rate(el) {
    const v = Number(el.dataset.v); ui.ratingSel = v;
    const box = el.closest('.rate-input');
    if (box) {
      $$('button', box).forEach(b => {
        const n = Number(b.dataset.v);
        b.classList.toggle('on', n <= v);
        b.setAttribute('aria-pressed', String(n === v));
      });
    }
    const err = $('#review-error'); if (err) err.classList.remove('show');
  },

  /* messages */
  'msg-emoji'() {
    ui.emojiOpen = !ui.emojiOpen;
    const slot = $('#chat-emoji-slot');
    if (slot) {
      slot.innerHTML = emojiPanelHTML();
      const btn = document.querySelector('.composer-bar .emoji-btn');
      if (btn) { btn.classList.toggle('active', ui.emojiOpen); btn.setAttribute('aria-expanded', ui.emojiOpen ? 'true' : 'false'); }
      if (ui.emojiOpen) { try { slot.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }
    } else render();
    const mi = $('#msg-input'); if (mi) { try { mi.focus(); } catch (e) { /* ignore */ } }
  },
  'emoji-tab'(el) {
    ui.emojiTab = (el.dataset.tab === 'ny' || el.dataset.tab === 'photo' || el.dataset.tab === 'pack') ? el.dataset.tab : 'smile';
    ui.emojiOpen = true;
    const slot = $('#chat-emoji-slot');
    if (slot) slot.innerHTML = emojiPanelHTML(); else render();
  },
  'emoji-insert'(el) {
    const em = el.dataset.emoji || '';
    const ta = $('#msg-input'); if (!ta) return;
    const start = (ta.selectionStart != null) ? ta.selectionStart : ta.value.length;
    const end = (ta.selectionEnd != null) ? ta.selectionEnd : ta.value.length;
    ta.value = ta.value.slice(0, start) + em + ta.value.slice(end);
    const pos = start + em.length;
    try { ta.focus(); ta.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
    try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* ignore */ }
  },
  'sticker-fav'(el) { const st = el.dataset.sticker || ''; if (typeof toggleFavSticker === 'function') { toggleFavSticker(st); const slot = $('#chat-emoji-slot'); if (slot) slot.innerHTML = emojiPanelHTML(); } },
  'sticker-send'(el) {
    const ta = $('#msg-input');
    const f = ta ? ta.closest('form[data-form="message"]') : null;
    const threadId = (f && f.dataset.thread) || (ui.view === 'messages' ? ui.param : null);
    const st = el.dataset.sticker || '';
    if (!threadId || !st) return;
    try { if (typeof pushRecentSticker === 'function') pushRecentSticker(st); } catch (e) { }
    return sendSticker(threadId, st);
  },
  'msg-reveal'(el) {
    state.threads.forEach(t => t.messages.forEach(m => { if (m.id === el.dataset.id) m.revealed = true; }));
    save(); ui.focusMsg = false; render();
  },
  'msg-drop-attach'() {
    ui.attach = null;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
  },
  'msg-record'(el, e) {
    if (e && e.detail > 0) return;
    if (_voiceRec) { stopVoiceRec(false, true); return; }
    if (ui.voice) ui.voice = null;
    startVoiceRec({ locked: true });
  },
  'msg-rec-pause'() { toggleVoiceRecPause(); },
  'msg-rec-stop'() { stopVoiceRec(false, true); },
  'msg-rec-cancel'() { stopVoiceRec(true); },
  'voice-toggle'(el) { toggleVoicePlayback(el); },
  'voice-speed'() {
    const sp = nextMediaSpeed('bloom-voice-speed');
    if (_voiceAudio) applyMediaRate(_voiceAudio, sp);
    document.querySelectorAll('.voice-speed').forEach(function (b) { b.textContent = fmtSpeed(sp); b.setAttribute('aria-label', 'Скорость голосовых: ' + fmtSpeed(sp)); });
    toast('Скорость голосовых: ' + fmtSpeed(sp));
  },
  'circle-speed'() {
    const sp = nextMediaSpeed('bloom-circle-speed');
    document.querySelectorAll('.circle-msg video').forEach(function (v) { applyMediaRate(v, sp); });
    const cv = document.getElementById('circle-view-video'); if (cv) applyMediaRate(cv, sp);
    document.querySelectorAll('.circle-speed').forEach(function (b) { b.textContent = fmtSpeed(sp); b.setAttribute('aria-label', 'Скорость кружков: ' + fmtSpeed(sp)); });
    const cs = document.getElementById('circle-view-speed'); if (cs) cs.textContent = fmtSpeed(sp);
    toast('Скорость кружков: ' + fmtSpeed(sp));
  },
  'circle-toggle'(el) { openCircleViewer(el.dataset.thread, el.dataset.id, el); },
  'circle-view-play'() {
    const v = document.getElementById('circle-view-video'); if (!v) return;
    if (v.paused) v.play().catch(function () { /* ignore */ }); else v.pause();
  },
  'open-video-note'() { openVideoNote(); },
  'vnote-torch'() { return toggleVnoteTorch(); },
  'vnote-mirror'() {
    if (!_vnote) return;
    _vnote.mirror = !_vnote.mirror;
    const v = document.getElementById('vnote-video');
    if (v) v.style.transform = _vnote.mirror ? 'scaleX(-1)' : 'none';
    videoNoteSyncUI();
  },
  'vnote-flip'() { switchVnoteCamera(); },
  'vnote-preview-play'() {
    const v = document.getElementById('vnote-video'); if (!v) return;
    if (v.paused) v.play().catch(function () { /* ignore */ }); else v.pause();
  },
  'vnote-start'() { startVideoNoteRecording(); },
  'vnote-pause'() { pauseVideoNoteRecording(); },
  'vnote-stop'() { stopVideoNoteRecording(); },
  'vnote-retake'() { retakeVideoNote(); },
  'vnote-mask'(el) {
    if (!_vnote) return;
    _vnote.mask = el.dataset.mask || 'none';
    videoNoteSyncUI();
  },
  'vnote-filter'(el) {
    if (!_vnote) return;
    _vnote.filter = el.dataset.filter || 'none';
    videoNoteSyncUI();
  },
  'vnote-send'() {
    const vn = _vnote;
    if (!vn || vn.state !== 'preview' || !vn.dataUrl) { toast('Запись ещё обрабатывается…'); return; }
    const threadId = vn.threadId;
    const payload = { data: vn.dataUrl, dur: vn.durSec || 1, mime: vn.mime || 'video/webm' };
    closeVideoNote();
    ui.modal = null; renderModal();
    if (typeof sendVideoNote === 'function') sendVideoNote(threadId, payload);
  },
  async 'group-new'() {
    if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !Backend.client) { toast('Группы доступны в облачном режиме.'); return; }
    const title = window.prompt('Название группы:'); if (title === null) return;
    const raw = window.prompt('Ники участников через запятую (например @anna, @ivan):'); if (raw === null) return;
    const handles = raw.split(/[,\s]+/).map(s => s.replace(/^@/, '').trim().toLowerCase()).filter(Boolean);
    const ids = handles.map(h => { const u = state.users.find(x => String(x.handle || '').toLowerCase() === h); return u ? u.id : null; }).filter(Boolean);
    try {
      const res = await Backend.client.rpc('create_group_chat', { p_title: String(title || '').trim() || 'Группа', p_member_ids: ids });
      if (res && res.error) throw new Error(res.error.message || String(res.error));
      await Backend.refresh();
      if (res && res.data) go('messages/' + res.data); else render();
      toast('Группа создана.');
    } catch (e) { toast('Не удалось создать группу: ' + ((e && e.message) || e)); }
  },
  async 'group-rename'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const title = window.prompt('Новое название группы:', t.title || 'Группа'); if (title === null) return;
    try { const r = await Backend.client.rpc('group_set_title', { p_conv: t.id, p_title: String(title).trim() }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); render(); toast('Название изменено.'); } catch (e) { toast('Не удалось переименовать: ' + ((e && e.message) || e)); }
  },
  'group-info'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const lines = (t.groupMembers || []).map(m => { const u = userById(m.userId); return (u ? u.name + ' (@' + u.handle + ')' : m.userId) + (m.role === 'owner' ? ' — создатель' : m.role === 'admin' ? ' — админ' : ''); });
    window.alert('Участники группы:\n' + lines.join('\n'));
  },
  async 'group-add'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const query = window.prompt('Поиск участника: введите имя или ник:'); if (query === null) return;
    const q = String(query).replace(/^@/, '').trim().toLowerCase(); if (!q) return;
    const matches = state.users.filter(x => !t.participants.includes(x.id) && ((String(x.name || '').toLowerCase().indexOf(q) !== -1) || (String(x.handle || '').toLowerCase().indexOf(q) !== -1))).slice(0, 20);
    if (!matches.length) { toast('Пользователь не найден.'); return; }
    let u = matches[0];
    if (matches.length > 1) { const pick = window.prompt('Найдено несколько — введите номер:\n' + matches.map(function (x, i) { return (i + 1) + '. ' + x.name + ' (@' + x.handle + ')'; }).join('\n'), '1'); if (pick === null) return; u = matches[parseInt(pick, 10) - 1]; if (!u) { toast('Неверный номер.'); return; } }
    try { const r = await Backend.client.rpc('group_add_member', { p_conv: t.id, p_user: u.id }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); render(); toast('Участник добавлен.'); } catch (e) { toast('Не удалось добавить: ' + ((e && e.message) || e)); }
  },
  async 'group-admin'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const h = window.prompt('Кого сделать админом? Ник (@handle):'); if (h === null) return;
    const u = state.users.find(x => String(x.handle || '').toLowerCase() === h.replace(/^@/, '').trim().toLowerCase()); if (!u) { toast('Пользователь не найден.'); return; }
    try { const r = await Backend.client.rpc('group_set_admin', { p_conv: t.id, p_user: u.id, p_admin: true }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); render(); toast('Права админа выданы.'); } catch (e) { toast('Не удалось назначить: ' + ((e && e.message) || e)); }
  },
  async 'group-kick'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const h = window.prompt('Кого исключить? Ник (@handle):'); if (h === null) return;
    const u = state.users.find(x => String(x.handle || '').toLowerCase() === h.replace(/^@/, '').trim().toLowerCase()); if (!u) { toast('Пользователь не найден.'); return; }
    try { const r = await Backend.client.rpc('group_remove_member', { p_conv: t.id, p_user: u.id }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); render(); toast('Участник исключён.'); } catch (e) { toast('Не удалось исключить: ' + ((e && e.message) || e)); }
  },
  async 'group-leave'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    if (!window.confirm('Выйти из группы?')) return;
    try { const r = await Backend.client.rpc('group_remove_member', { p_conv: t.id, p_user: state.currentUserId }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); go('messages'); toast('Вы вышли из группы.'); } catch (e) { toast('Не удалось выйти: ' + ((e && e.message) || e)); }
  },
  'open-chat-theme'() {
    if (ui.view !== 'messages' || !ui.param) return;
    const t = state.threads.find(x => x.id === ui.param);
    if (t && t.kind === 'group') { const me = viewer(); if (!(t.ownerId === me.id || (t.admins || []).indexOf(me.id) !== -1)) { toast('Менять фон группы могут только создатель и админы.'); return; } }
    ui.modal = { type: 'chat-theme', threadId: ui.param };
    renderModal();
  },
  async 'chat-wall-set'(el) {
    const tid = (ui.modal && ui.modal.threadId) || ui.param; if (!tid) return;
    const id = el.dataset.wall || 'default';
    const t = state.threads.find(x => x.id === tid);
    if (t && t.kind === 'group') {
      if (!(t.ownerId === viewer().id || (t.admins || []).indexOf(viewer().id) !== -1)) { toast('Менять фон группы могут только создатель и админы.'); return; }
      try { const r = await Backend.client.rpc('group_set_wall', { p_conv: tid, p_type: id === 'default' ? null : 'preset', p_value: id === 'default' ? null : id }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); ui.modal = null; renderModal(); render(); toast(id === 'default' ? 'Обои группы сброшены.' : 'Обои группы изменены.'); } catch (e) { toast('Не удалось изменить фон: ' + ((e && e.message) || e)); }
      return;
    }
    if (id === 'default') setChatWall(tid, null);
    else if (!setChatWall(tid, { type: 'preset', value: id })) return;
    ui.modal = null; renderModal(); render();
    toast(id === 'default' ? 'Обои чата сброшены.' : 'Обои чата изменены.');
  },
  async 'chat-wall-clear'() {
    const tid = (ui.modal && ui.modal.threadId) || ui.param; if (!tid) return;
    const t = state.threads.find(x => x.id === tid);
    if (t && t.kind === 'group') {
      if (!(t.ownerId === viewer().id || (t.admins || []).indexOf(viewer().id) !== -1)) { toast('Менять фон группы могут только создатель и админы.'); return; }
      try { const r = await Backend.client.rpc('group_set_wall', { p_conv: tid, p_type: null, p_value: null }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); ui.modal = null; renderModal(); render(); toast('Обои группы убраны.'); } catch (e) { toast('Не удалось убрать фон: ' + ((e && e.message) || e)); }
      return;
    }
    setChatWall(tid, null);
    ui.modal = null; renderModal(); render();
    toast('Обои чата убраны.');
  },
  'msg-drop-voice'() {
    ui.voice = null;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
  },
  'msg-drop-ref'() {
    ui.msgRef = null;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
  },
  'msg-drop-reply'() {
    ui.replyTo = null;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
    const mi = $('#msg-input'); if (mi) { try { mi.focus(); } catch (e) { /* ignore */ } }
  },
  'msg-reply'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const m = t.messages.find(x => x.id === el.dataset.id); if (!m) return;
    const sender = userById(m.from);
    const st = (typeof isNYSticker === 'function' && isNYSticker(m.text)) ? 'Новогодний стикер ' + m.text : '';
    ui.replyTo = { threadId: t.id, id: m.id, name: sender.name, text: st || (m.video ? 'Видеосообщение' : (m.audio ? 'Голосовое сообщение' : (m.image ? 'Фото' : (m.text || 'Вложение')))) };
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
    const mi = $('#msg-input'); if (mi) { try { mi.focus(); } catch (e) { /* ignore */ } }
  },
  async 'msg-react'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread);
    const m = t && t.messages.find(x => x.id === el.dataset.id);
    if (!t || !m || !el.dataset.emoji) return;
    if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !Backend.client) { toast('Реакции доступны в облачном режиме.'); return; }
    try {
      const res = await Backend.client.rpc('toggle_message_reaction', { p_message_id: m.id, p_emoji: el.dataset.emoji });
      if (res && res.error) throw new Error(res.error.message || String(res.error));
      m.reactions = (res && res.data && typeof res.data === 'object') ? res.data : {};
      render();
    } catch (e) { toast('Не удалось поставить реакцию: ' + ((e && e.message) || e)); }
  },
  'msg-drop-video'() {
    ui.video = null;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
  },
  'chat-pin'(el) { const id = el.dataset.thread; const on = !chatPref(id).pinned; setChatPref(id, 'pinned', on); render(); toast(on ? 'Чат закреплён.' : 'Чат откреплён.'); },
  'chat-mute'(el) { const id = el.dataset.thread; const on = !chatPref(id).muted; setChatPref(id, 'muted', on); render(); toast(on ? 'Уведомления чата отключены.' : 'Уведомления чата включены.'); },
  'chat-archive'(el) { const id = el.dataset.thread; const on = !chatPref(id).archived; setChatPref(id, 'archived', on); if (on && ui.param === id) { ui.param = null; if (ui.view === 'messages') go('messages'); } render(); toast(on ? 'Чат в архиве.' : 'Чат возвращён из архива.'); },
  'chat-archive-toggle'() { ui.msgArchive = !ui.msgArchive; render(); },
  'chat-gallery'(el) { ui.modal = { type: 'chat-gallery', threadId: el.dataset.thread, label: 'Фото и видео' }; renderModal(); },
  'msg-quick'(el) { const ta = document.getElementById('msg-input'); if (ta) { ta.value = el.dataset.text || ''; try { ta.focus(); } catch (e) { /* ignore */ } } },
  'chat-jump-unread'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const first = t.messages.find(x => x.from !== state.currentUserId); if (!first) return;
    const node = document.getElementById('msg-' + first.id);
    if (node) { try { node.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ } node.classList.add('flash'); setTimeout(function () { try { node.classList.remove('flash'); } catch (e) { /* ignore */ } }, 2600); }
  },
  'chat-disappear'(el) { const id = el.dataset.thread; const on = !chatPref(id).disappear; setChatPref(id, 'disappear', on); render(); toast(on ? 'Исчезающие сообщения включены (24 часа).' : 'Исчезающие сообщения выключены.'); },
  async 'msg-edit'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const m = t.messages.find(x => x.id === el.dataset.id); if (!m || m.from !== state.currentUserId) return;
    const text = window.prompt('Изменить сообщение:', m.text || ''); if (text === null) return;
    const clean = String(text).trim().slice(0, 2000); if (!clean) { toast('Текст сообщения не может быть пустым.'); return; }
    try {
      if (Backend.mode === 'supabase' && Backend.client) { const r = await Backend.client.from('messages').update({ text: clean }).eq('id', m.id); if (r.error) throw new Error(r.error.message || String(r.error)); }
      m.text = clean; m.edited = true; render(); toast('Сообщение изменено.');
    } catch (e) { toast('Не удалось изменить: ' + ((e && e.message) || e)); }
  },
  async 'msg-forward'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const m = t.messages.find(x => x.id === el.dataset.id); if (!m) return;
    const list = state.threads.filter(x => x.id !== t.id && x.participants.indexOf(state.currentUserId) !== -1);
    if (!list.length) { toast('Нет других чатов для пересылки.'); return; }
    const ans = window.prompt('Куда переслать? Введите номер:\n' + list.map(function (x, i) { return (i + 1) + '. ' + threadPeer(x).name; }).join('\n'), '1');
    if (ans === null) return; const idx = parseInt(ans, 10) - 1; const target = list[idx]; if (!target) { toast('Неверный номер чата.'); return; }
    try { await dbSendMessage(target.id, { text: m.text || '', image: m.image || null }); render(); toast('Сообщение переслано.'); } catch (e) { toast('Не удалось переслать: ' + ((e && e.message) || e)); }
  },
  'call-history'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    if (t.kind === 'group') { toast('История звонков доступна в личных чатах.'); return; }
    const peer = threadPeer(t); const list = (typeof callHistoryFor === 'function') ? callHistoryFor(peer.id) : [];
    if (!list.length) { toast('Звонков с этим пользователем пока не было.'); return; }
    const lines = list.map(function (c, i) { const d = new Date(c.at); const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); const type = c.dir === 'out' ? 'Исходящий' : (c.status === 'missed' ? 'Пропущенный' : 'Входящий'); return (i + 1) + '. ' + type + (c.video ? ' (видео)' : '') + ' · ' + hm + (c.dur ? ' · ' + Math.floor(c.dur / 60) + ':' + String(c.dur % 60).padStart(2, '0') : ''); }).join('\n');
    window.alert('История звонков:\n' + lines);
  },
  'chat-search'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const q = window.prompt('Поиск по сообщениям чата:'); if (q === null) return;
    const s = String(q).trim().toLowerCase(); if (!s) return;
    const hits = t.messages.filter(m => String(m.text || '').toLowerCase().indexOf(s) !== -1);
    if (!hits.length) { toast('Сообщения не найдены.'); return; }
    const m = hits[hits.length - 1]; const node = document.getElementById('msg-' + m.id);
    if (node) { try { node.scrollIntoView({ block: 'center' }); } catch (e) { } node.classList.add('flash'); setTimeout(function () { try { node.classList.remove('flash'); } catch (e) { } }, 2600); }
    toast('Найдено сообщений: ' + hits.length);
  },
  async 'msg-pin'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const m = t.messages.find(x => x.id === el.dataset.id); if (!m) return;
    const on = !m.pinned;
    try {
      if (Backend.mode === 'supabase' && Backend.client) { const r = await Backend.client.from('messages').update({ pinned_at: on ? new Date().toISOString() : null, pinned_by: on ? state.currentUserId : null }).eq('id', m.id); if (r.error) throw new Error(r.error.message || String(r.error)); }
      m.pinned = on; render(); toast(on ? 'Сообщение закреплено.' : 'Сообщение откреплено.');
    } catch (e) { toast('Не удалось закрепить: ' + ((e && e.message) || e)); }
  },
  'msg-copy'(el) {
    const t = state.threads.find(x => x.id === el.dataset.thread); if (!t) return;
    const m = t.messages.find(x => x.id === el.dataset.id); if (!m || !m.text) return;
    const fallback = () => toast('Текст сообщения: ' + m.text.slice(0, 80));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m.text).then(() => toast('Текст сообщения скопирован.'), fallback);
    else fallback();
  },
  async 'msg-delete'(el) {
    const threadId = el.dataset.thread, msgId = el.dataset.id;
    try { await dbDeleteMessage(threadId, msgId); toast('Сообщение удалено.'); render(); }
    catch (e) { toast('Не удалось удалить сообщение: ' + ((e && e.message) || e)); }
  },
  'msg-jump'(el) {
    const threadId = el.dataset.thread, msgId = el.dataset.msg;
    if (ui.param === threadId && ui.view === 'messages') {
      const node = $('#msg-' + msgId);
      if (node) {
        try { node.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
        node.classList.add('flash');
        setTimeout(function () { try { node.classList.remove('flash'); } catch (e) { /* ignore */ } }, 2600);
      }
      return;
    }
    ui.jumpMsg = msgId;
    go('messages/' + threadId);
  },
  'open-report'(el) {
    if (!needAuth('Войдите, чтобы отправить жалобу.')) return;
    const me = meUser(); if (!me) return;
    const kind = el.dataset.kind, id = el.dataset.id;
    if ((state.reports || []).some(r => r.userId === me.id && r.kind === kind && r.targetId === id)) {
      toast('Вы уже отправляли жалобу на этот объект. Модерация рассмотрит её.');
      return;
    }
    ui.modal = { type: 'report', kind: kind, id: id, label: 'Жалоба' };
    renderModal();
  },
  async 'net-on'() {
    state.settings.offline = false;
    const n = await flushQueue();
    save(); render();
    toast(n ? 'Соединение восстановлено. Отправлено сообщений: ' + n + '.' : 'Соединение восстановлено.');
  },
  async 'flush-queue'() {
    const n = await flushQueue(); save(); render();
    toast(n ? 'Отправлено сообщений: ' + n + '.' : 'Очередь пуста.');
  },
  'msg-about'(el) {
    if (!needAuth('Войдите, чтобы написать автору.')) return;
    const kind = el.dataset.kind, id = el.dataset.id, me = meUser();
    let owner = null, draft = '', ref = null;
    if (kind === 'user') {
      owner = userById(id);
      draft = 'Здравствуйте! Мне нравятся ваши работы — хочу обсудить заказ.';
    } else if (kind === 'product') {
      const p = state.products.find(x => x.id === id); if (!p) return;
      owner = userById(p.userId);
      draft = 'Здравствуйте! Интересует «' + p.title + '» (' + money(p.price) + '). Подскажите, пожалуйста, по срокам и доставке.';
      ref = { type: 'product', id: p.id };
    } else if (kind === 'service') {
      const s = state.services.find(x => x.id === id); if (!s) return;
      owner = userById(s.userId);
      draft = 'Здравствуйте! Интересует услуга «' + s.title + '». Расскажите, пожалуйста, подробнее об условиях.';
      ref = { type: 'service', id: s.id };
    } else if (kind === 'work') {
      const w = state.works.find(x => x.id === id); if (!w) return;
      owner = userById(w.userId);
      draft = 'Здравствуйте! Мне очень нравится работа «' + w.title + '». Хочу обсудить возможный заказ.';
    } else return;
    if (!owner || owner.id === me.id) { toast('Это ваша работа — написать самому себе нельзя.'); return; }
    openChatWith(owner.id, draft, ref);
  },

  /* profile */
  'profile-tab'(el) {
    const tab = el.dataset.tab;
    const uid = ui.profileFor || state.currentUserId;
    if (['saved', 'stats'].indexOf(tab) !== -1 && uid !== state.currentUserId) return;
    ui.profileTab = tab; ui.profileFor = uid;
    setHashSilently(uid === state.currentUserId ? '#/profile/' + tab : '#/profile/' + uid + '/' + tab);
    render();
  },
  'open-edit-profile'() { openModal({ type: 'edit-profile', label: 'Редактирование профиля' }); },
  'open-add-work'() { openModal({ type: 'add-work', label: 'Новая работа в портфолио' }); },
  async 'remove-avatar'() {
    try { await dbRemoveAvatar(); toast('Аватар сброшен.'); render(); }
    catch (e) { toast('Не удалось сбросить аватар: ' + ((e && e.message) || e)); }
  },
  async 'remove-cover'() {
    try { await dbRemoveCover(); toast('Обложка сброшена.'); render(); }
    catch (e) { toast('Не удалось сбросить обложку: ' + ((e && e.message) || e)); }
  },
  'open-status'() { ui.modal = { type: 'status', label: 'Статус профиля' }; ui.statusBg = null; renderModal(); },
  'status-bg'(el) {
    const bg = el.dataset.bg || '';
    if (!bg) return;
    ui.statusBg = bg;
    document.querySelectorAll('.status-bg-item').forEach(function (b) { b.classList.toggle('active', b.dataset.bg === bg); });
    const pv = document.getElementById('status-preview'); if (pv) pv.style.background = bg;
  },
  'status-save'() {
    const me = meUser(), inp = document.getElementById('st-text'), err = document.getElementById('st-error');
    const text = ((inp && inp.value) || '').trim().slice(0, 80);
    if (!text) { if (err) err.textContent = 'Напишите текст статуса.'; return; }
    const cur = getProfileStatus(me.id) || { bg: 'linear-gradient(135deg,#5b7cfa,#a35bfa)' };
    setProfileStatus(me.id, { text: text, bg: ui.statusBg || cur.bg });
    ui.modal = null; ui.statusBg = null; renderModal(); render(); toast('Статус сохранён.');
  },
  'status-clear'() {
    const me = meUser();
    setProfileStatus(me.id, null);
    ui.modal = null; ui.statusBg = null; renderModal(); render(); toast('Статус убран.');
  },
  'open-follows'(el) {
    ui.modal = { type: 'follows', kind: el.dataset.kind === 'following' ? 'following' : 'followers', id: el.dataset.id || state.currentUserId };
    renderModal();
  },
  'open-edit-product'(el) { ui.modal = { type: 'edit-product', id: el.dataset.id, label: 'Редактировать товар' }; renderModal(); },
  'open-edit-service'(el) { ui.modal = { type: 'edit-service', id: el.dataset.id, label: 'Редактировать услугу' }; renderModal(); },
  'open-edit-work'(el) { ui.modal = { type: 'edit-work', id: el.dataset.id, label: 'Редактировать работу' }; renderModal(); },
  'delete-product'(el) {
    ui.modal = { type: 'confirm', title: 'Удалить товар?', text: 'Товар исчезнет из магазина и профиля. Заказы по нему останутся в истории.', confirmAction: 'do-delete-product', confirmLabel: 'Удалить', label: 'Удаление товара', productId: el.dataset.id };
    renderModal();
  },
  async 'do-delete-product'() {
    const id = ui.modal && ui.modal.productId; if (!id) return;
    try { await dbDeleteProduct(id); } catch (e) { toast('Не удалось удалить товар: ' + ((e && e.message) || e)); return; }
    ui.modal = null; renderModal(); toast('Товар удалён.'); render();
  },
  'delete-service'(el) {
    ui.modal = { type: 'confirm', title: 'Удалить услугу?', text: 'Услуга исчезнет из магазина и профиля. Заказы по ней останутся в истории.', confirmAction: 'do-delete-service', confirmLabel: 'Удалить', label: 'Удаление услуги', serviceId: el.dataset.id };
    renderModal();
  },
  async 'do-delete-service'() {
    const id = ui.modal && ui.modal.serviceId; if (!id) return;
    try { await dbDeleteService(id); } catch (e) { toast('Не удалось удалить услугу: ' + ((e && e.message) || e)); return; }
    ui.modal = null; renderModal(); toast('Услуга удалена.'); render();
  },
  'delete-work'(el) {
    ui.modal = { type: 'confirm', title: 'Удалить работу?', text: 'Работа исчезнет из портфолио и обзора. Это действие нельзя отменить.', confirmAction: 'do-delete-work', confirmLabel: 'Удалить', label: 'Удаление работы', workId: el.dataset.id };
    renderModal();
  },
  async 'do-delete-work'() {
    const id = ui.modal && ui.modal.workId; if (!id) return;
    try { await dbDeleteWork(id); } catch (e) { toast('Не удалось удалить работу: ' + ((e && e.message) || e)); return; }
    ui.modal = null; renderModal(); toast('Работа удалена.'); render();
  },

  /* onboarding */
  'onboard-profile'() {
    ui.onboardPending = false; closeModal(); ui.profileTab = null; ui.profileFor = state.currentUserId;
    go('profile');
    setTimeout(function () {
      try { if (state.currentUserId && ui.view === 'profile') openModal({ type: 'edit-profile', label: 'Редактирование профиля' }); } catch (e) { /* ignore */ }
    }, 90);
  },
  'onboard-work'() {
    ui.onboardPending = false; closeModal();
    ui.createTab = 'post'; ui.pending = ((formDrafts.post && formDrafts.post.images) || []).slice();
    go('create');
  },
  'onboard-explore'() { ui.onboardPending = false; closeModal(); ui.exploreTab = 'authors'; go('explore'); },

  /* notifications */
  async 'notif-open'(el) {
    const n = state.notifications.find(x => x.id === el.dataset.id); if (!n) return;
    await dbMarkNotifRead(n.id);
    ui.modal = null; renderModal();
    if (n.link) go(n.link); else render();
  },
  async 'notif-read-all'() { await dbMarkAllNotifsRead(); toast('Уведомления прочитаны.'); },

  /* Запрос разрешения на уведомления (окно как в обычном приложении) */
  async 'notif-allow'() {
    if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !state.currentUserId) {
      toast('Уведомления работают в облачном режиме после входа в аккаунт.');
      return;
    }
    if (typeof pushSupported === 'function' && !pushSupported()) {
      ui.modal = { type: 'notif-prompt', mode: 'unsupported' }; renderModal();
      return;
    }
    let res = { ok: false };
    try { res = await enablePushSubscription(true); } catch (e) { res = { ok: false, reason: 'error', error: (e && e.message) || String(e) }; }
    if (res && res.ok) {
      state.settings.browserNotif = true; save();
      closeModal();
      toast('Уведомления включены — они придут, даже когда приложение закрыто.');
      if (typeof refreshPushStatusUI === 'function') setTimeout(refreshPushStatusUI, 50);
      return;
    }
    if (res && res.reason === 'denied') { ui.modal = { type: 'notif-prompt', mode: 'denied' }; renderModal(); return; }
    if (res && res.reason === 'unsupported') { ui.modal = { type: 'notif-prompt', mode: 'unsupported' }; renderModal(); return; }
    if (res && res.reason === 'prompt') {
      try { localStorage.setItem('bloom-notif-prompt-tried', '1'); } catch (e) { /* ignore */ }
      ui.modal = { type: 'notif-prompt', mode: 'manual' }; renderModal();
      return;
    }
    if (res && res.reason === 'nosw') { toast('Не удалось подключить Service Worker — обновите страницу (закройте и откройте сайт заново) и повторите.'); return; }
    if (res && res.reason === 'save') { toast('Уведомления разрешены, но подписка не сохранилась на сервере: ' + ((res && res.error) || 'ошибка') + '. Проверьте интернет и войдите в аккаунт.'); return; }
    toast('Не удалось включить уведомления: ' + ((res && res.error) || 'попробуйте ещё раз.'));
  },
  'notif-later'() {
    if (typeof snoozeNotifPrompt === 'function') snoozeNotifPrompt(24 * 3600 * 1000);
    closeModal();
    toast('Напомним позже — включить можно в «Настройках → Уведомления».');
  },
  async 'notif-recheck'() { return ACTIONS['notif-allow'](); },

  /* Проверка push-уведомлений на этом устройстве */
  async 'push-test'() {
    if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !state.currentUserId || !Backend.client) {
      toast('Сейчас демо-режим: уведомления на телефон не отправляются. Войдите в аккаунт и повторите.');
      return;
    }
    toast('Проверяю уведомления…');
    let res = { ok: false };
    try { res = await enablePushSubscription(true); } catch (e) { res = { ok: false, reason: 'error', error: (e && e.message) || String(e) }; }
    if (!res || !res.ok) {
      if (typeof refreshPushStatusUI === 'function') refreshPushStatusUI();
      if (res && res.reason === 'save') { toast('Не удалось сохранить подписку на сервере: ' + ((res && res.error) || 'ошибка')); return; }
      if (res && res.reason === 'denied') { toast('Уведомления запрещены в настройках браузера или телефона для этого сайта.'); return; }
      if (res && res.reason === 'unsupported' && typeof pushUnsupportedHint === 'function') { toast(pushUnsupportedHint()); return; }
      if (res && res.reason === 'nosw') { toast('Не удалось подключить Service Worker — обновите страницу и повторите.'); return; }
      if (res && res.reason === 'prompt') { ui.modal = { type: 'notif-prompt', mode: 'manual' }; renderModal(); return; }
      toast('Не удалось включить push: ' + ((res && res.error) || 'проверьте интернет и попробуйте снова.'));
      return;
    }
    try {
      const base = { user_id: state.currentUserId, actor_id: null, type: 'test', text: 'Проверочное уведомление из Bloom Studio — всё работает!', link: 'notifications' };
      let ins = await Backend.client.from('notifications').insert(base);
      if (ins && ins.error) ins = await Backend.client.from('notifications').insert(Object.assign({}, base, { actor_id: state.currentUserId }));
      if (ins && ins.error) { toast('Ошибка отправки проверки: ' + (ins.error.message || 'ошибка')); return; }
      toast('Проверочное уведомление отправлено — оно должно прийти на телефон в течение нескольких секунд.');
      try { Backend.refresh(); } catch (e) { /* ignore */ }
    } catch (e) {
      toast('Ошибка отправки проверки: ' + ((e && e.message) || e));
    }
    if (typeof refreshPushStatusUI === 'function') setTimeout(refreshPushStatusUI, 300);
  },

  /* PWA: установка и обновление приложения */
  'check-update'() { return checkAppUpdate(true); },
  'call-audio'(el) {
    const t = state.threads.find(x => x.id === (el.dataset.thread || ui.param));
    const peer = t ? threadPeer(t) : null;
    if (peer && typeof startCall === 'function') startCall(peer.id, false);
  },
  'call-video'(el) {
    const t = state.threads.find(x => x.id === (el.dataset.thread || ui.param));
    const peer = t ? threadPeer(t) : null;
    if (peer && typeof startCall === 'function') startCall(peer.id, true);
  },
  'install-app'() {
    const p = window.__bloomInstallPrompt;
    if (p && typeof p.prompt === 'function') { try { p.prompt(); } catch (e) { /* ignore */ } return; }
    toast('Откройте меню браузера и выберите «Установить приложение» или «На экран „Домой“».');
  }
};

function handleAction(el, e) {
  const fn = ACTIONS[el.dataset.action];
  if (fn) { try { const r = fn(el, e); if (r && typeof r.catch === 'function') r.catch(err => toast('Ошибка: ' + ((err && err.message) || err))); } catch (err) { toast('Ошибка: ' + ((err && err.message) || err)); } }
}

/* ---------- auth submit ---------- */
async function handleAuthSubmit(form) {
  const mode = form.dataset.mode;
  const fd = new FormData(form);
  const email = String(fd.get('email') || '').trim().toLowerCase();
  const pass = String(fd.get('password') || '');
  const err = $('#auth-error'), ok = $('#auth-ok');
  const fail = m => { if (ok) ok.classList.remove('show'); if (err) { err.textContent = m; err.classList.add('show'); } };
  const succeed = m => { if (err) err.classList.remove('show'); if (ok) { ok.textContent = m; ok.classList.add('show'); } };
  const btn = form.querySelector('button[type="submit"]');

  if (Backend.mode === 'supabase') {
    if (pass.length < 6) return fail('Пароль должен быть не короче 6 символов.');
    if (mode === 'recovery') {
      if (btn) { btn.disabled = true; btn.textContent = 'Сохраняем…'; }
      const res = await authUpdatePassword(pass);
      if (btn) { btn.disabled = false; btn.textContent = 'Сохранить пароль'; }
      if (res.error) return fail(res.error);
      toast('Пароль обновлён. Вы вошли в аккаунт.');
      ui.recovering = false;
      go('home');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Проверьте email — похоже, в нём опечатка.');
    let name = '', handle = '';
    if (mode === 'register') {
      name = String(fd.get('name') || '').trim();
      handle = String(fd.get('handle') || '').trim().replace(/^@/, '');
      if (name.length < 2) return fail('Напишите имя — минимум 2 символа.');
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) return fail('Никнейм: 3–20 символов, латиница, цифры и подчёркивание.');
      if (state.users.some(u => u.handle.toLowerCase() === handle.toLowerCase())) return fail('Такой никнейм уже занят. Придумайте другой.');
    }
    if (btn) { btn.disabled = true; btn.textContent = mode === 'register' ? 'Создаём аккаунт…' : 'Входим…'; }
    let res;
    try { res = mode === 'register' ? await authSignUp(email, pass, name, handle) : await authSignIn(email, pass); }
    catch (e) { res = { error: translateAuthError(e && e.message) }; }
    if (btn) { btn.disabled = false; btn.textContent = mode === 'register' ? 'Создать аккаунт' : 'Войти'; }
    if (res.error) return fail(res.error);
    if (res.confirm) return succeed(res.message);
    ui.authMode = 'login'; ui.authEmail = '';
    if (mode === 'register') state.settings.onboarded = false;
    if (!state.settings.onboarded) ui.onboardPending = true;
    toast(mode === 'register' ? 'Аккаунт создан. Добро пожаловать в Bloom Studio!' : 'С возвращением!');
    go('home');
    return;
  }

  /* демо-режим: локальные аккаунты */
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Проверьте email — похоже, в нём опечатка.');
  if (pass.length < 6) return fail('Пароль должен быть не короче 6 символов.');
  if (mode === 'register') {
    const name = String(fd.get('name') || '').trim();
    const handle = String(fd.get('handle') || '').trim().replace(/^@/, '');
    if (name.length < 2) return fail('Напишите имя — минимум 2 символа.');
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) return fail('Никнейм: 3–20 символов, латиница, цифры и подчёркивание.');
    if (state.users.some(u => u.handle.toLowerCase() === handle.toLowerCase())) return fail('Такой никнейм уже занят. Придумайте другой.');
    if (state.auth[email]) return fail('Аккаунт с таким email уже существует. Войдите или укажите другой email.');
    const nu = { id: uid('u'), name: name, handle: handle, tone: state.users.length % 8, bio: '', dirs: [], links: [], following: [], saved: [], seenStories: [], avatar: null };
    state.users.push(nu);
    state.auth[email] = { password: pass, userId: nu.id };
    state.currentUserId = nu.id;
    state.settings.onboarded = false; ui.onboardPending = true;
    save();
    ui.authMode = 'login'; ui.authEmail = ''; ui.authName = ''; ui.authHandle = '';
    go('home');
    toast('Аккаунт создан. Добро пожаловать в Bloom Studio!');
  } else {
    const acc = state.auth[email];
    if (!acc || acc.password !== pass) return fail('Неверный email или пароль. Демо-доступ: demo@bloom.studio · bloom123');
    state.currentUserId = acc.userId; save();
    ui.authEmail = '';
    toast('С возвращением!');
    go('home');
  }
}

/* ---------- form submits ---------- */
document.addEventListener('submit', async function (e) {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const kind = f.dataset.form;
  const me = meUser();

  if (kind === 'auth') return handleAuthSubmit(f);
  if (kind === 'message') return sendMessage(f.dataset.thread, f);
  if (kind === 'post' || kind === 'story' || kind === 'product' || kind === 'service') return publishFromForm(kind, f);
  if (typeof handleExtraSubmit === 'function' && await handleExtraSubmit(kind, f)) return;
  if (!me) {
    if (kind === 'comment' || kind === 'report') needAuth('Войдите, чтобы продолжить.');
    return;
  }

  if (kind === 'report') {
    const fd = new FormData(f);
    const reason = String(fd.get('reason') || '').trim();
    const comment = ($('#report-comment') ? $('#report-comment').value.trim() : '');
    const err = $('#report-error');
    const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    if (!reason) return fail('Выберите причину жалобы.');
    const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try { await dbSubmitReport(f.dataset.kind, f.dataset.id, reason, comment.slice(0, 500)); }
    catch (e2) { if (btn) btn.disabled = false; return fail((e2 && e2.message) || 'Не удалось отправить жалобу.'); }
    ui.modal = null; renderModal();
    toast('Жалоба отправлена. Спасибо, модерация проверит материал.');
    render();
    return;
  }

  if (kind === 'comment') {
    const p = state.posts.find(x => x.id === f.dataset.id); if (!p) return;
    const inp = f.querySelector('#comment-input');
    const text = (inp ? inp.value : '').trim();
    if (!text) { toast('Напишите комментарий.'); if (inp) inp.focus(); return; }
    await dbAddComment(p.id, text);
    return;
  }

  if (kind === 'review') {
    const o = state.orders.find(x => x.id === f.dataset.id);
    const err = $('#review-error');
    const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    if (!o) return;
    const text = (f.querySelector('textarea') ? f.querySelector('textarea').value.trim() : '');
    if (!ui.ratingSel) return fail('Поставьте оценку от 1 до 5 звёзд.');
    if (text.length < 5) return fail('Напишите пару слов о работе — минимум 5 символов.');
    if (o.buyerId !== me.id || o.status !== 'completed') return fail('Отзыв можно оставить только после завершённого заказа, который вы оформили.');
    if (state.reviews.some(r => r.orderId === o.id)) return fail('Отзыв по этому заказу уже оставлен.');
    const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try { await dbAddReview(o, ui.ratingSel, text.slice(0, 800)); }
    catch (e2) { if (btn) btn.disabled = false; return fail((e2 && e2.message) || 'Не удалось опубликовать отзыв.'); }
    ui.reviewOrder = null; ui.ratingSel = 0;
    toast('Спасибо! Отзыв опубликован в профиле автора.');
    render();
    return;
  }

  if (kind === 'profile') {
    const err = $('#ep-error');
    const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    const name = $('#ep-name').value.trim(), handle = $('#ep-handle').value.trim().replace(/^@/, '');
    const bio = $('#ep-bio').value.trim();
    if (name.length < 2) return fail('Имя должно быть не короче 2 символов.');
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(handle)) return fail('Никнейм: 3–24 символа, латиница, цифры, точка или подчёркивание.');
    if (state.users.some(u => u.id !== me.id && u.handle.toLowerCase() === handle.toLowerCase())) return fail('Такой никнейм уже занят.');
    const dirs = $('#ep-dirs').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 6);
    const links = [];
    const lines = $('#ep-links').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 5);
    for (const line of lines) {
      const parts = line.split('|').map(s => s.trim());
      let label, url;
      if (parts.length > 1) { label = parts[0]; url = parts.slice(1).join('|').trim(); } else { label = parts[0]; url = parts[0]; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      try { new URL(url); } catch (e2) { return fail('Проверьте ссылку: ' + line); }
      links.push({ label: label || url, url: url });
    }
    const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try { await dbUpdateProfile({ name: name, handle: handle, bio: bio.slice(0, 400), dirs: dirs, links: links }); }
    catch (e2) { if (btn) btn.disabled = false; return fail((e2 && e2.message) || 'Не удалось сохранить профиль.'); }
    ui.modal = null; renderModal(); toast('Профиль сохранён.'); render();
    return;
  }

  if (kind === 'work') {
    const err = $('#aw-error');
    const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    const title = $('#aw-title').value.trim(), col = $('#aw-col').value.trim() || 'Без коллекции';
    const desc = $('#aw-desc').value.trim();
    if (!title) return fail('Укажите название работы.');
    if (!ui.pending.length) return fail('Добавьте изображение работы.');
    const btn = f.querySelector('button[type="submit"]'); if (btn) { btn.disabled = true; btn.textContent = 'Загружаем…'; }
    try {
      await dbAddWork({ title: title.slice(0, 80), collection: col.slice(0, 60), category: $('#aw-cat').value, desc: desc.slice(0, 600), image: ui.pending[0] });
    } catch (e2) {
      if (btn) { btn.disabled = false; btn.textContent = 'Добавить в портфолио'; }
      return fail((e2 && e2.message) || 'Не удалось добавить работу.');
    }
    ui.pending = []; ui.modal = null; renderModal();
    toast('Работа добавлена в портфолио.');
    ui.profileFor = me.id; ui.profileTab = 'portfolio';
    render();
    return;
  }

  if (kind === 'edit-product') {
    const p = state.products.find(x => x.id === f.dataset.id); if (!p || p.userId !== me.id) return;
    const err = $('#eprod-error'); const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    const title = $('#eprod-title').value.trim(), price = parseInt($('#eprod-price').value, 10), desc = $('#eprod-desc').value.trim();
    if (!title) return fail('Укажите название товара.');
    if (!price || price < 1) return fail('Укажите цену больше нуля.');
    const esec = $('#eprod-secret');
    try { await dbUpdateProduct(p.id, { title: title, price: price, category: $('#eprod-cat').value, desc: desc.slice(0, 600), secret: !!(esec && esec.checked) }); }
    catch (e2) { return fail((e2 && e2.message) || 'Не удалось сохранить товар.'); }
    ui.modal = null; renderModal(); toast('Товар обновлён.'); render();
    return;
  }

  if (kind === 'edit-service') {
    const s = state.services.find(x => x.id === f.dataset.id); if (!s || s.userId !== me.id) return;
    const err = $('#eserv-error'); const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    const title = $('#eserv-title').value.trim(), desc = $('#eserv-desc').value.trim();
    const from = parseInt($('#eserv-from').value, 10), to = parseInt($('#eserv-to').value, 10), term = $('#eserv-term').value.trim() || 'По договорённости';
    if (!title) return fail('Укажите название услуги.');
    if (!from || from < 1) return fail('Укажите цену «от» больше нуля.');
    if (to && to < from) return fail('Цена «до» не может быть меньше цены «от».');
    const esec2 = $('#eserv-secret');
    try { await dbUpdateService(s.id, { title: title, desc: desc, priceFrom: from, priceTo: to || null, term: term, secret: !!(esec2 && esec2.checked) }); }
    catch (e2) { return fail((e2 && e2.message) || 'Не удалось сохранить услугу.'); }
    ui.modal = null; renderModal(); toast('Услуга обновлена.'); render();
    return;
  }

  if (kind === 'edit-work') {
    const w = state.works.find(x => x.id === f.dataset.id); if (!w || w.userId !== me.id) return;
    const err = $('#ework-error'); const fail = m => { if (err) { err.textContent = m; err.classList.add('show'); } };
    const title = $('#ework-title').value.trim();
    if (!title) return fail('Укажите название работы.');
    try { await dbUpdateWork(w.id, { title: title.slice(0, 80), desc: $('#ework-desc').value.trim().slice(0, 600), collection: $('#ework-col').value.trim().slice(0, 60) || 'Без коллекции', category: $('#ework-cat').value }); }
    catch (e2) { return fail((e2 && e2.message) || 'Не удалось сохранить работу.'); }
    ui.modal = null; renderModal(); toast('Работа обновлена.'); render();
    return;
  }
});

/* ---------- change: uploads & settings ---------- */
function markDraftSavedUI() {
  const ds = $('#draft-status');
  if (ds) ds.innerHTML = icon('check') + 'Черновик сохранён · ' + fmtTime(formDrafts.savedAt);
}

async function handleImageFiles(kind, fileList) {
  const allowVideo = (kind === 'cover' || kind === 'chatWall' || kind === 'msgvideo');
  const files = Array.from(fileList || []).filter(f => f.type.indexOf('image/') === 0 || (allowVideo && f.type.indexOf('video/') === 0));
  if (!files.length) { toast(allowVideo ? 'Выберите изображение или видео.' : 'Выберите изображение: JPG, PNG или WebP.'); return; }
  const readAsDataUrl = function (f) { return new Promise(function (res, rej) { const r = new FileReader(); r.onload = function () { res(String(r.result || '')); }; r.onerror = function () { rej(new Error('Не удалось прочитать файл.')); }; r.readAsDataURL(f); }); };

  if (kind === 'stickerCreate') {
    try {
      const dataUrl = await compressImage(files[0], 512, 0.9);
      if (!dataUrl) { toast('Не удалось подготовить стикер.'); return; }
      const img = await new Promise(function (res, rej) { const im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('bad image')); }; im.src = dataUrl; });
      const size = Math.min(img.width, img.height, 320);
      const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
      const ctx = cv.getContext('2d');
      const sx = (img.width - size) / 2, sy = (img.height - size) / 2;
      ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
      try {
        const idata = ctx.getImageData(0, 0, size, size), d = idata.data;
        const r0 = d[0], g0 = d[1], b0 = d[2], tol = 42;
        for (let i = 0; i < d.length; i += 4) {
          if (Math.abs(d[i] - r0) < tol && Math.abs(d[i + 1] - g0) < tol && Math.abs(d[i + 2] - b0) < tol) d[i + 3] = 0;
        }
        const edge = (x, y) => x < 0 || y < 0 || x >= size || y >= size;
        for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
          const i = (y * size + x) * 4;
          if (d[i + 3] > 0) continue;
          if (d[i - 4 + 3] > 0 || d[i + 4 + 3] > 0 || d[i - size * 4 + 3] > 0 || d[i + size * 4 + 3] > 0) { d[i + 3] = 1; }
        }
        ctx.putImageData(idata, 0, 0);
      } catch (e) { /* фон не убран — оставляем фото как есть */ }
      const out = cv.toDataURL('image/png');
      let url = out;
      if (Backend.mode === 'supabase' && state.currentUserId) { try { url = await uploadImage(out, 'stickers'); } catch (e) { /* локальный стикер */ } }
      const list = getMyStickers(); list.unshift(url); saveMyStickers(list);
      ui.emojiTab = 'photo'; ui.emojiOpen = true;
      const slot = $('#chat-emoji-slot'); if (slot) slot.innerHTML = emojiPanelHTML(); else render();
      toast('Стикер создан — он в панели «Из фото».');
    } catch (e) { toast('Не удалось сделать стикер: ' + ((e && e.message) || e)); }
    return;
  }

  if (kind === 'avatar') {
    const d = await compressImage(files[0], 512, 0.85);
    if (!d) { toast('Не удалось прочитать файл.'); return; }
    try {
      await dbUploadAvatar(d);
      const box = $('#ep-avatar'); if (box) box.innerHTML = avatar(meUser(), 72);
      toast('Аватар обновлён. Не забудьте сохранить профиль.');
    } catch (e2) { toast('Не удалось загрузить аватар: ' + ((e2 && e2.message) || e2)); }
    return;
  }
  if (kind === 'cover') {
    const isVid = files[0].type.indexOf('video/') === 0;
    let d;
    if (isVid) {
      if (files[0].size > 20 * 1024 * 1024) { toast('Видео для обложки — не больше 20 МБ. Выберите файл короче.'); return; }
      try { d = await readAsDataUrl(files[0]); } catch (e3) { toast('Не удалось прочитать видео.'); return; }
    } else {
      d = await compressImage(files[0], 1600, 0.82);
      if (!d) { toast('Не удалось прочитать файл.'); return; }
    }
    try {
      await dbUploadCover(d);
      toast(isVid ? 'Живая видеообложка установлена.' : 'Обложка профиля обновлена.');
      render();
    } catch (e2) { toast('Не удалось загрузить обложку: ' + ((e2 && e2.message) || e2)); }
    return;
  }
  if (kind === 'msgvideo') {
    const f = files[0];
    if (f.size > 50 * 1024 * 1024) { toast('Видео — не больше 50 МБ. Выберите файл поменьше.'); return; }
    let d;
    try { d = await readAsDataUrl(f); } catch (e3) { toast('Не удалось прочитать видео.'); return; }
    let dur = 0;
    try {
      dur = await new Promise(function (res) {
        const v = document.createElement('video'); v.preload = 'metadata';
        v.onloadedmetadata = function () { res(v.duration || 0); };
        v.onerror = function () { res(0); };
        v.src = URL.createObjectURL(f);
      });
    } catch (e4) { dur = 0; }
    ui.video = { data: d, dur: dur || 0, kind: 'video' };
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML(); else render();
    return;
  }
  if (kind === 'msg') {
    const d = await compressImage(files[0], 1280, 0.8);
    if (!d) { toast('Не удалось прочитать файл.'); return; }
    ui.attach = d;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML(); else render();
    return;
  }
  if (kind === 'chatWall') {
    const isVid = files[0].type.indexOf('video/') === 0;
    let d;
    if (isVid) {
      if (files[0].size > 20 * 1024 * 1024) { toast('Видео для обоев — не больше 20 МБ.'); return; }
      try { d = await readAsDataUrl(files[0]); } catch (e3) { toast('Не удалось прочитать видео.'); return; }
    } else {
      d = await compressImage(files[0], 1600, 0.75);
      if (!d) { toast('Не удалось прочитать файл.'); return; }
    }
    const tid = (ui.modal && ui.modal.threadId) || ui.param; if (!tid) return;
    let val = d;
    try { if (Backend.mode === 'supabase') val = isVid ? await uploadVideo(d, 'walls') : await uploadImage(d, 'walls'); }
    catch (e2) { toast('Не удалось загрузить обои: ' + ((e2 && e2.message) || e2)); return; }
    const tw = state.threads.find(x => x.id === tid);
    if (tw && tw.kind === 'group') {
      const meNow = viewer(); if (!(tw.ownerId === meNow.id || (tw.admins || []).indexOf(meNow.id) !== -1)) { toast('Менять фон группы могут только создатель и админы.'); return; }
      try { const r = await Backend.client.rpc('group_set_wall', { p_conv: tid, p_type: isVid ? 'video' : 'image', p_value: val }); if (r.error) throw new Error(r.error.message || String(r.error)); await Backend.refresh(); ui.modal = null; renderModal(); render(); toast(isVid ? 'Живые видеообои группы установлены.' : 'Фон группы установлен.'); } catch (e) { toast('Не удалось загрузить фон: ' + ((e && e.message) || e)); }
      return;
    }
    if (!setChatWall(tid, { type: isVid ? 'video' : 'image', value: val })) return;
    ui.modal = null; renderModal(); render();
    toast(isVid ? 'Живые видеообои установлены.' : 'Свои обои чата установлены.');
    return;
  }
  if (kind === 'work') {
    const d = await compressImage(files[0], 1280, 0.8);
    if (!d) { toast('Не удалось прочитать файл.'); return; }
    ui.pending = [d];
    const box = $('#pending-thumbs'); if (box) box.innerHTML = thumbsHTML();
    return;
  }
  const limits = { post: 4, product: 1, service: 3, story: 1 };
  const limit = limits[kind] || 1;
  const room = limit - ui.pending.length;
  if (room <= 0) { toast('Достигнут лимит: не больше ' + limit + ' фото.'); return; }
  if (files.length > room) toast('Можно добавить не больше ' + limit + ' фото — лишние не загружены.');
  for (const f of files.slice(0, room)) {
    const d = await compressImage(f, 1280, 0.8);
    if (d) ui.pending.push(d);
  }
  const box = $('#pending-thumbs'); if (box) box.innerHTML = thumbsHTML();
  if (ui.view === 'create') { readCreateForm(ui.createTab); persistFormDrafts(); markDraftSavedUI(); }
}

document.addEventListener('change', async function (e) {
  const t = e.target;
  if (t.matches && t.matches('input[data-upload]')) {
    const kind = t.dataset.upload;
    const files = Array.from(t.files || []);
    t.value = '';
    if (kind === 'music') {
      if (!files[0]) return;
      if (!needAuth('Войдите, чтобы загружать треки.')) return;
      try {
        if (ui.view === 'create') readCreateForm(ui.createTab);
        toast('Загружаю трек…');
        const tr = await dbUploadMusic(files[0]);
        state.musicTracks = state.musicTracks || []; state.musicTracks.unshift(tr);
        const label = (tr.artist ? tr.artist + ' — ' : '') + tr.title;
        formDrafts.story.musicLabel = label; persistFormDrafts();
        render(); toast('Трек добавлен в библиотеку.');
      } catch (err) { toast('Не удалось загрузить трек: ' + ((err && err.message) || err)); }
      return;
    }
    await handleImageFiles(kind, files);
    return;
  }
  if (t.dataset && t.dataset.setting) {
    const key = t.dataset.setting, val = t.checked;
    if (key === 'offline') {
      state.settings.offline = val;
      let sent = 0;
      if (!val) sent = await flushQueue();
      save(); render();
      if (!val && sent) toast('Соединение восстановлено. Отправлено сообщений: ' + sent + '.');
    } else if (key === 'eco') {
      state.settings.eco = val; save(); render();
    } else if (key === 'newyear') {
      state.settings.newyear = val; save(); render();
    } else if (key === 'browserNotif') {
      if (val) {
        if (typeof pushSupported === 'function' && !pushSupported()) {
          state.settings.browserNotif = false; save(); render();
          toast(pushUnsupportedHint());
          return;
        }
        let res = { ok: false };
        try { res = await enablePushSubscription(true); } catch (e) { res = { ok: false, reason: 'error' }; }
        if (!res || !res.ok) {
          state.settings.browserNotif = false; save(); render();
          if (res && res.reason === 'denied') toast('Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и попробуйте снова.');
          else if (res && res.reason === 'prompt') toast('Нужно разрешить уведомления в запросе браузера.');
          else if (res && res.reason === 'save') toast('Подписка создана, но не сохранилась на сервере: ' + ((res && res.error) || 'ошибка') + '. Проверьте вход в аккаунт и интернет.');
          else if (res && res.reason === 'unsupported' && typeof pushUnsupportedHint === 'function') toast(pushUnsupportedHint());
          else toast('Не удалось включить уведомления: ' + ((res && res.error) || 'проверьте интернет и попробуйте снова.'));
          if (typeof refreshPushStatusUI === 'function') setTimeout(refreshPushStatusUI, 50);
          return;
        }
        state.settings.browserNotif = true; save(); render();
        toast(Backend.mode === 'supabase' ? 'Уведомления включены — они придут, даже когда приложение закрыто.' : 'Уведомления включены только при открытом приложении (демо-режим). Для push на телефон войдите в аккаунт.');
      } else {
        state.settings.browserNotif = false; save();
        if (typeof disablePushSubscription === 'function') { try { await disablePushSubscription(); } catch (e) { /* ignore */ } }
        render();
      }
      if (typeof refreshPushStatusUI === 'function') setTimeout(refreshPushStatusUI, 50);
    } else if (key.indexOf('notif.') === 0) {
      state.settings.notif[key.slice(6)] = val; save();
    }
  }
});

/* drag&drop и вставка изображений из буфера */
document.addEventListener('dragover', function (e) {
  const up = e.target && e.target.closest ? e.target.closest('.upload') : null;
  if (up) { e.preventDefault(); up.classList.add('dragover'); }
});
document.addEventListener('dragleave', function (e) {
  const up = e.target && e.target.closest ? e.target.closest('.upload') : null;
  if (up) up.classList.remove('dragover');
});
document.addEventListener('drop', async function (e) {
  const up = e.target && e.target.closest ? e.target.closest('.upload') : null;
  if (!up) return;
  e.preventDefault(); up.classList.remove('dragover');
  const inp = up.querySelector('input[data-upload]'); if (!inp) return;
  await handleImageFiles(inp.dataset.upload, e.dataTransfer && e.dataTransfer.files);
});
document.addEventListener('paste', async function (e) {
  const cd = e.clipboardData; if (!cd || !cd.items) return;
  const files = [];
  for (let i = 0; i < cd.items.length; i++) {
    const it = cd.items[i];
    if (it.kind === 'file' && it.type && it.type.indexOf('image/') === 0) { const f = it.getAsFile(); if (f) files.push(f); }
  }
  if (!files.length) return;
  let kind = null;
  if (ui.view === 'create') kind = ui.createTab || 'post';
  else if (ui.view === 'messages' && ui.param) kind = 'msg';
  if (!kind) return;
  e.preventDefault();
  await handleImageFiles(kind, files);
});

/* ---------- input: search, плашка, черновики, счётчики, автовысота ---------- */
const CREATE_FIELDS = ['f-post-text', 'f-post-cat', 'f-post-tags', 'f-post-vis', 'f-story-cap', 'f-prod-title', 'f-prod-price', 'f-prod-cat', 'f-prod-desc', 'f-serv-title', 'f-serv-desc', 'f-serv-from', 'f-serv-to', 'f-serv-term'];

/* отложенная запись в localStorage — не тормозит ввод */
let _saveTimer = null;
function scheduleSave() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(function () { _saveTimer = null; save(); }, 800);
}
let _draftTimer = null;
function schedulePersistDrafts() {
  if (_draftTimer) clearTimeout(_draftTimer);
  _draftTimer = setTimeout(function () {
    _draftTimer = null;
    persistFormDrafts();
    if (ui.view === 'create') markDraftSavedUI();
  }, 800);
}

document.addEventListener('input', function (e) {
  const t = e.target;
  if (t.id === 'f-story-music') { if (ui.view === 'create') { readCreateForm('story'); schedulePersistDrafts(); } return; }
  if (t.id === 'ideas-prompt') { ui.ideasQuery = t.value; return; }
  if (t.id === 'explore-search') {
    ui.exploreQuery = t.value;
    const box = $('#explore-results'); if (box) box.innerHTML = exploreResults();
    return;
  }
  if (t.id === 'msg-search') {
    ui.msgQuery = t.value;
    const box = $('#thread-results'); if (box) box.innerHTML = msgSearchResultsHTML();
    return;
  }
  if (t.id === 'palette-input') {
    const box = $('#palette-list'); if (box) box.innerHTML = paletteItemsHTML(t.value);
    return;
  }
  if (t.id === 'msg-input') {
    const f = t.closest('form[data-form="message"]');
    if (f) {
      state.drafts[f.dataset.thread] = t.value; if (Backend.mode === 'demo') scheduleSave();
      if (t.value.trim()) Backend.broadcastTyping(f.dataset.thread);
    }
  }
  if (t.tagName === 'TEXTAREA') {
    try { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 260) + 'px'; } catch (e2) { /* ignore */ }
  }
  if (t.id) {
    const cc = document.querySelector('.char-count[data-for="' + t.id + '"]');
    if (cc) {
      const max = parseInt(t.getAttribute('maxlength') || '0', 10);
      cc.textContent = t.value.length + (max ? ' / ' + max : '');
      cc.classList.toggle('over', !!max && t.value.length >= max);
    }
  }
  if (ui.view === 'create' && CREATE_FIELDS.indexOf(t.id) !== -1) {
    readCreateForm(ui.createTab); schedulePersistDrafts();
  }
});

/* ---------- голосовое: удержание кнопки микрофона ---------- */
document.addEventListener('pointerdown', function (e) {
  const btn = e.target && e.target.closest ? e.target.closest('.mic-btn') : null;
  if (!btn) return;
  if (e.button != null && e.button !== 0) return;
  if (_voiceRec) return;
  try { e.preventDefault(); } catch (err) { /* ignore */ }
  _voiceHold = { id: e.pointerId, startX: e.clientX, startTime: Date.now(), cancel: false };
  startVoiceRec({ locked: false });
});
document.addEventListener('pointermove', function (e) {
  if (!_voiceHold || e.pointerId !== _voiceHold.id) return;
  const cancel = (e.clientX - _voiceHold.startX) < -70;
  if (cancel !== _voiceHold.cancel) {
    _voiceHold.cancel = cancel;
    if (ui.rec) { ui.rec.cancelIntent = cancel; syncVoiceRecUI(); }
  }
});
function finishVoiceHold(e, cancelled) {
  if (!_voiceHold || e.pointerId !== _voiceHold.id) return;
  const h = _voiceHold; _voiceHold = null;
  if (cancelled || h.cancel) {
    if (_voiceRec) stopVoiceRec(true); else _voicePendingHold = { cancel: true };
    return;
  }
  if (!_voiceRec) { _voicePendingHold = { cancel: false }; return; }
  const held = Date.now() - h.startTime;
  if (held < 350) { _voiceRec.locked = true; if (ui.rec) ui.rec.locked = true; syncVoiceRecUI(); }
  else stopVoiceRec(false, true);
}
document.addEventListener('pointerup', function (e) { finishVoiceHold(e, false); });
document.addEventListener('pointercancel', function (e) { finishVoiceHold(e, true); });

/* ---------- click & keys ---------- */
document.addEventListener('click', function (e) {
  const actEl = e.target.closest('[data-action]');
  if (actEl) { handleAction(actEl, e); return; }
  const navEl = e.target.closest('[data-nav]');
  if (navEl) { e.preventDefault(); handleNav(navEl.dataset.nav); }
});

document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); return; }
  if (e.key === 'Escape' && ui.modal) { e.preventDefault(); closeModal(); return; }
  if (ui.modal && ui.modal.type === 'story' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    if (e.key === 'ArrowRight') ACTIONS['story-next'](); else ACTIONS['story-prev']();
    return;
  }
  if (ui.modal && ui.modal.type === 'palette' && e.key === 'Enter') {
    const first = $('#palette-list .palette-item');
    if (first) { e.preventDefault(); first.click(); }
    return;
  }
  if (e.key === 'Tab' && ui.modal) {
    const dlg = $('#overlay-root .modal, #overlay-root .story-view');
    if (dlg) {
      const items = $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', dlg)
        .filter(function (el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); });
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0], last = items[items.length - 1];
      const activeEl = document.activeElement;
      if (e.shiftKey) {
        if (activeEl === first || activeEl === dlg || !dlg.contains(activeEl)) { e.preventDefault(); last.focus(); }
      } else if (activeEl === last || activeEl === dlg || !dlg.contains(activeEl)) { e.preventDefault(); first.focus(); }
    }
  }
  if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'msg-input') {
    e.preventDefault();
    const f = e.target.closest('form');
    if (!f) return;
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return;
  }
  if (ui.modal || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
  const k = String(e.key || '').toLowerCase();
  if (k === '/') { e.preventDefault(); ui.focusExploreSearch = true; go('explore'); return; }
  if (k === '?') { e.preventDefault(); handleNav('help'); return; }
  if (k === 'n') { e.preventDefault(); if (needAuth('Войдите, чтобы создавать публикации.')) { ui.createTab = 'post'; ui.modal = null; renderModal(); go('create'); } return; }
  if (k === 'h') { e.preventDefault(); handleNav('home'); return; }
  if (k === 'e') { e.preventDefault(); handleNav('explore'); return; }
  if (k === 's') { e.preventDefault(); handleNav('shop'); return; }
  if (k === 'm') { e.preventDefault(); handleNav('messages'); return; }
  if (k === 'p') { e.preventDefault(); handleNav('profile'); return; }
});

/* свайпы для историй */
let _touchX = null, _touchY = null;
document.addEventListener('touchstart', function (e) {
  if (ui.modal && ui.modal.type === 'story' && e.touches && e.touches[0]) { _touchX = e.touches[0].clientX; _touchY = e.touches[0].clientY; }
}, { passive: true });
document.addEventListener('touchend', function (e) {
  if (_touchX == null || !ui.modal || ui.modal.type !== 'story' || !e.changedTouches || !e.changedTouches[0]) return;
  const dx = e.changedTouches[0].clientX - _touchX, dy = e.changedTouches[0].clientY - _touchY;
  _touchX = null;
  if (Math.abs(dx) < 45 || Math.abs(dy) > Math.abs(dx)) return;
  if (dx < 0) ACTIONS['story-next'](); else ACTIONS['story-prev']();
}, { passive: true });

window.addEventListener('hashchange', function () {
  if (typeof closeVideoNote === 'function') closeVideoNote();
  if (typeof closeCircleViewer === 'function') closeCircleViewer();
  if (typeof stopVoicePlayback === 'function') stopVoicePlayback();
  ui.modal = null; ui.reviewOrder = null; ui.ratingSel = 0; ui.typing = null; ui._lastFocus = null;
  applyRoute(); render({ top: true });
});

window.addEventListener('online', function () { refreshNetStatus(); toast('Соединение восстановлено.'); });
window.addEventListener('offline', function () { refreshNetStatus(); toast('Нет соединения: сообщения будут ждать в очереди.'); });
let _scrollRaf = 0, _toTopEl = null;
window.addEventListener('scroll', function () {
  if (_scrollRaf) return;
  _scrollRaf = requestAnimationFrame(function () {
    _scrollRaf = 0;
    if (!_toTopEl || !document.contains(_toTopEl)) _toTopEl = document.getElementById('to-top');
    if (!_toTopEl) return;
    if (window.scrollY > 500) _toTopEl.classList.add('show'); else _toTopEl.classList.remove('show');
  });
}, { passive: true });

/* ---------- PWA: service worker, автообновление и установка приложения ---------- */
let _swReg = null;
let _swWaiting = null;
let _swReloading = false;

function hideUpdateBanner() {
  const el = document.getElementById('app-update-banner');
  if (el && el.parentNode) el.parentNode.removeChild(el);
}
function showUpdateBanner() {
  if (document.getElementById('app-update-banner')) return;
  const el = document.createElement('div');
  el.id = 'app-update-banner';
  el.className = 'app-update-banner';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span>Доступно обновление приложения</span>' +
    '<button type="button" class="btn primary sm" data-app-update="now">Обновить</button>' +
    '<button type="button" class="btn ghost sm" data-app-update="later">Позже</button>';
  document.body.appendChild(el);
  el.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-app-update]') : null;
    if (!b) return;
    if (b.dataset.appUpdate === 'later') { hideUpdateBanner(); return; }
    applyAppUpdate();
  });
}
function applyAppUpdate() {
  try {
    if (_swWaiting) {
      _swReloading = true;
      _swWaiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(function () { if (_swReloading) { _swReloading = false; location.reload(); } }, 250);
      return;
    }
    if (_swReg) { _swReg.update().then(function () { location.reload(); }).catch(function () { location.reload(); }); return; }
    location.reload();
  } catch (e) { location.reload(); }
}
async function checkAppUpdate(manual) {
  try {
    if (_swReg && typeof _swReg.update === 'function') await _swReg.update();
    if (_swReg && _swReg.waiting) { _swWaiting = _swReg.waiting; showUpdateBanner(); if (manual) toast('Найдено обновление — нажмите «Обновить» на баннере.'); return; }
    if (manual) toast('У вас установлена последняя версия приложения.');
  } catch (e) { if (manual) toast('Не удалось проверить обновления. Проверьте интернет.'); }
}
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      _swReg = reg;
      if (reg.waiting) { _swWaiting = reg.waiting; showUpdateBanner(); }
      reg.addEventListener('updatefound', function () {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) { _swWaiting = nw; showUpdateBanner(); }
        });
      });
      try { setInterval(function () { if (document.visibilityState === 'visible' && navigator.onLine) checkAppUpdate(false); }, 60000); } catch (e) { /* ignore */ }
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && navigator.onLine) checkAppUpdate(false); });
      window.addEventListener('online', function () { checkAppUpdate(false); });
      setTimeout(function () { checkAppUpdate(false); }, 4000);
    }).catch(function () { /* офлайн-режим не критичен */ });
    if (navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (_swReloading) { _swReloading = false; location.reload(); }
      });
    }
  });
}
window.__bloomInstallPrompt = null;
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__bloomInstallPrompt = e;
  try { if (ui.view === 'settings') render(); } catch (err) { /* ignore */ }
});
window.addEventListener('appinstalled', function () {
  window.__bloomInstallPrompt = null; toast('Bloom Studio установлен как приложение.');
});

/* ---------- init ---------- */
applyTheme();
applyRoute();
render();
if (Backend.mode === 'supabase') {
  Backend.boot().then(function () {
    applyTheme();
    applyRoute();
    render({ top: true });
  }).catch(function () {
    render();
  });
}
