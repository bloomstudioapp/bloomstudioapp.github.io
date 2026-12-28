/* Bloom Studio — helpers: users, formatting, notifications, image compression */
'use strict';

function meUser() { return state.users.find(u => u.id === state.currentUserId) || null; }
const GUEST = { id: '', name: 'Гость', handle: 'guest', tone: 7, bio: '', dirs: [], links: [], following: [], saved: [], seenStories: [], avatar: null };
/* viewer() — текущий пользователь или гость только для чтения */
function viewer() { return meUser() || GUEST; }
function isGuest() { return !state.currentUserId; }
function userById(id) { return state.users.find(u => u.id === id) || { id: id, name: 'Автор', handle: 'author', tone: 7, dirs: [], links: [], following: [], saved: [], seenStories: [] }; }

function netLabel() {
  if (state.settings && state.settings.offline) return { cls: 'off', text: 'Нет сети' };
  try {
    if (typeof Backend !== 'undefined' && Backend.mode === 'supabase' && Backend._busy) return { cls: 'sync', text: 'Синхронизация…' };
    if (navigator.onLine === false) return { cls: 'off', text: 'Офлайн' };
  } catch (e) { /* ignore */ }
  return { cls: 'on', text: 'Онлайн' };
}
function netPillHTML() {
  const n = netLabel();
  return '<span id="net-status" class="net-pill ' + n.cls + '" role="status" aria-live="polite" title="Состояние сети">' + n.text + '</span>';
}
function refreshNetStatus() {
  if (typeof document === 'undefined') return;
  const el = $('#net-status');
  if (!el) return;
  const n = netLabel();
  el.className = 'net-pill ' + n.cls;
  el.textContent = n.text;
}
function setHashSilently(hash) {
  try { history.replaceState(null, '', hash); } catch (e) { /* ignore */ }
}
function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join('') || '?';
}
function avatar(u, sz) {
  const size = sz || 40;
  if (!u) return '';
  const inner = u.avatar ? '<img src="' + esc(u.avatar) + '" alt="">' : esc(initials(u.name));
  return '<span class="avatar av-' + (u.tone || 0) + '" style="--sz:' + size + 'px">' + inner + '</span>';
}
function timeAgo(ts) {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'только что';
  const m = Math.floor(s / 60);
  if (m < 60) return m + ' мин назад';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' ч назад';
  const d = Math.floor(h / 24);
  if (d === 1) return 'вчера';
  if (d < 7) return d + ' дн назад';
  return fmtDate(ts);
}
function fmtDate(ts) {
  const d = new Date(ts), n = new Date();
  const opts = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== n.getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('ru-RU', opts);
}
function fmtDay(ts) {
  const d = new Date(ts), n = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, n)) return 'Сегодня';
  const y = new Date(n.getTime() - 86400e3);
  if (same(d, y)) return 'Вчера';
  return fmtDate(ts);
}
function fmtTime(ts) { return new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function money(n) { return Number(n || 0).toLocaleString('ru-RU') + ' ₽'; }
function rangeText(from, to) { return to && to > from ? 'от ' + money(from) + ' до ' + money(to) : 'от ' + money(from); }

const MEDIA_SPEEDS = [1, 1.5, 2];
function fmtSpeed(s) { return (Number(s) === 1 ? '1' : String(s).replace('.', ',')) + '×'; }
function getMediaSpeed(key, def) {
  try { const v = Number(localStorage.getItem(key)); return MEDIA_SPEEDS.indexOf(v) !== -1 ? v : (def || 1); } catch (e) { return def || 1; }
}
function setMediaSpeed(key, v) { try { localStorage.setItem(key, String(v)); } catch (e) { /* ignore */ } }
function nextMediaSpeed(key) {
  const cur = getMediaSpeed(key, 1);
  const i = MEDIA_SPEEDS.indexOf(cur);
  const next = MEDIA_SPEEDS[(i + 1) % MEDIA_SPEEDS.length];
  setMediaSpeed(key, next);
  return next;
}
function applyMediaRate(el, rate) {
  try { el.playbackRate = rate; el.preservesPitch = true; el.webkitPreservesPitch = true; el.mozPreservesPitch = true; } catch (e) { /* ignore */ }
}
function isVideoRef(url) {
  const s = String(url || '');
  return /^data:video\//i.test(s) || /\.(mp4|webm|mov|m4v)([?#]|$)/i.test(s);
}
function getMyStickers() {
  try { const a = JSON.parse(localStorage.getItem('bloom-my-stickers-v1') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function saveMyStickers(arr) {
  try { localStorage.setItem('bloom-my-stickers-v1', JSON.stringify((arr || []).slice(0, 18))); return true; } catch (e) { return false; }
}
function customStickerUrl(text) {
  const s = String(text || '').trim();
  if (s.indexOf('[[stk:') === 0 && s.slice(-2) === ']]') return s.slice(6, -2);
  return '';
}
function isAnySticker(text) { return !!isNYSticker(text) || !!customStickerUrl(text); }
function getProfileStatus(userId) {
  if (!userId) return null;
  try { const raw = localStorage.getItem('bloom-status-' + userId); if (!raw) return null; const s = JSON.parse(raw); return (s && s.text) ? s : null; } catch (e) { return null; }
}
function setProfileStatus(userId, status) {
  if (!userId) return;
  try { if (!status) localStorage.removeItem('bloom-status-' + userId); else localStorage.setItem('bloom-status-' + userId, JSON.stringify(status)); } catch (e) { /* ignore */ }
}
function followersCount(id) { return state.users.filter(u => (u.following || []).includes(id)).length; }
function reviewsOf(sellerId) { return state.reviews.filter(r => r.sellerId === sellerId); }
function avgRating(sellerId) {
  const rs = reviewsOf(sellerId);
  if (!rs.length) return 0;
  return rs.reduce((s, r) => s + r.rating, 0) / rs.length;
}
function starsHTML(rating, cls) {
  let out = '';
  const full = Math.round(rating);
  for (let i = 1; i <= 5; i++) out += '<span class="' + (i <= full ? 'on' : 'off') + '">' + icon('star') + '</span>';
  return '<span class="stars ' + (cls || '') + '" role="img" aria-label="Оценка ' + rating + ' из 5">' + out + '</span>';
}
function isFollowing(id) { const me = meUser(); return !!me && (me.following || []).includes(id); }
function followBtn(u, size) {
  const me = viewer();
  if (!u || (me.id && u.id === me.id)) return '';
  const on = isFollowing(u.id);
  return '<button class="btn sm ' + (on ? 'soft' : 'primary') + '" data-action="toggle-follow" data-id="' + u.id + '" aria-pressed="' + on + '">' + (on ? 'Вы подписаны' : 'Подписаться') + '</button>';
}
function notifAllowed(type) {
  if (!state.settings || !state.settings.notif) return true;
  return state.settings.notif[type] !== false;
}
function notify(userId, type, actorId, text, link) {
  if (typeof Backend !== 'undefined' && Backend.mode === 'supabase') {
    if (state.settings.notif && state.settings.notif[type] === false) return;
    Backend.notify(userId, type, text, link);
    return;
  }
  if (userId === state.currentUserId && !notifAllowed(type)) return;
  state.notifications.unshift({ id: uid('n'), userId, type, actorId, text: text, at: Date.now(), read: false, link: link || null });
  if (state.notifications.length > 120) state.notifications.length = 120;
}
function unreadNotifs() {
  const me = meUser(); if (!me) return 0;
  return state.notifications.filter(n => n.userId === me.id && !n.read).length;
}
function unreadMsgs() {
  const me = meUser(); if (!me) return 0;
  return state.threads.filter(t => t.participants.includes(me.id)).reduce((s, t) => s + ((t.unread || {})[me.id] || 0), 0);
}
function toast(text) {
  const root = $('#toast-root'); if (!root) return;
  while (root.children.length >= 3) root.removeChild(root.firstChild);
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = text;
  root.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3400);
}

/* ---------- chat helpers ---------- */
function threadPeer(t) { const me = viewer(); if (t && t.kind === 'group') return { id: t.id, name: t.title || 'Группа', handle: '', avatar: t.avatarUrl || null, tone: 0 }; const pid = t.participants.find(p => p !== me.id); return userById(pid); }
function lastMsg(t) { return t.messages.length ? t.messages[t.messages.length - 1] : null; }
function lastAt(t) { const m = lastMsg(t); return m ? m.at : 0; }
async function openChatWith(peerId, draft, ref) {
  const peer = userById(peerId);
  if (!peer || !state.users.some(u => u.id === peerId)) { toast('Автор не найден.'); return; }
  let t;
  try { t = await dbEnsureThread(peerId); }
  catch (e) { toast('Не удалось открыть чат: ' + (e && e.message || e)); return; }
  if (draft) state.drafts[t.id] = draft;
  ui.attach = null; ui.msgRef = ref || null; ui.modal = null; ui.focusMsg = true;
  save(); renderModal();
  go('messages/' + t.id);
}
/* возвращает число доставленных сообщений из очереди */
async function flushQueue() {
  const q = (state.queue || []).slice();
  if (!q.length) return 0;
  if (Backend.mode === 'supabase') {
    let n = 0; const left = [];
    for (const item of q) {
      const t = state.threads.find(x => x.id === item.threadId);
      const m = t && t.messages.find(mm => mm.id === item.msgId);
      if (!m || m.status !== 'queue') continue;
      try {
        await Backend.sendMessageRemote(item.threadId, { text: m.text || '', image: m.image || null, voice: m.audio ? { data: m.audio, dur: m.audioDur || 0 } : null, video: m.video ? { data: m.video, dur: m.videoDur || 1 } : null, ref: m.ref || null });
        m.status = 'sent'; n++;
      } catch (e) { left.push(item); }
    }
    state.queue = left;
    try { await Backend.refresh(); } catch (e) { /* ignore */ }
    return n;
  }
  let n = 0;
  q.forEach(item => {
    const t = state.threads.find(x => x.id === item.threadId); if (!t) return;
    const m = t.messages.find(mm => mm.id === item.msgId);
    if (m && m.status === 'queue') { m.status = 'sent'; m.at = Date.now(); n++; }
  });
  state.queue = [];
  save();
  return n;
}

/* ---------- image compression (client-side, saves traffic) ---------- */
function compressImage(file, maxEdge, quality) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        try {
          const scale = Math.min(1, (maxEdge || 1280) / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', quality || 0.82));
        } catch (e) { resolve(reader.result); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- длительность голосового сообщения ---------- */
function fmtDur(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------- достижения пользователей ---------- */
function achievementsFor(u) {
  if (!u || !u.id) return [];
  const id = u.id;
  const posts = state.posts.filter(p => p.userId === id);
  const works = state.works.filter(w => w.userId === id);
  const prods = state.products.filter(p => p.userId === id);
  const servs = state.services.filter(s => s.userId === id);
  const followers = followersCount(id);
  const likesPosts = posts.reduce((n, p) => n + (p.likes ? p.likes.length : 0), 0);
  const revs = state.reviews.filter(r => r.sellerId === id);
  const rating = revs.length ? revs.reduce((n, r) => n + r.rating, 0) / revs.length : 0;
  const doneSeller = state.orders.filter(o => o.sellerId === id && o.status === 'completed').length;
  const doneBuyer = state.orders.filter(o => o.buyerId === id && o.status === 'completed').length;
  const reviewsLeft = state.reviews.filter(r => r.buyerId === id).length;
  const msgs = state.threads.reduce((n, t) => n + t.messages.filter(m => m.from === id).length, 0);
  const year = new Date().getFullYear();
  const yl = {};
  state.posts.forEach(p => { if (new Date(p.at).getFullYear() === year) yl[p.userId] = (yl[p.userId] || 0) + (p.likes ? p.likes.length : 0); });
  let topId = null, topN = 0;
  Object.keys(yl).forEach(k => { if (yl[k] > topN) { topN = yl[k]; topId = k; } });
  const topAuthor = topId === id && topN > 0;
  let themeWinner = false;
  try {
    if (typeof currentTheme === 'function') {
      const tv = state.themeVotes || [];
      const cur = currentTheme();
      for (let k = 1; k <= 8 && !themeWinner; k++) {
        const wk = isoWeekInfo(new Date(cur.startsAt - k * 604800000));
        const cnt = {};
        tv.forEach(v => { if (v.themeKey === wk.key) cnt[v.postId] = (cnt[v.postId] || 0) + 1; });
        let tp = null, tn = 0;
        Object.keys(cnt).forEach(pid => { if (cnt[pid] > tn) { tn = cnt[pid]; tp = pid; } });
        const post = tp && state.posts.find(p => p.id === tp);
        if (post && post.userId === id) themeWinner = true;
      }
    }
  } catch (e) { /* ignore */ }
  const flags = u.flags || {};
  const ownedPassports = (state.passports || []).filter(p => p.ownerId === id).length;
  return [
    { id: 'first-post', icon: 'sparkle', title: 'Первый автор', desc: 'Опубликовать первую работу в ленте', got: posts.length >= 1 },
    { id: 'debut', icon: 'image', title: 'Дебют в портфолио', desc: 'Добавить первую работу в портфолио', got: works.length >= 1 },
    { id: 'window', icon: 'bag', title: 'Открыта витрина', desc: 'Выставить товар или услугу', got: prods.length + servs.length >= 1 },
    { id: 'author-year', icon: 'award', title: 'Автор года', desc: 'Больше всего лайков на публикациях за текущий год', got: topAuthor },
    { id: 'author-week', icon: 'star', title: 'Автор недели', desc: 'Победить в «Теме недели» по голосам', got: themeWinner },
    { id: 'popular', icon: 'users', title: 'Популярный автор', desc: '10 подписчиков', got: followers >= 10 },
    { id: 'loved', icon: 'heart', title: 'Любимец публики', desc: '50 лайков на публикациях', got: likesPosts >= 50 },
    { id: 'prolific', icon: 'layers', title: 'Мастер слова', desc: '10 публикаций в ленте', got: posts.length >= 10 },
    { id: 'collection', icon: 'grid', title: 'Коллекционер', desc: '5 работ в портфолио', got: works.length >= 5 },
    { id: 'rating', icon: 'star', title: 'Отличный рейтинг', desc: 'Средняя оценка 4.5+ при 3 отзывах', got: revs.length >= 3 && rating >= 4.5 },
    { id: 'seller', icon: 'check', title: 'Надёжный продавец', desc: '5 завершённых заказов', got: doneSeller >= 5 },
    { id: 'buyer', icon: 'tag', title: 'Постоянный покупатель', desc: '3 завершённых заказа', got: doneBuyer >= 3 },
    { id: 'reviewer', icon: 'comment', title: 'Эксперт', desc: 'Оставить 3 отзыва', got: reviewsLeft >= 3 },
    { id: 'chatty', icon: 'chat', title: 'На связи', desc: '10 сообщений в чатах', got: msgs >= 10 },
    { id: 'owl', icon: 'moon', title: 'Сова', desc: 'Заглянуть в Bloom Studio после полуночи', got: !!flags.owl, hidden: true },
    { id: 'pioneer', icon: 'sparkle', title: 'Пионер', desc: 'Первым открыть новую рубрику Bloom Studio', got: !!flags.pioneer, hidden: true },
    { id: 'collector', icon: 'award', title: 'Коллекционер паспортов', desc: 'Собрать 3 паспорта изделий', got: ownedPassports >= 3, hidden: true }
  ];
}
function achievementsCount(u) { return achievementsFor(u).filter(a => a.got).length; }

/* ---------- Новогоднее оформление ---------- */
function newYearOn() { return !(state && state.settings && state.settings.newyear === false); }
function nyGarlandHTML() {
  let bulbs = '';
  for (let i = 0; i < 10; i++) bulbs += '<i style="--i:' + i + '"></i>';
  return '<div class="ny-garland" aria-hidden="true">' + bulbs + '</div>';
}
function nySnowHTML() {
  let flakes = '';
  for (let i = 0; i < 14; i++) {
    const left = (i * 37 + 5) % 100, dur = 9 + (i % 5) * 2.2, delay = -(i * 1.7), size = 4 + (i % 3) * 2;
    flakes += '<i style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;animation-duration:' + dur.toFixed(1) + 's;animation-delay:' + delay.toFixed(1) + 's"></i>';
  }
  return '<div class="ny-snowfield" aria-hidden="true">' + flakes + '</div>';
}
function nyBannerHTML() {
  return '<div class="ny-banner"><span class="ny-star">' + icon('sparkle') + '</span><div><strong>С Новым годом!</strong>' +
    '<span>Пусть год будет светлым, тёплым и творческим. Спасибо, что вы с Bloom Studio.</span></div></div>';
}

/* ---------- уведомления о новых сообщениях и уведомлениях ---------- */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}
function pushIsIOS() {
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function pushIsStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
function pushSupported() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return false;
  if (typeof Notification.requestPermission !== 'function') return false;
  if (!/^https?:$/.test(location.protocol)) return false;
  // На iPhone push-уведомления работают только в приложении, добавленном на экран «Домой»
  if (pushIsIOS() && !pushIsStandalone()) return false;
  return true;
}
function pushUnsupportedHint() {
  const ios = pushIsIOS();
  const standalone = pushIsStandalone();
  if (ios && !standalone) return 'На iPhone уведомления работают только у установленного приложения: в Safari нажмите «Поделиться» → «На экран „Домой“», затем откройте Bloom Studio с иконки и нажмите «Разрешить уведомления» уже там (нужна iOS 16.4 или новее).';
  if (ios) return 'На iPhone уведомления работают с iOS 16.4 у приложения на экране «Домой». Разрешите уведомления в настройках телефона для Bloom Studio.';
  return 'Этот браузер не поддерживает push-уведомления. Откройте сайт в Chrome, Samsung Internet или Firefox; в браузерах внутри Telegram/VK они не работают.';
}
async function pushGetRegistration() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 8000); })
    ]);
  } catch (e) { return null; }
}
async function pushSaveSubscription(sub) {
  if (!sub) return { ok: false, error: 'нет подписки браузера' };
  if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return { ok: false, error: 'демо-режим или нет входа' };
  let lastErr = '';
  const j = sub.toJSON();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await Backend.client.rpc('save_push_subscription', {
        p_endpoint: j.endpoint,
        p_p256dh: (j.keys && j.keys.p256dh) || '',
        p_auth: (j.keys && j.keys.auth) || '',
        p_ua: (navigator.userAgent || '').slice(0, 180)
      });
      if (!res || !res.error) return { ok: true };
      lastErr = res.error.message || String(res.error);
    } catch (e) { lastErr = (e && e.message) || String(e); }
    if (attempt < 2) await new Promise(function (resolve) { setTimeout(resolve, 1200 * (attempt + 1)); });
  }
  return { ok: false, error: lastErr || 'ошибка сохранения подписки' };
}
async function enablePushSubscription(askPermission) {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' };
  const cfg = window.BLOOM_CONFIG || {};
  if (!cfg.vapidPublicKey) return { ok: false, reason: 'unsupported' };
  let perm = Notification.permission;
  if (perm === 'default' && askPermission) {
    try {
      let ret = null;
      try { ret = Notification.requestPermission(); } catch (e) { ret = null; }
      if (ret && typeof ret.then === 'function') {
        try { perm = await ret; } catch (e) { /* ignore */ }
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        // Старые браузеры с callback-версией requestPermission
        await new Promise(function (resolve) {
          let done = false;
          const finish = function () { if (!done) { done = true; resolve(); } };
          try { Notification.requestPermission(finish); } catch (e) { finish(); }
          setTimeout(finish, 1500);
        });
      }
      if (typeof Notification !== 'undefined' && Notification.permission) perm = Notification.permission;
    } catch (e) { perm = (typeof Notification !== 'undefined' && Notification.permission) || perm; }
  }
  if (perm !== 'granted') {
    if (perm === 'default') { try { localStorage.setItem('bloom-notif-prompt-tried', '1'); } catch (e) { /* ignore */ } }
    return { ok: false, reason: perm === 'denied' ? 'denied' : 'prompt' };
  }
  const reg = await pushGetRegistration();
  if (!reg) return { ok: false, reason: 'nosw' };
  if (!reg.pushManager) return { ok: false, reason: 'unsupported' };
  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(cfg.vapidPublicKey) });
    if (typeof Backend !== 'undefined' && Backend.mode === 'supabase') {
      const saved = await pushSaveSubscription(sub);
      if (!saved.ok) return { ok: false, reason: 'save', error: saved.error, sub: sub };
    }
    return { ok: true, sub: sub };
  } catch (e) {
    return { ok: false, reason: 'error', error: (e && e.message) || String(e) };
  }
}
async function pushStatusInfo() {
  if (window.AndroidBridge && typeof AndroidBridge.getFcmToken === 'function') { let t = ''; try { t = AndroidBridge.getFcmToken() || ''; } catch (e) { } return 'режим: нативное приложение Android · уведомления FCM ' + (t ? 'подключены' : 'инициализируются'); }
  const parts = [];
  parts.push('режим: ' + ((typeof Backend !== 'undefined' && Backend.mode === 'supabase') ? 'облако' : 'демо (без сервера)'));
  const sup = (typeof pushSupported === 'function') ? pushSupported() : false;
  parts.push('push поддерживается: ' + (sup ? 'да' : 'нет'));
  if (typeof Notification !== 'undefined') parts.push('разрешение: ' + ({ granted: 'да', denied: 'запрещено', default: 'не запрашивалось' }[Notification.permission] || Notification.permission));
  let sub = null;
  if (sup) {
    try {
      const reg = await pushGetRegistration();
      sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
    } catch (e) { /* ignore */ }
  }
  parts.push('подписка на устройстве: ' + (sub ? 'есть' : 'нет'));
  if (sub && typeof Backend !== 'undefined' && Backend.mode === 'supabase' && Backend.client && state.currentUserId) {
    try {
      const r = await Backend.client.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint).limit(1);
      if (r && r.error) parts.push('сохранена на сервере: ошибка (' + (r.error.message || '') + ')');
      else parts.push('сохранена на сервере: ' + ((r && r.data && r.data.length) ? 'да' : 'нет'));
    } catch (e) { parts.push('сохранена на сервере: ошибка (' + ((e && e.message) || e) + ')'); }
  }
  return parts.join(' · ');
}
function refreshPushStatusUI() {
  const el = document.getElementById('push-status');
  if (!el || typeof pushStatusInfo !== 'function') return;
  pushStatusInfo().then(function (t) {
    const e2 = document.getElementById('push-status');
    if (e2) e2.textContent = 'Состояние push: ' + t + '.';
  }).catch(function () { /* ignore */ });
}
async function pushRemoveFromServer() {
  try {
    if (!pushSupported()) return;
    const reg = await pushGetRegistration();
    const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    if (typeof Backend !== 'undefined' && Backend.mode === 'supabase' && Backend.client && state.currentUserId) {
      try { await Backend.client.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); } catch (e) { /* ignore */ }
    }
  } catch (e) { /* ignore */ }
}
async function disablePushSubscription() {
  try {
    if (!pushSupported()) return;
    const reg = await pushGetRegistration();
    const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    if (typeof Backend !== 'undefined' && Backend.mode === 'supabase' && Backend.client && state.currentUserId) {
      try { await Backend.client.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); } catch (e) { /* ignore */ }
    }
    try { await sub.unsubscribe(); } catch (e) { /* ignore */ }
  } catch (e) { /* ignore */ }
}
function isAndroidApp() {
  try { return !!(window.AndroidBridge && typeof AndroidBridge.getFcmToken === 'function'); } catch (e) { return false; }
}
async function saveNativeFcmToken(token) {
  if (!token) return { ok: false };
  if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return { ok: false };
  try {
    const res = await Backend.client.rpc('save_push_subscription', {
      p_endpoint: 'fcm:' + token,
      p_p256dh: '',
      p_auth: '',
      p_ua: 'android-fcm'
    });
    if (res && res.error) return { ok: false, error: res.error.message || String(res.error) };
    return { ok: true };
  } catch (e) { return { ok: false, error: (e && e.message) || String(e) }; }
}
function syncNativeFcm() {
  try {
    if (!isAndroidApp()) return;
    if (state.settings && state.settings.browserNotif === false) return;
    window.__androidFcmToken = function (token) { if (token) saveNativeFcmToken(token).catch(function () { /* ignore */ }); };
    const t = AndroidBridge.getFcmToken();
    if (t) saveNativeFcmToken(t).catch(function () { /* ignore */ });
  } catch (e) { /* ignore */ }
}
function syncPushAfterLogin() {
  try { syncNativeFcm(); } catch (e) { /* ignore */ }
  try {
    if (!pushSupported()) return;
    if (Notification.permission !== 'granted') return;
    if (state.settings && state.settings.browserNotif === false) return;
    enablePushSubscription(false).catch(function () { /* ignore */ });
  } catch (e) { /* ignore */ }
}
/* ---------- запрос разрешения на уведомления (окно как в обычном приложении) ---------- */
function notifPromptMode() {
  try {
    if (typeof Backend === 'undefined' || Backend.mode !== 'supabase' || !state.currentUserId) return null;
    if (state.settings && state.settings.browserNotif === false) return null;
    if (isAndroidApp()) return null;
    if (typeof pushSupported !== 'function' || !pushSupported()) return 'unsupported';
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'default') {
      let tried = false;
      try { tried = localStorage.getItem('bloom-notif-prompt-tried') === '1'; } catch (e) { /* ignore */ }
      return tried ? 'manual' : 'ask';
    }
    if (Notification.permission === 'denied') return 'denied';
    return null;
  } catch (e) { return null; }
}
function notifPromptSnoozed() {
  try {
    const until = Number(localStorage.getItem('bloom-notif-prompt-until') || 0);
    return !!until && Date.now() < until;
  } catch (e) { return false; }
}
function snoozeNotifPrompt(ms) {
  try { localStorage.setItem('bloom-notif-prompt-until', String(Date.now() + (ms || 24 * 3600 * 1000))); } catch (e) { /* ignore */ }
}
function maybeShowNotifPrompt(force) {
  try {
    if (!force && notifPromptSnoozed()) return;
    if (typeof ui !== 'undefined' && ui && ui.modal) return;
    if (typeof ui !== 'undefined' && ui && (ui.view === 'auth' || ui.onboardPending)) return;
    const mode = notifPromptMode();
    if (!mode) return;
    // Автоматически показываем окно только с предложением разрешить.
    // Ручные инструкции и предупреждения — по кнопке в настройках (force) или из обработчиков.
    if (!force && mode !== 'ask') return;
    if (!force) {
      try {
        if (sessionStorage.getItem('bloom-notif-prompt-shown') === '1') return;
        sessionStorage.setItem('bloom-notif-prompt-shown', '1');
      } catch (e) { /* ignore */ }
    }
    openModal({ type: 'notif-prompt', mode: mode });
  } catch (e) { /* ignore */ }
}
function showBrowserNotification(title, body, link) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (state && state.settings && state.settings.browserNotif === false) return;
    const base = location.href.split('#')[0];
    const url = new URL('./#/' + String(link || '').replace(/^#\/?/, ''), base).href;
    const opts = { body: body || '', icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'bloom-' + (link || 'notif'), data: { url: url } };
    const fallback = function () {
      try {
        const n = new Notification(title, { body: opts.body, icon: opts.icon, tag: opts.tag });
        n.onclick = function () { try { window.focus(); if (link) go(link); n.close(); } catch (e) { /* ignore */ } };
      } catch (e) { /* ignore */ }
    };
    // На Android Chrome и iPhone конструктор new Notification не работает — показываем через service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg && reg.showNotification) { try { reg.showNotification(title, opts).catch(function () { /* ignore */ }); } catch (e) { fallback(); } }
        else fallback();
      }).catch(fallback);
      return;
    }
    fallback();
  } catch (e) { /* ignore */ }
}
function announceIncoming(msgs, notifs) {
  if (msgs && msgs.length) {
    const last = msgs[msgs.length - 1];
    const u = userById(last.m.from);
    const preview = last.m.text ? String(last.m.text).slice(0, 90) : (last.m.image ? 'Фото' : last.m.audio ? 'Голосовое сообщение' : 'Сообщение');
    const title = msgs.length > 1 ? (msgs.length + ' новых сообщения от ' + u.name) : ('Новое сообщение от ' + u.name);
    try { toast(title + ': ' + preview); } catch (e) { /* ignore */ }
    if (!state.settings.notif || state.settings.notif.messages !== false) showBrowserNotification(title, u.name + ': ' + preview, 'messages/' + last.t.id);
  } else if (notifs && notifs.length) {
    const n = notifs[notifs.length - 1];
    try { toast(n.text || 'Новое уведомление'); } catch (e) { /* ignore */ }
    showBrowserNotification('Bloom Studio', n.text || 'Новое уведомление', n.link || '');
  }
}

function getRecentStickers() { try { const a = JSON.parse(localStorage.getItem('bloom-recent-stickers-v1') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function pushRecentSticker(st) { try { if (!st) return; const a = getRecentStickers().filter(x => x !== st); a.unshift(st); localStorage.setItem('bloom-recent-stickers-v1', JSON.stringify(a.slice(0, 12))); } catch (e) { } }
function getFavStickers() { try { const a = JSON.parse(localStorage.getItem('bloom-fav-stickers-v1') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function toggleFavSticker(st) { try { if (!st) return; const a = getFavStickers(); const i = a.indexOf(st); if (i === -1) a.unshift(st); else a.splice(i, 1); localStorage.setItem('bloom-fav-stickers-v1', JSON.stringify(a.slice(0, 12))); } catch (e) { } }
