/* Bloom Studio — core: storage, demo data, generated artwork */
'use strict';

const SAVE_KEY = 'bloom-studio-v1';
const STATE_VERSION = 1;
const CATS = ['Все', 'Живопись', 'Графика', 'Иллюстрация', 'Фотография', 'Дизайн', 'Украшения', 'Керамика', 'Handmade', 'Одежда'];
const SHOP_CATS = ['Все', 'Керамика', 'Украшения', 'Графика', 'Handmade', 'Одежда'];
const STATUS_LABEL = { new: 'Новый', accepted: 'Принят', done: 'Выполнен', completed: 'Завершён', declined: 'Отклонён' };
const STATUS_STEPS = ['new', 'accepted', 'done', 'completed'];

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + '_' + Math.random().toString(36).slice(2, 9);
const icon = (name, cls) => '<svg class="' + (cls || 'ic') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- generated demo artwork (inline SVG, no network) ---------- */
const PALETTES = [
  ['#F2E6DA', '#E8CDBB', '#D9577C', '#22222A', '#F7F1E8', '#7E9C88'],
  ['#EAE6DE', '#D9D3C7', '#C7A15A', '#2B2B31', '#F4EFE6', '#6E7F99'],
  ['#E3E7E2', '#C9D4C8', '#5F8C74', '#26262C', '#F1EFE8', '#D08A6A'],
  ['#23232A', '#2F2F39', '#E0557F', '#F1ECE4', '#B7A6C9', '#F2B56B'],
  ['#F5DDE3', '#EEC2CE', '#C64B74', '#2A2430', '#FBF3F0', '#7B8FB8'],
  ['#E8E3F0', '#D2C8E6', '#6B5FA8', '#22222A', '#F5F1EA', '#E88FA8'],
  ['#EFE7D8', '#DCCBAF', '#A65B3A', '#26221E', '#F8F3EA', '#4F7C82'],
  ['#DDE8EA', '#BCD3D8', '#2F7C8A', '#1D242A', '#F2F0E9', '#E6A23C']
];
const artCache = new Map();

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function artUri(key, kind) {
  kind = kind || 'abstract';
  const ck = key + '|' + kind;
  if (artCache.has(ck)) return artCache.get(ck);
  const h = hashStr(ck), r = rng(h), P = PALETTES[h % PALETTES.length];
  const bg = P[0], bg2 = P[1], a = P[2], ink = P[3], light = P[4], b = P[5];
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const W = 800, H = 1000;
  const fx = n => Math.round(n * 10) / 10;
  let g = '';

  if (kind === 'photo') {
    const hz = 520 + r() * 160;
    g += '<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + bg2 + '"/><stop offset=".62" stop-color="' + light + '"/><stop offset="1" stop-color="' + bg + '"/></linearGradient></defs>';
    g += '<rect width="800" height="1000" fill="url(#sk)"/>';
    g += '<circle cx="' + fx(240 + r() * 320) + '" cy="' + fx(hz - 150 - r() * 110) + '" r="' + fx(64 + r() * 48) + '" fill="' + a + '" opacity=".85"/>';
    for (let i = 0; i < 4; i++) {
      const y = hz + i * 74, amp = 100 - i * 16, col = i === 0 ? a : ink;
      g += '<path d="M0 ' + fx(y + 50) + ' Q 200 ' + fx(y - amp) + ' 400 ' + fx(y + 16) + ' T 800 ' + fx(y - 34) + ' L 800 1000 L 0 1000 Z" fill="' + col + '" opacity="' + (0.22 + i * 0.2) + '"/>';
    }
  } else if (kind === 'ceramic') {
    const col = pick([a, b, light]);
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    g += '<rect y="770" width="800" height="230" fill="' + bg2 + '"/>';
    g += '<ellipse cx="400" cy="806" rx="175" ry="22" fill="' + ink + '" opacity=".16"/>';
    g += '<path d="M330 310 C 330 365, 282 385, 272 480 C 260 600, 304 722, 332 792 L 468 792 C 496 722, 540 600, 528 480 C 518 385, 470 365, 470 310 L 430 310 L 430 246 L 370 246 L 370 310 Z" fill="' + col + '"/>';
    g += '<rect x="362" y="204" width="76" height="46" rx="10" fill="' + col + '"/>';
    g += '<path d="M300 590 Q 400 662 500 590" fill="none" stroke="' + a + '" stroke-width="14" stroke-linecap="round" opacity=".85"/>';
    g += '<path d="M292 470 C 300 420 332 396 362 386" fill="none" stroke="' + light + '" stroke-width="10" stroke-linecap="round" opacity=".5"/>';
    if (r() > 0.45) g += '<ellipse cx="632" cy="782" rx="78" ry="26" fill="' + b + '"/><path d="M556 782 Q 632 868 708 782 Z" fill="' + b + '"/>';
  } else if (kind === 'jewel') {
    const gold = '#D9B26A';
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    g += '<circle cx="400" cy="500" r="300" fill="' + bg2 + '" opacity=".7"/>';
    g += '<path d="M180 190 Q 400 60 620 190" fill="none" stroke="' + ink + '" stroke-width="4" opacity=".35"/>';
    [[290, 430], [510, 430]].forEach(([cx, cy]) => {
      g += '<circle cx="' + cx + '" cy="' + cy + '" r="92" fill="none" stroke="' + gold + '" stroke-width="20"/>';
      g += '<path d="M' + cx + ' ' + (cy + 190) + ' L' + cx + ' ' + (cy + 104) + '" stroke="' + gold + '" stroke-width="8" stroke-linecap="round"/>';
      g += '<path d="M' + (cx - 26) + ' ' + (cy + 150) + ' L' + cx + ' ' + (cy + 116) + ' L' + (cx + 26) + ' ' + (cy + 150) + ' L' + (cx + 18) + ' ' + (cy + 186) + ' L' + (cx - 18) + ' ' + (cy + 186) + ' Z" fill="' + a + '"/>';
      g += '<path d="M' + (cx - 12) + ' ' + (cy + 140) + ' L' + cx + ' ' + (cy + 124) + ' L' + (cx + 4) + ' ' + (cy + 150) + ' Z" fill="' + light + '" opacity=".55"/>';
    });
  } else if (kind === 'fashion') {
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    g += '<circle cx="400" cy="480" r="290" fill="' + bg2 + '"/>';
    g += '<circle cx="400" cy="238" r="56" fill="' + a + '"/>';
    g += '<path d="M332 310 L468 310 L566 430 L524 530 L502 508 L524 830 L276 830 L298 508 L276 530 L234 430 Z" fill="' + ink + '"/>';
    g += '<path d="M400 312 L400 828" stroke="' + light + '" stroke-width="6" opacity=".32"/>';
    g += '<rect x="262" y="862" width="276" height="14" rx="7" fill="' + a + '" opacity=".75"/>';
  } else if (kind === 'wood') {
    const wood = pick(['#C99A6B', '#B98556', '#D8B086']);
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    g += '<rect y="650" width="800" height="350" fill="' + bg2 + '"/>';
    g += '<rect x="150" y="350" width="500" height="340" rx="36" fill="' + wood + '"/>';
    g += '<circle cx="575" cy="520" r="26" fill="' + bg2 + '"/>';
    for (let i = 0; i < 5; i++) {
      const y = 400 + i * 58;
      g += '<path d="M185 ' + y + ' Q 400 ' + (y - 26 + r() * 52) + ' 615 ' + y + '" fill="none" stroke="' + ink + '" stroke-width="4" opacity=".22"/>';
    }
    g += '<ellipse cx="400" cy="726" rx="270" ry="16" fill="' + ink + '" opacity=".18"/>';
  } else if (kind === 'poster') {
    g += '<rect width="800" height="1000" fill="' + light + '"/>';
    g += '<rect x="70" y="90" width="120" height="16" fill="' + ink + '"/>';
    g += '<circle cx="400" cy="410" r="' + fx(190 + r() * 50) + '" fill="' + a + '"/>';
    if (r() > 0.4) g += '<path d="M400 170 L660 690 L140 690 Z" fill="none" stroke="' + ink + '" stroke-width="10"/>';
    g += '<rect x="70" y="720" width="660" height="36" fill="' + ink + '"/>';
    g += '<rect x="70" y="786" width="' + fx(300 + r() * 240) + '" height="18" fill="' + ink + '" opacity=".72"/>';
    g += '<rect x="596" y="90" width="134" height="134" fill="' + b + '"/>';
  } else if (kind === 'line') {
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    for (let i = 0; i < 26; i++) {
      const x1 = r() * 800, y1 = r() * 1000, x2 = r() * 800, y2 = r() * 1000, x3 = r() * 800, y3 = r() * 1000;
      g += '<path d="M' + fx(x1) + ' ' + fx(y1) + ' C ' + fx(x2) + ' ' + fx(y2 - 200) + ', ' + fx(x1 + 220) + ' ' + fx(y3 + 160) + ', ' + fx(x3) + ' ' + fx(y3) + '" fill="none" stroke="' + pick([a, ink, b, a]) + '" stroke-width="' + fx(2 + r() * 5) + '" opacity="' + fx(0.45 + r() * 0.45) + '" stroke-linecap="round"/>';
    }
  } else {
    g += '<rect width="800" height="1000" fill="' + bg + '"/>';
    for (let i = 0; i < 5; i++) {
      g += '<ellipse cx="' + fx(150 + r() * 500) + '" cy="' + fx(180 + r() * 640) + '" rx="' + fx(90 + r() * 170) + '" ry="' + fx(70 + r() * 150) + '" fill="' + pick([a, b, bg2, light]) + '" opacity="' + fx(0.72 + r() * 0.25) + '"/>';
    }
    g += '<path d="M90 ' + fx(320 + r() * 300) + ' Q 400 ' + fx(120 + r() * 260) + ' 710 ' + fx(380 + r() * 280) + '" fill="none" stroke="' + ink + '" stroke-width="10" stroke-linecap="round" opacity=".8"/>';
    g += '<circle cx="' + fx(200 + r() * 400) + '" cy="' + fx(200 + r() * 500) + '" r="' + fx(26 + r() * 30) + '" fill="' + light + '"/>';
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">' + g + '</svg>';
  const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  artCache.set(ck, uri);
  return uri;
}
function imgSrc(ref) {
  if (!ref) return '';
  if (ref.indexOf('art:') === 0) { const p = ref.split(':'); return artUri(p[1], p[2]); }
  return ref;
}

/* ---------- demo state ---------- */
function seedState() {
  const now = Date.now(), H = 3600e3, D = 24 * H;
  const users = [
    { id: 'u_mira', name: 'Мира Ким', handle: 'mira', tone: 0, bio: 'Иллюстратор и керамист. Превращаю тишину в форму: рисую обложки, леплю посуду и верю в медленные вещи.', dirs: ['Иллюстрация', 'Керамика'], links: [{ label: 'Behance', url: 'https://www.behance.net/' }, { label: 'Telegram', url: 'https://telegram.org/' }], following: ['u_lev', 'u_dana', 'u_nika'], saved: [], seenStories: [], avatar: null },
    { id: 'u_lev', name: 'Лев Орлов', handle: 'levorlov', tone: 3, bio: 'Фотограф. Снимаю север, окраины и людей на плёнку. Печатаю редко, но метко.', dirs: ['Фотография'], links: [{ label: 'Портфолио', url: 'https://www.behance.net/' }], following: ['u_dana', 'u_timur'], saved: [], seenStories: [], avatar: null },
    { id: 'u_dana', name: 'Дана Сафина', handle: 'danasafina', tone: 4, bio: 'Дизайнер одежды. Лён, шерсть и немного упрямства. Небольшие капсулы, сшитые вручную.', dirs: ['Одежда', 'Дизайн'], links: [], following: ['u_mira', 'u_lev'], saved: [], seenStories: [], avatar: null },
    { id: 'u_timur', name: 'Тимур Алиев', handle: 'timur.ceramics', tone: 5, bio: 'Керамика малыми партиями. Шамот, молочная глазурь, честные формы.', dirs: ['Керамика', 'Handmade'], links: [], following: ['u_mira'], saved: [], seenStories: [], avatar: null },
    { id: 'u_nika', name: 'Ника Белова', handle: 'nikabel', tone: 7, bio: 'Графический дизайнер и иллюстратор. Плакаты, айдентика, книжные обложки.', dirs: ['Графика', 'Дизайн', 'Иллюстрация'], links: [{ label: 'Behance', url: 'https://www.behance.net/' }], following: ['u_mira', 'u_lev'], saved: [], seenStories: [], avatar: null },
    { id: 'u_sofia', name: 'София Ланге', handle: 'sofialange', tone: 6, bio: 'Ювелир. Серебро, розовый кварц, простые формы. Каждое украшение собираю вручную.', dirs: ['Украшения', 'Handmade'], links: [], following: ['u_mira', 'u_dana'], saved: [], seenStories: [], avatar: null },
    { id: 'u_artem', name: 'Артём Волков', handle: 'artemwood', tone: 2, bio: 'Столярная мастерская. Посуда и мелочи из дуба и ясеня. Масло-воск вместо лака.', dirs: ['Handmade'], links: [], following: ['u_mira'], saved: [], seenStories: [], avatar: null }
  ];

  const posts = [
    { id: 'p1', userId: 'u_lev', text: 'Туман над Катунью в 6:40. Снимал на плёнку, без обработки — только сканирование.', images: ['art:p1:photo'], category: 'Фотография', tags: ['фотография', 'пленка', 'горы'], at: now - 2 * H, likes: ['u_mira', 'u_dana', 'u_nika', 'u_timur'], comments: [{ id: 'c1', userId: 'u_nika', text: 'Свет невероятный. Это средний формат?', at: now - 1.5 * H }, { id: 'c2', userId: 'u_lev', text: 'Он самый. Плёнка осталась с прошлой зимы.', at: now - 1.2 * H }], visibility: 'all' },
    { id: 'p2', userId: 'u_timur', text: 'Новая партия: три вазы из шамота с молочной глазурью. Обжиг был нервным, но результат радует.', images: ['art:p2:ceramic'], category: 'Керамика', tags: ['керамика', 'глазурь', 'процесс'], at: now - 5 * H, likes: ['u_mira', 'u_sofia', 'u_artem'], comments: [{ id: 'c3', userId: 'u_mira', text: 'Глазурь молочная? Очень спокойная форма.', at: now - 4.4 * H }, { id: 'c4', userId: 'u_timur', text: 'Да, молочная, 1240 °C.', at: now - 4 * H }], visibility: 'all' },
    { id: 'p3', userId: 'u_nika', text: 'Серия плакатов для книжного фестиваля. Ищу баланс между строгостью и игрой.', images: ['art:p3a:poster', 'art:p3b:poster', 'art:p3c:poster'], category: 'Графика', tags: ['плакат', 'фестиваль', 'типографика'], at: now - 8 * H, likes: ['u_mira', 'u_lev', 'u_dana', 'u_sofia'], comments: [{ id: 'c5', userId: 'u_dana', text: 'Третий — мой любимый.', at: now - 7 * H }], visibility: 'all' },
    { id: 'p4', userId: 'u_dana', text: 'Капсула «Северный ветер»: лён, шерсть и немного упрямства.', images: ['art:p4:fashion'], category: 'Одежда', tags: ['одежда', 'капсула', 'лен'], at: now - 26 * H, likes: ['u_mira', 'u_lev', 'u_nika'], comments: [], visibility: 'all' },
    { id: 'p5', userId: 'u_sofia', text: 'Серьги «Капля» из серебра с розовым кварцем. Каждая пара — шесть часов работы.', images: ['art:p5:jewel'], category: 'Украшения', tags: ['серебро', 'кварц', 'ручная работа'], at: now - 30 * H, likes: ['u_mira', 'u_dana', 'u_nika', 'u_lev', 'u_artem'], comments: [], visibility: 'all' },
    { id: 'p6', userId: 'u_artem', text: 'Дубовая доска для подачи. Масло-воск, без лака. Люблю, когда дерево остаётся деревом.', images: ['art:p6:wood'], category: 'Handmade', tags: ['дерево', 'дуб', 'посуда'], at: now - 2 * D, likes: ['u_mira', 'u_timur'], comments: [], visibility: 'all' },
    { id: 'p7', userId: 'u_mira', text: 'Этюд для обложки: тишина утра и немножко розового.', images: ['art:p7:abstract'], category: 'Иллюстрация', tags: ['иллюстрация', 'обложка', 'палитра'], at: now - 1 * H, likes: ['u_lev', 'u_nika', 'u_dana', 'u_sofia'], comments: [{ id: 'c6', userId: 'u_nika', text: 'Очень нежная палитра. Возьму в подборку.', at: now - 50 * 60e3 }], visibility: 'all' },
    { id: 'p8', userId: 'u_lev', text: 'Серия «Окраины». Дворик на Заречной, свет уходит за крыши в семь вечера.', images: ['art:p8:photo'], category: 'Фотография', tags: ['город', 'пленка'], at: now - 2 * D + 3 * H, likes: ['u_mira', 'u_dana'], comments: [], visibility: 'all' },
    { id: 'p9', userId: 'u_nika', text: 'Ищу палитру для нового проекта. Молочный, графит и один громкий розовый.', images: ['art:p9:poster'], category: 'Графика', tags: ['цвет', 'палитра', 'процесс'], at: now - 3 * D, likes: ['u_mira', 'u_dana'], comments: [], visibility: 'all' },
    { id: 'p10', userId: 'u_mira', text: 'Кружка-облако. Первая из десяти, которые обещала себе сделать до конца месяца.', images: ['art:p10:ceramic'], category: 'Керамика', tags: ['керамика', 'кружка', 'процесс'], at: now - 4 * D, likes: ['u_timur', 'u_sofia', 'u_artem'], comments: [], visibility: 'all' }
  ];

  const stories = [
    { id: 's1', userId: 'u_lev', ref: 'art:st1:photo', caption: 'Утро на Катуни', at: now - 3 * H, views: [] },
    { id: 's2', userId: 'u_dana', ref: 'art:st2:fashion', caption: 'Примерка капсулы', at: now - 4 * H, views: [] },
    { id: 's3', userId: 'u_timur', ref: 'art:st3:ceramic', caption: 'Обжиг идёт', at: now - 5 * H, views: [] },
    { id: 's4', userId: 'u_nika', ref: 'art:st4:poster', caption: 'Свежий плакат', at: now - 6 * H, views: [] },
    { id: 's5', userId: 'u_sofia', ref: 'art:st5:jewel', caption: 'Новая пара', at: now - 7 * H, views: [] },
    { id: 's6', userId: 'u_mira', ref: 'art:st6:ceramic', caption: 'Сегодня из печи', at: now - 8 * H, views: [] }
  ];

  const works = [
    { id: 'w1', userId: 'u_lev', title: 'Туман, 6:40', collection: 'Север', category: 'Фотография', desc: 'Плёночный кадр с берега Катуни. Утро, туман и никакой обработки, кроме сканирования.', image: 'art:w1:photo', likes: 214, at: now - 3 * D },
    { id: 'w2', userId: 'u_lev', title: 'Окраины', collection: 'Север', category: 'Фотография', desc: 'Серия о дворах и крышах, в которых свет уходит раньше, чем день.', image: 'art:w2:photo', likes: 156, at: now - 9 * D },
    { id: 'w3', userId: 'u_lev', title: 'Портрет №4', collection: 'Люди', category: 'Фотография', desc: 'Портрет на естественном свете у окна мастерской.', image: 'art:w3:photo', likes: 98, at: now - 14 * D },
    { id: 'w4', userId: 'u_nika', title: 'Афиша книжного', collection: 'Плакаты', category: 'Графика', desc: 'Плакат для городского книжного фестиваля. Серия из трёх листов.', image: 'art:w4:poster', likes: 176, at: now - 6 * D },
    { id: 'w5', userId: 'u_nika', title: 'Паттерн «Сад»', collection: 'Плакаты', category: 'Графика', desc: 'Бесконечный паттерн для обложек и упаковки.', image: 'art:w5:poster', likes: 89, at: now - 11 * D },
    { id: 'w6', userId: 'u_nika', title: 'Обложка сборника', collection: 'Плакаты', category: 'Графика', desc: 'Обложка поэтического сборника: строгая сетка и один громкий акцент.', image: 'art:w6:poster', likes: 120, at: now - 18 * D },
    { id: 'w7', userId: 'u_timur', title: 'Ваза «Шамот»', collection: 'Серия «Молочные»', category: 'Керамика', desc: 'Ваза из шамота с молочной глазурью. Высота 28 см.', image: 'art:w7:ceramic', likes: 143, at: now - 4 * D },
    { id: 'w8', userId: 'u_timur', title: 'Чайник «Сфера»', collection: 'Серия «Молочные»', category: 'Керамика', desc: 'Чайник ручной лепки, объём 1,1 л.', image: 'art:w8:ceramic', likes: 102, at: now - 12 * D },
    { id: 'w9', userId: 'u_mira', title: 'Утро', collection: 'Этюды', category: 'Иллюстрация', desc: 'Этюд для обложки: тишина утра и немножко розового.', image: 'art:w9:abstract', likes: 167, at: now - 1 * D },
    { id: 'w10', userId: 'u_mira', title: 'Кружка-облако', collection: 'Этюды', category: 'Керамика', desc: 'Кружка ручной лепки, 320 мл, глазурь «облако».', image: 'art:w10:ceramic', likes: 84, at: now - 5 * D },
    { id: 'w11', userId: 'u_mira', title: 'Тишина', collection: 'Заказные', category: 'Иллюстрация', desc: 'Обложка для сборника рассказов издательства «Тихий двор».', image: 'art:w11:abstract', likes: 121, at: now - 10 * D },
    { id: 'w12', userId: 'u_sofia', title: 'Серьги «Капля»', collection: 'Коллекция «Вода»', category: 'Украшения', desc: 'Серебро 925 и розовый кварц. Вес одной серьги — 4 г.', image: 'art:w12:jewel', likes: 134, at: now - 7 * D },
    { id: 'w13', userId: 'u_dana', title: 'Пальто «Северный ветер»', collection: 'Капсула «Северный ветер»', category: 'Одежда', desc: 'Шерстяное пальто свободного кроя, подкладка из льна.', image: 'art:w13:fashion', likes: 110, at: now - 8 * D },
    { id: 'w14', userId: 'u_artem', title: 'Доска для подачи', collection: 'Столовая', category: 'Handmade', desc: 'Дуб, масло-воск. 42 × 24 см.', image: 'art:w14:wood', likes: 76, at: now - 16 * D }
  ];

  const products = [
    { id: 'pr1', userId: 'u_timur', title: 'Ваза «Шамот»', price: 4800, category: 'Керамика', desc: 'Высота 28 см, шамот, молочная глазурь. Каждая ваза немного отличается по тону — это ручная работа.', image: 'art:pr1:ceramic', at: now - 4 * D },
    { id: 'pr2', userId: 'u_timur', title: 'Чайник «Сфера»', price: 7900, category: 'Керамика', desc: 'Объём 1,1 л, ручная лепка, глазурь внутри и снаружи.', image: 'art:pr2:ceramic', at: now - 12 * D },
    { id: 'pr3', userId: 'u_sofia', title: 'Серьги «Капля»', price: 3200, category: 'Украшения', desc: 'Серебро 925, розовый кварц. Лёгкие, вес одной серьги — 4 г.', image: 'art:pr3:jewel', at: now - 7 * D },
    { id: 'pr4', userId: 'u_nika', title: 'Постер «Сад»', price: 1900, category: 'Графика', desc: 'Плотная бумага 250 г/м², формат 50 × 70 см. Печать по запросу, срок 2–3 дня.', image: 'art:pr4:poster', at: now - 6 * D },
    { id: 'pr5', userId: 'u_nika', title: 'Постер «Тишина»', price: 1900, category: 'Графика', desc: 'Формат 50 × 70 см, бумага 250 г/м². Ограниченный тираж — 30 экземпляров.', image: 'art:pr5:poster', at: now - 15 * D },
    { id: 'pr6', userId: 'u_artem', title: 'Доска из дуба', price: 5600, category: 'Handmade', desc: '42 × 24 см, дуб, масло-воск. Можно мыть тёплой водой и сразу вытирать.', image: 'art:pr6:wood', at: now - 16 * D },
    { id: 'pr7', userId: 'u_dana', title: 'Шоппер из льна', price: 2400, category: 'Одежда', desc: 'Плотный лён, ручная строчка, внутренний карман. Размер 38 × 42 см.', image: 'art:pr7:fashion', at: now - 10 * D },
    { id: 'pr8', userId: 'u_mira', title: 'Кружка-облако', price: 1600, category: 'Керамика', desc: '320 мл, ручная лепка, глазурь «облако».', image: 'art:pr8:ceramic', at: now - 5 * D }
  ];

  const services = [
    { id: 'sv1', userId: 'u_lev', title: 'Портретная съёмка', desc: 'Съёмка на плёнку или цифру — на ваш выбор. Естественный свет, спокойный темп, 30–40 кадров в обработке.', priceFrom: 8000, priceTo: 25000, term: '2–4 дня', examples: ['art:sv1a:photo', 'art:sv1b:photo', 'art:sv1c:photo'], at: now - 20 * D },
    { id: 'sv2', userId: 'u_nika', title: 'Логотип и айдентика', desc: 'Знак, типографика, палитра и короткий гайд по использованию. Два круга правок включены.', priceFrom: 15000, priceTo: 40000, term: '7–14 дней', examples: ['art:sv2a:poster', 'art:sv2b:poster', 'art:sv2c:poster'], at: now - 25 * D },
    { id: 'sv3', userId: 'u_mira', title: 'Иллюстрация на заказ', desc: 'Обложка, постер или серия иллюстраций в спокойной палитре. Работаю по брифу, два круга правок.', priceFrom: 3000, priceTo: 12000, term: '3–7 дней', examples: ['art:sv3a:abstract', 'art:sv3b:abstract', 'art:sv3c:abstract'], at: now - 8 * D },
    { id: 'sv4', userId: 'u_timur', title: 'Керамический набор на заказ', desc: 'Кружки, вазы или набор посуды в вашей палитре. Согласуем форму, глазурь и сроки.', priceFrom: 6000, priceTo: 30000, term: '10–21 день', examples: ['art:sv4a:ceramic', 'art:sv4b:ceramic', 'art:sv4c:ceramic'], at: now - 18 * D }
  ];

  const orders = [
    { id: 'o1', buyerId: 'u_dana', sellerId: 'u_mira', kind: 'service', refId: 'sv3', title: 'Иллюстрация для обложки', price: 8000, status: 'completed', at: now - 12 * D, history: [{ status: 'new', at: now - 12 * D }, { status: 'accepted', at: now - 12 * D + 2 * H }, { status: 'done', at: now - 9 * D }, { status: 'completed', at: now - 8 * D }] },
    { id: 'o2', buyerId: 'u_mira', sellerId: 'u_nika', kind: 'product', refId: 'pr4', title: 'Постер «Сад»', price: 1900, status: 'accepted', at: now - 1 * D, history: [{ status: 'new', at: now - 1 * D }, { status: 'accepted', at: now - 20 * H }] },
    { id: 'o3', buyerId: 'u_artem', sellerId: 'u_mira', kind: 'service', refId: 'sv3', title: 'Иллюстрация для упаковки', price: 6000, status: 'new', at: now - 3 * H, history: [{ status: 'new', at: now - 3 * H }] },
    { id: 'o4', buyerId: 'u_mira', sellerId: 'u_artem', kind: 'product', refId: 'pr6', title: 'Доска из дуба', price: 5600, status: 'done', at: now - 3 * D, history: [{ status: 'new', at: now - 3 * D }, { status: 'accepted', at: now - 3 * D + 1 * H }, { status: 'done', at: now - 20 * H }] }
  ];

  const reviews = [
    { id: 'r1', orderId: 'o1', sellerId: 'u_mira', buyerId: 'u_dana', rating: 5, text: 'Мира сделала обложку даже лучше, чем я представляла: спокойная палитра, аккуратная типографика. Прислала два варианта и быстро внесла правки.', at: now - 3 * D }
  ];

  const threads = [
    { id: 't1', participants: ['u_mira', 'u_lev'], unread: { u_mira: 1 }, messages: [
      { id: 'm1', from: 'u_lev', text: 'Привет! Спасибо, что отметила серию «Окраины».', at: now - 1 * D - 5 * H, status: 'sent' },
      { id: 'm2', from: 'u_mira', text: 'Она потрясающая. Особенно свет на втором кадре.', at: now - 1 * D - 4.6 * H, status: 'sent' },
      { id: 'm3', from: 'u_lev', text: 'Хочешь, отправлю пару кадров в печатном виде?', at: now - 4 * H, status: 'sent' }
    ] },
    { id: 't2', participants: ['u_mira', 'u_dana'], unread: {}, messages: [
      { id: 'm4', from: 'u_dana', text: 'Мира, обложка получилась даже лучше, чем я представляла.', at: now - 8 * D, status: 'sent' },
      { id: 'm5', from: 'u_mira', text: 'Рада! Если нужны правки — скажи.', at: now - 8 * D + 20 * 60e3, status: 'sent' },
      { id: 'm6', from: 'u_dana', text: 'Всё отлично, оставила отзыв.', at: now - 7 * D, status: 'sent' }
    ] }
  ];

  const notifications = [
    { id: 'n1', userId: 'u_mira', type: 'likes', actorId: 'u_lev', text: 'оценил вашу публикацию «Этюд для обложки».', at: now - 1 * H, read: false, link: 'profile/u_mira' },
    { id: 'n2', userId: 'u_mira', type: 'comments', actorId: 'u_nika', text: 'прокомментировала: «Очень нежная палитра. Возьму в подборку.»', at: now - 1.2 * H, read: false, link: 'profile/u_mira' },
    { id: 'n3', userId: 'u_mira', type: 'follows', actorId: 'u_sofia', text: 'подписалась на ваши обновления.', at: now - 5 * H, read: false, link: 'profile/u_sofia' },
    { id: 'n4', userId: 'u_mira', type: 'orders', actorId: 'u_artem', text: 'отметил заказ «Доска из дуба» выполненным. Подтвердите получение.', at: now - 20 * H, read: false, link: 'shop/orders' },
    { id: 'n5', userId: 'u_mira', type: 'reviews', actorId: 'u_dana', text: 'оставила отзыв о заказе «Иллюстрация для обложки»: 5 из 5.', at: now - 3 * D, read: true, link: 'profile/u_mira' }
  ];

  return {
    v: STATE_VERSION,
    currentUserId: 'u_mira',
    users, posts, stories, works, products, services, orders, reviews, threads, notifications, reports: [],
    drafts: {}, queue: [],
    auth: { 'demo@bloom.studio': { password: 'bloom123', userId: 'u_mira' } },
    settings: {
      theme: 'light', eco: true, offline: false, onboarded: true,
      notif: { follows: true, likes: true, comments: true, messages: true, orders: true, reviews: true }
    }
  };
}

function emptyState() {
  const s = { theme: 'light', eco: true, offline: false, onboarded: false, newyear: true, browserNotif: true, notif: { follows: true, likes: true, comments: true, messages: true, orders: true, reviews: true } };
  try {
    const raw = localStorage.getItem('bloom-settings');
    if (raw) {
      const p = JSON.parse(raw);
      if (p && (p.theme === 'dark' || p.theme === 'light' || p.theme === 'system')) s.theme = p.theme;
      if (p && p.notif) Object.assign(s.notif, p.notif);
      if (p && typeof p.eco === 'boolean') s.eco = p.eco;
      if (p && typeof p.onboarded === 'boolean') s.onboarded = p.onboarded;
      if (p && typeof p.newyear === 'boolean') s.newyear = p.newyear;
      if (p && typeof p.browserNotif === 'boolean') s.browserNotif = p.browserNotif;
    }
  } catch (e) { /* storage unavailable */ }
  return {
    v: STATE_VERSION, currentUserId: null,
    users: [], posts: [], stories: [], works: [], products: [], services: [], orders: [], reviews: [], threads: [], notifications: [], reports: [],
    drafts: {}, queue: [], auth: {}, settings: s
  };
}

let state;
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === STATE_VERSION && Array.isArray(s.users) && s.settings) {
        s.drafts = s.drafts || {}; s.queue = s.queue || [];
        s.reports = s.reports || [];
        s.settings.notif = s.settings.notif || {};
        return s;
      }
    }
  } catch (e) { /* storage unavailable or corrupt: fall back to seed */ }
  return seedState();
}
function save() {
  try {
    localStorage.setItem('bloom-settings', JSON.stringify({ theme: state.settings.theme, eco: state.settings.eco, offline: false, onboarded: !!state.settings.onboarded, notif: state.settings.notif, newyear: state.settings.newyear !== false, browserNotif: state.settings.browserNotif !== false }));
  } catch (e) { /* storage unavailable */ }
  if (typeof Backend !== 'undefined' && Backend.mode !== 'demo') return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* quota / sandbox: keep in memory */ }
}

/* ---------- черновики форм создания (localStorage, общие для обоих режимов) ---------- */
const FORM_DRAFT_KEY = 'bloom-form-drafts-v1';
function defaultFormDrafts() {
  return {
    savedAt: 0,
    post: { text: '', category: '', tags: '', visibility: 'all', images: [] },
    story: { caption: '', images: [] },
    product: { title: '', price: '', category: '', desc: '', images: [] },
    service: { title: '', desc: '', priceFrom: '', priceTo: '', term: '', images: [] }
  };
}
function loadFormDrafts() {
  const base = defaultFormDrafts();
  try {
    const raw = localStorage.getItem(FORM_DRAFT_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        if (typeof d.savedAt === 'number') base.savedAt = d.savedAt;
        ['post', 'story', 'product', 'service'].forEach(k => { if (d[k] && typeof d[k] === 'object') Object.assign(base[k], d[k]); });
      }
    }
  } catch (e) { /* ignore */ }
  ['post', 'story', 'product', 'service'].forEach(k => { if (!Array.isArray(base[k].images)) base[k].images = []; });
  return base;
}
let formDrafts = loadFormDrafts();
function persistFormDrafts() {
  formDrafts.savedAt = Date.now();
  try { localStorage.setItem(FORM_DRAFT_KEY, JSON.stringify(formDrafts)); }
  catch (e) {
    try {
      const copy = JSON.parse(JSON.stringify(formDrafts));
      ['post', 'story', 'product', 'service'].forEach(k => { copy[k].images = []; });
      localStorage.setItem(FORM_DRAFT_KEY, JSON.stringify(copy));
    } catch (e2) { /* ignore */ }
  }
}
function readCreateForm(kind) {
  const v = id => { const el = $(id); return el ? el.value : ''; };
  const d = formDrafts[kind];
  if (kind === 'post') { d.text = v('#f-post-text'); d.category = v('#f-post-cat'); d.tags = v('#f-post-tags'); d.visibility = v('#f-post-vis'); }
  else if (kind === 'story') { d.caption = v('#f-story-cap'); d.musicLabel = v('#f-story-music'); d.filter = v('#f-story-filter'); }
  else if (kind === 'product') { d.title = v('#f-prod-title'); d.price = v('#f-prod-price'); d.category = v('#f-prod-cat'); d.desc = v('#f-prod-desc'); }
  else if (kind === 'service') { d.title = v('#f-serv-title'); d.desc = v('#f-serv-desc'); d.priceFrom = v('#f-serv-from'); d.priceTo = v('#f-serv-to'); d.term = v('#f-serv-term'); }
  d.images = ui.pending.slice();
}
function clearFormDraft(kind) {
  formDrafts[kind] = defaultFormDrafts()[kind];
  persistFormDrafts();
}
function draftStatusHTML() {
  const t = formDrafts.savedAt;
  return '<span class="draft-status" id="draft-status">' + icon('check') + (t ? 'Черновик сохранён · ' + fmtTime(t) : 'Черновик сохраняется автоматически') + '</span>';
}
