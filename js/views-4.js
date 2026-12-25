/* Bloom Studio — views part 4: settings, help, palette, onboarding, edit modals */
'use strict';

function settingsView() {
  if (!state.currentUserId) return '<div class="container"><div class="empty"><strong>Настройки доступны после входа</strong>Войдите в аккаунт, чтобы менять оформление, уведомления и данные.</div></div>';
  const me = viewer();
  const theme = state.settings.theme || 'light';
  const themes = [['light', 'Светлая', 'sun'], ['dark', 'Тёмная', 'moon'], ['system', 'Как в системе', 'settings']];
  const notifRows = [['follows', 'Новые подписчики'], ['likes', 'Отметки «Нравится»'], ['comments', 'Комментарии и ответы'], ['messages', 'Новые сообщения'], ['orders', 'Обновления заказов'], ['reviews', 'Новые отзывы']];
  const isDemo = Backend.mode === 'demo';
  try { setTimeout(function () { if (typeof refreshPushStatusUI === 'function') refreshPushStatusUI(); }, 80); } catch (e) { /* ignore */ }
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Настройки</h1><p class="sub">Оформление, трафик, уведомления и аккаунт — всё в одном месте.</p></div></div>' +
      '<div class="settings-wrap">' +
        '<section class="card settings-card"><h2>' + icon('sun') + 'Оформление</h2>' +
          '<div class="theme-seg" role="group" aria-label="Тема оформления">' +
            themes.map(([v, l, ic]) => '<button type="button" class="' + (theme === v ? 'active' : '') + '" data-action="set-theme" data-theme="' + v + '" aria-pressed="' + (theme === v) + '">' + icon(ic) + l + '</button>').join('') +
          '</div>' +
          '<p class="hint">Тема «Как в системе» следует настройке устройства и переключается автоматически.</p>' +
          '<div class="set-row"><span>Экономный режим — не загружать фото в чате автоматически</span>' +
            '<label class="switch"><input type="checkbox" role="switch" data-setting="eco" ' + (state.settings.eco ? 'checked' : '') + ' aria-label="Экономный режим"><span class="track"></span></label></div>' +
          '<div class="set-row"><span>Новогоднее оформление — гирлянда, снег и праздничное настроение</span>' +
            '<label class="switch"><input type="checkbox" role="switch" data-setting="newyear" ' + (typeof newYearOn === 'function' && newYearOn() ? 'checked' : '') + ' aria-label="Новогоднее оформление"><span class="track"></span></label></div>' +
        '</section>' +
        '<section class="card settings-card"><h2>' + icon('bell') + 'Уведомления</h2>' +
          notifRows.map(([k, l]) => '<div class="set-row"><span>' + l + '</span><label class="switch"><input type="checkbox" role="switch" data-setting="notif.' + k + '" ' + (notifAllowed(k) ? 'checked' : '') + ' aria-label="' + l + '"><span class="track"></span></label></div>').join('') +
          '<div class="set-row"><span>Уведомления на телефон и компьютер (приходят, даже когда приложение закрыто)</span>' +
            '<label class="switch"><input type="checkbox" role="switch" data-setting="browserNotif" ' + ((typeof Notification !== 'undefined' && Notification.permission === 'granted') && state.settings.browserNotif !== false ? 'checked' : '') + ' aria-label="Уведомления"><span class="track"></span></label></div>' +
          (isDemo ? '<p class="hint">Сейчас демо-режим: уведомления на телефон не отправляются. Войдите в аккаунт в облачном режиме и включите push.</p>' : '') +
          '<p class="hint" id="push-status">Проверяем состояние push-уведомлений…</p>' +
          '<div class="settings-actions">' +
            ((typeof Notification !== 'undefined' && Notification.permission === 'default' && typeof pushSupported === 'function' && pushSupported()) ? '<button class="btn primary sm" type="button" data-action="notif-allow">Разрешить уведомления</button>' : '') +
            '<button class="btn ghost sm" type="button" data-action="push-test">Проверить уведомление</button></div>' +
          '<p class="hint">На Android откройте сайт в Chrome и включите переключатель — разрешите уведомления, когда браузер спросит. На iPhone уведомления работают только у приложения с экрана «Домой»: Safari → «Поделиться» → «На экран „Домой“» (iOS 16.4+), затем запустите Bloom Studio с иконки и включите переключатель уже в нём. В браузерах внутри Telegram и VK push-уведомления не поддерживаются. История — в разделе «Уведомления».</p>' +
        '</section>' +
        '<section class="card settings-card"><h2>' + icon('user') + 'Аккаунт</h2>' +
          '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' + avatar(me, 44) + '<div style="line-height:1.3;min-width:0"><strong style="display:block;font-size:14.5px">' + esc(me.name) + '</strong><span class="small muted">@' + esc(me.handle) + ' · ' + (isDemo ? 'демо-режим' : 'облако Supabase') + '</span></div></div>' +
          '<p class="hint">Вы остаётесь в аккаунте на этом устройстве, пока не нажмёте «Выйти».</p>' +
          '<div class="settings-actions">' +
            '<button class="btn ghost" type="button" data-action="export-data">' + icon('share') + 'Экспорт моих данных (JSON)</button>' +
            '<button class="btn ghost" type="button" data-action="logout">' + icon('logout') + 'Выйти</button>' +
            '<button class="btn danger" type="button" data-action="delete-account">' + icon('trash') + 'Удалить аккаунт</button>' +
          '</div>' +
        '</section>' +
        '<section class="card settings-card"><h2>' + icon('sparkle') + 'Режим работы</h2>' +
          '<p class="hint">' + (isDemo ? 'Сейчас демо-режим: данные хранятся только в этом браузере.' : 'Сейчас облачный режим: данные синхронизируются через Supabase.') + '</p>' +
          '<div class="settings-actions">' +
            (isDemo ? '<button class="btn ghost sm" type="button" data-action="reset-demo">Сбросить демо-данные</button>' : '') +
            (isDemo && readSupabaseConfig().url && hasSupabaseLib() ? '<button class="btn ghost sm" type="button" data-action="use-supabase">Перейти в облачный режим</button>' : '') +
            (!isDemo ? '<button class="btn ghost sm" type="button" data-action="use-demo">Открыть демо-режим</button>' : '') +
          '</div>' +
        '</section>' +
        '<section class="card settings-card"><h2>' + icon('cloud') + 'Приложение</h2>' +
          '<p class="hint">Bloom Studio можно установить на телефон или компьютер как приложение: оно откроется в отдельном окне и будет работать при слабой сети. Обновления проверяются автоматически при запуске и возвращении в приложение; когда выйдет новая версия, появится кнопка «Обновить».</p>' +
          '<div class="settings-actions"><button class="btn ghost sm" type="button" data-action="install-app">Установить приложение</button><button class="btn ghost sm" type="button" data-action="check-update">Проверить обновления</button></div>' +
        '</section>' +
        '<section class="card settings-card"><h2>' + icon('help') + 'Помощь</h2>' +
          '<p class="hint">Как оформить заказ, что делать без интернета, правила сообщества и горячие клавиши.</p>' +
          '<div class="settings-actions"><button class="btn ghost sm" type="button" data-nav="help">Открыть «Помощь»</button><button class="btn ghost sm" type="button" data-action="open-palette">Командная строка <span class="kbd">Ctrl K</span></button></div>' +
        '</section>' +
      '</div>' +
    '</div>';
}

function helpView() {
  const keys = [['/', 'Поиск по Обзору'], ['N', 'Новая публикация'], ['E', 'Обзор'], ['S', 'Магазин'], ['H', 'Главная'], ['M', 'Сообщения'], ['P', 'Профиль'], ['Ctrl K', 'Командная строка'], ['Esc', 'Закрыть окно'], ['← →', 'Листать истории'], ['?', 'Эта страница']];
  return '' +
    '<div class="container">' +
      '<div class="page-head"><div><h1>Помощь</h1><p class="sub">Коротко о том, как всё устроено в Bloom Studio.</p></div></div>' +
      '<div class="help-grid">' +
        '<section class="card help-card"><h2>' + icon('bag') + 'Как оформить заказ</h2><ul><li>Откройте товар или услугу в «Магазине» и нажмите «Оформить заказ» или «Отправить заявку».</li><li>Заказ появится в «Магазин → Мои заказы», у продавца — тоже.</li><li>Продавец принимает заказ и отмечает выполнение, покупатель подтверждает получение.</li><li>После завершения покупатель может оставить отзыв. Оплата и доставка обсуждаются в переписке.</li></ul></section>' +
        '<section class="card help-card"><h2>' + icon('chat') + 'Что делать без интернета</h2><ul><li>Уже открытые разделы продолжают работать.</li><li>Сообщения, отправленные без сети, ждут в очереди и уходят после восстановления соединения.</li><li>Черновики публикаций, товаров и услуг сохраняются на устройстве автоматически.</li><li>Фото сжимаются перед загрузкой — это экономит трафик.</li></ul></section>' +
        '<section class="card help-card"><h2>' + icon('users') + 'Правила сообщества</h2><ul><li>Выкладывайте только свои работы и указывайте авторство.</li><li>Без спама, оскорблений и обмана покупателей.</li><li>О нарушении можно сообщить кнопкой «Жалоба».</li><li>Модерация рассматривает жалобы и может скрывать материалы.</li></ul></section>' +
        '<section class="card help-card"><h2>' + icon('layers') + 'Портфолио и магазин</h2><ul><li>Работы в портфолио группируются по коллекциям.</li><li>Товары и услуги видны в «Магазине» и в вашем профиле.</li><li>Редактировать и удалять их можно из карточки товара, услуги или работы.</li></ul></section>' +
        '<section class="card help-card"><h2>' + icon('help') + 'Горячие клавиши</h2><div class="help-keys">' + keys.map(([k, d]) => '<span class="kbd">' + k + '</span><span>' + d + '</span>').join('') + '</div><p>Клавиши работают, когда курсор не в поле ввода.</p></section>' +
        '<section class="card help-card"><h2>' + icon('user') + 'Конфиденциальность</h2><ul><li>Личные сообщения видны только участникам диалога.</li><li>Свои данные можно выгрузить в JSON в «Настройках».</li><li>Аккаунт можно удалить в «Настройках» — вместе с ним удаляются публикации, работы и сообщения.</li></ul></section>' +
      '</div>' +
    '</div>';
}

function onboardingModalHTML() {
  const steps = [
    ['1', 'Заполните профиль', 'Имя, описание и направления творчества — чтобы вас находили.', 'onboard-profile', 'Заполнить'],
    ['2', 'Добавьте первую работу', 'Публикация или работа в портфолио — её увидят в ленте и обзоре.', 'onboard-work', 'Создать'],
    ['3', 'Найдите авторов', 'Подпишитесь на интересных людей и сохраняйте работы.', 'onboard-explore', 'Открыть обзор']
  ];
  return modalHead('Добро пожаловать в Bloom Studio') +
    '<div class="modal-body">' +
      '<p class="small muted" style="margin-bottom:4px">Три коротких шага, чтобы начать. Всё можно сделать позже — подсказка останется в «Помощи».</p>' +
      steps.map(s => '<div class="onboard-step"><span class="num">' + s[0] + '</span><div style="flex:1;min-width:0"><strong>' + s[1] + '</strong><span>' + s[2] + '</span></div><button class="btn ghost sm" type="button" data-action="' + s[3] + '">' + s[4] + '</button></div>').join('') +
      '<div class="form-actions" style="margin-top:14px"><button class="btn primary" type="button" data-action="close-modal">Начать</button></div>' +
    '</div>';
}

function notifPromptModalHTML(m) {
  const mode = (m && m.mode) || 'ask';
  let body = '';
  if (mode === 'ask') {
    body = '<div class="modal-body">' +
      '<div style="display:flex;gap:14px;align-items:flex-start">' +
        '<span style="width:48px;height:48px;border-radius:14px;display:grid;place-items:center;flex:none;background:var(--accent-soft);color:var(--accent)">' + icon('bell') + '</span>' +
        '<div style="min-width:0"><strong style="display:block;font-size:16px;margin-bottom:4px">Не пропускайте сообщения и заказы</strong>' +
        '<span class="small muted">Разрешите уведомления — они будут приходить на это устройство, даже когда приложение закрыто. Нажмите «Разрешить», и браузер попросит подтвердить разрешение.</span></div>' +
      '</div>' +
      '<div class="form-actions" style="margin-top:18px"><button class="btn primary" type="button" data-action="notif-allow">' + icon('bell') + 'Разрешить уведомления</button><button class="btn ghost" type="button" data-action="notif-later">Не сейчас</button></div>' +
      '<p class="hint" style="margin-top:10px">Включить или проверить уведомления можно в любой момент в «Настройках → Уведомления».</p>' +
    '</div>';
  } else if (mode === 'denied') {
    body = '<div class="modal-body">' +
      '<p class="small">Уведомления для этого сайта запрещены в настройках браузера. Чтобы включить их, откройте настройки сайта (значок рядом с адресом или в меню браузера), разрешите уведомления и нажмите «Проверить». На Android это «Настройки сайта → Уведомления», на iPhone — «Настройки → Уведомления» для приложения Bloom Studio.</p>' +
      '<div class="form-actions"><button class="btn primary" type="button" data-action="notif-recheck">Я разрешил — проверить</button><button class="btn ghost" type="button" data-action="notif-later">Понятно</button></div>' +
    '</div>';
  } else if (mode === 'manual') {
    body = '<div class="modal-body">' +
      '<div style="display:flex;gap:14px;align-items:flex-start">' +
        '<span style="width:48px;height:48px;border-radius:14px;display:grid;place-items:center;flex:none;background:var(--accent-soft);color:var(--accent)">' + icon('bell') + '</span>' +
        '<div style="min-width:0"><strong style="display:block;font-size:16px;margin-bottom:4px">Включите уведомления в браузере</strong>' +
        '<span class="small muted">Браузер не показал запрос разрешения. Откройте настройки сайта (значок замка или ползунков рядом с адресом) → «Уведомления» → «Разрешить». На Android это «Настройки сайта → Уведомления», на iPhone — «Настройки → Уведомления» для приложения Bloom Studio. Затем нажмите «Я разрешил — проверить».</span></div>' +
      '</div>' +
      '<div class="form-actions" style="margin-top:18px"><button class="btn primary" type="button" data-action="notif-recheck">Я разрешил — проверить</button><button class="btn ghost" type="button" data-action="notif-later">Понятно</button></div>' +
      '<p class="hint" style="margin-top:10px">Проверить состояние можно в «Настройках → Уведомления».</p>' +
    '</div>';
  } else if (mode === 'unsupported') {
    body = '<div class="modal-body">' +
      '<p class="small">' + esc(pushUnsupportedHint()) + '</p>' +
      '<div class="form-actions"><button class="btn primary" type="button" data-action="notif-later">Понятно</button></div>' +
    '</div>';
  } else {
    body = '<div class="modal-body"><p class="small">Уведомления сейчас недоступны. Попробуйте позже.</p><div class="form-actions"><button class="btn primary" type="button" data-action="notif-later">Понятно</button></div></div>';
  }
  return modalHead('Уведомления') + body;
}

const PALETTE_COMMANDS = [
  { id: 'nav-home', label: 'Главная · лента', ic: 'home', path: 'home', hint: 'H' },
  { id: 'nav-explore', label: 'Обзор · работы и авторы', ic: 'compass', path: 'explore', hint: 'E' },
  { id: 'nav-search', label: 'Поиск по Обзору', ic: 'search', path: 'explore-search', hint: '/' },
  { id: 'nav-create-post', label: 'Создать публикацию', ic: 'plus', path: 'create/post', hint: 'N' },
  { id: 'nav-create-product', label: 'Создать товар', ic: 'bag', path: 'create/product' },
  { id: 'nav-create-service', label: 'Создать услугу', ic: 'tag', path: 'create/service' },
  { id: 'nav-shop', label: 'Магазин', ic: 'bag', path: 'shop', hint: 'S' },
  { id: 'nav-orders', label: 'Мои заказы', ic: 'bag', path: 'shop/orders' },
  { id: 'nav-messages', label: 'Сообщения', ic: 'chat', path: 'messages', hint: 'M' },
  { id: 'nav-profile', label: 'Профиль', ic: 'user', path: 'profile', hint: 'P' },
  { id: 'nav-saved', label: 'Сохранённое', ic: 'bookmark', path: 'profile/saved' },
  { id: 'nav-stats', label: 'Статистика автора', ic: 'chart', path: 'profile/stats' },
  { id: 'nav-notifications', label: 'Уведомления', ic: 'bell', path: 'notifications' },
  { id: 'nav-settings', label: 'Настройки', ic: 'settings', path: 'settings' },
  { id: 'nav-help', label: 'Помощь и горячие клавиши', ic: 'help', path: 'help', hint: '?' },
  { id: 'theme', label: 'Переключить тему', ic: 'moon', action: 'toggle-theme' },
  { id: 'logout', label: 'Выйти из аккаунта', ic: 'logout', action: 'logout' }
];

function paletteItemsHTML(q) {
  q = String(q || '').trim().toLowerCase();
  const items = PALETTE_COMMANDS.filter(c => !q || c.label.toLowerCase().indexOf(q) !== -1);
  if (!items.length) return '<div class="palette-empty">Ничего не найдено. Попробуйте «магазин», «создать» или «тема».</div>';
  return items.map(c => '<button class="palette-item" type="button" data-action="palette-go" data-cmd="' + c.id + '">' + icon(c.ic) + '<span>' + esc(c.label) + '</span>' + (c.hint ? '<span class="pi-hint"><span class="kbd">' + c.hint + '</span></span>' : '') + '</button>').join('');
}

function paletteModalHTML() {
  return '<div class="palette-modal">' +
    '<div class="palette-search">' + icon('search') + '<input id="palette-input" type="text" placeholder="Куда перейти или что сделать?" aria-label="Командная строка" autocomplete="off"><span class="kbd">Esc</span></div>' +
    '<div class="palette-list" id="palette-list">' + paletteItemsHTML('') + '</div></div>';
}

function editProductModalHTML(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return modalHead('Редактировать товар') + '<div class="modal-body"><p class="muted">Товар не найден.</p></div>';
  const cats = ['Керамика', 'Украшения', 'Графика', 'Handmade', 'Одежда'];
  return modalHead('Редактировать товар') +
    '<div class="modal-body"><form data-form="edit-product" data-id="' + p.id + '" novalidate style="display:flex;flex-direction:column;gap:16px">' +
      '<div style="display:flex;gap:14px;align-items:center"><img class="edit-preview" src="' + imgSrc(p.image) + '" alt="Текущее фото товара"><span class="small muted">Фото остаётся прежним. Чтобы его заменить, удалите товар и создайте новый.</span></div>' +
      '<div class="field"><label for="eprod-title">Название<span class="req" aria-hidden="true">*</span></label><input id="eprod-title" type="text" value="' + esc(p.title) + '" maxlength="80" aria-required="true"></div>' +
      '<div class="form-row"><div class="field"><label for="eprod-price">Цена, ₽<span class="req" aria-hidden="true">*</span></label><input id="eprod-price" type="number" min="1" step="1" inputmode="numeric" value="' + p.price + '" aria-required="true"></div>' +
      '<div class="field"><label for="eprod-cat">Категория</label><select id="eprod-cat">' + cats.map(c => '<option' + (c === p.category ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div></div>' +
      '<div class="field"><label for="eprod-desc">Описание</label><textarea id="eprod-desc" maxlength="600">' + esc(p.desc || '') + '</textarea></div>' +
      '<label class="check-line"><input type="checkbox" id="eprod-secret"' + (p.secret ? ' checked' : '') + '> <span>' + icon('bag') + ' Сюрприз: скрывать фото до открытия</span></label>' +
      '<p class="form-error" id="eprod-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
    '</form></div>';
}

function editServiceModalHTML(id) {
  const s = state.services.find(x => x.id === id);
  if (!s) return modalHead('Редактировать услугу') + '<div class="modal-body"><p class="muted">Услуга не найдена.</p></div>';
  return modalHead('Редактировать услугу') +
    '<div class="modal-body"><form data-form="edit-service" data-id="' + s.id + '" novalidate style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="field"><label for="eserv-title">Название услуги<span class="req" aria-hidden="true">*</span></label><input id="eserv-title" type="text" value="' + esc(s.title) + '" maxlength="80" aria-required="true"></div>' +
      '<div class="field"><label for="eserv-desc">Описание</label><textarea id="eserv-desc" maxlength="600">' + esc(s.desc || '') + '</textarea></div>' +
      '<div class="form-row"><div class="field"><label for="eserv-from">Цена от, ₽<span class="req" aria-hidden="true">*</span></label><input id="eserv-from" type="number" min="1" step="1" inputmode="numeric" value="' + s.priceFrom + '" aria-required="true"></div>' +
      '<div class="field"><label for="eserv-to">Цена до, ₽</label><input id="eserv-to" type="number" min="1" step="1" inputmode="numeric" value="' + (s.priceTo || '') + '"></div></div>' +
      '<div class="field"><label for="eserv-term">Сроки выполнения</label><input id="eserv-term" type="text" value="' + esc(s.term || '') + '" maxlength="40"></div>' +
      '<label class="check-line"><input type="checkbox" id="eserv-secret"' + (s.secret ? ' checked' : '') + '> <span>' + icon('bag') + ' Сюрприз: скрывать примеры до открытия</span></label>' +
      '<p class="form-error" id="eserv-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
    '</form></div>';
}

function editWorkModalHTML(id) {
  const w = state.works.find(x => x.id === id);
  if (!w) return modalHead('Редактировать работу') + '<div class="modal-body"><p class="muted">Работа не найдена.</p></div>';
  const catOpts = ['Иллюстрация', 'Керамика', 'Фотография', 'Графика', 'Дизайн', 'Украшения', 'Handmade', 'Одежда', 'Живопись'];
  return modalHead('Редактировать работу') +
    '<div class="modal-body"><form data-form="edit-work" data-id="' + w.id + '" novalidate style="display:flex;flex-direction:column;gap:16px">' +
      '<div style="display:flex;gap:14px;align-items:center"><img class="edit-preview" src="' + imgSrc(w.image) + '" alt="Текущее изображение работы"><span class="small muted">Изображение остаётся прежним.</span></div>' +
      '<div class="form-row"><div class="field"><label for="ework-title">Название<span class="req" aria-hidden="true">*</span></label><input id="ework-title" type="text" value="' + esc(w.title) + '" maxlength="80" aria-required="true"></div>' +
      '<div class="field"><label for="ework-col">Коллекция</label><input id="ework-col" type="text" value="' + esc(w.collection || '') + '" maxlength="60"></div></div>' +
      '<div class="field"><label for="ework-cat">Категория</label><select id="ework-cat">' + catOpts.map(c => '<option' + (c === w.category ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="ework-desc">Описание</label><textarea id="ework-desc" maxlength="600">' + esc(w.desc || '') + '</textarea></div>' +
      '<p class="form-error" id="ework-error" role="alert"></p>' +
      '<div class="form-actions"><button class="btn primary" type="submit">Сохранить</button><button class="btn ghost" type="button" data-action="close-modal">Отмена</button></div>' +
    '</form></div>';
}

function profileSavedHTML(u) {
  const me = viewer();
  const ids = me.saved || [];
  const posts = state.posts.filter(p => ids.indexOf(p.id) !== -1).sort((a, b) => b.at - a.at);
  if (!posts.length) {
    return '<div class="empty"><strong>Здесь пока пусто</strong>Нажмите закладку на публикации — она появится здесь, чтобы вернуться к ней позже.<br><button class="btn primary sm" type="button" data-nav="explore">Открыть обзор</button></div>';
  }
  return '<div class="feed-col" style="max-width:640px">' + posts.map(postCardHTML).join('') + '</div>';
}
