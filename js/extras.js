/* Bloom Studio — дополнительные рубрики: желания, складчины, бартер, аукционы,
   тема недели, «до/после», сюрпризы, паспорта, хроника, шёпот, подарки, тропинка */
'use strict';

/* ================= утилиты и тема недели ================= */
function xarr(name) { if (!Array.isArray(state[name])) state[name] = []; return state[name]; }

const WEEK_THEMES = [
  { title: 'Туман', desc: 'То, что едва видно: утренняя дымка, недосказанность, полутона.' },
  { title: 'Тепло', desc: 'Работы, от которых становится теплее: свет, дом, шерсть, глина.' },
  { title: 'Тень', desc: 'Контраст, силуэт, закат за крышами.' },
  { title: 'Письмо', desc: 'Буквы, строки, бумага, почерк и типографика.' },
  { title: 'Линии', desc: 'Графика, эскизы, контуры, штрих.' },
  { title: 'Север', desc: 'Холодные тона, камень, лён и длинные вечера.' },
  { title: 'Сад', desc: 'Растения, орнамент, зелень и всё, что растёт.' },
  { title: 'Тишина', desc: 'Спокойные формы и паузы.' },
  { title: 'Путь', desc: 'Дорога, движение, следы и перемены.' },
  { title: 'Утро', desc: 'Первый свет, чай, начало дня.' },
  { title: 'Свет', desc: 'Окно, блик, воздух.' },
  { title: 'Дом', desc: 'Посуда, мебель, уют и вещи с историей.' }
];

function isoWeekInfo(d) {
  const date = new Date(d.getTime());
  const day = (date.getDay() + 6) % 7;
  date.setHours(0, 0, 0, 0);
  const monday = new Date(date); monday.setDate(date.getDate() - day);
  const nextMon = new Date(monday); nextMon.setDate(monday.getDate() + 7);
  const tmp = new Date(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()));
  const week = Math.floor((tmp - Date.UTC(tmp.getUTCFullYear(), 0, 4)) / 604800000) + 1;
  return { key: monday.getFullYear() + '-W' + (week < 10 ? '0' : '') + week, monday: monday.getTime(), nextMonday: nextMon.getTime() };
}
function themeMetaForMs(ms) {
  const w = isoWeekInfo(new Date(ms));
  const idx = Math.abs(Math.floor(w.monday / 604800000)) % WEEK_THEMES.length;
  return { key: w.key, title: WEEK_THEMES[idx].title, desc: WEEK_THEMES[idx].desc, startsAt: w.monday, endsAt: w.nextMonday };
}
function currentTheme() { return themeMetaForMs(Date.now()); }
function prevThemeMeta(offset) { const cur = currentTheme(); return themeMetaForMs(cur.startsAt - offset * 604800000); }
function themeForPost(p) {
  if (!p || !p.themeKey) return null;
  for (let i = 0; i <= 12; i++) { const t = i === 0 ? currentTheme() : prevThemeMeta(i); if (t.key === p.themeKey) return t; }
  return null;
}
function fmtCountdown(ms) {
  if (ms <= 0) return '';
  const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return (d ? d + ' д ' : '') + (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (ss < 10 ? '0' : '') + ss;
}
function tickCountdowns() {
  const els = document.querySelectorAll('[data-until]');
  for (let i = 0; i < els.length; i++) {
    const el = els[i], until = Number(el.getAttribute('data-until')) || 0;
    el.textContent = until > Date.now() ? 'до конца через ' + fmtCountdown(until - Date.now()) : (el.getAttribute('data-done') || 'завершено');
  }
}
setInterval(tickCountdowns, 1000);

/* ================= инициализация и демо-данные ================= */
function ensureExtrasData() {
  ['wishes', 'pools', 'barterItems', 'auctions', 'passports', 'whispers', 'giftWishes', 'themeVotes'].forEach(xarr);
  (state.users || []).forEach(u => { if (!u.flags || typeof u.flags !== 'object') u.flags = {}; });
  if (Backend.mode === 'demo' && !state.extrasSeed && state.users && state.users.length) {
    state.extrasSeed = 1;
    try { seedExtrasDemo(); } catch (e) { /* ignore */ }
    try { save(); } catch (e2) { /* ignore */ }
  }
  checkOwlFlag();
}
function checkOwlFlag() {
  const me = meUser(); if (!me) return;
  const key = 'owl_' + me.id + '_' + new Date().toDateString();
  if (ui._owlDone === key) return;
  ui._owlDone = key;
  const h = new Date().getHours();
  if (h >= 0 && h < 5 && !(me.flags && me.flags.owl)) setUserFlag('owl', true);
}
async function setUserFlag(key, loud) {
  const me = meUser(); if (!me) return;
  me.flags = me.flags || {};
  if (me.flags[key]) return;
  me.flags[key] = true;
  if (Backend.mode === 'supabase' && Backend.client) {
    try { const res = await Backend.client.from('profiles').update({ flags: me.flags }).eq('id', me.id); if (res.error) { me.flags[key] = false; return; } }
    catch (e) { me.flags[key] = false; return; }
  } else save();
  if (loud !== false) {
    const names = { owl: '«Сова»', pioneer: '«Пионер»' };
    toast('Секретное достижение открыто: ' + (names[key] || '«' + key + '»'));
    try { render(); } catch (e) { /* ignore */ }
  }
}

function seedExtrasDemo() {
  const now = Date.now(), H = 3600e3, D = 24 * H;
  const cur = currentTheme(), prev = prevThemeMeta(1);
  const setPost = (id, patch) => { const p = state.posts.find(x => x.id === id); if (p) Object.assign(p, patch); };
  setPost('p3', { beforeAfter: true });
  setPost('p2', { themeKey: cur.key }); setPost('p10', { themeKey: cur.key }); setPost('p5', { themeKey: cur.key }); setPost('p9', { themeKey: cur.key });
  setPost('p1', { themeKey: prev.key }); setPost('p4', { themeKey: prev.key });
  const prod = (id, patch) => { const p = state.products.find(x => x.id === id); if (p) Object.assign(p, patch); };
  prod('pr5', { secret: true });

  const votes = xarr('themeVotes');
  if (!votes.length) {
    votes.push(
      { id: 'tv1', themeKey: cur.key, postId: 'p2', userId: 'u_mira', at: now - 3 * H },
      { id: 'tv2', themeKey: cur.key, postId: 'p2', userId: 'u_lev', at: now - 2 * H },
      { id: 'tv3', themeKey: cur.key, postId: 'p10', userId: 'u_lev', at: now - 4 * H },
      { id: 'tv4', themeKey: cur.key, postId: 'p5', userId: 'u_dana', at: now - 5 * H },
      { id: 'tv5', themeKey: cur.key, postId: 'p9', userId: 'u_nika', at: now - 6 * H },
      { id: 'tv6', themeKey: prev.key, postId: 'p1', userId: 'u_mira', at: now - 7 * D },
      { id: 'tv7', themeKey: prev.key, postId: 'p1', userId: 'u_nika', at: now - 7 * D + H },
      { id: 'tv8', themeKey: prev.key, postId: 'p1', userId: 'u_timur', at: now - 7 * D + 2 * H },
      { id: 'tv9', themeKey: prev.key, postId: 'p4', userId: 'u_mira', at: now - 7 * D + 3 * H }
    );
  }
  if (!xarr('wishes').length) {
    state.wishes.push(
      { id: 'wsh1', userId: 'u_dana', title: 'Плакат для домашней выставки', desc: 'Хочу плакат про северное утро, тёплые тона, формат А2, чтобы повесить над столом.', budget: 4500, deadline: 'до конца января', status: 'open', at: now - 2 * D },
      { id: 'wsh2', userId: 'u_lev', title: 'Керамическая пепельница-камень', desc: 'Что-то тяжёлое и матовое, серый шамот, спокойная форма.', budget: 2000, deadline: '', status: 'open', at: now - 5 * H }
    );
  }
  if (!xarr('pools').length) {
    state.pools.push({ id: 'pl1', userId: 'u_timur', title: 'Серия кружек «Молочные»', desc: 'Соберём 5 участников — сделаю партию кружек 300 мл с молочной глазурью.', image: 'art:pr8:ceramic', price: 1400, target: 5, deadline: now + 2 * D, at: now - D, members: ['u_dana', 'u_sofia'] });
  }
  if (!xarr('barterItems').length) {
    state.barterItems.push(
      { id: 'bi1', userId: 'u_sofia', title: 'Серьги «Капля»', desc: 'Серебро 925 с розовым кварцем, почти не ношены.', image: 'art:pr3:jewel', want: 'Керамика: кружка или ваза', status: 'open', at: now - 2 * D, offers: [] },
      { id: 'bi2', userId: 'u_artem', title: 'Доска из дуба', desc: '42×24 см, масло-воск, новая.', image: 'art:pr6:wood', want: 'Плакат или постер', status: 'open', at: now - 3 * D, offers: [{ id: 'bo1', userId: 'u_nika', text: 'Предлагаю постер «Сад» (30 экз.)', status: 'pending', at: now - D }] }
    );
  }
  if (!xarr('auctions').length) {
    state.auctions.push({ id: 'au1', userId: 'u_nika', title: 'Постер «Тишина», 1 из 30', desc: 'Подписанный оттиск, бумага 250 г/м², 50×70 см.', image: 'art:pr5:poster', startPrice: 1500, step: 200, endsAt: now + 10 * H, at: now - 5 * H, bids: [{ id: 'ab1', userId: 'u_dana', amount: 1500, at: now - 4 * H }, { id: 'ab2', userId: 'u_lev', amount: 1700, at: now - 3 * H }] });
  }
  if (!xarr('passports').length) {
    state.passports.push({ id: 'ps1', number: 'BS-' + new Date().getFullYear() + '-0417', orderId: 'o1', authorId: 'u_mira', ownerId: 'u_dana', title: 'Иллюстрация для обложки', story: 'Обложка для сборника рассказов: этюд «Утро» и типографика. Первый экземпляр.', at: now - 8 * D });
  }
  if (!xarr('whispers').length) {
    state.whispers.push(
      { id: 'wh1', toUserId: 'u_mira', question: 'Откуда такая спокойная палитра? Ты сразу её видишь или подбираешь?', answer: 'Сначала смотрю на свет в комнате, потом подбираю три цвета и один громкий акцент.', at: now - 2 * D, answeredAt: now - 2 * D + 3 * H },
      { id: 'wh2', toUserId: 'u_mira', question: 'Какая работа далась сложнее всего?', answer: '', at: now - 5 * H, answeredAt: 0 }
    );
  }
  if (!xarr('giftWishes').length) {
    state.giftWishes.push({ id: 'gw1', userId: 'u_dana', productId: 'pr3', note: 'Давно хочу такие серьги!', at: now - 2 * D, pledges: [{ id: 'gp1', userId: 'u_mira', amount: 1000, at: now - D }, { id: 'gp2', userId: 'u_nika', amount: 500, at: now - 20 * H }] });
  }
  const o4 = state.orders.find(o => o.id === 'o4');
  if (o4 && !(o4.history || []).some(e => e.kind === 'chron')) {
    o4.history = o4.history || [];
    o4.history.push(
      { kind: 'chron', status: '', text: 'Начал обрабатывать дуб: распил, шлифовка 240 грит.', at: now - 2 * D + 2 * H },
      { kind: 'chron', status: '', text: 'Покрыл маслом-воском, сохнет.', at: now - 1 * D }
    );
  }
}
/* ================= лента: тропинка, тема недели, до/после ================= */
function trailBlockHTML() {
  const cur = ui.trailMood || 'any';
  const moods = [['any', 'Куда угодно'], ['light', 'Светлое'], ['dark', 'Тёмное'], ['quiet', 'Тихое']];
  return '<div class="card trail-card"><div class="trail-info"><strong>' + icon('compass') + 'Тропинка</strong>' +
    '<span class="small muted">Случайная работа из Bloom Studio — куда приведёт?</span></div>' +
    '<div class="chips trail-chips">' + moods.map(([v, l]) => '<button class="chip' + (cur === v ? ' active' : '') + '" type="button" data-action="trail-mood" data-mood="' + v + '" aria-pressed="' + (cur === v) + '">' + l + '</button>').join('') + '</div>' +
    '<button class="btn primary sm" type="button" data-action="trail-go">' + icon('arrow-right') + 'В путь</button></div>';
}
function homeThemeHTML() {
  const t = currentTheme();
  const entries = state.posts.filter(p => p.themeKey === t.key).length;
  const left = t.endsAt - Date.now();
  return '<div class="card theme-promo"><div class="tp-info"><strong>' + icon('sparkle') + 'Тема недели: «' + esc(t.title) + '»</strong>' +
    '<span class="small muted">' + esc(t.desc) + '</span></div>' +
    '<div class="tp-right"><span class="chip accent" data-until="' + t.endsAt + '" data-done="завершена">' + (left > 0 ? 'до конца через ' + fmtCountdown(left) : 'завершена') + '</span>' +
    '<button class="btn soft sm" type="button" data-nav="explore/themes">' + (entries ? entries + ' ' + plural(entries, ['работа', 'работы', 'работ']) : 'Участвовать') + '</button></div></div>';
}
function baSliderHTML(beforeRef, afterRef) {
  return '<div class="ba-slider" style="--pos:50%">' +
    '<img class="ba-img ba-after" src="' + imgSrc(afterRef) + '" alt="После">' +
    '<img class="ba-img ba-before" src="' + imgSrc(beforeRef) + '" alt="До">' +
    '<span class="ba-tag ba-tag-before">До</span><span class="ba-tag ba-tag-after">После</span>' +
    '<input class="ba-range" type="range" min="0" max="100" value="50" step="0.5" aria-label="Сравнить: до и после">' +
    '</div>';
}
function secretImgHTML(ref, title, id, small) {
  const rev = !!(ui.revealed && ui.revealed[id]);
  const cls = rev ? '' : ' secret-img';
  return '<img src="' + imgSrc(ref) + '" alt="' + esc(rev ? title : 'Секретный лот') + '"' + (cls ? ' class="secret-img"' : '') + '>' +
    (rev ? '' : '<span class="secret-badge">' + icon('bag') + 'Сюрприз</span>');
}
function isRevealed(id) { return !!(ui.revealed && ui.revealed[id]); }
function giftWishBtnHTML(p) {
  const me = meUser(); if (!me) return '';
  const w = (state.giftWishes || []).find(x => x.userId === me.id && x.productId === p.id);
  return w ? '<button class="btn ghost" type="button" data-action="wish-gift" data-id="' + p.id + '">' + icon('heart') + 'В пожеланиях</button>'
    : '<button class="btn ghost" type="button" data-action="wish-gift" data-id="' + p.id + '">' + icon('heart') + 'Хочу в подарок</button>';
}
function workStampHTML(u) {
  if (!u) return '';
  const issued = (state.passports || []).filter(x => x.authorId === u.id).length;
  return issued ? '<span class="chip accent">' + icon('award') + 'Клеймо автора · паспортов: ' + issued + '</span>' : '';
}

/* ================= обзор: тема недели ================= */
function themeVotesCount(key, postId) { return (state.themeVotes || []).filter(v => v.themeKey === key && v.postId === postId).length; }
function themeWinnerOf(key) {
  const votes = (state.themeVotes || []).filter(v => v.themeKey === key);
  const cnt = {}; votes.forEach(v => { cnt[v.postId] = (cnt[v.postId] || 0) + 1; });
  let topId = null, topN = 0;
  Object.keys(cnt).forEach(pid => { if (cnt[pid] > topN) { topN = cnt[pid]; topId = pid; } });
  const post = topId && state.posts.find(p => p.id === topId);
  return post ? { post: post, votes: topN } : null;
}
function exploreThemesHTML() {
  const me = viewer();
  const t = currentTheme();
  const entries = state.posts.filter(p => p.themeKey === t.key).sort((a, b) => themeVotesCount(t.key, b.id) - themeVotesCount(t.key, a.id));
  const mine = me.id ? (state.themeVotes || []).find(v => v.themeKey === t.key && v.userId === me.id) : null;
  let html = '<div class="card theme-hero"><div class="th-top"><span class="chip accent">' + icon('sparkle') + 'Тема недели</span>' +
    '<span class="chip accent" data-until="' + t.endsAt + '" data-done="завершена">' + (t.endsAt > Date.now() ? 'до конца через ' + fmtCountdown(t.endsAt - Date.now()) : 'завершена') + '</span></div>' +
    '<h2>«' + esc(t.title) + '»</h2><p class="sub">' + esc(t.desc) + ' Добавьте публикацию с этой темой — голосуйте за работы, у кого больше голосов к концу недели, получит достижение «Автор недели».</p>' +
    '<div class="form-actions">' + (me.id ? '<button class="btn primary sm" type="button" data-action="quick-create" data-tab="post">' + icon('plus') + 'Предложить работу</button>' : '<button class="btn primary sm" type="button" data-nav="auth">Войти, чтобы участвовать</button>') + '</div></div>';
  if (!entries.length) {
    html += emptyBlock('В теме пока нет работ', 'Опубликуйте работу с темой «' + t.title + '» — она появится здесь.');
  } else {
    html += '<div class="x-grid theme-grid">' + entries.map(p => {
      const u = userById(p.userId), votes = themeVotesCount(t.key, p.id), own = me.id === p.userId, voted = mine && mine.postId === p.id;
      const img = p.images && p.images[0];
      return '<article class="card x-card' + (voted ? ' voted' : '') + '">' +
        (img ? '<button class="x-img" type="button" data-action="open-post" data-id="' + p.id + '" aria-label="Открыть публикацию: ' + esc(p.text.slice(0, 40)) + '"><img src="' + imgSrc(img) + '" alt="' + esc(p.text.slice(0, 40)) + '"></button>' : '') +
        '<div class="x-top"><span class="chip accent">' + votes + ' ' + plural(votes, ['голос', 'голоса', 'голосов']) + '</span></div>' +
        '<h3>' + esc(u.name) + '</h3><p class="small clamp3">' + esc(p.text) + '</p>' +
        '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + '@' + esc(u.handle) + '</button>' +
          (own ? '<span class="small muted">Ваша работа</span>'
            : '<button class="btn ' + (voted ? 'primary' : 'soft') + ' sm" type="button" data-action="theme-vote" data-post="' + p.id + '">' + icon('heart') + (voted ? 'Ваш голос' : 'Голосовать') + '</button>') +
        '</div></article>';
    }).join('') + '</div>';
  }
  const past = [];
  for (let i = 1; i <= 4; i++) {
    const pm = prevThemeMeta(i);
    const win = themeWinnerOf(pm.key);
    if (win && state.posts.some(p => p.themeKey === pm.key)) past.push({ meta: pm, win: win });
  }
  if (past.length) {
    html += '<h3 class="section-title" style="margin-top:24px">Прошедшие недели</h3><div class="x-grid">' + past.map(x => {
      const u = userById(x.win.post.userId);
      return '<article class="card x-card past-theme"><div class="x-top"><span class="chip">«' + esc(x.meta.title) + '»</span><span class="chip accent">' + icon('award') + 'Автор недели</span></div>' +
        '<h3>' + esc(u.name) + '</h3><p class="small clamp3">' + esc(x.win.post.text) + '</p>' +
        '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + '@' + esc(u.handle) + '</button>' +
        '<button class="btn ghost sm" type="button" data-action="open-post" data-id="' + x.win.post.id + '">Открыть работу</button></div></article>';
    }).join('') + '</div>';
  }
  return html;
}

/* ================= магазин: новые вкладки ================= */
function extraShopTabHTML(tab) {
  if (tab === 'wishes') return wishesTabHTML();
  if (tab === 'pools') return poolsTabHTML();
  if (tab === 'barter') return barterTabHTML();
  if (tab === 'auctions') return auctionsTabHTML();
  return '';
}
function wishesTabHTML() {
  const me = viewer();
  const list = xarr('wishes').slice().sort((a, b) => b.at - a.at);
  const head = '<div class="x-head"><div><strong>Доска желаний</strong><span class="small muted">Опишите, что ищете, — авторы откликнутся и предложат решение.</span></div>' +
    (me.id ? '<button class="btn primary sm" type="button" data-action="open-wish">' + icon('plus') + 'Загадать желание</button>' : '<button class="btn ghost sm" type="button" data-nav="auth">Войти, чтобы загадать</button>') + '</div>';
  if (!list.length) return head + emptyBlock('Желаний пока нет', 'Загадайте первое — расскажите, какую вещь или работу ищете.');
  return head + '<div class="x-grid">' + list.map(w => {
    const u = userById(w.userId), own = me.id === w.userId;
    return '<article class="card x-card' + (w.status === 'closed' ? ' closed' : '') + '">' +
      '<div class="x-top"><span class="chip accent">' + icon('sparkle') + 'Хочу такое</span>' + (w.status === 'closed' ? '<span class="chip">Закрыто</span>' : '') + '</div>' +
      '<h3>' + esc(w.title) + '</h3><p class="small">' + esc(w.desc) + '</p>' +
      '<div class="x-meta"><span>' + (w.budget ? 'Бюджет: <b>' + money(w.budget) + '</b>' : 'Бюджет по договорённости') + '</span>' + (w.deadline ? '<span>Срок: ' + esc(w.deadline) + '</span>' : '') + '</div>' +
      '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + esc(u.name) + '</button>' +
        (own ? (w.status !== 'closed' ? '<button class="btn ghost sm" type="button" data-action="close-wish" data-id="' + w.id + '">Закрыть желание</button>' : '')
          : (w.status !== 'closed' ? '<button class="btn primary sm" type="button" data-action="wish-respond" data-id="' + w.id + '">' + icon('chat') + 'Откликнуться</button>' : '')) +
      '</div></article>';
  }).join('') + '</div>';
}
function poolsTabHTML() {
  const me = viewer();
  const list = xarr('pools').slice().sort((a, b) => b.at - a.at);
  const head = '<div class="x-head"><div><strong>Складчина</strong><span class="small muted">Соберём участников — автор запустит серию по цене ниже обычной.</span></div>' +
    (me.id ? '<button class="btn primary sm" type="button" data-action="open-pool">' + icon('plus') + 'Объявить складчину</button>' : '<button class="btn ghost sm" type="button" data-nav="auth">Войти, чтобы участвовать</button>') + '</div>';
  if (!list.length) return head + emptyBlock('Складчин пока нет', 'Автор объявляет набор — присоединяйтесь к первой.');
  return head + '<div class="x-grid">' + list.map(p => {
    const u = userById(p.userId), mem = p.members || [], own = me.id === p.userId, joined = mem.includes(me.id);
    const collected = mem.length >= p.target;
    const pct = Math.min(100, Math.round(mem.length / Math.max(1, p.target) * 100));
    const dl = p.deadline || 0;
    return '<article class="card x-card">' +
      (p.image ? '<div class="x-img"><img src="' + imgSrc(p.image) + '" alt="' + esc(p.title) + '"></div>' : '') +
      '<div class="x-top"><span class="chip accent">Складчина</span>' + (collected ? '<span class="chip">' + icon('check') + 'Собрано!</span>' : '') + '</div>' +
      '<h3>' + esc(p.title) + '</h3><p class="small">' + esc(p.desc) + '</p>' +
      '<div class="x-price">' + money(p.price) + ' <span class="small muted">с участника</span></div>' +
      '<div class="pool-progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.target + '" aria-valuenow="' + mem.length + '"><span style="width:' + pct + '%"></span></div>' +
      '<div class="x-meta"><span>Участников: <b>' + mem.length + ' из ' + p.target + '</b></span>' +
        (dl ? '<span data-until="' + dl + '" data-done="срок вышел">' + (dl > Date.now() ? 'до конца через ' + fmtCountdown(dl - Date.now()) : 'срок вышел') + '</span>' : '<span>без срока</span>') + '</div>' +
      '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + esc(u.name) + '</button>' +
        (own ? '<button class="btn ghost sm" type="button" data-action="pool-delete" data-id="' + p.id + '">' + icon('trash') + 'Удалить</button>'
          : '<button class="btn ' + (joined ? 'ghost' : 'primary') + ' sm" type="button" data-action="pool-join" data-id="' + p.id + '">' + (joined ? 'Выйти' : 'Участвовать') + '</button>') +
      '</div></article>';
  }).join('') + '</div>';
}
function barterTabHTML() {
  const me = viewer();
  const list = xarr('barterItems').slice().sort((a, b) => b.at - a.at);
  const head = '<div class="x-head"><div><strong>Обменный фонд</strong><span class="small muted">Поменяйте работу на другую — без денег, по договорённости.</span></div>' +
    (me.id ? '<button class="btn primary sm" type="button" data-action="open-barter-new">' + icon('plus') + 'Положить на обмен</button>' : '<button class="btn ghost sm" type="button" data-nav="auth">Войти, чтобы обменяться</button>') + '</div>';
  if (!list.length) return head + emptyBlock('Обменный фонд пуст', 'Положите работу, которую готовы поменять, и напишите, что хотите взамен.');
  return head + '<div class="x-grid">' + list.map(it => {
    const u = userById(it.userId), own = me.id === it.userId;
    const offers = it.offers || [];
    const offersHtml = offers.length ? '<div class="barter-offers">' + offers.map(o => {
      const ou = userById(o.userId);
      return '<div class="bo-row' + (o.status === 'accepted' ? ' acc' : o.status === 'declined' ? ' dec' : '') + '">' +
        '<span class="bo-who">' + avatar(ou, 26) + '<b>' + esc(ou.name) + '</b></span><span class="bo-text">' + esc(o.text) + '</span>' +
        (own && o.status === 'pending' && it.status === 'open'
          ? '<span class="bo-acts"><button class="btn primary sm" type="button" data-action="barter-accept" data-item="' + it.id + '" data-id="' + o.id + '">Принять</button><button class="btn ghost sm" type="button" data-action="barter-decline" data-item="' + it.id + '" data-id="' + o.id + '">Отклонить</button></span>'
          : '<span class="bo-status">' + (o.status === 'accepted' ? 'Обмен состоялся' : o.status === 'declined' ? 'Отклонено' : 'Ждёт ответа') + '</span>') +
        '</div>';
    }).join('') + '</div>' : '';
    return '<article class="card x-card' + (it.status === 'done' ? ' closed' : '') + '">' +
      (it.image ? '<div class="x-img"><img src="' + imgSrc(it.image) + '" alt="' + esc(it.title) + '"></div>' : '') +
      '<div class="x-top"><span class="chip accent">Бартер</span>' + (it.status === 'done' ? '<span class="chip">Обмен состоялся</span>' : '') + '</div>' +
      '<h3>' + esc(it.title) + '</h3><p class="small">' + esc(it.desc) + '</p>' +
      '<div class="x-meta"><span>Хочет взамен: <b>' + esc(it.want || 'что-нибудь интересное') + '</b></span></div>' + offersHtml +
      '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + esc(u.name) + '</button>' +
        (own ? '<button class="btn ghost sm" type="button" data-action="barter-delete" data-id="' + it.id + '">' + icon('trash') + 'Удалить</button>'
          : (it.status === 'open' ? '<button class="btn primary sm" type="button" data-action="barter-offer" data-id="' + it.id + '">Предложить обмен</button>' : '')) +
      '</div></article>';
  }).join('') + '</div>';
}
function auctionState(a) {
  const bids = (a.bids || []).slice().sort((x, y) => y.amount - x.amount);
  const top = bids[0] || null;
  return { bids: bids, top: top, current: top ? top.amount : a.startPrice, minNext: top ? top.amount + a.step : a.startPrice, ended: a.endsAt <= Date.now() };
}
function auctionsTabHTML() {
  const me = viewer();
  const list = xarr('auctions').slice().sort((a, b) => a.endsAt - b.endsAt);
  const head = '<div class="x-head"><div><strong>Аукцион на 24 часа</strong><span class="small muted">Редкая вещь, ставки в чате, таймер на карточке. Без онлайн-оплаты — договорённость с автором.</span></div>' +
    (me.id ? '<button class="btn primary sm" type="button" data-action="open-auction-new">' + icon('plus') + 'Выставить лот</button>' : '<button class="btn ghost sm" type="button" data-nav="auth">Войти, чтобы сделать ставку</button>') + '</div>';
  if (!list.length) return head + emptyBlock('Аукционов пока нет', 'Разыграйте редкую вещь за 24 часа — выставьте первый лот.');
  return head + '<div class="x-grid">' + list.map(a => {
    const u = userById(a.userId), own = me.id === a.userId, st = auctionState(a);
    const iAmTop = st.top && st.top.userId === me.id;
    let statusChip = '';
    if (st.ended) statusChip = st.top ? '<span class="chip accent">Победитель: ' + esc(userById(st.top.userId).name) + '</span>' : '<span class="chip">Без ставок</span>';
    else if (iAmTop) statusChip = '<span class="chip accent">' + icon('check') + 'Ваша ставка лидирует</span>';
    else statusChip = '<span class="chip accent" data-until="' + a.endsAt + '" data-done="завершён">' + (a.endsAt > Date.now() ? 'до конца через ' + fmtCountdown(a.endsAt - Date.now()) : 'завершён') + '</span>';
    return '<article class="card x-card' + (st.ended ? ' closed' : '') + '">' +
      (a.image ? '<div class="x-img"><img src="' + imgSrc(a.image) + '" alt="' + esc(a.title) + '"></div>' : '') +
      '<div class="x-top"><span class="chip accent">Аукцион</span>' + statusChip + '</div>' +
      '<h3>' + esc(a.title) + '</h3><p class="small">' + esc(a.desc) + '</p>' +
      '<div class="x-price">' + money(st.current) + ' <span class="small muted">' + (st.top ? 'текущая ставка' : 'стартовая цена') + '</span></div>' +
      '<div class="x-meta"><span>Шаг: <b>' + money(a.step) + '</b></span><span>Ставок: <b>' + st.bids.length + '</b></span>' +
      (st.top ? '<span>Лидер: <b>' + esc(userById(st.top.userId).name) + '</b></span>' : '') + '</div>' +
      '<div class="x-foot"><button class="who" type="button" data-nav="profile/' + u.id + '">' + avatar(u, 30) + esc(u.name) + '</button>' +
        (own ? '<button class="btn ghost sm" type="button" data-action="auction-delete" data-id="' + a.id + '">' + icon('trash') + 'Удалить</button>'
          : (!st.ended ? '<button class="btn primary sm" type="button" data-action="auction-bid" data-id="' + a.id + '">Сделать ставку</button>' : '')) +
      '</div></article>';
  }).join('') + '</div>';
}
/* ================= профиль: паспорта, шёпот, пожелания ================= */
function profilePassportsHTML(u) {
  const list = (state.passports || []).filter(x => x.ownerId === u.id || x.authorId === u.id).sort((a, b) => b.at - a.at);
  const head = '<div class="x-head"><div><strong>Паспорта изделий</strong><span class="small muted">Цифровые паспорта ручных вещей: номер, автор, история и хранитель.</span></div></div>';
  if (!list.length) return head + emptyBlock('Паспортов пока нет', 'Автор выдаёт паспорт после завершённого заказа — он появится здесь у покупателя и у автора.');
  return head + '<div class="x-grid">' + list.map(pp => {
    const au = userById(pp.authorId), ow = userById(pp.ownerId);
    return '<article class="card x-card passport-card"><div class="pp-head">' + icon('award') + '<strong>Паспорт изделия</strong><span class="pp-num">№ ' + esc(pp.number) + '</span></div>' +
      '<h3>' + esc(pp.title) + '</h3>' + (pp.story ? '<p class="small">' + esc(pp.story) + '</p>' : '') +
      '<div class="pp-foot"><span>' + icon('edit') + 'Автор: ' + esc(au.name) + '</span><span>' + icon('heart') + 'Хранитель: ' + esc(ow.name) + '</span></div>' +
      '<div class="pp-date small muted">Выдан ' + fmtDate(pp.at) + '</div></article>';
  }).join('') + '</div>';
}
function profileWhispersHTML(u) {
  const me = viewer();
  const own = !!me.id && me.id === u.id;
  const all = (state.whispers || []).filter(w => w.toUserId === u.id).sort((a, b) => (b.answeredAt || b.at) - (a.answeredAt || a.at));
  const answered = all.filter(w => w.answer);
  const pending = own ? all.filter(w => !w.answer) : [];
  let html = '<div class="x-head"><div><strong>Шёпот</strong><span class="small muted">Анонимные вопросы автору и его ответы. Имя спросившего не сохраняется.</span></div>' +
    (!own && me.id ? '<button class="btn primary sm" type="button" data-action="open-whisper" data-id="' + u.id + '">' + icon('chat') + 'Спросить анонимно</button>' : '') +
    (!own && !me.id ? '<button class="btn ghost sm" type="button" data-nav="auth">Войти, чтобы спросить</button>' : '') + '</div>';
  if (pending.length) {
    html += '<h4 class="section-title">Ждут ответа · ' + pending.length + '</h4>' + pending.map(w =>
      '<article class="card whisper-card"><p class="wh-q">' + icon('chat') + esc(w.question) + '</p>' +
      '<form class="whisper-answer" data-form="whisper-answer" data-id="' + w.id + '"><textarea id="wa-' + w.id + '" rows="1" placeholder="Ответить публично…" maxlength="500" aria-label="Ответ на анонимный вопрос"></textarea><button class="btn primary sm" type="submit">Ответить</button></form></article>'
    ).join('');
  }
  if (answered.length) {
    html += '<div class="whisper-list">' + answered.map(w =>
      '<article class="card whisper-card"><p class="wh-q">' + icon('help') + esc(w.question) + '</p><p class="wh-a">' + esc(w.answer) + '</p><time class="small muted">' + fmtDate(w.answeredAt || w.at) + '</time></article>'
    ).join('') + '</div>';
  } else if (!pending.length) html += emptyBlock('Пока тихо', own ? 'Вопросы появятся здесь — их можно задать только анонимно.' : 'Задайте первый анонимный вопрос автору.');
  return html;
}
function profileGiftsHTML(u) {
  const me = viewer();
  const own = !!me.id && me.id === u.id;
  const list = (state.giftWishes || []).filter(w => w.userId === u.id).sort((a, b) => b.at - a.at);
  const head = '<div class="x-head"><div><strong>Пожелания подарков</strong><span class="small muted">Что автор хотел бы получить в подарок. Друзья могут «скинуться» — это договорённость, не платёж.</span></div></div>';
  if (!list.length) return head + emptyBlock('Пожеланий пока нет', own ? 'Откройте любой товар в магазине и нажмите «Хочу в подарок».' : 'Автор ещё не добавил желания.');
  const cards = list.map(w => {
    const p = state.products.find(x => x.id === w.productId);
    if (!p) return '';
    const pledges = w.pledges || [];
    const sum = pledges.reduce((n, x) => n + x.amount, 0);
    const pct = p.price ? Math.min(100, Math.round(sum / p.price * 100)) : 0;
    const mine = me.id ? pledges.find(x => x.userId === me.id) : null;
    return '<article class="card x-card"><div class="x-top"><span class="chip accent">' + icon('heart') + 'В подарок</span></div>' +
      '<button class="x-img" type="button" data-action="open-product" data-id="' + p.id + '" aria-label="Открыть товар: ' + esc(p.title) + '"><img src="' + imgSrc(p.image) + '" alt="' + esc(p.title) + '"></button>' +
      '<h3>' + esc(p.title) + '</h3><div class="x-price">' + money(p.price) + '</div>' + (w.note ? '<p class="small">' + esc(w.note) + '</p>' : '') +
      '<div class="pool-progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.price + '" aria-valuenow="' + sum + '"><span style="width:' + pct + '%"></span></div>' +
      '<div class="x-meta"><span>Собрано: <b>' + money(sum) + '</b> из ' + money(p.price) + '</span><span>Участников: ' + pledges.length + '</span></div>' +
      (pledges.length ? '<div class="pledge-list">' + pledges.map(x => '<span class="chip">' + esc(userById(x.userId).name.split(' ')[0]) + ' — ' + money(x.amount) + '</span>').join('') + '</div>' : '') +
      '<div class="x-foot">' +
        (own ? '<button class="btn ghost sm" type="button" data-action="wish-gift-remove" data-id="' + w.id + '">' + icon('trash') + 'Убрать</button>'
             : (me.id ? '<button class="btn primary sm" type="button" data-action="open-pledge" data-id="' + w.id + '">' + icon('plus') + (mine ? 'Изменить вклад' : 'Скинуться') + '</button>' : '')) +
        '<button class="btn ghost sm" type="button" data-action="open-product" data-id="' + p.id + '">К товару</button>' +
      '</div></article>';
  }).join('');
  return head + (cards ? '<div class="x-grid">' + cards + '</div>' : emptyBlock('Товары пожеланий недоступны', 'Вещи из списка больше не продаются.'));
}

/* ================= заказы: хроника и паспорт ================= */
function orderChronicleHTML(o) {
  const me = viewer();
  const seller = o.sellerId === me.id;
  const chron = (o.history || []).filter(e => e.kind === 'chron');
  const pp = (state.passports || []).find(x => x.orderId === o.id);
  const canChron = seller && o.status !== 'declined' && o.status !== 'new';
  let html = '';
  if (chron.length || canChron) {
    html += '<div class="chron"><div class="chron-head"><strong>' + icon('layers') + 'Хроника мастерской</strong>' +
      (canChron ? '<button class="btn soft sm" type="button" data-action="open-chron" data-id="' + o.id + '">' + icon('plus') + 'Добавить запись</button>' : '') + '</div>';
    if (chron.length) {
      html += '<div class="chron-list">' + chron.map(e => '<div class="chron-row"><span class="chron-dot" aria-hidden="true"></span><div class="chron-body">' +
        (e.text ? '<p>' + esc(e.text) + '</p>' : '') +
        (e.image ? '<img class="chron-img" src="' + esc(e.image) + '" alt="Фото из мастерской">' : '') +
        (e.audio ? '<audio controls preload="metadata" src="' + esc(e.audio) + '"></audio>' : '') +
        '<time>' + fmtDate(e.at) + (e.audioDur ? ' · ' + fmtDur(e.audioDur) : '') + '</time></div></div>').join('') + '</div>';
    } else {
      html += '<p class="small muted">Автор ещё не добавил записей о процессе.</p>';
    }
    html += '</div>';
  }
  if (pp) {
    html += '<div class="passport-card"><div class="pp-head">' + icon('award') + '<strong>Паспорт изделия</strong><span class="pp-num">№ ' + esc(pp.number) + '</span></div>' +
      '<p class="small">' + esc(pp.title) + (pp.story ? ' — ' + esc(pp.story) : '') + '</p>' +
      '<div class="pp-foot"><span>Автор: ' + esc(userById(pp.authorId).name) + '</span><span>Хранитель: ' + esc(userById(pp.ownerId).name) + '</span></div></div>';
  } else if (seller && o.status === 'completed') {
    html += '<div class="order-actions"><button class="btn soft sm" type="button" data-action="open-passport" data-id="' + o.id + '">' + icon('award') + 'Выдать паспорт изделия</button><span class="small muted">Цифровой паспорт с историей — останется у покупателя.</span></div>';
  }
  return html;
}

/* ================= поля загрузки и модальные окна ================= */
function xuploadHTML(kind, label, sub) {
  const cur = (ui.ximg && ui.ximg[kind]) || null;
  return '<div class="field"><span class="lbl">' + esc(label) + '</span>' +
    '<label class="upload x-upload">' + icon('image') + '<strong>' + esc(sub || 'Добавьте фото') + '</strong><input class="sr" type="file" accept="image/*" data-xupload="' + kind + '" aria-label="' + esc(label) + '"></label>' +
    '<div id="ximg-' + kind + '" class="x-prev">' + (cur ? '<img src="' + cur + '" alt="Фото прикреплено" class="x-prev-img"><button type="button" class="icon-btn" data-action="x-drop-img" data-xkind="' + kind + '" aria-label="Убрать фото">' + icon('close') + '</button>' : '') + '</div></div>';
}
function extraModalHTML(m) {
  if (m.type === 'wish') {
    return modalHead('Загадать желание') + '<div class="modal-body"><form data-form="wish" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<div class="field"><label for="wsh-title">Что ищете<span class="req" aria-hidden="true">*</span></label><input id="wsh-title" type="text" maxlength="80" placeholder="Например, плакат для домашней выставки" autocomplete="off"></div>' +
      '<div class="field"><label for="wsh-desc">Описание</label><textarea id="wsh-desc" maxlength="600" placeholder="Как это должно выглядеть, размер, настроение…"></textarea></div>' +
      '<div class="form-row"><div class="field"><label for="wsh-budget">Бюджет, ₽</label><input id="wsh-budget" type="number" min="1" step="1" inputmode="numeric" placeholder="4500"></div>' +
      '<div class="field"><label for="wsh-deadline">Желаемый срок</label><input id="wsh-deadline" type="text" maxlength="40" placeholder="до конца января"></div></div>' +
      '<p class="form-error" id="wsh-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Опубликовать желание</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'pool') {
    return modalHead('Объявить складчину') + '<div class="modal-body"><form data-form="pool" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      xuploadHTML('pool', 'Фото', 'Добавьте фото будущей серии') +
      '<div class="field"><label for="pool-title">Название<span class="req" aria-hidden="true">*</span></label><input id="pool-title" type="text" maxlength="80" placeholder="Например, Серия кружек «Молочные»" autocomplete="off"></div>' +
      '<div class="field"><label for="pool-desc">Описание</label><textarea id="pool-desc" maxlength="600" placeholder="Что будет сделано, из чего, какого размера…"></textarea></div>' +
      '<div class="form-row"><div class="field"><label for="pool-price">Цена с участника, ₽<span class="req" aria-hidden="true">*</span></label><input id="pool-price" type="number" min="1" step="1" inputmode="numeric" placeholder="1400"></div>' +
      '<div class="field"><label for="pool-target">Нужно участников<span class="req" aria-hidden="true">*</span></label><input id="pool-target" type="number" min="2" max="100" step="1" inputmode="numeric" placeholder="5"></div></div>' +
      '<div class="field"><label for="pool-days">Срок сбора, дней</label><input id="pool-days" type="number" min="1" max="60" step="1" inputmode="numeric" value="7"></div>' +
      '<p class="form-error" id="pool-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Объявить</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'barter-new') {
    return modalHead('Положить на обмен') + '<div class="modal-body"><form data-form="barter-new" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      xuploadHTML('barter', 'Фото работы', 'Добавьте фото того, что меняете') +
      '<div class="field"><label for="bt-title">Что предлагаете<span class="req" aria-hidden="true">*</span></label><input id="bt-title" type="text" maxlength="80" placeholder="Например, Доска из дуба" autocomplete="off"></div>' +
      '<div class="field"><label for="bt-want">Что хотите взамен<span class="req" aria-hidden="true">*</span></label><input id="bt-want" type="text" maxlength="80" placeholder="Керамика, плакат, текстиль…"></div>' +
      '<div class="field"><label for="bt-desc">Описание</label><textarea id="bt-desc" maxlength="500" placeholder="Состояние, размер, история…"></textarea></div>' +
      '<p class="form-error" id="bt-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Опубликовать обмен</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'barter-offer') {
    const it = (state.barterItems || []).find(x => x.id === m.id);
    if (!it) return modalHead('Обмен') + '<div class="modal-body"><p class="muted">Лот не найден.</p></div>';
    const u = userById(it.userId);
    return modalHead('Предложить обмен') + '<div class="modal-body"><form data-form="barter-offer" data-id="' + it.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">Вы предлагаете обмен на «' + esc(it.title) + '» (' + esc(u.name) + '). Хочет взамен: ' + esc(it.want || 'что-нибудь интересное') + '.</p>' +
      '<div class="field"><label for="bo-text">Ваше предложение<span class="req" aria-hidden="true">*</span></label><textarea id="bo-text" maxlength="300" placeholder="Что вы даёте взамен: вещь, размер, состояние…"></textarea></div>' +
      '<p class="form-error" id="bo-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Отправить предложение</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'auction-new') {
    return modalHead('Выставить лот на аукцион') + '<div class="modal-body"><form data-form="auction-new" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      xuploadHTML('auction', 'Фото лота', 'Добавьте фото редкой вещи') +
      '<div class="field"><label for="auc-title">Название<span class="req" aria-hidden="true">*</span></label><input id="auc-title" type="text" maxlength="80" placeholder="Например, Постер «Тишина», 1 из 30" autocomplete="off"></div>' +
      '<div class="field"><label for="auc-desc">Описание</label><textarea id="auc-desc" maxlength="500" placeholder="Что за вещь, размеры, состояние…"></textarea></div>' +
      '<div class="form-row"><div class="field"><label for="auc-start">Стартовая цена, ₽<span class="req" aria-hidden="true">*</span></label><input id="auc-start" type="number" min="1" step="1" inputmode="numeric" placeholder="1500"></div>' +
      '<div class="field"><label for="auc-step">Шаг ставки, ₽</label><input id="auc-step" type="number" min="1" step="1" inputmode="numeric" value="200"></div></div>' +
      '<div class="field"><label for="auc-hours">Длительность</label><select id="auc-hours"><option value="6">6 часов</option><option value="12">12 часов</option><option value="24" selected>24 часа</option><option value="48">48 часов</option></select></div>' +
      '<p class="form-error" id="auc-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Запустить аукцион</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'auction-bid') {
    const a = (state.auctions || []).find(x => x.id === m.id);
    if (!a) return modalHead('Ставка') + '<div class="modal-body"><p class="muted">Лот не найден.</p></div>';
    const st = auctionState(a);
    return modalHead('Сделать ставку') + '<div class="modal-body"><form data-form="auction-bid" data-id="' + a.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">«' + esc(a.title) + '». Текущая ставка: <b>' + money(st.current) + '</b>' + (st.top ? ' (' + esc(userById(st.top.userId).name) + ')' : '') + '. Минимальная новая ставка: <b>' + money(st.minNext) + '</b>.</p>' +
      '<div class="field"><label for="bid-amount">Ваша ставка, ₽<span class="req" aria-hidden="true">*</span></label><input id="bid-amount" type="number" min="' + st.minNext + '" step="1" inputmode="numeric" value="' + st.minNext + '"></div>' +
      '<p class="form-error" id="bid-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Сделать ставку</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'chron') {
    const o = state.orders.find(x => x.id === m.id);
    if (!o) return modalHead('Хроника мастерской') + '<div class="modal-body"><p class="muted">Заказ не найден.</p></div>';
    const recOn = !!ui.rec;
    const voiceBlock = ui.voice
      ? '<div class="attach-chip voice-chip"><audio controls preload="metadata" src="' + esc(ui.voice.data) + '"></audio><span>Голосовое · ' + fmtDur(ui.voice.dur || 0) + '</span><button type="button" data-action="chron-voice-clear" aria-label="Убрать голосовое">' + icon('close') + '</button></div>'
      : (recOn ? '<div class="attach-chip rec-chip"><span class="rec-dot" aria-hidden="true"></span><span>Идёт запись…</span><button type="button" data-action="chron-record" aria-label="Остановить и прикрепить">' + icon('check') + '</button><button type="button" data-action="chron-rec-cancel" aria-label="Отменить запись">' + icon('close') + '</button></div>'
        : '<button class="btn ghost sm" type="button" data-action="chron-record">' + icon('mic') + 'Записать голосовое</button>');
    return modalHead('Хроника мастерской') + '<div class="modal-body"><form data-form="chron" data-id="' + o.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">Заказ «' + esc(o.title) + '». Покупатель увидит запись в карточке заказа.</p>' +
      '<div class="field"><label for="chron-text">Запись</label><textarea id="chron-text" maxlength="300" placeholder="Например: начал шлифовку, покрыл маслом…"></textarea></div>' +
      xuploadHTML('chron', 'Фото процесса', 'Добавьте кадр из мастерской') +
      '<div class="field"><span class="lbl">Голосовая заметка</span>' + voiceBlock + '</div>' +
      '<p class="form-error" id="chron-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Добавить в хронику</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'passport') {
    const o = state.orders.find(x => x.id === m.id);
    if (!o) return modalHead('Паспорт изделия') + '<div class="modal-body"><p class="muted">Заказ не найден.</p></div>';
    return modalHead('Паспорт изделия') + '<div class="modal-body"><form data-form="passport" data-id="' + o.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">«' + esc(o.title) + '». Номер паспорта присвоится автоматически, хранителем станет покупатель — ' + esc(userById(o.buyerId).name) + '.</p>' +
      '<div class="field"><label for="pp-story">История изделия</label><textarea id="pp-story" maxlength="400" placeholder="Материалы, техника, тираж, что-то важное о работе…"></textarea></div>' +
      '<p class="form-error" id="pp-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Выдать паспорт</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'whisper-ask') {
    const u = userById(m.id);
    return modalHead('Анонимный вопрос') + '<div class="modal-body"><form data-form="whisper" data-id="' + u.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">Вопрос уйдёт автору — ' + esc(u.name) + '. Ваше имя не сохраняется, покажетесь только если решите сами.</p>' +
      '<div class="field"><label for="wh-question">Вопрос<span class="req" aria-hidden="true">*</span></label><textarea id="wh-question" maxlength="500" placeholder="О чём хотите спросить?"></textarea></div>' +
      '<p class="form-error" id="wh-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Отправить анонимно</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'pledge') {
    const w = (state.giftWishes || []).find(x => x.id === m.id);
    if (!w) return modalHead('Скинуться на подарок') + '<div class="modal-body"><p class="muted">Пожелание не найдено.</p></div>';
    const p = state.products.find(x => x.id === w.productId);
    const pledges = w.pledges || [];
    const sum = pledges.reduce((n, x) => n + x.amount, 0);
    const mine = meUser() ? pledges.find(x => x.userId === meUser().id) : null;
    return modalHead('Скинуться на подарок') + '<div class="modal-body"><form data-form="pledge" data-id="' + w.id + '" novalidate style="display:flex;flex-direction:column;gap:14px">' +
      '<p class="small muted">' + (p ? esc(p.title) + ' · ' + money(p.price) : 'Товар') + '. Уже собрано: ' + money(sum) + '. Это договорённость, а не платёж — деньги вы передадите сами.</p>' +
      '<div class="field"><label for="pl-amount">Ваш вклад, ₽<span class="req" aria-hidden="true">*</span></label><input id="pl-amount" type="number" min="1" step="1" inputmode="numeric" value="' + (mine ? mine.amount : '') + '" placeholder="1000"></div>' +
      '<p class="form-error" id="pl-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Подтвердить вклад</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div></form></div>';
  }
  if (m.type === 'photo') {
    return modalHead('Фото') + '<div class="modal-body"><div class="photo-view"><img src="' + esc(m.src) + '" alt="Фото из переписки"></div>' +
      '<div class="form-actions"><button class="btn primary" type="button" data-action="save-photo">' + icon('bookmark') + 'Сохранить себе</button>' +
      '<button class="btn ghost" type="button" data-action="open-photo-tab">Открыть в новой вкладке</button>' +
      '<button class="btn ghost" type="button" data-action="close-modal">Закрыть</button></div></div>';
  }
  return '';
}
/* ================= операции с данными (демо и Supabase) ================= */
async function dbThemeVote(postId) {
  const me = meUser(); if (!me) { needAuth('Войдите, чтобы голосовать.'); return; }
  const t = currentTheme();
  const p = state.posts.find(x => x.id === postId); if (!p) return;
  if (p.userId === me.id) { toast('За свою работу голосовать нельзя.'); return; }
  const votes = xarr('themeVotes');
  const mine = votes.find(v => v.themeKey === t.key && v.userId === me.id);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = (mine && mine.postId === postId)
      ? await c.from('theme_votes').delete().eq('theme_key', t.key).eq('user_id', me.id)
      : await c.from('theme_votes').upsert({ theme_key: t.key, post_id: postId, user_id: me.id }, { onConflict: 'theme_key,user_id' });
    if (res.error) { toast('Не удалось сохранить голос: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
    toast(mine && mine.postId === postId ? 'Голос отозван.' : 'Голос за работу учтён.');
    return;
  }
  if (mine && mine.postId === postId) { state.themeVotes = votes.filter(v => v !== mine); toast('Голос отозван.'); }
  else if (mine) { mine.postId = postId; mine.at = Date.now(); toast('Голос перенесён на другую работу.'); }
  else { votes.push({ id: uid('tv'), themeKey: t.key, postId: postId, userId: me.id, at: Date.now() }); toast('Голос за работу учтён.'); }
  save(); render();
}

async function dbCreateWish(d) {
  const me = meUser(); if (!me) return;
  const first = xarr('wishes').length === 0;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('wishes').insert({ user_id: me.id, title: d.title, description: d.desc, budget: d.budget || null, deadline: d.deadline || null });
    if (res.error) throw new Error(translateDbError(res.error));
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    xarr('wishes').unshift({ id: uid('wsh'), userId: me.id, title: d.title, desc: d.desc, budget: d.budget || 0, deadline: d.deadline || '', status: 'open', at: Date.now() });
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Желание опубликовано на доске.');
  if (first) setUserFlag('pioneer', true);
}
async function dbCloseWish(id) {
  const me = meUser(); const w = xarr('wishes').find(x => x.id === id); if (!me || !w || w.userId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('wishes').update({ status: 'closed' }).eq('id', id);
    if (res.error) { toast('Не удалось закрыть желание: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
  } else { w.status = 'closed'; save(); render(); }
  toast('Желание закрыто.');
}

async function dbCreatePool(d) {
  const me = meUser(); if (!me) return;
  const first = xarr('pools').length === 0;
  let image = d.image || null;
  if (Backend.mode === 'supabase') {
    if (image) image = await uploadImage(image, 'pools');
    const deadline = new Date(Date.now() + (d.days || 7) * 86400e3).toISOString();
    const res = await Backend.client.from('pools').insert({ user_id: me.id, title: d.title, description: d.desc, image_url: image, price: d.price, target: d.target, deadline: deadline });
    if (res.error) throw new Error(translateDbError(res.error));
    ui.modal = null; ui.ximg = {}; renderModal(); await Backend.refresh();
  } else {
    state.pools.unshift({ id: uid('pl'), userId: me.id, title: d.title, desc: d.desc, image: image, price: d.price, target: d.target, deadline: Date.now() + (d.days || 7) * 86400e3, at: Date.now(), members: [] });
    ui.modal = null; ui.ximg = {}; renderModal(); save(); render();
  }
  toast('Складчина объявлена.');
  if (first) setUserFlag('pioneer', true);
}
async function dbPoolToggle(id) {
  const me = meUser(); if (!me) return;
  const p = xarr('pools').find(x => x.id === id); if (!p) return;
  p.members = p.members || [];
  const joined = p.members.includes(me.id);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = joined ? await c.from('pool_members').delete().eq('pool_id', id).eq('user_id', me.id)
      : await c.from('pool_members').insert({ pool_id: id, user_id: me.id });
    if (res.error) { toast('Не удалось изменить участие: ' + translateDbError(res.error)); return; }
    if (!joined) Backend.notify(p.userId, 'orders', 'участвует в вашей складчине «' + p.title + '».', 'shop/pools');
    await Backend.refresh();
    toast(joined ? 'Вы вышли из складчины.' : 'Вы участвуете в складчине.');
    return;
  }
  if (joined) { p.members = p.members.filter(x => x !== me.id); toast('Вы вышли из складчины.'); }
  else { p.members.push(me.id); notify(p.userId, 'orders', me.id, 'участвует в вашей складчине «' + p.title + '».', 'shop/pools'); toast(p.members.length >= p.target ? 'Вы участвуете! Складчина собрана — автор запустит серию.' : 'Вы участвуете в складчине.'); }
  save(); render();
}
async function dbPoolDelete(id) {
  const me = meUser(); const p = xarr('pools').find(x => x.id === id); if (!me || !p || p.userId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('pools').delete().eq('id', id);
    if (res.error) { toast('Не удалось удалить: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
  } else { state.pools = state.pools.filter(x => x.id !== id); save(); render(); }
  toast('Складчина удалена.');
}

async function dbCreateBarter(d) {
  const me = meUser(); if (!me) return;
  const first = xarr('barterItems').length === 0;
  let image = d.image || null;
  if (Backend.mode === 'supabase') {
    if (image) image = await uploadImage(image, 'barter');
    const res = await Backend.client.from('barter_items').insert({ user_id: me.id, title: d.title, description: d.desc, want: d.want, image_url: image });
    if (res.error) throw new Error(translateDbError(res.error));
    ui.modal = null; ui.ximg = {}; renderModal(); await Backend.refresh();
  } else {
    state.barterItems.unshift({ id: uid('bi'), userId: me.id, title: d.title, desc: d.desc, want: d.want, image: image, status: 'open', at: Date.now(), offers: [] });
    ui.modal = null; ui.ximg = {}; renderModal(); save(); render();
  }
  toast('Работа добавлена в обменный фонд.');
  if (first) setUserFlag('pioneer', true);
}
async function dbBarterOffer(itemId, text) {
  const me = meUser(); const it = xarr('barterItems').find(x => x.id === itemId); if (!me || !it) return;
  if (it.userId === me.id) { toast('Это ваш обмен — дождитесь предложений.'); return; }
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('barter_offers').insert({ item_id: itemId, user_id: me.id, text: text }).select().single();
    if (res.error) throw new Error(translateDbError(res.error));
    Backend.notify(it.userId, 'orders', 'предложил обмен на «' + it.title + '».', 'shop/barter');
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    it.offers = it.offers || [];
    it.offers.push({ id: uid('bo'), userId: me.id, text: text, status: 'pending', at: Date.now() });
    notify(it.userId, 'orders', me.id, 'предложил обмен на «' + it.title + '».', 'shop/barter');
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Предложение обмена отправлено.');
}
async function dbBarterRespond(itemId, offerId, status) {
  const me = meUser(); const it = xarr('barterItems').find(x => x.id === itemId); if (!me || !it || it.userId !== me.id) return;
  const offer = (it.offers || []).find(o => o.id === offerId); if (!offer) return;
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    if (status === 'accepted') {
      const r1 = await c.from('barter_items').update({ status: 'done' }).eq('id', itemId);
      const r2 = await c.from('barter_offers').update({ status: 'accepted' }).eq('id', offerId);
      const r3 = await c.from('barter_offers').update({ status: 'declined' }).eq('item_id', itemId).neq('id', offerId).eq('status', 'pending');
      if (r1.error || r2.error) { toast('Не удалось принять обмен: ' + translateDbError(r1.error || r2.error)); return; }
      Backend.notify(offer.userId, 'orders', 'принял ваш обмен на «' + it.title + '»!', 'shop/barter');
    } else {
      const r = await c.from('barter_offers').update({ status: 'declined' }).eq('id', offerId);
      if (r.error) { toast('Не удалось отклонить: ' + translateDbError(r.error)); return; }
      Backend.notify(offer.userId, 'orders', 'отклонил обмен на «' + it.title + '».', 'shop/barter');
    }
    await Backend.refresh();
    toast(status === 'accepted' ? 'Обмен состоялся — договоритесь о передаче в сообщениях.' : 'Предложение отклонено.');
    return;
  }
  if (status === 'accepted') {
    it.status = 'done';
    (it.offers || []).forEach(o => { if (o.id === offerId) o.status = 'accepted'; else if (o.status === 'pending') o.status = 'declined'; });
    notify(offer.userId, 'orders', me.id, 'принял ваш обмен на «' + it.title + '»!', 'shop/barter');
    toast('Обмен состоялся — договоритесь о передаче в сообщениях.');
  } else {
    offer.status = 'declined';
    notify(offer.userId, 'orders', me.id, 'отклонил обмен на «' + it.title + '».', 'shop/barter');
    toast('Предложение отклонено.');
  }
  save(); render();
}
async function dbBarterDelete(id) {
  const me = meUser(); const it = xarr('barterItems').find(x => x.id === id); if (!me || !it || it.userId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('barter_items').delete().eq('id', id);
    if (res.error) { toast('Не удалось удалить: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
  } else { state.barterItems = state.barterItems.filter(x => x.id !== id); save(); render(); }
  toast('Лот убран из обмена.');
}

async function dbCreateAuction(d) {
  const me = meUser(); if (!me) return;
  const first = xarr('auctions').length === 0;
  let image = d.image || null;
  const endsAt = Date.now() + (d.hours || 24) * 3600e3;
  if (Backend.mode === 'supabase') {
    if (image) image = await uploadImage(image, 'auctions');
    const res = await Backend.client.from('auctions').insert({ user_id: me.id, title: d.title, description: d.desc, image_url: image, start_price: d.startPrice, step: d.step, ends_at: new Date(endsAt).toISOString() });
    if (res.error) throw new Error(translateDbError(res.error));
    ui.modal = null; ui.ximg = {}; renderModal(); await Backend.refresh();
  } else {
    state.auctions.unshift({ id: uid('au'), userId: me.id, title: d.title, desc: d.desc, image: image, startPrice: d.startPrice, step: d.step, endsAt: endsAt, at: Date.now(), bids: [] });
    ui.modal = null; ui.ximg = {}; renderModal(); save(); render();
  }
  toast('Аукцион запущен.');
  if (first) setUserFlag('pioneer', true);
}
async function dbAuctionBid(id, amount) {
  const me = meUser(); if (!me) return;
  const a = xarr('auctions').find(x => x.id === id); if (!a) return;
  if (a.userId === me.id) { toast('На свой лот ставку не сделать.'); return; }
  const st = auctionState(a);
  if (st.ended) { toast('Аукцион уже завершён.'); return; }
  if (!amount || amount < st.minNext) { toast('Минимальная ставка — ' + money(st.minNext) + '.'); return; }
  if (st.top && st.top.userId === me.id) { toast('Вы уже лидируете — можно поднять ставку.'); }
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('auction_bids').insert({ auction_id: id, user_id: me.id, amount: amount });
    if (res.error) throw new Error(translateDbError(res.error));
    if (st.top && st.top.userId !== me.id) Backend.notify(st.top.userId, 'orders', 'перебил вашу ставку в аукционе «' + a.title + '».', 'shop/auctions');
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    a.bids = a.bids || [];
    const prevTop = st.top && st.top.userId !== me.id ? st.top.userId : null;
    a.bids.push({ id: uid('ab'), userId: me.id, amount: amount, at: Date.now() });
    if (prevTop) notify(prevTop, 'orders', me.id, 'перебил вашу ставку в аукционе «' + a.title + '».', 'shop/auctions');
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Ставка принята: ' + money(amount) + '.');
}
async function dbAuctionDelete(id) {
  const me = meUser(); const a = xarr('auctions').find(x => x.id === id); if (!me || !a || a.userId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('auctions').delete().eq('id', id);
    if (res.error) { toast('Не удалось удалить: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
  } else { state.auctions = state.auctions.filter(x => x.id !== id); save(); render(); }
  toast('Аукцион удалён.');
}

async function dbAddChron(orderId, d) {
  const me = meUser(); const o = state.orders.find(x => x.id === orderId); if (!me || !o) return;
  if (o.sellerId !== me.id) { toast('Хронику ведёт автор заказа.'); return; }
  if (Backend.mode === 'supabase') {
    let image_url = null, audio_url = null;
    if (d.image) image_url = await uploadImage(d.image, 'orders');
    if (d.voice && d.voice.data) audio_url = await uploadVoice(d.voice.data, 'voice');
    const res = await Backend.client.from('order_events').insert({ order_id: orderId, status: '', kind: 'chron', text: d.text || '', image_url: image_url, audio_url: audio_url, audio_dur: d.voice ? Math.round(d.voice.dur || 0) : null, user_id: me.id });
    if (res.error) throw new Error(translateDbError(res.error));
    Backend.notify(o.buyerId, 'orders', 'добавил запись в хронику заказа «' + o.title + '».', 'shop/orders');
    ui.modal = null; ui.voice = null; ui.ximg = {}; renderModal(); await Backend.refresh();
  } else {
    o.history = o.history || [];
    o.history.push({ kind: 'chron', status: '', text: d.text || '', image: d.image || null, audio: d.voice ? d.voice.data : null, audioDur: d.voice ? (d.voice.dur || 0) : 0, at: Date.now() });
    notify(o.buyerId, 'orders', me.id, 'добавил запись в хронику заказа «' + o.title + '».', 'shop/orders');
    ui.modal = null; ui.voice = null; ui.ximg = {}; renderModal(); save(); render();
  }
  toast('Запись добавлена в хронику мастерской.');
}

function genPassportNumber() {
  const y = new Date().getFullYear();
  for (let i = 0; i < 30; i++) {
    const n = 'BS-' + y + '-' + String(Math.floor(1000 + Math.random() * 9000));
    if (!(state.passports || []).some(p => p.number === n)) return n;
  }
  return 'BS-' + y + '-' + Date.now().toString().slice(-6);
}
async function dbIssuePassport(orderId, story) {
  const me = meUser(); const o = state.orders.find(x => x.id === orderId); if (!me || !o) return;
  if (o.sellerId !== me.id) { toast('Паспорт выдаёт автор заказа.'); return; }
  if (o.status !== 'completed') { toast('Паспорт можно выдать только после завершённого заказа.'); return; }
  if ((state.passports || []).some(x => x.orderId === orderId)) { toast('Паспорт по этому заказу уже выдан.'); return; }
  const number = genPassportNumber();
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('passports').insert({ number: number, order_id: orderId, author_id: me.id, owner_id: o.buyerId, title: o.title, story: story });
    if (res.error) throw new Error(translateDbError(res.error));
    Backend.notify(o.buyerId, 'orders', 'выдал паспорт изделия на «' + o.title + '» (№ ' + number + ').', 'shop/orders');
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    xarr('passports').unshift({ id: uid('ps'), number: number, orderId: orderId, authorId: me.id, ownerId: o.buyerId, title: o.title, story: story, at: Date.now() });
    notify(o.buyerId, 'orders', me.id, 'выдал паспорт изделия на «' + o.title + '» (№ ' + number + ').', 'shop/orders');
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Паспорт изделия № ' + number + ' выдан.');
}

async function dbAskWhisper(toUserId, question) {
  const me = meUser(); if (!me) return;
  const target = userById(toUserId);
  if (!target || !target.id) { toast('Автор не найден.'); return; }
  if (toUserId === me.id) { toast('Задать вопрос самому себе нельзя.'); return; }
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = await c.from('whispers').insert({ to_user_id: toUserId, question: question });
    if (res.error) throw new Error(translateDbError(res.error));
    try { await c.from('notifications').insert({ user_id: toUserId, actor_id: null, type: 'messages', text: 'получил(а) анонимный вопрос в «Шёпоте».', link: 'profile/' + toUserId + '/whispers' }); } catch (e) { /* ignore */ }
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    xarr('whispers').unshift({ id: uid('wh'), toUserId: toUserId, question: question, answer: '', at: Date.now(), answeredAt: 0 });
    state.notifications.unshift({ id: uid('n'), userId: toUserId, type: 'messages', actorId: null, text: 'получил(а) анонимный вопрос в «Шёпоте».', at: Date.now(), read: false, link: 'profile/' + toUserId + '/whispers' });
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Вопрос отправлен анонимно.');
}
async function dbAnswerWhisper(id, answer) {
  const me = meUser(); const w = xarr('whispers').find(x => x.id === id); if (!me || !w || w.toUserId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('whispers').update({ answer: answer, answered_at: new Date().toISOString() }).eq('id', id);
    if (res.error) throw new Error(translateDbError(res.error));
    await Backend.refresh();
  } else { w.answer = answer; w.answeredAt = Date.now(); save(); render(); }
  toast('Ответ опубликован в «Шёпоте».');
}

async function dbGiftWishToggle(productId) {
  const me = meUser(); if (!me) return;
  const p = state.products.find(x => x.id === productId); if (!p) return;
  const list = xarr('giftWishes');
  const mine = list.find(w => w.userId === me.id && w.productId === productId);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = mine ? await c.from('gift_wishes').delete().eq('id', mine.id)
      : await c.from('gift_wishes').insert({ user_id: me.id, product_id: productId, note: '' });
    if (res.error) { toast('Не удалось сохранить пожелание: ' + translateDbError(res.error)); return; }
    if (!mine) Backend.notify(p.userId, 'likes', 'добавил ваш товар «' + p.title + '» в пожелания подарков.', 'profile/' + me.id + '/gifts');
    await Backend.refresh();
    toast(mine ? 'Товар убран из ваших пожеланий.' : 'Товар добавлен в пожелания подарков.');
    return;
  }
  if (mine) { state.giftWishes = list.filter(w => w !== mine); toast('Товар убран из ваших пожеланий.'); }
  else if (p.userId === me.id) { toast('Это ваш товар — пожелание для себя не нужно.'); return; }
  else {
    state.giftWishes.unshift({ id: uid('gw'), userId: me.id, productId: productId, note: '', at: Date.now(), pledges: [] });
    notify(p.userId, 'likes', me.id, 'добавил ваш товар «' + p.title + '» в пожелания подарков.', 'profile/' + me.id + '/gifts');
    toast('Товар добавлен в пожелания подарков.');
  }
  save(); render();
}
async function dbGiftWishRemove(wishId) {
  const me = meUser(); const w = xarr('giftWishes').find(x => x.id === wishId); if (!me || !w || w.userId !== me.id) return;
  if (Backend.mode === 'supabase') {
    const res = await Backend.client.from('gift_wishes').delete().eq('id', wishId);
    if (res.error) { toast('Не удалось убрать: ' + translateDbError(res.error)); return; }
    await Backend.refresh();
  } else { state.giftWishes = state.giftWishes.filter(x => x !== w); save(); render(); }
  toast('Пожелание убрано.');
}
async function dbPledge(wishId, amount) {
  const me = meUser(); const w = xarr('giftWishes').find(x => x.id === wishId); if (!me || !w) return;
  if (w.userId === me.id) { toast('Это ваше пожелание — скинуться могут друзья.'); return; }
  const p = state.products.find(x => x.id === w.productId);
  w.pledges = w.pledges || [];
  const mine = w.pledges.find(x => x.userId === me.id);
  if (Backend.mode === 'supabase') {
    const c = Backend.client;
    const res = mine ? await c.from('gift_pledges').update({ amount: amount }).eq('id', mine.id)
      : await c.from('gift_pledges').insert({ wish_id: wishId, user_id: me.id, amount: amount });
    if (res.error) throw new Error(translateDbError(res.error));
    Backend.notify(w.userId, 'orders', 'скинулся(ась) на «' + (p ? p.title : 'подарок') + '»: ' + money(amount) + '.', 'profile/' + w.userId + '/gifts');
    ui.modal = null; renderModal(); await Backend.refresh();
  } else {
    if (mine) mine.amount = amount;
    else w.pledges.push({ id: uid('gp'), userId: me.id, amount: amount, at: Date.now() });
    notify(w.userId, 'orders', me.id, 'скинулся(ась) на «' + (p ? p.title : 'подарок') + '»: ' + money(amount) + '.', 'profile/' + w.userId + '/gifts');
    ui.modal = null; renderModal(); save(); render();
  }
  toast('Вклад учтён: ' + money(amount) + '.');
}
/* ================= тропинка и действия ================= */
function trailGo() {
  const mood = ui.trailMood || 'any';
  const cats = { light: ['Иллюстрация', 'Керамика', 'Handmade'], dark: ['Фотография', 'Графика'], quiet: ['Одежда', 'Украшения', 'Живопись', 'Дизайн'] }[mood];
  let pool = state.posts.filter(p => p.visibility !== 'private');
  if (cats) { const f = pool.filter(p => cats.indexOf(p.category) !== -1); if (f.length) pool = f; }
  if (!pool.length) { toast('Пока некуда идти — в ленте нет публикаций.'); return; }
  const p = pool[Math.floor(Math.random() * pool.length)];
  ui.modal = { type: 'post', id: p.id, label: 'Публикация' };
  renderModal();
}

Object.assign(ACTIONS, {
  'trail-mood'(el) { ui.trailMood = el.dataset.mood || 'any'; render(); },
  'trail-go'() { trailGo(); },
  'theme-vote'(el) { return dbThemeVote(el.dataset.post); },
  'reveal-secret'(el) { ui.revealed = ui.revealed || {}; ui.revealed[el.dataset.id] = 1; render(); },
  'open-wish'() { if (!needAuth('Войдите, чтобы загадать желание.')) return; ui.ximg = {}; openModal({ type: 'wish', label: 'Желание' }); },
  'close-wish'(el) { return dbCloseWish(el.dataset.id); },
  'wish-respond'(el) {
    const w = xarr('wishes').find(x => x.id === el.dataset.id); if (!w) return;
    if (!needAuth('Войдите, чтобы откликнуться.')) return;
    openChatWith(w.userId, 'Откликаюсь на желание «' + w.title + '»: ');
  },
  'open-pool'() { if (!needAuth('Войдите, чтобы объявить складчину.')) return; ui.ximg = {}; openModal({ type: 'pool', label: 'Складчина' }); },
  'pool-join'(el) { return dbPoolToggle(el.dataset.id); },
  'pool-delete'(el) { return dbPoolDelete(el.dataset.id); },
  'open-barter-new'() { if (!needAuth('Войдите, чтобы открыть обмен.')) return; ui.ximg = {}; openModal({ type: 'barter-new', label: 'Бартер' }); },
  'barter-offer'(el) { if (!needAuth('Войдите, чтобы предложить обмен.')) return; openModal({ type: 'barter-offer', id: el.dataset.id, label: 'Обмен' }); },
  'barter-accept'(el) { return dbBarterRespond(el.dataset.item, el.dataset.id, 'accepted'); },
  'barter-decline'(el) { return dbBarterRespond(el.dataset.item, el.dataset.id, 'declined'); },
  'barter-delete'(el) { return dbBarterDelete(el.dataset.id); },
  'open-auction-new'() { if (!needAuth('Войдите, чтобы провести аукцион.')) return; ui.ximg = {}; openModal({ type: 'auction-new', label: 'Аукцион' }); },
  'auction-bid'(el) { if (!needAuth('Войдите, чтобы сделать ставку.')) return; openModal({ type: 'auction-bid', id: el.dataset.id, label: 'Ставка' }); },
  'auction-delete'(el) { return dbAuctionDelete(el.dataset.id); },
  'open-chron'(el) { if (!needAuth('Войдите, чтобы вести хронику.')) return; ui.ximg = {}; ui.voice = null; openModal({ type: 'chron', id: el.dataset.id, label: 'Хроника мастерской' }); },
  'chron-record'() { if (ui.rec) stopVoiceRec(false); else startVoiceRec(); },
  'chron-rec-cancel'() { if (ui.rec) stopVoiceRec(true); ui.rec = null; renderModal(); },
  'chron-voice-clear'() { ui.voice = null; renderModal(); },
  'open-passport'(el) { if (!needAuth('Войдите, чтобы выдать паспорт.')) return; openModal({ type: 'passport', id: el.dataset.id, label: 'Паспорт изделия' }); },
  'open-whisper'(el) { if (!needAuth('Войдите, чтобы задать вопрос.')) return; openModal({ type: 'whisper-ask', id: el.dataset.id, label: 'Шёпот' }); },
  'wish-gift'(el) { return dbGiftWishToggle(el.dataset.id); },
  'wish-gift-remove'(el) { return dbGiftWishRemove(el.dataset.id); },
  'open-pledge'(el) { if (!needAuth('Войдите, чтобы скинуться.')) return; openModal({ type: 'pledge', id: el.dataset.id, label: 'Подарок' }); },
  'x-drop-img'(el) { if (ui.ximg) delete ui.ximg[el.dataset.xkind]; const box = document.getElementById('ximg-' + el.dataset.xkind); if (box) box.innerHTML = ''; },
  'open-photo'(el) {
    const t = (state.threads || []).find(x => x.id === el.dataset.thread);
    const msg = t && t.messages.find(x => x.id === el.dataset.id);
    if (!msg || !msg.image) return;
    openModal({ type: 'photo', src: msg.image, label: 'Фото' });
  },
  async 'save-photo'() {
    const m = ui.modal; if (!m || !m.src) return;
    const src = m.src;
    const name = 'bloom-photo-' + Date.now() + '.jpg';
    try {
      let url = src;
      if (!/^data:/i.test(src)) {
        const res = await fetch(src);
        if (!res.ok) throw new Error('fetch');
        url = URL.createObjectURL(await res.blob());
      }
      const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      if (url !== src) setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 4000);
      toast('Фото сохраняется.');
    } catch (e) {
      window.open(src, '_blank', 'noopener');
      toast('Открыли фото в новой вкладке — сохраните через меню браузера.');
    }
  },
  'open-photo-tab'() { if (ui.modal && ui.modal.src) window.open(ui.modal.src, '_blank', 'noopener'); }
});

/* ================= отправка новых форм ================= */
const EXTRA_FORMS = ['wish', 'pool', 'barter-new', 'barter-offer', 'auction-new', 'auction-bid', 'chron', 'passport', 'whisper', 'whisper-answer', 'pledge'];
function xFail(id, msg) { const e = document.getElementById(id); if (e) { e.textContent = msg; e.classList.add('show'); } return true; }

async function handleExtraSubmit(kind, f) {
  if (EXTRA_FORMS.indexOf(kind) === -1) return false;
  const me = meUser();
  const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
  const ids = kind === 'whisper-answer' ? null : null;

  if (kind === 'whisper-answer') {
    if (!me) { needAuth('Войдите, чтобы ответить.'); return true; }
    const answer = val('wa-' + f.dataset.id);
    if (answer.length < 2) { toast('Напишите ответ.'); return true; }
    const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try { await dbAnswerWhisper(f.dataset.id, answer.slice(0, 500)); }
    catch (e) { if (btn) btn.disabled = false; toast('Не удалось ответить: ' + ((e && e.message) || e)); }
    return true;
  }
  if (!me) { needAuth('Войдите, чтобы продолжить.'); return true; }

  if (kind === 'wish') {
    const title = val('wsh-title'); if (!title) return xFail('wsh-error', 'Напишите, что ищете.');
    const budget = parseInt(val('wsh-budget'), 10) || 0;
    try { await dbCreateWish({ title: title.slice(0, 80), desc: val('wsh-desc').slice(0, 600), budget: budget, deadline: val('wsh-deadline').slice(0, 40) }); }
    catch (e) { return xFail('wsh-error', (e && e.message) || 'Не удалось опубликовать желание.'); }
    return true;
  }
  if (kind === 'pool') {
    const title = val('pool-title'); if (!title) return xFail('pool-error', 'Укажите название.');
    const price = parseInt(val('pool-price'), 10), target = parseInt(val('pool-target'), 10), days = parseInt(val('pool-days'), 10) || 7;
    if (!price || price < 1) return xFail('pool-error', 'Укажите цену с участника больше нуля.');
    if (!target || target < 2) return xFail('pool-error', 'Нужно минимум 2 участника.');
    try { await dbCreatePool({ title: title.slice(0, 80), desc: val('pool-desc').slice(0, 600), price: price, target: Math.min(100, target), days: Math.max(1, Math.min(60, days)), image: (ui.ximg && ui.ximg.pool) || null }); }
    catch (e) { return xFail('pool-error', (e && e.message) || 'Не удалось объявить складчину.'); }
    return true;
  }
  if (kind === 'barter-new') {
    const title = val('bt-title'), want = val('bt-want');
    if (!title) return xFail('bt-error', 'Укажите, что предлагаете.');
    if (!want) return xFail('bt-error', 'Напишите, что хотите взамен.');
    try { await dbCreateBarter({ title: title.slice(0, 80), want: want.slice(0, 80), desc: val('bt-desc').slice(0, 500), image: (ui.ximg && ui.ximg.barter) || null }); }
    catch (e) { return xFail('bt-error', (e && e.message) || 'Не удалось добавить лот.'); }
    return true;
  }
  if (kind === 'barter-offer') {
    const text = val('bo-text'); if (text.length < 3) return xFail('bo-error', 'Опишите, что предлагаете взамен.');
    try { await dbBarterOffer(f.dataset.id, text.slice(0, 300)); }
    catch (e) { return xFail('bo-error', (e && e.message) || 'Не удалось отправить предложение.'); }
    return true;
  }
  if (kind === 'auction-new') {
    const title = val('auc-title'); if (!title) return xFail('auc-error', 'Укажите название лота.');
    const startPrice = parseInt(val('auc-start'), 10), step = parseInt(val('auc-step'), 10) || 100, hours = parseInt(val('auc-hours'), 10) || 24;
    if (!startPrice || startPrice < 1) return xFail('auc-error', 'Укажите стартовую цену больше нуля.');
    if (step < 1) return xFail('auc-error', 'Шаг ставки должен быть больше нуля.');
    try { await dbCreateAuction({ title: title.slice(0, 80), desc: val('auc-desc').slice(0, 500), startPrice: startPrice, step: step, hours: hours, image: (ui.ximg && ui.ximg.auction) || null }); }
    catch (e) { return xFail('auc-error', (e && e.message) || 'Не удалось запустить аукцион.'); }
    return true;
  }
  if (kind === 'auction-bid') {
    const amount = parseInt(val('bid-amount'), 10);
    if (!amount || amount < 1) return xFail('bid-error', 'Укажите сумму ставки.');
    try { await dbAuctionBid(f.dataset.id, amount); }
    catch (e) { return xFail('bid-error', (e && e.message) || 'Не удалось сделать ставку.'); }
    return true;
  }
  if (kind === 'chron') {
    if (ui.rec && typeof stopVoiceRec === 'function') stopVoiceRec(true);
    const text = val('chron-text'), image = (ui.ximg && ui.ximg.chron) || null, voice = ui.voice ? { data: ui.voice.data, dur: ui.voice.dur || 0 } : null;
    if (!text && !image && !voice) return xFail('chron-error', 'Добавьте запись, фото или голосовую заметку.');
    try { await dbAddChron(f.dataset.id, { text: text.slice(0, 300), image: image, voice: voice }); }
    catch (e) { return xFail('chron-error', (e && e.message) || 'Не удалось добавить запись.'); }
    return true;
  }
  if (kind === 'passport') {
    try { await dbIssuePassport(f.dataset.id, val('pp-story').slice(0, 400)); }
    catch (e) { return xFail('pp-error', (e && e.message) || 'Не удалось выдать паспорт.'); }
    return true;
  }
  if (kind === 'whisper') {
    const q = val('wh-question'); if (q.length < 3) return xFail('wh-error', 'Напишите вопрос — хотя бы пару слов.');
    try { await dbAskWhisper(f.dataset.id, q.slice(0, 500)); }
    catch (e) { return xFail('wh-error', (e && e.message) || 'Не удалось отправить вопрос.'); }
    return true;
  }
  if (kind === 'pledge') {
    const amount = parseInt(val('pl-amount'), 10);
    if (!amount || amount < 1) return xFail('pl-error', 'Укажите сумму вклада больше нуля.');
    try { await dbPledge(f.dataset.id, amount); }
    catch (e) { return xFail('pl-error', (e && e.message) || 'Не удалось сохранить вклад.'); }
    return true;
  }
  return true;
}

/* ================= загрузка фото в новых формах, слайдер, голос ================= */
document.addEventListener('change', async function (e) {
  const inp = e.target && e.target.closest ? e.target.closest('input[data-xupload]') : null;
  if (!inp) return;
  const file = inp.files && inp.files[0]; if (!file) return;
  const kind = inp.dataset.xupload;
  const data = await compressImage(file, 1100, 0.82);
  if (!data) { toast('Не удалось прочитать изображение.'); return; }
  ui.ximg = ui.ximg || {}; ui.ximg[kind] = data;
  const prev = document.getElementById('ximg-' + kind);
  if (prev) prev.innerHTML = '<img src="' + data + '" alt="Фото прикреплено" class="x-prev-img"><button type="button" class="icon-btn" data-action="x-drop-img" data-xkind="' + kind + '" aria-label="Убрать фото">' + icon('close') + '</button>';
});

document.addEventListener('input', function (e) {
  const r = e.target;
  if (r && r.classList && r.classList.contains('ba-range')) {
    const wrap = r.closest('.ba-slider');
    if (wrap) wrap.style.setProperty('--pos', r.value + '%');
  }
});

function onVoiceReady() {
  if (ui.modal && ui.modal.type === 'chron') {
    try { renderModal(); } catch (e) { /* ignore */ }
  }
}

try { ensureExtrasData(); } catch (e) { /* ignore */ }




