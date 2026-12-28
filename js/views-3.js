/* Bloom Studio — views part 3: profile, notifications, modals */
'use strict';

function profileView() {
  const me = viewer();
  if (state.currentUserId && Backend.mode === 'supabase' && !state.users.length) {
    return '<div class="container"><div class="card" style="padding:44px 24px;text-align:center"><strong>Загружаем профиль…</strong><p class="small muted" style="margin-top:6px">Секунду, догружаем данные из облака.</p></div></div>';
  }
  const uidp = (ui.param && state.users.some(u => u.id === ui.param)) ? ui.param : (me.id || (state.users[0] && state.users[0].id) || '');
  const u = userById(uidp), own = !!me.id && u.id === me.id;
  if (ui.profileFor !== u.id) { ui.profileFor = u.id; ui.profileTab = null; }
  const rawTab = ui.profileTab || null;
  const tab = (rawTab && (own || ['saved', 'stats'].indexOf(rawTab) === -1)) ? rawTab : (own ? 'posts' : 'portfolio');
  const posts = state.posts.filter(p => p.userId === u.id).sort((a, b) => b.at - a.at);
  const works = state.works.filter(w => w.userId === u.id).sort((a, b) => b.at - a.at);
  const prods = state.products.filter(p => p.userId === u.id);
  const servs = state.services.filter(s => s.userId === u.id);
  const revs = state.reviews.filter(r => r.sellerId === u.id).sort((a, b) => b.at - a.at);
  const rating = avgRating(u.id);

  const tabs = [
    ['posts', 'Публикации', posts.length],
    ['portfolio', 'Портфолио', works.length],
    ['shop', 'Товары и услуги', prods.length + servs.length],
    ['reviews', 'Отзывы', revs.length],
    ['awards', 'Достижения', achievementsCount(u)],
    ['passports', 'Паспорта', (state.passports || []).filter(x => x.ownerId === u.id || x.authorId === u.id).length],
    ['whispers', 'Шёпот', (state.whispers || []).filter(x => x.toUserId === u.id && x.answer).length],
    ['gifts', 'Пожелания', (state.giftWishes || []).filter(x => x.userId === u.id).length]
  ];
  if (own) {
    tabs.push(['saved', 'Сохранённое', state.posts.filter(p => (me.saved || []).indexOf(p.id) !== -1).length]);
    tabs.push(['stats', 'Статистика', null]);
  }
  let body = '';
  if (tab === 'portfolio') body = profilePortfolioHTML(u, works, own);
  else if (tab === 'shop') body = profileShopHTML(u, prods, servs, own);
  else if (tab === 'reviews') body = profileReviewsHTML(u, revs, rating);
  else if (tab === 'awards') body = profileAwardsHTML(u);
  else if (tab === 'passports' && typeof profilePassportsHTML === 'function') body = profilePassportsHTML(u);
  else if (tab === 'whispers' && typeof profileWhispersHTML === 'function') body = profileWhispersHTML(u);
  else if (tab === 'gifts' && typeof profileGiftsHTML === 'function') body = profileGiftsHTML(u);
  else if (tab === 'stats') body = profileStatsHTML(u);
  else if (tab === 'saved') body = profileSavedHTML(u);
  else body = profilePostsHTML(u, posts, own);

  const actions = own
    ? '<button class="btn ghost" type="button" data-action="open-edit-profile">' + icon('edit') + 'Редактировать профиль</button>' +
      '<button class="btn soft" type="button" data-action="open-add-work">' + icon('plus') + 'Работа в портфолио</button>'
    : followBtn(u) + '<button class="btn ghost" type="button" data-action="msg-about" data-kind="user" data-id="' + u.id + '">' + icon('chat') + 'Сообщение</button>' +
      '<button class="btn ghost" type="button" data-action="open-report" data-kind="user" data-id="' + u.id + '" aria-label="Пожаловаться на пользователя" title="Пожаловаться">' + icon('flag') + '</button>';

  const coverSrc = u.cover ? imgSrc(u.cover) : artUri('cover:' + u.id, 'abstract');
  const coverIsVideo = u.cover && isVideoRef(u.cover);
  const coverHTML = '<div class="cover' + (u.cover ? ' has-custom' : '') + '">' +
    (coverIsVideo
      ? '<video class="cover-video" src="' + esc(coverSrc) + '" autoplay muted loop playsinline aria-label="Обложка профиля: ' + esc(u.name) + '"></video>'
      : '<img src="' + esc(coverSrc) + '" alt="Обложка профиля: ' + esc(u.name) + '">') +
    (own ? '<div class="cover-actions">' +
      '<label class="btn sm cover-btn" title="Сменить обложку: фото или видео">' + icon('camera') + 'Сменить обложку<input class="sr" type="file" accept="image/*,video/*" data-upload="cover" aria-label="Загрузить обложку профиля (фото или видео)"></label>' +
      (u.cover ? '<button class="btn sm cover-btn" type="button" data-action="remove-cover" aria-label="Убрать обложку" title="Убрать обложку">' + icon('trash') + '</button>' : '') +
    '</div>' : '') +
  '</div>';
  const status = getProfileStatus(u.id);
  const statusHTML = status
    ? '<div class="profile-status" style="background:' + esc(status.bg || 'linear-gradient(135deg,#5b7cfa,#a35bfa)') + '" title="Статус профиля"><span>' + esc(status.text) + '</span>' +
      (own ? '<button type="button" data-action="open-status" aria-label="Изменить статус" title="Изменить статус">' + icon('edit') + '</button>' : '') + '</div>'
    : (own ? '<button class="profile-status add" type="button" data-action="open-status">' + icon('plus') + 'Добавить статус</button>' : '');

  return '' +
    '<div class="container">' +
      '<div class="profile">' +
        '<div class="card profile-head">' +
          coverHTML +
            '<div class="profile-main">' +
            '<div class="profile-id">' + avatar(u, 96) +
              '<div class="pi-text"><h1>' + esc(u.name) + '</h1><div class="handle">@' + esc(u.handle) + (own ? ' · это вы' : '') + '</div>' + statusHTML + '</div>' +
              '<div class="profile-actions">' + actions + '</div>' +
            '</div>' +
            (u.bio ? '<p class="profile-bio">' + esc(u.bio) + '</p>' : '') +
            (u.dirs && u.dirs.length ? '<div class="profile-dirs">' + u.dirs.map(d => '<span class="chip accent">' + esc(d) + '</span>').join('') + '</div>' : '') +
            (u.links && u.links.length ? '<div class="profile-links">' + u.links.map(l => '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + icon('link') + esc(l.label || l.url) + '</a>').join('') + '</div>' : '') +
            '<div class="stats">' +
              '<div class="stat"><b>' + posts.length + '</b><span>' + plural(posts.length, ['публикация', 'публикации', 'публикаций']) + '</span></div>' +
              '<button class="stat stat-link" type="button" data-action="open-follows" data-kind="followers" data-id="' + u.id + '" aria-label="Показать подписчиков"><b>' + followersCount(u.id) + '</b><span>подписчиков</span></button>' +
              '<button class="stat stat-link" type="button" data-action="open-follows" data-kind="following" data-id="' + u.id + '" aria-label="Показать подписки"><b>' + (u.following || []).length + '</b><span>подписок</span></button>' +
              '<div class="stat"><b>' + (revs.length ? rating.toFixed(1) : '—') + '</b><span>рейтинг</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="profile-tabs" role="tablist" aria-label="Разделы профиля">' + tabs.map(([v, l, n]) =>
          '<button class="ptab' + (tab === v ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (tab === v) + '" data-action="profile-tab" data-tab="' + v + '">' + l + (n != null ? ' <span class="cnt">' + n + '</span>' : '') + '</button>'
        ).join('') + '</div>' +
        '<div class="profile-content">' + body + '</div>' +
      '</div>' +
    '</div>';
}

function profilePostsHTML(u, posts, own) {
  if (!posts.length) {
    return '<div class="empty"><strong>Публикаций пока нет</strong>' + (own ? 'Поделитесь первой работой — она появится в ленте и здесь.' : 'Автор ещё не публиковал работы в ленту.') +
      (own ? '<br><button class="btn primary sm" type="button" data-action="quick-create" data-tab="post">Создать публикацию</button>' : '') + '</div>';
  }
  return '<div class="posts-grid">' + posts.map(p => {
    const img = p.images && p.images[0];
    if (img) {
      return '<button class="pg-item" type="button" data-action="open-post" data-id="' + p.id + '" aria-label="Открыть публикацию: ' + esc(p.text.slice(0, 50)) + '">' +
        '<img src="' + imgSrc(img) + '" alt="' + esc(p.text.slice(0, 60)) + '"><span class="pg-like">' + icon('heart') + p.likes.length + '</span></button>';
    }
    return '<button class="pg-item textonly" type="button" data-action="open-post" data-id="' + p.id + '">' + esc(p.text.slice(0, 120)) + '</button>';
  }).join('') + '</div>';
}

function profilePortfolioHTML(u, works, own) {
  const head = '<div class="explore-bar" style="margin-bottom:4px"><p class="small muted">Коллекции работ автора. Нажмите на работу, чтобы открыть её в большом размере.</p>' +
    (own ? '<button class="btn ghost sm" type="button" data-action="open-add-work">' + icon('plus') + 'Добавить работу</button>' : '') + '</div>';
  if (!works.length) {
    return head + '<div class="empty"><strong>Портфолио пока пустое</strong>' + (own ? 'Добавьте лучшие работы в коллекции — их увидят заказчики.' : 'Автор ещё не добавил работы в портфолио.') + '</div>';
  }
  const groups = new Map();
  works.forEach(w => { const k = w.collection || 'Без коллекции'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w); });
  let html = head + '<div class="collections">';
  groups.forEach((list, name) => {
    html += '<section class="collection"><h3>' + esc(name) + ' <span>' + list.length + '</span></h3><div class="works-grid">' + list.map(w =>
      '<button class="work-tile" type="button" data-action="open-work" data-id="' + w.id + '" aria-label="Открыть работу: ' + esc(w.title) + '"><span class="wt-img"><img src="' + imgSrc(w.image) + '" alt="' + esc(w.title) + '"></span><strong>' + esc(w.title) + '</strong><span>' + esc(w.category || '') + ' · ' + w.likes + ' отметок</span></button>'
    ).join('') + '</div></section>';
  });
  return html + '</div>';
}

function profileShopHTML(u, prods, servs, own) {
  if (!prods.length && !servs.length) {
    return '<div class="empty"><strong>Витрина пока пустая</strong>' + (own ? 'Выставьте товар или предложите услугу — покупатели увидят их в магазине.' : 'Автор ещё не открыл продажи.') +
      (own ? '<br><button class="btn primary sm" type="button" data-action="quick-create" data-tab="product">Выставить товар</button>' : '') + '</div>';
  }
  let html = '';
  if (prods.length) html += '<div class="section-title">Товары · ' + prods.length + '</div><div class="prod-grid">' + prods.map(productCardHTML).join('') + '</div>';
  if (servs.length) html += '<div class="section-title" style="margin-top:' + (prods.length ? '26px' : '0') + '">Услуги · ' + servs.length + '</div><div class="prod-grid">' + servs.map(serviceCardHTML).join('') + '</div>';
  return html;
}

function profileReviewsHTML(u, revs, rating) {
  if (!revs.length) {
    return '<div class="empty"><strong>Отзывов пока нет</strong>Отзывы появляются только после завершённых заказов — оставить его можно в разделе «Мои заказы».</div>';
  }
  return '<div class="card rating-summary"><span class="big">' + rating.toFixed(1) + '</span><div class="rs-text">' + starsHTML(rating, 'lg') + '<span>на основе ' + revs.length + ' ' + plural(revs.length, ['отзыва', 'отзывов', 'отзывов']) + '</span></div>' +
    '<span class="rs-note">Отзывы оставляют только покупатели завершённых заказов.</span></div>' +
    '<div class="review-list">' + revs.map(r => {
      const b = userById(r.buyerId);
      return '<article class="card review"><div class="review-top">' + avatar(b, 38) + '<div class="who"><strong>' + esc(b.name) + '</strong><span>' + fmtDate(r.at) + '</span></div>' + starsHTML(r.rating) + '</div><p>' + esc(r.text) + '</p></article>';
    }).join('') + '</div>';
}
function profileAwardsHTML(u) {
  const all = achievementsFor(u);
  const list = all.filter(a => !a.hidden || a.got);
  const got = all.filter(a => a.got).length;
  return '<div class="awards-head"><p class="small muted">Открыто ' + got + ' из ' + all.length + '. Достижения открываются автоматически за активность: публикации, работы, тема недели, заказы, отзывы и общение. Среди наград есть секретные — они появляются, когда открыты.</p></div>' +
    '<div class="awards-grid">' + list.map(a =>
      '<div class="award' + (a.got ? ' got' : '') + '">' +
        '<span class="award-ic">' + icon(a.icon) + '</span>' +
        '<div class="award-text"><strong>' + esc(a.title) + '</strong><span>' + esc(a.desc) + '</span></div>' +
        (a.got ? '<span class="award-mark">' + icon('check') + '</span>' : '') +
      '</div>'
    ).join('') + '</div>';
}

function plural(n, forms) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return forms[0];
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
  return forms[2];
}

function profileStatsHTML(u) {
  const myPosts = state.posts.filter(p => p.userId === u.id);
  const myWorks = state.works.filter(w => w.userId === u.id);
  const myProducts = state.products.filter(p => p.userId === u.id);
  const myServices = state.services.filter(s => s.userId === u.id);
  const sellerOrders = state.orders.filter(o => o.sellerId === u.id);
  const completed = sellerOrders.filter(o => o.status === 'completed');
  const revenue = completed.reduce((s, o) => s + (o.price || 0), 0);
  const likesOnPosts = myPosts.reduce((s, p) => s + p.likes.length, 0);
  const likesOnWorks = myWorks.reduce((s, w) => s + (w.likes || 0), 0);
  const commentsGot = myPosts.reduce((s, p) => s + p.comments.length, 0);
  const revs = state.reviews.filter(r => r.sellerId === u.id);
  const rating = avgRating(u.id);

  const kpis = [
    ['Подписчики', String(followersCount(u.id)), false],
    ['Лайки публикаций', String(likesOnPosts), true],
    ['Отметки работ', String(likesOnWorks), false],
    ['Комментарии', String(commentsGot), false],
    ['Заказы (продавец)', String(sellerOrders.length), true],
    ['Завершённые заказы', String(completed.length), false],
    ['Выручка по завершённым', money(revenue), false],
    ['Публикации / работы', myPosts.length + ' / ' + myWorks.length, false],
    ['Товары / услуги', myProducts.length + ' / ' + myServices.length, false],
    ['Рейтинг', revs.length ? rating.toFixed(1) + ' · ' + revs.length + ' ' + plural(revs.length, ['отзыв', 'отзыва', 'отзывов']) : '—', false]
  ];
  const kpiHtml = '<div class="kpi-grid">' + kpis.map(([label, val, accent]) =>
    '<div class="kpi' + (accent ? ' accent' : '') + '"><b>' + esc(val) + '</b><span>' + esc(label) + '</span></div>'
  ).join('') + '</div>';

  const barsData = myPosts.map(p => ({ p: p, n: p.likes.length })).sort((a, b) => b.n - a.n).slice(0, 6);
  const maxLikes = Math.max(1, ...barsData.map(b => b.n));
  const bars = (barsData.length && likesOnPosts > 0)
    ? '<div class="bars">' + barsData.map(b => {
        const title = (b.p.text || '').trim() || 'Без подписи';
        return '<div class="bar-row"><span class="bar-label">' + esc(title.slice(0, 60)) + '</span><span class="bar-val">' + b.n + '</span><span class="bar-track"><span class="bar-fill" style="width:' + Math.max(4, Math.round(b.n / maxLikes * 100)) + '%"></span></span></div>';
      }).join('') + '</div>'
    : '<p class="small muted">Пока нет отметок «Нравится» — статистика появится, когда аудитория начнёт реагировать на работы.</p>';

  const statusOrder = ['new', 'accepted', 'done', 'completed', 'declined'];
  const byStatus = statusOrder.map(st => ({ st: st, n: sellerOrders.filter(o => o.status === st).length })).filter(x => x.n);
  const ordersBlock = byStatus.length
    ? '<div class="status-breakdown">' + byStatus.map(x => '<span class="status st-' + x.st + '">' + STATUS_LABEL[x.st] + ' · ' + x.n + '</span>').join('') + '</div>'
    : '<p class="small muted">Заказов у вас пока нет. Они появятся, когда покупатели оформят заказ в магазине.</p>';

  const topWorks = myWorks.slice().sort((a, b) => (b.likes || 0) - (a.likes || 0)).filter(w => w.likes > 0).slice(0, 5);
  const maxW = Math.max(1, topWorks.length ? topWorks[0].likes : 1);
  const worksBlock = topWorks.length
    ? '<div class="bars">' + topWorks.map(w => '<div class="bar-row"><span class="bar-label">' + esc(w.title) + '</span><span class="bar-val">' + w.likes + '</span><span class="bar-track"><span class="bar-fill" style="width:' + Math.max(4, Math.round(w.likes / maxW * 100)) + '%"></span></span></div>').join('') + '</div>'
    : '<p class="small muted">Работы с отметками появятся здесь.</p>';

  return '<div class="section-title">Статистика автора</div>' + kpiHtml +
    '<div class="card stats-block"><h3>Лайки по публикациям</h3>' + bars + '</div>' +
    '<div class="card stats-block"><h3>Заказы по статусам</h3>' + ordersBlock + '</div>' +
    '<div class="card stats-block"><h3>Популярные работы в портфолио</h3>' + worksBlock + '</div>' +
    '<p class="small muted" style="margin-top:12px">Счётчики считаются по вашим публикациям, работам, заказам и отзывам. Выручка — сумма завершённых заказов; оплата происходит напрямую между покупателем и продавцом.</p>';
}

function reportModalHTML(m) {
  const reasons = ['Спам или реклама', 'Оскорбления или травля', 'Мошенничество', 'Нарушение авторских прав', 'Контент для взрослых', 'Другое'];
  const titles = { post: 'публикацию', work: 'работу', product: 'товар', service: 'услугу', user: 'пользователя' };
  return modalHead('Жалоба на ' + (titles[m.kind] || 'материал')) +
    '<div class="modal-body">' +
      '<form data-form="report" data-kind="' + esc(m.kind) + '" data-id="' + esc(m.id) + '" novalidate style="display:flex;flex-direction:column;gap:16px">' +
        '<p class="small muted">Расскажите, что не так. Жалобу увидит модерация; автору не сообщается, кто её отправил.</p>' +
        '<div class="field"><span class="lbl">Причина</span><div class="report-reasons" role="radiogroup" aria-label="Причина жалобы">' +
          reasons.map((r, i) => '<label class="radio-row"><input type="radio" name="reason" value="' + esc(r) + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(r) + '</span></label>').join('') +
        '</div></div>' +
        '<div class="field"><label for="report-comment">Комментарий (необязательно)</label><textarea id="report-comment" maxlength="500" placeholder="Что именно нарушает правила?"></textarea></div>' +
        '<p class="form-error" id="report-error" role="alert"></p>' +
        '<div class="form-actions"><button class="btn primary" type="submit">Отправить жалобу</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
      '</form>' +
    '</div>';
}

/* ---------- notifications ---------- */
const NOTIF_ICON = { follows: 'user', likes: 'heart', comments: 'comment', messages: 'chat', orders: 'bag', reviews: 'star', system: 'sparkle' };
function notificationsView() {
  const me = viewer();
  const list = state.notifications.filter(n => n.userId === me.id).sort((a, b) => b.at - a.at);
  const un = list.filter(n => !n.read).length;
  const items = list.length ? list.map(n => {
    const actor = n.actorId ? state.users.find(u => u.id === n.actorId) : null;
    const text = (actor ? '<b>' + esc(actor.name) + '</b> ' : '') + esc(n.text);
    return '<button class="notif' + (n.read ? '' : ' unread') + '" type="button" data-action="notif-open" data-id="' + n.id + '">' +
      '<span class="n-ic">' + icon(NOTIF_ICON[n.type] || 'bell') + '</span><span class="n-text">' + text + '</span><time>' + timeAgo(n.at) + '</time></button>';
  }).join('') : '<div class="empty"><strong>Уведомлений пока нет</strong>Здесь появятся новые подписчики, отметки, комментарии, сообщения и обновления заказов.</div>';

  const settingsRows = [['follows', 'Новые подписчики'], ['likes', 'Отметки «Нравится»'], ['comments', 'Комментарии и ответы'], ['messages', 'Новые сообщения'], ['orders', 'Обновления заказов'], ['reviews', 'Новые отзывы']];
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Уведомления</h1><p class="sub">' + (un ? 'Новых: ' + un + '. ' : '') + 'Всё важное о ваших работах, заказах и сообщениях.</p></div>' +
      (un ? '<button class="btn ghost" type="button" data-action="notif-read-all">' + icon('check') + 'Прочитать все</button>' : '') + '</div>' +
      '<div class="notif-list">' + items + '</div>' +
      '<div class="card settings-card"><h2>Настройки уведомлений</h2>' +
        settingsRows.map(([k, l]) => '<div class="set-row"><span>' + l + '</span><label class="switch"><input type="checkbox" data-setting="notif.' + k + '" ' + (notifAllowed(k) ? 'checked' : '') + ' aria-label="' + l + '"><span class="track"></span></label></div>').join('') +
        '<div class="set-row"><span>Отправленные жалобы</span><span class="small muted">' + (state.reports || []).filter(r => r.userId === me.id).length + '</span></div>' +
        '<div class="set-row" style="border-top:1px solid var(--border);padding-top:12px;margin-top:6px"><span class="small muted">' + (Backend.mode === 'demo' ? 'Демо-режим: данные хранятся только в этом браузере.' : 'Данные хранятся в вашем проекте Supabase и синхронизируются между устройствами.') + '</span>' +
          (Backend.mode === 'demo'
            ? '<button class="btn danger sm" type="button" data-action="reset-demo">Сбросить демо-данные</button>'
            : '<button class="btn ghost sm" type="button" data-action="logout">' + icon('logout') + 'Выйти</button>') + '</div>' +
      '</div>' +
    '</div>';
}

/* ---------- modals ---------- */
function modalHead(title) {
  return '<div class="modal-head"><h2 id="modal-title">' + esc(title) + '</h2><button class="modal-x" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('close') + '</button></div>';
}

function postModalHTML(id) {
  const p = state.posts.find(x => x.id === id);
  if (!p) return modalHead('Публикация') + '<div class="modal-body"><p class="muted">Публикация не найдена.</p></div>';
  const u = userById(p.userId), me = viewer();
  const liked = !!me.id && p.likes.includes(me.id), saved = (me.saved || []).includes(p.id);
  try { if (state.currentUserId && typeof dbRecordPostView === 'function') setTimeout(function () { dbRecordPostView(p.id); }, 80); } catch (e) { /* ignore */ }
  const imgs = p.images || [];
  const comments = p.comments.map(c => {
    const cu = userById(c.userId);
    return '<div class="comment">' + avatar(cu, 34) + '<div class="c-body"><strong>' + esc(cu.name) + '</strong>' + esc(c.text) + '<time>' + timeAgo(c.at) + '</time></div></div>';
  }).join('');
  return modalHead('Публикация') +
    '<div class="modal-body media-modal">' +
      '<div class="post-head" style="padding:0 0 12px">' +
        '<button type="button" data-nav="profile/' + u.id + '" aria-label="Профиль: ' + esc(u.name) + '">' + avatar(u, 42) + '</button>' +
        '<div class="who"><button type="button" data-nav="profile/' + u.id + '">' + esc(u.name) + '</button><div class="meta"><span>@' + esc(u.handle) + '</span><span>·</span><span>' + timeAgo(p.at) + '</span></div></div>' +
        '<span class="spacer"></span>' + followBtn(u) +
      '</div>' +
      (p.beforeAfter && imgs.length >= 2 && typeof baSliderHTML === 'function' ? '<div class="ba-modal">' + baSliderHTML(imgs[0], imgs[1]) + '</div>' : (imgs.length ? '<div style="display:grid;gap:8px">' + imgs.map(ref => '<img src="' + imgSrc(ref) + '" alt="Работа автора ' + esc(u.name) + '">').join('') + '</div>' : '')) +
      (p.text ? '<p class="desc" style="color:var(--text);font-size:15px;margin-top:14px">' + esc(p.text) + '</p>' : '') +
      (p.tags && p.tags.length ? '<div class="post-tags" style="margin-top:10px">' + p.tags.map(t => '<span>#' + esc(t) + '</span>').join('') + '</div>' : '') +
      '<div class="post-actions" style="padding:10px 0 4px">' +
        '<button class="act like-btn' + (liked ? ' liked' : '') + '" type="button" data-action="like-post" data-id="' + p.id + '" aria-pressed="' + liked + '" aria-label="Нравится">' + icon('heart') + '<span class="cnt">' + p.likes.length + '</span></button>' +
        '<button class="act" type="button" data-action="share-post" data-id="' + p.id + '" aria-label="Поделиться публикацией">' + icon('share') + 'Поделиться</button>' +
        '<button class="act' + (saved ? ' saved' : '') + '" type="button" data-action="save-post" data-id="' + p.id + '" aria-pressed="' + saved + '" aria-label="Сохранить публикацию">' + icon('bookmark') + (saved ? 'Сохранено' : 'Сохранить') + '</button>' +
        '<button class="act" type="button" data-action="post-likes" data-id="' + p.id + '" aria-label="Кто поставил лайк">' + icon('heart') + 'Кто лайкнул · ' + p.likes.length + '</button>' +
        '<button class="act" type="button" data-action="post-views" data-id="' + p.id + '" aria-label="Кто посмотрел публикацию">' + icon('eye') + 'Просмотры · ' + ((p.views || []).length) + '</button>' +
        '<span style="flex:1"></span>' +
        (p.userId === me.id
          ? '<button class="act" type="button" data-action="delete-post" data-id="' + p.id + '" aria-label="Удалить публикацию">' + icon('trash') + 'Удалить</button>'
          : '<button class="act" type="button" data-action="open-report" data-kind="post" data-id="' + p.id + '" aria-label="Пожаловаться на публикацию">' + icon('flag') + 'Жалоба</button>') +
      '</div>' +
      '<h3 style="font-size:15px;margin-top:10px">Комментарии · ' + p.comments.length + '</h3>' +
      (comments ? '<div class="comments">' + comments + '</div>' : '<p class="small muted" style="margin-top:8px">Пока никто не комментировал. Будьте первым.</p>') +
      (state.currentUserId
        ? '<form class="comment-form" data-form="comment" data-id="' + p.id + '">' + avatar(me, 34) +
          '<input id="comment-input" type="text" placeholder="Написать комментарий…" aria-label="Комментарий" autocomplete="off" maxlength="500">' +
          '<button type="submit" aria-label="Отправить комментарий">' + icon('send') + '</button></form>'
        : '<div class="guest-comment"><span>Войдите, чтобы комментировать, ставить отметки и сохранять публикации.</span><button class="btn primary sm" type="button" data-nav="auth">Войти</button></div>') +
    '</div>';
}

function postPeopleModalHTML(m) {
  const p = state.posts.find(x => x.id === m.id);
  if (!p) return modalHead('Публикация') + '<div class="modal-body"><p class="muted">Публикация не найдена.</p></div>';
  const isLikes = m.type === 'post-likes';
  const ids = isLikes ? (p.likes || []) : (p.views || []);
  const rows = ids.map(function (id) {
    const u = (typeof userById === 'function' ? userById(id) : null) || { id: id, name: 'Пользователь', handle: 'user' };
    return '<div class="seller-row">' + avatar(u, 38) + '<button class="who" type="button" data-nav="profile/' + u.id + '" style="background:none;border:0;padding:0;text-align:left"><strong>' + esc(u.name) + '</strong><span>@' + esc(u.handle) + '</span></button></div>';
  }).join('');
  return modalHead(isLikes ? 'Кто поставил лайк' : 'Кто посмотрел публикацию') + '<div class="modal-body">' + (rows || '<p class="muted">Пока никого.</p>') + '</div>';
}

function sellerRowHTML(u, ratingNote) {
  return '<div class="seller-row">' + avatar(u, 40) +
    '<button class="who" type="button" data-nav="profile/' + u.id + '" style="background:none;border:0;padding:0;text-align:left"><strong>' + esc(u.name) + '</strong><span>' + (ratingNote || ('@' + esc(u.handle))) + '</span></button>' + followBtn(u) + '</div>';
}

function productModalHTML(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return modalHead('Товар') + '<div class="modal-body"><p class="muted">Товар больше недоступен.</p></div>';
  const u = userById(p.userId), me = viewer(), own = !!me.id && u.id === me.id;
  const revs = reviewsOf(u.id), rating = avgRating(u.id);
  const note = revs.length ? starsHTML(rating) + ' ' + rating.toFixed(1) + ' · ' + revs.length + ' ' + plural(revs.length, ['отзыв', 'отзыва', 'отзывов']) : 'Новый автор · отзывов пока нет';
  return modalHead(p.title) +
    '<div class="modal-body media-modal">' +
      (p.secret && !(typeof isRevealed === 'function' && isRevealed(p.id))
        ? '<div class="secret-hero"><img src="' + imgSrc(p.image) + '" alt="Секретный лот" class="secret-img"><span class="secret-badge">' + icon('bag') + 'Сюрприз</span><button class="btn soft" type="button" data-action="reveal-secret" data-id="' + p.id + '">' + icon('eye') + 'Открыть сюрприз</button></div>'
        : '<img src="' + imgSrc(p.image) + '" alt="' + esc(p.title) + '">') +
      '<div class="modal-price">' + money(p.price) + '</div>' +
      '<div class="chips" style="margin-top:10px"><span class="chip accent">' + esc(p.category) + '</span><span class="chip">' + fmtDate(p.at) + '</span></div>' +
      sellerRowHTML(u, null) +
      '<p class="desc">' + esc(p.desc) + '</p>' +
      '<div class="modal-actions">' +
        (own ? '<button class="btn ghost" type="button" data-action="open-edit-product" data-id="' + p.id + '">' + icon('edit') + 'Редактировать</button>' +
            '<button class="btn danger" type="button" data-action="delete-product" data-id="' + p.id + '">' + icon('trash') + 'Удалить</button>' +
            '<span class="muted small">Товар виден покупателям в магазине и в вашем профиле.</span>'
          : '<button class="btn primary" type="button" data-action="order-product" data-id="' + p.id + '">Оформить заказ</button>' +
            (typeof giftWishBtnHTML === 'function' ? giftWishBtnHTML(p) : '') +
            '<button class="btn ghost" type="button" data-action="msg-about" data-kind="product" data-id="' + p.id + '">' + icon('chat') + 'Написать продавцу</button>' +
            '<button class="btn ghost sm" type="button" data-action="open-report" data-kind="product" data-id="' + p.id + '" aria-label="Пожаловаться на товар" title="Пожаловаться">' + icon('flag') + '</button>') +
      '</div>' +
      '<p class="small muted" style="margin-top:12px">Оплата и доставка обсуждаются с автором в сообщениях. Заказ фиксируется в разделе «Мои заказы», статус меняют продавец и покупатель. ' + note + '</p>' +
    '</div>';
}

function serviceModalHTML(id) {
  const s = state.services.find(x => x.id === id);
  if (!s) return modalHead('Услуга') + '<div class="modal-body"><p class="muted">Услуга больше недоступна.</p></div>';
  const u = userById(s.userId), me = viewer(), own = !!me.id && u.id === me.id;
  const ex = (s.examples || []).slice(0, 3);
  return modalHead(s.title) +
    '<div class="modal-body media-modal">' +
      (s.secret && !(typeof isRevealed === 'function' && isRevealed(s.id))
        ? '<div class="secret-hero"><div class="examples secret-blur">' + (ex.length ? ex.map(ref => '<img src="' + imgSrc(ref) + '" alt="Секретный лот">').join('') : '<img src="' + imgSrc(s.image || 'art:pr4:poster') + '" alt="Секретный лот">') + '</div><span class="secret-badge">' + icon('bag') + 'Сюрприз</span><button class="btn soft" type="button" data-action="reveal-secret" data-id="' + s.id + '">' + icon('eye') + 'Открыть сюрприз</button></div>'
        : (ex.length ? '<div class="examples">' + ex.map(ref => '<img src="' + imgSrc(ref) + '" alt="Пример работы: ' + esc(s.title) + '">').join('') + '</div>' : '')) +
      '<div class="modal-price" style="margin-top:14px">' + rangeText(s.priceFrom, s.priceTo) + '</div>' +
      '<div class="chips" style="margin-top:10px"><span class="chip accent">Срок: ' + esc(s.term) + '</span><span class="chip">Услуга</span></div>' +
      sellerRowHTML(u, null) +
      '<p class="desc">' + esc(s.desc) + '</p>' +
      '<div class="modal-actions">' +
        (own ? '<button class="btn ghost" type="button" data-action="open-edit-service" data-id="' + s.id + '">' + icon('edit') + 'Редактировать</button>' +
            '<button class="btn danger" type="button" data-action="delete-service" data-id="' + s.id + '">' + icon('trash') + 'Удалить</button>' +
            '<span class="muted small">Услуга видна в магазине и в вашем профиле.</span>'
          : '<button class="btn primary" type="button" data-action="order-service" data-id="' + s.id + '">Отправить заявку</button>' +
            '<button class="btn ghost" type="button" data-action="msg-about" data-kind="service" data-id="' + s.id + '">' + icon('chat') + 'Написать автору</button>' +
            '<button class="btn ghost sm" type="button" data-action="open-report" data-kind="service" data-id="' + s.id + '" aria-label="Пожаловаться на услугу" title="Пожаловаться">' + icon('flag') + '</button>') +
      '</div>' +
      '<p class="small muted" style="margin-top:12px">Заявка создаёт заказ со статусом «Новый». Итоговую стоимость и детали вы согласуете с автором в переписке.</p>' +
    '</div>';
}

function workModalHTML(id) {
  const w = state.works.find(x => x.id === id);
  if (!w) return modalHead('Работа') + '<div class="modal-body"><p class="muted">Работа не найдена.</p></div>';
  const u = userById(w.userId), me = viewer(), own = !!me.id && u.id === me.id;
  return modalHead(w.title) +
    '<div class="modal-body media-modal">' +
      '<img src="' + imgSrc(w.image) + '" alt="' + esc(w.title) + '">' +
      '<h3>' + esc(w.title) + '</h3>' +
      '<p class="desc">' + esc(w.desc) + '</p>' +
      '<div class="chips" style="margin-top:12px"><span class="chip accent">' + esc(w.category || '') + '</span><span class="chip">' + esc(w.collection || 'Без коллекции') + '</span><span class="chip">' + icon('heart') + ' ' + w.likes + '</span>' + (typeof workStampHTML === 'function' ? workStampHTML(u) : '') + '</div>' +
      '<div class="mm-meta">' + avatar(u, 40) +
        '<button class="who" type="button" data-nav="profile/' + u.id + '" style="background:none;border:0;padding:0;text-align:left"><strong>' + esc(u.name) + '</strong><span>@' + esc(u.handle) + '</span></button>' + followBtn(u) + '</div>' +
      '<div class="modal-actions">' +
        (own ? '<button class="btn ghost" type="button" data-action="open-edit-work" data-id="' + w.id + '">' + icon('edit') + 'Редактировать</button>' +
            '<button class="btn danger" type="button" data-action="delete-work" data-id="' + w.id + '">' + icon('trash') + 'Удалить</button>' +
            '<button class="btn ghost" type="button" data-nav="profile/' + u.id + '">Открыть профиль</button>'
          : '<button class="btn primary" type="button" data-action="msg-about" data-kind="work" data-id="' + w.id + '">' + icon('chat') + 'Написать автору</button>' +
            '<button class="btn ghost" type="button" data-nav="profile/' + u.id + '">Портфолио автора</button>' +
            '<button class="btn ghost sm" type="button" data-action="open-report" data-kind="work" data-id="' + w.id + '" aria-label="Пожаловаться на работу" title="Пожаловаться">' + icon('flag') + '</button>') +
      '</div>' +
    '</div>';
}

function storyModalHTML() {
  const list = state.stories.slice().sort((a, b) => b.at - a.at);
  const s = list[ui.storyIdx];
  if (!s) return '';
  const u = userById(s.userId), me = viewer();
  markStorySeen(s.id);
  try { if (typeof dbRecordStoryView === 'function') setTimeout(function () { dbRecordStoryView(s.id); }, 50); } catch (e) { /* ignore */ }
  const filterCss = (s.filter && s.filter !== 'none') ? ({ warm: 'sepia(.3) saturate(1.3)', cool: 'hue-rotate(180deg) saturate(1.15)', bw: 'grayscale(1)', sepia: 'sepia(.85)', vivid: 'brightness(1.1) saturate(1.4) contrast(1.05)' }[s.filter] || 'none') : 'none';
  const musicHTML = s.music ? ('<div class="sv-music" style="padding:8px 14px"><div style="font-size:12px;margin-bottom:5px">♪ ' + esc(s.musicTitle || 'Музыка') + (s.musicArtist ? ' — ' + esc(s.musicArtist) : '') + '</div><audio controls autoplay loop playsinline src="' + esc(s.music) + '" style="width:100%;height:36px"></audio></div>') : '';
  return '<div class="story-view" role="dialog" aria-modal="true" tabindex="-1" aria-label="История: ' + esc(u.name) + '">' +
    '<div class="sv-progress" aria-hidden="true"><span></span></div>' +
    '<div class="sv-head">' + avatar(u, 34) + '<div class="who">' + esc(u.name) + '<span>' + timeAgo(s.at) + '</span></div><button class="modal-x" type="button" data-action="close-modal" aria-label="Закрыть историю">' + icon('close') + '</button></div>' +
    '<div class="sv-media"><img src="' + imgSrc(s.ref) + '" style="filter:' + filterCss + '" alt="История: ' + esc(s.caption || u.name) + '"></div>' + musicHTML +
    '<div class="sv-cap"><span>' + esc(s.caption || '') + '</span><span class="sv-stats"><button type="button" class="sv-like' + (((s.likes || []).indexOf(me.id) !== -1) ? ' on' : '') + '" data-action="story-like" data-id="' + s.id + '" aria-label="Нравится">' + icon('heart') + '<b>' + ((s.likes || []).length) + '</b></button><span class="sv-views">' + icon('eye') + ((s.views || []).length) + '</span></span><div class="sv-nav">' +
      '<button type="button" data-action="story-prev" aria-label="Предыдущая история"' + (ui.storyIdx <= 0 ? ' disabled' : '') + '>' + icon('arrow-left') + '</button>' +
      '<button type="button" data-action="story-next" aria-label="Следующая история"' + (ui.storyIdx >= list.length - 1 ? ' disabled' : '') + '>' + icon('arrow-right') + '</button>' +
    '</div></div></div>';
}

function chatThemeModalHTML(m) {
  const threadId = (m && m.threadId) || ui.param;
  const active = (typeof getChatWall === 'function') ? getChatWall(threadId) : null;
  const presetActive = active && active.type === 'preset' ? active.value : (active ? '' : 'default');
  return modalHead('Обои чата') +
    '<div class="modal-body">' +
      '<p class="small muted">Выберите фон переписки или загрузите своё фото / видео из галереи — как в Telegram. Обои применяются к этому диалогу.</p>' +
      '<div class="wall-grid">' + CHAT_WALLS.map(w =>
        '<button type="button" class="wall-item' + (presetActive === w.id ? ' active' : '') + '" data-action="chat-wall-set" data-wall="' + w.id + '"' + (w.bg ? ' style="background:' + esc(w.bg) + '"' : '') + ' aria-label="Обои: ' + esc(w.label) + '"><span>' + esc(w.label) + '</span></button>'
      ).join('') + '</div>' +
      '<div class="form-actions" style="margin-top:14px">' +
        '<label class="btn primary sm">' + icon('image') + 'Выбрать из галереи<input class="sr" type="file" accept="image/*,video/*" data-upload="chatWall" aria-label="Выбрать обои из галереи (фото или видео)"></label>' +
        '<button class="btn ghost sm" type="button" data-action="chat-wall-clear">Убрать обои</button>' +
      '</div>' +
      '<p class="hint">Свои обои хранятся на этом устройстве и применяются только к выбранному диалогу.</p>' +
    '</div>';
}

function videoNoteModalHTML() {
  const vn = (typeof _vnote !== 'undefined' && _vnote) ? _vnote : { mask: 'none', filter: 'none', state: 'starting', maxDur: 60 };
  return modalHead('Видеосообщение') +
    '<div class="modal-body vnote-body">' +
      '<div class="vnote-stage" id="vnote-stage">' +
        '<video id="vnote-video" class="vnote-preview vnote-source" autoplay playsinline muted></video>' +
        '<canvas id="vnote-canvas" class="vnote-preview" width="640" height="640"></canvas>' +
        '<div id="vnote-status" class="vnote-status" hidden><span class="vnote-dot"></span><span id="vnote-time">0:00</span></div>' +
      '</div>' +
      '<div class="vnote-preview-controls" id="vnote-preview-controls" hidden>' +
        '<button class="icon-btn plain vnote-preview-play" type="button" id="vnote-preview-play" data-action="vnote-preview-play" aria-label="Воспроизвести запись">' + icon('play') + '</button>' +
        '<input type="range" id="vnote-seek" class="vnote-seek" min="0" max="1000" value="0" aria-label="Позиция просмотра">' +
        '<span class="vnote-preview-time" id="vnote-preview-time">0:00 / 0:00</span>' +
      '</div>' +
      '<div class="vnote-options" id="vnote-options">' +
        '<div class="vnote-row"><span>Маска</span>' + VNOTE_MASKS.map(md => '<button type="button" class="vnote-chip' + (vn.mask === md.id ? ' active' : '') + '" data-action="vnote-mask" data-mask="' + md.id + '">' + esc(md.label) + '</button>').join('') + '</div>' +
        '<div class="vnote-row"><span>Фильтр</span>' + VNOTE_FILTERS.map(f => '<button type="button" class="vnote-chip' + (vn.filter === f.id ? ' active' : '') + '" data-action="vnote-filter" data-filter="' + f.id + '">' + esc(f.label) + '</button>').join('') + '</div>' +
      '</div>' +
      '<div class="vnote-controls" id="vnote-controls">' +
        '<button class="btn ghost sm" type="button" id="vnote-torch" data-action="vnote-torch">' + icon('flash') + 'Вспышка</button>' +
        '<button class="btn ghost sm" type="button" id="vnote-mirror" data-action="vnote-mirror">' + icon('refresh') + 'Зеркало</button>' +
        '<button class="btn ghost sm" type="button" id="vnote-flip" data-action="vnote-flip">' + icon('camera') + 'Камера</button>' +
        '<button class="btn ghost sm" type="button" id="vnote-pause" data-action="vnote-pause" hidden>' + icon('pause') + 'Пауза</button>' +
        '<button class="btn primary vnote-stop-btn" type="button" id="vnote-stop" data-action="vnote-stop" hidden>' + icon('square') + 'Стоп</button>' +
      '</div>' +
      '<div class="vnote-send" id="vnote-send" hidden>' +
        '<button class="btn primary" type="button" data-action="vnote-send">' + icon('send') + 'Отправить</button>' +
        '<button class="btn ghost" type="button" data-action="vnote-retake">' + icon('camera') + 'Переснять</button>' +
      '</div>' +
      '<p class="hint" id="vnote-hint">Открываем камеру и начинаем запись…</p>' +
    '</div>';
}

function circleViewModalHTML(m) {
  const threadId = m && m.threadId, msgId = m && m.msgId;
  const t = state.threads.find(x => x.id === threadId);
  const msg = t && t.messages.find(x => x.id === msgId);
  if (!t || !msg || !msg.video) return '<div class="circle-viewer"><div class="circle-viewer-empty">Видеосообщение недоступно</div><button class="cv-close" type="button" data-action="close-modal" aria-label="Закрыть">' + icon('close') + '</button></div>';
  const dur = msg.videoDur || 0;
  return '<div class="circle-viewer" role="dialog" aria-modal="true" aria-label="Видеосообщение">' +
    '<div class="circle-viewer-stage"><video id="circle-view-video" src="' + esc(msg.video) + '" playsinline preload="auto"></video></div>' +
    '<div class="circle-viewer-controls">' +
      '<button class="cv-btn" type="button" id="circle-view-play" data-action="circle-view-play" aria-label="Воспроизвести/пауза">' + icon('pause') + '</button>' +
      '<input type="range" id="circle-view-seek" class="vnote-seek" min="0" max="1000" value="0" aria-label="Позиция воспроизведения">' +
      '<span class="vnote-preview-time" id="circle-view-time">0:00 / ' + fmtDur(dur) + '</span>' +
      '<button class="cv-btn cv-speed" type="button" id="circle-view-speed" data-action="circle-speed" aria-label="Скорость воспроизведения">' + fmtSpeed(getMediaSpeed('bloom-circle-speed', 1)) + '</button>' +
    '</div>' +
    '<button class="cv-close" type="button" data-action="close-modal" aria-label="Закрыть просмотр">' + icon('close') + '</button>' +
  '</div>';
}

function statusModalHTML() {
  const me = meUser();
  const cur = getProfileStatus(me.id) || { text: '', bg: 'linear-gradient(135deg,#5b7cfa,#a35bfa)' };
  const presets = [
    ['linear-gradient(135deg,#5b7cfa,#a35bfa)', 'Сине-фиолетовый'],
    ['linear-gradient(135deg,#ff7a59,#ff3d8b)', 'Закат'],
    ['linear-gradient(135deg,#12c2a0,#0f8f7a)', 'Изумруд'],
    ['linear-gradient(135deg,#f7b733,#fc4a1a)', 'Огонь'],
    ['linear-gradient(135deg,#232526,#414345)', 'Графит'],
    ['linear-gradient(135deg,#667eea,#764ba2)', 'Лаванда']
  ];
  return modalHead('Статус профиля') +
    '<div class="modal-body">' +
      '<p class="small muted">Напишите любой статус — он появится в вашем профиле. Выберите фон.</p>' +
      '<div class="field"><label for="st-text">Статус</label><input id="st-text" type="text" maxlength="80" value="' + esc(cur.text) + '" placeholder="Например: работаю над новым проектом ✨"></div>' +
      '<div class="status-bg-grid">' + presets.map(p => '<button type="button" class="status-bg-item' + (cur.bg === p[0] ? ' active' : '') + '" data-action="status-bg" data-bg="' + esc(p[0]) + '" style="background:' + esc(p[0]) + '" aria-label="' + esc(p[1]) + '" title="' + esc(p[1]) + '"></button>').join('') + '</div>' +
      '<div class="status-preview" id="status-preview" style="background:' + esc(cur.bg) + '">' + esc(cur.text || 'Ваш статус') + '</div>' +
      '<p class="form-error" id="st-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="button" data-action="status-save">Сохранить статус</button>' + (cur.text ? '<button class="btn ghost" type="button" data-action="status-clear">Убрать статус</button>' : '') + '</div>' +
    '</div>';
}

function followsModalHTML(m) {
  const u = userById(m && m.id ? m.id : state.currentUserId);
  const isFollowing = !!(m && m.kind === 'following');
  const list = isFollowing
    ? (u.following || []).map(id => state.users.find(x => x.id === id)).filter(Boolean)
    : state.users.filter(x => (x.following || []).includes(u.id));
  const title = isFollowing ? 'Подписки' : 'Подписчики';
  let body;
  if (!list.length) {
    body = '<div class="empty" style="margin:4px"><strong>' + (isFollowing ? 'Подписок пока нет' : 'Подписчиков пока нет') + '</strong>' +
      (isFollowing ? 'Подпишитесь на авторов в «Обзоре» — они появятся здесь.' : 'Когда кто-то подпишется на вас, он появится в этом списке.') + '</div>';
  } else {
    body = '<div class="follow-list" role="list">' + list.map(x =>
      '<div class="follow-row" role="listitem">' +
        '<a class="follow-who" href="#/profile/' + x.id + '" data-nav="profile/' + x.id + '" aria-label="Открыть профиль: ' + esc(x.name) + '">' + avatar(x, 44) +
        '<span class="who"><strong>' + esc(x.name) + '</strong><span>@' + esc(x.handle) + '</span></span></a>' + followBtn(x) +
      '</div>'
    ).join('') + '</div>';
  }
  return modalHead(title + ' · ' + list.length) + '<div class="modal-body">' + body + '</div>';
}

function editProfileModalHTML() {
  const me = meUser();
  return modalHead('Редактирование профиля') +
    '<div class="modal-body">' +
      '<form data-form="profile" novalidate style="display:flex;flex-direction:column;gap:16px">' +
        '<div class="row" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' +
          '<span id="ep-avatar">' + avatar(me, 72) + '</span>' +
          '<label class="btn ghost sm" for="ep-avatar-file">' + icon('camera') + 'Сменить аватар<input id="ep-avatar-file" class="sr" type="file" accept="image/*" data-upload="avatar" aria-label="Загрузить аватар"></label>' +
          (me.avatar ? '<button class="btn soft sm" type="button" data-action="remove-avatar">Убрать фото</button>' : '') +
          '<label class="btn ghost sm" for="ep-cover-file">' + icon('image') + 'Сменить обложку (фото/видео)<input id="ep-cover-file" class="sr" type="file" accept="image/*,video/*" data-upload="cover" aria-label="Загрузить обложку профиля"></label>' +
          (me.cover ? '<button class="btn soft sm" type="button" data-action="remove-cover">Убрать обложку</button>' : '') +
        '</div>' +
        '<div class="form-row">' +
          '<div class="field"><label for="ep-name">Имя</label><input id="ep-name" type="text" value="' + esc(me.name) + '" maxlength="60"></div>' +
          '<div class="field"><label for="ep-handle">Никнейм</label><input id="ep-handle" type="text" value="' + esc(me.handle) + '" maxlength="24"></div>' +
        '</div>' +
        '<div class="field"><label for="ep-bio">О себе</label><textarea id="ep-bio" maxlength="400">' + esc(me.bio || '') + '</textarea></div>' +
        '<div class="field"><label for="ep-dirs">Направления творчества</label><input id="ep-dirs" type="text" value="' + esc((me.dirs || []).join(', ')) + '" placeholder="Иллюстрация, Керамика"><span class="hint">Через запятую</span></div>' +
        '<div class="field"><label for="ep-links">Ссылки</label><textarea id="ep-links" placeholder="Behance | https://www.behance.net/you">' + esc((me.links || []).map(l => (l.label || 'Ссылка') + ' | ' + l.url).join('\n')) + '</textarea><span class="hint">Каждая строка: название | адрес</span></div>' +
        '<p class="form-error" id="ep-error" role="alert"></p>' +
        '<div class="form-actions"><button class="btn primary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
      '</form>' +
    '</div>';
}

function addWorkModalHTML() {
  const me = meUser();
  const cols = Array.from(new Set(state.works.filter(w => w.userId === me.id).map(w => w.collection || 'Без коллекции')));
  const catOpts = ['Иллюстрация', 'Керамика', 'Фотография', 'Графика', 'Дизайн', 'Украшения', 'Handmade', 'Одежда', 'Живопись'];
  return modalHead('Новая работа в портфолио') +
    '<div class="modal-body">' +
      '<form data-form="work" novalidate style="display:flex;flex-direction:column;gap:16px">' +
        '<div class="field"><span class="lbl">Изображение</span>' + uploadBox('work', false, 'Добавьте изображение работы', 'JPG, PNG или WebP', 'aw-file') + '<div id="pending-thumbs">' + thumbsHTML() + '</div></div>' +
        '<div class="form-row">' +
          '<div class="field"><label for="aw-title">Название</label><input id="aw-title" type="text" placeholder="Например, Утро" maxlength="80"></div>' +
          '<div class="field"><label for="aw-col">Коллекция</label><input id="aw-col" type="text" placeholder="Этюды" list="aw-col-list" maxlength="60"><datalist id="aw-col-list">' + cols.map(c => '<option value="' + esc(c) + '"></option>').join('') + '</datalist></div>' +
        '</div>' +
        '<div class="field"><label for="aw-cat">Категория</label><select id="aw-cat">' + catOpts.map(c => '<option>' + c + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="aw-desc">Описание</label><textarea id="aw-desc" placeholder="Материал, размер, история работы…"></textarea></div>' +
        '<p class="form-error" id="aw-error" role="alert"></p>' +
        '<div class="form-actions"><button class="btn primary" type="submit">Добавить в портфолио</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
      '</form>' +
    '</div>';
}

function confirmModalHTML(m) {
  return modalHead(m.title || 'Подтвердите действие') +
    '<div class="modal-body">' +
      '<p style="font-size:14.5px;line-height:1.55">' + esc(m.text || '') + '</p>' +
      '<div class="modal-actions"><button class="btn dark" type="button" data-action="' + esc(m.confirmAction || 'close-modal') + '">' + esc(m.confirmLabel || 'Подтвердить') + '</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
    '</div>';
}
