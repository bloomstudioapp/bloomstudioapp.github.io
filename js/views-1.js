/* Bloom Studio — views part 1: shell, auth, home, explore, create */
'use strict';

function shellView() {
  const me = viewer();
  const guest = isGuest();
  const un = guest ? 0 : unreadNotifs(), um = guest ? 0 : unreadMsgs();
  const activeOrders = guest ? 0 : state.orders.filter(o => (o.buyerId === me.id || o.sellerId === me.id) && ['new', 'accepted', 'done'].indexOf(o.status) !== -1).length;
  const theme = resolvedTheme();
  const ny = (typeof newYearOn === 'function') && newYearOn();
  const tLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
  const allNav = [
    ['home', 'Главная', 'home', 0],
    ['explore', 'Обзор', 'compass', 0],
    ['create', 'Создать', 'plus', 0],
    ['shop', 'Магазин', 'bag', activeOrders],
    ['messages', 'Сообщения', 'chat', um],
    ['profile', 'Профиль', 'user', 0]
  ];
  const navItems = guest ? allNav.filter(it => ['home', 'explore', 'shop', 'profile'].indexOf(it[0]) !== -1) : allNav;
  const active = ui.view;
  const sideNav = navItems.map(([v, label, ic, badge]) =>
    '<a class="nav-link ' + (active === v ? 'active' : '') + '" href="#/' + v + '" data-nav="' + v + '"' + (active === v ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + label + '</span>' + (badge ? '<span class="badge">' + badge + '</span>' : '') + '</a>'
  ).join('');

  const bottomItems = guest
    ? [['home', 'Главная', 'home', 0], ['explore', 'Обзор', 'compass', 0], ['shop', 'Магазин', 'bag', activeOrders], ['auth', 'Войти', 'user', 0]]
    : [['home', 'Главная', 'home', 0], ['explore', 'Обзор', 'compass', 0], ['create', 'Создать', 'plus', 0], ['shop', 'Магазин', 'bag', activeOrders], ['messages', 'Чаты', 'chat', um]];
  const bottomNav = bottomItems.map(([v, label, ic, badge]) => {
    const cls = 'bottom-nav-item' + (v === 'create' ? ' create-nav' : '') + (active === v ? ' active' : '');
    const inner = (v === 'create' ? '<span class="plus-wrap">' + icon(ic) + '</span>' : icon(ic)) + '<span>' + label + '</span>' + (badge ? '<span class="badge">' + badge + '</span>' : '');
    return '<a class="' + cls + '" href="#/' + v + '" data-nav="' + v + '"' + (active === v ? ' aria-current="page"' : '') + '>' + inner + '</a>';
  }).join('');

  const views = { home: homeView, explore: exploreView, create: createView, shop: shopView, messages: messagesView, profile: profileView, notifications: notificationsView, settings: settingsView, help: helpView };
  const viewHtml = (views[active] || homeView)();

  const sideTools = guest
    ? '<button class="icon-btn" id="theme-toggle" type="button" data-action="toggle-theme" aria-label="' + tLabel + '" aria-pressed="' + (theme === 'dark') + '" title="' + tLabel + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button class="icon-btn" type="button" data-nav="help" aria-label="Помощь" title="Помощь">' + icon('help') + '</button>'
    : '<button class="icon-btn" id="theme-toggle" type="button" data-action="toggle-theme" aria-label="' + tLabel + '" aria-pressed="' + (theme === 'dark') + '" title="' + tLabel + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button class="icon-btn" type="button" data-nav="notifications" aria-label="Уведомления' + (un ? ', новых: ' + un : '') + '" title="Уведомления">' + icon('bell') + (un ? '<span class="badge">' + un + '</span>' : '') + '</button>' +
      '<button class="icon-btn" type="button" data-nav="settings" aria-label="Настройки" title="Настройки">' + icon('settings') + '</button>' +
      '<button class="icon-btn" type="button" data-action="logout" aria-label="Выйти из аккаунта" title="Выйти">' + icon('logout') + '</button>';

  const sideFoot = guest
    ? '<div class="guest-box"><button class="btn primary block" type="button" data-nav="auth">Войти</button><span class="small muted">Гостевой просмотр: лента, обзор, магазин и профили авторов. Чтобы публиковать, писать и заказывать, войдите.</span></div>'
    : '<button class="me-card" type="button" data-nav="profile" aria-label="Открыть мой профиль">' + avatar(me, 38) + '<span class="who"><strong>' + esc(me.name) + '</strong><span>@' + esc(me.handle) + (Backend.mode === 'demo' ? ' · демо' : '') + '</span></span>' + icon('settings') + '</button>';

  const topActions = guest
    ? '<button class="btn primary sm" type="button" data-nav="auth">Войти</button>' +
      '<button class="icon-btn plain" type="button" data-action="toggle-theme" aria-label="' + tLabel + '" aria-pressed="' + (theme === 'dark') + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>'
    : '<button class="icon-btn plain" type="button" data-nav="profile" aria-label="Профиль" title="Профиль">' + icon('user') + '</button>' +
      '<button class="icon-btn plain" type="button" data-nav="notifications" aria-label="Уведомления' + (un ? ', новых: ' + un : '') + '" title="Уведомления">' + icon('bell') + (un ? '<span class="badge">' + un + '</span>' : '') + '</button>' +
      '<button class="icon-btn plain" type="button" data-nav="settings" aria-label="Настройки" title="Настройки">' + icon('settings') + '</button>' +
      '<button class="icon-btn plain" type="button" data-action="toggle-theme" aria-label="' + tLabel + '" aria-pressed="' + (theme === 'dark') + '">' + icon(theme === 'dark' ? 'sun' : 'moon') + '</button>';

  return '' +
    '<a class="skip-link" href="#view" data-action="skip-content">Перейти к содержимому</a>' +
    (ny ? nySnowHTML() : '') +
    '<div class="app-shell' + (ny ? ' ny-mode' : '') + '">' +
      '<aside class="sidebar" aria-label="Основная навигация">' + (ny ? nyGarlandHTML() : '') +
        '<a class="brand" href="#/home" data-nav="home" aria-label="Bloom Studio — на главную"><span class="logo-mark">B.</span><span class="brand-text"><strong>Bloom Studio</strong><span>творческая платформа</span></span></a>' +
        '<nav class="nav">' + sideNav + '</nav>' +
        '<div class="sidebar-foot">' +
          '<div class="net-row">' + netPillHTML() + (Backend.mode === 'demo' ? '<button class="chip" type="button" data-action="use-demo" title="Демо-режим: данные только в этом браузере">Демо</button>' : '') + '</div>' +
          '<div class="side-tools">' + sideTools + '</div>' +
          sideFoot +
        '</div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="topbar">' + (ny ? nyGarlandHTML() : '') +
          '<a class="brand-mini" href="#/home" data-nav="home"><span class="logo-mark">B.</span>Bloom Studio</a>' +
          topActions +
        '</header>' +
        '<main class="view" id="view" tabindex="-1">' + viewHtml + '</main>' +
      '</div>' +
      '<nav class="bottom-nav" aria-label="Навигация">' + bottomNav + '</nav>' +
      '<button class="to-top" id="to-top" type="button" data-action="to-top" aria-label="Наверх" title="Наверх">' + icon('arrow-up') + '</button>' +
    '</div>';
}

/* ---------- auth ---------- */
function authView() {
  const mode = ui.authMode || 'login';
  const isReg = mode === 'register';
  const isRec = mode === 'recovery';
  const supa = Backend.mode === 'supabase';

  const title = isRec ? 'Новый пароль' : isReg ? 'Создать аккаунт' : 'Вход в Bloom Studio';
  const lead = isRec ? 'Придумайте новый пароль для своего аккаунта.' : isReg ? 'Несколько шагов — и у вас есть страница автора.' : 'Рады видеть вас снова.';

  let form = '';
  if (isRec) {
    form = '<form id="auth-form" data-form="auth" data-mode="recovery" novalidate>' +
      '<div class="field"><label for="af-pass">Новый пароль</label><div class="pass-wrap"><input id="af-pass" name="password" type="password" autocomplete="new-password" placeholder="Минимум 6 символов"><button class="pass-toggle" type="button" data-action="toggle-pass" data-for="af-pass" aria-label="Показать пароль" aria-pressed="false" title="Показать пароль">' + icon('eye') + '</button></div></div>' +
      '<p class="form-error" id="auth-error" role="alert"></p>' +
      '<button class="btn primary block" type="submit">Сохранить пароль</button>' +
      '</form>';
  } else {
    form = '<form id="auth-form" data-form="auth" data-mode="' + mode + '" novalidate>' +
      (isReg ? '<div class="field"><label for="af-name">Имя<span class="req" aria-hidden="true">*</span></label><input id="af-name" name="name" type="text" autocomplete="name" placeholder="Как вас представить" aria-required="true" value="' + esc(ui.authName || '') + '"></div>' : '') +
      (isReg ? '<div class="field"><label for="af-handle">Никнейм<span class="req" aria-hidden="true">*</span></label><input id="af-handle" name="handle" type="text" autocomplete="username" placeholder="латиница, цифры, подчёркивание" aria-required="true" value="' + esc(ui.authHandle || '') + '"></div>' : '') +
      '<div class="field"><label for="af-email">Email<span class="req" aria-hidden="true">*</span></label><input id="af-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" aria-required="true" value="' + esc(ui.authEmail || '') + '"></div>' +
      '<div class="field"><label for="af-pass">Пароль<span class="req" aria-hidden="true">*</span></label><div class="pass-wrap"><input id="af-pass" name="password" type="password" autocomplete="' + (isReg ? 'new-password' : 'current-password') + '" placeholder="Минимум 6 символов" aria-required="true"><button class="pass-toggle" type="button" data-action="toggle-pass" data-for="af-pass" aria-label="Показать пароль" aria-pressed="false" title="Показать пароль">' + icon('eye') + '</button></div></div>' +
      '<p class="form-error" id="auth-error" role="alert"></p>' +
      '<p class="form-ok" id="auth-ok" role="status"></p>' +
      '<button class="btn primary block" type="submit">' + (isReg ? 'Создать аккаунт' : 'Войти') + '</button>' +
      '</form>' +
      (supa && !isReg ? '<p class="auth-alt" style="margin-top:-4px;display:flex;justify-content:center;gap:12px;flex-wrap:wrap"><button class="link" type="button" data-action="auth-magic">Войти по ссылке на почту</button><span class="muted" aria-hidden="true">·</span><button class="link" type="button" data-action="auth-reset">Забыли пароль?</button></p>' : '');
  }

  let extra = '<button class="btn ghost block" type="button" data-action="browse-guest">Смотреть ленту без входа</button>';
  if (supa) {
    extra += '<p class="auth-alt"><button class="link" type="button" data-action="use-demo">Открыть демо-режим без сервера</button></p>';
  } else {
    extra += '<button class="btn ghost block" type="button" data-action="demo-login">Продолжить как Мира (демо-доступ)</button>' +
      '<div class="auth-demo">' + icon('sparkle') + '<span>Демо-режим: аккаунт и данные хранятся только в этом браузере. Демо-доступ: <code>demo@bloom.studio</code> · <code>bloom123</code>.</span></div>' +
      (readSupabaseConfig().url && hasSupabaseLib() ? '<p class="auth-alt"><button class="link" type="button" data-action="use-supabase">Вернуться к подключению Supabase</button></p>' : '');
  }

  const errNote = Backend.remoteError ? '<p class="form-error show" role="alert">' + esc(Backend.remoteError) + '</p>' : '';

  return '' +
    '<div class="auth-stage">' +
      '<div class="auth-bg" aria-hidden="true"><span class="b1"></span><span class="b2"></span><span class="b3"></span><span class="b4"></span></div>' +
      '<div class="auth-wrap">' +
      '<div class="auth-side">' +
        '<a class="brand" href="#/auth"><span class="logo-mark">B.</span><span class="brand-text"><strong>Bloom Studio</strong><span>творческая платформа</span></span></a>' +
        '<div class="auth-hero"><h1>Твори.<br>Делись.<br><em>Развивайся.</em></h1><p>Единое пространство для творчества, общения, портфолио и дела — от первой работы до собственного заказа.</p></div>' +
        '<ul class="auth-points">' +
          '<li>' + icon('layers') + '<span>Портфолио и коллекции работ в одном профиле</span></li>' +
          '<li>' + icon('bag') + '<span>Витрина товаров, услуги и заказы без лишних сервисов</span></li>' +
          '<li>' + icon('chat') + '<span>Личные сообщения с экономией трафика при слабой сети</span></li>' +
        '</ul>' +
        '<div class="auth-foot">Bloom Studio · ' + (supa ? 'облачная версия' : 'демо-версия интерфейса') + '</div>' +
      '</div>' +
      '<div class="auth-main"><div class="auth-card">' +
        '<span class="logo-mark" aria-hidden="true">B.</span>' +
        '<div><h2>' + title + '</h2><p class="lead">' + lead + '</p></div>' +
        errNote +
        form +
        (!isRec ? '<p class="auth-alt">' + (isReg ? 'Уже есть аккаунт?' : 'Впервые здесь?') + ' <button class="link" type="button" data-action="auth-mode" data-mode="' + (isReg ? 'login' : 'register') + '">' + (isReg ? 'Войти' : 'Создать аккаунт') + '</button></p>' : '') +
        extra +
      '</div></div>' +
      '</div>' +
    '</div>';
}

/* ---------- home ---------- */
function postCardHTML(p) {
  const u = userById(p.userId), me = viewer();
  const liked = p.likes.includes(me.id), saved = (me.saved || []).includes(p.id);
  const imgs = (p.images || []).slice(0, 4);
  const extra = (p.images || []).length > 4;
  const th = (typeof themeForPost === 'function') ? themeForPost(p) : null;
  const showBa = !!(p.beforeAfter && (p.images || []).length >= 2 && typeof baSliderHTML === 'function');
  let media = '';
  if (showBa) {
    media = '<div class="post-media ba-wrap">' + baSliderHTML(p.images[0], p.images[1]) + '</div>';
  } else if (imgs.length) {
    const cls = 'post-media n' + imgs.length;
    media = '<div class="' + cls + '">' + imgs.map((ref, i) =>
      '<button class="pm-btn' + (extra && i === 3 ? ' more' : '') + '" type="button" data-action="open-post" data-id="' + p.id + '" aria-label="Открыть публикацию: ' + esc(p.text.slice(0, 40)) + '"' + (extra && i === 3 ? ' data-more="+' + (p.images.length - 4) + '"' : '') + '><img src="' + imgSrc(ref) + '" alt="Работа: ' + esc(p.text.slice(0, 60)) + '"></button>'
    ).join('') + '</div>';
  }
  const long = p.text && p.text.length > 190;
  return '' +
    '<article class="card post" id="post-' + p.id + '" data-post="' + p.id + '">' +
      '<div class="post-head">' +
        '<button type="button" data-nav="profile/' + u.id + '" aria-label="Профиль: ' + esc(u.name) + '">' + avatar(u, 42) + '</button>' +
        '<div class="who"><button type="button" data-nav="profile/' + u.id + '">' + esc(u.name) + '</button><div class="meta"><span>@' + esc(u.handle) + '</span><span>·</span><time datetime="' + new Date(p.at).toISOString() + '">' + timeAgo(p.at) + '</time></div></div>' +
        '<span class="spacer"></span>' +
        (p.category ? '<span class="chip accent">' + esc(p.category) + '</span>' : '') +
        (th ? '<span class="chip">' + icon('sparkle') + 'Тема: ' + esc(th.title) + '</span>' : '') +
      '</div>' +
      media +
      '<div class="post-body">' +
        '<p class="post-text' + (long ? ' clamp' : '') + '">' + esc(p.text) + '</p>' +
        (p.tags && p.tags.length ? '<div class="post-tags">' + p.tags.map(t => '<span>#' + esc(t) + '</span>').join('') + '</div>' : '') +
      '</div>' +
      '<div class="post-actions">' +
        '<button class="act like-btn' + (liked ? ' liked' : '') + '" type="button" data-action="like-post" data-id="' + p.id + '" aria-pressed="' + liked + '" aria-label="Нравится, отметок: ' + p.likes.length + '">' + icon('heart') + '<span class="cnt">' + p.likes.length + '</span></button>' +
        '<button class="act" type="button" data-action="open-post" data-id="' + p.id + '" aria-label="Комментарии, всего: ' + p.comments.length + '">' + icon('comment') + '<span class="cnt">' + p.comments.length + '</span></button>' +
        '<button class="act" type="button" data-action="share-post" data-id="' + p.id + '" aria-label="Поделиться публикацией">' + icon('share') + '</button>' +
        '<span style="flex:1"></span>' +
        '<button class="act' + (saved ? ' saved' : '') + '" type="button" data-action="save-post" data-id="' + p.id + '" aria-pressed="' + saved + '" aria-label="Сохранить публикацию">' + icon('bookmark') + '</button>' +
      '</div>' +
    '</article>';
}

function homeView() {
  const me = viewer();
  const stories = state.stories.slice().sort((a, b) => b.at - a.at);
  const seenAll = id => state.stories.filter(s => s.userId === id).every(s => (me.seenStories || []).includes(s.id));
  const firstByUser = [];
  const usedU = {};
  stories.forEach(s => { if (!usedU[s.userId]) { usedU[s.userId] = true; firstByUser.push(s); } });
  const storiesHtml = firstByUser.map(s => {
    const u = userById(s.userId);
    return '<button class="story" type="button" data-action="story-open" data-id="' + s.id + '" aria-label="История: ' + esc(u.name) + '">' +
      '<span class="story-ring' + (seenAll(s.userId) ? ' seen' : '') + '">' + avatar(u, 60) + '</span><span class="nm">' + (u.id === me.id ? 'Вы' : esc(u.name.split(' ')[0])) + '</span></button>';
  }).join('');

  const posts = state.posts.slice().sort((a, b) => b.at - a.at).filter(p => p.visibility !== 'private' || p.userId === me.id);
  const limit = ui.feedLimit || 6;
  const visible = posts.slice(0, limit);
  let feed = visible.map(postCardHTML).join('');
  if (posts.length > visible.length) {
    feed += '<button class="btn ghost block" type="button" data-action="feed-more">Показать ещё · осталось ' + (posts.length - visible.length) + '</button>';
  }
  if (!posts.length) {
    feed = '<div class="empty"><strong>В ленте пока тихо</strong>' + (isGuest()
      ? 'Пока никто ничего не опубликовал. Войдите, чтобы поделиться первой работой, или загляните в «Обзор».'
      : 'Поделитесь первой работой — её увидят другие авторы. Загляните в «Обзор», чтобы найти тех, на кого стоит подписаться.') +
      '<br><button class="btn primary sm" type="button" data-action="quick-create" data-tab="post">Создать публикацию</button> <a class="btn ghost sm" href="#/explore" data-nav="explore">Открыть обзор</a></div>';
  }

  const recWorks = state.works.filter(w => w.userId !== me.id && !isFollowing(w.userId)).sort((a, b) => b.likes - a.likes).slice(0, 4);
  const recWorks2 = recWorks.length ? recWorks : state.works.filter(w => w.userId !== me.id).slice(0, 4);
  const recHtml = recWorks2.map(w => {
    const u = userById(w.userId);
    return '<button class="rec" type="button" data-action="open-work" data-id="' + w.id + '" aria-label="Работа: ' + esc(w.title) + ', автор ' + esc(u.name) + '">' +
      '<img src="' + imgSrc(w.image) + '" alt="' + esc(w.title) + '"><span class="likes">' + icon('heart') + w.likes + '</span></button>';
  }).join('');

  const popular = state.users.filter(u => u.id !== me.id).sort((a, b) => followersCount(b.id) - followersCount(a.id)).slice(0, 4);
  const popularHtml = popular.map(u => {
    const works = state.works.filter(w => w.userId === u.id).length;
    return '<div class="mini-author">' + avatar(u, 40) +
      '<button class="who" type="button" data-nav="profile/' + u.id + '" style="background:none;border:0;padding:0;text-align:left"><strong>' + esc(u.name) + '</strong><span>' + (u.dirs && u.dirs[0] ? esc(u.dirs[0]) : 'автор') + ' · ' + works + ' работ</span></button>' +
      (isGuest() ? '' : followBtn(u)) + '</div>';
  }).join('');

  const tagMap = {};
  state.posts.forEach(p => (p.tags || []).forEach(t => { tagMap[t] = (tagMap[t] || 0) + 1; }));
  const tags = Object.keys(tagMap).sort((a, b) => tagMap[b] - tagMap[a]).slice(0, 10);

  return '' +
    '<div class="container">' +
      '<div class="home-grid">' +
        '<section class="feed-col" aria-label="Лента">' +
          '<div class="page-head" style="margin-bottom:0"><div><h1>Лента</h1><p class="sub">' + (isGuest() ? 'Открытые публикации авторов. Войдите, чтобы подписываться, писать и продавать.' : 'Работы авторов, на которых вы подписаны, и то, что стоит заметить.') + '</p></div></div>' +
          (typeof nyBannerHTML === 'function' && newYearOn() ? nyBannerHTML() : '') +
          '<div class="stories" aria-label="Истории">' +
            (!isGuest() ? '<button class="story story-add" type="button" data-action="quick-create" data-tab="story" aria-label="Добавить историю"><span class="story-ring">' + icon('plus') + '</span><span class="nm">Добавить</span></button>' : '') +
            storiesHtml +
          '</div>' +
          '<div class="card composer">' + avatar(me, 42) +
            '<button class="composer-open" type="button" data-action="quick-create" data-tab="post">' + (isGuest() ? 'Войдите, чтобы поделиться работой…' : 'Поделитесь работой или мыслью…') + '</button>' +
            '<div class="composer-quick">' +
              '<button class="icon-btn" type="button" data-action="quick-create" data-tab="post" aria-label="Публикация с фото" title="Публикация с фото">' + icon('image') + '</button>' +
              '<button class="icon-btn" type="button" data-action="quick-create" data-tab="product" aria-label="Выставить товар" title="Выставить товар">' + icon('bag') + '</button>' +
              '<button class="icon-btn" type="button" data-action="quick-create" data-tab="service" aria-label="Предложить услугу" title="Предложить услугу">' + icon('tag') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="home-extras">' + (typeof trailBlockHTML === 'function' ? trailBlockHTML() + homeThemeHTML() : '') + '</div>' +
          feed +
        '</section>' +
        '<aside class="rail" aria-label="Рекомендации">' +
          '<div class="card rail-card"><h3>' + icon('sparkle') + 'Рекомендации для вас</h3><div class="rec-grid">' + recHtml + '</div></div>' +
          '<div class="card rail-card"><h3>' + icon('users') + 'Популярные авторы</h3>' + popularHtml + '</div>' +
          '<div class="card rail-card"><h3>' + icon('tag') + 'Темы</h3><div class="tag-cloud">' + tags.map(t => '<button class="chip" type="button" data-action="search-tag" data-tag="' + esc(t) + '">#' + esc(t) + '</button>').join('') + '</div></div>' +
        '</aside>' +
      '</div>' +
    '</div>';
}

/* ---------- explore ---------- */
function workCardHTML(w) {
  const u = userById(w.userId);
  return '<button class="work-card" type="button" data-action="open-work" data-id="' + w.id + '" aria-label="Открыть работу: ' + esc(w.title) + '">' +
    '<span class="wc-img"><img src="' + imgSrc(w.image) + '" alt="' + esc(w.title) + '"><span class="wc-like">' + icon('heart') + w.likes + '</span></span>' +
    '<span class="wc-body"><strong>' + esc(w.title) + '</strong><span>' + esc(u.name) + ' · ' + esc(w.category || '') + '</span></span></button>';
}
function productCardHTML(p) {
  const u = userById(p.userId);
  const rev = !!p.secret && !(typeof isRevealed === 'function' && isRevealed(p.id));
  return '<article class="prod-card">' +
    '<button class="prod-img' + (rev ? ' secret' : '') + '" type="button" data-action="open-product" data-id="' + p.id + '" aria-label="Открыть товар: ' + esc(p.title) + '"><img src="' + imgSrc(p.image) + '" alt="' + esc(rev ? 'Секретный лот' : p.title) + '"' + (rev ? ' class="secret-img"' : '') + '>' + (rev ? '<span class="secret-badge">' + icon('bag') + 'Сюрприз</span>' : '') + '</button>' +
    '<div class="prod-body"><h3>' + esc(p.title) + '</h3><div class="price">' + money(p.price) + '</div><div class="seller">' + esc(u.name) + '</div>' +
    (rev ? '<button class="btn soft sm" type="button" data-action="reveal-secret" data-id="' + p.id + '">' + icon('eye') + 'Открыть сюрприз</button>' : '<button class="btn primary sm" type="button" data-action="open-product" data-id="' + p.id + '">Заказать</button>') +
    '</div></article>';
}
function serviceCardHTML(s) {
  const u = userById(s.userId);
  const rev = !!s.secret && !(typeof isRevealed === 'function' && isRevealed(s.id));
  const exRef = s.examples && s.examples[0] ? s.examples[0] : s.image;
  return '<article class="prod-card">' +
    '<button class="prod-img' + (rev ? ' secret' : '') + '" type="button" data-action="open-service" data-id="' + s.id + '" aria-label="Открыть услугу: ' + esc(s.title) + '"><img src="' + imgSrc(exRef) + '" alt="' + esc(rev ? 'Секретный лот' : s.title) + '"' + (rev ? ' class="secret-img"' : '') + '>' + (rev ? '<span class="secret-badge">' + icon('bag') + 'Сюрприз</span>' : '') + '</button>' +
    '<div class="prod-body"><h3>' + esc(s.title) + '</h3><div class="price" style="font-size:14px">' + rangeText(s.priceFrom, s.priceTo) + '</div><div class="seller">' + esc(u.name) + ' · срок ' + esc(s.term) + '</div>' +
    (rev ? '<button class="btn soft sm" type="button" data-action="reveal-secret" data-id="' + s.id + '">' + icon('eye') + 'Открыть сюрприз</button>' : '<button class="btn primary sm" type="button" data-action="open-service" data-id="' + s.id + '">Оставить заявку</button>') +
    '</div></article>';
}
function authorCardHTML(u) {
  const works = state.works.filter(w => w.userId === u.id).length;
  return '<article class="card author-card">' +
    '<div class="author-top"><button type="button" data-nav="profile/' + u.id + '" aria-label="Профиль: ' + esc(u.name) + '">' + avatar(u, 46) + '</button>' +
    '<button class="who" type="button" data-nav="profile/' + u.id + '" style="background:none;border:0;padding:0;text-align:left"><strong>' + esc(u.name) + '</strong><span>@' + esc(u.handle) + '</span></button></div>' +
    '<p>' + esc(u.bio) + '</p>' +
    '<div class="author-foot"><span class="small muted">' + followersCount(u.id) + ' подписчиков · ' + works + ' работ</span>' + followBtn(u) + '</div></article>';
}

function exploreResults() {
  const me = meUser();
  if (ui.exploreTab === 'themes' && typeof exploreThemesHTML === 'function') return exploreThemesHTML();
  if (ui.exploreTab === 'ideas' && typeof ideasViewHTML === 'function') return ideasViewHTML();
  const q = (ui.exploreQuery || '').trim().toLowerCase();
  const match = (parts) => !q || parts.join(' ').toLowerCase().includes(q);
  if (ui.exploreTab === 'authors') {
    const list = state.users.filter(u => match([u.name, u.handle, (u.dirs || []).join(' '), u.bio]));
    if (!list.length) return emptyBlock('Никого не нашли', 'Попробуйте другое имя или никнейм.');
    return '<div class="authors-grid">' + list.map(authorCardHTML).join('') + '</div>';
  }
  if (ui.exploreTab === 'shop') {
    const prods = state.products.filter(p => (ui.exploreCat === 'Все' || p.category === ui.exploreCat) && match([p.title, p.desc, p.category, userById(p.userId).name]));
    const sList = state.services.filter(s => (ui.exploreCat === 'Все' || (s.examples && s.examples.some(ref => {
      const w = state.works.find(x => x.image === ref) || null; return w ? w.category === ui.exploreCat : false;
    }))) && match([s.title, s.desc, userById(s.userId).name]));
    const html = '<div class="section-title">Товары · ' + prods.length + '</div>' + (prods.length ? '<div class="prod-grid">' + prods.map(productCardHTML).join('') + '</div>' : '') +
      (sList.length ? '<div class="section-title" style="margin-top:26px">Услуги · ' + sList.length + '</div><div class="prod-grid">' + sList.map(serviceCardHTML).join('') + '</div>' : '');
    if (!prods.length && !sList.length) return emptyBlock('Ничего не нашлось', 'Попробуйте другое слово или выберите категорию «Все».');
    return html;
  }
  const cat = ui.exploreCat || 'Все';
  const list = state.works.filter(w => (cat === 'Все' || w.category === cat) && match([w.title, w.desc, w.collection, w.category, userById(w.userId).name]));
  if (!list.length) return emptyBlock('Ничего не нашлось', 'Попробуйте другое слово или выберите другую категорию.');
  return '<div class="masonry">' + list.map(workCardHTML).join('') + '</div>';
}
function emptyBlock(title, text) {
  return '<div class="empty"><strong>' + esc(title) + '</strong>' + esc(text) + '</div>';
}

function exploreView() {
  const tabs = [['works', 'Работы'], ['authors', 'Авторы'], ['shop', 'Товары и услуги'], ['themes', 'Тема недели'], ['ideas', 'Идеи ИИ']];
  const cats = ui.exploreTab === 'shop' ? SHOP_CATS : CATS;
  const showChips = ui.exploreTab !== 'authors' && ui.exploreTab !== 'themes' && ui.exploreTab !== 'ideas';
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Обзор</h1><p class="sub">Найдите авторов, работы и вещи, которые хочется сохранить.</p></div></div>' +
      (ui.exploreTab !== 'ideas' ? '<div class="search-box">' + icon('search') + '<input id="explore-search" type="search" placeholder="Имя автора, работа, тег или товар" aria-label="Поиск по Bloom Studio" value="' + esc(ui.exploreQuery || '') + '" autocomplete="off"></div>' : '') +
      '<div class="explore-bar"><div class="seg" role="tablist" aria-label="Разделы обзора">' + tabs.map(([v, l]) => '<button class="seg-btn' + (ui.exploreTab === v ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (ui.exploreTab === v) + '" data-action="explore-tab" data-tab="' + v + '">' + l + '</button>').join('') + '</div></div>' +
      (showChips ? '<div class="chips" id="explore-chips" style="margin-bottom:18px">' + cats.map(c => '<button class="chip' + (ui.exploreCat === c ? ' active' : '') + '" type="button" data-action="explore-cat" data-cat="' + esc(c) + '" aria-pressed="' + (ui.exploreCat === c) + '">' + esc(c) + '</button>').join('') + '</div>' : '') +
      '<div id="explore-results">' + exploreResults() + '</div>' +
    '</div>';
}

/* ---------- Идеи для творчества (ИИ-генератор) ---------- */
const IDEA_CATS = ['Живопись', 'Графика', 'Иллюстрация', 'Фотография', 'Дизайн', 'Украшения', 'Керамика', 'Handmade', 'Одежда', 'Елочные игрушки'];
const IDEA_XMAS_SUBJECTS = ['елочный шар с зимним лесом', 'фигурка снегиря на ветке', 'игрушка-домик с тёплым окном', 'ёлочная звезда с узором', 'фигурка кота в снегу', 'шар с северным сиянием', 'игрушка-колокольчик с лентой', 'снежинка из бисера', 'игрушка-каток с фигуркой', 'шишка с золотыми каплями'];
const IDEA_XMAS_METHODS = ['расписать акрилом по стеклу', 'сделать из папье-маше', 'связать крючком с люрексом', 'расписать деревянную заготовку', 'сделать декупаж с кружевом', 'собрать из бисера и бусин', 'слепить из глины с блёстками', 'расписать точечной росписью', 'обернуть бархатом и нитями', 'сделать прозрачной заливкой'];
const IDEA_XMAS_TWISTS = ['добавь снежинки и блёстки', 'сделай серию из трёх игрушек', 'используй только синие и серебряные цвета', 'спрячь внутри маленькое послание', 'добавь съёмную ленту-подвес', 'сделай игрушку с подсветкой', 'упакуй в крафтовую коробочку', 'добавь отпечаток снега', 'сделай мини-версию для ёлки', 'включи узор из зимних ягод'];
const IDEA_IMAGES = {
  xmas: 'assets/ideas/idea-christmas-felt-ornament.jpg',
  ceramics: 'assets/ideas/idea-ceramics.jpg',
  painting: 'assets/ideas/idea-painting.jpg',
  flowers: 'assets/ideas/idea-flowers.jpg',
  handmade: 'assets/ideas/idea-handmade.jpg',
  general: 'assets/ideas/idea-general.jpg'
};
function ideaImageFor(idea) {
  const t = ((idea && ((idea.title || '') + ' ' + (idea.text || '') + ' ' + (idea.cat || ''))) || '').toLowerCase();
  if (/ёлк|елоч|игрушк|новогод|рождеств|снежинк|шар/.test(t)) return IDEA_IMAGES.xmas;
  if (/цвет|гербари|букет|ботаник|сушен|растен/.test(t)) return IDEA_IMAGES.flowers;
  if (/керамик|глин|ваз|горш|чашк|посуд/.test(t)) return IDEA_IMAGES.ceramics;
  if (/handmade|ткан|вышив|текстил|плетен|вязан|украшен/.test(t)) return IDEA_IMAGES.handmade;
  if (/живопис|аквал|картин|пейзаж|натюрморт|график|иллюстрац|рис/.test(t)) return IDEA_IMAGES.painting;
  return IDEA_IMAGES.general;
}
function ideaArtUri(idea) {
  try { return artUri('idea:' + (idea.id || '') + ':' + (idea.cat || ''), 'abstract'); } catch (e) { return ''; }
}
const IDEA_SUBJECTS = ['старый балкон после дождя', 'чайная чашка с трещиной', 'тени фонарей на снегу', 'письмо, которое не отправили', 'рынок ранним утром', 'кот, спящий на чертежах', 'заброшенная оранжерея', 'последний трамвай', 'сушёные цветы в книге', 'лужа с отражением неба', 'старая виниловая пластинка', 'зимний лес на рассвете', 'руки в глине', 'окно с морозным узором', 'мост в тумане', 'велосипед у стены', 'пляж зимой', 'шумный двор из окна', 'гербарий с записями', 'свет из окна на полу'];
const IDEA_METHODS = ['акварелью по мокрой бумаге', 'одной непрерывной линией', 'всего в пяти цветах', 'коллажем из обрывков', 'на тонированной бумаге', 'с жёстким контровым светом', 'крупным планом без лица', 'с эффектом старой плёнки', 'минималистичным силуэтом', 'текстурой отпечатка листа', 'аппликацией из ткани', 'глиной с отпечатком пальцев', 'серебряной нитью', 'мозаикой из кусочков', 'неоновым контуром', 'пастелью на наждачке'];
const IDEA_TWISTS = ['добавь один яркий акцент', 'спрячь в работе маленькое послание', 'сделай серию из трёх кадров', 'используй только найденные материалы', 'переверни композицию вверх ногами', 'включи в работу надпись от руки', 'покажи процесс, а не результат', 'добавь контраст фактур', 'ограничь себя одним источником света', 'сделай работу по мотивам детского рисунка'];
function ideaPick(arr, rnd) { return arr[Math.floor(rnd * arr.length) % arr.length]; }
function generateIdeaSet(n, query, forceCat) {
  const out = [], seen = {};
  const q = String(query || '').trim().slice(0, 80);
  const low = q.toLowerCase();
  const forced = forceCat && forceCat !== 'Все' ? forceCat : null;
  const xmasQ = /ёлк|елоч|елочн|игрушк|новогод|рождеств|снежинк/.test(low);
  const isXmas = forced === 'Елочные игрушки' || xmasQ;
  let cat;
  if (forced) cat = forced;
  else if (xmasQ) cat = 'Елочные игрушки';
  else if (/керамик|глин|ваз|горш|чашк|посуд/.test(low)) cat = 'Керамика';
  else if (/украшен|handmade|ткан|вышив|текстил|вязан/.test(low)) cat = 'Handmade';
  else if (q) cat = 'Своя тема';
  else cat = ideaPick(IDEA_CATS, Math.random());
  const methods = (isXmas ? IDEA_XMAS_METHODS : IDEA_METHODS).slice();
  const twists = (isXmas ? IDEA_XMAS_TWISTS : IDEA_TWISTS).slice();
  if (/ват/.test(low)) methods.unshift('сформировать из ваты, придать форму и расписать акрилом');
  if (/солен|тест/.test(low)) methods.unshift('слепить из солёного теста и раскрасить');
  let guard = 0;
  while (out.length < (n || 6) && guard++ < 500) {
    let subject, method, twist;
    if (q) {
      subject = q;
      method = ideaPick(methods, Math.random());
      twist = ideaPick(twists, Math.random());
    } else if (isXmas) {
      subject = ideaPick(IDEA_XMAS_SUBJECTS, Math.random());
      method = ideaPick(IDEA_XMAS_METHODS, Math.random());
      twist = ideaPick(IDEA_XMAS_TWISTS, Math.random());
    } else {
      subject = ideaPick(IDEA_SUBJECTS, Math.random());
      method = ideaPick(IDEA_METHODS, Math.random());
      twist = ideaPick(IDEA_TWISTS, Math.random());
    }
    const key = subject + method + twist;
    if (seen[key]) continue;
    seen[key] = 1;
    out.push({
      id: uid('idea'),
      cat: cat,
      title: subject.charAt(0).toUpperCase() + subject.slice(1),
      text: q
        ? 'Ваш запрос: «' + q + '». Как сделать: ' + method + '. Идея-вызов: ' + twist + '.'
        : 'Тема: ' + subject + '. Техника: ' + method + '. Вызов: ' + twist + '.',
      tags: [cat, q ? 'по запросу' : 'челлендж', 'идея']
    });
  }
  return out;
}
function ideasViewHTML() {
  if (!ui.ideas || !ui.ideas.length) ui.ideas = generateIdeaSet(6, ui.ideasQuery, ui.ideasCat && ui.ideasCat !== 'Все' ? ui.ideasCat : null);
  const cats = ['Все'].concat(IDEA_CATS);
  const curCat = ui.ideasCat || 'Все';
  const list = curCat === 'Все' ? ui.ideas : ui.ideas.filter(x => x.cat === curCat);
  return '<div class="card ideas-hero">' +
      '<div class="ideas-hero-icon">' + icon('sparkle') + '</div>' +
      '<div class="ideas-hero-text"><strong>Идеи для творчества от ИИ</strong><span>Не знаете, с чего начать? Сгенерируйте свежие темы, техники и маленькие творческие вызовы — или введите свой запрос.</span></div>' +
      '<button class="btn primary" type="button" data-action="ideas-generate">' + icon('sparkle') + 'Сгенерировать ещё</button>' +
    '</div>' +
    '<div class="idea-prompt">' +
      '<input id="ideas-prompt" type="text" maxlength="80" value="' + esc(ui.ideasQuery || '') + '" placeholder="Например: елочные игрушки, керамика, зимний лес…" aria-label="Запрос для генератора идей">' +
      '<button class="btn soft" type="button" data-action="ideas-generate">' + icon('sparkle') + 'По запросу</button>' +
    '</div>' +
    '<div class="chips ideas-chips">' + cats.map(c => '<button class="chip' + (curCat === c ? ' active' : '') + '" type="button" data-action="ideas-cat" data-cat="' + esc(c) + '" aria-pressed="' + (curCat === c) + '">' + esc(c) + '</button>').join('') + '</div>' +
    (list.length ? '<div class="ideas-grid">' + list.map((idea, i) => '<article class="card idea-card">' +
      '<div class="idea-media"><img src="' + esc(ideaImageFor(idea)) + '" alt="Пример работы по теме: ' + esc(idea.title) + '" loading="lazy"></div>' +
      '<div class="idea-top"><span class="chip accent">' + esc(idea.cat) + '</span><span class="idea-num">#' + String(i + 1).padStart(2, '0') + '</span></div>' +
      '<h3>' + esc(idea.title) + '</h3>' +
      '<p>' + esc(idea.text) + '</p>' +
      '<div class="idea-tags">' + (idea.tags || []).map(t => '<span>#' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="idea-actions">' +
        '<button class="btn ghost sm" type="button" data-action="idea-copy" data-id="' + idea.id + '">' + icon('copy') + 'Скопировать</button>' +
        '<button class="btn ghost sm" type="button" data-action="idea-to-create" data-id="' + idea.id + '">' + icon('plus') + 'Взять в работу</button>' +
      '</div>' +
    '</article>').join('') + '</div>' : emptyBlock('Нет идей в этой категории', 'Выберите другую категорию или сгенерируйте новые идеи.'));
}

/* ---------- create ---------- */
function thumbsHTML() {
  if (!ui.pending.length) return '';
  return '<div class="thumbs">' + ui.pending.map((src, i) =>
    '<div class="thumb"><img src="' + src + '" alt="Фото ' + (i + 1) + '"><button type="button" data-action="remove-pending" data-i="' + i + '" aria-label="Убрать фото ' + (i + 1) + '">' + icon('close') + '</button></div>'
  ).join('') + '</div>';
}
function uploadBox(kind, multiple, title, sub, id) {
  return '<label class="upload" for="' + id + '">' + icon('image') + '<strong>' + esc(title) + '</strong><span>' + esc(sub) + '</span>' +
    '<input id="' + id + '" type="file" accept="image/*" ' + (multiple ? 'multiple ' : '') + 'data-upload="' + kind + '" aria-label="' + esc(title) + '"></label>';
}
function storyMusicSuggestHTML(d) {
  const tracks = state.musicTracks || [];
  if (!tracks.length) return '<div class="hint" style="margin-top:8px">В библиотеке пока нет треков — загрузите свой, и он появится в списке песен и в подсказках.</div>';
  const words = String((d && d.caption) || '').toLowerCase().split(/[^a-zа-яё0-9]+/i).filter(w => w.length > 2);
  const score = function (t) {
    const text = ((t.title || '') + ' ' + (t.artist || '')).toLowerCase();
    let n = 0; words.forEach(function (w) { if (text.indexOf(w) !== -1) n += 2; });
    return n;
  };
  const sorted = tracks.slice().sort(function (a, b) { return score(b) - score(a) || (b.at || 0) - (a.at || 0); });
  const offset = ui.musicSuggestPage || 0;
  const picks = [];
  for (let i = 0; i < Math.min(6, sorted.length); i++) picks.push(sorted[(i + offset) % sorted.length]);
  const current = (d && d.musicLabel) || '';
  const all = tracks.slice().sort(function (a, b) { return (a.artist || '').localeCompare(b.artist || '', 'ru') || (a.title || '').localeCompare(b.title || '', 'ru'); });
  const rows = all.map(function (tr) {
    const label = (tr.artist ? tr.artist + ' — ' : '') + tr.title;
    const active = current === label;
    return '<div class="music-row' + (active ? ' active' : '') + '" style="display:flex;align-items:flex-start;gap:8px;padding:9px 0;border-top:1px solid var(--border)">' +
      '<div style="min-width:0;flex:1"><div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(tr.title) + '</div>' +
      '<div class="small muted">' + esc(tr.artist || 'Bloom Studio') + '</div>' +
      '<audio controls preload="none" playsinline src="' + esc(tr.url) + '" style="width:100%;max-width:320px;height:32px;margin-top:6px"></audio></div>' +
      '<button type="button" class="btn ' + (active ? 'primary' : 'ghost') + ' sm" data-action="story-music-pick" data-label="' + esc(label) + '">' + (active ? 'Выбрано' : 'Выбрать') + '</button></div>';
  }).join('');
  return '<div class="music-suggest" style="margin-top:12px">' +
    '<div class="small muted" style="margin-bottom:6px">' + (words.length ? 'Подобрано для вашей истории' : 'Система предлагает из библиотеки') + '</div>' +
    '<div class="chips" style="gap:6px">' + picks.map(function (tr) {
      const label = (tr.artist ? tr.artist + ' — ' : '') + tr.title;
      return '<button type="button" class="chip' + (current === label ? ' accent' : '') + '" data-action="story-music-pick" data-label="' + esc(label) + '">♪ ' + esc(label) + '</button>';
    }).join('') + '</div>' +
    (sorted.length > 6 ? '<button type="button" class="btn ghost sm" style="margin-top:8px" data-action="story-music-more">Другие варианты</button>' : '') +
    '<div class="small muted" style="margin-top:14px;margin-bottom:2px">Песни из библиотеки — нажмите Play, чтобы послушать</div>' +
    '<div class="music-library" style="max-height:280px;overflow:auto">' + rows + '</div>' +
    '</div>';
}

function createView() {
  const tab = ui.createTab || 'post';
  const d = formDrafts[tab] || {};
  ui.pending = (d.images || []).slice();
  const tabs = [['post', 'Публикация'], ['story', 'История'], ['product', 'Товар'], ['service', 'Услуга']];
  const catOpts = ['Иллюстрация', 'Керамика', 'Фотография', 'Графика', 'Дизайн', 'Украшения', 'Handmade', 'Одежда', 'Живопись'];
  const prodCats = ['Керамика', 'Украшения', 'Графика', 'Handmade', 'Одежда'];
  const opt = (list, cur) => list.map(c => '<option' + (c === cur ? ' selected' : '') + '>' + c + '</option>').join('');
  let form = '';
  if (tab === 'post') {
    form = '<form class="card form-card" data-form="post" novalidate>' +
      '<div class="field"><span class="lbl">Фотографии</span>' + uploadBox('post', true, 'Добавьте фото работы', 'JPG, PNG или WebP · до 4 штук · можно перетащить файлы или вставить из буфера (Ctrl+V)', 'f-post-files') + '<div id="pending-thumbs">' + thumbsHTML() + '</div></div>' +
      '<div class="field"><label for="f-post-text">Описание<span class="char-count" data-for="f-post-text" id="count-f-post-text"></span></label><textarea id="f-post-text" maxlength="1000" placeholder="Расскажите о работе: идея, материал, процесс…">' + esc(d.text || '') + '</textarea></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="f-post-cat">Категория</label><select id="f-post-cat">' + opt(catOpts, d.category || 'Иллюстрация') + '</select></div>' +
        '<div class="field"><label for="f-post-tags">Теги</label><input id="f-post-tags" type="text" placeholder="керамика, глазурь, процесс" value="' + esc(d.tags || '') + '"><span class="hint">Через запятую</span></div>' +
      '</div>' +
      '<div class="field"><label for="f-post-vis">Кто увидит</label><select id="f-post-vis"><option value="all"' + (!d.visibility || d.visibility === 'all' ? ' selected' : '') + '>Все пользователи</option><option value="followers"' + (d.visibility === 'followers' ? ' selected' : '') + '>Подписчики</option><option value="private"' + (d.visibility === 'private' ? ' selected' : '') + '>Только я</option></select></div>' +
      '<div class="field"><label for="f-post-schedule">Отложить публикацию (необязательно)</label><input id="f-post-schedule" type="datetime-local"><span class="hint">Если указать будущее время — публикация появится в ленте позже</span></div>' +
      '<div class="check-list">' +
        '<label class="check-line"><input type="checkbox" id="f-post-ba"' + (d.beforeAfter ? ' checked' : '') + '> <span>' + icon('layers') + ' Слайдер «До/После» <span class="hint">первое фото — «До», второе — «После»</span></span></label>' +
        (typeof currentTheme === 'function' ? '<label class="check-line"><input type="checkbox" id="f-post-theme"' + (d.theme ? ' checked' : '') + '> <span>' + icon('sparkle') + ' Тема недели: «' + esc(currentTheme().title) + '»</span></label>' : '') +
      '</div>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Опубликовать</button><button class="btn ghost" type="button" data-action="reset-form">Очистить</button>' + draftStatusHTML() + '</div>' +
      '</form>';
  } else if (tab === 'story') {
    form = '<form class="card form-card" data-form="story" novalidate>' +
      '<div class="field"><span class="lbl">Фото истории<span class="req" aria-hidden="true">*</span></span>' + uploadBox('story', false, 'Выберите одно фото', 'История показывается в ленте сверху и хранится 24 часа · можно перетащить файл', 'f-story-files') + '<div id="pending-thumbs">' + thumbsHTML() + '</div></div>' +
      '<div class="field"><label for="f-story-cap">Подпись<span class="char-count" data-for="f-story-cap" id="count-f-story-cap"></span></label><input id="f-story-cap" type="text" placeholder="Коротко о кадре" maxlength="90" value="' + esc(d.caption || '') + '"></div>' +
      '<div class="field"><label for="f-story-filter">Фильтр</label><select id="f-story-filter"><option value="none">Без фильтра</option><option value="warm">Тёплый</option><option value="cool">Холодный</option><option value="bw">Чёрно-белый</option><option value="sepia">Сепия</option><option value="vivid">Яркий</option></select></div>' +
            '<div class="field"><label for="f-story-music">Музыка</label><input id="f-story-music" type="text" list="f-story-music-list" placeholder="Начните вводить исполнителя или название" value="' + esc(d.musicLabel || '') + '" autocomplete="off"><datalist id="f-story-music-list">' + (state.musicTracks || []).map(function (tr) { var label = (tr.artist ? tr.artist + ' — ' : '') + tr.title; return '<option value="' + esc(label) + '"></option>'; }).join('') + '</datalist><span class="hint">Выберите трек из списка или загрузите свой файл — он появится в библиотеке.</span><div class="form-actions" style="margin-top:8px"><label class="btn ghost sm">' + icon('plus') + 'Загрузить трек<input class="sr" type="file" accept="audio/*" data-upload="music" aria-label="Загрузить трек"></label><button class="btn ghost sm" type="button" data-action="story-music-clear">Убрать музыку</button></div></div>' +
      storyMusicSuggestHTML(d) +
      '<div class="form-actions"><button class="btn primary" type="submit">Добавить историю</button><button class="btn ghost" type="button" data-action="reset-form">Очистить</button>' + draftStatusHTML() + '</div>' +
      '</form>';
  } else if (tab === 'product') {
    form = '<form class="card form-card" data-form="product" novalidate>' +
      '<div class="field"><span class="lbl">Фото товара<span class="req" aria-hidden="true">*</span></span>' + uploadBox('product', false, 'Добавьте фото товара', 'Одно фото · сжимается перед загрузкой · можно перетащить файл', 'f-product-files') + '<div id="pending-thumbs">' + thumbsHTML() + '</div></div>' +
      '<div class="field"><label for="f-prod-title">Название<span class="req" aria-hidden="true">*</span></label><input id="f-prod-title" type="text" placeholder="Например, Ваза «Шамот»" maxlength="80" aria-required="true" value="' + esc(d.title || '') + '"></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="f-prod-price">Цена, ₽<span class="req" aria-hidden="true">*</span></label><input id="f-prod-price" type="number" min="1" step="1" inputmode="numeric" placeholder="4800" aria-required="true" value="' + esc(d.price || '') + '"></div>' +
        '<div class="field"><label for="f-prod-cat">Категория</label><select id="f-prod-cat">' + opt(prodCats, d.category || 'Керамика') + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="f-prod-desc">Описание<span class="char-count" data-for="f-prod-desc" id="count-f-prod-desc"></span></label><textarea id="f-prod-desc" maxlength="600" placeholder="Размер, материал, сроки изготовления…">' + esc(d.desc || '') + '</textarea></div>' +
      '<div class="check-list"><label class="check-line"><input type="checkbox" id="f-prod-secret"' + (d.secret ? ' checked' : '') + '> <span>' + icon('bag') + ' Сюрприз: скрывать фото до заказа <span class="hint">покупатель увидит размытое фото и откроет его сам</span></span></label></div>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Выставить в магазине</button><button class="btn ghost" type="button" data-action="reset-form">Очистить</button>' + draftStatusHTML() + '</div>' +
      '</form>';
  } else {
    form = '<form class="card form-card" data-form="service" novalidate>' +
      '<div class="field"><label for="f-serv-title">Название услуги<span class="req" aria-hidden="true">*</span></label><input id="f-serv-title" type="text" placeholder="Например, Иллюстрация на заказ" maxlength="80" aria-required="true" value="' + esc(d.title || '') + '"></div>' +
      '<div class="field"><label for="f-serv-desc">Описание<span class="char-count" data-for="f-serv-desc" id="count-f-serv-desc"></span></label><textarea id="f-serv-desc" maxlength="600" placeholder="Что входит в работу, сколько правок, что нужно от заказчика…">' + esc(d.desc || '') + '</textarea></div>' +
      '<div class="form-row">' +
        '<div class="field"><label for="f-serv-from">Цена от, ₽<span class="req" aria-hidden="true">*</span></label><input id="f-serv-from" type="number" min="1" step="1" inputmode="numeric" placeholder="3000" aria-required="true" value="' + esc(d.priceFrom || '') + '"></div>' +
        '<div class="field"><label for="f-serv-to">Цена до, ₽</label><input id="f-serv-to" type="number" min="1" step="1" inputmode="numeric" placeholder="12000" value="' + esc(d.priceTo || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label for="f-serv-term">Сроки выполнения</label><input id="f-serv-term" type="text" placeholder="3–7 дней" maxlength="40" value="' + esc(d.term || '') + '"></div>' +
      '<div class="field"><span class="lbl">Примеры работ</span>' + uploadBox('service', true, 'Добавьте примеры', 'До 3 изображений · можно перетащить файлы', 'f-service-files') + '<div id="pending-thumbs">' + thumbsHTML() + '</div></div>' +
      '<div class="check-list"><label class="check-line"><input type="checkbox" id="f-serv-secret"' + (d.secret ? ' checked' : '') + '> <span>' + icon('bag') + ' Сюрприз: скрывать примеры до открытия</span></label></div>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Опубликовать услугу</button><button class="btn ghost" type="button" data-action="reset-form">Очистить</button>' + draftStatusHTML() + '</div>' +
      '</form>';
  }
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Создать</h1><p class="sub">Публикация, история, товар или услуга — всё с одного экрана. Фото сжимаются перед загрузкой, чтобы экономить трафик.</p></div></div>' +
      '<div class="seg" role="tablist" aria-label="Что создать" style="margin-bottom:18px">' + tabs.map(([v, l]) => '<button class="seg-btn' + (tab === v ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (tab === v) + '" data-action="create-tab" data-tab="' + v + '">' + l + '</button>').join('') + '</div>' +
      form +
      '<div class="note" style="max-width:760px;margin-top:16px">' + icon('cloud') + '<span>Загрузка работает с устройства, в том числе с планшета: можно выбрать файлы, перетащить их или вставить из буфера. Черновики сохраняются на этом устройстве автоматически; для публикации на сервер нужен интернет.</span></div>' +
    '</div>';
}
