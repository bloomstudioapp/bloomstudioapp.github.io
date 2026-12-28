/* Bloom Studio — views part 2: shop, orders, messages */
'use strict';

function shopView() {
  const me = viewer();
  const tabs = [['products', 'Товары'], ['services', 'Услуги'], ['wishes', 'Хочу такое'], ['pools', 'Складчина'], ['barter', 'Бартер'], ['auctions', 'Аукцион'], ['orders', 'Мои заказы']];
  const tab = ui.shopTab || 'products';
  let body = '';
  if (tab === 'orders') {
    body = ordersListHTML();
  } else if (['wishes', 'pools', 'barter', 'auctions'].indexOf(tab) !== -1 && typeof extraShopTabHTML === 'function') {
    body = extraShopTabHTML(tab);
  } else {
    const cats = SHOP_CATS;
    let cards;
    if (tab === 'services') {
      cards = state.services.map(serviceCardHTML).join('');
    } else {
      const list = state.products.filter(p => ui.shopCat === 'Все' || p.category === ui.shopCat);
      cards = list.length ? '<div class="prod-grid">' + list.map(productCardHTML).join('') + '</div>' : emptyBlock('В этой категории пока пусто', 'Выберите другую категорию или загляните в «Все».');
    }
    body = '<div class="chips" style="margin-bottom:16px">' + cats.map(c => '<button class="chip' + (ui.shopCat === c ? ' active' : '') + '" type="button" data-action="shop-cat" data-cat="' + esc(c) + '" aria-pressed="' + (ui.shopCat === c) + '">' + esc(c) + '</button>').join('') + '</div>' +
      (tab === 'services' ? '<div class="prod-grid">' + cards + '</div>' : cards);
  }
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Магазин</h1><p class="sub">Работы авторов, услуги и ваши заказы. Оплата и доставка обсуждаются напрямую с автором.</p></div>' +
      '<button class="btn ghost" type="button" data-action="quick-create" data-tab="product">' + icon('plus') + 'Продать работу</button></div>' +
      '<div class="seg" role="tablist" aria-label="Разделы магазина" style="margin-bottom:18px">' + tabs.map(([v, l]) => {
        const cnt = v === 'orders' ? state.orders.filter(o => o.buyerId === me.id || o.sellerId === me.id).length : 0;
        return '<button class="seg-btn' + (tab === v ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (tab === v) + '" data-action="shop-tab" data-tab="' + v + '">' + l + (cnt ? '<span class="cnt">' + cnt + '</span>' : '') + '</button>';
      }).join('') + '</div>' +
      body +
    '</div>';
}

function ordersListHTML() {
  const me = viewer();
  const list = state.orders.filter(o => o.buyerId === me.id || o.sellerId === me.id).sort((a, b) => b.at - a.at);
  if (!list.length) return '<div class="empty"><strong>Заказов пока нет</strong>Оформите заказ в магазине или дождитесь заявки на вашу услугу.<br><a class="btn primary sm" href="#/shop" data-nav="shop">Перейти в магазин</a></div>';
  return '<div class="orders">' + list.map(orderCardHTML).join('') + '</div>';
}

function orderCardHTML(o) {
  const me = viewer();
  const seller = o.sellerId === me.id;
  const other = userById(seller ? o.buyerId : o.sellerId);
  const idx = STATUS_STEPS.indexOf(o.status);
  const stepsHtml = o.status === 'declined' ? '' :
    '<div class="steps" aria-label="Статус заказа">' + STATUS_STEPS.map((st, i) =>
      '<div class="step' + (idx >= i ? ' done' : '') + '"><span class="dot">' + (idx >= i ? icon('check') : '') + '</span><span class="lbl">' + STATUS_LABEL[st] + '</span></div>'
    ).join('') + '</div>';

  let actions = '';
  if (seller && o.status === 'new') {
    actions += '<button class="btn primary sm" type="button" data-action="order-accept" data-id="' + o.id + '">Принять заказ</button>' +
      '<button class="btn danger sm" type="button" data-action="order-decline" data-id="' + o.id + '">Отклонить</button>';
  }
  if (seller && o.status === 'accepted') actions += '<button class="btn primary sm" type="button" data-action="order-done" data-id="' + o.id + '">Отметить выполненным</button>';
  if (!seller && o.status === 'done') actions += '<button class="btn primary sm" type="button" data-action="order-complete" data-id="' + o.id + '">Подтвердить получение</button>';
  if (seller && o.status === 'done' && Backend.mode === 'demo') actions += '<button class="btn ghost sm" type="button" data-action="order-demo-confirm" data-id="' + o.id + '">Покупатель подтвердил (демо)</button>';
  if (o.status !== 'declined' && o.status !== 'completed') actions += '<button class="btn soft sm" type="button" data-action="order-chat" data-id="' + o.id + '">' + icon('chat') + 'Открыть чат</button>';

  let review = '';
  if (o.status === 'completed' && !seller) {
    const rev = state.reviews.find(r => r.orderId === o.id);
    if (rev) {
      review = '<div class="review-done"><span class="small muted">Ваш отзыв</span>' + starsHTML(rev.rating) + '<p>' + esc(rev.text) + '</p></div>';
    } else if (ui.reviewOrder === o.id) {
      const rateBtns = [1, 2, 3, 4, 5].map(n =>
        '<button type="button" class="' + (ui.ratingSel >= n ? 'on' : '') + '" data-action="rate" data-v="' + n + '" aria-pressed="' + (ui.ratingSel === n) + '" aria-label="Оценка ' + n + ' из 5">' + icon('star') + '</button>'
      ).join('');
      review = '<form class="review-box" data-form="review" data-id="' + o.id + '" novalidate>' +
        '<div class="field"><span class="lbl">Ваша оценка</span><div class="rate-input" role="group" aria-label="Оценка от 1 до 5">' + rateBtns + '</div></div>' +
        '<div class="field"><label for="rev-text">Комментарий</label><textarea id="rev-text" placeholder="Что понравилось, что можно улучшить?"></textarea></div>' +
        '<p class="form-error" id="review-error" role="alert"></p>' +
        '<div class="form-actions"><button class="btn primary sm" type="submit">Опубликовать отзыв</button><button class="btn ghost sm" type="button" data-action="order-review-cancel">Отмена</button></div>' +
        '</form>';
    } else {
      review = '<div class="order-actions"><button class="btn primary sm" type="button" data-action="order-review-open" data-id="' + o.id + '">' + icon('star') + 'Оставить отзыв</button><span class="small muted">Отзыв появится в профиле продавца.</span></div>';
    }
  }

  return '<article class="card order-card" id="order-' + o.id + '" data-order="' + o.id + '">' +
    '<div class="order-top"><span class="status st-' + o.status + '">' + STATUS_LABEL[o.status] + '</span>' +
      '<span class="chip">' + (seller ? 'Вы продавец' : 'Вы покупатель') + '</span>' +
      '<span class="num">№ ' + o.id.replace(/^o_/, '').slice(0, 6).toUpperCase() + ' · ' + fmtDate(o.at) + '</span></div>' +
    '<h3>' + esc(o.title) + '</h3>' +
    '<div class="order-meta"><span>Сумма: <b>' + money(o.price) + '</b></span><span>' + (seller ? 'Покупатель' : 'Продавец') + ': <b>' + esc(other.name) + '</b></span><span>Тип: ' + (o.kind === 'service' ? 'услуга' : 'товар') + '</span></div>' +
    stepsHtml +
    (typeof orderChronicleHTML === 'function' ? orderChronicleHTML(o) : '') +
    review +
    '<div class="order-actions">' + actions + '</div>' +
    '</article>';
}

/* ---------- messages ---------- */
const STICKER_PREFIX = '[[ny:';
const EMOJI_SMILE = ['😀','😃','😄','😁','😆','😅','😂','🤣','🥲','😊','😇','🙂','🙃','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😝','😜','🤪','🤨','🧐','🤓','😎','🥳','😏','😒','😞','😔','😟','😕','🙁','☹️','😣','😖','😫','😩','🥺','😢','😭','😤','😠','😡','🤬','🤯','😳','🥵','🥶','😱','😨','😰','😥','😓','🤗','🤔','🤭','🤫','🤥','😶','😐','😑','😬','🙄','😯','😦','😧','😮','😲','🥱','😴','🤤','😪','😵','🤐','🥴','🤢','🤮','🤧','🤒','🤕','🤑','🤠','😈','👿','👻','💀','👽','🤖','🎃','😺','😸','😹','😻','😼','😽','🙀','😿','😾','👍','👎','👏','🙌','🙏','🤝','💪','❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','💕','💞','💓','💗','💖','💘','💝','✨','🌟','⭐️','🔥','🎉','🎊','💯','💫'];
const EMOJI_NY = ['🎄','🎅','🤶','🧑‍🎄','⛄','☃️','❄️','🎁','🔔','🕯️','🦌','🧦','🍊','🍾','🥂','🎉','✨','🌟','⛷️','🛷','🕰️','🥳','🧸','🍬','🍭','🎊','🔔','📯'];
function isNYSticker(text) {
  const s = String(text || '').trim();
  if (!s || s.indexOf(STICKER_PREFIX) !== 0 || s.slice(-2) !== ']]') return '';
  const e = s.slice(STICKER_PREFIX.length, -2);
  return EMOJI_NY.indexOf(e) !== -1 ? e : '';
}
function stickerText(emoji) { return STICKER_PREFIX + emoji + ']]'; }

/* ---------- обои чата ---------- */
const CHAT_WALLS = [
  { id: 'default', label: 'Стандарт', bg: '' },
  { id: 'paper', label: 'Бумага', bg: 'linear-gradient(135deg,#f7f1e8,#ecdfcf)' },
  { id: 'rose', label: 'Розовый', bg: 'linear-gradient(135deg,#fde8ef,#f6d2e0)' },
  { id: 'mint', label: 'Мята', bg: 'linear-gradient(135deg,#e4f4ec,#cde8dd)' },
  { id: 'sky', label: 'Небо', bg: 'linear-gradient(135deg,#e8f1ff,#d3e2fb)' },
  { id: 'sunset', label: 'Закат', bg: 'linear-gradient(135deg,#ffe6d2,#f6c5b3)' },
  { id: 'night', label: 'Ночь', bg: 'linear-gradient(135deg,#1e2436,#131722)' },
  { id: 'snow', label: 'Зима', bg: 'radial-gradient(circle at 20% 20%,#ffffff 0,#e8f1ff 35%,#d3e4fb 100%)' }
];
function chatWallsMap() {
  try { const raw = localStorage.getItem('bloom-chat-walls-v1'); const m = raw ? JSON.parse(raw) : {}; return (m && typeof m === 'object') ? m : {}; } catch (e) { return {}; }
}
function getChatWall(threadId) {
  if (!threadId) return null;
  const w = chatWallsMap()[threadId];
  return (w && w.type) ? w : null;
}
function setChatWall(threadId, wall) {
  if (!threadId) return false;
  try {
    const m = chatWallsMap();
    if (!wall) delete m[threadId]; else m[threadId] = wall;
    localStorage.setItem('bloom-chat-walls-v1', JSON.stringify(m));
    return true;
  } catch (e) { toast('Не удалось сохранить обои: недостаточно места на устройстве.'); return false; }
}
function chatWallStyle(threadId) {
  const w = getChatWall(threadId); if (!w) return '';
  if (w.type === 'preset') {
    const p = CHAT_WALLS.find(x => x.id === w.value);
    return (p && p.bg) ? ('background:' + p.bg + ';') : '';
  }
  if (w.type === 'image' && w.value) {
    const u = String(w.value).replace(/["'\\\n\r]/g, '');
    return "background-image:linear-gradient(rgba(0,0,0,.16),rgba(0,0,0,.16)),url('" + u + "');background-size:cover;background-position:center;";
  }
  return '';
}

/* ---------- голосовые сообщения ---------- */
const VNOTE_MASKS = [
  { id: 'none', label: 'Без маски' },
  { id: 'santa', label: 'Шапка' },
  { id: 'glasses', label: 'Неон' },
  { id: 'cat', label: 'Котик' },
  { id: 'crown', label: 'Корона' },
  { id: 'hearts', label: 'Сердца' },
  { id: 'snow', label: 'Снег' },
  { id: 'stars', label: 'Искры' },
  { id: 'party', label: 'Конфетти' }
];
const VNOTE_FILTERS = [
  { id: 'none', label: 'Обычный', css: 'none' },
  { id: 'bw', label: 'Ч/Б', css: 'grayscale(1)' },
  { id: 'sepia', label: 'Сепия', css: 'sepia(.85)' },
  { id: 'warm', label: 'Тёплый', css: 'saturate(1.35) contrast(1.05)' },
  { id: 'cool', label: 'Холодный', css: 'hue-rotate(180deg) saturate(1.15)' },
  { id: 'bright', label: 'Яркий', css: 'brightness(1.12) saturate(1.25)' }
];
function voiceBars(seed, n) {
  let h = 2166136261; const s = String(seed || 'voice');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  const out = [];
  for (let i = 0; i < (n || 28); i++) { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; out.push(20 + (Math.abs(h) % 80)); }
  return out;
}
function voiceMsgHTML(m, t) {
  const dur = m.audioDur || 0;
  const bars = voiceBars(m.id || m.audio || 'v', 28).map(h => '<i style="height:' + h + '%"></i>').join('');
  const sp = getMediaSpeed('bloom-voice-speed', 1);
  return '<div class="bubble media voice-bubble"><button class="voice-play" type="button" data-action="voice-toggle" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Воспроизвести голосовое сообщение, ' + fmtDur(dur) + '"><span class="vp-ic">' + icon('play') + '</span><span class="vp-bars" aria-hidden="true">' + bars + '</span><span class="vp-dur">' + fmtDur(dur) + '</span></button><button class="voice-speed" type="button" data-action="voice-speed" aria-label="Скорость голосовых: ' + fmtSpeed(sp) + '" title="Скорость воспроизведения">' + fmtSpeed(sp) + '</button></div>';
}
function circleVideoHTML(m, t) {
  const dur = m.videoDur || 0;
  const sp = getMediaSpeed('bloom-circle-speed', 1);
  return '<div class="circle-box"><button class="circle-msg' + (ui.playingCircle === m.id ? ' playing' : '') + '" type="button" data-action="circle-toggle" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Видеосообщение, ' + fmtDur(dur) + '">' +
    '<video src="' + esc(m.video) + '" playsinline preload="metadata"></video>' +
    '<span class="cv-play" aria-hidden="true">' + icon('play') + '</span>' +
    '<span class="cv-pause" aria-hidden="true">' + icon('pause') + '</span>' +
    '<span class="cv-dur">' + fmtDur(dur) + '</span>' +
  '</button><button class="circle-speed" type="button" data-action="circle-speed" aria-label="Скорость кружков: ' + fmtSpeed(sp) + '" title="Скорость воспроизведения">' + fmtSpeed(sp) + '</button></div>';
}
function chatGalleryModalHTML(m) {
  const t = state.threads.find(x => x.id === m.threadId);
  if (!t) return modalHead('Фото и видео') + '<div class="modal-body"><p class="muted">Чат не найден.</p></div>';
  const items = t.messages.filter(x => x.image || x.video).slice().reverse();
  const rows = items.map(function (x) {
    if (x.video) return '<video src="' + esc(x.video) + '" controls playsinline preload="metadata" style="width:100%;border-radius:12px;margin-bottom:10px"></video>';
    return '<img src="' + esc(x.image) + '" alt="Фото из чата" loading="lazy" style="width:100%;border-radius:12px;margin-bottom:10px">';
  }).join('');
  return modalHead('Фото и видео') + '<div class="modal-body">' + (rows || '<p class="muted">Пока нет фото и видео.</p>') + '</div>';
}

const BUILTIN_STICKERS = [{"id":"cat-hi","label":"Кот привет","url":"https://bloomstudioapp.github.io/stickers/cat-hi.svg"},{"id":"heart-love","label":"Сердце","url":"https://bloomstudioapp.github.io/stickers/heart-love.svg"},{"id":"star-sparkle","label":"Звезда","url":"https://bloomstudioapp.github.io/stickers/star-sparkle.svg"},{"id":"flower-smile","label":"Цветок","url":"https://bloomstudioapp.github.io/stickers/flower-smile.svg"},{"id":"sun-happy","label":"Солнце","url":"https://bloomstudioapp.github.io/stickers/sun-happy.svg"},{"id":"moon-sleepy","label":"Луна","url":"https://bloomstudioapp.github.io/stickers/moon-sleepy.svg"},{"id":"gift-box","label":"Подарок","url":"https://bloomstudioapp.github.io/stickers/gift-box.svg"},{"id":"rocket-launch","label":"Ракета","url":"https://bloomstudioapp.github.io/stickers/rocket-launch.svg"},{"id":"coffee-warm","label":"Кофе","url":"https://bloomstudioapp.github.io/stickers/coffee-warm.svg"},{"id":"rainbow-happy","label":"Радуга","url":"https://bloomstudioapp.github.io/stickers/rainbow-happy.svg"},{"id":"crown-gold","label":"Корона","url":"https://bloomstudioapp.github.io/stickers/crown-gold.svg"},{"id":"party-time","label":"Праздник","url":"https://bloomstudioapp.github.io/stickers/party-time.svg"}];

function emojiPanelHTML() {
  if (!ui.emojiOpen) return '';
  const tab = ui.emojiTab === 'ny' ? 'ny' : (ui.emojiTab === 'photo' ? 'photo' : (ui.emojiTab === 'smile' ? 'smile' : 'pack'));
  const myStk = (typeof getMyStickers === 'function') ? getMyStickers() : [];
  const recentStk = (typeof getRecentStickers === 'function') ? getRecentStickers() : [];
  const favStk = (typeof getFavStickers === 'function') ? getFavStickers() : [];
  const quickStk = [];
  favStk.concat(recentStk).forEach(function (x) { if (x && quickStk.indexOf(x) === -1) quickStk.push(x); });
  const quickHTML = quickStk.length ? '<div class="sticker-quick">' + quickStk.slice(0, 8).map(function (st) { var u = (typeof customStickerUrl === 'function') ? customStickerUrl(st) : ''; if (!u) return ''; var fav = favStk.indexOf(st) !== -1; return '<span class="q-sticker"><button type="button" class="sticker-item my-stk" data-action="sticker-send" data-sticker="' + esc(st) + '" aria-label="Отправить стикер"><img src="' + esc(u) + '" alt="Стикер"></button><button type="button" class="q-fav' + (fav ? ' on' : '') + '" data-action="sticker-fav" data-sticker="' + esc(st) + '" aria-label="В избранное">' + (fav ? '★' : '☆') + '</button></span>'; }).join('') + '</div>' : '';
  const items = tab === 'pack'
    ? BUILTIN_STICKERS.map(st => '<button type="button" class="sticker-item builtin-stk" data-action="sticker-send" data-sticker="[[stk:' + esc(st.url) + ']]" aria-label="Отправить стикер: ' + esc(st.label) + '"><img src="' + esc(st.url) + '" alt="' + esc(st.label) + '" loading="lazy"></button>').join('')
    : tab === 'ny'
    ? EMOJI_NY.map(e => '<button type="button" class="sticker-item" data-action="sticker-send" data-sticker="' + esc(stickerText(e)) + '" aria-label="Отправить новогодний стикер">' + e + '</button>').join('')
    : tab === 'photo'
      ? (myStk.length ? myStk.map(u => '<button type="button" class="sticker-item my-stk" data-action="sticker-send" data-sticker="[[stk:' + esc(u) + ']]" aria-label="Отправить мой стикер"><img src="' + esc(u) + '" alt="Стикер"></button>').join('') : '<span class="tiny muted" style="padding:10px">Пока нет своих стикеров. Нажмите «Из фото» — выберите любую картинку, она станет стикером.</span>') +
        '<label class="btn primary sm stk-upload" title="Сделать стикер из любого фото">' + icon('camera') + 'Из фото<input class="sr" type="file" accept="image/*" data-upload="stickerCreate" aria-label="Сделать стикер из фото"></label>'
      : EMOJI_SMILE.map(e => '<button type="button" class="emoji-item" data-action="emoji-insert" data-emoji="' + e + '" aria-label="Вставить смайлик ' + e + '">' + e + '</button>').join('');
  return '<div class="emoji-panel" id="chat-emoji" role="dialog" aria-label="Смайлики и стикеры">' +
    quickHTML +
    '<div class="emoji-tabs" role="tablist">' +
      '<button type="button" role="tab" class="etab' + (tab === 'smile' ? ' active' : '') + '" aria-selected="' + (tab === 'smile') + '" data-action="emoji-tab" data-tab="smile">Смайлики</button>' +
      '<button type="button" role="tab" class="etab' + (tab === 'pack' ? ' active' : '') + '" aria-selected="' + (tab === 'pack') + '" data-action="emoji-tab" data-tab="pack">Стикеры</button>' +
      '<button type="button" role="tab" class="etab' + (tab === 'ny' ? ' active' : '') + '" aria-selected="' + (tab === 'ny') + '" data-action="emoji-tab" data-tab="ny">🎄 Эмодзи</button>' +
      '<button type="button" role="tab" class="etab' + (tab === 'photo' ? ' active' : '') + '" aria-selected="' + (tab === 'photo') + '" data-action="emoji-tab" data-tab="photo">Из фото</button>' +
      '<button type="button" class="emoji-close" type="button" data-action="msg-emoji" aria-label="Закрыть панель">' + icon('close') + '</button>' +
    '</div>' +
    '<div class="emoji-grid' + (tab !== 'smile' ? ' stickers' : '') + '" role="tabpanel">' + items + '</div>' +
  '</div>';
}

function userOnline(id) { return !!(state.onlineUsers && state.onlineUsers.indexOf(id) !== -1); }
function userLastSeen(id) { const u = (state.users || []).find(x => x.id === id); return (u && u.lastSeen) || 0; }
function presenceLabel(id) {
  if (userOnline(id)) return 'в сети';
  const t = userLastSeen(id); if (!t) return 'не в сети';
  const d = new Date(t), now = new Date();
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const same = d.toDateString() === now.toDateString();
  const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString() === d.toDateString();
  if (same) return 'был(а) сегодня в ' + hm;
  if (yest) return 'был(а) вчера в ' + hm;
  return 'был(а) ' + String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear() + ' в ' + hm;
}
function presenceDotHTML(id) { const on = userOnline(id); return '<span class="online-dot' + (on ? ' on' : '') + '" data-presence-id="' + esc(id) + '" title="' + (on ? 'В сети' : 'Не в сети') + '" aria-label="' + (on ? 'В сети' : 'Не в сети') + '"></span>'; }
function presenceTextHTML(id) { const on = userOnline(id); const label = presenceLabel(id); return '<span class="presence-text' + (on ? ' on' : '') + '" data-presence-text-id="' + esc(id) + '">' + esc(label) + '</span>'; }
function updatePresenceUI() {
  try {
    document.querySelectorAll('[data-presence-id]').forEach(function (el) { const on = userOnline(el.dataset.presenceId); el.classList.toggle('on', on); el.title = on ? 'В сети' : 'Не в сети'; el.setAttribute('aria-label', on ? 'В сети' : 'Не в сети'); });
    document.querySelectorAll('[data-presence-text-id]').forEach(function (el) { const id = el.dataset.presenceTextId; const on = userOnline(id); el.classList.toggle('on', on); el.textContent = presenceLabel(id); });
  } catch (e) { /* ignore */ }
}

function chatPrefs() { try { return JSON.parse(localStorage.getItem('bloom-chat-prefs') || '{}'); } catch (e) { return {}; } }
function chatPref(id) { const p = chatPrefs(); return p[id] || {}; }
function setChatPref(id, key, val) { const p = chatPrefs(); p[id] = p[id] || {}; p[id][key] = val; try { localStorage.setItem('bloom-chat-prefs', JSON.stringify(p)); } catch (e) { /* ignore */ } }

function threadItemHTML(t) {
  const me = viewer(), peer = threadPeer(t), m = lastMsg(t);
  const un = (t.unread || {})[me.id] || 0;
  let prev = 'Нет сообщений';
  if (m) prev = (m.video ? 'Видеосообщение' : (m.audio ? 'Голосовое сообщение' : (m.image ? 'Фото' : (isNYSticker(m.text) ? m.text : (customStickerUrl(m.text) ? 'Стикер' : (m.text || 'Вложение'))))));
  if (m && m.from === me.id) prev = 'Вы: ' + prev;
  const cp = chatPref(t.id);
  return '<a class="thread' + (ui.param === t.id ? ' active' : '') + (cp.pinned ? ' pinned' : '') + (cp.muted ? ' muted' : '') + '" href="#/messages/' + t.id + '" data-nav="messages/' + t.id + '"' + (ui.param === t.id ? ' aria-current="page"' : '') + '>' +
    avatar(peer, 44) +
    '<span class="who"><strong>' + (cp.pinned ? '📌 ' : '') + esc(peer.name) + (cp.muted ? ' 🔕' : '') + (t.kind === 'group' ? '' : presenceDotHTML(peer.id)) + (un ? '<span class="badge">' + un + '</span>' : '') + '<time>' + (m ? timeAgo(m.at) : '') + '</time></strong>' +
    (t.kind === 'group' ? '' : '<span class="thread-presence' + (userOnline(peer.id) ? ' on' : '') + '" data-presence-text-id="' + esc(peer.id) + '">' + esc(presenceLabel(peer.id)) + '</span>') +
    '<span class="prev' + (un ? ' unread' : '') + '">' + esc(prev) + '</span></span></a>';
}

function groupWallStyle(w) { if (!w) return ''; if (w.type === 'preset') { const p = CHAT_WALLS.find(x => x.id === w.value); return (p && p.bg) ? ('background:' + p.bg + ';') : ''; } if (w.type === 'image' && w.value) { const u = String(w.value).replace(/["'\\\n\r]/g, ''); return "background-image:linear-gradient(rgba(0,0,0,.16),rgba(0,0,0,.16)),url('" + u + "');background-size:cover;background-position:center;"; } return ''; }
function chatAttachHTML() {
  let out = '';
  if (ui.rec) {
    const r = ui.rec;
    const elapsed = Math.max(0, (r.elapsedBefore || 0) + (r.paused ? 0 : (Date.now() - (r.startedAt || Date.now()))));
    const sec = Math.floor(elapsed / 1000);
    const hint = r.cancelIntent ? 'Отпустите для отмены' : (r.locked ? (r.paused ? 'Запись на паузе' : 'Идёт запись… можно поставить паузу или отправить') : 'Отпустите — отправить · сдвиньте влево — отмена');
    out += '<div class="rec-bar' + (r.cancelIntent ? ' cancel' : '') + (r.paused ? ' paused' : '') + '" role="status">' +
      '<span class="rec-dot" aria-hidden="true"></span>' +
      '<b id="rec-time" class="rec-time">' + fmtDur(sec) + '</b>' +
      '<span class="rec-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="rec-hint" id="rec-hint">' + esc(hint) + '</span>' +
      '<span class="rec-actions">' +
        '<button type="button" class="rec-btn" data-action="msg-rec-pause" aria-label="' + (r.paused ? 'Продолжить запись' : 'Пауза') + '" title="' + (r.paused ? 'Продолжить' : 'Пауза') + '">' + icon(r.paused ? 'play' : 'pause') + '</button>' +
        '<button type="button" class="rec-btn" data-action="msg-rec-cancel" aria-label="Отменить запись" title="Отменить">' + icon('trash') + '</button>' +
        '<button type="button" class="rec-btn send" data-action="msg-rec-stop" aria-label="Отправить голосовое" title="Отправить">' + icon('send') + '</button>' +
      '</span>' +
    '</div>';
  } else if (ui.voice) {
    out += '<div class="attach-chip voice-chip"><span>Голосовое · ' + fmtDur(ui.voice.dur || 0) + '</span><button type="button" data-action="msg-drop-voice" aria-label="Убрать голосовое сообщение">' + icon('close') + '</button></div>';
  }
  if (ui.attach) {
    out += '<div class="attach-chip"><img src="' + ui.attach + '" alt="Прикреплённое фото"><span>Фото прикреплено</span><button type="button" data-action="msg-drop-attach" aria-label="Убрать фото">' + icon('close') + '</button></div>';
  }
  if (ui.video) {
    out += '<div class="attach-chip"><span>Видео · ' + fmtDur(ui.video.dur || 0) + '</span><button type="button" data-action="msg-drop-video" aria-label="Убрать видео">' + icon('close') + '</button></div>';
  }
  const ref = ui.msgRef;
  if (ref) {
    const it = ref.type === 'product' ? state.products.find(p => p.id === ref.id) : ref.type === 'service' ? state.services.find(s => s.id === ref.id) : null;
    if (it) out += '<div class="attach-chip"><span>Вложение: ' + esc(it.title) + '</span><button type="button" data-action="msg-drop-ref" aria-label="Убрать вложение">' + icon('close') + '</button></div>';
  }
  if (ui.replyTo) {
    const rt = String(ui.replyTo.text || '');
    out += '<div class="reply-chip"><b>Ответ для ' + esc(ui.replyTo.name) + '</b><span class="rc-text">' + esc(rt.slice(0, 70) + (rt.length > 70 ? '…' : '')) + '</span><button type="button" data-action="msg-drop-reply" aria-label="Убрать ответ">' + icon('close') + '</button></div>';
  }
  return out;
}

function highlightText(text, q) {
  const src = String(text || '');
  if (!q) return esc(src);
  const low = src.toLowerCase(), ql = q.toLowerCase();
  if (!ql) return esc(src);
  let out = '', i = 0, at;
  while ((at = low.indexOf(ql, i)) !== -1) {
    out += esc(src.slice(i, at)) + '<mark>' + esc(src.slice(at, at + ql.length)) + '</mark>';
    i = at + ql.length;
  }
  return out + esc(src.slice(i));
}
function snippetHTML(text, q) {
  const src = String(text || ''), low = src.toLowerCase(), ql = String(q || '').toLowerCase();
  const at = ql ? low.indexOf(ql) : -1;
  if (at < 0) return highlightText(src.slice(0, 90) + (src.length > 90 ? '…' : ''), q);
  const start = Math.max(0, at - 32), end = Math.min(src.length, at + ql.length + 48);
  return (start > 0 ? '…' : '') + highlightText(src.slice(start, end), q) + (end < src.length ? '…' : '');
}
function threadListHTML() {
  const me = meUser();
  const threads = state.threads.filter(t => t.participants.includes(me.id) && !!chatPref(t.id).archived === !!ui.msgArchive).sort((a, b) => (!!chatPref(b.id).pinned - !!chatPref(a.id).pinned) || (lastAt(b) - lastAt(a)));
  if (!threads.length) return '<p class="empty" style="margin:8px">Диалогов пока нет. Напишите автору из его профиля или карточки товара.</p>';
  return threads.map(threadItemHTML).join('');
}
function msgSearchResultsHTML() {
  const me = meUser(), q = (ui.msgQuery || '').trim().toLowerCase();
  if (!q) return threadListHTML();
  const rows = [];
  state.threads.filter(t => t.participants.includes(me.id)).forEach(t => {
    const peer = threadPeer(t);
    t.messages.forEach(m => {
      if (m.text && m.text.toLowerCase().indexOf(q) !== -1) rows.push({ t: t, peer: peer, m: m });
    });
  });
  rows.sort((a, b) => b.m.at - a.m.at);
  if (!rows.length) return '<p class="empty" style="margin:8px">Ничего не найдено. Попробуйте другое слово.</p>';
  return '<div class="search-results" role="list" aria-label="Результаты поиска по сообщениям">' + rows.slice(0, 40).map(r =>
    '<button class="sr-item" type="button" role="listitem" data-action="msg-jump" data-thread="' + r.t.id + '" data-msg="' + r.m.id + '" aria-label="Открыть сообщение от ' + esc(r.peer.name) + '">' + avatar(r.peer, 36) +
    '<span class="who"><strong>' + esc(r.peer.name) + '<time>' + fmtDate(r.m.at) + '</time></strong><span class="snippet">' + snippetHTML(r.m.text, q) + '</span></span></button>'
  ).join('') + '</div>';
}

function msgHTML(m, t) {
  const me = viewer(), own = m.from === me.id;
  const q = (ui.msgQuery || '').trim();
  const hit = !!(q && m.text && m.text.toLowerCase().indexOf(q.toLowerCase()) !== -1);
  let inner = '';
  const cls = 'msg' + (own ? ' own' : '') + (hit ? ' flash' : '');
  if (m.reply) {
    const rText = String(m.reply.text || '');
    inner += '<button class="reply-quote" type="button" data-action="msg-jump" data-thread="' + t.id + '" data-msg="' + esc(m.reply.id) + '" aria-label="Перейти к сообщению, на которое отвечают"><b>' + esc(m.reply.name || 'Автор') + '</b><span>' + esc(rText.slice(0, 80) + (rText.length > 80 ? '…' : '')) + '</span></button>';
  }
  if (m.ref) {
    const it = m.ref.type === 'product' ? state.products.find(p => p.id === m.ref.id) : m.ref.type === 'service' ? state.services.find(s => s.id === m.ref.id) : null;
    if (it) {
      const img = it.image || (it.examples && it.examples[0]) || '';
      const price = m.ref.type === 'product' ? money(it.price) : rangeText(it.priceFrom, it.priceTo);
      inner += '<button class="ref" type="button" data-action="open-ref" data-kind="' + m.ref.type + '" data-id="' + it.id + '"><img src="' + imgSrc(img) + '" alt=""><span class="rt"><strong>' + esc(it.title) + '</strong><span>' + price + '</span></span></button>';
    }
  }
  if (m.video) inner += (m.videoKind === 'video' ? '<div class="bubble media video-msg"><video src="' + esc(m.video) + '" controls playsinline preload="metadata"></video></div>' : circleVideoHTML(m, t));
  if (m.image) {
    if (state.settings.eco && !m.revealed) {
      inner += '<button class="reveal" type="button" data-action="msg-reveal" data-id="' + m.id + '">' + icon('image') + '<span>Фото скрыто</span><span class="tiny">Нажмите, чтобы показать</span></button>';
    } else {
      inner += '<button class="bubble media photo-msg" type="button" data-action="open-photo" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Открыть фото и сохранить себе"><img src="' + esc(m.image) + '" alt="Фото в переписке"><span class="photo-hint">' + icon('eye') + '</span></button>';
    }
  }
  if (m.audio) inner += voiceMsgHTML(m, t);
  const st = isNYSticker(m.text);
  const cstk = customStickerUrl(m.text);
  if (st) inner += '<span class="bubble sticker" role="img" aria-label="Новогодний стикер">' + esc(st) + '</span>';
  else if (cstk) inner += '<span class="bubble sticker photo-sticker" role="img" aria-label="Стикер"><img src="' + esc(cstk) + '" alt="Стикер"></span>';
  else if (m.text) inner += '<span class="bubble">' + highlightText(m.text, q).replace(/@([a-zA-Z0-9_]{3,20})/g, '<span class="mention">@$1</span>') + '</span>';
  let meta = '<span class="meta">' + fmtTime(m.at);
  if (own) {
    if (m.status === 'queue') meta += '<span>' + icon('cloud') + ' Ждёт сети</span>';
    else if (m.read) meta += '<span>' + icon('check') + ' Прочитано</span>';
    else meta += '<span>' + icon('check') + ' Отправлено</span>';
  }
  meta += '<button class="msg-act" type="button" data-action="msg-reply" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Ответить на сообщение" title="Ответить">' + icon('reply') + '</button>';
  if (m.text) meta += '<button class="msg-act" type="button" data-action="msg-forward" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Переслать" title="Переслать">↪</button>';
  if (m.text) meta += '<button class="msg-act" type="button" data-action="msg-pin" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Закрепить" title="Закрепить">📌</button>';
  if (own && m.text) meta += '<button class="msg-act" type="button" data-action="msg-edit" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Редактировать" title="Редактировать">✎</button>';
  if (m.text) meta += '<button class="msg-act" type="button" data-action="msg-copy" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Скопировать текст сообщения" title="Скопировать">' + icon('copy') + '</button>';
  if (own) meta += '<button class="msg-del" type="button" data-action="msg-delete" data-thread="' + t.id + '" data-id="' + m.id + '" aria-label="Удалить сообщение" title="Удалить">' + icon('trash') + '</button>';
  meta += '</span>';
  const rmap = (m.reactions && typeof m.reactions === 'object') ? m.reactions : {};
  let rhtml = '';
  Object.keys(rmap).forEach(function (em) {
    const arr = Array.isArray(rmap[em]) ? rmap[em] : [];
    if (!arr.length) return;
    rhtml += '<button type="button" class="react-chip' + (arr.indexOf(me.id) !== -1 ? ' mine' : '') + '" data-action="msg-react" data-thread="' + t.id + '" data-id="' + m.id + '" data-emoji="' + esc(em) + '">' + esc(em) + '<b>' + arr.length + '</b></button>';
  });
  rhtml += '<details class="react-add"><summary aria-label="Добавить реакцию" title="Добавить реакцию">＋</summary><span class="react-menu">' + ['👍','❤️','😂','🔥','😮','🥰'].map(function (e) { return '<button type="button" data-action="msg-react" data-thread="' + t.id + '" data-id="' + m.id + '" data-emoji="' + e + '">' + e + '</button>'; }).join('') + '</span></details>';
  return '<div class="' + cls + '" id="msg-' + m.id + '">' + inner + meta + '<div class="msg-reactions">' + rhtml + '</div></div>';
}

function chatPaneHTML(t) {
  const me = viewer(), peer = threadPeer(t);
  let list = '', lastDay = '';
  const _disappear = !!chatPref(t.id).disappear;
  t.messages.forEach(m => {
    if (_disappear && Date.now() - m.at > 86400000) return;
    const day = new Date(m.at).toDateString();
    if (day !== lastDay) { list += '<div class="day-sep">' + fmtDay(m.at) + '</div>'; lastDay = day; }
    list += msgHTML(m, t);
  });
  const offline = !!state.settings.offline;
  const qCount = (state.queue || []).length;
  const typingOn = !!(ui.typing && ui.typing.threadId === t.id);
  let banner = '';
  if (offline) {
    banner = '<div class="chat-banner" role="status">' + icon('cloud') + '<span>Сеть недоступна (демо). Сообщения сохранятся в очереди и уйдут после восстановления соединения.' + (qCount ? ' В очереди: ' + qCount : '') + '</span><button class="btn sm dark" type="button" data-action="net-on">Включить сеть</button></div>';
  } else if (qCount) {
    banner = '<div class="chat-banner" role="status">' + icon('cloud') + '<span>В очереди: ' + qCount + '. Нажмите «Отправить сейчас», чтобы доставить.</span><button class="btn sm dark" type="button" data-action="flush-queue">Отправить сейчас</button></div>';
  }
  const draft = (state.drafts || {})[t.id] || '';
  const isGroup = t.kind === 'group';
  const canManageGroup = isGroup && (t.ownerId === me.id || (t.admins || []).indexOf(me.id) !== -1);
  const localWall = (typeof getChatWall === 'function') ? getChatWall(t.id) : null;
  const wall = (isGroup && t.wallType) ? { type: t.wallType, value: t.wallValue || '' } : localWall;
  const wallStyle = (wall && wall.type !== 'video') ? (isGroup ? groupWallStyle(wall) : (typeof chatWallStyle === 'function' ? chatWallStyle(t.id) : '')) : '';
  const wallVideo = (wall && wall.type === 'video') ? '<video class="chat-wall-video" src="' + esc(wall.value) + '" autoplay muted loop playsinline aria-hidden="true"></video>' : '';
  const pinned = t.messages.filter(m => m.pinned);
  const pinnedBanner = pinned.length ? '<div class="chat-pinned" style="padding:6px 12px;font-size:12px;background:rgba(232,93,143,.08);border-bottom:1px solid var(--border)">📌 ' + esc(String(pinned[pinned.length - 1].text || 'Закреплённое сообщение').slice(0, 120)) + '</div>' : '';
  return '<section class="chat' + (wall ? ' has-wall' : '') + '" aria-label="Диалог с ' + esc(peer.name) + '">' +
    '<div class="chat-head">' +
      '<button class="icon-btn plain chat-back" type="button" data-nav="messages" aria-label="К списку диалогов">' + icon('arrow-left') + '</button>' +
      avatar(peer, 40) +
      '<div class="who"><strong>' + esc(peer.name) + '</strong><span class="chat-status-line"><span id="chat-sub" data-handle="@' + esc(peer.handle) + '" aria-live="polite"' + (typingOn ? ' class="typing"' : '') + '>' + (typingOn ? 'печатает…' : '@' + esc(peer.handle)) + '</span>' + (isGroup ? '' : presenceTextHTML(peer.id)) + '</span></div>' +
      '<button class="icon-btn plain" type="button" data-action="call-audio" data-thread="' + t.id + '" aria-label="Аудиозвонок" title="Аудиозвонок">' + icon('phone') + '</button>' +
      '<button class="icon-btn plain" type="button" data-action="call-video" data-thread="' + t.id + '" aria-label="Видеозвонок" title="Видеозвонок">' + icon('video') + '</button>' +
      ((!isGroup || canManageGroup) ? '<button class="icon-btn plain" type="button" data-action="open-chat-theme" aria-label="Обои чата" title="Обои чата">' + icon('image') + '</button>' : '') +
      '<button class="icon-btn plain" type="button" data-nav="profile/' + peer.id + '" aria-label="Открыть профиль: ' + esc(peer.name) + '" title="Профиль">' + icon('user') + '</button>' +
      '<details class="chat-menu"><summary class="icon-btn plain" aria-label="Настройки чата" title="Настройки чата">' + icon('more') + '</summary>' +
        '<div class="chat-menu-panel">' +
          '<label class="switch" title="Не загружать фото автоматически"><input type="checkbox" role="switch" data-setting="eco" ' + (state.settings.eco ? 'checked' : '') + ' aria-label="Экономный режим"><span class="track"></span>Экономный режим</label>' +
          '<label class="switch" title="Проверить поведение при отсутствии сети"><input type="checkbox" role="switch" data-setting="offline" ' + (offline ? 'checked' : '') + ' aria-label="Нет сети (демо)"><span class="track"></span>Нет сети</label>' +
          '<button class="menu-item" type="button" data-action="chat-pin" data-thread="' + t.id + '">' + (chatPref(t.id).pinned ? 'Открепить чат' : 'Закрепить чат') + '</button>' +
          '<button class="menu-item" type="button" data-action="chat-mute" data-thread="' + t.id + '">' + (chatPref(t.id).muted ? 'Включить звук' : 'Без звука') + '</button>' +
          '<button class="menu-item" type="button" data-action="chat-archive" data-thread="' + t.id + '">' + (chatPref(t.id).archived ? 'Вернуть из архива' : 'В архив') + '</button>' +
          '<button class="menu-item" type="button" data-action="chat-gallery" data-thread="' + t.id + '">Фото и видео (' + t.messages.filter(function (mm) { return mm.image || mm.video; }).length + ')</button>' +
          '<button class="menu-item" type="button" data-action="chat-search" data-thread="' + t.id + '">Поиск в чате</button>' +
          '<button class="menu-item" type="button" data-action="call-history" data-thread="' + t.id + '">История звонков</button>' +
          '<button class="menu-item" type="button" data-action="chat-jump-unread" data-thread="' + t.id + '">К первому непрочитанному</button>' +
          '<button class="menu-item" type="button" data-action="chat-disappear" data-thread="' + t.id + '">' + (chatPref(t.id).disappear ? 'Обычные сообщения' : 'Исчезающие сообщения (24 ч)') + '</button>' +
          (isGroup ? '<button class="menu-item" type="button" data-action="group-info" data-thread="' + t.id + '">Участники (' + ((t.groupMembers || []).length) + ')</button>' +
            (canManageGroup ? '<button class="menu-item" type="button" data-action="group-rename" data-thread="' + t.id + '">Переименовать</button>' : '') +
            (canManageGroup ? '<button class="menu-item" type="button" data-action="group-add" data-thread="' + t.id + '">Добавить участника</button>' : '') +
            (t.ownerId === me.id ? '<button class="menu-item" type="button" data-action="group-admin" data-thread="' + t.id + '">Назначить админа</button>' : '') +
            (canManageGroup ? '<button class="menu-item" type="button" data-action="group-kick" data-thread="' + t.id + '">Исключить участника</button>' : '') +
            '<button class="menu-item" type="button" data-action="group-leave" data-thread="' + t.id + '">Выйти из группы</button>' : '') +
        '</div>' +
      '</details>' +
    '</div>' +
    banner +
    pinnedBanner + wallVideo + '<div class="chat-scroll' + (wallStyle ? ' has-wall' : '') + '" id="chat-scroll"' + (wallStyle ? ' style="' + wallStyle + '"' : '') + '>' + (t.messages.length ? list : '<div class="chat-empty">' + icon('chat') + '<strong>Начните разговор</strong><span>Напишите автору первым — сообщение появится здесь.</span></div>') + '</div>' +
    '<div id="chat-attach">' + chatAttachHTML() + '</div>' +
    '<div id="chat-emoji-slot">' + emojiPanelHTML() + '</div>' +
    '<div class="quick-replies"><button type="button" data-action="msg-quick" data-text="Привет! 👋">Привет! 👋</button><button type="button" data-action="msg-quick" data-text="Спасибо!">Спасибо!</button><button type="button" data-action="msg-quick" data-text="Скоро отвечу 🙂">Скоро отвечу 🙂</button></div>' +
    '<form class="composer-bar" data-form="message" data-thread="' + t.id + '">' +
      '<label class="icon-btn plain attach-btn" title="Прикрепить фото"><input class="sr" type="file" accept="image/*" data-upload="msg" aria-label="Прикрепить фото"><span aria-hidden="true">' + icon('camera') + '</span></label>' +
      '<label class="icon-btn plain attach-btn" title="Отправить видео (до 50 МБ)"><input class="sr" type="file" accept="video/*" data-upload="msgvideo" aria-label="Отправить видео"><span aria-hidden="true">' + icon('video') + '</span></label>' +
      '<div class="composer-field">' +
        '<textarea id="msg-input" rows="1" placeholder="Сообщение…" aria-label="Текст сообщения" maxlength="2000">' + esc(draft) + '</textarea>' +
        '<button class="icon-btn plain emoji-btn' + (ui.emojiOpen ? ' active' : '') + '" type="button" data-action="msg-emoji" aria-label="Смайлики и стикеры" aria-expanded="' + (ui.emojiOpen ? 'true' : 'false') + '" title="Смайлики и стикеры">' + icon('smile') + '</button>' +
      '</div>' +
      '<button class="icon-btn plain video-note-btn" type="button" data-action="open-video-note" aria-label="Записать видеосообщение (кружок)" title="Видеосообщение">' + icon('video') + '</button>' +
      '<button class="icon-btn plain mic-btn' + (ui.rec ? ' rec' : '') + '" type="button" data-action="msg-record" aria-label="Записать голосовое сообщение" aria-pressed="' + (ui.rec ? 'true' : 'false') + '" title="Удерживайте — голосовое">' + icon(ui.rec ? 'square' : 'mic') + '</button>' +
      '<button class="send" type="submit" aria-label="Отправить сообщение">' + icon('send') + '</button>' +
    '</form>' +
  '</section>';
}

function updateTypingIndicator() {
  const el = $('#chat-sub'); if (!el) return;
  const on = !!(ui.typing && ui.view === 'messages' && ui.param === ui.typing.threadId);
  el.textContent = on ? 'печатает…' : (el.getAttribute('data-handle') || '');
  el.classList.toggle('typing', on);
}

function messagesView() {
  const me = viewer();
  const threads = state.threads.filter(t => t.participants.includes(me.id)).sort((a, b) => lastAt(b) - lastAt(a));
  const active = threads.find(t => t.id === ui.param) || null;
  const searching = !!(ui.msgQuery || '').trim();
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Сообщения</h1><p class="sub">Переписка внутри Bloom Studio. Поиск идёт по всем диалогам; при слабой сети сообщения ждут в очереди на устройстве.</p></div><button class="btn primary sm" type="button" data-action="group-new">Новая группа</button></div>' +
      '<div class="card msg-layout' + (active ? ' has-thread' : '') + '">' +
        '<aside class="threads" aria-label="Диалоги">' +
          '<div class="threads-head">Диалоги <button class="btn ghost sm" type="button" data-action="chat-archive-toggle">' + (ui.msgArchive ? 'Все чаты' : 'Архив') + '</button></div>' +
          '<div class="threads-search">' + icon('search') + '<input id="msg-search" type="search" placeholder="Поиск по сообщениям" aria-label="Поиск по сообщениям" autocomplete="off" value="' + esc(ui.msgQuery || '') + '"></div>' +
          '<div class="thread-list" id="thread-results" aria-live="polite">' + (searching ? msgSearchResultsHTML() : threadListHTML()) + '</div>' +
        '</aside>' +
        (active ? chatPaneHTML(active) : '<div class="chat"><div class="chat-empty">' + icon('chat') + '<strong>Выберите диалог</strong><span>Или откройте профиль автора и нажмите «Сообщение».</span></div></div>') +
      '</div>' +
    '</div>';
}
