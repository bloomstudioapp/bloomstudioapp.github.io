/* Bloom Studio — backend: Supabase (Auth, Postgres, Storage, Realtime) + демо-режим */
'use strict';

function readSupabaseConfig() {
  let url = '', key = '';
  try {
    const saved = JSON.parse(localStorage.getItem('bloom-supabase-cfg') || 'null');
    if (saved && saved.url && saved.key) { url = saved.url; key = saved.key; }
  } catch (e) { /* ignore */ }
  if (!url && typeof window !== 'undefined' && window.BLOOM_CONFIG) {
    url = window.BLOOM_CONFIG.supabaseUrl || '';
    key = window.BLOOM_CONFIG.supabaseKey || '';
  }
  return { url: String(url).trim().replace(/\/+$/, ''), key: String(key).trim() };
}
function hasSupabaseLib() { return typeof window !== 'undefined' && !!window.supabase && typeof window.supabase.createClient === 'function'; }
function detectMode() {
  let forced = '';
  try { forced = localStorage.getItem('bloom-mode') || ''; } catch (e) { /* ignore */ }
  if (forced === 'demo') return 'demo';
  const cfg = readSupabaseConfig();
  return (cfg.url && cfg.key && hasSupabaseLib()) ? 'supabase' : 'demo';
}

function translateDbError(err) {
  const m = String((err && err.message) || err || '');
  if (/row-level security|permission denied/i.test(m)) return 'Нет прав на это действие. Проверьте, что SQL-схема из supabase/schema.sql применена.';
  if (/duplicate key|unique/i.test(m)) return 'Такая запись уже существует.';
  if (/Could not find the table|schema cache/i.test(m)) return 'В базе нет нужной таблицы — выполните supabase/schema.sql.';
  if (/Failed to fetch|NetworkError|Load failed|fetch|timeout/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  if (/JWT|not authenticated|invalid claim/i.test(m)) return 'Сессия истекла — войдите заново.';
  if (/invalid input syntax for type uuid/i.test(m)) return 'Некорректный идентификатор записи.';
  return m || 'Неизвестная ошибка';
}
/* сетевые запросы с таймаутом: при слабой сети интерфейс не должен зависать навсегда */
function fetchWithTimeout(input, init) {
  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  let timer = null;
  const reqUrl = typeof input === 'string' ? input : ((input && input.url) || '');
  const isStorageUpload = /\/storage\/v1\/object\//.test(reqUrl);
  if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { /* ignore */ } }, isStorageUpload ? 300000 : 20000);
  const opts = Object.assign({}, init || {});
  if (ctrl && !opts.signal) opts.signal = ctrl.signal;
  return fetch(input, opts).then(function (res) {
    if (timer) clearTimeout(timer);
    return res;
  }, function (err) {
    if (timer) clearTimeout(timer);
    throw err;
  });
}

function translateAuthError(msg) {
  const m = String(msg || '');
  if (/Invalid login credentials/i.test(m)) return 'Неверный email или пароль.';
  if (/Email not confirmed/i.test(m)) return 'Email не подтверждён. Проверьте почту и перейдите по ссылке из письма.';
  if (/User already registered|already been registered|already exists/i.test(m)) return 'Аккаунт с таким email уже существует. Войдите или восстановите пароль.';
  if (/Password should be at least/i.test(m)) return 'Пароль должен быть не короче 6 символов.';
  if (/rate limit|Too many|over_email_send_rate_limit/i.test(m)) return 'Слишком много попыток. Попробуйте через пару минут.';
  if (/Unable to validate email|invalid format/i.test(m)) return 'Проверьте email — похоже, в нём опечатка.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  return 'Ошибка: ' + m;
}

function groupBy(rows, key) {
  const m = {};
  (rows || []).forEach(r => { const k = r[key]; (m[k] = m[k] || []).push(r); });
  return m;
}
let localSeenStories = [];

function applySnapshot(s) {
  const meId = state.currentUserId;
  const _prevThreads = state.threads || [];
  const _prevNotifs = state.notifications || [];
  const _oldMsgIds = {}; _prevThreads.forEach(t => (t.messages || []).forEach(m => { _oldMsgIds[m.id] = 1; }));
  const _oldNotifIds = {}; _prevNotifs.forEach(n => { _oldNotifIds[n.id] = 1; });
  const _wasLive = !!(typeof Backend !== 'undefined' && Backend._liveReady);
  const follows = s.follows || [], saved = s.saved || [];
  const followingBy = groupBy(follows, 'follower_id');
  const savedBy = groupBy(saved, 'user_id');
  const users = (s.profiles || []).map(p => ({
    id: p.id, name: p.name || 'Автор', handle: p.handle || 'author', tone: hashStr(p.id) % 8,
    bio: p.bio || '', dirs: Array.isArray(p.dirs) ? p.dirs : [], links: Array.isArray(p.links) ? p.links : [],
    avatar: p.avatar_url || null,
    cover: p.cover_url || null,
    lastSeen: p.last_seen_at ? Date.parse(p.last_seen_at) : 0,
    flags: (p.flags && typeof p.flags === 'object') ? p.flags : {},
    following: (followingBy[p.id] || []).map(f => f.following_id),
    saved: p.id === meId ? ((savedBy[meId] || []).map(x => x.post_id)) : [],
    seenStories: p.id === meId ? localSeenStories.slice() : []
  }));
  const likesBy = groupBy(s.post_likes || [], 'post_id');
  const postViewsBy = groupBy(s.post_views || [], 'post_id');
  const commentsBy = groupBy(s.comments || [], 'post_id');
  const posts = (s.posts || []).map(p => ({
    id: p.id, userId: p.user_id, text: p.text || '', images: Array.isArray(p.images) ? p.images : [],
    category: p.category || '', tags: Array.isArray(p.tags) ? p.tags : [], at: Date.parse(p.created_at) || Date.now(),
    visibility: p.visibility || 'all', themeKey: p.theme_key || null, beforeAfter: !!p.before_after,
    likes: (likesBy[p.id] || []).map(l => l.user_id),
    views: (postViewsBy[p.id] || []).map(v => v.user_id),
    comments: (commentsBy[p.id] || []).map(c => ({ id: c.id, userId: c.user_id, text: c.text, at: Date.parse(c.created_at) || Date.now() }))
  }));
  const now = Date.now();
  const storyLikesBy = groupBy(s.story_likes || [], 'story_id');
  const storyViewsBy = groupBy(s.story_views || [], 'story_id');
  const stories = (s.stories || []).filter(x => x.expires_at && Date.parse(x.expires_at) > now)
    .map(st => ({ id: st.id, userId: st.user_id, ref: st.image_url, caption: st.caption || '', at: Date.parse(st.created_at) || now, likes: (storyLikesBy[st.id] || []).map(x => x.user_id), views: (storyViewsBy[st.id] || []).map(x => x.user_id), music: st.music_url || null, musicTitle: st.music_title || '', musicArtist: st.music_artist || '', filter: st.filter || 'none' }));
  const works = (s.works || []).map(w => ({ id: w.id, userId: w.user_id, title: w.title, collection: w.collection || 'Без коллекции', category: w.category || '', desc: w.description || '', image: w.image_url, likes: w.likes || 0, at: Date.parse(w.created_at) || now }));
  const products = (s.products || []).map(p => ({ id: p.id, userId: p.user_id, title: p.title, desc: p.description || '', price: p.price, category: p.category || '', image: p.image_url, secret: !!p.secret, at: Date.parse(p.created_at) || now }));
  const services = (s.services || []).map(sv => ({ id: sv.id, userId: sv.user_id, title: sv.title, desc: sv.description || '', priceFrom: sv.price_from, priceTo: sv.price_to || null, term: sv.term || 'По договорённости', examples: Array.isArray(sv.examples) ? sv.examples : [], secret: !!sv.secret, at: Date.parse(sv.created_at) || now }));
  const evBy = groupBy(s.order_events || [], 'order_id');
  const orders = (s.orders || []).map(o => ({ id: o.id, buyerId: o.buyer_id, sellerId: o.seller_id, kind: o.kind, refId: o.ref_id || null, title: o.title, price: o.price, status: o.status, at: Date.parse(o.created_at) || now, history: (evBy[o.id] || []).map(e => ({ status: e.status, at: Date.parse(e.created_at) || now, kind: e.kind || 'status', text: e.text || '', image: e.image_url || null, audio: e.audio_url || null, audioDur: e.audio_dur || 0 })) }));
  const reviews = (s.reviews || []).map(r => ({ id: r.id, orderId: r.order_id, sellerId: r.seller_id, buyerId: r.buyer_id, rating: r.rating, text: r.text, at: Date.parse(r.created_at) || now }));
  const msgsBy = groupBy(s.messages || [], 'conversation_id');
  const readsBy = {};
  (s.reads || []).forEach(r => {
    readsBy[r.conversation_id] = readsBy[r.conversation_id] || {};
    readsBy[r.conversation_id][r.user_id] = Date.parse(r.last_read_at) || 0;
  });
  const cmBy = groupBy(s.conversation_members || [], 'conversation_id');
  const threads = (s.conversations || []).filter(c => c.kind === 'group' ? (cmBy[c.id] || []).some(x => x.user_id === meId) : (c.user_a === meId || c.user_b === meId)).map(c => {
    const isGroup = c.kind === 'group';
    const groupMembers = cmBy[c.id] || [];
    const peerId = c.user_a === meId ? c.user_b : c.user_a;
    const convReads = readsBy[c.id] || {};
    const msgs = (msgsBy[c.id] || []).filter(m => !m.deleted_for_all).map(m => {
      const at = Date.parse(m.created_at) || now;
      return {
        id: m.id, from: m.sender_id, text: m.text || '', image: m.image_url || null,
        audio: m.audio_url || null, audioDur: m.audio_dur || 0,
        video: m.video_url || null, videoDur: m.video_dur || 0,
        videoKind: m.video_kind || (m.video_url ? 'circle' : null),
        reactions: (m.reactions && typeof m.reactions === 'object') ? m.reactions : {},
        ref: (m.ref_type && m.ref_id) ? { type: m.ref_type, id: m.ref_id } : null,
        reply: m.reply || null,
        pinned: !!m.pinned_at, pinnedBy: m.pinned_by || null,
        at: at, status: 'sent',
        read: m.sender_id === meId ? ((convReads[peerId] || 0) >= at) : false
      };
    });
    const lastRead = convReads[meId] || 0;
    const unread = msgs.filter(m => m.from !== meId && m.at > lastRead).length;
    const participantIds = isGroup ? groupMembers.map(x => x.user_id) : [c.user_a, c.user_b];
    return { id: c.id, kind: isGroup ? 'group' : 'private', title: c.title || 'Группа', avatarUrl: c.avatar_url || null, ownerId: c.owner_id || null, groupMembers: groupMembers.map(x => ({ userId: x.user_id, role: x.role || 'member' })), admins: groupMembers.filter(x => x.role === 'admin' || x.role === 'owner').map(x => x.user_id), wallType: c.wall_type || null, wallValue: c.wall_value || null, participants: participantIds, messages: msgs, unread: unread ? { [meId]: unread } : {} };
  });
  const notifications = (s.notifications || []).map(n => ({ id: n.id, userId: n.user_id, type: n.type, actorId: n.actor_id || null, text: n.text || '', link: n.link || null, read: !!n.read, at: Date.parse(n.created_at) || now }));
  const reports = (s.reports || []).map(r => ({ id: r.id, userId: r.user_id, kind: r.target_type, targetId: r.target_id, reason: r.reason, comment: r.comment || '', at: Date.parse(r.created_at) || now }));

  state.users = users; state.posts = posts; state.stories = stories; state.works = works; state.products = products;
  state.services = services; state.orders = orders; state.reviews = reviews; state.threads = threads; state.notifications = notifications;
  state.reports = reports;
  state.musicTracks = (s.music_tracks || []).map(m => ({ id: m.id, title: m.title || 'Без названия', artist: m.artist || '', url: m.audio_url, at: Date.parse(m.created_at) || now }));
  state.postCollections = (s.post_collections || []).map(c => ({ id: c.id, userId: c.user_id, name: c.name || 'Коллекция', at: Date.parse(c.created_at) || now, postIds: (s.collection_posts || []).filter(x => x.collection_id === c.id).map(x => x.post_id) }));
  state.highlights = (s.story_highlights || []).map(h => ({ id: h.id, userId: h.user_id, title: h.title || 'Актуальное', cover: h.cover_url || null, at: Date.parse(h.created_at) || now, storyIds: (s.story_highlight_items || []).filter(x => x.highlight_id === h.id).map(x => x.story_id) }));
  state.wishes = (s.wishes || []).map(w => ({ id: w.id, userId: w.user_id, title: w.title, desc: w.description || '', budget: w.budget || 0, deadline: w.deadline || '', status: w.status || 'open', at: Date.parse(w.created_at) || now }));
  const pmm = groupBy(s.pool_members || [], 'pool_id');
  state.pools = (s.pools || []).map(x => ({ id: x.id, userId: x.user_id, title: x.title, desc: x.description || '', image: x.image_url || null, price: x.price || 0, target: x.target || 3, deadline: Date.parse(x.deadline) || 0, at: Date.parse(x.created_at) || now, members: (pmm[x.id] || []).map(m => m.user_id) }));
  const bom = groupBy(s.barter_offers || [], 'item_id');
  state.barterItems = (s.barter_items || []).map(x => ({ id: x.id, userId: x.user_id, title: x.title, desc: x.description || '', image: x.image_url || null, want: x.want || '', status: x.status || 'open', at: Date.parse(x.created_at) || now, offers: (bom[x.id] || []).map(o => ({ id: o.id, userId: o.user_id, text: o.text || '', status: o.status || 'pending', at: Date.parse(o.created_at) || now })) }));
  const abm = groupBy(s.auction_bids || [], 'auction_id');
  state.auctions = (s.auctions || []).map(x => ({ id: x.id, userId: x.user_id, title: x.title, desc: x.description || '', image: x.image_url || null, startPrice: x.start_price || 0, step: x.step || 100, endsAt: Date.parse(x.ends_at) || 0, at: Date.parse(x.created_at) || now, bids: (abm[x.id] || []).map(b => ({ id: b.id, userId: b.user_id, amount: b.amount || 0, at: Date.parse(b.created_at) || now })) }));
  state.passports = (s.passports || []).map(x => ({ id: x.id, number: x.number, orderId: x.order_id || null, authorId: x.author_id, ownerId: x.owner_id, title: x.title || '', story: x.story || '', at: Date.parse(x.created_at) || now }));
  state.whispers = (s.whispers || []).map(x => ({ id: x.id, toUserId: x.to_user_id, question: x.question || '', answer: x.answer || '', at: Date.parse(x.created_at) || now, answeredAt: Date.parse(x.answered_at) || 0 }));
  const gpm = groupBy(s.gift_pledges || [], 'wish_id');
  state.giftWishes = (s.gift_wishes || []).map(x => ({ id: x.id, userId: x.user_id, productId: x.product_id, note: x.note || '', at: Date.parse(x.created_at) || now, pledges: (gpm[x.id] || []).map(p => ({ id: p.id, userId: p.user_id, amount: p.amount || 0, at: Date.parse(p.created_at) || now })) }));
  state.themeVotes = (s.theme_votes || []).map(x => ({ id: x.id, themeKey: x.theme_key, postId: x.post_id, userId: x.user_id, at: Date.parse(x.created_at) || now }));
  try { const _me = users.find(u => u.id === meId); if (_me) localStorage.setItem('bloom-me-cache', JSON.stringify(_me)); } catch (e) { /* ignore */ }
  try {
    if (_wasLive && meId) {
      const _freshMsgs = [], _freshNotifs = [];
      threads.forEach(t => { t.messages.forEach(m => { if (m.from !== meId && !_oldMsgIds[m.id]) _freshMsgs.push({ m: m, t: t }); }); });
      notifications.forEach(n => { if (!n.read && n.userId === meId && !_oldNotifIds[n.id]) _freshNotifs.push(n); });
      if (_freshMsgs.length || _freshNotifs.length) { if (typeof announceIncoming === 'function') announceIncoming(_freshMsgs, _freshNotifs); }
    }
  } catch (e) { /* ignore */ }
}

async function dataUrlToBlob(dataUrl) {
  const s = String(dataUrl || '');
  const at = s.indexOf(';base64,');
  if (!/^data:/.test(s) || at < 0) return null;
  const mime = s.slice(5, at).split(';')[0] || 'image/jpeg';
  const bin = atob(s.slice(at + 8));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
async function uploadImage(dataUrl, folder) {
  if (!Backend.client || !state.currentUserId) throw new Error('Нет подключения к серверу.');
  if (!/^data:/.test(String(dataUrl || ''))) return dataUrl;
  const blob = await dataUrlToBlob(dataUrl);
  if (!blob) throw new Error('Не удалось подготовить изображение.');
  const mime = blob.type || 'image/jpeg';
  const ext = /png/.test(mime) ? 'png' : /webp/.test(mime) ? 'webp' : 'jpg';
  const path = state.currentUserId + '/' + (folder || 'misc') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const up = await Backend.client.storage.from('bloom').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '31536000' });
  if (up.error) throw new Error('Storage: ' + translateDbError(up.error));
  const pub = Backend.client.storage.from('bloom').getPublicUrl(path);
  return pub.data.publicUrl;
}
async function uploadVoice(dataUrl, folder) {
  if (!Backend.client || !state.currentUserId) throw new Error('Нет подключения к серверу.');
  if (!/^data:/.test(String(dataUrl || ''))) return dataUrl;
  const blob = await dataUrlToBlob(dataUrl);
  if (!blob) throw new Error('Не удалось подготовить запись.');
  const mime = blob.type || 'audio/webm';
  const ext = /mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
  const path = state.currentUserId + '/' + (folder || 'voice') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const up = await Backend.client.storage.from('bloom').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '31536000' });
  if (up.error) throw new Error('Storage: ' + translateDbError(up.error));
  const pub = Backend.client.storage.from('bloom').getPublicUrl(path);
  return pub.data.publicUrl;
}
async function uploadVideo(dataUrl, folder) {
  if (!Backend.client || !state.currentUserId) throw new Error('Нет подключения к серверу.');
  if (!/^data:/.test(String(dataUrl || ''))) return dataUrl;
  const blob = await dataUrlToBlob(dataUrl);
  if (!blob) throw new Error('Не удалось подготовить видео.');
  const mime = blob.type || 'video/webm';
  const ext = /mp4/.test(mime) ? 'mp4' : /quicktime/.test(mime) ? 'mov' : 'webm';
  const path = state.currentUserId + '/' + (folder || 'video') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const up = await Backend.client.storage.from('bloom').upload(path, blob, { contentType: mime, upsert: false, cacheControl: '31536000' });
  if (up.error) throw new Error('Storage: ' + translateDbError(up.error));
  const pub = Backend.client.storage.from('bloom').getPublicUrl(path);
  return pub.data.publicUrl;
}

const Backend = {
  mode: detectMode(),
  cfg: readSupabaseConfig(),
  client: null,
  remoteError: '',
  lastError: '',
  channel: null,
  _busy: false,
  _pending: false,
  _timer: null,
  typingChannel: null,
  _typingTimer: null,
  presenceChannel: null,
  _presenceBeat: null,
  _lastTypingAt: 0,

  async boot() {
    if (this.mode !== 'supabase') return;
    if (!this.cfg.url || !this.cfg.key || !hasSupabaseLib()) { this.mode = 'demo'; return; }
    try {
      this.client = window.supabase.createClient(this.cfg.url, this.cfg.key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        global: { fetch: fetchWithTimeout }
      });
    } catch (e) {
      this.mode = 'demo';
      this.remoteError = 'Не удалось инициализировать Supabase: ' + (e && e.message || e);
      return;
    }
    try {
      this.client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          if (state.currentUserId) { state.currentUserId = null; this.unsubscribe(); render(); }
          return;
        }
        if (event === 'PASSWORD_RECOVERY') { ui.recovering = true; ui.view = 'auth'; ui.authMode = 'recovery'; render(); return; }
        if (event === 'SIGNED_IN' && session && session.user && session.user.id !== state.currentUserId) {
          state.currentUserId = session.user.id;
          this._lastSnap = null;
          this.afterLogin().then(() => {
            if (ui.recovering) { ui.view = 'auth'; ui.authMode = 'recovery'; render(); }
            else if (ui.view === 'auth') {
              const raw = location.hash.replace(/^#\/?/, '');
              if (!raw || raw === 'auth') go('home');
              else { applyRoute(); render({ top: true }); }
            }
            else { applyRoute(); render(); }
          }).catch(() => {});
        }
      });
    } catch (e) { /* ignore listener errors */ }
    try {
      const mc = localStorage.getItem('bloom-me-cache');
      if (mc) { const mu = JSON.parse(mc); if (mu && mu.id) { state.currentUserId = mu.id; if (!state.users || !state.users.length) state.users = [mu]; const raw = localStorage.getItem('bloom-snapshot-v1:' + mu.id); if (raw) { try { applySnapshot(JSON.parse(raw)); } catch (e) { /* ignore */ } } if (typeof render === 'function') render(); } }
    } catch (e) { /* ignore */ }
    try {
      const res = await this.client.auth.getSession();
      const session = res && res.data && res.data.session;
      if (session && session.user) {
        state.currentUserId = session.user.id;
        try { const mc = localStorage.getItem('bloom-me-cache'); if (mc && !state.users.length) { const mu = JSON.parse(mc); if (mu && mu.id === session.user.id) state.users = [mu]; } } catch (e) { /* ignore */ }
        /* сохранённый вход: сохраняем открытую страницу (например, вкладку профиля), данные догружаем в фоне */
        if (ui.view === 'auth' && !ui.recovering) {
          const raw = location.hash.replace(/^#\/?/, '');
          if (!raw || raw === 'auth') location.hash = '#/home';
          applyRoute();
        }
        render();
        try { await this.afterLogin(); } catch (e) {
          this.remoteError = 'Нет связи с сервером. Вход сохранён — данные подгрузятся, когда появится интернет.';
        }
        if (state.currentUserId && ui.view !== 'auth') render();
      } else {
        state.currentUserId = null;
      }
    } catch (e) {
      this.remoteError = 'Нет связи с сервером Supabase. Проверьте интернет или откройте демо-режим.';
      try {
        const mc = localStorage.getItem('bloom-me-cache');
        if (mc) { const mu = JSON.parse(mc); if (mu && mu.id) { state.currentUserId = mu.id; if (!state.users || !state.users.length) state.users = [mu]; render(); setTimeout(() => { this.afterLogin().catch(() => {}); }, 2500); } }
      } catch (e2) { state.currentUserId = null; }
    }
  },

  async afterLogin() {
    const c = this.client, me = state.currentUserId;
    if (!c || !me) return;
    try {
      const res = await c.from('profiles').select('id').eq('id', me).maybeSingle();
      if (!res.error && !res.data) {
        const ures = await c.auth.getUser();
        const user = ures && ures.data && ures.data.user;
        const md = (user && user.user_metadata) || {};
        let name = String(md.name || '').trim();
        if (!name) { const email = (user && user.email) || ''; name = email ? email.split('@')[0] : 'Автор'; }
        let base = String(md.handle || name).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
        if (base.length < 3) base = 'author';
        await c.from('profiles').insert({ id: me, name: name.slice(0, 60), handle: base + '_' + Math.random().toString(36).slice(2, 6) });
      }
    } catch (e) { /* профиль создаст триггер; продолжаем загрузку */ }
    try { await this.loadSnapshot(); } catch (e) {
      this.remoteError = 'Нет связи с сервером. Данные обновятся позже.';
      setTimeout(() => { try { if (state.currentUserId && !this._busy) this.refresh(); } catch (e2) { /* ignore */ } }, 2500);
    }
    this.subscribe();
    try { if (window.AndroidBridge && typeof AndroidBridge.getFcmToken === 'function') { const _t = AndroidBridge.getFcmToken(); if (_t) dbSaveDeviceToken(_t); } } catch (e) { /* ignore */ }
    if (typeof syncPushAfterLogin === 'function') { try { syncPushAfterLogin(); } catch (e) { /* ignore */ } }
    if (typeof maybeShowNotifPrompt === 'function') { setTimeout(function () { try { maybeShowNotifPrompt(); } catch (e) { /* ignore */ } }, 1200); }
  },

  async loadSnapshot() {
    const c = this.client, me = state.currentUserId;
    if (!c || !me) return;
    const self = this;
    const makeQueries = () => ({
      profiles: c.from('profiles').select('*').limit(250),
      follows: c.from('follows').select('*').limit(1500),
      posts: c.from('posts').select('*').or('scheduled_at.is.null,scheduled_at.lte.' + new Date().toISOString()).order('created_at', { ascending: false }).limit(200),
      post_likes: c.from('post_likes').select('*').limit(1200),
      post_views: c.from('post_views').select('*'),
      comments: c.from('comments').select('*').order('created_at', { ascending: true }).limit(800),
      saved: c.from('saved_posts').select('*').eq('user_id', me),
      stories: c.from('stories').select('*').gt('expires_at', new Date().toISOString()),
      story_likes: c.from('story_likes').select('*'),
      story_views: c.from('story_views').select('*'),
      music_tracks: c.from('music_tracks').select('*').order('created_at', { ascending: false }).limit(1000),
      post_collections: c.from('post_collections').select('*').order('created_at', { ascending: false }).limit(200),
      collection_posts: c.from('collection_posts').select('*').limit(2000),
      story_highlights: c.from('story_highlights').select('*').order('created_at', { ascending: false }).limit(300),
      story_highlight_items: c.from('story_highlight_items').select('*').limit(2000),
      works: c.from('works').select('*').order('created_at', { ascending: false }).limit(500),
      products: c.from('products').select('*').order('created_at', { ascending: false }).limit(500),
      services: c.from('services').select('*').order('created_at', { ascending: false }).limit(500),
      orders: c.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
      order_events: c.from('order_events').select('*').order('created_at', { ascending: true }).limit(1000),
      reviews: c.from('reviews').select('*').order('created_at', { ascending: false }).limit(1000),
      conversations: c.from('conversations').select('*').order('created_at', { ascending: false }).limit(200),
      conversation_members: c.from('conversation_members').select('*'),
      messages: c.from('messages').select('*').order('created_at', { ascending: true }).limit(800),
      reads: c.from('conversation_reads').select('*'),
      notifications: c.from('notifications').select('*').eq('user_id', me).order('created_at', { ascending: false }).limit(100),
      reports: c.from('reports').select('*').eq('user_id', me),
      wishes: c.from('wishes').select('*').order('created_at', { ascending: false }).limit(500),
      pools: c.from('pools').select('*').order('created_at', { ascending: false }).limit(200),
      pool_members: c.from('pool_members').select('*').limit(1000),
      barter_items: c.from('barter_items').select('*').order('created_at', { ascending: false }).limit(200),
      barter_offers: c.from('barter_offers').select('*').limit(1000),
      auctions: c.from('auctions').select('*').order('ends_at', { ascending: true }).limit(200),
      auction_bids: c.from('auction_bids').select('*').order('created_at', { ascending: true }).limit(1000),
      passports: c.from('passports').select('*').order('created_at', { ascending: false }).limit(500),
      whispers: c.from('whispers').select('*').order('created_at', { ascending: false }).limit(300),
      gift_wishes: c.from('gift_wishes').select('*').order('created_at', { ascending: false }).limit(300),
      gift_pledges: c.from('gift_pledges').select('*').limit(1000),
      theme_votes: c.from('theme_votes').select('*').limit(2000)
    });
    const keys = Object.keys(makeQueries());
    const CORE = ['profiles', 'follows', 'conversations', 'conversation_members', 'messages', 'reads', 'notifications', 'saved', 'stories', 'story_likes', 'story_views', 'posts'];
    const FAST = ['profiles', 'follows', 'conversations', 'conversation_members', 'messages', 'reads', 'notifications', 'saved', 'posts'];
    const coreKeys = keys.filter(k => FAST.indexOf(k) !== -1);
    const otherKeys = keys.filter(k => FAST.indexOf(k) === -1);
    const snap = {}, errs = [];
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('bloom-snapshot-v1:' + me) || 'null'); } catch (e) { cached = null; }
    const run = async function (list) {
      if (!list.length) return [];
      const q = makeQueries();
      const failed = [];
      for (let off = 0; off < list.length; off += 12) {
        const chunk = list.slice(off, off + 12);
        const part = await Promise.all(chunk.map(k => {
          try { return Promise.resolve(q[k]).catch(err => ({ error: { message: (err && err.message) || String(err) } })); }
          catch (err) { return Promise.resolve({ error: { message: (err && err.message) || String(err) } }); }
        }));
        chunk.forEach(function (k, i) {
          const r = part[i];
          if (r && r.error) { failed.push(k); errs.push(k + ': ' + (r.error.message || String(r.error))); }
          else snap[k] = (r && r.data) || [];
        });
      }
      return failed;
    };
    const build = function (strict) {
      const check = strict || CORE;
      const out = {};
      let missing = 0;
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (snap[k] !== undefined) out[k] = snap[k];
        else if (self._lastSnap && self._lastSnap[k] !== undefined) out[k] = self._lastSnap[k];
        else if (cached && cached[k] !== undefined) out[k] = cached[k];
        else {
          out[k] = [];
          if (check.indexOf(k) !== -1) missing++;
        }
      }
      return { out: out, missing: missing };
    };
    if (cached && typeof cached === 'object') {
      let anyCached = false;
      keys.forEach(function (k) { if (cached[k] !== undefined) anyCached = true; });
      if (anyCached) {
        const pre = build();
        applySnapshot(pre.out);
        if (state.currentUserId && ui.view !== 'auth' && typeof render === 'function') { try { render(); } catch (e) { /* ignore */ } }
      }
    }
    let failed = await run(coreKeys);
    for (let attempt = 0; attempt < 2 && failed.length; attempt++) {
      await new Promise(function (resolve) { setTimeout(resolve, 600 * (attempt + 1)); });
      failed = await run(failed);
    }
    let built = build(FAST);
    if (built.missing > 0) { errs.push('missing-core:' + built.missing); }
    applySnapshot(built.out);
    if (state.currentUserId && ui.view !== 'auth' && typeof render === 'function') { try { render(); } catch (e) { /* ignore */ } }
    const saveCache = function (out, delay) {
      setTimeout(function () {
        try {
          const cache = {};
          CORE.concat(['music_tracks', 'post_views']).forEach(function (k) { cache[k] = out[k] || []; });
          localStorage.setItem('bloom-snapshot-v1:' + me, JSON.stringify(cache));
        } catch (e) { /* ignore */ }
      }, delay || 400);
    };
    saveCache(built.out, 350);
    const seq = (self._snapSeq = (self._snapSeq || 0) + 1);
    self._liveReady = true;
    const finishBackground = async function () {
      let failed = await run(otherKeys);
      for (let attempt = 0; attempt < 2 && failed.length; attempt++) {
        await new Promise(function (resolve) { setTimeout(resolve, 600 * (attempt + 1)); });
        failed = await run(failed);
      }
      if (seq !== self._snapSeq || state.currentUserId !== me) return;
      const finalSnap = build();
      self._lastSnap = finalSnap.out;
      self.lastError = errs.join('; ');
      saveCache(finalSnap.out, 900);
      applySnapshot(finalSnap.out);
      if (state.currentUserId && ui.view !== 'auth' && typeof render === 'function') { try { render(); } catch (e) { /* ignore */ } }
    };
    setTimeout(function () { finishBackground().catch(function () {}); }, 700);
  },

  async refresh() {
    if (this.mode !== 'supabase' || !this.client || !state.currentUserId) return;
    if (this._busy) { this._pending = true; return; }
    this._busy = true;
    if (typeof refreshNetStatus === 'function') refreshNetStatus();
    try {
      do {
        this._pending = false;
        await this.loadSnapshot();
      } while (this._pending);
      if (ui.view === 'messages' && ui.param && state.currentUserId) {
        const _at = state.threads.find(x => x.id === ui.param);
        if (_at && ((_at.unread || {})[state.currentUserId] || 0) > 0) { try { dbMarkThreadRead(ui.param); } catch (e) { /* ignore */ } }
      }
      this.remoteError = '';
      if (state.currentUserId && ui.view !== 'auth') render();
    } catch (e) {
      this.remoteError = (e && e.message) || String(e);
    } finally { this._busy = false; if (typeof refreshNetStatus === 'function') refreshNetStatus(); }
  },

  subscribe() {
    if (this.channel || !this.client || this.mode !== 'supabase') return;
    const tables = ['profiles', 'follows', 'posts', 'post_likes', 'comments', 'saved_posts', 'stories', 'works', 'products', 'services', 'orders', 'order_events', 'reviews', 'conversations', 'conversation_members', 'messages', 'conversation_reads', 'notifications', 'stories', 'story_likes', 'story_views', 'wishes', 'pools', 'pool_members', 'barter_items', 'barter_offers', 'auctions', 'auction_bids', 'passports', 'whispers', 'gift_wishes', 'gift_pledges', 'theme_votes'];
    try {
      let ch = this.client.channel('bloom-sync');
      tables.forEach(t => { ch = ch.on('postgres_changes', { event: t === 'notifications' ? 'INSERT' : '*', schema: 'public', table: t }, () => this.scheduleReload()); });
      this.channel = ch.subscribe();
    } catch (e) { /* realtime недоступен — останутся ручные обновления после действий */ }
    this.subscribeTyping();
    this.subscribePresence();
    if (!this._poll) {
      this._poll = setInterval(() => {
        try { if (this.mode === 'supabase' && state.currentUserId && document.visibilityState === 'visible' && !this._busy) this.refresh(); } catch (e) { /* ignore */ }
      }, 45000);
    }
    if (!this._visBound) {
      this._visBound = true;
      document.addEventListener('visibilitychange', () => {
        try { if (this.mode === 'supabase' && state.currentUserId) this.touchLastSeen(); } catch (e) { /* ignore */ }
        try { if (document.visibilityState === 'visible' && state.currentUserId && this.mode === 'supabase' && !this._busy) this.refresh(); } catch (e) { /* ignore */ }
      });
      window.addEventListener('pagehide', () => { try { if (this.mode === 'supabase' && state.currentUserId) this.touchLastSeen(); } catch (e) { /* ignore */ } });
    }
  },
  unsubscribe() {
    if (this.channel && this.client) { try { this.client.removeChannel(this.channel); } catch (e) { /* ignore */ } }
    this.channel = null;
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    if (this._poll) { clearInterval(this._poll); this._poll = null; }
    this._liveReady = false;
    this.unsubscribeTyping();
    this.unsubscribePresence();
  },
  scheduleReload() {
    if (this._timer) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      this._timer = null;
      if (this.mode !== 'supabase' || !state.currentUserId || document.visibilityState !== 'visible' || this._busy) return;
      this.refresh();
    }, 900);
  },
  subscribeTyping() {
    if (this.typingChannel || !this.client || this.mode !== 'supabase') return;
    try {
      this.typingChannel = this.client.channel('bloom-typing', { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'typing' }, payload => this.onTyping(payload || {}))
        .subscribe();
    } catch (e) { /* ignore */ }
  },
  unsubscribeTyping() {
    if (this.typingChannel && this.client) { try { this.client.removeChannel(this.typingChannel); } catch (e) { /* ignore */ } }
    this.typingChannel = null;
    if (this._typingTimer) { clearTimeout(this._typingTimer); this._typingTimer = null; }
    if (ui.typing) { ui.typing = null; if (typeof updateTypingIndicator === 'function') updateTypingIndicator(); }
  },
  onTyping(p) {
    if (!p || !p.conversationId || !state.currentUserId || p.userId === state.currentUserId) return;
    const t = state.threads.find(x => x.id === p.conversationId); if (!t) return;
    ui.typing = { threadId: p.conversationId, name: p.name || userById(p.userId).name, until: Date.now() + 3000 };
    if (typeof updateTypingIndicator === 'function') updateTypingIndicator();
    if (this._typingTimer) clearTimeout(this._typingTimer);
    const convId = p.conversationId;
    this._typingTimer = setTimeout(() => {
      this._typingTimer = null;
      if (ui.typing && ui.typing.threadId === convId) { ui.typing = null; if (typeof updateTypingIndicator === 'function') updateTypingIndicator(); }
    }, 3100);
  },
  broadcastTyping(conversationId) {
    if (this.mode !== 'supabase' || !this.typingChannel || !conversationId) return;
    const now = Date.now();
    if (this._lastTypingAt && now - this._lastTypingAt < 1800) return;
    this._lastTypingAt = now;
    try {
      const me = meUser();
      this.typingChannel.send({ type: 'broadcast', event: 'typing', payload: { conversationId: conversationId, userId: state.currentUserId, name: me ? me.name : '' } });
    } catch (e) { /* ignore */ }
  },

  subscribePresence() {
    if (this.presenceChannel || !this.client || this.mode !== 'supabase' || !state.currentUserId) return;
    try {
      state.onlineUsers = state.onlineUsers || [];
      const uid = state.currentUserId;
      const ch = this.client.channel('bloom-presence', { config: { presence: { key: uid } } });
      ch.on('presence', { event: 'sync' }, () => {
        try {
          const st = ch.presenceState() || {};
          state.onlineUsers = Object.keys(st).filter(k => st[k] && st[k].length);
          if (typeof updatePresenceUI === 'function') updatePresenceUI();
        } catch (e) { /* ignore */ }
      });
      this.touchLastSeen();
      if (!this._presenceBeat) this._presenceBeat = setInterval(() => { try { if (document.visibilityState === 'visible') this.touchLastSeen(); } catch (e) { /* ignore */ } }, 60000);
      this.presenceChannel = ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          try { ch.track({ user_id: uid, online_at: new Date().toISOString() }); } catch (e) { /* ignore */ }
        }
      });
    } catch (e) { /* ignore */ }
  },
  touchLastSeen() {
    if (this.mode !== 'supabase' || !this.client || !state.currentUserId) return;
    try { const me = (state.users || []).find(u => u.id === state.currentUserId); if (me) me.lastSeen = Date.now(); this.client.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', state.currentUserId).then(function () {}, function () {}); } catch (e) { /* ignore */ }
  },
  unsubscribePresence() {
    if (this._presenceBeat) { clearInterval(this._presenceBeat); this._presenceBeat = null; }
    if (this.presenceChannel && this.client) { try { this.client.removeChannel(this.presenceChannel); } catch (e) { /* ignore */ } }
    this.presenceChannel = null;
    try { state.onlineUsers = []; if (typeof updatePresenceUI === 'function') updatePresenceUI(); } catch (e) { /* ignore */ }
  },

  async notify(userId, type, text, link) {
    if (this.mode !== 'supabase' || !this.client || !userId || !state.currentUserId) return;
    if (userId === state.currentUserId) return;
    try {
      await this.client.from('notifications').insert({ user_id: userId, actor_id: state.currentUserId, type: type, text: text, link: link || null });
    } catch (e) { /* уведомление не критично */ }
  },

  async sendMessageRemote(threadId, m) {
    const c = this.client, me = state.currentUserId;
    let image_url = null, audio_url = null, video_url = null;
    if (m.image) image_url = await uploadImage(m.image, 'chat');
    if (m.voice && m.voice.data) audio_url = await uploadVoice(m.voice.data, 'voice');
    if (m.video && m.video.data) video_url = await uploadVideo(m.video.data, 'video');
    const row = {
      conversation_id: threadId, sender_id: me, text: m.text || '', image_url: image_url,
      audio_url: audio_url, audio_dur: (m.voice && m.voice.dur) ? Math.round(m.voice.dur) : null,
      video_url: video_url, video_dur: (m.video && m.video.dur) ? Math.round(m.video.dur) : null,
      video_kind: m.video ? (m.video.kind || 'circle') : null,
      ref_type: (m.ref && m.ref.type) || null, ref_id: (m.ref && m.ref.id) || null,
      reply: m.reply || null
    };
    const res = await c.from('messages').insert(row);
    if (res.error) throw new Error(translateDbError(res.error));
    const t = state.threads.find(x => x.id === threadId);
    if (t) t.participants.filter(p => p !== me).forEach(pid => this.notify(pid, 'messages', 'прислал вам сообщение.', 'messages/' + threadId).catch(() => { }));
    if (t && t.kind === 'group' && m.text) {
      const seen = {}; const re = /@([a-zA-Z0-9_]{3,20})/g; let mm;
      while ((mm = re.exec(String(m.text)))) { const h = mm[1].toLowerCase(); if (seen[h]) continue; seen[h] = 1; const u = (state.users || []).find(x => String(x.handle || '').toLowerCase() === h); if (u && u.id !== me && t.participants.indexOf(u.id) !== -1) this.notify(u.id, 'messages', 'упомянул вас в группе «' + (t.title || 'Группа') + '».', 'messages/' + threadId).catch(() => { }); }
    }
  }
};

/* ---------- auth ---------- */
async function authSignIn(email, pass) {
  if (Backend.mode !== 'supabase' || !Backend.client) return { error: 'Сервер не подключён.' };
  try {
    const res = await Backend.client.auth.signInWithPassword({ email, password: pass });
    if (res.error) return { error: translateAuthError(res.error.message) };
    state.currentUserId = res.data.user.id;
    await Backend.afterLogin();
    return { ok: true };
  } catch (e) { return { error: translateAuthError(e && e.message) }; }
}
async function authSignUp(email, pass, name, handle) {
  if (Backend.mode !== 'supabase' || !Backend.client) return { error: 'Сервер не подключён.' };
  try {
    const res = await Backend.client.auth.signUp({ email, password: pass, options: { data: { name: name, handle: handle } } });
    if (res.error) return { error: translateAuthError(res.error.message) };
    if (!res.data.session) {
      return { confirm: true, message: 'Мы отправили письмо на ' + email + '. Перейдите по ссылке из письма, чтобы подтвердить адрес, затем войдите.' };
    }
    state.currentUserId = res.data.user.id;
    await Backend.afterLogin();
    return { ok: true };
  } catch (e) { return { error: translateAuthError(e && e.message) }; }
}
async function authSignOut() {
  if (Backend.mode === 'supabase') {
    if (typeof pushRemoveFromServer === 'function') { try { await pushRemoveFromServer(); } catch (e) { /* ignore */ } }
    if (Backend.client) { try { await Backend.client.auth.signOut(); } catch (e) { /* ignore */ } }
    Backend.unsubscribe();
    Backend._lastSnap = null;
    const keepSettings = state.settings;
    state = emptyState();
    state.settings = keepSettings;
    state.currentUserId = null;
    localSeenStories = [];
    return;
  }
  state.currentUserId = null; save();
}
async function authResetPassword(email) {
  if (Backend.mode !== 'supabase' || !Backend.client) return { error: 'Сервер не подключён.' };
  try {
    const redirect = location.href.split('#')[0];
    const res = await Backend.client.auth.resetPasswordForEmail(email, { redirectTo: redirect });
    if (res.error) return { error: translateAuthError(res.error.message) };
    return { ok: true };
  } catch (e) { return { error: translateAuthError(e && e.message) }; }
}
async function authUpdatePassword(pass) {
  if (!Backend.client) return { error: 'Сервер не подключён.' };
  try {
    const res = await Backend.client.auth.updateUser({ password: pass });
    if (res.error) return { error: translateAuthError(res.error.message) };
    ui.recovering = false; ui.authMode = 'login';
    return { ok: true };
  } catch (e) { return { error: translateAuthError(e && e.message) }; }
}
function switchToDemo() {
  try { localStorage.setItem('bloom-mode', 'demo'); } catch (e) { /* ignore */ }
  Backend.unsubscribe(); Backend.mode = 'demo'; Backend.client = null; Backend.remoteError = ''; Backend._lastSnap = null;
  state = loadState();
  if (!state.currentUserId) { state.currentUserId = 'u_mira'; save(); }
  ui.modal = null; ui.param = null; ui.profileFor = null; ui.profileTab = null; ui.attach = null; ui.msgRef = null; ui.recovering = false;
  renderModal();
  if (!location.hash || location.hash === '#/' || location.hash === '#/auth') location.hash = '#/home';
  applyRoute(); render({ top: true });
  toast('Демо-режим: данные хранятся только в этом браузере.');
}
function switchToSupabase() {
  try { localStorage.removeItem('bloom-mode'); } catch (e) { /* ignore */ }
  location.hash = '#/auth';
  location.reload();
}

/* ---------- domain operations (dual mode) ---------- */
function markStorySeen(id) {
  const me = meUser(); if (!me) return;
  me.seenStories = me.seenStories || [];
  if (me.seenStories.includes(id)) return;
  me.seenStories.push(id);
  if (Backend.mode === 'supabase') { if (localSeenStories.indexOf(id) === -1) localSeenStories.push(id); }
  else save();
}

async function dbToggleLike(postId) {
  const me = meUser(), p = state.posts.find(x => x.id === postId); if (!me || !p) return;
  const liked = p.likes.includes(me.id);
  const i = p.likes.indexOf(me.id);
  if (i === -1) p.likes.push(me.id); else p.likes.splice(i, 1);
  render();
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = liked ? await c.from('post_likes').delete().eq('post_id', postId).eq('user_id', me.id)
      : await c.from('post_likes').insert({ post_id: postId, user_id: me.id });
    if (res.error) { const j = p.likes.indexOf(me.id); if (j !== -1) p.likes.splice(j, 1); else p.likes.push(me.id); render(); toast('Не удалось сохранить отметку: ' + translateDbError(res.error)); return; }
    if (!liked && p.userId !== me.id) Backend.notify(p.userId, 'likes', 'оценил вашу публикацию.', 'home').catch(() => { });
  }
  save();
}

async function dbRecordPostView(postId) {
  const me = meUser(), p = state.posts.find(x => x.id === postId); if (!me || !p) return;
  p.views = p.views || [];
  if (p.views.indexOf(me.id) !== -1) return;
  p.views.push(me.id);
  if (Backend.mode === 'supabase' && Backend.client) {
    try { await Backend.client.from('post_views').upsert({ post_id: postId, user_id: me.id }, { onConflict: 'post_id,user_id', ignoreDuplicates: true }); } catch (e) { /* ignore */ }
  }
}

async function dbUploadMusic(file) {
  const me = meUser(); if (!me || !file) throw new Error('Выберите файл трека.');
  if (Backend.mode !== 'supabase' || !Backend.client) throw new Error('Загрузка треков доступна после входа.');
  const ext0 = (String(file.name || 'track.mp3').split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'mp3';
  const path = me.id + '/music/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext0;
  const up = await Backend.client.storage.from('bloom').upload(path, file, { contentType: file.type || 'audio/mpeg', upsert: false, cacheControl: '31536000' });
  if (up.error) throw new Error('Storage: ' + translateDbError(up.error));
  const url = Backend.client.storage.from('bloom').getPublicUrl(path).data.publicUrl;
  const base = String(file.name || 'Без названия').replace(/\.[^.]+$/, '').trim().slice(0, 120);
  const parts = base.split(/\s+[-—–]\s+/);
  const artist = parts.length > 1 ? parts[0].slice(0, 80) : '';
  const title = (parts.length > 1 ? parts.slice(1).join(' - ') : base).slice(0, 120) || 'Без названия';
  const res = await Backend.client.from('music_tracks').insert({ title: title, artist: artist, audio_url: url, created_by: me.id }).select().single();
  if (res.error) throw new Error(translateDbError(res.error));
  return { id: res.data.id, title: res.data.title, artist: res.data.artist || '', url: res.data.audio_url, at: Date.parse(res.data.created_at) || Date.now() };
}

async function dbRecordStoryView(storyId) {
  if (!storyId || Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return;
  const st = state.stories.find(x => x.id === storyId); if (!st) return;
  if ((st.views || []).indexOf(state.currentUserId) !== -1) return;
  st.views = st.views || []; st.views.push(state.currentUserId);
  try { await Backend.client.from('story_views').upsert({ story_id: storyId, user_id: state.currentUserId }, { onConflict: 'story_id,user_id', ignoreDuplicates: true }); } catch (e) { /* ignore */ }
}

async function dbToggleStoryLike(storyId) {
  const st = state.stories.find(x => x.id === storyId); const me = meUser(); if (!st || !me) return;
  st.likes = st.likes || [];
  const liked = st.likes.indexOf(me.id) !== -1;
  const i = st.likes.indexOf(me.id); if (i === -1) st.likes.push(me.id); else st.likes.splice(i, 1);
  render();
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = liked ? await c.from('story_likes').delete().eq('story_id', storyId).eq('user_id', me.id)
      : await c.from('story_likes').insert({ story_id: storyId, user_id: me.id });
    if (res.error) { const j = st.likes.indexOf(me.id); if (j !== -1) st.likes.splice(j, 1); else st.likes.push(me.id); render(); toast('Не удалось сохранить лайк истории.'); return; }
    if (!liked && st.userId !== me.id) Backend.notify(st.userId, 'likes', 'оценил вашу историю.', 'home').catch(() => { });
  }
  save();
}

async function dbToggleSave(postId) {
  const me = meUser(); if (!me) return;
  me.saved = me.saved || [];
  const has = me.saved.includes(postId);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = has ? await c.from('saved_posts').delete().eq('post_id', postId).eq('user_id', me.id)
      : await c.from('saved_posts').insert({ post_id: postId, user_id: me.id });
    if (res.error) { toast('Не удалось сохранить публикацию: ' + translateDbError(res.error)); return; }
  }
  const i = me.saved.indexOf(postId);
  if (i === -1) { me.saved.push(postId); toast('Публикация сохранена.'); } else { me.saved.splice(i, 1); toast('Публикация убрана из сохранённых.'); }
  save(); render();
}

async function dbAddComment(postId, text) {
  const me = meUser(), p = state.posts.find(x => x.id === postId); if (!me || !p) return;
  const clean = String(text || '').trim().slice(0, 500);
  if (!clean) { toast('Напишите комментарий.'); return; }
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('comments').insert({ post_id: postId, user_id: me.id, text: clean }).select().single();
    if (res.error) { toast('Не удалось отправить комментарий: ' + translateDbError(res.error)); return; }
    if (p.userId !== me.id) Backend.notify(p.userId, 'comments', 'прокомментировал вашу публикацию: «' + clean.slice(0, 60) + '».', 'home');
    p.comments.push({ id: res.data.id, userId: me.id, text: clean, at: Date.parse(res.data.created_at) || Date.now() });
    save(); render({ focus: '#comment-input' });
    return;
  }
  p.comments.push({ id: uid('c'), userId: me.id, text: clean, at: Date.now() });
  if (p.userId !== me.id) notify(p.userId, 'comments', me.id, 'прокомментировал вашу публикацию: «' + clean.slice(0, 60) + '».', 'home');
  save(); render({ focus: '#comment-input' });
}

async function dbDeletePost(postId) {
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('posts').delete().eq('id', postId);
    if (res.error) { toast('Не удалось удалить публикацию: ' + translateDbError(res.error)); return false; }
    await Backend.refresh(); return true;
  }
  state.posts = state.posts.filter(p => p.id !== postId); save(); return true;
}

async function dbToggleFollow(id) {
  const me = meUser(); if (!me || id === me.id) return;
  const u = userById(id); me.following = me.following || [];
  const has = me.following.includes(id);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = has ? await c.from('follows').delete().eq('follower_id', me.id).eq('following_id', id)
      : await c.from('follows').insert({ follower_id: me.id, following_id: id });
    if (res.error) { toast('Не удалось изменить подписку: ' + translateDbError(res.error)); return; }
    if (!has) Backend.notify(id, 'follows', 'подписался на ваши обновления.', 'profile/' + me.id);
  }
  const i = me.following.indexOf(id);
  if (i === -1) { me.following.push(id); toast('Вы подписались на ' + u.name + '.'); } else { me.following.splice(i, 1); toast('Вы отписались от ' + u.name + '.'); }
  save(); render();
}

async function dbPublish(kind, data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    if (kind === 'post') {
      const urls = [];
      for (const img of (data.images || [])) urls.push(await uploadImage(img, 'posts'));
      const res = await c.from('posts').insert({ user_id: me.id, text: data.text || '', images: urls, category: data.category || '', tags: data.tags || [], visibility: data.visibility || 'all', before_after: !!data.beforeAfter, theme_key: data.themeKey || null, scheduled_at: data.scheduledAt || null });
      if (res.error) throw new Error(translateDbError(res.error));
      try { const seen = {}; const re = /@([a-zA-Z0-9_]{3,20})/g; let mm; while ((mm = re.exec(String(data.text || '')))) { const h = mm[1].toLowerCase(); if (seen[h]) continue; seen[h] = 1; const u = (state.users || []).find(x => String(x.handle || '').toLowerCase() === h); if (u && u.id !== me.id) Backend.notify(u.id, 'system', 'упомянул вас в публикации.', 'profile/' + me.id).catch(() => { }); } } catch (e) { /* ignore */ }
    } else if (kind === 'story') {
      const url = await uploadImage(data.image, 'stories');
      const res = await c.from('stories').insert({ user_id: me.id, image_url: url, caption: data.caption || '', music_url: data.musicUrl || null, music_title: data.musicTitle || null, music_artist: data.musicArtist || null, filter: data.filter || 'none', expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString() });
      if (res.error) throw new Error(translateDbError(res.error));
    } else if (kind === 'product') {
      const url = await uploadImage(data.image, 'products');
      const res = await c.from('products').insert({ user_id: me.id, title: data.title, description: data.desc || '', price: data.price, category: data.category || 'Handmade', image_url: url, secret: !!data.secret });
      if (res.error) throw new Error(translateDbError(res.error));
    } else if (kind === 'service') {
      const urls = [];
      for (const img of (data.examples || [])) urls.push(await uploadImage(img, 'services'));
      const res = await c.from('services').insert({ user_id: me.id, title: data.title, description: data.desc || '', price_from: data.priceFrom, price_to: data.priceTo || null, term: data.term || 'По договорённости', examples: urls, secret: !!data.secret });
      if (res.error) throw new Error(translateDbError(res.error));
    }
    await Backend.refresh();
    return;
  }
  if (kind === 'post') state.posts.unshift({ id: uid('p'), userId: me.id, text: data.text || '', images: (data.images || []).slice(), category: data.category || 'Иллюстрация', tags: data.tags || [], at: Date.now(), likes: [], comments: [], visibility: data.visibility || 'all', beforeAfter: !!data.beforeAfter, themeKey: data.themeKey || null });
  else if (kind === 'story') state.stories.unshift({ id: uid('s'), userId: me.id, ref: data.image, caption: (data.caption || '').slice(0, 90), at: Date.now(), views: [], music: data.musicUrl || null, musicTitle: data.musicTitle || '', musicArtist: data.musicArtist || '' });
  else if (kind === 'product') state.products.unshift({ id: uid('pr'), userId: me.id, title: data.title, price: data.price, category: data.category || 'Handmade', desc: data.desc || '', image: data.image, secret: !!data.secret, at: Date.now() });
  else if (kind === 'service') state.services.unshift({ id: uid('sv'), userId: me.id, title: data.title, desc: data.desc || '', priceFrom: data.priceFrom, priceTo: data.priceTo || null, term: data.term || 'По договорённости', examples: (data.examples || []).slice(0, 3), secret: !!data.secret, at: Date.now() });
  save();
}

async function dbAddWork(data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const url = await uploadImage(data.image, 'works');
    const res = await Backend.client.from('works').insert({ user_id: me.id, title: data.title, description: data.desc || '', collection: data.collection || 'Без коллекции', category: data.category || '', image_url: url });
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh();
    return;
  }
  state.works.unshift({ id: uid('w'), userId: me.id, title: data.title, collection: data.collection || 'Без коллекции', category: data.category || '', desc: data.desc || '', image: data.image, likes: 0, at: Date.now() });
  save();
}

async function dbUploadAvatar(dataUrl) {
  const me = meUser(); if (!me) return null;
  if (Backend.mode === 'supabase') {
    const url = await uploadImage(dataUrl, 'avatars');
    const res = await Backend.client.from('profiles').update({ avatar_url: url }).eq('id', me.id);
    if (res.error) throw new Error(translateDbError(res.error));
    me.avatar = url; return url;
  }
  me.avatar = dataUrl; save(); return dataUrl;
}
async function dbRemoveAvatar() {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('profiles').update({ avatar_url: null }).eq('id', me.id);
    if (res.error) throw new Error(translateDbError(res.error));
  }
  me.avatar = null; save();
}

async function dbUploadCover(dataUrl) {
  const me = meUser(); if (!me) return null;
  if (Backend.mode === 'supabase') {
    const url = /^data:video\//i.test(String(dataUrl || '')) ? await uploadVideo(dataUrl, 'covers') : await uploadImage(dataUrl, 'covers');
    const res = await Backend.client.from('profiles').update({ cover_url: url }).eq('id', me.id);
    if (res.error) throw new Error(translateDbError(res.error));
    me.cover = url; return url;
  }
  me.cover = dataUrl; save(); return dataUrl;
}
async function dbRemoveCover() {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('profiles').update({ cover_url: null }).eq('id', me.id);
    if (res.error) throw new Error(translateDbError(res.error));
  }
  me.cover = null; save();
}

async function dbUpdateProfile(data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('profiles').update({ name: data.name, handle: data.handle, bio: data.bio, dirs: data.dirs, links: data.links }).eq('id', me.id);
    if (res.error) {
      if (res.error.code === '23505' || /duplicate key|unique/i.test(res.error.message || '')) throw new Error('Такой никнейм уже занят.');
      throw new Error(translateDbError(res.error));
    }
    await Backend.refresh();
    return;
  }
  me.name = data.name; me.handle = data.handle; me.bio = data.bio; me.dirs = data.dirs; me.links = data.links; save();
}

async function dbCreateOrder(kind, refId) {
  const me = meUser(); if (!me) return null;
  let item, sellerId, title, price;
  if (kind === 'product') {
    item = state.products.find(p => p.id === refId);
    if (!item) { toast('Товар больше недоступен.'); return null; }
    sellerId = item.userId; title = item.title; price = item.price;
  } else {
    item = state.services.find(s => s.id === refId);
    if (!item) { toast('Услуга больше недоступна.'); return null; }
    sellerId = item.userId; title = item.title; price = item.priceFrom;
  }
  if (sellerId === me.id) { toast('Это ваш собственный товар — заказ оформить нельзя.'); return null; }
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('orders').insert({ buyer_id: me.id, seller_id: sellerId, kind: kind, ref_id: refId, title: title, price: price }).select().single();
    if (res.error) { toast('Не удалось оформить заказ: ' + translateDbError(res.error)); return null; }
    Backend.notify(sellerId, 'orders', 'оформил заказ «' + title + '».', 'shop/orders');
    await Backend.refresh();
    return res.data.id;
  }
  const id = uid('o');
  state.orders.unshift({ id: id, buyerId: me.id, sellerId: sellerId, kind: kind, refId: refId, title: title, price: price, status: 'new', at: Date.now(), history: [{ status: 'new', at: Date.now() }] });
  notify(sellerId, 'orders', me.id, 'оформил заказ «' + title + '».', 'shop/orders');
  save();
  return id;
}

async function dbSetOrderStatus(o, status) {
  const me = meUser(); if (!o) return false;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('orders').update({ status: status }).eq('id', o.id);
    if (res.error) { toast('Не удалось изменить статус: ' + translateDbError(res.error)); return false; }
    if (status === 'accepted') Backend.notify(o.buyerId, 'orders', 'принял ваш заказ «' + o.title + '».', 'shop/orders');
    else if (status === 'declined') Backend.notify(o.buyerId, 'orders', 'отклонил заказ «' + o.title + '».', 'shop/orders');
    else if (status === 'done') Backend.notify(o.buyerId, 'orders', 'отметил заказ «' + o.title + '» выполненным. Подтвердите получение.', 'shop/orders');
    else if (status === 'completed') Backend.notify(o.sellerId, 'orders', 'подтвердил получение заказа «' + o.title + '».', 'shop/orders');
    await Backend.refresh();
    return true;
  }
  o.status = status; o.history = o.history || []; o.history.push({ status: status, at: Date.now() });
  if (status === 'accepted') notify(o.buyerId, 'orders', me.id, 'принял ваш заказ «' + o.title + '».', 'shop/orders');
  else if (status === 'declined') notify(o.buyerId, 'orders', me.id, 'отклонил заказ «' + o.title + '».', 'shop/orders');
  else if (status === 'done') notify(o.buyerId, 'orders', me.id, 'отметил заказ «' + o.title + '» выполненным. Подтвердите получение.', 'shop/orders');
  else if (status === 'completed') notify(o.sellerId, 'orders', me.id, 'подтвердил получение заказа «' + o.title + '».', 'shop/orders');
  save();
  return true;
}

async function dbAddReview(o, rating, text) {
  const me = meUser(); if (!o) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('reviews').insert({ order_id: o.id, seller_id: o.sellerId, buyer_id: me.id, rating: rating, text: text }).select().single();
    if (res.error) throw new Error(translateDbError(res.error));
    Backend.notify(o.sellerId, 'reviews', 'оставил отзыв о заказе «' + o.title + '»: ' + rating + ' из 5.', 'profile/' + o.sellerId);
    await Backend.refresh();
    return;
  }
  state.reviews.unshift({ id: uid('r'), orderId: o.id, sellerId: o.sellerId, buyerId: me.id, rating: rating, text: text, at: Date.now() });
  notify(o.sellerId, 'reviews', me.id, 'оставил отзыв о заказе «' + o.title + '»: ' + rating + ' из 5.', 'profile/' + o.sellerId);
  save();
}

async function dbEnsureThread(peerId) {
  const me = meUser();
  let t = state.threads.find(x => x.participants.length === 2 && x.participants.includes(me.id) && x.participants.includes(peerId));
  if (t) return t;
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = await c.from('conversations').insert({ user_a: me.id, user_b: peerId }).select().single();
    if (res.error) {
      await Backend.refresh();
      t = state.threads.find(x => x.participants.includes(me.id) && x.participants.includes(peerId));
      if (t) return t;
      throw new Error(translateDbError(res.error));
    }
    t = { id: res.data.id, participants: [res.data.user_a, res.data.user_b], messages: [], unread: {} };
    state.threads.unshift(t);
    return t;
  }
  t = { id: uid('t'), participants: [me.id, peerId], messages: [], unread: {} };
  state.threads.unshift(t);
  save();
  return t;
}

async function dbSendMessage(threadId, payload) {
  const me = meUser(); const t = state.threads.find(x => x.id === threadId); if (!t) return false;
  if (Backend.mode === 'supabase') {
    await Backend.sendMessageRemote(threadId, payload);
    await Backend.refresh();
    return true;
  }
  t.messages.push({ id: uid('m'), from: me.id, text: payload.text || '', image: payload.image || null, audio: (payload.voice && payload.voice.data) || null, audioDur: (payload.voice && payload.voice.dur) || 0, video: (payload.video && payload.video.data) || null, videoDur: (payload.video && payload.video.dur) || 0, ref: payload.ref || null, reply: payload.reply || null, at: Date.now(), status: 'sent' });
  save();
  return true;
}

async function dbMarkThreadRead(threadId) {
  if (Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return;
  const t = state.threads.find(x => x.id === threadId); if (!t) return;
  const un = (t.unread || {})[state.currentUserId] || 0;
  if (!un) return;
  t.unread[state.currentUserId] = 0;
  try {
    await Backend.client.from('conversation_reads').upsert({ conversation_id: threadId, user_id: state.currentUserId, last_read_at: new Date().toISOString() }, { onConflict: 'conversation_id,user_id' });
  } catch (e) { /* ignore */ }
}

async function dbSaveDeviceToken(token) {
  try {
    if (!token || Backend.mode !== 'supabase' || !Backend.client || !state.currentUserId) return;
    await Backend.client.from('device_tokens').upsert({ user_id: state.currentUserId, token: String(token), platform: 'android', updated_at: new Date().toISOString() }, { onConflict: 'user_id,token' });
  } catch (e) { /* ignore */ }
}

async function dbMarkNotifRead(id) {
  const n = state.notifications.find(x => x.id === id); if (!n) return;
  const me = state.currentUserId;
  n.read = true;
  if (Backend.mode === 'supabase' && Backend.client && me) {
    let ok = false;
    try { const res = await Backend.client.from('notifications').update({ read: true }).eq('id', id).eq('user_id', me); if (!res || !res.error) ok = true; } catch (e) { /* ignore */ }
    if (!ok) { try { const rr = await Backend.client.rpc('mark_notification_read', { p_id: id }); if (!rr || !rr.error) ok = true; } catch (e) { /* ignore */ } }
  } else save();
}
async function dbMarkAllNotifsRead() {
  const me = meUser(); if (!me) return;
  const unread = state.notifications.filter(n => n.userId === me.id && !n.read);
  for (const n of unread) { try { await dbMarkNotifRead(n.id); } catch (e) { /* ignore */ } }
  if (!unread.length) save();
  if (typeof render === 'function') render();
}

async function dbDeleteMessage(threadId, msgId) {
  const me = meUser(); const t = state.threads.find(x => x.id === threadId); if (!me || !t) return;
  const m = t.messages.find(x => x.id === msgId);
  if (!m || m.from !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('messages').delete().eq('id', msgId).eq('sender_id', me.id);
    if (res.error) throw new Error(translateDbError(res.error));
    state.queue = (state.queue || []).filter(q => q.msgId !== msgId);
    await Backend.refresh();
    return;
  }
  t.messages = t.messages.filter(x => x.id !== msgId);
  state.queue = (state.queue || []).filter(q => q.msgId !== msgId);
  save();
}

async function dbSubmitReport(kind, targetId, reason, comment) {
  const me = meUser(); if (!me) return;
  state.reports = state.reports || [];
  if (state.reports.some(r => r.userId === me.id && r.kind === kind && r.targetId === targetId)) {
    throw new Error('Вы уже отправляли жалобу на этот объект.');
  }
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('reports').insert({ user_id: me.id, target_type: kind, target_id: targetId, reason: reason, comment: comment || '' });
    if (res.error) {
      if (res.error.code === '23505') throw new Error('Вы уже отправляли жалобу на этот объект.');
      throw new Error(translateDbError(res.error));
    }
  }
  state.reports.unshift({ id: uid('rp'), userId: me.id, kind: kind, targetId: targetId, reason: reason, comment: comment || '', at: Date.now() });
  save();
}

/* ---------- гостевой просмотр, вход по ссылке, удаление аккаунта, правка работ/товаров/услуг ---------- */
async function dbLoadGuest() {
  const c = Backend.client;
  if (!c) throw new Error('Сервер не подключён.');
  const q = {
    profiles: c.from('profiles').select('*').limit(1000),
    follows: c.from('follows').select('*').limit(5000),
    posts: c.from('posts').select('*').eq('visibility', 'all').order('created_at', { ascending: false }).limit(100),
    post_likes: c.from('post_likes').select('*').limit(5000),
    comments: c.from('comments').select('*').order('created_at', { ascending: true }).limit(1000),
    stories: c.from('stories').select('*').gt('expires_at', new Date().toISOString()),
    works: c.from('works').select('*').order('created_at', { ascending: false }).limit(200),
    products: c.from('products').select('*').order('created_at', { ascending: false }).limit(200),
    services: c.from('services').select('*').order('created_at', { ascending: false }).limit(200),
    reviews: c.from('reviews').select('*').order('created_at', { ascending: false }).limit(500)
  };
  const keys = Object.keys(q);
  const results = await Promise.all(keys.map(k => q[k]));
  const snap = {}, errs = [];
  keys.forEach((k, i) => { const r = results[i]; if (r && r.error) errs.push(k + ': ' + r.error.message); snap[k] = (r && r.data) || []; });
  if (errs.length === keys.length) throw new Error(errs[0]);
  applySnapshot(snap);
}

async function authMagicLink(email) {
  if (Backend.mode !== 'supabase' || !Backend.client) return { error: 'Вход по ссылке доступен в облачном режиме.' };
  try {
    const redirect = location.href.split('#')[0];
    const res = await Backend.client.auth.signInWithOtp({ email: email, options: { emailRedirectTo: redirect, shouldCreateUser: true } });
    if (res.error) return { error: translateAuthError(res.error.message) };
    return { ok: true };
  } catch (e) { return { error: translateAuthError(e && e.message) }; }
}

async function deleteMyAccount() {
  if (Backend.mode === 'supabase' && Backend.client) {
    const res = await Backend.client.rpc('delete_my_account');
    if (res.error) throw new Error(translateDbError(res.error));
    try { await Backend.client.auth.signOut(); } catch (e) { /* ignore */ }
  }
}

async function dbUpdateProduct(id, data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('products').update({ title: data.title, price: data.price, category: data.category, description: data.desc, secret: !!data.secret }).eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  const p = state.products.find(x => x.id === id && x.userId === me.id); if (!p) return;
  p.title = data.title; p.price = data.price; p.category = data.category; p.desc = data.desc; p.secret = !!data.secret; save();
}
async function dbDeleteProduct(id) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('products').delete().eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  state.products = state.products.filter(x => !(x.id === id && x.userId === me.id)); save();
}
async function dbUpdateService(id, data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('services').update({ title: data.title, description: data.desc, price_from: data.priceFrom, price_to: data.priceTo, term: data.term, secret: !!data.secret }).eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  const s = state.services.find(x => x.id === id && x.userId === me.id); if (!s) return;
  s.title = data.title; s.desc = data.desc; s.priceFrom = data.priceFrom; s.priceTo = data.priceTo; s.term = data.term; s.secret = !!data.secret; save();
}
async function dbDeleteService(id) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('services').delete().eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  state.services = state.services.filter(x => !(x.id === id && x.userId === me.id)); save();
}
async function dbUpdateWork(id, data) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('works').update({ title: data.title, description: data.desc, collection: data.collection, category: data.category }).eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  const w = state.works.find(x => x.id === id && x.userId === me.id); if (!w) return;
  w.title = data.title; w.desc = data.desc; w.collection = data.collection; w.category = data.category; save();
}
async function dbDeleteWork(id) {
  const me = meUser(); if (!me) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('works').delete().eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh(); return;
  }
  state.works = state.works.filter(x => !(x.id === id && x.userId === me.id)); save();
}
