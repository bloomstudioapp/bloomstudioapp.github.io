/* Bloom Studio — app state, routing, rendering, modals */
'use strict';

state = (Backend.mode === 'demo') ? loadState() : emptyState();

const PROFILE_TABS = ['posts', 'portfolio', 'shop', 'reviews', 'awards', 'passports', 'whispers', 'gifts', 'saved', 'stats'];
const EXPLORE_TABS = ['works', 'authors', 'shop', 'themes', 'ideas'];
const SHOP_TABS = ['products', 'services', 'wishes', 'pools', 'barter', 'auctions', 'orders'];
const GUEST_VIEWS = ['home', 'explore', 'shop', 'profile', 'help'];
const VIEW_TITLES = { home: 'Лента', explore: 'Обзор', create: 'Создать', shop: 'Магазин', messages: 'Сообщения', profile: 'Профиль', notifications: 'Уведомления', settings: 'Настройки', help: 'Помощь' };

const ui = {
  view: 'home', param: null,
  authMode: 'login', recovering: false,
  exploreTab: 'works', exploreQuery: '', exploreCat: 'Все', ideas: null, ideasCat: 'Все',
  shopTab: 'products', shopCat: 'Все',
  createTab: 'post', pending: [],
  profileFor: null, profileTab: null,
  reviewOrder: null, ratingSel: 0,
  attach: null, voice: null, rec: null, msgRef: null, replyTo: null, focusMsg: false,
  msgQuery: '', typing: null, jumpMsg: null, _lastFocus: null,
  emojiOpen: false, emojiTab: 'smile',
  feedLimit: 6, onboardPending: false, focusExploreSearch: false,
  storyIdx: 0, modal: null,
  authEmail: '', authName: '', authHandle: ''
};

function resolvedTheme() {
  const t = (state && state.settings && state.settings.theme) || 'light';
  if (t === 'system') {
    try { return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }
  return t === 'dark' ? 'dark' : 'light';
}

function applyTheme() {
  const t = resolvedTheme();
  document.documentElement.setAttribute('data-theme', t);
  document.documentElement.className = 'theme-' + t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#121215' : '#F5F2EC');
  try {
    if (!applyTheme._bound && window.matchMedia) {
      applyTheme._bound = true;
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = function () { if (state.settings.theme === 'system') { applyTheme(); render(); } };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  } catch (e) { /* ignore */ }
}

function authRequiredPath(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  const p = parts[0] || '';
  if (p === 'create' || p === 'messages' || p === 'notifications' || p === 'settings' || p === 'auth') return true;
  if (p === 'shop' && parts[1] === 'orders') return true;
  if (p === 'profile' && (parts.length === 1 || PROFILE_TABS.indexOf(parts[1]) !== -1)) return true;
  return false;
}

function needAuth(msg) {
  if (state.currentUserId) return true;
  toast(msg || 'Войдите, чтобы продолжить.');
  ui.modal = null; renderModal();
  go('auth');
  return false;
}

function applyRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  let view = parts[0] || 'home';
  let param = parts[1] || null;
  let tab = parts[2] || null;
  if (ui.recovering) { ui.view = 'auth'; ui.authMode = 'recovery'; ui.param = null; return; }
  if (view === 'auth') { ui.view = 'auth'; ui.param = null; return; }
  if (!raw && !state.currentUserId) { ui.view = 'auth'; ui.param = null; return; }
  if (Object.keys(VIEW_TITLES).indexOf(view) === -1) { view = 'home'; param = null; tab = null; }
  if (!state.currentUserId) {
    if (GUEST_VIEWS.indexOf(view) === -1) { ui.view = 'auth'; ui.param = null; return; }
    if (view === 'profile' && (!param || PROFILE_TABS.indexOf(param) !== -1)) { ui.view = 'auth'; ui.param = null; return; }
  }
  if (view === 'explore' && param && EXPLORE_TABS.indexOf(param) !== -1) { ui.exploreTab = param; param = null; }
  if (view === 'shop' && param && SHOP_TABS.indexOf(param) !== -1) { ui.shopTab = param; param = null; }
  if (view === 'profile') {
    if (param && PROFILE_TABS.indexOf(param) !== -1) { tab = param; param = null; }
    if (!param) param = state.currentUserId;
    if (param && !state.users.some(u => u.id === param)) param = state.currentUserId || param;
    if (param !== state.currentUserId && tab && ['saved', 'stats'].indexOf(tab) !== -1) tab = null;
    ui.profileFor = param;
    ui.profileTab = tab || null;
  }
  if (view === 'messages' && param) {
    const t = state.threads.find(x => x.id === param);
    if (t && state.currentUserId) {
      if (Backend.mode === 'supabase') dbMarkThreadRead(param);
      else { t.unread = t.unread || {}; t.unread[state.currentUserId] = 0; }
    }
  }
  ui.view = view; ui.param = param;
  if (typeof stopVoicePlayback === 'function') stopVoicePlayback();
  if (typeof closeVideoNote === 'function') closeVideoNote();
  if (typeof closeCircleViewer === 'function') closeCircleViewer();
  if (view !== 'messages') { ui.msgQuery = ''; ui.emojiOpen = false; }
  else if (!param) ui.emojiOpen = false;
  if (ui.typing && (view !== 'messages' || ui.typing.threadId !== param)) ui.typing = null;
  if (view !== 'messages') { ui.voice = null; if (ui.rec && typeof stopVoiceRec === 'function') stopVoiceRec(true); }
}

function go(path) {
  const target = '#/' + path;
  if (location.hash === target) { applyRoute(); render({ top: true }); }
  else location.hash = target;
}

function handleNav(path) {
  if (!path) return;
  path = String(path).replace(/^#\/?/, '');
  if (path === 'auth') { ui.modal = null; renderModal(); go('auth'); return; }
  if (!state.currentUserId && authRequiredPath(path)) {
    toast('Войдите, чтобы продолжить.');
    ui.modal = null; renderModal();
    go('auth');
    return;
  }
  if (ui.modal && ui.modal.type === 'video-note' && typeof closeVideoNote === 'function') closeVideoNote();
  if (typeof closeCircleViewer === 'function') closeCircleViewer();
  if (typeof stopVoicePlayback === 'function') stopVoicePlayback();
  ui.modal = null; ui.pending = []; ui.attach = null; ui.voice = null; ui.msgRef = null; ui.replyTo = null; ui.reviewOrder = null; ui.ratingSel = 0;
  if (ui.rec && typeof stopVoiceRec === 'function') stopVoiceRec(true);
  ui.typing = null; ui.jumpMsg = null; ui._lastFocus = null; ui.emojiOpen = false;
  if (path === 'messages') ui.msgQuery = '';
  renderModal();
  if (path === 'create') ui.createTab = 'post';
  go(path);
}

function render(opts) {
  opts = opts || {};
  const app = $('#app');
  if (!app) return;
  if (typeof ensureExtrasData === 'function') ensureExtrasData();
  document.body.classList.toggle('chat-fullscreen', ui.view === 'messages' && !!ui.param);
  if (state.currentUserId && typeof ensureCallChannel === 'function') { try { ensureCallChannel(); } catch (e) { /* ignore */ } }
  if (ui.view === 'auth') {
    app.innerHTML = authView();
    document.body.classList.add('auth-mode');
    document.title = 'Вход — Bloom Studio';
    const ov = $('#overlay-root'); if (ov) ov.innerHTML = '';
    window.scrollTo(0, 0);
    return;
  }
  document.body.classList.remove('auth-mode');
  const y = window.scrollY;
  const _unreadAll = state.currentUserId ? ((typeof unreadMsgs === 'function' ? unreadMsgs() : 0) + (typeof unreadNotifs === 'function' ? unreadNotifs() : 0)) : 0;
  document.title = (_unreadAll ? '(' + _unreadAll + ') ' : '') + (VIEW_TITLES[ui.view] || 'Bloom Studio') + ' — Bloom Studio';
  app.innerHTML = shellView();
  if (opts.top) window.scrollTo(0, 0); else window.scrollTo(0, y);
  renderModal();
  if (ui.onboardPending) { ui.onboardPending = false; ui.modal = { type: 'onboarding' }; renderModal(); }
  if (ui.jumpMsg) {
    const jid = ui.jumpMsg; ui.jumpMsg = null;
    const node = $('#msg-' + jid);
    if (node) {
      try { node.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
      node.classList.add('flash');
      setTimeout(function () { try { node.classList.remove('flash'); } catch (e) { /* ignore */ } }, 2600);
    }
  } else {
    const sc = $('#chat-scroll'); if (sc) sc.scrollTop = sc.scrollHeight;
  }
  if (ui.focusMsg) {
    const mi = $('#msg-input');
    if (mi) { ui.focusMsg = false; try { mi.focus(); mi.setSelectionRange(mi.value.length, mi.value.length); } catch (e) { /* ignore */ } }
  }
  if (ui.focusExploreSearch) {
    ui.focusExploreSearch = false;
    const es = $('#explore-search');
    if (es) { try { es.focus(); if (es.setSelectionRange) es.setSelectionRange(es.value.length, es.value.length); } catch (e) { /* ignore */ } }
  }
  if (opts.focus) {
    const el = $(opts.focus);
    if (el) {
      try {
        el.focus({ preventScroll: true });
        if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type !== 'file')) {
          const v = el.value; el.value = ''; el.value = v;
          if (el.setSelectionRange) el.setSelectionRange(v.length, v.length);
        }
      } catch (e) { /* ignore */ }
    }
  }
  if (typeof syncStoryTimer === 'function') syncStoryTimer();
  if (typeof tickCountdowns === 'function') tickCountdowns();
  if (typeof refreshNetStatus === 'function') refreshNetStatus();
  if (opts.top) {
    const v = $('#view');
    if (v && typeof v.focus === 'function') { try { v.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
}

function focusModal() {
  const dlg = $('#overlay-root .modal, #overlay-root .story-view');
  if (!dlg) return;
  const pi = dlg.querySelector('#palette-input');
  if (pi) { try { pi.focus(); return; } catch (e) { /* ignore */ } }
  try { dlg.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
}

function renderModal() {
  const root = $('#overlay-root');
  if (!root) return;
  const m = ui.modal;
  if (!m || ui.view === 'auth') {
    root.innerHTML = ''; document.body.style.overflow = '';
    root._open = false; root._modalRef = null;
    return;
  }
  if (m.type === 'video-note' && root._open && root._modalRef === m) return;
  let html = '';
  if (m.type === 'post') html = postModalHTML(m.id);
  else if (m.type === 'post-likes' || m.type === 'post-views') html = postPeopleModalHTML(m);
  else if (m.type === 'product') html = productModalHTML(m.id);
  else if (m.type === 'service') html = serviceModalHTML(m.id);
  else if (m.type === 'work') html = workModalHTML(m.id);
  else if (m.type === 'story') html = storyModalHTML();
  else if (m.type === 'edit-profile') html = editProfileModalHTML();
  else if (m.type === 'add-work') html = addWorkModalHTML();
  else if (m.type === 'confirm') html = confirmModalHTML(m);
  else if (m.type === 'report') html = reportModalHTML(m);
  else if (m.type === 'onboarding') html = onboardingModalHTML();
  else if (m.type === 'notif-prompt') html = notifPromptModalHTML(m);
  else if (m.type === 'follows') html = followsModalHTML(m);
  else if (m.type === 'chat-theme') html = chatThemeModalHTML(m);
  else if (m.type === 'chat-gallery') html = chatGalleryModalHTML(m);
  else if (m.type === 'video-note') html = videoNoteModalHTML(m);
  else if (m.type === 'circle-view') html = circleViewModalHTML(m);
  else if (m.type === 'status') html = statusModalHTML();
  else if (m.type === 'palette') html = paletteModalHTML();
  else if (m.type === 'edit-product') html = editProductModalHTML(m.id);
  else if (m.type === 'edit-service') html = editServiceModalHTML(m.id);
  else if (m.type === 'edit-work') html = editWorkModalHTML(m.id);
  if (!html && typeof extraModalHTML === 'function') html = extraModalHTML(m);

  if (!html) { root.innerHTML = ''; document.body.style.overflow = ''; root._open = false; root._modalRef = null; return; }
  const wasOpen = !!root._open;
  if (!wasOpen) ui._lastFocus = document.activeElement;
  document.body.style.overflow = 'hidden';
  if (m.type === 'story') {
    root.innerHTML = '<div class="modal-backdrop" data-action="backdrop">' + html + '</div>';
  } else if (m.type === 'circle-view') {
    root.innerHTML = '<div class="modal-backdrop circle-backdrop" data-action="backdrop">' + html + '</div>';
  } else if (m.type === 'palette') {
    root.innerHTML = '<div class="modal-backdrop" data-action="backdrop"><div class="modal palette-modal" role="dialog" aria-modal="true" aria-label="Командная строка" tabindex="-1">' + html + '</div></div>';
  } else {
    root.innerHTML = '<div class="modal-backdrop" data-action="backdrop"><div class="modal' + (m.sm ? ' sm' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">' + html + '</div></div>';
  }
  root._open = true;
  root._modalRef = m;
  if (!wasOpen) focusModal();
}

function restoreFocus() {
  const el = ui._lastFocus; ui._lastFocus = null;
  if (el && document.contains(el) && typeof el.focus === 'function') {
    try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
}

function closeModal() {
  const wasOnboarding = !!(ui.modal && ui.modal.type === 'onboarding');
  const wasVideoNote = !!(ui.modal && ui.modal.type === 'video-note');
  ui.modal = null; ui.pending = []; ui.attach = null; ui.voice = null; ui.msgRef = null;
  if (ui.rec && typeof stopVoiceRec === 'function') stopVoiceRec(true);
  if (wasVideoNote && typeof closeVideoNote === 'function') closeVideoNote();
  if (typeof closeCircleViewer === 'function') closeCircleViewer();
  if (typeof clearStoryTimer === 'function') clearStoryTimer();
  if (wasOnboarding) { state.settings.onboarded = true; save(); setTimeout(function () { if (typeof maybeShowNotifPrompt === 'function') maybeShowNotifPrompt(); }, 500); }
  renderModal();
  restoreFocus();
}

function openModal(m) { ui.pending = []; ui.modal = m; renderModal(); }

/* ---------- domain mutations (delegates to db.js) ---------- */
async function createOrder(kind, refId) {
  const id = await dbCreateOrder(kind, refId);
  if (!id) return;
  ui.modal = null; renderModal();
  toast('Заказ оформлен. Автор получил заявку.');
  ui.shopTab = 'orders';
  go('shop/orders');
}

async function sendMessage(threadId, form) {
  const me = meUser();
  const t = state.threads.find(x => x.id === threadId);
  if (!me || !t) return;
  const ta = form ? form.querySelector('#msg-input') : null;
  const text = ta ? ta.value.trim() : '';
  if (ui.rec && typeof stopVoiceRec === 'function') stopVoiceRec(true);
  const voice = ui.voice ? { data: ui.voice.data, dur: ui.voice.dur || 0 } : null;
  const video = ui.video ? { data: ui.video.data, dur: ui.video.dur || 0, kind: ui.video.kind || 'video' } : null;
  if (!text && !ui.attach && !voice && !video) { toast('Напишите сообщение, прикрепите фото, видео или запишите голосовое.'); if (ta) ta.focus(); return; }
  const offline = !!state.settings.offline;
  const reply = ui.replyTo ? { id: ui.replyTo.id, name: ui.replyTo.name, text: ui.replyTo.text } : null;
  const payload = { text: text, image: ui.attach || null, voice: voice, video: video, ref: ui.msgRef || null, reply: reply };
  delete state.drafts[t.id];
  ui.attach = null; ui.voice = null; ui.video = null; ui.msgRef = null; ui.replyTo = null; ui.focusMsg = true;

  if (offline) {
    /* нет сети: сообщение остаётся на устройстве до восстановления соединения */
    const m = { id: uid('m'), from: me.id, text: payload.text, at: Date.now(), status: 'queue' };
    if (payload.image) m.image = payload.image;
    if (payload.voice) { m.audio = payload.voice.data; m.audioDur = payload.voice.dur; }
    if (payload.video) { m.video = payload.video.data; m.videoDur = payload.video.dur; m.videoKind = payload.video.kind; }
    if (payload.ref) m.ref = payload.ref;
    if (payload.reply) m.reply = payload.reply;
    t.messages.push(m);
    state.queue.push({ threadId: t.id, msgId: m.id });
    save(); render();
    toast('Нет сети: сообщение сохранено в очереди.');
    return;
  }

  const btn = form ? form.querySelector('button[type="submit"]') : null;
  if (btn) btn.disabled = true;
  try {
    await dbSendMessage(threadId, payload);
  } catch (e) {
    toast('Не удалось отправить: ' + ((e && e.message) || e));
    if (btn) btn.disabled = false;
    return;
  }
  render();
  toast('Сообщение отправлено.');
}

async function sendSticker(threadId, sticker) {
  const me = meUser();
  const t = state.threads.find(x => x.id === threadId);
  if (!me || !t || !sticker) return;
  if (typeof stopVoiceRec === 'function' && ui.rec) stopVoiceRec(true);
  if (!!state.settings.offline) {
    const m = { id: uid('m'), from: me.id, text: sticker, at: Date.now(), status: 'queue' };
    t.messages.push(m);
    state.queue.push({ threadId: t.id, msgId: m.id });
    save(); render();
    toast('Нет сети: стикер сохранён в очереди.');
    return;
  }
  try { await dbSendMessage(threadId, { text: sticker }); }
  catch (e) { toast('Не удалось отправить стикер: ' + ((e && e.message) || e)); return; }
  render();
}

async function sendVoiceNow(threadId, voice) {
  const me = meUser();
  const t = state.threads.find(x => x.id === threadId);
  if (!me || !t || !voice) return;
  if (typeof stopVoicePlayback === 'function') stopVoicePlayback();
  const payload = { text: '', image: null, voice: { data: voice.data, dur: voice.dur || 0 }, video: null, ref: null, reply: null };
  if (!!state.settings.offline) {
    const m = { id: uid('m'), from: me.id, text: '', audio: voice.data, audioDur: voice.dur || 0, at: Date.now(), status: 'queue' };
    t.messages.push(m);
    state.queue.push({ threadId: t.id, msgId: m.id });
    save(); render();
    toast('Нет сети: голосовое сообщение сохранено в очереди.');
    return;
  }
  try { await dbSendMessage(threadId, payload); }
  catch (e) { toast('Не удалось отправить голосовое: ' + ((e && e.message) || e)); return; }
  render();
  toast('Голосовое сообщение отправлено.');
}

async function sendVideoNote(threadId, vn) {
  const me = meUser();
  const t = state.threads.find(x => x.id === threadId);
  if (!me || !t || !vn || !vn.data) return;
  if (typeof stopVoicePlayback === 'function') stopVoicePlayback();
  const payload = { text: '', image: null, voice: null, video: { data: vn.data, dur: vn.dur || 1, mime: vn.mime || 'video/webm' }, ref: null, reply: null };
  if (!!state.settings.offline) {
    const m = { id: uid('m'), from: me.id, text: '', video: vn.data, videoDur: vn.dur || 1, at: Date.now(), status: 'queue' };
    t.messages.push(m);
    state.queue.push({ threadId: t.id, msgId: m.id });
    save(); render();
    toast('Нет сети: видеосообщение сохранено в очереди.');
    return;
  }
  try { await dbSendMessage(threadId, payload); }
  catch (e) { toast('Не удалось отправить видеосообщение: ' + ((e && e.message) || e)); return; }
  render();
  toast('Видеосообщение отправлено.');
}

async function publishFromForm(kind, form) {
  const me = meUser();
  const val = id => { const el = $(id); return el ? el.value.trim() : ''; };
  let data = null, doneText = '', target = 'home';

  if (kind === 'post') {
    const text = val('#f-post-text');
    if (!text && !ui.pending.length) { toast('Добавьте описание или хотя бы одно фото.'); const el = $('#f-post-text'); if (el) el.focus(); return; }
    const baEl = document.getElementById('f-post-ba'), thEl = document.getElementById('f-post-theme');
    data = {
      text: text,
      images: ui.pending.slice(),
      category: val('#f-post-cat') || 'Иллюстрация',
      tags: val('#f-post-tags').split(',').map(t => t.replace(/^#/, '').trim()).filter(Boolean).slice(0, 8),
      visibility: val('#f-post-vis') || 'all',
      beforeAfter: !!(baEl && baEl.checked && ui.pending.length >= 2),
      themeKey: (thEl && thEl.checked && typeof currentTheme === 'function') ? currentTheme().key : null
    };
    const sEl = document.getElementById('f-post-schedule'); const sRaw = sEl ? sEl.value : ''; let scheduledAt = null; if (sRaw) { const dt = new Date(sRaw); if (!isNaN(dt.getTime()) && dt.getTime() > Date.now() + 60000) scheduledAt = dt.toISOString(); }
    data.scheduledAt = scheduledAt;
    doneText = scheduledAt ? 'Публикация запланирована.' : 'Публикация вышла в ленту.'; target = 'home';
  } else if (kind === 'story') {
    if (!ui.pending.length) { toast('Выберите фото для истории.'); return; }
    const musicLabel = val('#f-story-music');
    const music = musicLabel ? (state.musicTracks || []).find(t => ((t.artist ? t.artist + ' — ' : '') + t.title) === musicLabel) : null;
    if (musicLabel && !music) { toast('Выберите трек из списка или загрузите свой.'); const mEl = $('#f-story-music'); if (mEl) mEl.focus(); return; }
    data = { image: ui.pending[0], caption: val('#f-story-cap').slice(0, 90), filter: val('#f-story-filter') || 'none', musicUrl: music ? music.url : null, musicTitle: music ? music.title : null, musicArtist: music ? music.artist : null };
    doneText = 'История добавлена в ленту.'; target = 'home';
  } else if (kind === 'product') {
    const title = val('#f-prod-title'), price = parseInt(val('#f-prod-price'), 10), desc = val('#f-prod-desc');
    if (!title) { toast('Укажите название товара.'); $('#f-prod-title').focus(); return; }
    if (!price || price < 1) { toast('Укажите цену больше нуля.'); $('#f-prod-price').focus(); return; }
    if (!ui.pending.length) { toast('Добавьте фото товара.'); return; }
    const secEl = document.getElementById('f-prod-secret');
    data = { title: title, price: price, category: val('#f-prod-cat') || 'Handmade', desc: desc, image: ui.pending[0], secret: !!(secEl && secEl.checked) };
    doneText = 'Товар выставлен в магазине.'; target = 'profile';
  } else if (kind === 'service') {
    const title = val('#f-serv-title'), desc = val('#f-serv-desc'), from = parseInt(val('#f-serv-from'), 10), to = parseInt(val('#f-serv-to'), 10), term = val('#f-serv-term') || 'По договорённости';
    if (!title) { toast('Укажите название услуги.'); $('#f-serv-title').focus(); return; }
    if (!from || from < 1) { toast('Укажите цену «от» больше нуля.'); $('#f-serv-from').focus(); return; }
    if (to && to < from) { toast('Цена «до» не может быть меньше цены «от».'); $('#f-serv-to').focus(); return; }
    const secEl2 = document.getElementById('f-serv-secret');
    data = { title: title, desc: desc, priceFrom: from, priceTo: to || null, term: term, examples: ui.pending.slice(0, 3), secret: !!(secEl2 && secEl2.checked) };
    doneText = 'Услуга опубликована.'; target = 'profile';
  }
  if (!data) return;

  const btn = form ? form.querySelector('button[type="submit"]') : null;
  if (btn) { btn.disabled = true; btn.textContent = 'Публикуем…'; }
  try {
    await dbPublish(kind, data);
  } catch (e) {
    toast('Не удалось опубликовать: ' + ((e && e.message) || e));
    if (btn) { btn.disabled = false; btn.textContent = kind === 'story' ? 'Добавить историю' : kind === 'product' ? 'Выставить в магазине' : kind === 'service' ? 'Опубликовать услугу' : 'Опубликовать'; }
    return;
  }
  clearFormDraft(kind);
  ui.pending = []; save();
  toast(doneText);
  if (target === 'profile') { ui.profileFor = me.id; ui.profileTab = 'shop'; }
  go(target);
}
