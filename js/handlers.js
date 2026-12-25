/* Bloom Studio — actions, forms, event wiring, init */
'use strict';

let _storyTimer = null;
function clearStoryTimer() { if (_storyTimer) { clearTimeout(_storyTimer); _storyTimer = null; } }

/* ---------- голосовые сообщения: запись с микрофона ---------- */
let _voiceRec = null;
async function startVoiceRec() {
  if (_voiceRec) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Запись голоса не поддерживается этим браузером.');
    return;
  }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { toast('Не удалось получить доступ к микрофону. Разрешите его в настройках браузера.'); return; }
  let mr;
  try { mr = new MediaRecorder(stream); }
  catch (e) { try { stream.getTracks().forEach(t => t.stop()); } catch (e2) { /* ignore */ } toast('Не удалось начать запись.'); return; }
  const rec = { recorder: mr, stream: stream, chunks: [], startedAt: Date.now(), timer: null, cancelled: false, threadId: ui.param };
  mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) rec.chunks.push(ev.data); };
  mr.onstop = function () {
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    if (rec.cancelled) return;
    const dur = Math.max(1, Math.round((Date.now() - rec.startedAt) / 1000));
    const blob = new Blob(rec.chunks, { type: mr.mimeType || 'audio/webm' });
    if (!blob.size) { toast('Запись пустая — попробуйте ещё раз.'); return; }
    const fr = new FileReader();
    fr.onload = function () {
      ui.voice = { data: String(fr.result), dur: dur, threadId: rec.threadId };
      const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
      const mi = $('#msg-input'); if (mi) { try { mi.focus(); } catch (e) { /* ignore */ } }
      if (typeof onVoiceReady === 'function') { try { onVoiceReady(); } catch (e2) { /* ignore */ } }
    };
    fr.onerror = function () { toast('Не удалось сохранить запись.'); };
    fr.readAsDataURL(blob);
  };
  _voiceRec = rec;
  ui.rec = { startedAt: rec.startedAt, threadId: rec.threadId };
  mr.start();
  rec.timer = setInterval(function () {
    const el = $('#rec-time');
    if (el) el.textContent = fmtDur(Math.round((Date.now() - rec.startedAt) / 1000));
  }, 250);
  const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
}
function stopVoiceRec(cancel) {
  const r = _voiceRec; if (!r) return;
  _voiceRec = null;
  r.cancelled = !!cancel;
  if (r.timer) { clearInterval(r.timer); r.timer = null; }
  try { if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop(); } catch (e) { /* ignore */ }
  try { (r.stream.getTracks() || []).forEach(t => t.stop()); } catch (e) { /* ignore */ }
  ui.rec = null;
  const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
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
  'explore-tab'(el) { ui.exploreTab = el.dataset.tab; ui.exploreCat = 'Все'; setHashSilently('#/explore/' + ui.exploreTab); render(); },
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
    ui.emojiTab = el.dataset.tab === 'ny' ? 'ny' : 'smile';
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
  'sticker-send'(el) {
    const ta = $('#msg-input');
    const f = ta ? ta.closest('form[data-form="message"]') : null;
    const threadId = (f && f.dataset.thread) || (ui.view === 'messages' ? ui.param : null);
    const st = el.dataset.sticker || '';
    if (!threadId || !st) return;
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
  'msg-record'() {
    if (_voiceRec) { stopVoiceRec(false); return; }
    if (ui.voice) ui.voice = null;
    startVoiceRec();
  },
  'msg-rec-stop'() { stopVoiceRec(false); },
  'msg-rec-cancel'() { stopVoiceRec(true); },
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
    ui.replyTo = { threadId: t.id, id: m.id, name: sender.name, text: st || m.text || (m.image ? 'Фото' : (m.audio ? 'Голосовое сообщение' : 'Вложение')) };
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML();
    const mi = $('#msg-input'); if (mi) { try { mi.focus(); } catch (e) { /* ignore */ } }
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
  async 'notif-read-all'() { await dbMarkAllNotifsRead(); },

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

  /* PWA: установка приложения */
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
  const files = Array.from(fileList || []).filter(f => f.type.indexOf('image/') === 0);
  if (!files.length) { toast('Выберите изображение: JPG, PNG или WebP.'); return; }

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
    const d = await compressImage(files[0], 1600, 0.82);
    if (!d) { toast('Не удалось прочитать файл.'); return; }
    try {
      await dbUploadCover(d);
      toast('Обложка профиля обновлена.');
      render();
    } catch (e2) { toast('Не удалось загрузить обложку: ' + ((e2 && e2.message) || e2)); }
    return;
  }
  if (kind === 'msg') {
    const d = await compressImage(files[0], 1280, 0.8);
    if (!d) { toast('Не удалось прочитать файл.'); return; }
    ui.attach = d;
    const box = $('#chat-attach'); if (box) box.innerHTML = chatAttachHTML(); else render();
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
  _saveTimer = setTimeout(function () { _saveTimer = null; save(); }, 400);
}
let _draftTimer = null;
function schedulePersistDrafts() {
  if (_draftTimer) clearTimeout(_draftTimer);
  _draftTimer = setTimeout(function () {
    _draftTimer = null;
    persistFormDrafts();
    if (ui.view === 'create') markDraftSavedUI();
  }, 450);
}

document.addEventListener('input', function (e) {
  const t = e.target;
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

/* ---------- PWA: service worker и установка приложения ---------- */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* офлайн-режим не критичен */ });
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
