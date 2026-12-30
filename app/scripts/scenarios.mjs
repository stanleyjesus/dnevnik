/* Сценарии для сверки экранов (scripts/screens.mjs). Сценарий — название и шаги; шаг — подпись и действие.
   Действие выполняется на эталонной странице и в приложении, после него страницы сравниваются.
   Каждый сценарий начинается с чистого запуска обеих страниц с одними и теми же записями и идёт дважды:
   на примерных данных и на том же дневнике неделей позже. Поэтому шаги не привязаны к конкретным упражнениям:
   поле выбирается по началу его id и номеру, дата — от дня, на котором стоят часы страницы.

   data: 'empty' — один раз на пустом дневнике; 'notes' — примерные данные с сохранённым разбором;
   'tuned' — примерные данные со своими лимитами и методикой в настройке первого профиля;
   size: [ширина, высота] — размер экрана, по умолчанию телефон 390 × 844;
   app: true — сценарий идёт только в приложении (того, что он проверяет, у эталона нет) и проверяет себя сам через expect;
   noStore: true — приложение запускается так, будто база браузера недоступна.

   Как добавить шаг: ['что происходит', действие]. Шаг, после которого в приложении ничего не изменилось, считается ошибкой
   сценария — кроме перезагрузки, смены размера и шага с expect. Посмотреть, что меняет каждый шаг: npm run screens -- --шаги. */
const J = v => JSON.stringify(v);

/* действия */
export const go = view => 'await __t.go(' + J(view) + ');';                                   // открыть вкладку
/* «Настройка» с днями «День N» — две вкладки, «Упражнения» (#setup) и «Профили» (#profiles) (просьба владельца, 1 декабря 2026): MORE — «раскрыть остальные настройки»
   (с днями «День N» — открыть «Профили»), DATA — открыть место, где профили и данные (у эталона — «Настройку», с днями «День N» — «Профили») */
export const MORE = 'await __t.more();', DATA = 'await __t.data();';
/* открыть вкладку из меню: вкладки «Советы» с днями «День N» нет (решение владельца, 25 ноября 2026) — такой шаг идёт через maybe и там пропускается */
export const tab = view => '__t.el(' + J('#tabs a[href="#' + view + '"]') + '); ' + go(view);
/* шаг через меню посреди тренировки: с днями «День N», пока идёт тренировка, меню нет и открыта только она (просьба владельца, 3 декабря 2026) — такой шаг там пропускается */
const offLive = code => maybe('if (document.body.classList.contains("wk-live")) throw new Error("нет меню: идёт тренировка"); ' + code);
/* шаг, который возвращает с «Советов»: с днями «День N» прошлый шаг пропущен, и возвращаться неоткуда — тогда и этот пропускается */
export const fromCoach = code => maybe('__t.el(' + J('#tabs a[href="#coach"]') + '); ' + code);
export const press = (text, n = 0) => '__t.press(' + J(text) + ', ' + n + ');';              // кнопка по её тексту, n — номер среди одинаковых
export const click = (sel, n = 0) => '__t.click(' + J(sel) + ', ' + n + ');';                // элемент по селектору
export const type = (sel, value, n = 0) => '__t.type(' + J(sel) + ', ' + n + ', ' + J(value) + ');';   // ввести в поле
export const typeAll = (sel, value) => '__t.typeAll(' + J(sel) + ', ' + J(value) + ');';     // одно и то же во все подходящие поля
export const clickAll = sel => '__t.clickAll(' + J(sel) + ');';                              // нажать все подходящие кнопки
export const typeDay = (sel, offset, n = 0) => '__t.type(' + J(sel) + ', ' + n + ', __t.day(' + offset + '));';   // ввести дату: 0 — сегодня по часам страницы
export const pick = (sel, value, n = 0) => '__t.pick(' + J(sel) + ', ' + n + ', ' + J(value) + ');';   // выбрать в списке по значению или тексту
export const pickAt = (sel, index, n = 0) => '__t.pickAt(' + J(sel) + ', ' + n + ', ' + index + ');';  // выбрать в списке по номеру пункта, с конца — отрицательный
/* сценарий сборки на «Программе»: 'manual', 'even', 'm:glutes', 'l:bench', 's', 's:bench', 'p' (тройка, только с днями «День N») или место в группе — { prio: 0 } первая группа мышц, { lift: -1 } последнее базовое.
   У эталона это пункт списка «Как собрать», у приложения — кнопка цели и пункт уточняющего списка: помощник знает оба вида */
export const mode = what => 'await __t.mode(' + J(what) + ');';
/* дни недели в мастере (просьба владельца, 6 декабря 2026): отметить ровно эти дни, 1 — понедельник. Помощник снимает лишние и нажимает недостающие так,
   чтобы дней всегда было от двух до четырёх; кнопки ищет на шаге, где выбираются дни (у собранной программы — «Цель и дни», у своей — «Программа») */
export const wdays = (...want) => 'for (let k = 0; k < 10; k++) { const on = [1, 2, 3, 4, 5, 6, 7].filter(d => (__t.at("days"), document).getElementById("pw-" + d).getAttribute("aria-pressed") === "true"), w = ' + J(want) + ', add = w.filter(d => !on.includes(d)), del = on.filter(d => !w.includes(d));'
  + ' if (!add.length && !del.length) break; __t.click("#pw-" + (del.length && (on.length > 2 || !add.length) ? del[0] : add[0]), 0); ' + 'await __t.settle(); }';
/* какие дни недели отмечены в мастере: «Пн,Ср,Пт» */
const WEEK_ON = '[...(__t.at("days"), document).querySelectorAll("#pw button[aria-pressed=true]")].map(b => b.textContent).join()';
export const key = (sel, k, n = 0) => '__t.key(' + J(sel) + ', ' + n + ', ' + J(k) + ');';   // клавиша в поле
export const point = (sel, kind, n = 0, fx = 0.5, fy = 0.5) => '__t.point(' + J(sel) + ', ' + n + ', ' + J(kind) + ', ' + fx + ', ' + fy + ');';   // указатель над элементом
/* палец на графике (chartpick.ts): событие касания в точке at — выражение для страницы, дающее [x, y]; dot(i) — центр i-й точки линии на графике
   упражнения, crossOn(i) — линия выбора стоит на ней, TIP_ON — подсказка графика упражнения видна */
const finger = (sel, kind, at, n = 0) => '{ const [x, y] = ' + at + '; document.querySelectorAll(' + J(sel) + ')[' + n + '].dispatchEvent(new PointerEvent(' + J(kind) + ', { bubbles: ' + (kind !== 'pointerenter' && kind !== 'pointerleave') + ', clientX: x, clientY: y, pointerType: "touch", pointerId: 9, isPrimary: true })); }';
const DOTS = '[...document.querySelectorAll("#ex-detail svg circle[r=\\"4\\"]")]';
const dot = i => '(() => { const b = ' + DOTS + '[' + i + '].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()';
const crossOn = i => 'Math.abs(+document.querySelector("#ex-detail svg line[visibility]").getAttribute("x1") - +' + DOTS + '[' + i + '].getAttribute("cx")) < 0.5 && document.querySelector("#ex-detail svg line[visibility]").getAttribute("visibility") === "visible"';
const TIP_ON = 'document.querySelector("#ex-detail .tip").style.display === "block"';
export const ahead = min => '__t.ahead(' + min + ');';                                        // часы страницы на min минут вперёд до конца шага: время тренировки по кнопкам
export const wait = ms => 'await __t.wait(' + ms + ');';                                      // прошло столько-то времени по часам проверки: срабатывает автосохранение
export const settle = 'await __t.settle();';                                                  // дождаться, пока экран перестанет меняться
export const expect = (cond, what) => '__t.expect(' + cond + ', ' + J(what) + ');';           // условие (код для страницы) должно выполняться
export const maybe = code => '@maybe ' + code;                                                // шаг «если есть»: на других записях такой кнопки может не быть
export const size = (w, h) => '@size ' + w + ' ' + h;                                         // сменить размер экрана
export const RELOAD = '@reload';                                                              // перезагрузить обе страницы

/* вкладки «Профили» нет у эталона и с таблицей дней эталона (с днями «День N» — просьба владельца, 1 декабря 2026): такой шаг идёт через maybe.
   С 3 декабря 2026 (просьба владельца) с днями «День N» в меню пять вкладок: «Профили» открываются из «Ещё» — шаг идёт, когда в меню есть «Ещё»; сама «Ещё» — тоже через maybe */
const TABS = ['overview', 'workout', 'journal', 'progress', 'muscles', 'coach', 'program', 'setup', 'profiles', 'more'];
const tabs = note => TABS.map(v => [v + (note ? ' ' + note : ''), v === 'profiles' ? maybe('__t.el(' + J('#tabs a[href="#more"]') + '); ' + go(v)) : v === 'coach' || v === 'more' ? maybe(tab(v)) : go(v)]);
/* вкладки приложения с днями «День N»: «Советов» там нет (решение владельца, 25 ноября 2026) — для сценариев, которые идут только в приложении */
const APP_TABS = TABS.filter(v => v !== 'coach');
const AUTOSAVE = 2800;                                                                        // черновик сохраняется через 2,5 с после правки
const BIG = [1280, 900];

/* одна тренировка по плану: день программы, дата от часов страницы, базовые — по плану или с недобором, запас в их подходах, подсобка — по 10 повторов */
/* «Завершить» и «Сохранить изменения» сначала кладут запись в хранилище и только потом открывают «Обзор» или «Журнал»; пока запись идёт, экран не меняется,
   и на занятой машине 300 мс тишины (settle) кончались раньше перехода — страница оставалась на «Тренировке». Шаг ждёт, пока она уйдёт с «Тренировки», не дольше 5 с */
const OUT = 'for (let i = 0; i < 100 && location.hash === "#workout"; i++) await __t.pause(50);';
const FINISH = press('Завершить тренировку') + settle + 'if (__t.count("#view .confirm")) ' + press('Завершить') + OUT;
/* кнопка «все подходы по плану» и поля повторов и запаса есть только у подходов по проценту: с днями «День N» базовое в «Массе» идёт по двойной прогрессии, и их нет */
const ifAny = (sel, code) => 'if (__t.count(' + J(sel) + ')) { ' + code + ' }';
/* все подходы по проценту — на заданные повторы: кнопка «Все по N» у эталона и с таблицей дней эталона; в идущей тренировке с днями «День N» подходы
   строками, как у двойной прогрессии, кнопки нет (просьба владельца, 1 декабря 2026) — повторы вводятся в каждую строку: серое число в поле (повторы плана), его нет — из строки цели;
   у top set + backoff (2 декабря 2026) у тяжёлого и лёгких подходов повторы разные — поэтому из поля.
   strict — шаг «если есть»: нет подходов по проценту — шаг пропущен */
const allReps = (strict = false) => 'if (__t.count(".cyc-sets button")) __t.clickAll(".cyc-sets button"); else { const cs = [...document.querySelectorAll("#view .ex")].filter(c => c.querySelector(".cyc-rows"));'
  + (strict ? ' if (!cs.length) throw new Error("нет подходов по проценту");' : '')
  + ' for (const c of cs) { const m = /(\\d+) повтор/.exec(c.querySelector(".ex-meta .goal").textContent); for (const e of c.querySelectorAll("input[id^=\\"cr-\\"]")) { const p = /\\d+/.exec(e.placeholder); __t.type("#" + e.id, 0, p ? p[0] : m[1]); } } }';
/* кнопка замены у упражнения в дне программы: ссылка «заменить» или кнопка «Заменить», но не пункт списка под ней */
const SWAP = '#view button[id^="sw-"]:not([id$="-to"])';
/* новая программа на «Программе» — последняя карточка; пометки строк, которых у программы, которую собрал дневник, нет.
   С днями «День N» новая программа собирается в мастере (просьба владельца, 28 ноября 2026): выражение сначала доводит его до шага, где лежит то,
   что оно читает (__t.at; у эталона и с днями артефакта ничего не делает): выбор цели, времени и дней — шаг «Цель и дни», дни и таблица мышц — шаг «Программа» */
const AT = step => '__t.at(' + J(step) + '), ';
const DRAFT = '(' + AT('prog') + '[...document.querySelectorAll("#view section.card")].pop())';
const NO_TAGS = '![...d.querySelectorAll(".prow .tag")].some(t => /^(новое|перенос|[+−]\\d)/.test(t.textContent))';
const session = (label, slot, offset, reserve, reps, after = '') => [
  [label + ': план', go('workout') + settle + press(slot) + settle + typeDay('#np-date', offset)],
  [label + ': старт', press('Начать тренировку') + (after ? settle + after : '')],
  [label + ': подходы', (reps == null ? allReps() : ifAny('input[id^="cr-"]', typeAll('input[id^="cr-"]', reps))) + (reserve == null ? '' : ifAny('input[id^="cq-"]', typeAll('input[id^="cq-"]', reserve))) + typeAll('input[id^="r-"]', 10)],
  [label + ': завершить', FINISH]
];
/* неделя по программе: часы страницы стоят на среде, поэтому понедельник следующей недели — через 5 дней */
const week = (n, reserve, reps, after) => [...session('неделя ' + n + ', пн', 'Понедельник', 7 * n - 2, reserve, reps, after), ...session('неделя ' + n + ', ср', 'Среда', 7 * n, reserve, reps, after), ...session('неделя ' + n + ', пт', 'Пятница', 7 * n + 2, reserve, reps, after)];
/* заметить на экране текст и потом убедиться, что он встречался: так сценарий сам показывает, что дошёл до нужного правила */
const mark = (text, key) => 'if (document.getElementById("view").innerText.includes(' + J(text) + ')) sessionStorage.setItem(' + J(key) + ', "1");';
const WIDTHS = [[360, 740], [414, 896], [600, 900], [768, 1024], [1024, 768], [1440, 900]];
/* «Сила: пауэрлифтерская тройка» в черновике (r — строки дней): у каждого движения один тяжёлый день по запасу и один лёгкий; день начинается тяжёлым днём
   одного движения, за ним — лёгкий день другого */
const TRIAD_DAYS = 'r.length === 3 && ["Приседания со штангой", "Жим лежа", "Становая тяга"].every(n => r.filter(d => d[0].startsWith(n) && /сила по запасу|тяжёлый день/.test(d[0])).length === 1 && r.filter(d => d[1].startsWith(n + " — лёгкий день")).length === 1)'
  + ' && r.every(d => d[1].split(" — ")[0] !== d[0].replace(/(новое|сила по запасу|тяжёлый день)+$/, ""))';
/* движение, которого ещё нет в журнале, — без веса: атлет вводит его сам (здесь 60 кг) */
const NEW_W = 'for (const e of document.querySelectorAll("input[id^=\\"cw-\\"]")) if (!e.value) __t.type("#" + e.id, 0, 60);';
/* в идущей тренировке цифры плана в пустом поле подхода («8–12», запас) и рамка такого поля полупрозрачные (theme.css, --hint и --hint-line),
   а у вписанного веса рамка сплошная: план не спутать с введёнными числами (просьба владельца, 3 декабря 2026) */
const HINT_FADED = '(() => { const r = [...document.querySelectorAll("#view input[id^=\\"r-\\"]")].find(e => !e.value && e.placeholder && e !== document.activeElement), w = [...document.querySelectorAll("#view input[id^=\\"w-\\"]")].find(e => e.value && e !== document.activeElement);'
  + ' const a = c => { const m = /^rgba\\(.*,\\s*([\\d.]+)\\)$/.exec(c); return m ? +m[1] : 1; };'
  + ' return !!r && !!w && a(getComputedStyle(r, "::placeholder").color) < 0.7 && a(getComputedStyle(r).borderTopColor) < 0.7 && a(getComputedStyle(w).borderTopColor) === 1; })()';
/* памятка поверх начатой тренировки — те же три карточки, что в онбординге: карточек «Время пошло» и «Подбери вес» нет, у карточек — заголовок и одна строка текста, без серой подписи (просьбы владельца, 2 декабря 2026) */
const MEMO3 = 'document.querySelectorAll("#memo-sheet .memo-i").length === 3 && [...document.querySelectorAll("#memo-sheet .memo-i b")].map(b => b.textContent).join() === "Растягивай мышцу,Опускай под контролем,Считай запас" && [...document.querySelectorAll("#memo-sheet .memo-i")].every(e => e.querySelectorAll("p").length === 1)';
/* карточка дня силовой роли в идущей тренировке (просьба владельца, 28 ноября 2026, пункт 10): одна строка схемы и запаса — без списка схемы, числа подходов
   и расчётного максимума; в памятке «Подбери вес» нет и тогда, когда у упражнения тренировки нет веса (движение, которого ещё нет в журнале) */
const ROLE_CARD = expect('!document.querySelector("#view select[id^=\\"cs-\\"], #view input[id^=\\"cn-\\"]") && !document.getElementById("view").textContent.includes("расчётный максимум")'
  + ' && [...document.querySelectorAll("#view .ex")].filter(c => c.querySelector(".cyc, .cyc-rows")).every(c => /^Цель: (\\d+ × \\d+ повтор(а|ов)?, не больше · отметь запас( · (лёгкий день|средний день|день техники|поддержание))?|1 × 4 тяжёлый, потом \\d+ × \\d+ легче · повторов не больше, отметь запас)$/.test(c.querySelector(".ex-meta > span:not(.tag)").textContent)'
  + ' && (q => q.length > 1 && q.every(e => !e.value && e.placeholder === "1–4"))([...c.querySelectorAll("input[id^=\\"cq-\\"]")]))',
  'у дня силовой роли — одна строка цели: «N повторов, не больше · отметь запас» и какой день (у top set — «1 × 4 тяжёлый, потом N × R легче …»), без схемы, числа подходов и расчётного максимума; в поле запаса серым — «1–4» в каждом подходе: подсказка не зовёт в отказ (просьба владельца, 3 декабря 2026)')
  + expect(MEMO3, 'в памятке три карточки: «Подбери вес» нет и у упражнения без веса (просьба владельца, 2 декабря 2026)');

/* для сценариев, которые идут только в приложении */
const box = 'document.getElementById("import-box")';
const loadCopy = text => 'window.__dnevnik.loadBackupText(' + text + ', "copy.json");';
const stored = '(await __t.look()).store';
/* копия прежнего дневника на примерных данных: у второго профиля — три первые тренировки первого (сценарий «копия прежнего дневника поверх программы») */
const OLD_COPY = 'JSON.stringify((b => { b.profiles[1].workouts = b.profiles[0].workouts.slice(0, 3); return b; })(JSON.parse(__t.pack)))';
/* копия поверх записей сначала предлагает «Добавить в историю» (просьба владельца, 29 ноября 2026): замена — через «Заменить всё» */
const ALL = click('#import-all') + settle;
/* встроенный справочник упражнений: сколько упражнений лежит на снарядах, сколько «без снаряда», сообщение внизу экрана.
   С днями «День N» группы «Без снаряда» нет, пока на нём ничего не лежит (просьба владельца, 6 декабря 2026): нет группы — ноль.
   Группы «Штанга» с днями «День N» тоже нет (6 декабря 2026): упражнения на штанге считаются по настройке профиля; shownChips — только то, что видно */
const shownChips = 'document.querySelectorAll("#view .gear-grid .chip").length', looseN = '(document.getElementById("gear-loose-n") || { textContent: "0" }).textContent.trim()';
const chips = '(' + shownChips + ' + (document.getElementById("gear-barbell") ? 0 : Object.values(window.__dnevnik.S.cfg.ex).filter(e => e.mode !== "light" && e.gear === "barbell").length))';
const toastIs = text => 'document.getElementById("toast").textContent === ' + J(text);
/* «Настройка»: группы снарядов и имена профилей в «Профилях» */
const cardsH2 = '[...document.querySelectorAll("#view section.card h2")].map(x => x.textContent).join()';
const gearBoxes = '[...document.querySelectorAll("#view .gear-box")]', profRows = '[...document.querySelectorAll("input[id^=\\"pr-n-\\"]")].map(e => e.value).join()';
/* убрать упражнения из справочника открытого профиля прямо в настройке: кнопки «Убрать» с днями «День N» нет (просьба владельца, 29 ноября 2026) */
const dropEx = (...ids) => go('setup') + settle + '{ const S = window.__dnevnik.S, raw = JSON.parse(JSON.stringify(S.cfgRaw)); for (const id of ' + J(ids) + ') delete raw.ex[id]; S.ui.plan = null; if (S.ui.prog) S.ui.prog.draft = null; await S.db.doc(' + J('config/main') + ').set(raw); }';   // как «Убрать» было: план и черновик программы считаются заново
/* черновик программы: текст первой строки каждого дня — название упражнения вместе с его метками */
const firstRows = '[...' + DRAFT + '.querySelectorAll(".pday")].map(d => (d.querySelector(".prow .pn") || { textContent: "" }).textContent)';
/* то же для профиля, у которого программа уже есть: дни черновика — в последней сетке на странице; по каждому дню — тексты всех строк */
const draftRows = '[...' + DRAFT + '.querySelectorAll(".pday")].map(d => [...d.querySelectorAll(".prow .pn")].map(x => x.textContent))';
/* выбор сценария на «Программе»: какая кнопка цели нажата (mass, force, mix, hand), какие цели есть, что стоит в уточняющем списке и из чего он состоит */
const goalIs = g => '(' + AT('goal') + 'document.getElementById("pg-' + g + '").getAttribute("aria-pressed") === "true" && document.querySelectorAll("#pg button[aria-pressed=true]").length === 1)';
/* название цели — первая строка кнопки: в мастере под ним — что цель даёт (18 декабря 2026) */
const goals = '(' + AT('goal') + '[...document.querySelectorAll("#pg button")].map(b => b.firstChild.textContent).join())';
const listIs = (id, value) => '(' + AT('goal') + 'document.getElementById(' + J(id) + ').value === ' + J(value) + ')';
const listOf = id => '(' + AT('goal') + '[...document.getElementById(' + J(id) + ').options].map(o => o.value).join())';
/* С днями «День N» на шаге «Программа» мастера нет таблицы мышц, счётчика свободных подходов и заметок сборки (выбор владельца, 28 ноября 2026):
   название, лимит недели, подходы в неделю и заметки сценарий берёт у черновика мастера (__dnevnikProg в onboard.ts, только при разработке);
   у эталона и с таблицей дней эталона — из блока «Новая программа», как раньше */
const wizOr = (dom, info) => '(' + AT('prog') + '(document.getElementById("onb") ? window.__dnevnikProg().' + info + ' : ' + dom + '))';
/* название новой программы */
const progTitle = wizOr('(' + DRAFT + '.querySelector("#pn-name") || ' + DRAFT + '.querySelector("h2")).textContent', 'name');
/* заметки сборки — «Что изменилось и почему», и правки атлета в нём — «Поправлено вручную» */
const WHY = wizOr('(document.getElementById("prog-why") || { textContent: "" }).textContent', 'why');
const HAND = wizOr('(document.getElementById("prog-hand") || { textContent: "" }).textContent', 'hand');
/* время на тренировку: минуты каждого дня черновика (из заголовков дней), подпись выбранного лимита недели, настройка профиля в хранилище */
const dayMins = '[...' + DRAFT + '.querySelectorAll(".pday-h .sub")].map(e => { const m = e.textContent.match(/≈ (?:(\\d+) ч)?\\s*(?:(\\d+) мин)?/); return m ? (+m[1] || 0) * 60 + (+m[2] || 0) : 0; })';
/* лимит недели черновика — «В программе N из лимита» под счётчиком свободных подходов: с днями «День N» списка «Подходов в неделю» нет, подходы дневник
   считает от времени, дней и цели (просьба владельца, 25 ноября 2026); нет и выбора отдыха — его дневник ставит упражнению сам */
const capOf = wizOr('+((document.querySelector("#prog-free .sub").textContent.match(/ из (\\d+)/) || [])[1])', 'cap');
const noPicks = '!document.getElementById("pb-budget") && !document.getElementById("prog-rest")';
/* новая программа: сколько подходов в неделю (число в начале её заголовка) и сколько упражнений в самом полном дне */
const draftLine = '(' + DRAFT + '.querySelector("#pn-sets") || ' + DRAFT + '.querySelector(".sec-h .sub")).textContent';
const draftSets = wizOr('parseFloat(' + draftLine + ')', 'sets');
const dayEx = 'Math.max(...[...' + DRAFT + '.querySelectorAll(".pday")].map(d => d.querySelectorAll(".prow").length))';
/* новая программа: «сейчас N» в её заголовке — недельная нагрузка того, что действует сейчас */
const nowLoad = wizOr('((' + draftLine + '.match(/сейчас ([\\d.,]+)/) || [])[1] || "")', 'now');
/* новая программа совпадает с принятой: «Принять программу» выключена, а на последнем шаге мастера вместо неё — «Открыть тренировку» (принимать нечего) */
/* названия дней на вкладке (действующая программа, where = 'tab') или в мастере (новая, 'prog') */
const dayNames = where => '[...(' + AT(where) + 'document).querySelectorAll("#view .pday-h b")].map(b => b.textContent).join()';
const sameProg = '(' + AT('weights') + '(e => e ? e.disabled : !document.getElementById("onb-accept") && !!document.getElementById("onb-go"))(document.getElementById("prog-accept")))';
const accepted = expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'сообщение «Программа принята»');
const cfgMain = '(JSON.parse(' + stored + ').find(x => x[0] === "config/main") || [0, {}])[1]';
const journal = n => expect('document.querySelectorAll(".wo").length === ' + n, 'записей в журнале: ' + n);
/* «Журнал» с днями «День N» (просьба владельца, 3 декабря 2026): недели от новых к старым, в каждой неделе тренировки от последней к первой — по дню недели
   в заголовке записи (неделя — с понедельника по воскресенье); weekTops — заголовки первых записей недель */
const newestFirst = '[...document.querySelectorAll("#view details.week")].every(d => { const n = [...d.querySelectorAll(".wo-h > .row > b")].map(b => ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"].indexOf(b.textContent.split(",")[0])); return n.every((x, i) => x >= 0 && (!i || x <= n[i - 1])); })'
  + ' && [...document.querySelectorAll("#view details.week h2")].map(e => +e.textContent.split(" ")[1]).every((x, i, a) => !i || x < a[i - 1])';
const weekTops = '[...document.querySelectorAll("#view details.week")].map(d => (d.querySelector(".wo-h > .row > b") || { textContent: "" }).textContent).filter(Boolean).slice(0, 2).join(" | ")';
/* карточка упражнения в идущей тренировке по началу названия; тренировки из хранилища; строка плана «Разгибания ног» (поправка «Не делал два раза») */
const exCard = name => '[...document.querySelectorAll("#view .ex")].find(c => c.querySelector("h3").textContent.startsWith(' + J(name) + '))';
/* название упражнения i в идущей тренировке (карусель) */
const planNames = '[...document.querySelectorAll("#view .plan-row .n")].map(e => e.firstChild.textContent)';   // названия упражнений в плане тренировки
/* строки разминки в карточке упражнения (просьба владельца, 1 декабря 2026; ui/warmup.ts): «Р», вес по раскладке, повторы заданы — числом (reps — через запятую),
   с 2 декабря 2026 вместо поля повторов — число и кружок с галкой, поля запаса нет; стоят над рабочими подходами. fresh — ещё ничего не отмечено: галки сняты, ячейки отдыха пустые */
const warmIs = (name, reps, fresh = true) => '(c => { const r = [...c.querySelectorAll(".set.warm")]; return r.map(x => x.querySelector(".warm-r").textContent).join() === ' + J(reps)
  + ' && r.every(x => x.querySelector(".i").textContent === "Р" && /^[\\d.]+$/.test(x.querySelector("input[id^=ww-]").value) && x.querySelectorAll("input").length === 1 && !!x.querySelector(".warm-ok")'
  + (fresh ? ' && x.querySelector(".warm-ok").getAttribute("aria-pressed") === "false" && x.querySelector(".rest-c").hidden' : '') + ')'
  + ' && c.querySelector(".sets > .set:not(.head)") === r[0] && !c.querySelector("p.warm"); })(' + exCard(name) + ')';
const exCardName = i => 'document.querySelectorAll("#view .ex h3")[' + i + '].textContent';   // i — число или выражение на странице
const savedW = 'JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/")).map(x => x[1])';
/* разгибания ног в записи сегодняшней тренировки дня 2 и их строка в «Журнале» (сценарий «тренировка: сделал не все подходы») */
const LEFT_REC = savedW + '.find(w => w.slot === "wed" && w.date === __t.day(0)).items.find(it => it.ex === "leg_ext")';
const LEFT_ROW = '[...document.querySelector("#view .wo").querySelectorAll(".wo-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере")';
/* карточка упражнения идущей тренировки по названию: сама, строка цели и перейти к ней по полосе сверху */
const cardEl = n => '[...document.querySelectorAll("#view .ex")].find(c => c.querySelector("h3").textContent === ' + J(n) + ')';
const goalOfCard = n => cardEl(n) + '.querySelector(".goal").textContent';
const cardOf = n => 'document.getElementById("wk-dot-" + [...document.querySelectorAll("#view .ex")].findIndex(c => c.querySelector("h3").textContent === ' + J(n) + ')).click();' + settle;
/* «сила по запасу»: вес тяжёлого дня движения (83%, у top set — 86%) по записям тренировок, по датам. Правило проверяется по пояснению в карточке идущей тренировки,
   а с днями «День N» пояснения о прошлом разе там нет (просьба владельца, 26 ноября 2026) — тогда по весу: последняя неделя против предыдущей */
const heavyW = id => savedW + '.filter(w => w.items.some(i => i.ex === ' + J(id) + ' && /^8[36]\\//.test(String(i.cyc)))).sort((a, b) => a.date < b.date ? -1 : 1).map(w => Math.max(...String(w.items.find(i => i.ex === ' + J(id) + ' && /^8[36]\\//.test(String(i.cyc))).sets).split(" ").map(s => parseFloat(s) || 0)))';   // в записи: cyc "83/4", подходы "90x4@2 90x4@2 …"; у top set + backoff (2 декабря 2026) — "86/4", самый тяжёлый подход — тяжёлый
const WAS = { up: 'a > b', hold: 'a === b', fail: 'a < b', short: 'a < b' };
const seenW = (key, id, what) => expect('sessionStorage.getItem(' + J(key) + ') === "1" || (t => t.length > 1 && ((a, b) => ' + WAS[key] + ')(t[t.length - 1], t[t.length - 2]))(' + heavyW(id) + ')', what);
/* идущая тренировка каруселью: номер открытой карточки */
const open = '[...document.querySelectorAll("#wk-ex .pslot")].findIndex(x => x.getAttribute("data-off") === "0")';
const CHK = '[...document.querySelectorAll("#view .ex")].find(c => (g => !!g && g.textContent.endsWith(", последний подход — до отказа"))(c.querySelector(".ex-meta .goal")))';   // упражнение с проверкой запаса в идущей тренировке
const skipRow = '([...document.querySelectorAll("#view .plan-row")].find(r => r.textContent.startsWith("Разгибания ног")) || { textContent: "" })';
/* «Начать с пустого листа»; с днями «День N» этой кнопки нет (просьба владельца, 26 ноября 2026) — тогда тренировка по плану */
const startBlank = 'if ([...document.querySelectorAll("#view button")].some(b => b.textContent.trim() === "Начать с пустого листа")) ' + press('Начать с пустого листа') + ' else ' + press('Начать тренировку');
/* онбординг (решение владельца, 25 ноября 2026): какой шаг на экране, видны ли вкладки, строка «что возьмёт дневник» у упражнения */
const onbAt = (n, of) => '!!document.getElementById("onb") && !!document.getElementById("onb-n") && document.getElementById("onb-n").textContent === "Шаг ' + n + ' из ' + of + '"';
/* тур первого входа (просьбы владельца, 18 декабря 2026; tour.ts): открыта карточка i (с 0), у тура номера шага нет; «Пропустить» на карточке ведёт к последней,
   мастер целиком пропускают на шаге «Цель» — до него с последней карточки тура ведёт «Собрать программу» */
const tourAt = i => '!!document.getElementById("onb") && document.getElementById("onb").dataset.step === "tour" && document.getElementById("onb").dataset.card === "' + i + '" && !document.getElementById("onb-n")';
const tourH = '(document.getElementById("onb") && document.querySelector("#onb .tour-txt h2").textContent)';
const SKIP_ALL = click('#onb-tour-skip') + settle + click('#onb-build') + settle + click('#onb-skip');
const TOUR_SWIPE = dx => '(dx => { const c = document.getElementById("onb"), r = c.getBoundingClientRect(), p = (t, x) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: "touch", clientX: x, clientY: r.top + 200 })); p("pointerdown", r.left + r.width / 2); p("pointerup", r.left + r.width / 2 + dx); })(' + dx + ');';   // палец по туру вбок на dx
const DOT = '(i => [...document.querySelectorAll(".pdots button")].map(b => b.getAttribute("aria-current")).join() === [0, 1].map(j => String(j === i)).join())';   // в карусели дней онбординга открыт день i (два дня)
const OPEN = '(i => [...document.querySelectorAll("#onb-days > .pslot")].map(e => e.dataset.off).join() === [0, 1].map(j => String(j - i)).join() && !document.querySelector("#onb-days > .pslot:nth-child(" + (i + 1) + ") > .pclip").inert)';   // открыт день i: остальные — края, его упражнения доступны
const SWIPE = '(dx => { const c = document.getElementById("onb-days"), r = c.getBoundingClientRect(), p = (t, x) => c.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, pointerId: 7, pointerType: "touch", clientX: x, clientY: r.top + 60 })); p("pointerdown", r.left + r.width / 2); for (let k = 1; k <= 4; k++) p("pointermove", r.left + r.width / 2 + dx * k / 4); p("pointerup", r.left + r.width / 2 + dx); })';   // палец по карусели дней вбок на dx
const tabsOff = 'getComputedStyle(document.querySelector(".tabs")).display === "none"';
const PASTED = 'День 1\nЖим штанги лёжа 4×6-8 80 кг\nТяга верхнего блока к груди 3x10\nОтжимания на брусьях 3×12\n\nДень 2:\nПрисед 4×6 @100\nРумынская тяга 3 x (8–10)';
/* вкладка открылась: нарисована, без сообщения о сбое. Ошибку в коде страницы и страницу шире экрана проверка ловит сама на каждом шаге */
const opens = (v, note = '') => [v + (note ? ' ' + note : '') + ': открывается', go(v) + settle + expect('location.hash === "#' + v + '" && !document.querySelector(".banner.crit") && document.querySelector("#view .wrap").children.length > 0', 'вкладка ' + v + ' открылась')];

export const SCENARIOS = [
  { name: 'вкладки, телефон', steps: tabs() },
  { name: 'вкладки, большой экран', size: BIG, steps: tabs() },

  { name: 'тренировка: запись и завершение', steps: [
    ['план', go('workout')],
    ['старт', press('Начать тренировку')],
    /* базовое по волне: подход с запасом; подсобка: в диапазоне, верх диапазона, ниже диапазона */
    ['ввод подходов', ifAny('input[id^="cr-"]', type('input[id^="cr-"]', 5) + type('input[id^="cq-"]', 2)) + type('input[id^="r-"]', 9) + type('input[id^="q-"]', 1) + type('input[id^="r-"]', 12, 1) + type('input[id^="r-"]', 7, 2) + type('input[id^="q-"]', 0, 2)],
    ['перезагрузка до автосохранения: ввод цел', RELOAD],
    ['автосохранение', wait(AUTOSAVE)],
    ['обзор: тренировка идёт', offLive(go('overview'))],
    ['продолжить с обзора', offLive(press('Продолжить'))],
    ['в журнале запись «идёт»', offLive(go('journal'))],
    ['продолжить из журнала', offLive(press('Продолжить'))],
    ['вопрос перед завершением', press('Завершить тренировку')],
    ['вернуться', press('Вернуться')],
    ['завершить', press('Завершить тренировку') + settle + press('Завершить') + OUT],
    ['журнал после тренировки', go('journal')],
    /* то же, что в «журнале» у шага «вместо правки снова план»: после «Завершить» вкладка «Тренировка» иногда успевает отрисоваться посреди перехода
       на «Обзор», ещё без законченной записи, и у той страницы, где это случилось, план остался бы прежним (среда вместо пятницы). Кнопка дня берёт план заново */
    ['новый план', go('workout') + settle + press('Пятница')],
    ['вторая тренировка в тот же день', typeDay('#np-date', 0) + settle + startBlank],
    /* с днями «День N» в идущей тренировке нет карточки «Конец тренировки» с заметкой и «Добавить упражнение» (просьба владельца, 3 декабря 2026): такие шаги там пропускаются */
    ['автосохранение второй', maybe(type('#wk-note', 'вторая за день') + wait(AUTOSAVE))],
    ['отменить вторую: вопрос', press('Отменить')],
    ['отменить вторую: да', press('Удалить тренировку')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'тренировка: план', steps: [
    ['план', go('workout')],
    ['день: пятница', press('Пятница')],
    ['день: понедельник', press('Понедельник')],
    ['день: среда', press('Среда')],
    ['дата на завтра', typeDay('#np-date', 1)],
    ['только по моим правилам', maybe(press('Только по моим правилам'))],
    ['с поправками дневника', maybe(press('С поправками дневника'))],
    ['снять первую поправку', maybe(click('input[id^="pp-"]'))],
    ['снять вторую поправку', maybe(click('input[id^="pp-"]', 1))],
    ['вернуть первую поправку', maybe(click('input[id^="pp-"]'))],
    ['отдых 3 минуты', maybe(pick('#np-rest', 180))],                                  // с днями «День N» выбора отдыха нет: его ставит дневник
    ['пятница', press('Пятница')],
    ['пустой лист', startBlank],
    ['упражнение в пустой лист', maybe(pickAt('#add-ex', 0) + press('Добавить упражнение'))],   // с днями «День N» — по плану, без «Добавить упражнение» (3 декабря 2026)
    ['отменить: вопрос', press('Отменить')],
    ['отменить: вернуться', press('Вернуться')],
    ['отменить: да', press('Отменить') + settle + press('Удалить тренировку')],
    ['план снова', go('workout')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'тренировка: правки по ходу', steps: [
    ['старт', go('workout') + settle + press('Начать тренировку')],
    /* с днями «День N» режима у базового нет, а в «Массе» оно идёт по двойной прогрессии: эти шаги там пропускаются */
    ['режим базового: сила по запасу', maybe(pick('select[id^="goal-"]', 'auto'))],
    ['режим базового: обычная волна', maybe(pick('select[id^="goal-"]', ''))],
    ['вес базового', maybe(type('input[id^="cw-"]', '182,5'))],
    ['схема базового', maybe(pickAt('select[id^="cs-"]', 1))],
    ['число подходов базового', maybe(type('input[id^="cn-"]', 5))],
    ['все подходы по плану', maybe(allReps(true))],
    ['запас в последнем подходе', maybe(type('input[id^="cq-"]', 1, 4))],
    ['поправка: вернуть по правилу', maybe(press('Вернуть по правилу'))],
    ['поправка: применить', maybe(press('Применить'))],
    /* с днями «День N» в идущей тренировке нет диапазона, стрелок и «убрать» (просьба владельца, 26 ноября 2026): эти шаги там пропускаются */
    ['диапазон: нижняя граница', maybe(type('input[id^="rng-"]', 6))],
    ['диапазон: верхняя граница', maybe(type('input[id^="rng-"]', 10, 1))],
    ['диапазон по формуле шага', maybe(click('button[title^="Шаг "]'))],
    ['цель подсобки: 6–10', maybe(pick('select[aria-label="Диапазон по цели"]', 'both'))],
    ['цель подсобки: 8–12', maybe(pick('select[aria-label="Диапазон по цели"]', 'mass'))],
    /* с днями «День N» в идущей тренировке нет «+ Подход», крестика у подхода и заметки к упражнению (просьба владельца, 29 ноября 2026): эти шаги там пропускаются */
    ['добавить подход', maybe(press('Подход'))],
    ['убрать второй подход', maybe(click('button[aria-label="Убрать подход 2"]'))],
    ['упражнение ниже', maybe(click('button[aria-label="Переместить ниже"]'))],
    ['упражнение выше', maybe(click('button[aria-label="Переместить выше"]', 2))],
    /* с днями «День N» в идущей тренировке нет «не делал» (просьба владельца, 3 декабря 2026): упражнение без подходов отмечается при «Завершить» — эти шаги там пропускаются */
    ['не делал', maybe(click('button[aria-label="Отметить «не делал»"]', 3))],
    ['вернуть в тренировку', maybe(click('button[aria-label="Вернуть в тренировку"]'))],
    ['не делал: оставить', maybe(click('button[aria-label="Отметить «не делал»"]', 2))],
    ['убрать упражнение', maybe(click('button[aria-label="Убрать упражнение"]', 4))],
    /* с днями «День N» в идущей тренировке по плану нет «Добавить упражнение» и заметки — карточки «Конец тренировки» нет (просьба владельца, 3 декабря 2026): эти шаги там пропускаются */
    ['упражнение из списка', maybe(pick('#add-ex', 'pec_fly') + press('Добавить упражнение'))],
    ['базовое из списка', maybe(pick('#add-ex', 'bench') + press('Добавить упражнение'))],
    ['новое упражнение: форма', maybe(pick('#add-ex', '__new') + press('Добавить упражнение'))],
    ['новое упражнение: без названия', maybe(press('Сохранить упражнение'))],
    ['новое упражнение: без мышц', maybe(type('#xf-new-n', 'Фермерская прогулка') + press('Сохранить упражнение'))],
    ['новое упражнение: сохранить', maybe(pick('#xf-new-m-forearms', '1') + pick('#xf-new-m-upper_back', '0.5') + type('#xf-new-lo', 10) + type('#xf-new-hi', 15) + click('#xf-new-uni') + press('Сохранить упражнение'))],
    /* с днями «День N» у идущей тренировки нет шапки с датой и днём программы — упражнения идут каруселью (просьба владельца, 28 ноября 2026): эти шаги там пропускаются */
    ['дата тренировки: вчера', maybe(typeDay('#wk-date', -1))],
    ['день программы: пятница', maybe(press('Пт'))],
    ['отдых 2 минуты', maybe(pick('#wk-rest', 120))],
    ['заметка к упражнению', maybe(type('input[id^="ex-note-"]', 'хват уже'))],
    ['заметка к тренировке', maybe(type('#wk-note', 'мало спал'))],
    ['автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки всё на месте', RELOAD],
    ['завершить: вопрос с подсчётом', press('Завершить тренировку')],
    ['завершить', press('Завершить') + OUT],
    ['журнал', go('journal')],
    ['прогресс', go('progress')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'журнал', steps: [
    ['открыть', go('journal')],
    ['свернуть неделю', click('details.week > summary')],
    ['развернуть старую неделю', click('details.week > summary', 4)],
    ['удаление: вопрос', press('Удалить')],
    ['удаление: нет', press('Нет')],
    ['удаление: вопрос у второй записи', press('Удалить', 1)],
    ['удаление: да', click('.wo .btn.sm.danger:not(.ghost)')],
    ['правка: открыть', press('Изменить', 1)],
    ['правка: отмена', press('Отмена')],
    ['правка: открыть снова', press('Изменить', 1)],
    ['правка: повторы, вес, запас', type('input[id^="r-"]', 11) + type('input[id^="w-"]', '42,5', 1) + type('input[id^="q-"]', 3, 1)],
    ['правка: заметки', type('input[id^="ex-note-"]', 'локти ближе', 1) + type('#wk-note', 'спал мало')],
    ['правка: ушёл в журнал, не сохранив', go('journal')],
    ['чужую запись при открытой правке не открыть', press('Изменить', 2)],
    ['правка: вернуться к ней', press('Изменить', 1)],
    ['правка: сохранить', press('Сохранить изменения') + OUT],
    ['вторая правка: дата на сегодня', press('Изменить', 2) + settle + typeDay('#wk-date', 0)],
    /* с днями «День N» в журнале и внутри недели новые сверху (просьба владельца, 3 декабря 2026): третья запись там — тренировка «Дня 1», и ей ставится «День 2»;
       у эталона и с его днями — как было, «Пн» */
    ['вторая правка: день программы', '__t.press([...document.querySelectorAll("button[aria-pressed=\\"true\\"]")].some(b => b.textContent.trim() === "День 1") ? "Ср" : "Пн", 0);'],
    ['вторая правка: убрать упражнение и подход', click('button[aria-label="Убрать упражнение"]', 1) + settle + click('button[aria-label="Убрать подход 1"]')],
    ['вторая правка: сохранить под новой датой', press('Сохранить изменения') + OUT],
    ['удалить запись, открытую на правку', press('Изменить') + settle + go('journal') + settle + press('Удалить') + settle + click('.wo .btn.sm.danger:not(.ghost)')],
    /* план новой тренировки берётся заново кнопкой дня: страница запоминает план при первом показе вкладки «Тренировка», а при «сохранить под новой датой»
       вкладка иногда успевает отрисоваться посреди перехода в журнал, ещё без записи на сегодня, — и у той страницы, где это случилось, план остался бы прежним */
    ['вместо правки снова план', go('workout') + settle + press('Среда')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'обзор', steps: [
    ['обзор', go('overview')],
    ['открыть план', press('Открыть план')],
    ['назад к обзору', go('overview')],
    ['все советы', maybe(click('#view a[href="#coach"]'))],
    ['обзор ещё раз', fromCoach(go('overview'))],
    ['нагрузка по неделям', press('По неделям')],
    ['обзор в третий раз', go('overview')],
    /* с днями «День N» в «Массе» карточек базовых на обзоре нет: базовое идёт по двойной прогрессии, как подсобка (решение владельца, 24 ноября 2026) — тогда прогресс открывается вкладкой */
    ['базовое → его прогресс', 'if (__t.count("button.ex-card")) { ' + click('button.ex-card') + ' } else { ' + go('progress') + ' }'],
    ['обзор в четвёртый раз', go('overview')],
    ['третье базовое → его прогресс', 'if (__t.count("button.ex-card") > 2) { ' + click('button.ex-card', 2) + ' } else { ' + go('progress') + ' }'],
    ['большой экран', size(...BIG)],
    ['обзор на большом экране', go('overview')]
  ] },

  { name: 'второй профиль', steps: [
    ['свой обзор', go('overview')],
    ['открыть второй профиль', pick('#prof', 'p2')],
    ...tabs('у второго профиля').slice(1),                                         // обзор уже открыт
    ['план второго профиля', go('workout')],
    ['старт', press('Начать тренировку')],
    ['ввод', type('input[id^="w-"]', 40) + type('input[id^="r-"]', 12) + type('input[id^="q-"]', 2) + type('input[id^="w-"]', 40, 1) + type('input[id^="r-"]', 11, 1)],
    ['в первый профиль, не дожидаясь сохранения', pick('#prof', 'me')],
    ['свой журнал', go('journal')],
    ['снова второй профиль', pick('#prof', 'p2')],
    /* с днями «День N» идущая тренировка второго профиля открывается сама: пока она идёт, меню нет и других вкладок тоже (просьба владельца, 3 декабря 2026) */
    ['тренировка второго профиля на месте', go('workout') + settle + expect('location.hash === "#workout" && !!document.querySelector(".wk-bar")', 'открыта идущая тренировка второго профиля')],
    ['после перезагрузки открыт второй профиль', RELOAD],
    ['завершить', press('Завершить тренировку') + settle + press('Завершить') + OUT],
    /* код первой версии запоминает план новой тренировки (ui.plan) при первой отрисовке «Тренировки»; если она случается в миг перехода
       после «Завершить», раньше, чем в список попала только что сохранённая тренировка, план остаётся на прежнем дне — у эталона
       «Среда, 12 ноября» вместо «Пятница, 14 ноября» (на GitHub 26 и 29 ноября и 1 декабря 2026). Код эталона не правится,
       поэтому вкладки после первой тренировки смотрятся после перезагрузки: запомненного плана у страниц нет */
    ['после завершения — перезагрузка', RELOAD],
    ...tabs('у второго профиля после первой тренировки').slice(1),
    ['в первый профиль', pick('#prof', 'me')],
    ['свой обзор прежний', go('overview')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* только в приложении: пустой дневник начинается со встроенного справочника упражнений, разложенного по снарядам.
     Программу можно собрать сразу; в хранилище список попадает только с первым сохранением настройки */
  { name: 'пустой дневник', data: 'empty', app: true, steps: [
    /* (решение владельца, 25 ноября 2026) пустой профиль начинается с онбординга — с 18 декабря 2026 с тура (просьбы владельца); «Пропустить» на шаге «Цель» возвращает прежний пустой «Обзор» */
    ['обзор: онбординг вместо пустого обзора', go('overview') + settle + expect(tourAt(0), 'онбординг, первая карточка тура') + expect(tabsOff, 'вкладок не видно') + expect(stored + ' === "[]"', 'в хранилище пусто')],
    /* (решение владельца, 25 ноября 2026) в карточке пустого «Обзора» две кнопки: «Собрать программу» открывает онбординг, вторая — резервная копия */
    ['пропустить: пустой обзор с двумя кнопками', SKIP_ALL + settle + expect('!!document.querySelector(".card.empty")', 'карточка «В дневнике пока пусто»')
      + expect('[...document.querySelectorAll(".card.empty .btn")].map(b => b.id + ":" + b.textContent).join() === "onb-again:Собрать программу,import-first:Загрузить резервную копию"', 'в карточке две кнопки: «Собрать программу» и «Загрузить резервную копию»') + expect('!(' + tabsOff + ')', 'вкладки на месте')
      /* (просьба владельца, 28 ноября 2026) блоки статистики видны и без тренировок — с подписью, когда в них появятся числа */
      + expect('document.querySelector("#soon-tiles").textContent === "Тренировок записано0пока ни одной" + "Индекс силы–появится после первой тренировки" && document.getElementById("soon-muscles").textContent.includes("Появится, когда пройдёт первая неделя с тренировками")', 'плитки и «Нагрузка по мышцам» на месте, с подписью «появится»')],
    ['собрать программу: снова онбординг', click('#onb-again') + settle + expect(onbAt(1, 4) + ' && ' + tabsOff, 'онбординг сразу на шаге «Цель и дни», шаг 1 из 4, без вкладок: тур уже был')],
    ['и снова пропустить', click('#onb-skip') + settle + expect('!!document.querySelector(".card.empty")', 'карточка «В дневнике пока пусто»')],
    ...APP_TABS.slice(1).map(v => opens(v)),
    ['настройка: справочник заполнен и разложен по снарядам', go('setup') + settle + expect(chips + ' === 78', '78 упражнений на снарядах') + expect(looseN + ' === "0"', '«без снаряда» пусто')
      + expect('!!document.getElementById("gear-g_pullup")', 'есть снаряд «Подтягивания»') + expect('!document.getElementById("starter-tools")', 'кнопок справочника нет: раскладывать и добавлять нечего')
      + expect(stored + ' === "[]"', 'список встроен: в хранилище по-прежнему пусто')
      /* (просьба владельца, 1 декабря 2026) «Настройка» — две вкладки: на «Упражнениях» только упражнения, свёрнутой строки нет */
      + expect(cardsH2 + ' === "Упражнения" && !document.getElementById("setup-more")', 'на «Упражнениях» одна карточка — упражнения, свёрнутой строки нет')],
    ['профили: блока «Лимиты и методика» нет', go('profiles') + settle + expect('!document.getElementById("st-start") && !document.getElementById("view").textContent.includes("Лимиты и методика")', 'на «Профилях» нет лимитов и методики')
      /* (просьба владельца, 29 ноября 2026) «Что беречь» — в мастере, справочник зашит в приложение; с 1 декабря 2026 профили и данные — своя вкладка */
      + expect(cardsH2 + ' === "Профили,Данные"', 'на «Профилях» два раздела: профили и данные')],
    /* с днями «День N» на «Программе» вместо блока сборки — кнопка, которая открывает мастер (просьба владельца, 28 ноября 2026) */
    ['программа: кнопка «Собрать программу»', go('program') + settle + expect('document.getElementById("prog-new").textContent === "Собрать программу" && !document.getElementById("onb")', 'на «Программе» пустого дневника — кнопка «Собрать программу», мастер не открыт')],
    ['своя программа: в списке дня — весь справочник', mode('manual') + settle + expect('__t.wizStep() === "own:prog" && ' + tabsOff, 'мастер на весь экран, без вкладок: «Своя программа» — сразу дни')
      + expect('document.querySelectorAll("#pa-mon option").length === 78', 'в списке дня 1 — 78 упражнений')],
    ['цели: масса, сила, гибрид', expect(goals + ' === "Масса,Сила,Гибрид"', 'три кнопки цели: в справочнике есть базовые, поэтому сила и гибрид на месте')],
    /* в «Массе» базовые справочника с нуля сами не встают (решение владельца, 25 ноября 2026): упражнения подбираются по мышцам из остального справочника */
    ['равномерно: без базовых, упражнения по мышцам', mode('even') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'even'), 'цель «Масса», в списке — «Всем поровну»')
      + expect('(__t.at("prog"), document).querySelectorAll("#view .prow").length >= 15', 'в черновике не меньше 15 упражнений')
      + expect('![...[...document.querySelectorAll("#view section.card")].pop().querySelectorAll(".prow .pn")].some(e => /^(Жим лежа|Жим ногами|Подтягивания)(новое|$)/.test(e.textContent))', 'жима лежа, жима ногами и подтягиваний в черновике нет')
      + expect('!' + WHY + '.includes("Базовые — первыми")', 'заметки «Базовые — первыми» нет')],
    ['пауэрбилдинг с нуля: жим лежа', mode('l:bench') + settle + 'const r = ' + firstRows + ';'
      + expect(goalIs('mix') + ' && ' + listOf('pl') + ' === "l:bench,l:squat,l:leg_press,l:pullup,l:deadlift,l:hip_thrust,l:ohp,l:barbell_curl"', 'цель «Гибрид», в списке — восемь движений целей (пункт 8, 24 ноября 2026), первое — жим лежа')
      + expect('r[0].startsWith("Жим лежа") && /сила по запасу|тяжёлый день/.test(r[0])', 'понедельник начинается с жима лежа на силу по запасу')
      + expect('!' + draftRows + '.flat().some(t => t.includes("поддержание"))', 'остальные базовые по умолчанию — как подсобка, без поддержания (вывод 5 аудита)')
      + expect('r[2].startsWith("Жим лежа — лёгкий день")', 'пятница начинается с лёгкого дня жима')
      + expect('document.getElementById("view").textContent.includes("Подтягивания") && !(__t.at("goal"), document).getElementById("po-grow")', 'подтягивания в программе; переключателя «Остальные базовые» нет — они как подсобка (просьба владельца, 6 декабря 2026)')
      + expect('![...(__t.at("prog"), document).querySelectorAll("#view .pday")].some(g => g.textContent.includes("undefined"))', 'в днях программы нет «undefined»')],
    /* в заметке «Новое …: лёгкий день» стоит «undefined × 8–12» — ошибка текста, которая есть и в артефакте (эталонный вывод test_prog); новых таких строк правило о базовых не добавляет */
    ['что изменилось и почему', expect(WHY + '.includes("Базовые — первыми в своих днях: Жим лежа (день 1)") && !' + WHY + '.includes("Жим ногами (день 2)")', 'заметка о базовых: по проценту — только жим лежа, остальные базовые — как подсобка (вывод 5 аудита)')
      + expect('!' + WHY + '.includes("undefined")', 'в заметках нет «undefined»: строки артефакта «лёгкий день — undefined × 8–12» в приложении нет')],
    ['принять программу', click('#prog-accept') + settle + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'сообщение «Программа принята»')
      + 'const d = JSON.parse(' + stored + ');' + expect('d.length === 1 && d[0][0] === "config/main" && Object.keys(d[0][1].ex).length === 79 && d[0][1].program.focus === "bench" && d[0][1].ex.bench.goal === "auto" && d[0][1].gear.g_pullup.step === 1',
        'в хранилище одна запись: настройка со справочником, лёгким днём, снарядом «Подтягивания» и программой вокруг жима лежа')],
    ['обзор: первая тренировка по программе', go('overview') + settle + expect('document.getElementById("view").textContent.includes("Первая тренировка")', 'карточка «Первая тренировка»')
      + expect('!!document.getElementById("soon-tiles") && !!document.getElementById("soon-muscles") && [...document.querySelectorAll("#fav .ex-card.soon .nm")].map(e => e.firstChild.textContent).join() === "Жим лежа" && document.querySelectorAll("#fav .fav-add").length === 2', 'и до первой тренировки — плитки, «Топ упражнения» с жимом лежа (вместо «Базовых», 2 декабря 2026) и «Нагрузка по мышцам», с подписью «появится»')],
    ['известный максимум жима ногами', go('setup') + settle + type('#kw-max-leg_press', 200) + settle + expect('document.getElementById("kw-out-leg_press").textContent.includes("(от максимума 200)")', 'стартовый вес считается от названного максимума: жим ногами в «Гибриде» — как подсобка, по повторам (вывод 5 аудита)')],
    ['план', go('workout') + settle + expect('document.getElementById("view").textContent.includes("Начать тренировку")', 'план первой тренировки')],
    ['старт', press('Начать тренировку')],
    ['подходы', allReps() + typeAll('input[id^="w-"]', 20) + typeAll('input[id^="r-"]', 10)],
    ['завершить', FINISH],
    ['журнал: одна запись', go('journal') + settle + journal(1)],
    ...APP_TABS.filter(v => v !== 'journal').map(v => opens(v, 'после первой тренировки')),
    ['после перезагрузки записи на месте', RELOAD],
    ['журнал после перезагрузки', go('journal') + settle + journal(1)],
    ['справочник после перезагрузки тот же', go('setup') + settle + expect(chips + ' === 78', '78 упражнений на снарядах') + expect(looseN + ' === "0"', '«без снаряда» пусто')]
  ] },

  /* только в приложении: тренировка, для дня которой плана нет («Начни тренировку и добавь упражнения»). Карточки «Конец тренировки» с 3 декабря 2026 нет
     (просьба владельца), а «Добавить упражнение» у такой тренировки осталось — под упражнениями: иначе в ней нечего делать */
  { name: 'тренировка без плана: добавить упражнение', data: 'empty', app: true, steps: [
    ['пустой дневник: плана нет', go('overview') + settle + SKIP_ALL + settle + go('workout') + settle
      + expect('document.querySelector("#view .plan-day .empty").textContent.startsWith("Для этого дня ещё нет плана")', 'для дня плана нет')],
    ['начать: только «Добавить упражнение»', press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok') + settle
      + expect('!document.querySelector("#view .ex") && !document.getElementById("wk-ex") && !!document.getElementById("add-ex") && !document.getElementById("wk-note") && !document.querySelector("#view .wk-end")', 'упражнений нет, под часами — «Добавить упражнение», заметки и карточки «Конец тренировки» нет')],
    ['добавить упражнение', pickAt('#add-ex', 0) + press('Добавить упражнение') + settle
      + expect('document.querySelectorAll("#view .ex").length === 1 && !!document.getElementById("add-ex") && !document.getElementById("wk-next-0")', 'упражнение — карточкой, «Добавить упражнение» осталось под ним')],
    ['второе упражнение', pickAt('#add-ex', 1) + press('Добавить упражнение') + settle
      + expect('document.querySelectorAll("#view .ex").length === 2 && document.querySelectorAll(".wk-dots button").length === 2 && !!document.getElementById("wk-next-0") && !document.getElementById("wk-next-1")', 'два упражнения — карусель из двух карточек, у последнего нет кнопки «дальше»')],
    ['новое упражнение: форма', pick('#add-ex', '__new') + press('Добавить упражнение') + settle + expect('!!document.getElementById("xf-new-n") && !document.getElementById("add-ex")', 'форма нового упражнения — под упражнениями')],
    ['перезагрузка посреди тренировки', RELOAD],
    ['отменить', press('Отменить') + settle + press('Удалить тренировку') + settle + expect('!' + stored + '.includes("workouts/")', 'тренировки нет')]
  ] },

  { name: 'мышцы', steps: [
    ['мышцы', go('muscles')],
    /* с днями «День N» второй режим фигуры — «Эта неделя», подходы, сделанные за текущую неделю, а не объём программы (просьба владельца, 2 декабря 2026; bodyweek.ts) */
    ['на теле: по программе', click('#bm-plan, #bm-week')],
    ['на теле: по факту', click('#bm-fact')],
    /* с днями «День N» фигура — одна карточка, которая переворачивается (просьба владельца, 26 ноября 2026); у эталона двух фигур кнопки нет */
    ['фигура: вид сзади', maybe(click('.bm-flip'))],
    ['мышца на фигуре', click('path.bm', 6)],
    ['та же мышца: выбор снят', click('path.bm', 6)],
    ['мышца по подписи', click('text.bm-t', 3)],
    ['мышца с клавиатуры', key('path.bm[tabindex="0"]', 'Enter', 9)],
    ['мышца вне расчёта', click('text.bm-t', 4)],
    ['фигура: снова вид спереди', maybe(click('.bodymap.flip'))],
    ['ячейка недели', click('table.heat button.hc', 7)],
    /* с днями «День N» группы мышц — карточки карусели с четырьмя неделями (просьба владельца, 26 ноября 2026): ячейка — в открытой карточке, блока «На чём основаны оценки» нет */
    ['другая ячейка', click('table.heat button.hc', 15)],
    ['ячейка первой недели', click('table.heat button.hc', 0)],
    ['на чём основаны оценки', maybe(click('details.card > summary'))],
    ['большой экран', size(...BIG)],
    ['после перезагрузки выбор сброшен', RELOAD]
  ] },

  { name: 'программа: сборка', steps: [
    ['программа', go('program')],
    ['что изменилось и почему', maybe(click('#prog-why > summary'))],
    ['вручную', mode('manual')],
    ['равномерно', mode('even')],
    ['приоритет: первая группа', mode({ prio: 0 })],
    ['приоритет: вторая группа', mode({ prio: 1 })],
    ['пауэрбилдинг: первое базовое', mode({ lift: 0 })],
    ['остальные базовые растут', maybe(click('#po-grow'))],   // с днями «День N» мастер «Остальные базовые» не спрашивает (просьба владельца, 6 декабря 2026)
    ['остальные базовые на поддержании', maybe(click('#po-hold'))],   // с днями «День N» «Поддержания» в выборе нет (решение владельца, 25 ноября 2026)
    ['пауэрбилдинг: последнее базовое', mode({ lift: -1 })],
    ['лимит недели: самый малый', maybe(pickAt('#pb-budget', 0))],                     // с днями «День N» списка «Подходов в неделю» нет (просьба владельца, 25 ноября 2026)
    ['лимит недели: 70', maybe(pick('#pb-budget', 70))],
    ['равномерно при лимите 70', mode('even')],
    ['лимит недели: свой', maybe(pickAt('#pb-budget', -1))],
    ['отдых 2 минуты', maybe(pick('#prog-rest', 120))],
    ['большой экран', size(...BIG)],
    ['пауэрбилдинг на большом экране', mode({ lift: -2 })]
  ] },

  { name: 'программа: правка и принятие', steps: [
    ['программа', go('program')],
    /* с днями «День N» кнопок «−» и «+» у мышц нет: подходы мышцам ставит дневник (выбор владельца, 28 ноября 2026) — эти шаги есть только при сверке с эталоном */
    ['прибавить подход мышце', maybe(click('button[id^="mp-"]'))],
    ['убавить подход другой', maybe(click('button[id^="mn-"]', 3))],
    ['прибавить икрам: они вне расчёта', maybe(click('#mp-calves'))],
    ['прибавить прессу', maybe(click('#mp-abs'))],
    ['сбросить правки', maybe(click('#prog-reset'))],
    /* с днями «День N» у программы, которую собрал дневник, только «Заменить» (решение владельца, 25 ноября 2026): эти кнопки есть только при сверке с эталоном и в «Вручную» */
    ['больше подходов в упражнении', maybe(click('button[aria-label^="Больше подходов"]', 1))],
    ['меньше подходов в упражнении', maybe(click('button[aria-label^="Меньше подходов"]', 2))],
    ['упражнение выше', maybe(click('button[aria-label^="Переместить выше"]', 1))],
    ['убрать из программы', maybe(click('button[aria-label^="Убрать из программы"]'))],
    ['добавить в понедельник', maybe(pickAt('#pa-mon', 0) + click('#pb-mon'))],
    /* замена: у эталона — ссылка «заменить» и список, с днями «День N» — кнопка «Заменить» и упражнения под ней; первое в списке — то же */
    ['замена: открыть список', click(SWAP)],
    ['замена: отмена', press('Отмена')],
    ['замена: открыть у другого', click(SWAP, 1)],
    ['замена: выбрать', ifAny('select[id$="-to"]', pickAt('select[id$="-to"]', 1)) + ' else { ' + click('#view .swaprow .ex-card') + ' }'],
    ['принять программу', click('#prog-accept')],
    ['обзор после принятия', go('overview')],
    ['план по новой программе', go('workout')],
    ['мышцы по новой программе', go('muscles') + settle + click('#bm-plan, #bm-week')],
    ['вернуть прежнюю', go('program') + settle + click('#prog-undo')],
    /* с днями «День N» своя программа собирается в мастере, названия там нет (просьба владельца, 28 ноября 2026) */
    ['вручную', mode('manual')],
    ['вручную: название', maybe(type('#prog-name', 'Моя программа'))],
    ['вручную: правка', click('button[aria-label^="Больше подходов"]')],
    ['вручную: принять', click('#prog-accept')],
    ['тренировка по программе: старт', go('workout') + settle + press('Начать тренировку')],
    ['ввод', type('input[id^="r-"]', 10) + type('input[id^="r-"]', 9, 1) + type('input[id^="r-"]', 8, 2)],
    ['завершить', press('Завершить тренировку') + settle + press('Завершить') + OUT],
    ['программа после первой тренировки по ней', go('program')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'прогресс', steps: [
    ['прогресс', go('progress')],
    ['все упражнения', press('Все')],
    ['только из программы', press('В программе')],
    ['второе упражнение', click('.ex-grid button.ex-card', 1)],
    ['график: максимум', press('Максимум')],
    ['вся история', maybe(click('#ex-detail > button.btn.ghost.sm'))],
    ['свернуть историю', maybe(press('Свернуть'))],
    ['пятое упражнение', click('.ex-grid button.ex-card', 4)],
    ['график: рабочий вес', press('Рабочий вес')],
    ['подсказка на графике: указатель', point('#ex-detail svg rect[tabindex]', 'pointermove', 0, 0.3, 0.5)],
    ['подсказка: стрелка влево', key('#ex-detail svg rect[tabindex]', 'ArrowLeft')],
    ['подсказка: убрать', point('#ex-detail svg rect[tabindex]', 'pointerleave')],
    ['подсказка у столбца недели', point('.chart svg g[tabindex]', 'pointerenter', 3)],
    ['вес тела: не число', type('#bw-kg', 'abc') + press('Записать')],
    ['вес тела: записать', type('#bw-kg', '75,2') + press('Записать')],
    ['вес тела: неделю назад', typeDay('#bw-date', -7) + type('#bw-kg', '74.8') + press('Записать')],
    ['вес тела: две недели назад', typeDay('#bw-date', -14) + type('#bw-kg', '74.5') + press('Записать')],
    ['вес тела: удалить запись', click('button[aria-label^="Удалить запись"]', 1)],
    ['советы с весом тела', maybe(tab('coach'))],
    ['большой экран', size(...BIG)],
    ['прогресс на большом экране', fromCoach(go('progress'))],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'настройка: упражнения и снаряды', steps: [
    ['настройка', go('setup')],
    ['новое упражнение: форма', click('#ex-new')],
    ['без названия', click('#nx-save')],
    ['знакомое название', type('#nx-n', 'Тяга к лицу на блоке') + click('#nx-save')],
    ['то же название ещё раз', click('#ex-new') + settle + type('#nx-n', 'тяга к лицу на блоке') + click('#nx-save')],
    ['незнакомое название: нужны мышцы', type('#nx-n', 'Фермерская прогулка') + pickAt('#nx-gear', 1) + click('#nx-save')],
    ['мышцы не отмечены', click('#nx-save')],
    ['мышцы отмечены', pick('#nx-m-forearms', '1') + pick('#nx-m-upper_back', '0.5') + click('#nx-save')],
    ['название и клавиша Enter', click('#ex-new') + settle + type('#nx-n', 'Подъём на носки стоя') + key('#nx-n', 'Enter')],
    ['форма: открыть снова', maybe(click('#ex-new'))],   // с днями «День N» снаряд по названию не угадан — форма просит выбрать снаряд и остаётся открытой (6 декабря 2026)
    ['форма: отмена', press('Отмена')],
    /* кнопки «+ Снаряд» в приложении нет (решение владельца, 23 ноября 2026): шаг меняется у снарядов, которые есть, а свой снаряд есть только в записях неделей позже */
    ['шаг второго снаряда', type('input[id^="gear-step-"]', '4', 1)],
    ['шаг: ноль не годится', type('input[id^="gear-step-"]', '0')],
    ['шаг первого снаряда', type('input[id^="gear-step-"]', '1,25')],
    ['упражнение на другой снаряд', pickAt('select[id^="gear-add-"]', 0, 1) + click('button[id^="gear-btn-"]', 1)],
    ['убрать упражнение со снаряда', maybe(click('button[aria-label^="Убрать со снаряда"]'))],   // с днями «День N» крестика нет: «без снаряда» не выбирается (6 декабря 2026)
    ['упражнение без снаряда — на снаряд', maybe(pickAt('select.chip-sel', 1))],
    ['свой снаряд: название', maybe(type('input.gear-n', 'Пояс'))],
    ['убрать свой снаряд', maybe(click('button[id^="gear-del-"]'))],
    ['известные веса: рабочий вес', type('input[id^="kw-work-"]', '40')],
    ['известные веса: повторы', type('input[id^="kw-workR-"]', '10')],
    ['известные веса: максимум у другого', type('input[id^="kw-max-"]', '62,5', 1)],
    ['известные веса: не число', type('input[id^="kw-max-"]', 'abc')],
    ['известные веса: убрать', type('input[id^="kw-work-"]', '')],
    ['остальные упражнения', maybe(click('#known details > summary'))],
    ['план после настройки', go('workout')],
    ['программа после настройки', go('program')],
    ['после перезагрузки то же', RELOAD]
  ] },

  { name: 'настройка: остальное', steps: [
    ['настройка', go('setup')],
    ['раскрыть остальные настройки', MORE],
    ['имя профиля', type('#pr-n-p2', 'Гость')],
    ['новый профиль без имени', click('#pr-add')],
    ['новый профиль с упражнениями', type('#pr-new', 'Гость') + click('#pr-add')],
    ['обзор нового профиля', go('overview')],
    ['настройка нового профиля', DATA],
    ['открыть свой дневник кнопкой', press('Открыть')],
    /* с днями «День N» карточки «Справочник упражнений» нет (просьба владельца, 29 ноября 2026): справочник зашит в приложение, эти шаги пропускаются */
    ['справочник: изменить', maybe(press('Изменить', 2))],
    ['справочник: без названия', maybe(type('input[id^="xf-"][id$="-n"]', '') + press('Сохранить упражнение'))],
    ['справочник: сохранить', maybe(type('input[id^="xf-"][id$="-n"]', 'Новое имя') + pickAt('select[id$="-mode"]', 1) + pickAt('select[id$="-pat"]', 2) + pickAt('select[id$="-gear"]', 2) + type('input[id$="-lo"]', 6) + type('input[id$="-hi"]', 10)
      + click('input[id$="-uni"]') + pickAt('select[id$="-m-chest"]', 2) + press('Сохранить упражнение'))],
    ['справочник: открыть другое', maybe(press('Изменить', 4))],
    ['справочник: отмена', maybe(press('Отмена'))],
    /* с днями «День N» в «Данных» только «Сохранить» и «Загрузить» (просьба владельца, 28 ноября 2026): кнопок CSV нет, эти шаги пропускаются */
    ['данные: скачать таблицу', maybe(press('Скачать CSV'))],
    ['данные: скопировать таблицу', maybe(press('Скопировать CSV'))],
    ['данные: резервная копия', click('#backup-all')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* свои лимиты и методика, сохранённые в настройке профиля: границы зон 5 / 9 / 18, лимиты 9 и 60, отдых 2,5 минуты, запас 2, вес тела «просто записываю»,
     предплечья вне расчёта, икры в расчёте, волна 75% × 5 подходов с прибавкой 2,5%, счёт недель с 1 сентября.
     На экране приложения их больше не задать, но в записях они остаются настройкой профиля: каждая вкладка считает по ним так же, как эталон */
  { name: 'свои лимиты и методика из записей', data: 'tuned', steps: [
    ...tabs('со своими лимитами'),
    ['программа: пауэрбилдинг при своих лимитах', go('program') + settle + mode({ lift: -1 })],
    ['лимит недели: самый малый', maybe(pickAt('#pb-budget', 0))],
    ['равномерно', mode('even')],
    ['план понедельника', go('workout') + settle + press('Понедельник')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* запас, вписанный в старую запись: журнал, план того же дня и объём по мышцам считают его (подход с запасом от 3 — за половину) */
  { name: 'журнал: запас в старой записи', steps: [
    ['журнал', go('journal')],
    ['правка записи', press('Изменить')],
    ['запас в базовом', maybe(typeAll('input[id^="cq-"]', 3))],
    ['запас в подсобке', type('input[id^="q-"]', 3) + type('input[id^="q-"]', 0, 2) + type('input[id^="q-"]', 0, 4) + type('input[id^="q-"]', 4, 5)],
    ['сохранить', press('Сохранить изменения') + OUT],
    ['план понедельника', go('workout') + settle + press('Понедельник')],
    ['план среды', press('Среда')],
    ['план пятницы', press('Пятница')],
    ['объём по мышцам', go('muscles')],
    ['ячейка последней недели', click('table.heat tr:nth-child(2) button.hc', -1)],
    ['ячейка предпоследней недели', click('table.heat tr:nth-child(2) button.hc', -2)],
    ['советы', maybe(tab('coach'))],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* пауэрбилдинг: программа вокруг жима лежа, три недели по ней. Запас в подходах базовых решает вес следующей недели:
     2 и больше — плюс шаг, 1 — тот же вес, 0 — минус 5%; потом неделя с недобором повторов */
  { name: 'пауэрбилдинг: недели по программе', steps: [
    ['программа', 'sessionStorage.clear();' + go('program')],
    ['пауэрбилдинг: жим лежа', mode('l:bench')],
    ['принять', click('#prog-accept')],
    ['обзор', go('overview')],
    ...week(1, 2),
    ['программа после первой недели', go('program')],
    ...week(2, 1, null, mark('запас 2 в последнем подходе: плюс шаг', 'up')),
    ['неделя 2: вес повышен после запаса 2', go('overview') + settle + seenW('up', 'bench', 'на второй неделе карточка базового говорит «запас 2 в последнем подходе: плюс шаг»')],
    ...week(3, 0, null, mark('запас 1 в последнем подходе: вес тот же', 'hold')),
    ['неделя 3: вес тот же после запаса 1', go('progress') + settle + seenW('hold', 'bench', 'на третьей неделе карточка базового говорит «запас 1 в последнем подходе: вес тот же»')],
    ...week(4, null, 2, mark('подход шёл в отказ: вес −', 'fail')),
    ['неделя 4: вес снижен после запаса 0', go('overview') + settle + seenW('fail', 'bench', 'на четвёртой неделе карточка базового говорит «подход шёл в отказ: вес −5%»')],
    ...week(5, 2, null, mark('подходы не закрыты: вес −', 'short')),
    ['неделя 5: вес снижен после недобора', go('overview') + settle + seenW('short', 'bench', 'на пятой неделе карточка базового говорит «подходы не закрыты: вес −5%»')],
    ['прогресс жима', click('button.ex-card')],
    ['мышцы', go('muscles')],
    ['советы', maybe(tab('coach'))],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* только в приложении: «Сила: пауэрлифтерская тройка» (решение владельца, 24 ноября 2026, пункт 8): приседания, жим лежа и становая тяга — каждое два дня
     в неделю, тяжёлый день 3 × 4 по запасу и лёгкий 3 × 6 на 79% («Новая схема», 24 ноября 2026; лёгкий — с 4 декабря 2026, до него 3 × 8 на 75%), в каждом дне один тяжёлый и один лёгкий; движения, которого нет в справочнике, сборка
     берёт из встроенного; остальные базовые — обычные упражнения, подсобка ниже рабочей зоны. Сборка, заметки, принятие, две недели по программе:
     вес движения, которого ещё нет в журнале, атлет вводит сам */
  { name: 'сила: пауэрлифтерская тройка — сборка и недели по программе', app: true, steps: [
    ['среди целей есть «Сила»', 'sessionStorage.clear();' + go('program') + settle
      + expect(goals + ' === "Масса,Сила,Гибрид"', 'цель «Сила» стоит между массой и гибридом')],
    ['сила: пауэрлифтерская тройка', mode('p') + settle + expect(noPicks + ' && ' + capOf + ' === 80', 'списков «Подходов в неделю» и отдыха нет, лимит недели — 80')
      + expect(goalIs('force') + ' && ' + listIs('ps', 'p') + ' && document.getElementById("ps").selectedOptions[0].textContent === "Пауэрлифтерская тройка"', 'цель «Сила», в уточняющем списке выбрана тройка')
      + expect(progTitle + ' === "Сила: пауэрлифтерская тройка"', 'название новой программы') + 'const r = ' + draftRows + ';'
      + expect(TRIAD_DAYS, 'каждое движение тройки — один тяжёлый день по запасу и один лёгкий; день начинается тяжёлым днём одного движения, за ним — лёгкий день другого')
      + expect('!r.flat().some(t => t.includes("поддержание") || (/сила по запасу|тяжёлый день/.test(t) && !/^(Приседания со штангой|Жим лежа|Становая тяга)/.test(t)))', 'остальные базовые — обычные упражнения: ни поддержания, ни силы по запасу')
      + expect('!(__t.at("goal"), document).getElementById("po-grow")', 'переключателя «Остальные базовые» нет')],
    ['что изменилось и почему', 'const t = ' + WHY + ';'
      + expect('t.includes("Тройка: Приседания со штангой, Жим лежа и Становая тяга — каждое два раза в неделю") && t.includes("Тяжёлый день — 3 × 4 одним весом") && t.includes("Лёгкий день — 3 × 6 на 79%") && !t.includes("у становой") && t.includes("Всего 6 подходов движения в неделю")', 'заметка о тройке: тяжёлый день 3 × 4, лёгкий 3 × 6 у всех трёх (с 4 декабря 2026), шесть подходов движения')
      + expect('t.includes("Становая тяга — в программу в день") && t.includes("В программе этого движения не было. Оно в тройке")', 'становой в справочнике нет: сборка поставила её сама и сказала об этом')
      + expect('t.includes("Подсобка — ") && t.includes("в 8 подходов в неделю вместо 10") && t.includes("Точные повторы — правило дневника")', 'заметка о подсобке и честное «правило дневника»: точные повторы — не вывод исследования')
      + expect('!t.includes("undefined")', 'в заметках нет «undefined»')],
    ['принять программу', click('#prog-accept') + settle + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'сообщение «Программа принята»')
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];'
      + expect('c.program.strength === true && c.program.lean === true && c.program.budget === 80 && !c.program.focus && JSON.stringify(c.program.triad) === \'["squat","bench","deadlift"]\'', 'в записи программы: тройка, скромные поправки, лимит 80, без приоритета')
      + expect('["squat", "bench", "deadlift"].every(id => c.ex[id] && c.ex[id].goal === "auto" && c.ex[id + "_light"] && c.ex[id + "_light"].of === id) && c.ex.deadlift.gear === "barbell"', 'становая — в справочнике, на штанге; у каждого движения тройки — сила по запасу и свой лёгкий день')
      + expect('c.ex.leg_press.mode === "cycle" && c.ex.pullup.mode === "cycle"', 'справочник не переписан: роль базового — в программе, жим ногами и подтягивания в нём по-прежнему базовые')],
    ['действует сейчас: сказано про тройку', expect('(__t.at("tab"), document).querySelector("#view section.card").textContent.includes("Сила в тройке: приседания со штангой, жим лежа и становая тяга — каждое два раза в неделю, остальные базовые — обычные упражнения")', 'строка о тройке в «Действует сейчас»')
      + expect(goalIs('force') + ' && ' + listIs('ps', 'p'), 'выбрана цель «Сила», тройка')],
    ['обзор', go('overview')],
    ...week(1, 2, null, ROLE_CARD + NEW_W),
    ['программа после первой недели', go('program') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 'p'), 'цель по-прежнему «Сила», тройка')],
    ...week(2, 1, null, NEW_W + mark('запас 2 в последнем подходе: плюс шаг', 'up')),
    ['неделя 2: вес повышен после запаса 2', go('overview') + settle + seenW('up', 'bench', 'на второй неделе карточка движения говорит «запас 2 в последнем подходе: плюс шаг»')],
    ['мышцы: подходы силы', go('muscles') + settle + expect('[...document.querySelectorAll("[id^=mavg-]")].some(e => /^\\(сила [\\d.,]+\\)$/.test(e.textContent))', 'у среднего объёма мышцы в скобках — только подходы силы: «(сила …)»')],
    ['после перезагрузки то же', RELOAD],
    ['программа после перезагрузки', go('program') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 'p') + ' && (__t.at("tab"), document).querySelector("#view section.card").textContent.includes("Сила в тройке")', 'тройка на месте после перезагрузки')]
  ] },

  /* только в приложении: «Сила» в одном движении (решения владельца, 19 и 24 ноября 2026, пункт 8) — при трёх тренировках три дня в неделю (4 декабря 2026):
     тяжёлый день 3 × 4 по запасу, за ним лёгкий 3 × 6 и день техники 3 × 8 на 73% — первыми в остальных тренировках; мышцам цели — в полтора раза больше подходов;
     остальные базовые — обычные упражнения, переключателя «Остальные базовые» нет, дня «на массу» нет, подсобка ниже рабочей зоны. У изоляции дня два:
     3 × 6 и лёгкий 3 × 10. Сборка, заметки, принятие, две недели по программе */
  { name: 'сила в одном движении: сборка и недели по программе', app: true, steps: [
    ['сила: жим лежа', 'sessionStorage.clear();' + go('program') + settle + mode('s:bench') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench') + ' && ' + capOf + ' === 80', 'цель «Сила», в списке — жим лежа, лимит недели 80')
      + expect(progTitle + ' === "Сила: жим лежа"', 'название новой программы') + 'const r = ' + draftRows + ';'
      + expect('r[0][0].startsWith("Жим лежа") && !r[0][0].startsWith("Жим лежа — лёгкий день") && /сила по запасу|тяжёлый день/.test(r[0][0])', 'день 1 начинается с жима лежа на силу по запасу')
      + expect('r[1][0].startsWith("Жим лежа — лёгкий день") && r[2][0].startsWith("Жим лежа — день техники")', 'день 2 начинается с лёгкого дня жима, день 3 — с дня техники: при трёх тренировках три дня жима (просьба владельца, 4 декабря 2026)')
      + expect('r.flat().filter(t => t.includes("лёгкий день")).length === 1 && r.flat().filter(t => t.includes("день техники")).length === 1 && !r.flat().some(t => t.includes("средний день")) && !r.flat().some(t => t.includes("поддержание") || (/сила по запасу|тяжёлый день/.test(t) && !t.startsWith("Жим лежа")))', 'лёгкий день и день техники — по одному, среднего нет; остальные базовые — обычные упражнения')
      + expect('!(__t.at("goal"), document).getElementById("po-grow")', 'переключателя «Остальные базовые» под «Силой» нет')],
    ['что изменилось и почему', 'const t = ' + WHY + ';'
      + expect('t.includes("Сила: Жим лежа — три раза в неделю") && t.includes("Тяжёлый день — в день 1: 3 × 4") && t.includes("Лёгкий день — в день 2: 3 × 6 на 79%, запас около 2.") && t.includes("День техники — в день 3: 3 × 8 на 73%, запас около 3, до тяжёлого дня.") && t.includes("Всего 9 подходов движения в неделю")', 'заметка о трёх днях: тяжёлый, лёгкий и день техники')
      + expect('t.includes("По исследованиям при равном объёме частота на силу почти не влияет") && t.includes("Третий день и точные повторы — правило дневника") && t.includes("Дня «на массу», как в «Гибриде», здесь нет")', 'честно сказано, что из исследований, а что правило дневника')
      + expect('t.includes("Мышцы цели (грудь) получают примерно в полтора раза больше остальных") && t.includes("в 8 подходов в неделю вместо 10")', 'мышцам цели — в полтора раза больше, подсобка — ниже рабочей зоны')
      + expect('/(Жим ногами|Подтягивания)[^.]* — по двойной прогрессии/.test(t) && t.includes("Под «Силой» по проценту идёт только цель")', 'сказано, что остальные базовые — обычные многосуставные')
      + expect('!t.includes("undefined")', 'в заметках нет «undefined»')],
    ['изоляция: бицепс со штангой — два дня, 3 × 6', mode('s:barbell_curl') + settle + 'const r = ' + draftRows + ';'
      + expect('r.flat().filter(t => t.startsWith("Бицепс с EZ-штангой стоя — лёгкий день")).length === 1 && r.flat().filter(t => t.startsWith("Бицепс с EZ-штангой стоя") && /сила по запасу|тяжёлый день/.test(t)).length === 1', 'у изоляции дня два: тяжёлый по запасу и лёгкий')],
    ['снова жим лежа', mode('s:bench') + settle + expect(listIs('ps', 's:bench') + ' && ' + progTitle + ' === "Сила: жим лежа"', 'выбран жим лежа')],
    ['принять программу', click('#prog-accept') + settle + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'сообщение «Программа принята»')
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];'
      + expect('c.program.strength === true && c.program.lean === true && c.program.budget === 80 && c.program.focus === "bench" && !c.program.triad', 'в записи программы: сила, цель — жим лежа, скромные поправки, лимит 80')
      + expect('c.ex.bench.goal === "auto" && c.ex.bench_light && c.ex.bench_light.of === "bench" && c.ex.bench_easy && c.ex.bench_easy.of === "bench" && c.ex.bench_easy.easy === true && c.ex.bench_easy.n === "Жим лежа — день техники" && !c.ex.bench_mid && c.ex.leg_press.mode === "cycle" && c.ex.pullup.mode === "cycle"', 'жим — на силе по запасу, с лёгким днём и днём техники, среднего нет; остальные базовые в справочнике — как были')
      + expect('["mon", "wed", "fri"].map(d => ["bench_light", "bench_easy", "bench_mid"].map(id => c.program.slots[d].filter(e => e.ex === id).length).join(":")).join() === "0:0:0,1:0:0,0:1:0" && !["mon", "wed", "fri"].some(d => c.program.slots[d].some(e => e.ex === "leg_press_light" || e.ex === "pullup_light"))', 'лёгкий день записан во второй день, день техники — в третий, среднего нет; у остальных базовых таких дней в программе нет')],
    ['действует сейчас: сказано про силу в одном движении', expect('(__t.at("tab"), document).querySelector("#view section.card").textContent.includes("Сила: «Жим лежа». Оно идёт в каждой тренировке — тяжёлый день, лёгкий и день техники; остальные базовые — обычные упражнения")', 'строка о режиме в «Действует сейчас»')
      + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench'), 'выбрана цель «Сила», жим лежа')],
    ['обзор', go('overview')],
    ...week(1, 2, null, mark('Цель: 3 × 8 повторов, не больше · отметь запас · день техники', 'easy')),
    ['программа после первой недели', go('program') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench'), 'цель по-прежнему «Сила», жим лежа')
      + expect('sessionStorage.getItem("easy") === "1"', 'в тренировке дня 3 у жима было «Цель: 3 × 8 повторов, не больше · отметь запас · день техники» (просьба владельца, 4 декабря 2026)')],
    ['журнал: за неделю — тяжёлый, лёгкий день и день техники жима', go('journal') + settle + expect('[...document.querySelectorAll(".wo")].slice(0, 3).map(w => (w.textContent.includes("Жим лежа — лёгкий день") ? "л" : "") + (w.textContent.includes("Жим лежа — день техники") ? "т" : "") + (w.textContent.includes("Жим лежа — средний день") ? "с" : "")).sort().join() === ",л,т"', 'в трёх последних тренировках — один лёгкий день жима и один день техники, среднего нет')],
    ...week(2, 1, null, mark('запас 2 в последнем подходе: плюс шаг', 'up')),
    ['неделя 2: вес повышен после запаса 2', go('overview') + settle + seenW('up', 'bench', 'на второй неделе карточка базового говорит «запас 2 в последнем подходе: плюс шаг»')],
    ['мышцы: подходы силы', go('muscles') + settle + expect('[...document.querySelectorAll("[id^=mavg-]")].some(e => /^\\(сила [\\d.,]+\\)$/.test(e.textContent))', 'у среднего объёма мышцы в скобках — только подходы силы: «(сила …)»')],
    ['после перезагрузки то же', RELOAD],
    ['программа после перезагрузки', go('program') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench') + ' && (__t.at("tab"), document).querySelector("#view section.card").textContent.includes("Сила: «Жим лежа»")', 'режим на месте после перезагрузки')]
  ] },

  /* только в приложении: «Сила» → «Становая тяга» (решение владельца, 24 ноября 2026, пункт 8). Становой в справочнике нет: сборка берёт её из встроенного
     вместе со снарядом и ставит тяжёлый день первым в день без другого базового, лёгкий и средний — первыми в остальные; мышцам цели — в полтора раза больше.
     После «Принять» становая — в справочнике, на штанге, а роль базового — в программе. Первая тренировка: вес вводит атлет; дальше лёгкий и средний день
     идут от её расчётного максимума, а вес тяжёлого дня решает запас в последнем подходе */
  { name: 'сила: становая тяга — цели нет в справочнике', data: 'seed', app: true, steps: [
    ['сила: в списке — тройка и восемь движений', go('program') + settle + click('#pg-force') + settle
      + expect(listOf('ps') + ' === "p,s:bench,s:squat,s:leg_press,s:pullup,s:deadlift,s:hip_thrust,s:ohp,s:barbell_curl" && ' + listIs('ps', 'p'), 'в списке «Силы» — тройка и восемь движений, по кнопке выбрана тройка')
      + expect('[...document.getElementById("ps").options].map(o => o.textContent).join("|") === "Пауэрлифтерская тройка|Жим лежа|Приседания со штангой|Жим ногами|Подтягивания|Становая тяга|Ягодичный мост со штангой|Жим штанги стоя|Бицепс с EZ-штангой стоя"', 'названия: того, чего в справочнике нет, — по встроенному')],
    ['выбрать становую тягу', pick('#ps', 's:deadlift') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:deadlift') + ' && ' + capOf + ' === 80 && ' + progTitle + ' === "Сила: становая тяга"', 'цель «Сила», становая тяга, лимит 80')
      + 'const r = ' + draftRows + ';'
      /* с 8 декабря 2026 — ровные промежутки (выбор владельца; rules.ts, evenLifts): тяжёлый в день 1, лёгкий в день 3 — 4 и 3 суток, а не 2 и 5 */
      + expect('r[0][0].startsWith("Становая тяга") && /сила по запасу|тяжёлый день/.test(r[0][0]) && r[2][0].startsWith("Становая тяга — лёгкий день") && !r[1].some(t => t.startsWith("Становая тяга")) && !r.flat().some(t => t.includes("средний день"))', 'тяжёлый день — первым в день 1, лёгкий — первым в день 3, среднего нет (выводы аудита; ровные промежутки)')
      + expect('!r.flat().some(t => t.includes("поддержание")) && !(__t.at("goal"), document).getElementById("po-grow")', 'остальные базовые — обычные упражнения, переключателя нет')],
    ['что изменилось и почему', 'const t = ' + WHY + ';'
      + expect('t.includes("Становая тяга — в программу в день 1") && t.includes("В программе этого упражнения не было. Оно — цель программы") && t.includes("промежутки по неделе были ровнее всего")', 'становой не было: сборка поставила её первой в день без другого базового, с ровными промежутками')
      + expect('t.includes("Сила: Становая тяга — два раза в неделю") && t.includes("Мышцы цели — от 12 до 13, остальные — от 8 до 10 подходов в неделю") && t.includes("Мышцы цели (бицепс бедра и ягодицы)")', 'мышцам цели — в полтора раза больше остальных')
      + expect('t.includes("Жим лежа, Жим ногами и Подтягивания — по двойной прогрессии")', 'остальные базовые — обычные многосуставные')
      + expect('!t.includes("undefined")', 'в заметках нет «undefined»')],
    ['принять программу', click('#prog-accept') + settle + accepted + 'const c = ' + cfgMain + ';'
      + expect('c.ex.deadlift && c.ex.deadlift.n === "Становая тяга" && c.ex.deadlift.gear === "barbell" && c.ex.deadlift.goal === "auto" && !c.ex.deadlift.mode && c.ex.deadlift_light && c.ex.deadlift_light.of === "deadlift" && !c.ex.deadlift_mid', 'становая — в справочнике, на штанге, с силой по запасу и лёгким днём; среднего дня нет (выводы аудита); роль базового — в программе, а не в справочнике')
      + expect('c.program.strength === true && c.program.focus === "deadlift" && c.program.budget === 80 && !c.program.triad', 'в записи программы: сила, цель — становая, лимит 80')
      + expect('c.ex.bench.mode === "cycle" && c.ex.leg_press.mode === "cycle" && c.ex.pullup.mode === "cycle"', 'остальные базовые в справочнике — как были')
      + expect('(__t.at("tab"), document).querySelector("#view section.card").textContent.includes("Сила: «Становая тяга». Оно идёт два дня из трёх — тяжёлый день и лёгкий")', 'строка о программе в «Действует сейчас»')],
    ['день 1: план — становая первой, веса ещё нет', go('workout') + settle + press('Понедельник') + settle + typeDay('#np-date', 0) + settle
      + expect('document.querySelector("#view .plan-row .n").textContent.startsWith("Становая тяга") && !document.querySelector("#view").innerText.includes("Основа —")', 'план дня 1 — по принятой программе: первой — становая; строки «Основа — …» над планом нет (просьба владельца, 1 декабря 2026)')],
    ['день 1: старт', press('Начать тренировку') + settle + expect('!!document.querySelector("#cw-deadlift, #cw-deadlift-0") && document.querySelector("#cw-deadlift, #cw-deadlift-0").value === ""', 'вес становой не задан: её нет в журнале')],
    ['день 1: вес становой и подходы', type('#cw-deadlift, #cw-deadlift-0', 120) + settle + allReps() + typeAll('input[id^="cq-"]', 2) + typeAll('input[id^="r-"]', 10)],
    ['день 1: завершить', FINISH],
    ['журнал: становая записана', go('journal') + settle + journal(25) + expect('[...document.querySelectorAll(".wo")].some(w => w.textContent.includes("Становая тяга") && w.textContent.includes("120"))', 'в журнале — тренировка со становой 120 кг')],
    ['день 2: становой нет — у неё два дня, тяжёлый и лёгкий', go('workout') + settle + press('Среда') + settle + typeDay('#np-date', 2) + settle
      + expect('!document.querySelector("#view").innerText.includes("Становая тяга") && document.querySelectorAll("#view .plan-row").length > 0', 'в дне 2 становой нет: «Сила: <движение>» — два дня (выводы аудита, 25 ноября 2026)')],
    ['день 3: лёгкий день становой — от её максимума', press('Пятница') + settle + typeDay('#np-date', 4) + settle
      + expect('document.querySelector("#view").innerText.includes("Становая тяга — лёгкий день") && document.querySelector("#view").innerText.includes("3 × 6 по 115 кг")', 'лёгкий день становой — 3 × 6 на 79% от 144.6 кг: 115 кг, легче тяжёлого дня, хотя легче 120 кг становую ещё не записывали')],
    /* 3 × 4 по 120 кг с запасом 2 — максимум по подходам 144 кг, шаг 2.5 кг — 1.7% от него: с 2 декабря 2026 тяжёлый день — top set + backoff
       (docs/03, раздел 25.3), тяжёлый подход — 86% того же максимума, 123.8 — до шага 125 кг; лёгкие — от него */
    ['неделя 2, день 1: top set от того же максимума', press('Понедельник') + settle + typeDay('#np-date', 7) + settle + press('Начать тренировку') + settle
      /* пояснения о прошлом разе в идущей тренировке нет (просьба владельца, 26 ноября 2026): правило видно по весу */
      + expect('document.getElementById("cw-deadlift-0").value === "125" && +document.getElementById("cw-deadlift-1").value < 125 && document.getElementById("cw-deadlift-0").closest(".ex").querySelector(".ex-meta .goal").textContent.startsWith("Цель: 1 × 4 тяжёлый") && !document.querySelector("#view").innerText.includes("прошлый раз")', 'шаг меньше 2.5% максимума — тяжёлый подход 125 кг (86% от 144), лёгкие легче; без пояснения о прошлом разе')]
  ] },

  /* только в приложении: выбор сценария сборки — кнопки цели и один уточняющий список, который зависит от цели.
     Выбор под целью запоминается; нажатие на уже выбранную цель правок не сбрасывает; лимит недели после силового режима возвращается;
     на узком и на большом экране страница не шире экрана; у профиля без базовых целей «Сила» и «Гибрид» нет */
  { name: 'программа: цель и уточняющий список', data: 'seed', app: true, steps: [
    /* с днями «День N» цель выбирается в мастере новой программы (просьба владельца, 28 ноября 2026): «Вручную» там — «Своя программа» на первом шаге */
    ['программа: масса, всем поровну', go('program') + settle + expect(goals + ' === "Масса,Сила,Гибрид"', 'три кнопки цели: своя программа — на первом шаге мастера')
      + expect(goalIs('mass') + ' && ' + listIs('pm', 'even') + ' && !document.querySelector("#pl, #ps")', 'по умолчанию — масса, всем поровну; уточняющий список один')
      /* (просьба владельца, 1 декабря 2026) раз групп в приоритете две, сборных («Ноги и ягодицы», «Верх тела», «Грудь и плечи») нет: шесть отдельных, как в строках ниже */
      + expect(listOf('pm') + ' === "even,m:pecs,m:back,m:delts,m:arms,m:thighs,m:glutes"', 'в списке мышц — «всем поровну» и шесть отдельных групп')
      + expect('[...document.getElementById("pm").options].map(o => o.textContent).join("|") === "Всем поровну|Грудь|Спина|Плечи|Руки|Бёдра|Ягодицы"', 'названия пунктов')
      + expect('!document.getElementById("pf")', 'прежнего списка «Как собрать» нет') + expect(progTitle + ' === "Равномерно на всё тело"', 'название программы')
      + expect('(' + AT('goal') + '!document.getElementById("pm2"))', 'при «Всем поровну» списка «Ещё в приоритете» нет')],
    ['масса: плечи в приоритете', pick('#pm', 'm:delts') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:delts'), 'в списке — плечи')
      + expect(progTitle + ' === "Приоритет: плечи"', 'название программы')],
    ['масса: спина в приоритете', pick('#pm', 'm:back') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:back'), 'цель та же, в списке — спина')
      + expect(progTitle + ' === "Приоритет: спина"', 'название программы')
      + expect('(' + AT('prog') + '!document.querySelector("#maint-back, #avoid-back") && !!document.getElementById("maint-chest"))', 'спины в строках «Минимальный объём» и «Не тренировать» нет: она в приоритете (просьба владельца, 1 декабря 2026)')],
    /* (просьба владельца, 29 ноября 2026) вторая группа в приоритете — список «Ещё в приоритете»: без групп внутри спины и вокруг неё («Верх тела») */
    ['масса: ещё в приоритете — руки', expect(listOf('pm2') + ' === "m:back,m:back,pecs,m:back,delts,m:back,arms,m:back,thighs,m:back,glutes" && ' + listIs('pm2', 'm:back'), 'во втором списке — «Нет» и пять остальных групп')
      + expect('(' + AT('goal') + '[...document.getElementById("pm2").options].map(o => o.textContent).join("|") === "Нет|Грудь|Плечи|Руки|Бёдра|Ягодицы")', 'названия пунктов')
      + pick('#pm2', 'm:back,arms') + settle + expect(listIs('pm', 'm:back') + ' && ' + listIs('pm2', 'm:back,arms'), 'в приоритете спина и руки') + expect(progTitle + ' === "Приоритет: спина, руки"', 'название программы')
      + expect('(' + AT('prog') + '[...document.querySelectorAll("#pv-maint button")].map(b => b.textContent).join() === "Грудь,Плечи,Бёдра,Ягодицы")', 'в строках ниже — четыре группы: спина и руки в приоритете')],
    ['масса: вторую группу убрать', pick('#pm2', 'm:back') + settle + expect(listIs('pm2', 'm:back') + ' && ' + progTitle + ' === "Приоритет: спина"', 'снова одна спина')
      + expect('(' + AT('prog') + '!!document.getElementById("maint-arms") && !!document.getElementById("avoid-arms"))', 'руки снова в строках')],
    /* «Не тренировать» (просьба владельца, 29 ноября 2026): мышцы группы — вне расчёта, упражнений, где они основные, сборка не ставит */
    ['не тренировать: грудь', click('#avoid-chest') + settle + expect('JSON.stringify(' + cfgMain + '.avoid) === \'["chest"]\' && (' + AT('prog') + 'document.getElementById("avoid-chest").getAttribute("aria-pressed") === "true")', 'грудь отмечена и сохранена в настройке профиля')
      + expect('!' + draftRows + '.flat().some(n => /^(Жим лежа|Жим гантелей лежа|Жим гантелей под углом|Жим штанги под углом|Жим в тренажере на грудь|Бабочка|Сведение|Разводка)(?! узким)/.test(n))', 'в программе нет упражнений, где грудь основная')],
    ['грудь — минимальный объём: из «Не тренировать» уходит', click('#maint-chest') + settle + expect('JSON.stringify(' + cfgMain + '.maint) === \'["chest"]\' && !("avoid" in ' + cfgMain + ')', 'группа — в одной из двух строк')],
    ['грудь снова растёт', click('#maint-chest') + settle + expect('!("maint" in ' + cfgMain + ') && !("avoid" in ' + cfgMain + ') && ' + progTitle + ' === "Приоритет: спина"', 'отметок нет')],
    /* (просьба владельца, 1 декабря 2026) группа, отмеченная до того, как её выбрали в приоритет: в строках её нет, она растёт; отметка в настройке остаётся
       и снова видна, когда группа уходит из приоритета */
    ['руки — минимальный объём, потом в приоритет', click('#maint-arms') + settle + pick('#pm2', 'm:back,arms') + settle
      + expect('JSON.stringify(' + cfgMain + '.maint) === \'["arms"]\' && (' + AT('prog') + '!document.getElementById("maint-arms") && !!document.getElementById("maint-chest")) && ' + progTitle + ' === "Приоритет: спина, руки"', 'рук в строках нет, в приоритете — спина и руки, отметка сохранена')],
    ['руки из приоритета: отметка снова видна', pick('#pm2', 'm:back') + settle + expect('(' + AT('prog') + 'document.getElementById("maint-arms").getAttribute("aria-pressed") === "true")', 'руки снова на минимальном объёме') + click('#maint-arms') + settle
      + expect('!("maint" in ' + cfgMain + ') && ' + progTitle + ' === "Приоритет: спина"', 'отметку сняли')],
    ['лимит недели — сам', expect(noPicks + ' && ' + capOf + ' === 100', 'списка «Подходов в неделю» нет: лимит недели — 100, потолок методики')],
    ['гибрид: первая цель', click('#pg-mix') + settle + expect(goalIs('mix') + ' && ' + listOf('pl') + ' === "l:bench,l:squat,l:leg_press,l:pullup,l:deadlift,l:hip_thrust,l:ohp,l:barbell_curl" && ' + listIs('pl', 'l:bench') + ' && !document.querySelector("#pm, #ps")', 'цель «Гибрид»: в списке восемь движений, выбрано первое')
      + expect('[...document.getElementById("pl").options].map(o => o.textContent).join("|") === "Жим лежа|Приседания со штангой|Жим ногами|Подтягивания|Становая тяга|Ягодичный мост со штангой|Жим штанги стоя|Бицепс с EZ-штангой стоя"', 'в списке — названия; того, чего в справочнике нет, — по встроенному')
      + expect('!(__t.at("goal"), document).getElementById("po-grow") && ' + capOf + ' === 100', 'переключателя «Остальные базовые» нет, лимит прежний')
      + expect(progTitle + ' === "Пауэрбилдинг: жим лежа"', 'название программы')],
    /* «Остальные базовые» мастер не спрашивает (просьба владельца, 6 декабря 2026): всегда как подсобка (вывод 5 аудита) — по проценту только цель */
    ['гибрид: остальные базовые — как подсобка, без вопроса', expect('!(__t.at("goal"), document).querySelector("#po-plain, #po-grow, #po-hold") && !document.getElementById("view").textContent.includes("Остальные базовые")', 'на шаге «Цель и время» переключателя нет')
      + expect('!' + draftRows + '.flat().some(t => /^(Жим ногами|Подтягивания)/.test(t) && /тяжёлый день|поддержание|сила по запасу/.test(t))', 'жим ногами и подтягивания — обычные упражнения, не по проценту')],
    ['гибрид: другая цель', pick('#pl', 'l:leg_press') + settle + expect(goalIs('mix') + ' && ' + listIs('pl', 'l:leg_press'), 'в списке — жим ногами') + expect(progTitle + ' === "Пауэрбилдинг: жим ногами"', 'название программы')],
    /* (выбор владельца, 1 декабря 2026) второе движение «Гибрида»: у каждого тяжёлый и лёгкий день и упражнение на массу */
    ['гибрид: второе движение — подтягивания', expect(listIs('pl2', 'l:leg_press') + ' && (' + AT('goal') + '[...document.getElementById("pl2").options].map(o => o.textContent).join("|") === "Нет|Жим лежа|Приседания со штангой|Подтягивания|Становая тяга|Ягодичный мост со штангой|Жим штанги стоя|Бицепс с EZ-штангой стоя")', 'список «Второе движение»: «Нет» и семь остальных движений')
      + pick('#pl2', 'l:leg_press,pullup') + settle + expect(listIs('pl', 'l:leg_press') + ' && ' + listIs('pl2', 'l:leg_press,pullup') + ' && ' + progTitle + ' === "Пауэрбилдинг: жим ногами и подтягивания"', 'два движения: жим ногами и подтягивания')
      + expect(draftRows + '.flat().filter(t => /^(Жим ногами|Подтягивания)/.test(t)).length >= 4', 'у каждого — тяжёлый и лёгкий день')],
    ['гибрид: первое сменить — второе остаётся', pick('#pl', 'l:ohp') + settle + expect(listIs('pl2', 'l:ohp,pullup') + ' && ' + progTitle + ' === "Пауэрбилдинг: жим штанги стоя и подтягивания"', 'жим штанги стоя и подтягивания')],
    ['гибрид: первым — второе движение', pick('#pl', 'l:pullup') + settle + expect(listIs('pl2', 'l:pullup') + ' && ' + progTitle + ' === "Пауэрбилдинг: подтягивания"', 'одно движение: второе совпало с первым и ушло')],
    ['гибрид: снова жим ногами и подтягивания', pick('#pl', 'l:leg_press') + settle + pick('#pl2', 'l:leg_press,pullup') + settle + expect(progTitle + ' === "Пауэрбилдинг: жим ногами и подтягивания"', 'два движения')],
    ['обратно к массе: спина на месте', click('#pg-mass') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:back'), 'выбор под целью «Масса» запомнен') + expect(progTitle + ' === "Приоритет: спина"', 'название программы')],
    ['обратно к гибриду: то же базовое', click('#pg-mix') + settle + expect(goalIs('mix') + ' && ' + listIs('pl', 'l:leg_press') + ' && ' + listIs('pl2', 'l:leg_press,pullup'), 'выбор под целью «Гибрид» запомнен — оба движения')],
    ['сила: тройка или одно движение, свой лимит недели', click('#pg-force') + settle + expect(goalIs('force') + ' && ' + listOf('ps') + ' === "p,s:bench,s:squat,s:leg_press,s:pullup,s:deadlift,s:hip_thrust,s:ohp,s:barbell_curl" && ' + listIs('ps', 'p') + ' && !document.querySelector("#pm, #pl") && !(__t.at("goal"), document).getElementById("po-grow")', 'цель «Сила»: в списке тройка и восемь движений, выбрана тройка; переключателя остальных базовых нет')
      + expect('[...document.getElementById("ps").options].map(o => o.textContent).join("|") === "Пауэрлифтерская тройка|Жим лежа|Приседания со штангой|Жим ногами|Подтягивания|Становая тяга|Ягодичный мост со штангой|Жим штанги стоя|Бицепс с EZ-штангой стоя"', 'названия пунктов')
      + expect(capOf + ' === 80', 'лимит недели — 80, число силового режима') + expect(progTitle + ' === "Сила: пауэрлифтерская тройка"', 'название программы')],
    ['сила в одном движении: жим лежа', pick('#ps', 's:bench') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench') + ' && !(__t.at("goal"), document).getElementById("po-grow") && ' + capOf + ' === 80', 'цель та же, в списке — жим лежа; переключателя остальных базовых нет и здесь: под «Силой» они обычные упражнения; лимит тот же')
      + expect(progTitle + ' === "Сила: жим лежа"', 'название программы')],
    /* (выбор владельца, 1 декабря 2026) второе движение «Силы» */
    ['сила: второе движение — приседания', expect('(' + AT('goal') + '[...document.getElementById("ps2").options].map(o => o.textContent).join("|") === "Нет|Приседания со штангой|Жим ногами|Подтягивания|Становая тяга|Ягодичный мост со штангой|Жим штанги стоя|Бицепс с EZ-штангой стоя")', 'список «Второе движение»: «Нет» и семь остальных')
      + pick('#ps2', 's:bench,squat') + settle + expect(listIs('ps', 's:bench') + ' && ' + listIs('ps2', 's:bench,squat') + ' && ' + capOf + ' === 80 && ' + progTitle + ' === "Сила: жим лежа и приседания со штангой"', 'два движения, лимит тот же — 80')],
    ['сила: тройка — второго списка нет', pick('#ps', 'p') + settle + expect(listIs('ps', 'p') + ' && (' + AT('goal') + '!document.getElementById("ps2"))', 'у тройки второго движения нет') + pick('#ps', 's:bench') + settle
      + expect(listIs('ps2', 's:bench') + ' && ' + progTitle + ' === "Сила: жим лежа"', 'снова одно движение')],
    ['к гибриду и обратно к силе: базовое на месте', click('#pg-mix') + settle + expect(capOf + ' === 100', 'у гибрида лимит прежний — 100') + click('#pg-force') + settle
      + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench') + ' && ' + capOf + ' === 80', 'выбор под целью «Сила» запомнен, лимит снова 80')],
    ['из силы к массе: лимит недели вернулся', click('#pg-mass') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:back') + ' && ' + capOf + ' === 100', 'лимит снова 100 — лимит профиля')],
    ['правка: замена упражнения', click(SWAP) + settle + click('#view .swaprow .ex-card') + settle + expect('document.querySelectorAll("#view .pday .prow.changed").length === 1', 'замена принята: у неё полоса слева')],
    ['нажатие на выбранную цель правку не сбрасывает', click('#pg-mass') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:back') + ' && (' + AT('prog') + 'document.querySelectorAll("#view .pday .prow.changed").length === 1)', 'черновик с заменой на месте')],
    ['своя программа: цели, списка и лимита нет', mode('manual') + settle + expect('__t.wizStep() === "own:prog" && !document.querySelector("#pg, #pm, #pl, #ps, #pt, #pb-budget")', 'своя программа — дни без цели, уточняющего списка, времени и лимита')],
    ['снова собрать: масса, всем поровну', mode('even') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'even') + ' && ' + capOf + ' === 100', 'мастер начат заново: масса, всем поровну, лимит 100')],
    ['узкий телефон: 360', size(360, 740)],
    ['гибрид на узком телефоне', click('#pg-mix') + settle + expect(goalIs('mix') + ' && !(__t.at("goal"), document).getElementById("po-grow")', 'гибрид без переключателя остальных базовых')],
    ['большой экран', size(...BIG)],
    ['сила на большом экране', click('#pg-force') + settle + expect(goalIs('force'), 'цель «Сила»')],
    ['телефон', size(390, 844)],
    ['второй профиль: базовых в справочнике нет, а цели «Силы» и «Гибрида» есть', pick('#prof', 'p2') + settle + go('program') + settle + expect(goals + ' === "Масса,Сила,Гибрид"', 'роль базового задаёт цель: «Сила» и «Гибрид» есть и без базовых в справочнике')
      /* у второго профиля грудь вне расчёта: группы «Грудь», все мышцы которой вне расчёта, в списке нет (до 1 декабря 2026 её закрывала сборная «Грудь и плечи») */
      + expect(goalIs('mass') + ' && ' + listOf('pm') + ' === "even,m:back,m:delts,m:arms,m:thighs,m:glutes"', 'масса со списком мышц: без груди — она у профиля вне расчёта')],
    ['программа второго профиля: ягодицы в приоритете', mode('m:glutes') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'm:glutes'), 'в списке — ягодицы') + expect(progTitle + ' === "Приоритет: ягодицы"', 'название программы')],
    ['программа второго профиля: своя и снова собрать', mode('manual') + settle + expect('__t.wizStep() === "own:prog"', 'своя программа') + mode('even') + settle + expect(goalIs('mass') + ' && ' + listIs('pm', 'even'), 'снова собрать: масса, всем поровну')]
  ] },

  /* только в приложении: цель, которой нет в справочнике, — из встроенного (решение владельца, 24 ноября 2026, пункт 8). Упражнение, вокруг которого выбран
     «Гибрид» или «Сила», убрано из справочника, — выбор остаётся, а сборка ставит его сама; без базовых в справочнике цели «Сила» и «Гибрид» остаются;
     после «Принять» цель возвращается в справочник со своим снарядом */
  /* только в приложении: онбординг пустого профиля (решение владельца, 25 ноября 2026). С 18 декабря 2026 (примерка владельца): цель и дни — программа
     с «Есть ограничения?» и фигурой мышц — шаг веса, вес тела и известные веса с «Принять программу» — памятка. Пустые упражнения со штангой и гантелями дневник оценивает по похожим (жим лежа 100 на раз — гантели лёжа
     с 30 кг), тренажёры и блоки — нет. Больное плечо — красная пилюля у жимов, стоп-упражнение сборка не ставит; подтягиваний меньше нижней границы
     диапазона — вместо них вертикальная тяга, хватает — старт от веса тела (решения владельца, 25 ноября 2026, пункты 2 и 3) */
  { name: 'онбординг: собрать программу', data: 'empty', app: true, steps: [
    /* тур (просьбы владельца, 18 декабря 2026; tour.ts): пять карточек о пользе дневника без номера шага, «Дальше», палец вбок, «Пропустить» — к последней,
       на последней — «Собрать программу» и «Загрузить резервную копию» */
    ['тур: программу составит дневник', go('overview') + settle + expect(tourAt(0) + ' && ' + tabsOff, 'онбординг начинается с тура, без вкладок и без номера шага')
      + expect(tourH + ' === "Программу составит дневник" && [...document.querySelectorAll("#onb .tour-dots i")].map(i => i.className).join() === "on,,,,"', 'первая карточка из пяти: подходы, повторы и отдых ставит дневник')
      + expect('[...document.querySelectorAll("#onb .tour-row.col .tour-sub")].map(e => e.textContent).join("; ") === "4 × 6–10 повторов · отдых 3 мин; 3 × 6–10 повторов · отдых 2 мин 30 с; 3 × 8–12 повторов · отдых 2 мин"', 'в дне — подходы, повторы и отдых')
      + expect('!!document.getElementById("onb-tour-skip") && document.getElementById("onb-tour-next").textContent === "Дальше" && !document.getElementById("onb-build") && !document.getElementById("onb-skip")', 'сверху — «Пропустить», внизу — «Дальше»')],
    ['дальше: вес на каждый подход', click('#onb-tour-next') + settle + expect(tourAt(1) + ' && ' + tourH + ' === "Прогрессируй без догадок"', 'вторая карточка')
      + expect('[...document.querySelectorAll("#onb .tour-chip")].map(c => c.textContent).join() === "22 ↑,22 ↑,20,20"', 'вес на каждый подход, тяжелее — стрелкой, как в плане')],
    ['пальцем влево: записи', TOUR_SWIPE(-120) + settle + expect(tourAt(2) + ' && ' + tourH + ' === "Все тренировки записаны" && document.querySelector("#onb .tour-tag").textContent === "пример"', 'третья карточка, неделя журнала с пометкой «пример»')],
    ['пальцем вправо: снова вес', TOUR_SWIPE(120) + settle + expect(tourAt(1), 'назад ко второй карточке')],
    ['пропустить: последняя карточка', click('#onb-tour-skip') + settle + expect(tourAt(4) + ' && ' + tourH + ' === "Видно, какие мышцы отстают"', 'последняя карточка: какие мышцы отстают')
      + expect('[...document.querySelectorAll("#onb .tour-dots i")].map(i => i.className).join() === ",,,,on" && !document.getElementById("onb-tour-skip") && !document.getElementById("onb-tour-next")', '«Пропустить» и «Дальше» нет')
      + expect('[...document.querySelectorAll("#onb .tour-foot .btn")].map(b => b.id + ":" + b.textContent).join() === "onb-build:Собрать программу,onb-import:Загрузить резервную копию"', 'внизу две кнопки: «Собрать программу» и «Загрузить резервную копию»')],
    ['пальцем влево на последней — она же', TOUR_SWIPE(-120) + settle + expect(tourAt(4), 'дальше последней не листается')],
    ['собрать программу: цель и дни', click('#onb-build') + settle + expect(onbAt(1, 4), 'шаг 1 из 4: тур шагом не считается') + expect(goalIs('mass') + ' && ' + listIs('pm', 'even'), 'цель «Масса», «Всем поровну»')
      + expect('document.querySelector("#onb h2").textContent === "Цель и дни" && document.getElementById("onb-next").textContent === "Показать программу"', 'шаг «Цель и дни», внизу — «Показать программу» (примерка, 18 декабря 2026)')
      + expect(goals + ' === "Масса,Сила,Гибрид"', 'кнопки цели без «Вручную»: своя программа — на старте мастера новой программы')
      + expect('[...document.querySelectorAll("#pg button small")].map(e => e.textContent).join("|") === "Максимальный рост мышц|Максимальный рост силы в движении|Умеренный рост силы и массы"', 'под каждой целью — что она даёт (слова владельца, 18 декабря 2026)')
      + expect('document.querySelector("#pw > span").textContent === "Дни недели" && [...document.querySelectorAll("#pw button")].map(b => b.textContent).join() === "Пн,Вт,Ср,Чт,Пт,Сб,Вс" && [...document.querySelectorAll("#pw button[aria-pressed=true]")].map(b => b.textContent).join() === "Пн,Ср,Пт"', 'дни недели вместо числа дней (просьба владельца, 6 декабря 2026): семь кнопок, отмечены Пн, Ср и Пт — три дня')
      + expect('!document.getElementById("pd") && !document.getElementById("pp") && !("week" in ' + cfgMain + ')', 'кнопок «2, 3, 4» и «Дни подряд» нет; пока ничего не нажато, в настройке дней недели нет')
      + expect('!document.getElementById("pv") && !document.getElementById("care")', '«Минимальный объём», «Не тренировать» и что беречь — не здесь, а в «Есть ограничения?» на шаге «Программа» (18 декабря 2026)')
      + expect('/^Если время не важно: тренировки до \\d ч( \\d+ мин)?$/.test(document.getElementById("pt-hint").textContent)', 'под «не ограничено» — самая долгая тренировка черновика (просьба владельца, 3 декабря 2026)')],
    /* с 6 декабря 2026 (просьба владельца) дней подряд на шаге «Программа» нет: они — из дней недели на шаге «Цель и дни».
       С 18 декабря 2026 (примерка владельца) под заголовком — цель, дни недели и подходы в неделю, под днями — «Есть ограничения?» и фигура мышц */
    ['показать программу', click('#onb-next') + settle + expect(onbAt(2, 4) + ' && document.querySelector("#onb h2").textContent === "Твоя программа"', 'шаг 2 из 4: «Твоя программа»')
      + expect('!document.getElementById("pp") && /^Масса · Пн, Ср, Пт · \\d+(\\.5)? подход(а|ов)? в неделю$/.test(document.querySelector("#onb > .note").textContent)', 'над днями — ни строки «Дни подряд», только «Масса · Пн, Ср, Пт · N подходов в неделю»')
      + expect('!document.getElementById("onb-fold-limits").open && document.querySelector("#onb-fold-limits > summary b").textContent === "Есть ограничения?" && !!document.querySelector("#onb-fold-limits #care") && !!document.querySelector("#onb-fold-limits #pv")', '«Есть ограничения?» свёрнуто, в нём — что болит, стоп-упражнения и группы мышц')
      + expect('!!document.querySelector("#onb-body-map svg") && document.querySelector("#onb-body-map .eyebrow").textContent.startsWith("Нагрузка мышц за неделю: ") && /^Рабочая зона — 10–\u206020 подходов на мышцу в неделю: в ней (все \\d+ мышц[аы]? программы|\\d+ мышц[аы]? из \\d+)\\.$/.test(document.getElementById("onb-zone").textContent)', 'под днями — фигура с нагрузкой мышц за неделю и сколько мышц в рабочей зоне')],
    /* (просьба владельца, 1 декабря 2026) у упражнения программы — «Как делать», тот же экран, что в идущей тренировке;
       с 4 декабря 2026 (просьба владельца: карточки дней мастера — как везде) «Как делать» и «Заменить» — словами в строке схемы, а не своей строкой и не кнопкой справа */
    ['как делать: первое упражнение дня 1', expect('[...document.querySelectorAll("#onb-days > .pslot:nth-child(1) .prow")].every(p => p.querySelector(".pn + .sub.pact > .howto-btn"))', 'у каждого упражнения дня 1 — «Как делать» в строке схемы подходов')
      + expect('[...document.querySelectorAll("#onb-days .prow")].every(p => [...p.children].every(c => c.classList.contains("grow")) && !p.querySelector(".howto-row") && [...p.querySelectorAll("[id^=sw-]")].every(b => b.parentElement.classList.contains("pact")))', 'у строки упражнения — только название и строка схемы: ни кнопки справа, ни строки «Как делать»')
      + click('#howto-mon-0') + settle + expect('document.getElementById("howto-h").textContent === document.querySelector("#onb-days > .pslot:nth-child(1) .prow .pn").firstChild.textContent && document.querySelectorAll("#howto-sheet .howto-steps li").length === 3', 'экран «Как делать» с названием упражнения и тремя строками о технике')],
    ['«Понятно» закрывает', click('#howto-ok') + settle + expect('!document.getElementById("howto-sheet") && ' + onbAt(2, 4), 'экрана нет, мастер на шаге «Программа»')],
    /* (просьба владельца, 28 ноября 2026, пункт 7) в «Массе» базовые на двойной прогрессии — в заменах: у приседаний есть жим ногами */
    ['замены приседаний: жим ногами', 'const b = [...document.querySelectorAll("#view .prow")].find(p => p.querySelector(".pn").textContent.startsWith("Приседания со штангой"));' + '__t.click("#" + b.querySelector("[id^=sw-]").id, 0);' + settle
      + expect('[...document.querySelectorAll("#view .swaprow .ex-card .nm")].some(n => n.textContent.startsWith("Жим ногами"))', 'в списке замен приседаний — жим ногами')],
    ['отмена замены', click('#view .prow.swapping [id^="sw-"]') + settle + expect('!document.querySelector("#view .swaprow")', 'список замен закрыт')],
    ['назад к дню 1', click('#onb-dot-mon') + settle + expect('document.querySelector(".pdots button").getAttribute("aria-current") === "true"', 'открыт день 1')],
    ['назад: цель и дни', click('#onb-back') + settle + expect(onbAt(1, 4), 'шаг 1 из 4')],
    ['назад: последняя карточка тура', click('#onb-back') + settle + expect(tourAt(4), 'с шага «Цель» «Назад» ведёт к последней карточке тура')
      + click('#onb-build') + settle + expect(onbAt(1, 4) + ' && ' + goalIs('mass'), 'снова шаг «Цель»')],
    /* дни недели (просьбы владельца, 6 декабря 2026): из отмеченных — число дней и дни подряд: два дня подряд — «Масса» сплитом, при трёх днях —
       «Дни подряд» (мышца основная только в одном из двух), при четырёх днях — у «Силы» и «Гибрида» ноги не в двух днях подряд (выбор владельца «Ноги не подряд» тем же днём) */
    ['вторник вместо среды: дни 1 и 2 подряд', click('#pw-3') + settle + click('#pw-2') + settle
      + expect('JSON.stringify(' + cfgMain + '.week) === "[1,2,5]" && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed"]\' && !("days" in ' + cfgMain + ') && ' + onbAt(1, 4), 'отмечены Пн, Вт, Пт: три дня, дни 1 и 2 подряд — в настройке профиля, мастер на том же шаге')
      + expect('[...document.querySelectorAll("#pw button[aria-pressed=true]")].map(b => b.textContent).join() === "Пн,Вт,Пт"', 'на экране — Пн, Вт, Пт')],
    ['пятый день нельзя', click('#pw-4') + settle + click('#pw-6') + settle + expect(toastIs('Не больше четырёх дней в неделю: сначала сними другой день'), 'сообщение')
      + expect('JSON.stringify(' + cfgMain + '.week) === "[1,2,4,5]" && ' + cfgMain + '.days === 4 && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed","fri-d4"]\' && document.getElementById("pw-6").getAttribute("aria-pressed") === "false"', 'четыре дня — Пн, Вт, Чт, Пт, дни 1–2 и 3–4 подряд (по ним у «Силы» и «Гибрида» ноги не подряд); суббота не отмечена')],
    ['одного дня мало', click('#pw-1') + settle + click('#pw-2') + settle + click('#pw-4') + settle + expect(toastIs('Нужно хотя бы два дня в неделю'), 'сообщение')
      + expect('JSON.stringify(' + cfgMain + '.week) === "[4,5]" && ' + cfgMain + '.days === 2 && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed"]\'', 'два дня — Чт и Пт, подряд: пара в настройке профиля')],
    ['снова Пн, Ср, Пт', click('#pw-1') + settle + click('#pw-3') + settle + click('#pw-4') + settle
      + expect('JSON.stringify(' + cfgMain + '.week) === "[1,3,5]" && !("days" in ' + cfgMain + ') && !("pairs" in ' + cfgMain + ')', 'три дня без дней подряд')],
    ['гибрид вокруг жима лежа', click('#pg-mix') + settle + expect(goalIs('mix') + ' && ' + listIs('pl', 'l:bench'), 'цель «Гибрид», жим лежа')],
    ['два дня в неделю', wdays(1, 5) + expect('[...(__t.at("days"), document).querySelectorAll("#pw button[aria-pressed=true]")].map(b => b.textContent).join() === "Пн,Пт" && ' + cfgMain + '.days === 2', 'Пн и Пт — два дня, число дней в настройке профиля')],
    /* (просьба владельца, 3 декабря 2026) под временем — кому оно подходит; пункты списка прежние */
    ['время на тренировку: час — первый год', pick('#pt', 60) + settle + expect(cfgMain + '.time === 60 && document.getElementById("pt-hint").textContent === "Хватит для роста — лучший выбор в первый год"', 'час: подсказка про первый год')
      + expect('[...document.getElementById("pt").options].map(o => o.textContent).join("|") === "не ограничено|до 1 ч|до 1 ч 15 мин|до 1 ч 30 мин|до 1 ч 45 мин|до 2 ч|до 2 ч 15 мин|до 2 ч 30 мин"', 'пункты списка — только время')],
    ['время: два часа — после 2–3 лет', pick('#pt', 120) + settle + expect(cfgMain + '.time === 120 && document.getElementById("pt-hint").textContent === "Максимум объёма — имеет смысл после 2–3 лет"', 'два часа: максимум объёма')],
    ['время на тренировку: полтора часа', pick('#pt', 90) + settle + expect(cfgMain + '.time === 90', 'время 90 минут в настройке профиля')
      + expect('document.getElementById("pt-hint").textContent === "Для большинства, кто тренируется больше года"', 'полтора часа: для большинства после первого года')
      + expect('!document.getElementById("onb-sum") && !document.querySelector("#onb > .note")', 'под выбором ни итога, ни пояснения цели: текст убран (просьба владельца, 25 ноября 2026)')],
    ['показать программу: ограничения', click('#onb-next') + settle + expect(onbAt(2, 4) + ' && /^Гибрид · Пн, Пт · /.test(document.querySelector("#onb > .note").textContent)', 'шаг 2 из 4, «Гибрид · Пн, Пт · …»')
      + click('#onb-fold-limits > summary') + settle + expect('document.getElementById("onb-fold-limits").open && [...document.querySelectorAll("#care .picks[aria-label=\'Что болит\'] button")].map(b => b.textContent).join() === "Плечо,Локоть,Запястье,Поясница,Тазобедренный сустав,Колено"', '«Есть ограничения?» раскрыто: шесть мест')
      + expect('["maint", "avoid"].every(k => [...document.querySelectorAll("#pv-" + k + " button")].map(b => b.textContent).join() === "Грудь,Спина,Плечи,Руки,Бёдра,Ягодицы") && !document.querySelector("#pv button[aria-pressed=true]")', '«Минимальный объём» и «Не тренировать» — по шесть групп, ничего не отмечено (просьба владельца, 29 ноября 2026; название — 1 декабря 2026; с 18 декабря 2026 — здесь)')
      + expect('[...document.querySelectorAll("#pv .pf > span")].map(x => x.textContent).join() === "Минимальный объём,Не тренировать"', 'подписи строк')],
    ['болит плечо', click('#care-shoulder') + settle + expect('document.getElementById("care-shoulder").getAttribute("aria-pressed") === "true" && JSON.stringify(' + cfgMain + '.care) === \'["shoulder"]\' && document.getElementById("onb-fold-limits").open', 'плечо отмечено и сохранено в настройке профиля, «Есть ограничения?» осталось раскрытым')],
    ['стоп-упражнение: приседания со штангой', pick('#stop-add', 'squat') + settle + expect(cfgMain + '.ex.squat.stop === true && document.getElementById("stop-list").textContent.startsWith("Приседания со штангой")', 'приседания — стоп-упражнение')],
    ['программа пересобрана сразу', expect(onbAt(2, 4), 'тот же шаг 2 из 4') + 'const r = ' + draftRows + ';'
      + expect('r.length === 2 && r[0][0].startsWith("Жим лежа") && r[1][0].startsWith("Жим лежа — лёгкий день")', 'два дня: день 1 — жим лежа на силу, день 2 — его лёгкий день')
      + expect('!r.flat().some(n => n.startsWith("Приседания со штангой"))', 'стоп-упражнения в программе нет')
      + expect('!document.getElementById("pp")', 'при двух днях выбора «Дни подряд» нет')
      + expect('[...document.querySelectorAll("#view .prow .pn")].filter(p => p.textContent.startsWith("Жим лежа")).every(p => [...p.querySelectorAll(".tag.crit")].map(t => t.textContent).join() === "Плечо")', 'у жима лежа — красная пилюля «Плечо»')
      + expect('!document.getElementById("prog-free") && !document.querySelector("#view .mtab")', 'таблицы мышц и счётчика подходов в онбординге нет')
      + expect('!document.querySelector("#view .pctl, #view [id^=pa-], #view [id^=pb-]") && ![...document.querySelectorAll("#view .prow .tag")].some(t => t.textContent === "новое")', 'программу собрал дневник: без «выше», «−», «+», «убрать», «новое» и «В день»')
      + expect('[...document.querySelectorAll("#view .prow [id^=sw-]")].length > 0 && [...document.querySelectorAll("#view .prow [id^=sw-]")].every(b => b.textContent === "Заменить")', 'у упражнений — кнопка «Заменить»')
      + expect('document.querySelectorAll("#onb-days > .pslot .pday").length === 2 && ' + DOT + '(0) && ' + OPEN + '(0)', 'дни — карусель из двух карточек, открыт день 1, день 2 — край справа')],
    ['листать: точка дня 2', click('#onb-dot-wed') + settle + expect(DOT + '(1) && ' + OPEN + '(1)', 'открыт день 2, его полоса над днями вытянута, день 1 — край слева')],
    ['заменить на дне 2: день не сбросился', click('#onb-days > .pslot:nth-child(2) [id^="sw-"]') + settle
      + expect('!!document.querySelector("#onb-days > .pslot:nth-child(2) .prow.swapping") && document.querySelectorAll("#view .swaprow .ex-card").length > 0', 'под упражнением дня 2 — замены')
      + expect(DOT + '(1) && ' + OPEN + '(1)', 'после перерисовки карусель на том же дне 2')],
    ['нажать на край: день 1', click('#onb-days > .pslot:nth-child(1)') + settle + expect(DOT + '(0) && ' + OPEN + '(0)', 'нажатый край открыл день 1')],
    ['пальцем влево: день 2', SWIPE + '(-120);' + settle + expect(DOT + '(1) && ' + OPEN + '(1)', 'палец увёл карусель на день 2')],
    ['пальцем вправо: день 1', SWIPE + '(120);' + settle + expect(DOT + '(0) && ' + OPEN + '(0)', 'палец вернул день 1')],
    ['заменить упражнение: список', click('#view .prow [id^="sw-"]') + settle + expect('document.querySelectorAll("#view .swaprow .ex-card").length > 0 && document.querySelector("#view .prow.swapping [id^=sw-]").textContent === "Отмена"', 'под кнопкой — упражнения на замену, кнопка стала «Отмена»')],
    ['замены жима в тренажёре на грудь: пилюли', click('#view .prow.swapping [id^="sw-"]') + settle + 'const b = [...(__t.at("prog"), document).querySelectorAll("#view .prow")].find(p => p.querySelector(".pn").textContent.startsWith("Жим в тренажере на грудь"));' + '__t.click("#" + b.querySelector("[id^=sw-]").id, 0);' + settle
      + expect('[...document.querySelectorAll("#view .swaprow .ex-card .nm")].map(n => n.textContent).includes("Жим штанги под угломПлечо") && [...document.querySelectorAll("#view .swaprow .ex-card .nm")].some(n => !n.querySelector(".tag.crit"))', 'в списке замен — жим штанги под углом с пилюлей «Плечо», остальные без неё')],
    ['заменить упражнение', click('#view .swaprow .ex-card') + settle + expect('document.getElementById("toast").textContent.includes("→")', 'сообщение о замене')
      + expect('!document.querySelector("#view .swaprow") && [...document.querySelectorAll("#view .prow.changed .sub")].some(e => e.textContent.includes("вместо «"))', 'список закрыт, у замены — «вместо «…»»')],
    /* (просьбы владельца, 1 и 18 декабря 2026) программа принимается только на последнем шаге, «Веса», за ним — памятка; шага «Программа готова» нет */
    ['дальше: веса, программа ещё не принята', click('#onb-next') + settle + expect(onbAt(3, 4), 'шаг 3 из 4: веса') + expect('!("program" in ' + cfgMain + ') && document.getElementById("onb-accept").textContent === "Принять программу" && !document.getElementById("onb-next")', 'программы в хранилище пока нет, внизу — «Принять программу»')
      + expect('!!document.getElementById("bw-reps-pullup") && !document.getElementById("kw-work-pullup")', 'у подтягиваний — «сколько раз подряд», а не рабочий вес')
      + expect('document.querySelector("#onb-noweights .nm").textContent === "Не знаю — подберу на тренировке" && document.querySelector("#onb-noweights .sub").textContent === "Принять программу без весов"', 'сверху — «Не знаю — подберу на тренировке» (просьба владельца, 2 декабря 2026): принимает программу без весов (18 декабря 2026)')],
    /* (просьба владельца, 2 декабря 2026) шаг веса снарядов — свёрнутой строкой с обычным шагом, «Дальше» его не требует */
    ['шаг веса: обычный, строкой — раскрыть', expect('!document.getElementById("onb-fold-gear").open && ["тренажёр 2.5", "гантель 2"].every(g => document.getElementById("onb-gear-sum").textContent.split(" · ").includes(g))', 'шаг веса свёрнут, в строке — обычный шаг снарядов программы (снаряды — в порядке упражнений программы)')
      + expect('!document.getElementById("onb-gear-sum").textContent.split(" · ").some(g => g.startsWith("штанга")) && !document.getElementById("onb-step-barbell")', 'штанги нет: её шаг всегда 2.5 (просьба владельца, 6 декабря 2026)')
      + click('#onb-fold-gear > summary') + settle + expect('document.getElementById("onb-fold-gear").open && [...document.querySelectorAll("#onb-gear input")].every(e => e.value) && document.getElementById("onb-step-dumbbell").value === "2"', 'раскрыт: в полях обычный шаг, у гантели 2')],
    ['шаг гантели — свой', type('#onb-step-dumbbell', '2,5') + settle + expect('document.getElementById("onb-step-dumbbell").value === "2.5" && document.getElementById("onb-gear-sum").textContent.includes("гантель 2.5") && ' + cfgMain + '.gear.dumbbell.step === 2.5 && document.getElementById("onb-fold-gear").open', 'шаг гантели 2.5 в поле, в строке и в настройке, строка осталась раскрытой')],
    /* (просьба владельца, 2 декабря 2026) на виду — главные движения: силовая роль и самое тяжёлое в семье оценки; приседания — стоп-упражнение, их семьи нет */
    ['главные движения, остальные — раскрыть', expect('[...document.querySelectorAll("#onb-main .kw-n")].map(e => e.firstChild.textContent).join() === "Жим лежа,Становая тяга,Бицепс с EZ-штангой стоя"', 'на виду жим лежа, становая и бицепс со штангой')
      /* (просьба владельца, 19 декабря 2026) справа от полей текста нет — ни строки старта, ни «по нему дневник оценит: …»; под заголовком — зачем веса */
      + expect('document.querySelector("#onb-main .note").textContent === "Веса нужны, чтобы настроить программу." && !document.querySelector("#onb .kw-out, #onb [id^=kw-kin-], #onb [id^=kw-out-], #onb [id^=bw-out-]")', 'под «Главными движениями» — зачем веса, справа от полей текста нет')
      + expect('[...document.querySelectorAll("#onb .kw-head > span")].map(e => e.textContent).join() === "Упражнение,Рабочий вес, кг,Повторов,Разовый максимум, кг"', 'столбца «Что возьмёт дневник» нет')
      + expect('!document.getElementById("onb-fold-rest").open && !!document.querySelector("#onb-fold-rest #kw-work-lunge")', 'выпады и остальное — в свёрнутом списке')
      + click('#onb-fold-rest > summary') + settle + expect('document.getElementById("onb-fold-rest").open', 'список раскрыт')],
    ['вес тела 80', type('#onb-bw-kg', 80) + settle + expect('document.getElementById("onb-bw-kg").value === "80" && !document.querySelector("#onb .kw-out, #onb [id^=kw-kin-], #onb [id^=kw-out-], #onb [id^=bw-out-]")', 'вес тела записан, у подтягиваний — только поле «раз»')],
    ['подтягиваний 4: вместо них тяга', type('#bw-reps-pullup', 4) + settle + expect('document.getElementById("toast").textContent === "«Подтягивания»: меньше 6 — пока вместо них «Вертикальная тяга в тренажере»" && !document.querySelector("#onb .kw-out, #onb [id^=kw-kin-], #onb [id^=kw-out-], #onb [id^=bw-out-]")', 'сообщение «меньше 6 — пока вместо них …», строки справа нет')
      + expect('!("program" in ' + cfgMain + ')', 'программа не принята: замена ляжет в неё при «Принять»')],
    /* с 28 ноября 2026 (разные упражнения по дням, rules.ts, VARY_PEN) вертикальная тяга стоит во втором дне сама, а подтягивания — в первом */
    ['подтягиваний 8: они вернулись', type('#bw-reps-pullup', 8) + settle + 'const c = ' + cfgMain + ';'
      + expect('c.ex.pullup.work === 80 && c.ex.pullup.workR === 8', 'старт подтягиваний — вес тела на 8 повторов')],
    ['жим лежа 100 на раз', type('#kw-max-bench', 100) + settle + expect(cfgMain + '.ex.bench.max === 100 && document.getElementById("kw-max-bench").value === "100" && !document.querySelector("#onb .kw-out, #onb [id^=kw-kin-], #onb [id^=kw-out-], #onb [id^=bw-out-]")', 'максимум жима записан, справа от полей текста нет')],
    ['принять программу: памятка', click('#onb-accept') + settle + accepted + expect(onbAt(4, 4), 'шаг 4 из 4') + expect('document.querySelectorAll("#onb .memo .memo-i").length === 3 && document.querySelectorAll("#onb .memo .memo-i p").length === 3 && document.querySelector("#onb h2").textContent === "Памятка"', 'памятка: три карточки, у каждой — заголовок и текст, без серой подписи')
      + expect('!document.getElementById("onb-back") && document.getElementById("onb-end").textContent === "В дневник" && !document.getElementById("onb-skip")', 'программа принята: «Назад» и «Пропустить» нет, сверху — «В дневник»')
      + 'const c = ' + cfgMain + ', mon = c.program.slots.mon.map(e => e.ex);' + expect('c.program.focus === "bench" && mon.includes("pullup") && !mon.includes("lat_pulldown")', 'программа вокруг жима лежа в хранилище, подтягивания в дне 1')],
    ['открыть первую тренировку', click('#onb-go') + settle + expect('location.hash === "#workout" && !(' + tabsOff + ')', 'вкладка «Тренировка», вкладки на месте')
      + expect('document.getElementById("view").textContent.includes("Начать тренировку")', 'план первой тренировки')],
    ['обзор: первая тренировка', go('overview') + settle + expect('!document.getElementById("onb") && document.getElementById("view").textContent.includes("Первая тренировка")', 'обычный обзор: карточка «Первая тренировка»')],
    ['после перезагрузки онбординга нет', RELOAD],
    ['обзор после перезагрузки', go('overview') + settle + expect('!document.getElementById("onb") && document.getElementById("view").textContent.includes("Первая тренировка")', 'карточка «Первая тренировка»')
      + 'const c = ' + cfgMain + ';' + expect('c.ex.bench.max === 100 && c.gear.dumbbell.step === 2.5 && c.days === 2 && c.program.focus === "bench" && c.ex.squat.stop === true && c.care.join() === "shoulder"', 'в настройке профиля: максимум жима, шаг гантели, два дня, программа, стоп-упражнение и больное плечо')]
  ] },

  /* только в приложении: с днями «День N» у программы, которую собрал дневник, на «Программе» — то же, что в онбординге (решение владельца, 25 ноября 2026):
     у упражнения только «Заменить» с упражнениями на замену под кнопкой; стрелок, «−/+», «убрать», пометок «новое», «перенос», «+N подходов» и строки «В день» нет,
     полоса слева — только у замены, «было N» в заголовке дня нет. Кнопок «−» и «+» у мышц нет (выбор владельца, 28 ноября 2026), а в своей программе — все кнопки, как были */
  { name: 'программа: у собранной только «Заменить»', app: true, steps: [
    ['программа: собрал дневник', go('program') + settle + 'const d = ' + DRAFT + ';'
      + expect('!d.querySelector(".pday .pctl, .pday .linkbtn, .pday select, [id^=pa-], [id^=pb-]")', 'в днях новой программы нет «выше», «−», «+», «убрать», «В день» и списка замены')
      + expect('[...d.querySelectorAll(".pday button[id^=sw-]")].length > 0 && [...d.querySelectorAll(".pday button[id^=sw-]")].every(b => b.textContent === "Заменить")', 'у упражнений — кнопка «Заменить»')
      + expect(NO_TAGS, 'пометок «новое», «перенос» и «+N подходов» нет') + expect('!d.querySelector(".pday .prow.changed") && ![...d.querySelectorAll(".pday-h")].some(e => e.textContent.includes("было"))', 'полосы слева нет — она только у замены, в заголовках дней нет «было N»')
      + expect('!document.querySelector("button[id^=mp-], button[id^=mn-], #prog-free, #prog-mus")', 'кнопок «+» и «−» у мышц и счётчика подходов нет: подходы мышцам ставит дневник (выбор владельца, 28 ноября 2026)')],
    ['заменить упражнение: список', click(SWAP) + settle + expect('document.querySelectorAll("#view .swaprow .ex-card").length > 0 && document.querySelector("#view .prow.swapping button[id^=sw-]").textContent === "Отмена"', 'под кнопкой — упражнения на замену, кнопка стала «Отмена»')
      + expect('document.activeElement && document.activeElement.classList.contains("ex-card")', 'фокус — на первом упражнении списка')],
    ['заменить упражнение', click('#view .swaprow .ex-card') + settle + expect('document.getElementById("toast").textContent.includes("→")', 'сообщение о замене')
      + expect('!document.querySelector("#view .swaprow") && document.querySelectorAll("#view .pday .prow.changed").length === 1 && document.querySelector("#view .pday .prow.changed .sub").textContent.includes("вместо «")', 'список закрыт, полоса слева — только у замены, с «вместо «…»»')],
    ['вручную: все кнопки', mode('manual') + settle + 'const d = ' + DRAFT + ';'
      + expect('!!d.querySelector(".pday .pctl") && !!document.getElementById("pa-mon") && !!document.getElementById("pb-mon") && !!d.querySelector(".linkbtn[id^=sw-]")', 'в «Вручную» — «выше», «−/+», «убрать», «В день» и ссылка «заменить»')]
  ] },

  /* только в приложении: с днями «День N» замена у программы, которую собрал дневник, не меняет баланс мышц (пункт 1 вопросов владельца, 28 ноября 2026; core/balance.ts):
     у варианта замены видно, что он сделает с недельным объёмом мышц, а после замены дневник возвращает мышцам объём теми же ходами, что кнопки «−» и «+» у мышцы.
     С 28 ноября 2026 замена — в мастере новой программы: «Что изменилось и почему» на экране нет, ходы сценарий берёт у черновика */
  { name: 'программа: замена не меняет баланс мышц', app: true, steps: [
    ['замена со сдвигом: в списке видно, что изменится', go('program') + settle + 'const d = ' + DRAFT + '; let hit = -1;'
      + 'for (const id of [...d.querySelectorAll(".pday button[id^=sw-]")].map(b => b.id)) { __t.click("#" + id, 0); await __t.settle();'
      + ' const cards = [...document.querySelectorAll("#view .swaprow .ex-card")]; hit = cards.findIndex(c => /−\\d[\\d.]*.* в неделю/.test((c.querySelector(".sub") || { textContent: "" }).textContent));'
      + ' if (hit >= 0) break; __t.click("#" + id, 0); await __t.settle(); }'
      + 'window.__hit = hit;' + expect('window.__hit >= 0', 'у варианта замены — сколько подходов в неделю потеряет мышца')],
    ['заменить со сдвигом', '__t.click("#view .swaprow .ex-card", window.__hit);' + settle
      + expect('/→/.test(document.getElementById("toast").textContent) && /Объём мышц выровнен|Не хватает/.test(document.getElementById("toast").textContent)', 'в сообщении о замене — как дневник выровнял объём мышц')
      + expect('/подход|Новое упражнение/.test(' + HAND + ')', 'в черновике — ходы выравнивания («Поправлено вручную»)')]
  ] },

  /* только в приложении: дни подряд на «Программе» и что беречь в мастере новой программы (решения владельца, 25 ноября 2026, пункты 6 и 2; с 29 ноября 2026 в «Настройке» её нет): пара дней сохраняется
     в настройке профиля, сборка пишет заметку «Дни подряд»; все дни подряд не бывают; больное колено — красные пилюли у упражнений, которые его нагружают;
     руки на минимальном объёме (28 ноября 2026, пункт 11; с 29 ноября 2026 — на шаге «Цель и время» мастера; до 1 декабря 2026 — «Поддерживать») — заметка «Минимальный объём»,
     всё на минимальном объёме не бывает;
     «Не тренировать» всё тоже не бывает (просьба владельца, 29 ноября 2026) */
  { name: 'программа: дни подряд и что беречь', app: true, steps: [
    /* дни недели (просьбы владельца, 6 декабря 2026): строки «Дни подряд» в мастере нет, дни подряд — из отмеченных дней. При трёх днях — «Дни подряд»:
       в двух соседних днях мышца основная только в одном; два дня подряд в «Массе» — сплит: день ног и груди, день спины и рук */
    ['программа: дни недели', go('program') + settle + expect('[...(__t.at("days"), document).querySelectorAll("#pw button[aria-pressed=true]")].map(b => b.textContent).join() === "Пн,Ср,Пт" && !document.getElementById("pp")', 'отмечены Пн, Ср, Пт, строки «Дни подряд» нет')
      + expect('!(__t.at("prog"), document).getElementById("pp")', 'и на шаге «Программа» её нет')],
    ['Пн, Вт, Пт: дни 1 и 2 подряд', wdays(1, 2, 5) + expect('JSON.stringify(' + cfgMain + '.week) === "[1,2,5]" && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed"]\'', 'дни недели и пара сохранены в настройке профиля')
      + expect(WHY + '.split("\\n").some(l => l.startsWith("Дни подряд: 1–2"))', 'в «Что изменилось и почему» — заметка «Дни подряд: 1–2»')],
    ['Вс, Пн, Вт: подряд через неделю', wdays(1, 2, 7) + expect('JSON.stringify(' + cfgMain + '.week) === "[1,2,7]" && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed","fri-mon"]\'', 'Пн–Вт и Вс–Пн: день 3 (Вс) и день 1 (Пн) — тоже подряд')],
    ['Сб и Вс подряд: сплит', wdays(6, 7) + expect('JSON.stringify(' + cfgMain + '.week) === "[6,7]" && ' + cfgMain + '.days === 2 && JSON.stringify(' + cfgMain + '.pairs) === \'["mon-wed"]\'', 'два дня подряд: пара в настройке профиля')
      + expect(WHY + '.split("\\n").some(l => l.startsWith("Сплит: день 1 — ноги, грудь и передние дельты, день 2 — спина, руки и средние дельты"))', 'заметка «Сплит: день 1 — ноги, грудь…, день 2 — спина, руки…»')],
    ['Вс и Пн — тоже подряд', wdays(1, 7) + expect('JSON.stringify(' + cfgMain + '.week) === "[1,7]" && JSON.stringify(' + cfgMain + '.pairs) === \'["wed-mon"]\'', 'Пн — день 1, Вс — день 2, за воскресеньем понедельник')
      + expect(WHY + '.split("\\n").some(l => l.startsWith("Сплит: день 1"))', 'сплит')],
    ['Пн и Чт — всё тело', wdays(1, 4) + expect('JSON.stringify(' + cfgMain + '.week) === "[1,4]" && !("pairs" in ' + cfgMain + ')', 'два дня не подряд')
      + expect('!' + WHY + '.split("\\n").some(l => l.startsWith("Сплит"))', 'сплита нет')],
    ['снова Пн, Ср, Пт', wdays(1, 3, 5) + expect('JSON.stringify(' + cfgMain + '.week) === "[1,3,5]" && !("days" in ' + cfgMain + ') && !("pairs" in ' + cfgMain + ')', 'три дня, как было')],
    /* (просьба владельца, 29 ноября 2026) «Что беречь» — только в мастере новой программы: в «Настройке» этой карточки нет */
    ['упражнения и профили: что беречь — не здесь', go('setup') + settle + expect('!document.getElementById("care-card") && !document.getElementById("care")', 'на «Упражнениях» нет «Что беречь»')
      + go('profiles') + settle + expect(cardsH2 + ' === "Профили,Данные" && !document.getElementById("care-card") && !document.getElementById("care")', 'на «Профилях» нет «Что беречь»')],
    ['мастер: что беречь', go('program') + settle + '__t.at("prog");' + settle + expect('__t.wizStep() === "build:prog" && !!document.querySelector("#onb-fold-limits #care-knee")', 'что беречь — в «Есть ограничения?» на шаге «Программа» мастера новой программы (с 18 декабря 2026; до того — свой шаг)')],
    ['болит колено', click('#care-knee') + settle + expect('JSON.stringify(' + cfgMain + '.care) === \'["knee"]\' && document.getElementById("care-knee").getAttribute("aria-pressed") === "true"', 'колено отмечено и сохранено')],
    /* (пункт 11 вопросов владельца, 28 ноября 2026, вариант «Поддерживать»; с 1 декабря 2026 — «Минимальный объём») группы мышц на поддержании: треть уровня, не меньше четырёх в неделю;
       с 29 ноября 2026 (выбор владельца) — на шаге «Цель и время» мастера, рядом с «Не тренировать»; с 18 декабря 2026 — в «Есть ограничения?» на шаге «Программа» */
    /* «Всем поровну»: у дневника неделей позже в программе ягодицы в приоритете, а группы в приоритете в строках нет (1 декабря 2026) */
    ['руки — минимальный объём', go('program') + settle + pick('#pm', 'even') + settle + click('#maint-arms') + settle + expect('JSON.stringify(' + cfgMain + '.maint) === \'["arms"]\' && document.getElementById("maint-arms").getAttribute("aria-pressed") === "true"', 'руки отмечены и сохранены в настройке профиля')],
    ['всё на минимальном объёме нельзя', click('#maint-chest') + settle + click('#maint-back') + settle + click('#maint-delts') + settle + click('#maint-thighs') + settle + click('#maint-glutes') + settle
      + expect(toastIs('Минимальный объём всем не бывает: тогда расти нечему'), 'сообщение') + expect(cfgMain + '.maint.length === 5 && document.getElementById("maint-glutes").getAttribute("aria-pressed") === "false"', 'шестая группа не отмечена')],
    ['снова только руки', click('#maint-chest') + settle + click('#maint-back') + settle + click('#maint-delts') + settle + click('#maint-thighs') + settle + expect('JSON.stringify(' + cfgMain + '.maint) === \'["arms"]\'', 'на минимальном объёме — руки')],
    ['не тренировать всё нельзя', click('#avoid-chest') + settle + click('#avoid-back') + settle + click('#avoid-delts') + settle + click('#avoid-thighs') + settle + click('#avoid-glutes') + settle
      + expect(toastIs('Не тренировать всё нельзя: хотя бы одна группа должна расти'), 'сообщение') + expect(cfgMain + '.avoid.length === 4 && JSON.stringify(' + cfgMain + '.maint) === \'["arms"]\' && document.getElementById("avoid-glutes").getAttribute("aria-pressed") === "false"', 'ягодицы не отмечены, руки — на минимальном объёме')],
    ['снова все растут, кроме рук', click('#avoid-chest') + settle + click('#avoid-back') + settle + click('#avoid-delts') + settle + click('#avoid-thighs') + settle + expect('!("avoid" in ' + cfgMain + ')', '«Не тренировать» пусто')],
    ['программа: пилюли «Колено»', go('program') + settle + 'const d = ' + DRAFT + ';' + expect('[...d.querySelectorAll(".pday .tag.crit")].length > 0 && [...d.querySelectorAll(".pday .tag.crit")].every(t => t.textContent === "Колено")', 'у упражнений на ноги — красная пилюля «Колено»')
      + expect(WHY + '.split("\\n").some(l => l.startsWith("Минимальный объём: бицепс и трицепс"))', 'в заметках сборки — «Минимальный объём: бицепс и трицепс»')],
    /* (3 декабря 2026, владелец: «сделай как предлагаешь») гиперэкстензия — всем по умолчанию: под местами кнопка «Гиперэкстензия», включена; в двух днях
       без веса; при больной пояснице — красная пилюля и «сначала к врачу»; выключил — гиперэкстензии в программе нет (до этого — кнопка «Гиперэкстензия для поясницы»
       только при отмеченной пояснице, выключенная) */
    ['мастер: болит поясница', '__t.at("prog");' + settle + click('#care-lowback') + settle
      + expect('JSON.stringify(' + cfgMain + '.care) === \'["knee","lowback"]\' && !("backEx" in ' + cfgMain + ') && document.getElementById("care-backex").getAttribute("aria-pressed") === "true"', 'поясница отмечена, гиперэкстензия включена по умолчанию')
      + expect('document.getElementById("care-back").textContent.includes("сначала к врачу")', 'подпись: острая боль, в ногу, немеет — сначала к врачу')],
    /* уступает мышцам (выбор владельца, 3 декабря 2026): у дневника неделей позже с ней дни разошлись бы по длине больше чем на 10 минут — её нет, с заметкой */
    ['программа: гиперэкстензия в двух днях', 'const d = ' + DRAFT + ', b = [...d.querySelectorAll(".pday .prow")].filter(r => r.querySelector(".pn").textContent.startsWith("Гиперэкстензия")), w = ' + WHY + '.split("\\n");'
      + 'sessionStorage.setItem("hx", String(b.length));'
      + expect('(b.length === 2 && b.every(r => [...r.querySelectorAll(".tag.crit")].some(t => t.textContent === "Поясница")) && w.some(l => l.startsWith("Гиперэкстензия в день"))) || (b.length === 0 && w.some(l => l.startsWith("Гиперэкстензии нет")))', 'в двух днях, с красной пилюлей «Поясница» и заметкой «Гиперэкстензия в день …»; а когда с ней дни разошлись бы по длине — её нет, заметка «Гиперэкстензии нет»')],
    ['гиперэкстензия выключена', '__t.at("prog");' + settle + click('#care-backex') + settle + expect(cfgMain + '.backEx === false && document.getElementById("care-backex").getAttribute("aria-pressed") === "false"', 'выключена и сохранена в настройке профиля')
      + 'const d = ' + DRAFT + ';' + expect('![...d.querySelectorAll(".pday .prow .pn")].some(x => x.textContent.startsWith("Гиперэкстензия"))', 'в программе гиперэкстензии нет')],
    ['поясница не болит — кнопка остаётся', '__t.at("prog");' + settle + click('#care-lowback') + settle
      + expect('JSON.stringify(' + cfgMain + '.care) === \'["knee"]\' && ' + cfgMain + '.backEx === false && document.getElementById("care-backex").getAttribute("aria-pressed") === "false" && !document.getElementById("care-back").textContent.includes("сначала к врачу")', 'отметка снята, кнопка на месте, выключена, без подписи о враче')],
    ['гиперэкстензия снова включена', click('#care-backex') + settle + expect('!("backEx" in ' + cfgMain + ') && document.getElementById("care-backex").getAttribute("aria-pressed") === "true"', 'включена: в настройке поля нет')
      + 'const d = ' + DRAFT + ';' + expect('[...d.querySelectorAll(".pday .prow .pn")].filter(x => x.textContent.startsWith("Гиперэкстензия")).length === +sessionStorage.getItem("hx")', 'снова как до выключения')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* только в приложении: онбординг, своя программа — дни заполняются из справочника. С 18 декабря 2026 первый вход начинается с тура (просьбы владельца),
     своей программы в нём нет: пустой дневник собирает свою в мастере новой программы на «Программе» */
  { name: 'онбординг: своя программа', data: 'empty', app: true, steps: [
    /* с 18 декабря 2026 (примерка владельца) что беречь — в свёрнутом «Есть ограничения?» на шаге «Программа», шага «Что беречь» нет; «Принять» — на шаге «Веса» */
    ['своя программа: дни и ограничения', go('program') + settle + click('#prog-new') + settle + click('#onb-own') + settle + expect(onbAt(2, 3) + ' && document.querySelector("#onb h2").textContent === "Твоя программа"', 'шаг 2 из 3: своя программа')
      + expect('!document.getElementById("onb-fold-limits").open && !!document.querySelector("#onb-fold-limits #care") && !document.getElementById("pv") && !document.getElementById("care-backex")', '«Есть ограничения?» свёрнуто: что болит и стоп-упражнения, без групп мышц и гиперэкстензии — программу раскладывает атлет')
      + expect('!!document.getElementById("pa-mon") && document.getElementById("onb-next").disabled && !document.getElementById("onb-accept")', 'список упражнений в днях, «Дальше» выключена: дни пусты')],
    ['болит плечо, стоп — приседания', click('#onb-fold-limits > summary') + settle + click('#care-shoulder') + settle + pick('#stop-add', 'squat') + settle + expect('JSON.stringify(' + cfgMain + '.care) === \'["shoulder"]\' && ' + cfgMain + '.ex.squat.stop === true', 'плечо и стоп-упражнение сохранены')
      + expect('![...document.querySelectorAll("#pa-mon option")].some(o => o.value === "squat")', 'приседаний в списке дня нет: стоп-упражнение')],
    ['в день 1', pick('#pa-mon', 'db_bench') + click('#pb-mon') + settle + expect('!document.getElementById("onb-next").disabled', '«Дальше» включена')],
    ['в день 2', pick('#pa-wed', 'bench') + click('#pb-wed') + settle + expect('[...document.querySelectorAll(".pday .prow .tag.crit")].map(t => t.closest(".pn").firstChild.textContent + ":" + t.textContent).join() === "Жим лежа:Плечо"', 'у жима лежа — пилюля «Плечо», у жима гантелей — нет')],
    ['болит колено: дни на месте', click('#care-knee') + settle
      + expect(onbAt(2, 3) + ' && JSON.stringify(' + cfgMain + '.care) === \'["shoulder","knee"]\' && document.querySelectorAll(".pday .prow").length === 2', 'отметка колена не стёрла дни своей программы')],
    ['дальше: веса', click('#onb-next') + settle + expect(onbAt(3, 3), 'шаг 3 из 3: веса') + expect('!("program" in ' + cfgMain + ') && !!document.getElementById("onb-accept")', 'программы в хранилище пока нет: её примет «Принять программу» на этом шаге')],
    ['назад: дни на месте', click('#onb-back') + settle + expect(onbAt(2, 3) + ' && document.querySelectorAll(".pday .prow").length === 2 && !!document.getElementById("onb-next")', 'шаг 2 из 3, дни своей программы на месте, кнопка «Дальше»')],
    ['снова веса', click('#onb-next') + settle + expect(onbAt(3, 3), 'шаг 3 из 3')
      + expect('[...document.querySelectorAll("#onb-main .kw-n")].map(e => e.firstChild.textContent).join() === "Жим лежа" && !!document.querySelector("#onb-fold-rest #kw-work-db_bench")', 'на виду — жим лежа, жим гантелей — в свёрнутом списке')
      + expect('document.getElementById("onb-accept").textContent === "Принять программу" && document.getElementById("onb-cancel").textContent === "Отмена" && !("program" in ' + cfgMain + ')', 'внизу — «Принять программу»; до неё мастер можно отменить')],
    /* (просьба владельца, 19 декабря 2026) справа от полей текста нет: оценку жима гантелей по жиму лежа видно в плане первой тренировки (ниже) */
    ['жим лежа: рабочий вес', type('#kw-work-bench', 80) + type('#kw-workR-bench', 8) + settle + expect(cfgMain + '.ex.bench.work === 80 && ' + cfgMain + '.ex.bench.workR === 8 && !document.querySelector("#onb .kw-out, #onb [id^=kw-kin-], #onb [id^=kw-out-], #onb [id^=bw-out-]")', 'рабочий вес жима записан, справа от полей текста нет')],
    ['принять программу', click('#onb-accept') + settle + accepted + expect('location.hash === "#program" && !document.getElementById("onb")', 'мастер закончен: вкладка «Программа», памятки у новой программы нет')
      + expect(cfgMain + '.program.slots.mon[0].ex === "db_bench"', 'программа в хранилище')],
    ['обзор: первая тренировка', go('overview') + settle + expect('!document.getElementById("onb") && document.getElementById("view").textContent.includes("Первая тренировка") && !(' + tabsOff + ')', 'обычный обзор с вкладками')
      + expect('!document.querySelector("#view .plan-row .tag") && [...document.querySelectorAll("#view .plan-row")].some(r => r.querySelector(".n").textContent === "Жим гантелей лежа" && [...r.querySelectorAll(".chip")].every(c => /^\\d/.test(c.textContent)) && r.querySelector(".chip").textContent === "32")', 'в плане первой тренировки у жима гантелей — вес оценки по жиму лежа, 32 кг, без пометки «оценка» (просьба владельца, 2 декабря 2026)')]
  ] },

  /* только в приложении: онбординг, программа текстом (решение владельца, 25 ноября 2026) — дни и упражнения из заметки, незнакомое выбирает атлет.
     С 2 декабря 2026 в первом входе три пункта — собрать, своя, загрузить (просьба владельца), с 18 декабря 2026 — тур с двумя кнопками в конце:
     программа текстом — в мастере новой программы на «Программе» */
  { name: 'онбординг: программа текстом', data: 'empty', app: true, steps: [
    ['первый вход: тур, потом две кнопки', go('overview') + settle + click('#onb-tour-skip') + settle + expect(tourAt(4) + ' && [...document.querySelectorAll("#onb .tour-foot .btn")].map(b => b.id + ":" + b.textContent).join() === "onb-build:Собрать программу,onb-import:Загрузить резервную копию" && !document.getElementById("onb-own") && !document.getElementById("onb-paste")', 'в первом входе — тур и в конце две кнопки: собрать программу, загрузить резервную копию; своей программы и текста нет (просьба владельца, 18 декабря 2026)')
      + go('program') + settle + click('#prog-new') + settle + expect(onbAt(1, 4) + ' && !!document.getElementById("onb-paste") && !document.getElementById("onb-import")', 'мастер новой программы: есть «Вставить программу текстом», загрузки копии нет')],
    ['программа текстом', click('#onb-paste') + settle + expect(onbAt(2, 4), 'шаг 2 из 4: программа текстом') + expect('document.getElementById("onb-next").disabled', '«Дальше» выключена, пока текст не разобран')],
    ['пусто: разбирать нечего', click('#onb-parse') + settle + expect('document.getElementById("toast").textContent.startsWith("Не нашёл упражнений")', 'сообщение «Не нашёл упражнений»')],
    ['вставить и разобрать', type('#onb-text', PASTED) + click('#onb-parse') + settle
      + expect('[...document.querySelectorAll("[id^=onb-pick-]")].map(e => e.id.slice(9) + "=" + e.value).join() === "0-0=bench,0-1=pulldown_cable,0-2=,1-0=squat,1-1=rdl"', 'узнаны жим лежа, тяга верхнего блока, приседания и румынская тяга; отжиманий на брусьях в справочнике нет (пуловер с гантелью в нём с 28 ноября 2026)')
      + expect('document.getElementById("onb-parsed").textContent.includes("Дней: 2.") && !document.getElementById("onb-next").disabled', 'два дня, «Дальше» включена')],
    ['отжимания на брусьях — новым упражнением', pick('#onb-pick-0-2', '+new') + settle + expect('!!document.getElementById("onb-gear-0-2")', 'у нового — выбор снаряда')
      + expect('document.getElementById("onb-gear-0-2").value === "machine" && ![...document.getElementById("onb-gear-0-2").options].some(o => o.value === "none")', 'по названию снаряд не угадан — в выборе первый снаряд, «Без снаряда» нет (6 декабря 2026)') + pick('#onb-gear-0-2', 'dumbbell')],
    ['дальше: дни программы', click('#onb-next') + settle + expect(onbAt(3, 4) + ' && !!document.querySelector("#onb-fold-limits #care")', 'шаг 3 из 4: дни программы, что беречь — в «Есть ограничения?»') + 'const r = ' + draftRows + ';'
      + expect('r.length === 2 && r[0].length === 3 && r[0][0].startsWith("Жим лежа") && r[0][2].startsWith("Отжимания на брусьях") && r[1][0].startsWith("Приседания со штангой")', 'два дня, как в тексте, отжимания на брусьях — в первом')],
    ['болит колено', click('#onb-fold-limits > summary') + settle + click('#care-knee') + settle + expect('JSON.stringify(' + cfgMain + '.care) === \'["knee"]\'', 'колено отмечено')
      + expect('[...document.querySelectorAll(".pday .prow .tag.crit")].map(t => t.textContent).join() === "Колено"', 'у приседаний — пилюля «Колено»')],
    ['назад: разбор на месте', click('#onb-back') + settle + expect(onbAt(2, 4) + ' && document.getElementById("onb-pick-0-2").value === "+new"', 'шаг 2, выбор сохранился')
      + click('#onb-next') + settle + expect(onbAt(3, 4), 'снова шаг 3')],
    ['дальше: веса', click('#onb-next') + settle + expect(onbAt(4, 4), 'шаг 4 из 4: веса')
      + 'const c = ' + cfgMain + ', nx = Object.values(c.ex).find(e => e.n === "Отжимания на брусьях");' + expect('!nx && !("program" in c) && document.getElementById("onb").textContent.includes("Отжимания на брусьях")', 'новое упражнение — в шаге «Веса», а в справочник оно придёт с программой при «Принять»')
      + expect('c.days === 2 && c.ex.bench.work === 80 && c.ex.bench.workR === 6 && c.ex.squat.work === 100', 'в настройке: два дня, вес из текста у жима и приседаний, отжимания на брусьях — с гантелью')
      + expect('document.getElementById("kw-work-bench").value === "80"', 'вес жима из текста — в поле рабочего веса')
      + expect('!document.getElementById("onb-step-barbell") && document.getElementById("onb-step-dumbbell").value === "2" && !document.getElementById("onb-fold-gear").open', 'шаг веса снарядов — в свёрнутой строке, в поле стоит; у штанги шага нет — всегда 2.5')
      + expect('document.querySelector("#onb-noweights .sub").textContent === "Принять программу без весов" && !!document.getElementById("onb-accept")', '«Не знаю — подберу на тренировке» принимает программу без весов, внизу — «Принять программу»')],
    /* (18 декабря 2026) «Веса» — последний шаг: «Не знаю — подберу на тренировке» сразу принимает программу */
    ['не знаю: программа принята', click('#onb-noweights') + settle + accepted + expect('location.hash === "#program" && !document.getElementById("onb")', 'мастер закончен: вкладка «Программа»')
      + 'const c = ' + cfgMain + ', nx = Object.entries(c.ex).find(e => e[1].n === "Отжимания на брусьях");' + expect('nx && nx[1].gear === "dumbbell" && c.program.slots.mon.some(e => e.ex === nx[0])', 'новое упражнение со своим снарядом — в справочнике и в дне 1 программы')],
    ['обзор: первая тренировка', go('overview') + settle + expect('!document.getElementById("onb") && document.getElementById("view").textContent.includes("Первая тренировка")', 'обычный обзор: мастер первого входа не открывается')]
  ] },

  { name: 'программа: цели нет в справочнике', data: 'empty', app: true, steps: [
    ['гибрид вокруг жима лежа', go('program') + settle + mode('l:bench') + settle + expect(goalIs('mix') + ' && ' + listIs('pl', 'l:bench'), 'цель «Гибрид», жим лежа') + expect(progTitle + ' === "Пауэрбилдинг: жим лежа"', 'название программы')],
    /* справочник без базовых — как у профиля со своим справочником. Кнопки «Убрать» с днями «День N» нет (карточки «Справочник упражнений» нет,
       просьба владельца, 29 ноября 2026), поэтому справочник без жима лежа записывается в настройку профиля прямо — тем же вызовом, которым его пишет экран */
    ['справочник без жима лежа', dropEx('bench') + settle + expect('!' + cfgMain + '.ex.bench && Object.keys(' + cfgMain + '.ex).length === 77', 'в справочнике профиля 77 упражнений, жима лежа нет')],
    ['программа: гибрид вокруг жима на месте', go('program') + settle + expect(goalIs('mix') + ' && ' + listIs('pl', 'l:bench') + ' && ' + listOf('pl') + ' === "l:bench,l:squat,l:leg_press,l:pullup,l:deadlift,l:hip_thrust,l:ohp,l:barbell_curl"', 'выбор тот же, жим лежа в списке остался')
      + expect(progTitle + ' === "Пауэрбилдинг: жим лежа" && ' + draftRows + '[0][0].startsWith("Жим лежа")', 'жим лежа — первым в день 1: сборка взяла его из встроенного справочника')],
    ['сила в подтягиваниях со своим лимитом недели', click('#pg-force') + settle + pick('#ps', 's:pullup') + settle + expect(goalIs('force') + ' && ' + listIs('ps', 's:pullup') + ' && ' + capOf + ' === 80', 'цель «Сила», подтягивания, лимит 80') + expect(progTitle + ' === "Сила: подтягивания"', 'название программы')],
    ['справочник без оставшихся базовых', dropEx('leg_press', 'pullup') + settle + expect('!' + cfgMain + '.ex.leg_press && !' + cfgMain + '.ex.pullup && Object.keys(' + cfgMain + '.ex).length === 75', 'в справочнике профиля 75 упражнений, жима ногами и подтягиваний нет')],
    ['программа: базовых в справочнике нет, а «Сила» и «Гибрид» есть', go('program') + settle + expect(goals + ' === "Масса,Сила,Гибрид"', 'цели «Сила» и «Гибрид» на месте: их цель сборка берёт из встроенного справочника')
      + expect(goalIs('force') + ' && ' + listIs('ps', 's:pullup') + ' && ' + progTitle + ' === "Сила: подтягивания"', 'выбор тот же: «Сила», подтягивания')
      + expect(draftRows + '.flat().filter(t => t.startsWith("Подтягивания")).length === 2', 'подтягивания — в двух днях: тяжёлый и лёгкий (выводы аудита)')],
    ['принять: подтягивания вернулись в справочник со своим снарядом', click('#prog-accept') + settle + accepted + 'const c = ' + cfgMain + ';'
      + expect('c.ex.pullup && c.ex.pullup.gear === "g_pullup" && c.gear.g_pullup && c.gear.g_pullup.step === 1 && c.program.focus === "pullup" && c.program.strength === true', 'подтягивания — в справочнике, на снаряде «Подтягивания» с шагом 1 кг; программа — сила в подтягиваниях')],
    ['вернуть типовые упражнения', go('setup') + settle + click('#starter-add') + settle + expect(toastIs('Добавлено упражнений: 2'), 'жим лежа и жим ногами вернулись в справочник')],
    ['программа: та же сила в подтягиваниях', go('program') + settle + expect(goals + ' === "Масса,Сила,Гибрид" && ' + goalIs('force') + ' && ' + listIs('ps', 's:pullup'), 'выбор тот же: «Сила», подтягивания')]
  ] },

  /* только в приложении, с днями «День N»: два движения цели «Силы» и «Гибрида» (просьба и выбор владельца, 1 декабря 2026 «Второе движение»): программа
     помнит оба движения, мастер новой программы начинает с того же выбора, строка о действующей программе называет оба */
  { name: 'программа: два движения в «Силе» и «Гибриде»', data: 'empty', app: true, steps: [
    ['сила: жим лежа и приседания', go('program') + settle + click('#pg-force') + settle + pick('#ps', 's:bench') + settle + pick('#ps2', 's:bench,squat') + settle
      + expect(listIs('ps2', 's:bench,squat') + ' && ' + progTitle + ' === "Сила: жим лежа и приседания со штангой"', 'цель «Сила», два движения')
      + expect(draftRows + '.flat().filter(t => /^(Жим лежа|Приседания со штангой)/.test(t)).length === 4', 'у каждого — тяжёлый и лёгкий день')],
    ['принять: в программе оба движения', click('#prog-accept') + settle + accepted + 'const c = ' + cfgMain + ';'
      + expect('JSON.stringify(c.program.lifts) === \'["bench","squat"]\' && c.program.strength === true && !c.program.focus && c.program.name === "Сила: жим лежа и приседания со штангой"', 'программа — сила в жиме лежа и приседаниях')],
    ['программа: строка о ней и тот же выбор', ifAny('#onb-end', click('#onb-end') + settle) + go('program') + settle + expect('document.getElementById("view").innerText.includes("Сила: «Жим лежа» и «Приседания со штангой» — каждое два раза в неделю")', 'строка о действующей программе называет оба движения')
      + expect(goalIs('force') + ' && ' + listIs('ps', 's:bench') + ' && ' + listIs('ps2', 's:bench,squat'), 'новая программа начинается с того же выбора')],
    ['гибрид: жим штанги стоя и подтягивания', click('#pg-mix') + settle + pick('#pl', 'l:ohp') + settle + pick('#pl2', 'l:ohp,pullup') + settle
      + expect(progTitle + ' === "Пауэрбилдинг: жим штанги стоя и подтягивания" && (' + AT('goal') + '!document.getElementById("po-plain"))', 'два движения, остальные базовые — как подсобка: переключателя нет')],
    ['принять гибрид', click('#prog-accept') + settle + accepted + 'const c = ' + cfgMain + ';'
      + expect('JSON.stringify(c.program.lifts) === \'["ohp","pullup"]\' && !c.program.strength && c.program.others === "plain"', 'программа — гибрид вокруг двух движений')
      + ifAny('#onb-end', click('#onb-end') + settle) + go('program') + settle + expect('document.getElementById("view").innerText.includes("Приоритет — «Жим штанги стоя» и «Подтягивания» — каждое два раза в неделю, остальные базовые идут как подсобка.")', 'строка о действующей программе')],
    /* фигура под днями (3 декабря 2026): у мышцы движения цели — сколько из её подходов силовые */
    ['фигура: передние дельты — с силовыми', click('#prog-body path.bm.art[aria-label^="Передние дельты"]') + settle
      + expect('/^Передние дельты: [\\d.]+ подход\\S* в неделю \\(сила [\\d.]+\\)$/.test(document.getElementById("prog-body-sel").textContent)', 'в скобках — силовые подходы')]
  ] },

  /* только в приложении: время на тренировку. Атлет называет время — сборка ставит в каждый день столько упражнений и подходов, сколько в него помещается
     (решение владельца, 23 ноября 2026: упражнений в дне — от времени), а лимит недели — самый большой, при котором самая длинная тренировка укладывается;
     выбор помнится в профиле. С 25 ноября 2026 (решение владельца) время заполняется подходами выше 10 на мышцу, а в тренировке не больше десяти упражнений;
     тем же днём (просьба владельца) время — до 2 ч 30 мин, отдых дневник ставит упражнению сам, а списка «Подходов в неделю» нет: подходы — от времени, дней и цели.
     Числа — те же, что в app/tests/fit.test.ts для дней «День 1…3» */
  { name: 'программа: время на тренировку', data: 'seed', app: true, steps: [
    /* числа fit.test.ts посчитаны без гиперэкстензии (noBack): здесь её выключают тоже — в «Есть ограничения?» мастера (3 декабря 2026; до 18 декабря 2026 — шаг «Что беречь») */
    ['без гиперэкстензии', go('program') + settle + '__t.at("prog");' + settle + click('#care-backex') + settle + expect(cfgMain + '.backEx === false', 'гиперэкстензия выключена')],
    ['программа: время не ограничено', go('program') + settle + expect(listOf('pt') + ' === "0,60,75,90,105,120,135,150" && ' + listIs('pt', '0'), 'список времени: не ограничено и от часа до двух с половиной; выбрано «не ограничено»')
      + expect('[...document.getElementById("pt").options].map(o => o.textContent).join("|") === "не ограничено|до 1 ч|до 1 ч 15 мин|до 1 ч 30 мин|до 1 ч 45 мин|до 2 ч|до 2 ч 15 мин|до 2 ч 30 мин"', 'названия пунктов')
      + expect(noPicks + ' && ' + capOf + ' === 100 && !("time" in ' + cfgMain + ')', 'списков «Подходов в неделю» и отдыха нет, лимит недели — 100, времени в настройке нет')
      + expect(dayEx + ' === 9', 'без времени в дне девять упражнений, как в первой версии')],
    ['до полутора часов', pick('#pt', 90) + settle + expect(listIs('pt', '90') + ' && ' + capOf + ' === 100', 'лимит недели — по времени: сборка сама укладывает дни в полтора часа')
      + expect('Math.max(...' + dayMins + ') <= 90 && ' + dayMins + '.length === 3', 'ни одна тренировка не длиннее полутора часов')
      + expect(draftSets + ' === 65 && ' + dayEx + ' === 8', 'в неделе 65 подходов, в дне до восьми упражнений (с 2 декабря 2026 отдых перед рабочими после разминки 2 мин: упражнение с разминкой на минуту длиннее; с 3 декабря 2026 отдых в многосуставных на ноги и со штангой 3 мин, в остальных многосуставных 2 мин 30 с, а в упражнении не больше четырёх подходов — было 71 и 8)')
      + expect(cfgMain + '.time === 90', 'время записано в настройку профиля')],
    ['до двух часов', pick('#pt', 120) + settle + expect(capOf + ' === 100 && Math.max(...' + dayMins + ') <= 120', 'тренировки до двух часов')
      + expect(draftSets + ' === 92 && ' + dayEx + ' === 10', 'в неделе 92 подхода, в дне десять упражнений: время заполнено подходами, дальше не пускают десять упражнений по четыре подхода (с 3 декабря 2026, предел подходов в упражнении и отдых 3 мин в многосуставных на ноги и со штангой; до того — 100, до лимита недели)')],
    ['до двух с половиной часов', pick('#pt', 150) + settle + expect(listIs('pt', '150') + ' && ' + capOf + ' === 100 && Math.max(...' + dayMins + ') <= 150 && ' + draftSets + ' === 91', 'и при двух с половиной часах 91 подход: в дне десять упражнений, в упражнении до четырёх подходов (до 3 декабря 2026 — 100, лимит недели)')],
    ['до часа пятнадцати', pick('#pt', 75) + settle + expect(capOf + ' === 100 && Math.max(...' + dayMins + ') <= 75 && !document.getElementById("pt-note")', 'тренировки до часа пятнадцати, подсказки «не уложиться» нет')
      + expect(draftSets + ' === 50 && ' + dayEx + ' === 7', 'в неделе 50 подходов, в дне до семи упражнений (до 3 декабря 2026 — 59 и 7: отдых в многосуставных был короче, в упражнении бывало пять подходов)')],
    ['час: подходов меньше, но укладывается', pick('#pt', 60) + settle + expect(capOf + ' === 100 && Math.max(...' + dayMins + ') <= 60 && !document.getElementById("pt-note")', 'тренировки до часа')
      + expect(draftSets + ' === 39 && ' + dayEx + ' === 5', '39 подходов, до пяти упражнений в дне (до 3 декабря 2026 — 41 и 6)')],
    ['узкий телефон: 360', size(360, 740)],
    ['снова полтора часа', pick('#pt', 90) + settle + expect(capOf + ' === 100 && !document.getElementById("pt-note") && ' + draftSets + ' === 65', 'снова 65 подходов, подсказки нет')],
    ['телефон', size(390, 844)],
    ['гибрид: время то же', mode('l:bench') + settle + expect(listIs('pt', '90') + ' && ' + capOf + ' === 100 && Math.max(...' + dayMins + ') <= 90', 'у гибрида при полутора часах тренировки тоже до полутора часов')],
    ['сила: лимит по времени, а не 80 по умолчанию', pick('#pt', 105) + settle + mode('p') + settle + expect(listIs('pt', '105') + ' && ' + capOf + ' === 100 && Math.max(...' + dayMins + ') <= 105', 'время на месте, лимит 100: выше своей цели подсобка всё равно не идёт')],
    ['своя программа: времени и лимита нет', mode('manual') + settle + expect('__t.wizStep() === "own:prog" && !document.getElementById("pt") && !document.getElementById("pb-budget")', 'в своей программе нет ни времени, ни лимита')],
    ['масса: время на месте', click('#pg-mass') + settle + expect(listIs('pt', '105') + ' && ' + capOf + ' === 100 && Math.max(...' + dayMins + ') <= 105 && ' + draftSets + ' === 79', 'у «Равномерно» при часе сорока пяти — 79 подходов (до 3 декабря 2026 — 86), тренировки до часа сорока пяти')],
    /* лимит, найденный по времени, не должен пережить само время: под «Силой» без времени — снова 80, у массы — 100 */
    ['сила без времени — 80, масса — 100', mode('p') + settle + pick('#pt', 0) + settle + expect(listIs('pt', '0') + ' && ' + capOf + ' === 80 && !("time" in ' + cfgMain + ')', 'под «Силой» без времени лимит — 80, времени в настройке нет')
      + click('#pg-mass') + settle + expect(capOf + ' === 100 && ' + dayEx + ' <= 9', 'у массы — лимит профиля; без времени — снова девять мест в дне')],
    ['снова по времени и принять', pick('#pt', 105) + settle + expect(capOf + ' === 100', 'при часе сорока пяти — по времени') + click('#prog-accept') + settle + accepted
      + expect(cfgMain + '.time === 105 && ' + cfgMain + '.program.budget === 100', 'в настройке — время 105 и программа с лимитом 100')
      + expect('JSON.stringify(' + cfgMain + '.program.fit) === JSON.stringify({ time: 105, rest: 120, mode: "even", days: 3 })', 'с программой записано, по чему найден лимит')
      + expect(capOf + ' === 100 && ' + sameProg, 'сразу после «Принять» лимит тот же, и новая программа совпадает с принятой')],
    ['после перезагрузки время помнится', RELOAD],
    ['программа после перезагрузки', go('program') + settle + expect(listIs('pt', '105') + ' && ' + capOf + ' === 100 && Math.max(...' + dayMins + ') <= 105', 'время — час сорок пять, лимит по времени тот же, тренировки не длиннее')
      + expect(sameProg, 'новая программа по-прежнему совпадает с принятой')],
    ['второй профиль: своё время', pick('#prof', 'p2') + settle + go('program') + settle + expect(listIs('pt', '0'), 'у второго профиля время не ограничено')],
    ['первый профиль: не ограничено — лимит снова свой', pick('#prof', 'me') + settle + go('program') + settle + pick('#pt', 0) + settle
      + expect(listIs('pt', '0') + ' && ' + capOf + ' === 100 && !("time" in ' + cfgMain + ')', 'лимит недели — 100, времени в настройке нет')],
    ['отдых в строке подхода', go('workout') + settle + press('Начать тренировку') + settle + expect('!document.querySelector("#view .ex-meta .tag") && [...document.querySelectorAll("#view .ex .set.head")].every(e => e.lastChild.textContent === "Отдых") && !document.getElementById("wk-rest")', 'у упражнения в тренировке нет пометок мышц и отдыха: отдых, который поставил дневник, — столбцом справа в строке подхода (просьба владельца, 2 декабря 2026); выбора отдыха нет')]
  ] },

  /* только в приложении: дни «День 1…N» без привязки к дням недели и их число — два, три или четыре. Программа пересобирается под выбранное число:
     при двух днях базовое из убранного дня переезжает, при четырёх новый день заполняется, а дни выравниваются по длине.
     Прежние записи не меняются и остаются в журнале со своим днём; новая тренировка записывается в выбранный день */
  { name: 'дни: два, три и четыре дня в неделю', data: 'seed', app: true, steps: [
    /* числа и заметки — как в days.test.ts, где сборка идёт без гиперэкстензии (noBack): её выключают в «Есть ограничения?» мастера (3 декабря 2026; до 18 декабря 2026 — шаг «Что беречь») */
    ['без гиперэкстензии', go('program') + settle + '__t.at("prog");' + settle + click('#care-backex') + settle + expect(cfgMain + '.backEx === false', 'гиперэкстензия выключена')],
    ['программа: три дня — Пн, Ср, Пт', go('program') + settle + expect('[...(__t.at("days"), document).querySelectorAll("#pw button")].map(b => b.textContent).join() === "Пн,Вт,Ср,Чт,Пт,Сб,Вс" && ' + WEEK_ON + ' === "Пн,Ср,Пт"', 'дни недели (просьба владельца, 6 декабря 2026): без отметки — Пн, Ср и Пт, три дня')
      + expect(dayNames('tab') + ' === "День 1,День 2,День 3" && ' + dayNames('prog') + ' === "День 1,День 2,День 3"', 'дни названы «День 1…3» и в действующей программе, и в новой')
      + expect('!/Понедельник|Среда|Пятница/.test(document.getElementById("view").textContent)', 'дни программы — «День N»: полных названий дней недели на экране нет')
      + 'sessionStorage.setItem("now3", ' + nowLoad + ');' + expect('sessionStorage.getItem("now3") !== ""', 'в заголовке новой программы есть «сейчас N»')
      + 'sessionStorage.setItem("w0", JSON.stringify(JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/"))));'
      + expect('JSON.parse(sessionStorage.getItem("w0")).length === 24 && JSON.parse(sessionStorage.getItem("w0")).some(x => x[1].slot === "fri")', 'в записях 24 тренировки, среди них — тренировки третьего дня')],
    ['два дня в неделю', wdays(1, 5) + expect(WEEK_ON + ' === "Пн,Пт" && ' + cfgMain + '.days === 2 && JSON.stringify(' + cfgMain + '.week) === "[1,5]"', 'отмечены Пн и Пт: два дня, число дней и дни недели записаны в настройку профиля')
      + expect(dayNames('tab') + ' === "День 1,День 2" && ' + dayNames('prog') + ' === "День 1,День 2"', 'и в действующей программе, и в новой — два дня')
      + 'const r = ' + draftRows + ';' + expect('r.length === 2 && r[0][0].startsWith("Жим лежа") && r[1][0].startsWith("Жим ногами") && r[1].some(t => t.startsWith("Разгибания ног"))', 'в днях — то базовое, что в них стояло, и оно идёт первым: в записях перед жимом ногами стоят разгибания ног, сборка ставит базовое дня вперёд')
      + expect('r[1].some(t => t.startsWith("Подтягивания")) && !r[0].some(t => t.startsWith("Подтягивания"))', 'в «Массе» базовые идут по двойной прогрессии и жертвовать ими незачем: подтягивания из третьего дня переехали во второй')
      + expect('!(__t.at("goal"), document).getElementById("pd-drop")', 'списка «Без базового» в «Массе» нет')
      + expect('!!(__t.at("tab"), document).getElementById("pd-away") && (__t.at("tab"), document).getElementById("pd-away").textContent.startsWith("День 3 сейчас не в неделе: Подтягивания и ещё 7 упражнений в план не попадают. Собери новую программу — сборка разложит неделю заново, а в своей программе добавь их в дни сам — или верни прежнее число дней.")', 'подсказка: третий день не в неделе, подтягивания в план не попадают')
      + expect(nowLoad + ' === sessionStorage.getItem("now3")', '«сейчас» — вся нынешняя неделя вместе с третьим днём, как при трёх днях')],
    ['что изменилось и почему', 'const t = ' + WHY + ';'
      + expect('t.includes("Подтягивания — в день 2") && t.includes("Дней в неделе стало меньше, а это базовое стояло в дне, которого больше нет") && !t.includes("Не в программе")', 'заметка о базовом, которое переехало, и почему') + expect('!/понедельник|в среду|в пятницу|undefined/i.test(t)', 'в заметках нет дней недели и «undefined»')
      + expect('/Порядок упражнений: [^.]*день 2/.test(t)', 'заметка о порядке: во втором дне базовое встало перед разгибаниями ног')
      + expect('t.includes("Один день в неделю") && t.includes("в каждой тренировке уже по девять упражнений")', 'второй день достался не всем мышцам — и названа настоящая причина')],
    ['два дня и полтора часа на тренировку', pick('#pt', 90) + settle + expect(noPicks + ' && ' + capOf + ' === 100 && ' + dayMins + '.length === 2 && Math.max(...' + dayMins + ') <= 90', 'лимит по времени, обе тренировки не длиннее полутора часов')],
    ['время снова не ограничено', pick('#pt', 0) + settle + expect(capOf + ' === 100', 'лимит — лимит профиля')],
    ['своя программа при дне вне недели: принять можно', mode('manual') + settle + expect('__t.wizStep() === "own:prog" && (__t.at("weights"), !!document.getElementById("onb-accept"))', '«Принять программу» на последнем шаге: неделя из двух дней — уже другая программа')
      + expect(draftRows + '.every(d => !d.some(t => t.startsWith("Подтягивания")))', 'в своей программе дневник неделю не пересобирает: подтягиваний в днях нет, пока их не добавишь')
      + expect('!!(__t.at("tab"), document).getElementById("pd-away")', 'на вкладке подсказка о третьем дне на месте')],
    /* в «Гибриде» остальные базовые по умолчанию — как подсобка (вывод 5 аудита): по проценту идёт только жим, и подтягивания переезжают, как в «Массе» */
    ['гибрид при двух днях: остальные базовые как подсобка', mode('l:bench') + settle + 'const r = ' + draftRows + ';'
      + expect('r[0][0].startsWith("Жим лежа") && r[1][0].startsWith("Жим лежа — лёгкий день")', 'тяжёлый день — первый, лёгкий — второй')
      + expect('r[1].some(t => t.startsWith("Подтягивания")) && !(__t.at("goal"), document).getElementById("pd-drop")', 'подтягивания из третьего дня переехали в день 2: по проценту они не идут, жертвовать нечем — списка «Без базового» нет')
      + expect(WHY + '.includes("Масса — вместе с лёгким днём, в день 2")', 'упражнение на массу стоит в лёгком дне, и об этом сказано')],
    /* «Остальные базовые» в мастере не спрашиваются (просьба владельца, 6 декабря 2026): всегда как подсобка, по проценту идёт только цель — жертвовать нечем */
    ['гибрид: остальные базовые не спрашиваем', expect('!(__t.at("goal"), document).querySelector("#po-plain, #po-grow, #po-hold, #pd-drop") && !document.getElementById("view").textContent.includes("Остальные базовые")', 'на шаге «Цель и время» нет ни «Остальных базовых», ни «Без базового»')],
    ['снова поровну и принять программу на два дня', mode('even') + settle + click('#prog-accept') + settle + accepted
      + expect('Object.keys(' + cfgMain + '.program.slots).join() === "mon,wed" && ' + cfgMain + '.days === 2 && ' + cfgMain + '.program.prev.days === 3', 'в программе два дня; запомнено, что до этого было три')
      + 'const cp = ' + cfgMain + '.program;' + expect('!("drop" in cp) && ["bench", "leg_press", "pullup"].every(id => JSON.stringify(cp.slots).includes(\'"\' + id + \'"\'))', 'в «Массе» программа ничем не жертвует: все три базовых в ней')
      + expect('!(__t.at("tab"), document).getElementById("pd-away")', 'подсказки о третьем дне больше нет: программа его заменила')],
    ['вернуть прежнюю: дней снова три', click('#prog-undo') + settle + expect('!("days" in ' + cfgMain + ') && !' + cfgMain + '.program', 'программы нет, число дней в настройке — снова три')
      + expect(dayNames('tab') + ' === "День 1,День 2,День 3" && !(__t.at("tab"), document).getElementById("pd-away") && ' + dayNames('prog') + ' === "День 1,День 2,День 3" && ' + WEEK_ON + ' === "Пн,Ср,Пт"', 'на экране снова три дня, третий — со своими упражнениями; отмечены Пн, Ср, Пт')],
    ['снова два дня, гибрид, и принять', wdays(1, 5) + mode('l:bench') + settle + click('#prog-accept') + settle + accepted
      + expect('Object.keys(' + cfgMain + '.program.slots).join() === "mon,wed" && ' + cfgMain + '.days === 2 && ' + cfgMain + '.program.focus === "bench"', 'в программе два дня, гибрид вокруг жима лежа')
      + expect(cfgMain + '.program.others === "plain" && !("drop" in ' + cfgMain + '.program)', 'остальные базовые — как подсобка, жертвовать нечем')
      + expect('JSON.stringify(JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/"))) === sessionStorage.getItem("w0")', 'прежние записи не изменились')],
    /* день атлет не выбирает: новая программа начинается с «Дня 1» (просьба владельца, 2 декабря 2026; core/days.ts, nextDay) */
    ['тренировка: дней два', go('workout') + settle + expect('!document.querySelector("#view .seg[aria-label=\\"День программы\\"]") && document.querySelector("#view .plan-day > .pday-h b").textContent === "День 1"', 'выбора дня нет: новая программа начинается с «Дня 1»')
      + expect(cfgMain + '.program.day1 === __t.day(0)', 'программа помнит, с какой даты её дни идут с первого')],
    ...session('день 2', 'День 2', 1, 2),
    ['журнал: новая запись — день 2, прежние — со своими днями', go('journal') + settle + journal(25) + 'const tags = [...document.querySelectorAll(".wo")].map(w => (w.querySelector(".wo-h .tag") || { textContent: "" }).textContent), fresh = document.querySelector("details.week .wo");'
      + expect('fresh.querySelector(".wo-h .tag").textContent === "день 2" && tags.includes("день 3") && tags.includes("день 1") && tags.every(t => /^день [1-4]$/.test(t))', 'у новой записи «день 2», у прежних — «день 1», «день 2» и «день 3»; дней недели в метках нет')
      + expect('JSON.stringify(JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/") && JSON.parse(sessionStorage.getItem("w0")).some(y => y[0] === x[0]))) === sessionStorage.getItem("w0")', 'прежние записи по-прежнему те же')],
    ['правка прежней записи третьего дня: её день на месте', 'const card = [...document.querySelectorAll(".wo")].find(w => (w.querySelector(".wo-h .tag") || { textContent: "" }).textContent === "день 3"); [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Изменить").click();' + settle
      + expect('[...document.querySelector("#view .seg").querySelectorAll("button")].map(b => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")).join() === "День 1,День 2,День 3*"', 'среди кнопок «День программы» есть третий день, и он нажат')
      + press('День 1') + settle + expect('[...document.querySelector("#view .seg").querySelectorAll("button")].map(b => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")).join() === "День 1*,День 2,День 3"', 'после нажатия на другой день её прежний день остался среди кнопок — вернуть можно')],
    ['отмена правки', press('Отмена') + settle + journal(25)],
    ['четыре дня в неделю', go('program') + settle + wdays(1, 3, 5, 6) + expect(cfgMain + '.days === 4 && JSON.stringify(' + cfgMain + '.pairs) === \'["fri-d4"]\'', 'Пн, Ср, Пт, Сб — четыре дня, дни 3 и 4 подряд: в «Гибриде» ноги в них основные только в одном')
      + 'const r = ' + draftRows + ';' + expect('r.length === 4 && r.every(d => d.length > 0)', 'в новой программе четыре дня, и ни один не пуст')
      + expect('r.filter(d => d.some(t => t.startsWith("Подтягивания") && !t.includes("лёгкий"))).length === 1', 'подтягивания — в одном дне: прежняя запись третьего дня поверх программы не вернулась')
      + expect('r.every(d => d.filter(t => /сила по запасу|тяжёлый день/.test(t)).length <= 1) && !r.flat().some(t => /^(Жим ногами|Подтягивания)/.test(t) && /сила по запасу|тяжёлый день|поддержание/.test(t)) && !(__t.at("goal"), document).getElementById("pd-drop")', 'по проценту — только жим лежа: остальные базовые как подсобка (с 6 декабря 2026 мастер не спрашивает), в каждом дне не больше одного тяжёлого дня, спрашивать, каким жертвовать, не о чем')
      + expect('!!document.querySelector("#view .grid4") || (__t.at("prog"), document).querySelectorAll("#pn-days .pslot, #onb-days .pslot").length === 4', 'четыре столбца дней (с днями «День N» — четыре дня в карусели)')
      + expect('(__t.at("tab"), document).querySelector("#view section.card p.sub").textContent.includes("День 3 и день 4 в ней пусты: заполнятся, когда примешь новую программу.")', 'в строке о действующей программе сказано, что новых дней в ней нет')],
    ['дни выровнены по длине', expect(WHY + '.includes("Дни выровнены по длине")', 'заметка о выравнивании дней')
      + expect('!' + WHY + '.includes("Этим базовым программа жертвовала")', 'программа на два дня ничем не жертвовала: остальные базовые в ней как подсобка — возвращать нечего')
      + 'const m = ' + dayMins + ';' + expect('m.length === 4 && Math.max(...m) - Math.min(...m) <= 30', 'тренировки отличаются не больше чем на полчаса: ' )],
    ['узкий телефон: 360', size(360, 740)],
    ['большой экран', size(...BIG)],
    ['телефон', size(390, 844)],
    ['сила в одном движении при четырёх днях: три дня из четырёх', mode('s:bench') + settle + expect(draftRows + '.filter(d => d.some(t => t.startsWith("Жим лежа"))).length === 3 && ' + draftRows + '.flat().filter(t => t.startsWith("Жим лежа — день техники")).length === 1', 'жим лежа — в трёх днях из четырёх: тяжёлый, лёгкий и день техники (просьба владельца, 4 декабря 2026)')],
    ['поровну и принять программу на четыре дня', mode('even') + settle + click('#prog-accept') + settle + expect('Object.keys(' + cfgMain + '.program.slots).join() === "mon,wed,fri,d4"', 'в программе четыре дня: прежние три и d4')],
    /* упражнение, которое стоит только в четвёртом дне принятой программы и которого нет в журнале */
    ['типовые упражнения — в справочник', go('setup') + settle + click('#starter-add') + settle + expect('document.getElementById("toast").textContent.startsWith("Добавлено упражнений: ")', 'типовые упражнения добавлены')],
    ['своя программа: упражнение только в четвёртый день', go('program') + settle + mode('manual') + settle + pick('#pa-d4', 'cable_crunch') + click('#pb-d4') + settle + click('#prog-accept') + settle + accepted
      + 'const P4 = ' + cfgMain + '.program.slots;' + expect('P4.d4.some(e => e.ex === "cable_crunch") && !["mon", "wed", "fri"].some(d => P4[d].some(e => e.ex === "cable_crunch"))', '«Скручивания на блоке» — только в четвёртом дне программы')],
    ['три дня: четвёртый день вне недели', wdays(1, 3, 5) + expect('!!(__t.at("tab"), document).getElementById("pd-away") && (__t.at("tab"), document).getElementById("pd-away").textContent.startsWith("День 4 сейчас не в неделе: ")', 'подсказка о четвёртом дне')],
    ['снова четыре дня', go('program') + settle + wdays(1, 3, 5, 6) + expect(cfgMain + '.days === 4 && !(__t.at("tab"), document).getElementById("pd-away")', 'четыре дня, подсказки нет')],
    ['тренировка: дней четыре', go('workout') + settle + expect('!document.querySelector("#view .seg[aria-label=\\"День программы\\"]") && document.querySelector("#view .plan-day > .pday-h b").textContent === "День 1"', 'выбора дня нет: программа на четыре дня начинается с «Дня 1»')],
    /* в четвёртом дне базового нет (их три), поэтому тренировка — только подсобка */
    ['день 4: план', go('workout') + settle + press('День 4') + settle + typeDay('#np-date', 2)],
    ['день 4: старт', press('Начать тренировку') + settle + expect('!document.querySelector(".cyc-sets, .cyc-rows") && document.querySelectorAll("input[id^=\'r-\']").length > 0', 'в четвёртом дне нет базового по процентам, есть подсобка')],
    ['день 4: подходы', typeAll('input[id^="r-"]', 10)],
    ['день 4: завершить', FINISH],
    ['журнал: запись четвёртого дня', go('journal') + settle + journal(26) + expect('document.querySelector("details.week .wo").querySelector(".wo-h .tag").textContent === "день 4"', 'у новой записи «день 4»: она первая — журнал от последней тренировки')],
    ['обзор', go('overview')],
    ['мышцы', go('muscles')],
    ['после перезагрузки дней по-прежнему четыре', RELOAD],
    ['программа после перезагрузки', go('program') + settle + expect(WEEK_ON + ' === "Пн,Ср,Пт,Сб" && (__t.at("tab"), document).querySelectorAll("#view section.card")[0].querySelectorAll(".pday").length === 4', 'выбрано четыре дня, в действующей программе четыре столбца')],
    ['второй профиль: дней три', pick('#prof', 'p2') + settle + go('program') + settle + expect(WEEK_ON + ' === "Пн,Ср,Пт" && ' + DRAFT + '.querySelectorAll(".pday").length === 3', 'у второго профиля своё число дней')],
    ['первый профиль: снова три дня', pick('#prof', 'me') + settle + go('program') + settle + wdays(1, 3, 5) + expect('!("days" in ' + cfgMain + ') && ' + DRAFT + '.querySelectorAll(".pday").length === 3', 'три дня: поля в настройке нет')
      + expect('(__t.at("tab"), document).querySelector("#view section.card p.sub").textContent.includes("Ещё не было по ней: день 1, день 2 и день 3.") && !(__t.at("tab"), document).getElementById("prog-undo")', 'по программе уже была тренировка — в четвёртом дне, которого теперь нет в неделе: «Вернуть прежнюю» не предлагается')
      + expect('JSON.stringify(JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/") && JSON.parse(sessionStorage.getItem("w0")).some(y => y[0] === x[0]))) === sessionStorage.getItem("w0")', 'прежние записи так и не изменились')]
  ] },

  /* упражнение, которое не успеваешь, и время по факту (просьба владельца, 25 ноября 2026; docs/03, раздел 20): разгибания ног два раза подряд не сделаны
     во втором дне — дневник убирает их из плана и переносит в другой день; время от «Начать тренировку» до «Завершить» (просьба владельца, 26 ноября 2026) поправляет его оценку */
  { name: 'время по факту и «Не делал два раза»', data: 'seed', app: true, steps: [
    ...[[0, 100], [7, 105]].flatMap(([d, min], i) => [
      ['день 2, неделя ' + (i + 1) + ': план', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', d) + settle
        + expect('!document.getElementById("view").textContent.includes("Не делал два раза")', 'поправки ещё нет: пропусков меньше двух')],
      ['день 2, неделя ' + (i + 1) + ': старт', press('Начать тренировку') + settle
        /* часы идущей тренировки (просьба владельца, 26 ноября 2026): видно, что отсчёт пошёл */
        + expect('document.getElementById("wk-timer").textContent === "0:00" && !document.querySelector("#tabs .dot")', 'на вкладке «Тренировка» — часы от старта')
        /* на тестировании часы на вкладке не заметили (просьба владельца, 29 ноября 2026): наверху тренировки — часы крупно; карточки «Время пошло» в памятке с 2 декабря 2026 нет (просьба владельца) */
        + expect(MEMO3, 'в памятке три карточки, без «Время пошло»')
        + expect('document.getElementById("wk-clock").textContent === "0:00" && document.querySelector("#view .wk-clock-l").textContent + document.getElementById("wk-clock").textContent === "Тренировка идёт0:00" && document.querySelector("#view .wk-clock").nextElementSibling === document.querySelector("#view .wk-dots")', 'наверху тренировки, над полосами упражнений, — часы «Тренировка идёт»')
        + click('#memo-ok') + settle + expect('!document.getElementById("memo-sheet") && !document.getElementById("toast").textContent.includes("Время пошло")', 'памятку закрыли — всплывающего «Время пошло» нет (просьба владельца, 29 ноября 2026): о часах говорят часы «Тренировка идёт» наверху тренировки') + (i ? '' : ''
        /* раскладка разминки (просьба владельца, 25 ноября 2026; docs/03, раздел 17): первое упражнение на мышцу в тренажёре — один подход на 70%,
           базовое — два, 50% и 80%; бицепс уже работал в тяге — без разминки. С 1 декабря 2026 — строками подходов «Р» над рабочими */
        + expect(warmIs('Разгибания ног', '5'), 'перед разгибаниями ног — один разминочный подход')
        + expect(warmIs('Жим ногами', '6,3'), 'перед жимом ногами — два')
        + expect('!' + exCard('Бицепс с EZ-штангой') + '.querySelector(".set.warm")', 'бицепс уже работал в тяге — разминки нет'))],
      /* кнопки «не делал» в идущей тренировке нет (просьба владельца, 3 декабря 2026): несделанное упражнение остаётся без повторов и отмечается «не делал» при «Завершить» */
      ['день 2, неделя ' + (i + 1) + ': разгибания ног — без подходов, остальное сделано', typeAll('input[id^="r-"]', 10) + '{ const k = ' + exCard('Разгибания ног') + '.querySelector("input[id^=r-]").id.split("-")[1]; __t.typeAll("input[id^=\\"r-" + k + "-\\"]", ""); }' + settle
        + expect('!document.querySelector("#view button[aria-label=\'Отметить «не делал»\']") && [...' + exCard('Разгибания ног') + '.querySelectorAll("input[id^=r-]")].every(e => !e.value)', 'кнопки «не делал» нет, у разгибаний ног повторы пустые')],
      /* время идущей тренировки переживает перезагрузку: отметка старта лежит в черновике */
      ...(i ? [['перезагрузка посреди тренировки', RELOAD]] : []),
      ['день 2, неделя ' + (i + 1) + ': завершить — одно упражнение «не делал»', press('Завершить тренировку') + settle
        + expect('!document.getElementById("wk-min")', 'время дневник не спрашивает: его дают кнопки «Начать тренировку» и «Завершить»')
        + expect('document.querySelector(".wk-bar .confirm p").textContent.includes("Упражнений без единого подхода: 1 — будут отмечены «не делал».")', 'упражнение без подходов будет отмечено «не делал»')],
      ['день 2, неделя ' + (i + 1) + ': через ' + min + ' мин после старта — завершить', ahead(min) + press('Завершить') + OUT + settle
        + expect(savedW + '.find(w => w.date === __t.day(' + d + ')).min === ' + min, 'в записи — время от «Начать тренировку» до «Завершить»')
        + expect(savedW + '.every(w => w.began == null)', 'у законченной записи отметки старта нет')
        + expect('!document.getElementById("wk-timer") && !document.getElementById("wk-clock")', 'часов больше нет')
        + expect(toastIs('Тренировка сохранена, шла ' + (min >= 60 ? Math.floor(min / 60) + ' ч ' + (min % 60) + ' мин' : min + ' мин')), 'сообщение называет время')]
    ]),
    ['день 2, неделя 3: в плане поправка', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 14) + settle
      + expect(skipRow + '.textContent.endsWith("в День 1") && !' + skipRow + '.textContent.includes("Не делал два раза")', 'разгибания ног остались строкой плана: уходят в день 1, без пометки у названия')
      + expect('document.getElementById("np-eta").title.includes("Оценка — по твоему темпу")', 'время плана — по темпу атлета: так сказано в подсказке у времени в шапке плана (строки «Время: …» над планом нет, просьба владельца, 1 декабря 2026)')],
    /* галочек у поправок нет (просьба владельца, 26 ноября 2026): план выставляет дневник */
    ['поправка без галочки', expect('!document.getElementById("pp-leg_ext") && !document.querySelector("#view .adj-box input[type=checkbox]")', 'у поправки нет галочки, карточки «Что дневник меняет» нет')],
    /* карточки «Конец тренировки» с блоком «Дневник убрал из плана» и кнопкой «Вернуть» нет (просьба владельца, 3 декабря 2026): убранного упражнения в идущей тренировке нет совсем */
    ['старт: убранного нет', press('Начать тренировку') + settle + expect('!document.getElementById("back-leg_ext") && !' + exCard('Разгибания ног') + ' && !document.getElementById("view").textContent.includes("Дневник убрал")', 'ни карточки разгибаний ног, ни блока «Дневник убрал из плана» с «Вернуть»')],
    /* в идущей тренировке крестика «убрать» нет (просьба владельца, 26 ноября 2026): передумал — тренировка начинается заново; с 3 декабря 2026 нет и «не делал» */
    ['крестика «убрать» нет', expect('!document.querySelector("#view button[aria-label=\'Убрать упражнение\']") && !document.querySelector("#view button[aria-label=\'Отметить «не делал»\']")', 'у упражнений нет ни «убрать», ни «не делал»')],
    ['подходы', typeAll('input[id^="r-"]', 10)],
    ['завершить без него', FINISH + settle + expect('document.getElementById("toast").textContent === "Тренировка сохранена. Программа поправлена: Разгибания ног в тренажере — в День 1"', 'сообщение называет перенос')],
    ['программа: разгибания ног в дне 1', go('program') + settle + 'const P = ' + cfgMain + '.program;'
      + expect('P.name === "Своя программа" && P.slots.mon.some(e => e.ex === "leg_ext") && !P.slots.wed.some(e => e.ex === "leg_ext")', 'перенос записан в программу')],
    ['день 1: в плане разгибания ног', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 19) + settle
      + expect('[...document.querySelectorAll("#view .plan-row")].some(r => r.textContent.startsWith("Разгибания ног в тренажере"))', 'день 1 получил упражнение')],
    ['журнал: время в законченной записи', go('journal') + settle + press('Изменить') + settle + expect('document.getElementById("wk-min").value === ""', 'у последней тренировки времени нет: «Завершить» нажато через несколько секунд после «Начать»')],
    ['время записи', type('#wk-min', 70) + press('Сохранить изменения') + OUT + settle + expect(savedW + '.find(w => w.date === __t.day(14)).min === 70', 'время записано')]
  ] },

  /* вес по ходу тренировки (просьба владельца, 28 ноября 2026; docs/03, раздел 25): подход на нижней границе диапазона — следующим подходам вес легче
     по Эпли, строки причины под подходами нет (просьба владельца, 3 декабря 2026); исправил повторы — вес снова по плану; подход легче верха на 2 и больше — тяжелее; вес, вписанный руками, дневник
     не трогает; добавленный подход берёт поправку; у упражнения без веса — подсказка, как его подобрать (карточки «Подбери вес» в памятке с 2 декабря 2026 нет).
     Первое упражнение дня 2 на примерных данных — разгибания ног: 8–12, запас по методике 1 — на экране «1–2», шаг 2.5 */
  { name: 'тренировка: вес по ходу', data: 'seed', app: true, steps: [
    ['план дня 2', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0)],
    /* обратную бабочку дневник предлагает новым упражнением (задние дельты ниже рабочей зоны): веса у неё ещё нет */
    ['старт: у обратной бабочки веса нет — подсказка «Подбери вес»', press('Начать тренировку') + settle
      + expect(MEMO3, 'в памятке три карточки: «Подбери вес» нет, подсказка — у самого упражнения (просьба владельца, 2 декабря 2026)')
      + expect('[...document.querySelectorAll("#view .ex")].filter(c => c.querySelector(".pick")).map(c => c.querySelector("h3").textContent).join() === "Обратная бабочка"', 'подсказка подбора веса — только у упражнения без веса')
      + click('#memo-ok') + settle + 'sessionStorage.setItem("w01", document.getElementById("w-0-1").value);'
      + expect('document.getElementById("view").querySelector(".ex h3").textContent === "Разгибания ног в тренажере"', 'первое — разгибания ног')],
    ['подход 1 на нижней границе: дальше легче', type('#r-0-0', 8) + type('#q-0-0', 1) + settle
      + 'const w0 = +document.getElementById("w-0-0").value, w1 = +document.getElementById("w-0-1").value, c = document.getElementById("w-0-0").closest(".ex");'
      + expect('w1 === Math.min(w0 - 2.5, Math.floor(w0 * 1.3 / (1 + 10 / 30) / 2.5 + 1e-6) * 2.5) && w1 < +sessionStorage.getItem("w01")', 'второй подход легче: по Эпли на 9 повторов с запасом 1, вниз до шага')
      + expect('!c.querySelector(".live") && !/Дальше (легче|тяжелее)/.test(c.textContent)', 'под подходами строки причины нет: новый вес — в поле второго подхода (просьба владельца, 3 декабря 2026)')],
    /* запас диапазоном (просьба владельца, 3 декабря 2026; docs/03, раздел 25.4): в поле «Запас» серым «1–2», запас 2 — в цели, повторы как есть:
       8 с запасом 2 — та же нижняя граница, второй подход так же легче (до 3 декабря 2026 это было как 9 с запасом 1 — без поправки) */
    ['запас 2 — в диапазоне 1–2: дальше так же легче', type('#q-0-0', 2) + settle
      + 'const w0 = +document.getElementById("w-0-0").value, w1 = +document.getElementById("w-0-1").value;'
      + expect('document.getElementById("q-0-1").placeholder === "1–2" && document.querySelector("#view .ex .goal").textContent.endsWith("каждый подход — до запаса 1–2")', 'в строке цели и серым в поле «Запас» — диапазон «1–2»')
      + expect('w1 === Math.min(w0 - 2.5, Math.floor(w0 * (1 + 10 / 30) / (1 + 10 / 30) / 2.5 + 1e-6) * 2.5) && w1 < +sessionStorage.getItem("w01")', 'второй подход легче: запас в диапазоне — повторы как есть, по Эпли от 8 + 2 на 9 с запасом 1, вниз до шага, не меньше шага')],
    ['исправил: 10 повторов — вес по плану', type('#r-0-0', 10) + settle
      + expect('document.getElementById("w-0-1").value === sessionStorage.getItem("w01")', 'вес второго подхода — снова по плану')],
    ['подход 1 лёгкий: дальше тяжелее', type('#r-0-0', 16) + settle
      + expect('+document.getElementById("w-0-1").value > +sessionStorage.getItem("w01") && !document.getElementById("w-0-0").closest(".ex").querySelector(".live")', 'второй подход тяжелее, строки причины нет')],
    ['вес третьего вписан руками — его дневник не трогает', type('#w-0-2', 45) + type('#r-0-0', 8) + settle
      + expect('document.getElementById("w-0-2").value === "45" && +document.getElementById("w-0-1").value < +sessionStorage.getItem("w01")', 'третий — 45, как вписал атлет; второй снова легче')],
    /* «+ Подход» в идущей тренировке нет (просьба владельца, 29 ноября 2026): добавить подход, который дневник сделал бы легче, нельзя */
    ['подходы записаны: веса записанных не меняются', type('#r-0-1', 10) + type('#r-0-2', 7) + settle
      + expect('document.getElementById("w-0-2").value === "45" && document.querySelectorAll("input[id^=\\"w-0-\\"]").length === 3', 'третий — 45, как вписал атлет, подходов три')
      + expect('!document.querySelector("#view button[aria-label^=\\"Убрать подход\\"]") && ![...document.querySelectorAll("#view .ex .btn")].some(b => b.textContent === "Подход") && !document.querySelector("#view input[id^=\\"ex-note-\\"]")', 'в идущей тренировке нет «+ Подход», крестика у подхода и заметки к упражнению')],
    ['автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки веса на месте', RELOAD],
    /* после перезагрузки пустой вес приходит из записи нулём («0x?»): у упражнения без веса поля снова пустые и подсказка «Подбери вес» на месте,
       а не 0 — с нулём вписанный вес первого подхода до следующих не доходил (ошибка, найдена владельцем 6 декабря 2026; core/rules.ts, liveBlank) */
    ['после перезагрузки: у упражнения без веса поля пустые, а не 0', go('workout') + settle + 'const c = ' + exCard('Обратная бабочка') + ';'
      + expect('c && [...c.querySelectorAll("input[id^=\\"w-\\"]")].every(e => e.value === "") && !!c.querySelector(".pick")', 'веса нет — поля пустые, подсказка «Подбери вес»')],
    /* упражнение без веса: вес первого подхода вписан после повторов и запаса — следующие подходы всё равно берут его (ошибка, найдена владельцем
       6 декабря 2026: второй подход оставался пустым, вес шёл следом, только когда его вписывали до повторов); исправил вес — следующие за ним */
    ['без веса: повторы и запас, потом вес — следующие подходы с ним', 'const c = ' + exCard('Обратная бабочка') + ', k = [...document.querySelectorAll("#view .ex")].indexOf(c), lo = +document.getElementById("r-" + k + "-0").placeholder.split("–")[0]; sessionStorage.setItem("kb", k);'
      + '__t.type("#r-" + k + "-0", 0, lo + 1); __t.type("#q-" + k + "-0", 0, 1);'
      + expect('[1, 2].every(j => document.getElementById("w-" + k + "-" + j).value === "")', 'веса ещё нет — следующие пустые')
      + '__t.type("#w-" + k + "-0", 0, 20);' + settle
      + expect('[1, 2].every(j => document.getElementById("w-" + sessionStorage.getItem("kb") + "-" + j).value === "20")', 'вписал вес первого подхода после повторов и запаса — второй и третий подход 20')],
    ['исправил вес первого подхода — следующие за ним', 'const k = sessionStorage.getItem("kb");' + '__t.type("#w-" + k + "-0", 0, "22,5");' + settle
      + expect('[1, 2].every(j => document.getElementById("w-" + sessionStorage.getItem("kb") + "-" + j).value === "22.5")', 'второй и третий подход — 22.5, как исправленный первый')],
    ['ещё раз автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки вписанный вес на месте', RELOAD],
    ['вес обратной бабочки — во всех подходах', go('workout') + settle + expect('[...' + exCard('Обратная бабочка') + '.querySelectorAll("input[id^=\\"w-\\"]")].every(e => e.value === "22.5")', 'после перезагрузки во всех подходах 22.5')]
  ] },

  /* крупный шаг веса (просьба владельца, 6 декабря 2026, вариант «8–16 + держать вес»; docs/03, раздел 36): «Средние дельты в тренажере» 5 кг при шаге
     2.5 кг стояли «2 × 8–28». Здесь то же на разгибаниях ног — первом упражнении дня 2 примерных данных: копия, где они шли по 5 кг, подходы 1 и 2
     взяли 16. Диапазон — 8–16, а не 8–28; подходы 1 и 2 — на 7.5 кг, третий на 5; у подходов на новом весе серым «5–16»: 6 повторов на 7.5 —
     следующий остаётся на 7.5 (раньше стал бы легче), меньше 5 — легче, и его подсказка снова «8–16» */
  { name: 'тренировка: крупный шаг веса', data: 'empty', app: true, steps: [
    ['копия: разгибания ног по 5 кг', loadCopy('JSON.stringify((p => { for (const w of p.profiles[0].workouts) if (w.slot === "wed") for (const it of w.items) if (it.ex === "leg_ext") it.sets = w.date === "2025-11-05" ? "5x16 5x16 5x14" : "5x14 5x13 5x12"; return p; })(JSON.parse(__t.pack)))')
      + settle + click('#import-go') + settle + expect('document.getElementById("toast").textContent === "Копия загружена: 24 тренировки"', 'копия загружена')],
    ['план дня 2', go('workout') + settle + typeDay('#np-date', 0)],
    ['старт: подходы 1 и 2 на 7.5 кг, у них серым «5–16»', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'const c = document.getElementById("w-0-0").closest(".ex");'
      + expect('c.querySelector("h3").textContent === "Разгибания ног в тренажере" && c.querySelector(".ex-meta .goal").textContent.startsWith("Цель: ") && c.querySelector(".ex-meta .goal").textContent.includes(" × 8–16 повторов")', 'диапазон 8–16, а не 8–28: не шире 8 и в поправке «Диапазон по шагу веса»')
      + expect('["w-0-0", "w-0-1", "w-0-2"].map(i => document.getElementById(i).value).join() === "7.5,7.5,5"', 'на 7.5 кг — подходы 1 и 2, взявшие 16; третий остаётся на 5')
      + expect('["r-0-0", "r-0-1", "r-0-2"].map(i => document.getElementById(i).placeholder).join() === "5–16,5–16,8–16"', 'у подходов на новом весе серым «5–16», у третьего — диапазон упражнения')],
    ['подход 1: 6 повторов — второй остаётся на 7.5', type('#r-0-0', 6) + type('#q-0-0', 1) + settle
      + expect('document.getElementById("w-0-1").value === "7.5" && document.getElementById("r-0-1").placeholder === "5–16"', 'на новом весе от 5 повторов — вес держится, следующий не легче')],
    ['подход 1: 9 повторов — 7.5 уже не новый, у второго «8–16»', type('#r-0-0', 9) + settle
      + expect('document.getElementById("w-0-1").value === "7.5" && document.getElementById("r-0-1").placeholder === "8–16"', 'первый подход взял на 7.5 нижнюю границу — вес для атлета не новый, подсказка второго как строка цели (просьба владельца, 10 декабря 2026)')],
    ['подход 1: 4 повтора — второй легче', type('#r-0-0', 4) + settle
      + expect('+document.getElementById("w-0-1").value < 7.5 && document.getElementById("r-0-1").placeholder === "8–16"', 'меньше 5 — следующий легче, и его подсказка снова «8–16»')],
    ['автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки веса на месте', RELOAD]
  ] },

  /* подсказка «5–верх» — только на весе, новом для атлета (просьба владельца, 10 декабря 2026; docs/03, раздел 36, пункт 6): у «Бицепса Bayesian curl»
     второй подход перешёл с 11.25 на 13.75 (+22%), а первый уже работал на 16.25 — серым у второго стояло «5–14». Здесь разгибания ног: в прошлый раз
     первый подход сделал 7.5 × 9, второй взял 16 на 5 кг и идёт на 7.5 — для атлета вес не новый, у всех подходов серым «8–16»; правило веса то же */
  { name: 'тренировка: подсказка на весе, который уже делал', data: 'empty', app: true, steps: [
    ['копия: первый подход уже на 7.5', loadCopy('JSON.stringify((p => { for (const w of p.profiles[0].workouts) if (w.slot === "wed") for (const it of w.items) if (it.ex === "leg_ext") it.sets = w.date === "2025-11-05" ? "7.5x9@1 5x16@1 5x14@1" : "5x14 5x13 5x12"; return p; })(JSON.parse(__t.pack)))')
      + settle + click('#import-go') + settle + expect('document.getElementById("toast").textContent === "Копия загружена: 24 тренировки"', 'копия загружена')],
    ['план дня 2', go('workout') + settle + typeDay('#np-date', 0)],
    ['старт: второй подход на 7.5, серым «8–16»', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect('["w-0-0", "w-0-1", "w-0-2"].map(i => document.getElementById(i).value).join() === "7.5,7.5,5"', 'первый остаётся на 7.5, второй, взявший 16, — на 7.5, третий на 5')
      + expect('["r-0-0", "r-0-1", "r-0-2"].map(i => document.getElementById(i).placeholder).join() === "8–16,8–16,8–16"', 'в прошлый раз первый подход взял 9 на 7.5 — у второго не «5–16», а диапазон упражнения')],
    ['подход 1: 10 повторов — второй на 7.5, серым «8–16»', type('#r-0-0', 10) + type('#q-0-0', 1) + settle
      + expect('document.getElementById("w-0-1").value === "7.5" && document.getElementById("r-0-1").placeholder === "8–16"', 'подход в диапазоне вес второго не меняет, подсказка — диапазон упражнения')]
  ] },

  /* пробный подход (просьба владельца, 13 декабря 2026, выбор «Догоняет рабочий»; docs/03, раздел 37): на «Тяге нижнего блока к поясу» атлет подбирал вес —
     подход 1 лёгкий, 10 повторов с запасом 5, подход 2 намного тяжелее; в следующий раз план ставил подходу 1 шаг сверх его маленького веса. Здесь
     разгибания ног — первое упражнение дня 2 примерных данных: в прошлый раз подход 1 — 5 × 16 с запасом 5, подходы 2 и 3 — 15 кг. Подход 1 взял верх,
     а следующий за ним тяжелее — в плане он с весом подхода 2, а не 7.5 */
  { name: 'тренировка: пробный подход', data: 'empty', app: true, steps: [
    ['копия: подход 1 подбирал вес', loadCopy('JSON.stringify((p => { for (const w of p.profiles[0].workouts) if (w.slot === "wed") for (const it of w.items) if (it.ex === "leg_ext") it.sets = w.date === "2025-11-05" ? "5x16@5 15x12@1 15x11@1" : "5x14 5x13 5x12"; return p; })(JSON.parse(__t.pack)))')
      + settle + click('#import-go') + settle + expect('document.getElementById("toast").textContent === "Копия загружена: 24 тренировки"', 'копия загружена')],
    ['план дня 2: все подходы — 15 кг', go('workout') + settle + typeDay('#np-date', 0)
      + expect('[...document.querySelectorAll("#view .plan-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере").querySelectorAll(".chip").length === 3 && [...[...document.querySelectorAll("#view .plan-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере").querySelectorAll(".chip")].every(c => c.textContent.startsWith("15"))', 'в карточке дня у разгибаний три веса по 15 кг: пробный подход 1 — с весом подхода 2')],
    ['старт: подход 1 — 15 кг', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'const c = document.getElementById("w-0-0").closest(".ex");'
      + expect('c.querySelector("h3").textContent === "Разгибания ног в тренажере" && ["w-0-0", "w-0-1", "w-0-2"].map(i => document.getElementById(i).value).join() === "15,15,15"', 'в идущей тренировке все подходы — 15 кг, а не 7.5, 15, 15')]
  ] },

  /* несделанные подходы остаются в плане (решение владельца, 30 декабря 2026, выбор «Как в плане»; docs/03, раздел 40): у разгибаний ног — первого упражнения
     дня 2 примерных данных, в плане три подхода — сделан один. «Завершить» говорит, что два без повторов, в записи они «не делал» (x-), в «Журнале» виден
     один сделанный, а в плане следующего раза снова три. В правке записи несделанные подходы — пустые строки: вписал повторы — подход сделан */
  { name: 'тренировка: сделал не все подходы', data: 'seed', app: true, steps: [
    ['старт дня 2: у разгибаний ног три подхода', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0) + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(exCardName(0) + ' === "Разгибания ног в тренажере" && __t.count("input[id^=\\"r-0-\\"]") === 3', 'первое упражнение — разгибания ног, три подхода')],
    ['сделан один подход, остальные упражнения — все', typeAll('input[id^="r-"]:not([id^="r-0-"])', 10) + allReps() + '__t.type("#r-0-0", 0, 10);' + settle],
    ['завершить: два подхода без повторов', press('Завершить тренировку') + settle
      + expect('document.querySelector("#view .confirm").textContent.includes("Без повторов осталось 2 подхода — в журнал они не попадут.")', 'вопрос говорит о двух подходах')
      + press('Завершить') + OUT + settle
      + expect(LEFT_REC + '.sets === "50x10 50x- 42.5x-"', 'в записи — сделанный подход и два несделанных со своим весом')],
    ['журнал: виден один подход', go('journal') + settle + expect(LEFT_ROW + '.querySelectorAll(".chip").length === 1', 'у разгибаний ног — один сделанный подход')],
    ['следующий раз: снова три подхода', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 7) + settle
      + expect('[...document.querySelectorAll("#view .plan-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере").querySelectorAll(".chip").length === 3', 'в плане — три подхода, как и было')],
    ['правка записи: несделанные — пустые строки', go('journal') + settle + press('Изменить') + settle
      + expect('__t.count("input[id^=\\"r-0-\\"]") === 3 && document.getElementById("r-0-1").value === "" && document.getElementById("w-0-1").value === "50"', 'в правке — три строки, вторая без повторов')
      + '__t.type("#r-0-1", 0, 9);' + settle + press('Сохранить изменения') + OUT + settle
      + expect(LEFT_REC + '.sets === "50x10 50x9 42.5x-"', 'вписал повторы — подход сделан')],
    ['журнал: два подхода', go('journal') + settle + expect(LEFT_ROW + '.querySelectorAll(".chip").length === 2', 'у разгибаний ног — два сделанных подхода')]
  ] },

  /* свой шаг упражнения (просьба владельца, 18 декабря 2026: «во время тренировки можно было поменять шаг веса у упражнения, если там например необычный
     тренажер или блок и программа запомнила изменения для этого упражнения»; docs/03, раздел 38; ui/wkstep.ts). Разгибания ног — первое упражнение дня 2
     примерных данных, тренажёр с шагом 2.5, план 50, 50, 42.5. В идущей тренировке «Шаг 2.5 кг» следом за «Как делать»: шаг 5 — подходы без повторов
     встают на сетку 5 (42.5 → 40), разминка и вес по ходу идут шагом 5, шаг лежит в справочнике профиля (wstep) и переживает перезагрузку;
     «Как у снаряда» его снимает. У жима ногами (без снаряда), бицепса на EZ-грифе и тяги Т-бара (штанга) шаг всегда 2.5 — кнопки нет.
     После тренировки план и «Упражнения» знают шаг; упражнение переложили на другой снаряд — шаг снят */
  { name: 'тренировка: шаг веса упражнения', data: 'seed', app: true, steps: [
    ['старт дня 2: у разгибаний ног — «Шаг 2.5 кг»', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0) + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(exCardName(0) + ' === "Разгибания ног в тренажере" && document.getElementById("wst-0").textContent === "Шаг 2.5 кг" && document.getElementById("howto-0").nextElementSibling === document.getElementById("wst-0")', 'кнопка «Шаг 2.5 кг» — в строке названия, следом за «Как делать»')
      + expect('["w-0-0", "w-0-1", "w-0-2"].map(i => document.getElementById(i).value).join() === "50,50,42.5"', 'план разгибаний — 50, 50, 42.5')
      + expect('["Жим ногами", "Бицепс с EZ-штангой стоя", "Горизонтальная тяга Т-бар"].every(n => { const c = ' + exCard('@') .replace('"@"', 'n') + '; return c && !c.querySelector("[id^=\\"wst-\\"]"); })', 'у жима ногами (без снаряда), бицепса на EZ-грифе и тяги Т-бара (штанга) кнопки шага нет: шаг всегда 2.5')
      + expect('!!' + exCard('Жим гантелей под углом 45') + '.querySelector("[id^=\\"wst-\\"]")', 'у жима гантелей кнопка есть')],
    ['открыть поле шага', click('#wst-0') + settle
      + expect('!!document.getElementById("wst-box-0") && document.getElementById("wst-in-0").value === "2.5" && document.getElementById("wst-0").getAttribute("aria-expanded") === "true"', 'под шапкой — поле шага с 2.5')
      + expect('!document.getElementById("wst-gear-0")', 'своего шага ещё нет — «Как у снаряда» нет')],
    ['шаг 0 — сообщение, поле остаётся', type('#wst-in-0', '0') + click('#wst-ok-0') + settle
      + expect(toastIs('Шаг — число больше нуля, до 50 кг') + ' && !!document.getElementById("wst-box-0")', 'сообщение, поле открыто')],
    ['шаг 5: подходы без повторов — на сетке 5', type('#wst-in-0', '5') + click('#wst-ok-0') + settle
      + expect(toastIs('Шаг сохранён: разгибания ног в тренажере — 5 кг'), 'сообщение «Шаг сохранён»')
      + expect('document.getElementById("wst-0").textContent === "Шаг 5 кг" && !document.getElementById("wst-box-0")', 'на кнопке — 5, поле закрыто')
      + expect('["w-0-0", "w-0-1", "w-0-2"].map(i => document.getElementById(i).value).join() === "50,50,40"', '42.5 → 40: к ближнему на сетке 5, ровно посередине — вниз')
      + expect('[...document.querySelectorAll("#view input[id^=\\"ww-0-\\"]")].every(i => +i.value % 5 === 0)', 'разминка «Р» — тоже шагом 5')
      + 'const c = ' + cfgMain + ';' + expect('c.ex.leg_ext.wstep === 5', 'в справочнике профиля — wstep 5')],
    ['подход 1 на нижней границе: дальше легче на шаг 5', type('#r-0-0', 8) + type('#q-0-0', 1) + settle
      + expect('+document.getElementById("w-0-1").value < 50 && +document.getElementById("w-0-1").value % 5 === 0', 'второй подход легче — вес на сетке 5')],
    ['автосохранение', wait(AUTOSAVE)],
    ['перезагрузка', RELOAD],
    ['после перезагрузки шаг 5 на месте', go('workout') + settle
      + expect('document.getElementById("wst-0").textContent === "Шаг 5 кг" && document.getElementById("w-0-2").value === "40"', 'кнопка «Шаг 5 кг», третий подход 40')],
    ['«Как у снаряда» снимает свой шаг', click('#wst-0') + settle
      + expect('document.getElementById("wst-gear-0").textContent === "Как у снаряда «Тренажёр»: 2.5 кг"', 'кнопка «Как у снаряда «Тренажёр»: 2.5 кг»')
      + click('#wst-gear-0') + settle
      + expect(toastIs('Шаг сохранён: разгибания ног в тренажере — 2.5 кг, как у снаряда') + ' && document.getElementById("wst-0").textContent === "Шаг 2.5 кг"', 'сообщение, на кнопке 2.5')
      + 'const c = ' + cfgMain + ';' + expect('!("wstep" in c.ex.leg_ext)', 'своего шага в справочнике нет')],
    ['снова шаг 5 и завершить', click('#wst-0') + settle + type('#wst-in-0', '5') + key('#wst-in-0', 'Enter') + settle
      + expect('document.getElementById("wst-0").textContent === "Шаг 5 кг"', 'Enter сохраняет шаг') + FINISH],
    ['следующая тренировка: разгибания ног на сетке 5', go('workout') + settle
      + 'const r = [...document.querySelectorAll("#view .plan-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере");'
      + expect('r && r.querySelectorAll(".chip").length > 0 && [...r.querySelectorAll(".chip")].every(c => parseFloat(c.textContent) % 5 === 0)', 'в карточке дня веса разгибаний — кратны 5')],
    ['«Упражнения»: у разгибаний ног — «шаг 5 кг»', go('setup') + settle + click('#gear-machine > summary') + settle
      + expect('document.getElementById("own-step-leg_ext").textContent === " · шаг 5 кг"', 'в группе «Тренажёр» у разгибаний ног — «· шаг 5 кг»')],
    ['переложил на блок — свой шаг снят', click('#gear-cable > summary') + settle + pick('#gear-add-cable', 'leg_ext') + click('#gear-btn-cable') + settle
      + 'const c = ' + cfgMain + ';' + expect('c.ex.leg_ext.gear === "cable" && !("wstep" in c.ex.leg_ext) && !document.getElementById("own-step-leg_ext")', 'на блоке — шаг блока, wstep нет')]
  ] },

  /* что задано в силовом дне (просьба владельца, 2 декабря 2026; документ «Методика силы: тяжёлый и лёгкий день»; docs/03, раздел 25.2): повторы по плану,
     не больше, запас — какой вышел. В строке цели — «3 × 4 повтора, не больше · отметь запас», в поле повторов серым — «до 4», в поле запаса — «1–4» (просьба владельца, 3 декабря 2026), в памятке —
     то же; подходы строками (у подходов бывает разный вес): вписал вес сам — следующие идут за ним. По ходу: запас 4 — следующие тяжелее, 2 и 3 — тот же,
     1 — легче, запас не отмечен — как расчётный 2. Строки под подходами нет — ни причины, ни веса следующего раза (просьба владельца, 3 декабря 2026):
     вес следующего раза — в записи и в плане. «Сила: жим ногами»: тяжёлый день жима ногами — первое упражнение дня 2, 3 × 4, шаг 2.5 (жим лежа примерного атлета с 2 декабря 2026 — top set + backoff, сценарий «тренировка: top set + backoff») */
  { name: 'тренировка: что задано в силовом дне', data: 'seed', app: true, steps: [
    ['сила: жим ногами', 'sessionStorage.clear();' + go('program') + settle + mode('s:leg_press') + settle + click('#prog-accept') + settle
      + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'программа принята')],
    ['план дня 2', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0)],
    ['старт: в памятке — повторы по плану', press('Начать тренировку') + settle
      + expect('[...document.querySelectorAll("#memo-sheet .memo-i")].some(e => e.querySelector("b").textContent === "Считай запас" && e.textContent.includes("В силовом дне — повторы по плану, не больше, запас какой вышел"))', 'карточка «Считай запас»: в силовом дне повторы по плану, запас — какой вышел')
      + click('#memo-ok') + settle + 'const c = document.getElementById("cw-leg_press-0").closest(".ex");'
      + expect('c.querySelector(".ex-meta .goal").textContent === "Цель: 3 × 4 повтора, не больше · отметь запас" && c.querySelectorAll(".cyc-rows .set.bare:not(.head):not(.warm)").length === 3 && [...c.querySelectorAll(".cyc-rows .set.bare:not(.head):not(.warm)")].every((r, i) => r.querySelector("#cw-leg_press-" + i) && r.querySelector("#cr-leg_press-" + i).placeholder === "до 4" && r.querySelector("#cq-leg_press-" + i).placeholder === "1–4") && !c.querySelector(".cyc-sets, .cyc button") && !c.querySelector(".live")', 'строка цели — «3 × 4 повтора, не больше · отметь запас»; подходы строками: вес, повторы и запас в каждой, серым — «до 4» и «1–4», без «Все по 4»; строки под подходами нет')
      + 'sessionStorage.setItem("wb", document.getElementById("cw-leg_press-0").value);'],
    ['вес первого подхода вписал сам: следующие за ним', 'const w = +sessionStorage.getItem("wb");' + '__t.type("#cw-leg_press-0", 0, w + 2.5);' + settle
      + expect('[1, 2].every(i => document.getElementById("cw-leg_press-" + i).value === String(+sessionStorage.getItem("wb") + 2.5))', 'вписал вес первого подхода — подходы без повторов и своего веса идут за ним')
      + '__t.type("#cw-leg_press-0", 0, sessionStorage.getItem("wb"));' + settle
      + expect('[0, 1, 2].every(i => document.getElementById("cw-leg_press-" + i).value === sessionStorage.getItem("wb"))', 'вернул вес плана — и следующие снова с ним')],
    ['подход 1 с запасом 4: дальше тяжелее', type('#cr-leg_press-0', 4) + type('#cq-leg_press-0', 4) + settle + 'const w = +sessionStorage.getItem("wb"), u = Math.max(w + 2.5, Math.floor(w * (1 + 8 / 30) / 1.2 / 2.5 + 1e-6) * 2.5);'
      + expect('document.getElementById("cw-leg_press-0").value === String(w) && [1, 2].every(i => document.getElementById("cw-leg_press-" + i).value === String(u)) && !document.getElementById("cyc-live-leg_press")', 'подход заметно легче: следующие тяжелее по Эпли, до шага — новый вес виден в их строках, строки причины нет')],
    ['исправил: запас 3 — вес тот же', type('#cq-leg_press-0', 3) + settle + expect('[1, 2].every(i => document.getElementById("cw-leg_press-" + i).value === sessionStorage.getItem("wb"))', 'запас 3 — вес следующих снова вес плана')],
    ['стёр запас: вес тот же', type('#cq-leg_press-0', '') + settle + expect('[1, 2].every(i => document.getElementById("cw-leg_press-" + i).value === sessionStorage.getItem("wb"))', 'запас не отмечен — как расчётный 2, вес тот же')],
    ['подход 1 с запасом 2, подход 2 с запасом 1: дальше легче', type('#cq-leg_press-0', 2) + type('#cr-leg_press-1', 4) + type('#cq-leg_press-1', 1) + settle
      + 'const w = +sessionStorage.getItem("wb"), d = Math.max(2.5, Math.min(w - 2.5, Math.ceil(w * (1 + 5 / 30) / 1.2 / 2.5 - 1e-6) * 2.5)); sessionStorage.setItem("wd", d);'
      + expect('document.getElementById("cw-leg_press-1").value === String(w) && document.getElementById("cw-leg_press-2").value === String(d)', 'запас 1 — следующий легче по Эпли, до шага')],
    ['подход 3: три из четырёх — строки нет', type('#cr-leg_press-2', 3) + settle + 'const c = document.getElementById("cw-leg_press-0").closest(".ex");'
      + expect('!c.querySelector(".live") && !/В следующий раз/.test(c.textContent) && document.getElementById("cw-leg_press-2").value === sessionStorage.getItem("wd")', 'после последнего подхода под подходами пусто: веса следующего раза в тренировке нет (просьба владельца, 3 декабря 2026)')],
    ['исправил: 4 с запасом 2', type('#cr-leg_press-2', 4) + type('#cq-leg_press-2', 2) + settle
      + expect('document.getElementById("cw-leg_press-2").value === sessionStorage.getItem("wd")', 'записанный подход своего веса не меняет')],
    ['автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки то же', RELOAD],
    ['веса на месте', expect('[0, 1].every(i => document.getElementById("cw-leg_press-" + i).value === sessionStorage.getItem("wb")) && document.getElementById("cw-leg_press-2").value === sessionStorage.getItem("wd") && !document.getElementById("cw-leg_press-0").closest(".ex").querySelector(".live")', 'после перезагрузки веса подходов те же, строки нет')],
    ['завершить: вес по подходам', FINISH + 'const w = +sessionStorage.getItem("wb"), d = +sessionStorage.getItem("wd"), b = ' + savedW + '.find(w => w.date === __t.day(0)).items.find(i => i.ex === "leg_press");'
      + expect('String(b.sets) === w + "x4@2 " + w + "x4@1 " + d + "x4@2"', 'в записи: вес каждого подхода, повторы и запас')]
  ] },

  /* top set + backoff (просьба владельца, 2 декабря 2026; документ «Методика силы: тяжёлый и лёгкий день», решения «как рекомендовано»; docs/03, раздел 25.3):
     жим лежа примерного атлета — максимум около 108 кг, шаг 2.5 кг (2.3%): тяжёлый день — тяжёлый подход 1 × 4 с запасом 1 (86% максимума) и два лёгких
     по 6 с запасом 2. До старта — два чипа; в идущей тренировке — строка цели, подходы «Т» и «Л», серым у лёгких — «до 6». Вес лёгких — по Эпли от тяжёлого подхода
     сегодня, к ближнему шагу: вписал вес тяжёлого — лёгкие за ним, запас 3 — лёгкие тяжелее, запас не отмечен — как запас 1. Между лёгкими — таблица
     по ходу: отказ — следующий легче. Строки под подходами нет (просьба владельца, 3 декабря 2026). Вес тяжёлого на следующий раз — по его запасу: 1 — тот же,
     2 — плюс шаг; его показывает план следующей тренировки */
  { name: 'тренировка: top set + backoff', data: 'seed', app: true, steps: [
    ['сила: жим лежа', 'sessionStorage.clear();' + go('program') + settle + mode('s:bench') + settle + click('#prog-accept') + settle
      + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'программа принята')],
    ['план дня 1: тяжёлый и лёгкие — двумя чипами', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 0)
      + 'const ch = [...document.querySelectorAll("#view .chip")].map(c => c.textContent), t = ch.find(x => /^1 × 4 по [\\d.]+ кг$/.test(x)), l = ch.find(x => /^2 × 6 по [\\d.]+ кг$/.test(x));'
      + expect('!!t && !!l', 'у жима лежа — «1 × 4 по … кг» и «2 × 6 по … кг»')
      + 'sessionStorage.setItem("wt", /по ([\\d.]+) кг/.exec(t)[1]); sessionStorage.setItem("wl", /по ([\\d.]+) кг/.exec(l)[1]);'],
    ['старт: строка цели, подходы «Т» и «Л»', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'const c = document.getElementById("cw-bench-0").closest(".ex"), rows = [...c.querySelectorAll(".cyc-rows .set.bare:not(.head):not(.warm)")], wt = +sessionStorage.getItem("wt"), bo = (w, n) => Math.min(w, Math.max(2.5, Math.round(w * (1 + n / 30) / (1 + 8 / 30) / 2.5) * 2.5));'
      + expect('c.querySelector(".ex-meta .goal").textContent === "Цель: 1 × 4 тяжёлый, потом 2 × 6 легче · повторов не больше, отметь запас"', 'строка цели — тяжёлый подход и лёгкие')
      + expect('rows.length === 3 && rows.map(r => r.querySelector(".i").textContent).join("") === "ТЛЛ" && rows.every((r, i) => r.querySelector("#cr-bench-" + i).placeholder === (i ? "до 6" : "до 4") && r.querySelector("#cq-bench-" + i).placeholder === "1–4")', 'подходы строками «Т», «Л», «Л»: серым — «до 4» у тяжёлого, «до 6» у лёгких, запас «1–4»')
      + expect('document.getElementById("cw-bench-0").value === String(wt) && [1, 2].every(i => document.getElementById("cw-bench-" + i).value === sessionStorage.getItem("wl")) && +sessionStorage.getItem("wl") === bo(wt, 5) && !c.querySelector(".live")', 'вес тяжёлого — как в чипе, лёгкие — по Эпли от него при запасе 1, к ближнему шагу; строки под подходами нет')],
    ['вписал вес тяжёлого: лёгкие за ним', 'const wt = +sessionStorage.getItem("wt"), bo = (w, n) => Math.min(w, Math.max(2.5, Math.round(w * (1 + n / 30) / (1 + 8 / 30) / 2.5) * 2.5));' + '__t.type("#cw-bench-0", 0, wt + 5);' + settle
      + expect('[1, 2].every(i => document.getElementById("cw-bench-" + i).value === String(bo(wt + 5, 5))) && bo(wt + 5, 5) > +sessionStorage.getItem("wl")', 'тяжёлый на 5 кг больше — лёгкие тяжелее, от него')
      + '__t.type("#cw-bench-0", 0, String(wt));' + settle
      + expect('[1, 2].every(i => document.getElementById("cw-bench-" + i).value === sessionStorage.getItem("wl"))', 'вернул вес плана — лёгкие снова с ним')],
    ['тяжёлый 4 с запасом 3: лёгкие тяжелее', type('#cr-bench-0', 4) + type('#cq-bench-0', 3) + settle + 'const wt = +sessionStorage.getItem("wt"), u = Math.min(wt, Math.max(2.5, Math.round(wt * (1 + 7 / 30) / (1 + 8 / 30) / 2.5) * 2.5));'
      + expect('u > +sessionStorage.getItem("wl") && [1, 2].every(i => document.getElementById("cw-bench-" + i).value === String(u)) && !document.getElementById("cyc-live-bench")', 'запас 3 в тяжёлом — лёгкие по Эпли от него, тяжелее плана; строки причины нет')],
    ['стёр запас: лёгкие по плану', type('#cq-bench-0', '') + settle
      + expect('[1, 2].every(i => document.getElementById("cw-bench-" + i).value === sessionStorage.getItem("wl"))', 'запас не отмечен — как запас 1, лёгкие снова по плану')],
    ['тяжёлый с запасом 1, лёгкий 1 — отказ: дальше легче', type('#cq-bench-0', 1) + type('#cr-bench-1', 6) + type('#cq-bench-1', 0) + settle
      + 'const wl = +sessionStorage.getItem("wl"), d = Math.max(2.5, Math.min(wl - 2.5, Math.ceil(wl * (1 + 6 / 30) / (1 + 8 / 30) / 2.5 - 1e-6) * 2.5)); sessionStorage.setItem("wd", d);'
      + expect('document.getElementById("cw-bench-1").value === String(wl) && document.getElementById("cw-bench-2").value === String(d)', 'отказ в лёгком — следующий легче по Эпли на 6 с запасом 2, до шага')],
    ['последний лёгкий: строки нет', type('#cr-bench-2', 6) + type('#cq-bench-2', 2) + settle + 'const c = document.getElementById("cw-bench-0").closest(".ex");'
      + expect('!c.querySelector(".live") && !/В следующий раз/.test(c.textContent)', 'после последнего подхода под подходами пусто: вес тяжёлого на следующий раз — в плане следующей тренировки (просьба владельца, 3 декабря 2026)')],
    ['исправил тяжёлый: запас 2', type('#cq-bench-0', 2) + settle
      + expect('document.getElementById("cw-bench-2").value === sessionStorage.getItem("wd")', 'записанные лёгкие не меняются')],
    ['автосохранение', wait(AUTOSAVE)],
    ['после перезагрузки то же', RELOAD],
    ['веса на месте', expect('document.getElementById("cw-bench-0").value === sessionStorage.getItem("wt") && document.getElementById("cw-bench-1").value === sessionStorage.getItem("wl") && document.getElementById("cw-bench-2").value === sessionStorage.getItem("wd")', 'после перезагрузки веса подходов те же')],
    ['завершить: в записи тяжёлый и лёгкие', FINISH + 'const b = ' + savedW + '.find(w => w.date === __t.day(0)).items.find(i => i.ex === "bench");'
      + expect('String(b.cyc) === "86/4" && String(b.sets) === sessionStorage.getItem("wt") + "x4@2 " + sessionStorage.getItem("wl") + "x6@0 " + sessionStorage.getItem("wd") + "x6@2"', 'в записи: 86% × 4, тяжёлый подход и лёгкие с их весом, повторами и запасом')],
    ['через неделю: тяжёлый на шаг больше, лёгкие от него', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 7)
      + 'const wt = +sessionStorage.getItem("wt") + 2.5, l = Math.min(wt, Math.max(2.5, Math.round(wt * (1 + 5 / 30) / (1 + 8 / 30) / 2.5) * 2.5)), ch = [...document.querySelectorAll("#view .chip")].map(c => c.textContent);'
      + expect('ch.includes("1 × 4 по " + wt + " кг") && ch.includes("2 × 6 по " + l + " кг")', 'план: тяжёлый — плюс шаг по его запасу, лёгкие — от него')]
  ] },

  /* «Как делать» (просьба владельца, 29 ноября 2026; howto.ts): в идущей тренировке следом за названием упражнения, которое знает дневник, — кнопка «Как делать»
     (с 2 декабря 2026 — в строку с названием, а если не помещается — под ним).
     Она открывает экран поверх тренировки: рисунок начала и конца, если он есть, и три строки о технике; «Понятно» и Esc закрывают его.
     У обратной бабочки — похожий рисунок с подписью, у кисти на блоке рисунка нет — только текст. До старта тренировки кнопки нет */
  { name: 'тренировка: как делать', data: 'seed', app: true, steps: [
    ['план дня 2: кнопки ещё нет', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0)
      + expect('!document.querySelector("#view .howto-btn")', 'до старта «Как делать» нет')],
    ['старт: «Как делать» в строку с названием', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect('!!document.getElementById("howto-0") && [...document.querySelectorAll("#view .ex")].every(c => c.querySelector(".ex-h > .ex-title > h3 + .howto-btn"))', 'у каждого упражнения дня — все из встроенного справочника; кнопка — следом за названием (просьба владельца, 2 декабря 2026)')],
    ['разгибания ног: рисунок и три строки', click('#howto-0') + settle
      + expect('document.getElementById("howto-h").textContent === "Разгибания ног в тренажере" && document.querySelectorAll("#howto-sheet .howto-steps li").length === 3', 'название и три строки о технике')
      + expect('document.querySelectorAll("#howto-sheet .howto-fig img").length === 2 && document.querySelector("#howto-sheet .howto-src").textContent.startsWith("Рисунки: Everkinetic")', 'два рисунка и автор')],
    ['«Понятно» закрывает', click('#howto-ok') + settle + expect('!document.getElementById("howto-sheet")', 'экрана нет, тренировка на месте')],
    ['обратная бабочка: похожий рисунок с подписью', '[...document.querySelectorAll("#view .ex")].find(c => c.querySelector("h3").textContent === "Обратная бабочка").querySelector(".howto-btn").click();' + settle
      + expect('document.querySelectorAll("#howto-sheet .howto-fig img").length === 2 && document.querySelector("#howto-sheet .howto-near").textContent.startsWith("На рисунке — ") && document.querySelectorAll("#howto-sheet .howto-steps li").length === 3', 'два рисунка, под ними — что на рисунке, три строки')],
    ['закрыть и открыть кисть: только текст', click('#howto-ok') + settle + '[...document.querySelectorAll("#view .ex")].find(c => c.querySelector("h3").textContent === "Кисть на блоке правая").querySelector(".howto-btn").click();' + settle
      + expect('document.querySelectorAll("#howto-sheet .howto-steps li").length === 3 && !document.querySelector("#howto-sheet .howto-fig") && !document.querySelector("#howto-sheet .howto-src")', 'у кисти на блоке рисунка нет: три строки, без строки об авторе')],
    ['Esc закрывает', 'document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));' + settle + expect('!document.getElementById("howto-sheet")', 'экрана нет')]
  ]},
  /* замена упражнения во время тренировки (просьба владельца, 29 ноября 2026; ui/wkswap.ts): у упражнения в идущей тренировке — «Заменить» с теми же
     вариантами, что при сборке программы, и вопрос «Только сегодня» или «Заменить в программе». Только сегодня — в записи замена, а в следующий раз в этом
     дне снова прежнее упражнение, программа та же. В программе — после «Завершить» новое упражнение встаёт в этот день принятой программы, а записанные
     до замены подходы остаются прежнему; «Вернуть прежнюю» отменяет замену */
  { name: 'тренировка: замена упражнения', data: 'seed', app: true, steps: [
    ['программа: собрал дневник', go('program') + settle + click('#prog-accept') + settle + accepted],
    ['день 1: старт', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 0) + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'sessionStorage.setItem("was", ' + exCardName(0) + ');'
      + expect('!!document.getElementById("wsw-0") && document.getElementById("wsw-0").textContent === "Заменить"', 'у упражнения — кнопка «Заменить»')],
    ['заменить: варианты', click('#wsw-0') + settle
      + expect('document.querySelectorAll("#wsw-list .ex-card").length > 0 && document.getElementById("wsw-0").textContent === "Отмена"', 'под шапкой — упражнения на замену, кнопка стала «Отмена»')
      + expect('document.activeElement && document.activeElement.id === "wsw-0-0"', 'фокус — на первом варианте')],
    ['вариант выбран: только сегодня или в программе', 'sessionStorage.setItem("to", document.querySelector("#wsw-0-0 .nm").firstChild.textContent);' + click('#wsw-0-0') + settle
      + expect('!!document.getElementById("wsw-once") && !!document.getElementById("wsw-prog") && document.activeElement.id === "wsw-once"', 'вопрос: «Только сегодня» или «Заменить в программе»')],
    ['только сегодня', click('#wsw-once') + settle
      + expect(exCardName(0) + ' === sessionStorage.getItem("to") && ' + open + ' === 0', 'на месте прежнего — новое упражнение, карточка открыта')
      + expect('document.querySelector("#view .ex .wk-swapped").textContent.startsWith("Вместо «" + sessionStorage.getItem("was") + "» · только сегодня")', 'строка: вместо чего и только сегодня')],
    ['подходы и завершить', typeAll('input[id^="r-"]', 10) + allReps() + settle + FINISH + settle
      + expect('(w => w.items[0].of && w.items[0].once === true)(' + savedW + '.find(w => w.slot === "mon" && w.date === __t.day(0)))', 'в записи — замена «только сегодня»')
      + expect('!/Программа поправлена/.test(document.getElementById("toast").textContent)', 'программа не менялась')],
    ['следующий раз в дне 1 — снова прежнее', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 7) + settle
      + expect(planNames + '[0] === sessionStorage.getItem("was") && !' + planNames + '.includes(sessionStorage.getItem("to"))', 'в плане первым — прежнее упражнение, замены нет')],
    /* первое упражнение дня 2, у которого есть замена: у жима ногами в примерном справочнике на те же мышцы — только разгибания ног, а они уже в этом дне */
    ['день 2: старт, первый подход записан', press('День 2') + settle + typeDay('#np-date', 2) + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'const k = [...document.querySelectorAll("#view .ex")].findIndex(c => c.querySelector("button[id^=\\"wsw-\\"]")); sessionStorage.setItem("k", k); sessionStorage.setItem("was2", ' + exCardName('k') + ');'
      + '__t.type("#r-" + k + "-0", 0, 10);' + expect('+sessionStorage.getItem("k") >= 0', 'в дне 2 есть упражнение с заменой')],
    ['заменить после подхода: в программе', 'const k = +sessionStorage.getItem("k"); __t.click("#wsw-" + k, 0);' + settle + 'sessionStorage.setItem("to2", document.querySelector("#wsw-" + k + "-0 .nm").firstChild.textContent); __t.click("#wsw-" + k + "-0", 0);' + settle + click('#wsw-prog') + settle
      + expect(exCardName('k') + ' === sessionStorage.getItem("was2") && ' + exCardName('k + 1') + ' === sessionStorage.getItem("to2") && ' + open + ' === k + 1', 'записанный подход остался прежнему, новое — следом и открыто')
      + expect('document.querySelectorAll("#view .ex")[k].querySelectorAll("input[id^=\\"r-\\"]").length === 1 && document.querySelectorAll("#view .ex")[k].querySelector(".wk-swapped").textContent === "Остальные подходы — в «" + sessionStorage.getItem("to2") + "»"', 'у прежнего — только записанный подход и куда ушли остальные')],
    ['подходы и завершить: программа поправлена', typeAll('input[id^="r-"]', 10) + allReps() + settle + FINISH + settle
      + 'const k = +sessionStorage.getItem("k");'
      + expect('document.getElementById("toast").textContent.includes("Программа поправлена: День 2 — " + sessionStorage.getItem("to2") + " вместо «" + sessionStorage.getItem("was2") + "»")', 'сообщение: программа поправлена')
      + expect('(w => w.items[k].sets.split(" ").length > 1 && / \\d+(\\.\\d+)?x-/.test(" " + w.items[k].sets) && w.items[k + 1].of && !w.items[k + 1].once)(' + savedW + '.find(w => w.slot === "wed" && w.date === __t.day(2)))', 'у прежнего в записи — записанный подход и остальные «не делал», у нового — замена в программе')
      + expect('(P => P.since > __t.day(2) && !!P.prev && P.slots.wed.length > 0)(' + cfgMain + '.program)', 'программа начинается со следующего дня, прежняя — в «Вернуть прежнюю»')],
    ['следующий раз в дне 2 — новое', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 9) + settle
      + expect(planNames + '.includes(sessionStorage.getItem("to2")) && !' + planNames + '.includes(sessionStorage.getItem("was2"))', 'в плане дня 2 — новое упражнение вместо прежнего')],
    ['вернуть прежнюю', go('program') + settle + click('#prog-undo') + settle + go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 9) + settle
      + expect(planNames + '.includes(sessionStorage.getItem("was2")) && !' + planNames + '.includes(sessionStorage.getItem("to2"))', 'после «Вернуть прежнюю» в дне 2 снова прежнее упражнение')]
  ] },

  /* подсказка «Тренировки идут дольше плана» (решение владельца, 1 декабря 2026; docs/03, раздел 20; до него программа сокращалась сама): программа
     принята под 1 ч 30 мин, а тренировки идут около двух часов. После третьей такой тренировки над «Обзором» — подсказка пересобрать программу;
     программа сама не меняется. «Пересобрать» открывает мастер новой программы, «Оставить как есть» про эту программу больше не спрашивает,
     новая программа под то же время с темпом атлета выходит короче */
  { name: 'программа: подсказка, когда тренировки идут дольше', data: 'seed', app: true, steps: [
    ['программа под полтора часа', go('program') + settle + pick('#pt', 90) + settle + click('#prog-accept') + settle + accepted
      + expect(cfgMain + '.program.fit.time === 90 && !' + cfgMain + '.program.slowOff', 'программа принята под 1 ч 30 мин')
      + 'sessionStorage.setItem("p0", JSON.stringify(' + cfgMain + '.program.slots));'],
    ...[[1, 0], [2, 2], [3, 4]].flatMap(([n, d]) => [
      ['день ' + n + ': план', go('workout') + settle + press('День ' + n) + settle + typeDay('#np-date', d)],
      ['день ' + n + ': старт и подходы', press('Начать тренировку') + settle + click('#memo-ok') + settle + typeAll('input[id^="r-"]', 10)],
      ['день ' + n + ': шла 1 ч 58 мин', ahead(118) + FINISH + settle
        + expect(toastIs('Тренировка сохранена, шла 1 ч 58 мин') + ' && JSON.stringify(' + cfgMain + '.program.slots) === sessionStorage.getItem("p0") && !' + cfgMain + '.program.trim', 'программа та же: сама она больше не сокращается')
        + (n < 3 ? expect('!document.getElementById("slow-ask")', 'подсказки нет: долгих тренировок со временем пока меньше трёх')
          : expect('(e => !!e && e.textContent.startsWith("Тренировки идут дольше плана: ×1.3 к расчёту, самая длинная — ≈ ") && e.textContent.includes(" вместо 1 ч 30 мин. Пересобрать программу под твой темп?") && location.hash === "#overview")(document.getElementById("slow-ask"))', 'над «Обзором» — подсказка: во сколько раз дольше, сколько выходит и что сделать'))]
    ]),
    ['пересобрать: мастер новой программы', click('#slow-new') + settle
      + expect('location.hash === "#program" && document.body.classList.contains("onb-on") && !!document.getElementById("onb-cancel")', 'на «Программе» открыт мастер новой программы с той же целью и временем')],
    ['отмена: программа та же, подсказки до следующей тренировки нет', click('#onb-cancel') + settle + go('overview') + settle
      + expect('JSON.stringify(' + cfgMain + '.program.slots) === sessionStorage.getItem("p0") && !document.getElementById("slow-ask")', 'программа не изменилась, подсказки над «Обзором» нет')],
    ['день 1: план', go('workout') + settle + press('День 1') + settle + typeDay('#np-date', 7)],
    ['день 1: старт и подходы', press('Начать тренировку') + settle + click('#memo-ok') + settle + typeAll('input[id^="r-"]', 10)],
    ['день 1: снова долго — подсказка снова', ahead(118) + FINISH + settle + expect('!!document.getElementById("slow-ask")', 'после тренировки подсказка снова над «Обзором»: на неё ещё не ответили')],
    ['оставить как есть', click('#slow-keep') + settle
      + expect(cfgMain + '.program.slowOff === true && JSON.stringify(' + cfgMain + '.program.slots) === sessionStorage.getItem("p0") && !document.getElementById("slow-ask")', 'программа та же, про неё дневник больше не спрашивает')],
    ['день 2: план', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 9)],
    ['день 2: старт и подходы', press('Начать тренировку') + settle + click('#memo-ok') + settle + typeAll('input[id^="r-"]', 10)],
    ['день 2: снова долго — подсказки нет', ahead(118) + FINISH + settle + expect('!document.getElementById("slow-ask")', 'подсказки нет: атлет оставил программу как есть')],
    ['новая программа под то же время — короче', go('program') + settle + pick('#pt', 90) + settle + click('#prog-accept') + settle + accepted
      + expect('((a, b, n) => n(a) < n(b))(' + cfgMain + '.program.slots, JSON.parse(sessionStorage.getItem("p0")), S => Object.values(S).flat().reduce((x, e) => x + (+e.n || 0), 0))', 'с темпом атлета подходов в неделю меньше: дни влезают в 1 ч 30 мин')
      + expect(cfgMain + '.program.fit.time === 90 && !' + cfgMain + '.program.slowOff', 'у новой программы подсказка снова возможна')]
  ] },

  /* таймеры идущей тренировки (решение владельца, 1 декабря 2026; docs/03, раздел 20): после «Начать тренировку» — отсчёт разминки до первого рабочего
     подхода, после записанного подхода — отсчёт отдыха упражнения; таймер подсказывает, а не запирает: «+30 с», «Пропустить», подход можно записать до нуля.
     С 2 декабря 2026 (просьбы владельца) отдых — ячейкой справа в строке подхода, когда записаны повторы и запас или атлет ушёл из строки с повторами;
     у отдыха нет «+30 с» и «Пропустить», под часами его нет: на карточке другого упражнения он не виден, а «Следующее упражнение» его обнуляет.
     Ноль на другой вкладке — сообщение; после последнего подхода тренировки отсчёта нет. Звука в проверке нет: его браузер включает только после нажатия человека */
  { name: 'тренировка: таймеры разминки и отдыха', data: 'seed', app: true, steps: [
    ['день 2: план', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0) + settle
      /* над планом нет строк «Основа — …» и «Время: …» (просьба владельца, 1 декабря 2026); план — карточкой дня, как на «Программе»: примерное время — в её шапке
         рядом с «День 2» и числом подходов, под названием упражнения — схема «N × от–до» и веса подходов (просьба владельца, 2 декабря 2026) */
      + expect('(e => !!e && !!e.closest(".plan-day > .pday-h") && /^≈ \\d/.test(e.textContent))(document.getElementById("np-eta")) && !document.querySelector("#view").innerText.includes("Основа —") && !document.querySelector("#view").innerText.includes("Время:")', 'в шапке карточки дня — примерное время тренировки, описания над планом нет')
      + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 2" && /^\\d+(\\.5)? подход\\S* · $/.test(document.querySelector("#view .plan-day > .pday-h .sub").firstChild.textContent) && !document.querySelector("#view .sec-h #np-eta")', 'шапка карточки: «День 2», подходы и время; над датой времени больше нет')
      + expect('(r => !!r && /^\\d+ × \\d+–\\d+$/.test(r.querySelector(".psub .psch").textContent) && r.querySelectorAll(".psub .chip").length > 0)([...document.querySelectorAll("#view .plan-day .plan-row")].find(r => r.querySelector(".n").textContent === "Разгибания ног в тренажере"))', 'под названием упражнения — схема «N × от–до» и веса подходов')],
    ['старт: отсчёт разминки', press('Начать тренировку') + settle
      + expect('!document.getElementById("eta") && !document.getElementById("save-state")', 'времени «по плану» и «сохранено» в идущей тренировке нет: карточки «Конец тренировки» нет (просьба владельца, 3 декабря 2026)')
      + expect(MEMO3, 'в памятке три карточки, без «Время пошло»: отсчёт разминки — в карточке часов')
      + click('#memo-ok') + settle
      + expect('(e => !!e && !e.hidden && e.parentElement.classList.contains("wk-clock") && e.querySelector(".wk-tm-l").textContent === "Разминка" && document.getElementById("wk-tm-t").textContent === "8:30")(document.getElementById("wk-tm"))', 'в карточке часов — разминка 8 мин 30 с: общая 5 мин, минута на снаряд, разминочный подход разгибаний ног 1 мин 30 с и ещё минута отдыха перед рабочими (2 декабря 2026)')
      + expect('!!document.getElementById("wk-tm-add") && document.getElementById("wk-tm-stop").textContent === "Пропустить"', 'отсчёт можно продлить и пропустить')],
    ['+30 с', click('#wk-tm-add') + settle + expect('document.getElementById("wk-tm-t").textContent === "8:59"', 'разминка продлена на 30 секунд')],
    ['разминка прошла', ahead(10) + wait(1000) + settle
      + expect('document.getElementById("wk-tm").classList.contains("over") && document.querySelector("#wk-tm .wk-tm-l").textContent === "Разминка закончилась" && /^\\+1:0\\d$/.test(document.getElementById("wk-tm-t").textContent) && document.getElementById("wk-tm-stop").textContent === "Скрыть"', 'отсчёт дошёл до нуля: «Разминка закончилась» и сколько прошло сверх')],
    ['первый подход: повторы — отдыха ещё нет', '{ const e = document.getElementById("r-0-0"); e.focus(); e.value = "10"; e.dispatchEvent(new Event("input", { bubbles: true })); }' + settle
      + expect('document.getElementById("rt-0-0").hidden && document.querySelector("#wk-tm .wk-tm-l").textContent === "Разминка закончилась"', 'повторы записаны, запас ещё нет, атлет в строке — отсчёт отдыха не начат')],
    ['запас — отдых в строке подхода', type('#q-0-0', '1') + settle
      + expect('(e => !e.hidden && e.tagName === "SPAN" && e.textContent === "2:00" && !e.classList.contains("over") && e.closest(".set").querySelector("#q-0-0"))(document.getElementById("rt-0-0")) && document.getElementById("wk-tm").hidden', 'после подхода разгибаний ног — отдых 2 мин справа в строке подхода, нажимать в ячейке нечего, под часами отсчёта нет')],
    ['второй подход: повторы и ушёл из строки — отдых снова', type('#r-0-1', '10') + settle
      + expect('document.getElementById("rt-0-1").textContent === "2:00" && document.getElementById("rt-0-0").hidden', 'запас пустой — как по методике: атлет ушёл из строки — отдых считается заново, в строке второго подхода, а в строке первого его больше нет')],
    ['перезагрузка: отсчёт на месте', RELOAD],
    ['после перезагрузки', go('workout') + settle + wait(1000) + settle
      + expect('/^1:5\\d$/.test(document.getElementById("rt-0-1").textContent) && document.getElementById("wk-tm").hidden', 'отсчёт отдыха продолжается в строке подхода: записанные подходы его не запускают заново')],
    /* до 3 декабря 2026 на нуле атлет стоял на «Обзоре» и видел сообщение «Отдых закончился»; с того дня (просьба владельца), пока идёт тренировка, меню нет и открыта только она */
    ['ноль: другой вкладки нет', go('overview') + settle + expect('location.hash === "#workout" && !!document.getElementById("rt-0-1")', '«Обзор» не открывается: пока идёт тренировка, открыта только она')
      + '{ const t = JSON.parse(localStorage.getItem("td-timer")); __t.ahead((t.end - Date.now()) / 60000); }' + wait(1000) + settle
      + expect('!document.getElementById("toast").textContent.includes("Отдых закончился")', 'сообщения нет: конец отдыха виден в строке подхода')],
    ['тренировка: отдых закончился', go('workout') + settle + expect('(e => e.classList.contains("over") && /^\\+0:0\\d$/.test(e.textContent) && e.getAttribute("aria-label").startsWith("Отдых закончился"))(document.getElementById("rt-0-1"))', 'в строке подхода — сколько прошло сверх отдыха')],
    ['полоса другого упражнения: отдыха не видно', click('#wk-dot-1') + settle
      + expect('document.getElementById("rt-0-1").hidden && document.getElementById("wk-tm").hidden && !!localStorage.getItem("td-timer")', 'на карточке другого упражнения отдыха прежнего не видно ни в строках, ни под часами')],
    ['назад: отдых в строке подхода', click('#wk-dot-0') + settle + expect('(e => !e.hidden && e.classList.contains("over"))(document.getElementById("rt-0-1"))', 'вернулся на карточку — отдых снова в строке подхода')],
    ['следующее упражнение — отдых обнулён', click('#wk-next-0') + settle
      + expect('!localStorage.getItem("td-timer") && document.getElementById("wk-tm").hidden && document.getElementById("rt-0-1").hidden', '«Следующее упражнение» обнуляет отдых после подхода прежнего упражнения')],
    ['все подходы записаны — отсчёта нет', typeAll('input[id^="r-"]', 10) + ifAny('input[id^="cr-"]', typeAll('input[id^="cr-"]', 5)) + typeAll('input[id^="q-"]', 1) + ifAny('input[id^="cq-"]', typeAll('input[id^="cq-"]', 2)) + settle
      + expect('document.getElementById("wk-tm").hidden && ![...document.querySelectorAll(".rest-c")].some(e => !e.hidden) && !localStorage.getItem("td-timer")', 'после последнего подхода тренировки отдыхать незачем')],
    ['завершить', FINISH + settle + expect('!localStorage.getItem("td-timer") && !document.getElementById("wk-tm")', 'тренировка закончена — отсчёта нет')]
  ] },

  /* только в приложении: разминка строками подходов (просьба владельца, 1 декабря 2026: «встроить как обычный подход»; выбор «Только на экране»): над рабочими
     подходами — строки «Р» по раскладке разминки; вписанное и отмеченное в них помнится, пока идёт тренировка, и переживает перезагрузку, но в запись тренировки,
     журнал и расчёты не попадает и упражнение сделанным не делает. С 2 декабря 2026 (просьбы владельца): повторы разминки заданы — число и кружок с галкой;
     отмеченный подход начинает отдых в своей строке: между разминочными 1 мин, после последнего перед рабочими 2 мин (выбор владельца «Перед рабочими 2 мин»);
     строки — только у упражнения, рабочий вес которого известен до тренировки: у нового упражнения без веса их нет, и вписанный вес их не добавляет */
  { name: 'тренировка: разминка строками подходов', data: 'seed', app: true, steps: [
    ['своё упражнение без веса', go('setup') + settle + click('#ex-new') + settle + type('#nx-n', 'Разгибание ног на блоке стоя') + click('#nx-save') + settle
      + expect('Object.values(' + cfgMain + '.ex).some(e => e.n === "Разгибание ног на блоке стоя")', 'в справочнике — новое упражнение: ни журнала, ни названного веса, ни оценки (блок не оценивается)')],
    ['день 2: старт', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0) + settle + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(warmIs('Разгибания ног', '5') + ' && ' + warmIs('Жим ногами', '6,3'), 'над рабочими подходами — строки разминки: «Р», вес уже стоит, повторы заданы числом, рядом кружок с галкой, поля повторов и запаса нет')
      + expect('document.querySelector("#wk-tm .wk-tm-l").textContent === "Разминка" && !' + exCard('Разгибание ног на блоке стоя'), 'под часами — отсчёт разминки; нового упражнения в плане нет')],
    ['разминочный подход сделан — отдых 2 мин в строке', click('#wo-0-0') + settle
      + expect('(b => b.getAttribute("aria-pressed") === "true" && b.closest(".set").classList.contains("done"))(document.getElementById("wo-0-0"))', 'галка отмечена, строка — сделанная')
      + expect('(e => !e.hidden && e.textContent === "2:00" && e.closest(".set").classList.contains("warm"))(document.getElementById("rt-0-w70")) && document.getElementById("wk-tm").hidden', 'у разгибаний ног разминочный подход один — после него отдых 2 мин перед рабочими, справа в его строке; отсчёт разминки под часами он сменил')
      + expect('(t => t.k === "rest" && t.len === 120 && t.at === "0:w70")(JSON.parse(localStorage.getItem("td-timer")))', 'отсчёт помнится: 2 мин после разминочного подхода на 70%')
      + expect('Object.values(JSON.parse(localStorage.getItem("td-warm")).ex).some(x => x[70] && x[70].ok) && !document.getElementById("wk-dot-0").hasAttribute("data-done")', 'отметка помнится в памяти браузера; упражнение не сделано')],
    ['свой вес разминки', type('#ww-0-0', '30') + settle + wait(3000) + settle
      + expect(savedW + '.some(w => w.date === __t.day(0) && w.open) && !' + savedW + '.some(w => w.date === __t.day(0) && (w.items || []).some(it => /x[\\d?-]+w/.test(it.sets || "")))', 'в черновике тренировки разминочных подходов нет')],
    ['перезагрузка посреди тренировки', RELOAD],
    ['после перезагрузки', go('workout') + settle + wait(1000) + settle
      + expect('document.getElementById("ww-0-0").value === "30" && document.getElementById("wo-0-0").getAttribute("aria-pressed") === "true"', 'вписанное и отмеченное в строке разминки на месте')
      + expect('/^1:5\\d$/.test(document.getElementById("rt-0-w70").textContent)', 'отдых после разминочного подхода идёт дальше')],
    ['галку сняли — отсчёта нет', click('#wo-0-0') + settle
      + expect('document.getElementById("wo-0-0").getAttribute("aria-pressed") === "false" && document.getElementById("rt-0-w70").hidden && !localStorage.getItem("td-timer")', 'подход снова не сделан — отдыха после него нет')],
    ['жим ногами: первый разминочный подход — 1 мин', click('#wk-dot-1') + settle + click('#wo-1-0') + settle
      + expect('document.getElementById("rt-1-w50").textContent === "1:00" && (t => t.len === 60 && t.at === "1:w50")(JSON.parse(localStorage.getItem("td-timer")))', 'между разминочными подходами — отдых 1 мин')],
    ['второй разминочный подход — 2 мин перед рабочими', click('#wo-1-1') + settle
      + expect('document.getElementById("rt-1-w80").textContent === "2:00" && document.getElementById("rt-1-w50").hidden', 'после последнего разминочного — 2 мин, в его строке; в строке прошлого отсчёта больше нет')],
    ['вес первого подхода жима ногами — разминка следом', type('#w-1-0', '200') + settle
      + expect('document.getElementById("ww-1-0").value === "100" && document.getElementById("ww-1-1").value === "160"', 'строки разминки — доли нового рабочего веса: 50% и 80% от 200')
      + expect('["wo-1-0", "wo-1-1"].every(id => document.getElementById(id).getAttribute("aria-pressed") === "true") && !document.getElementById("rt-1-w80").hidden', 'отметки и отдых в строке — на месте')],
    ['вес первого подхода стёрт — строк разминки нет', type('#w-1-0', '') + settle
      + expect('!' + exCard('Жим ногами') + '.querySelector(".set.warm")', 'веса нет — и разминки нет')],
    ['вес вписан снова — строки вернулись', type('#w-1-0', '200') + settle
      + expect(warmIs('Жим ногами', '6,3', false) + ' && document.getElementById("wo-1-1").getAttribute("aria-pressed") === "true"', 'строки разминки снова над рабочими, отметки на месте')],
    /* «Добавить упражнение» в идущей тренировке по плану с 3 декабря 2026 нет — карточки «Конец тренировки» нет (просьба владельца): новое упражнение приходит заменой «в программе» */
    ['новое упражнение заменой — без разминки', click('#wk-dot-0') + settle + click('#wsw-0') + settle
      + '[...document.querySelectorAll("#wsw-list .ex-card")].find(b => b.querySelector(".nm").firstChild.textContent === "Разгибание ног на блоке стоя").click();' + settle + click('#wsw-prog') + settle
      + expect('(c => !!c && !c.querySelector(".set.warm"))(' + exCard('Разгибание ног на блоке стоя') + ')', 'рабочий вес нужно найти на этой тренировке — строк разминки нет')],
    ['вписал вес — разминки всё равно нет', 'for (const e of ' + exCard('Разгибание ног на блоке стоя') + '.querySelectorAll("input[id^=\\"w-\\"]")) { e.focus(); e.value = "30"; e.dispatchEvent(new Event("input", { bubbles: true })); e.blur(); }' + settle
      + expect('!' + exCard('Разгибание ног на блоке стоя') + '.querySelector(".set.warm")', 'вес найден на этой тренировке — разминка появится со следующей')],
    ['завершить', typeAll('input[id^="r-"]', 10) + ifAny('input[id^="cr-"]', typeAll('input[id^="cr-"]', 5)) + settle + FINISH + settle
      + expect('!localStorage.getItem("td-warm")', 'тренировка закончена — вписанное в строки разминки забыто')
      + expect('!' + savedW + '.some(w => w.date === __t.day(0) && (w.items || []).some(it => /x[\\d?-]+w/.test(it.sets || "")))', 'в записи тренировки разминочных подходов нет: только на экране')],
    ['день 2 через неделю: у нового упражнения — разминка', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 7) + settle + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(warmIs('Разгибание ног на блоке стоя', '5'), 'рабочий вес известен из прошлой тренировки — над рабочими подходами строка разминки')]
  ] },

  /* неделя разгрузки (решение владельца, 2 декабря 2026, вариант «Починить»; core/rules.ts, DELOAD; docs/03, раздел 31): три тяжёлые тренировки подряд —
     по 5 повторов во всём; у половины упражнений последняя тренировка слабее прошлой того же дня, и так же было тренировкой раньше (две проверки подряд —
     решение владельца 6 декабря 2026, «Две малые правки»; до него хватало двух тренировок и разгрузка начиналась с «Дня 1»), и следующий план — неделя
     разгрузки: плашка над планом и половина подходов, в идущей тренировке запас на повтор больше, в журнале пометка. Через неделю — прежние подходы */
  { name: 'тренировка: неделя разгрузки', data: 'seed', app: true, steps: [
    ...[['День 2', 0], ['День 3', 2], ['День 1', 5]].flatMap(([day, d]) => [
      [day.toLowerCase() + ': всё тяжело', go('workout') + settle + press(day) + settle + typeDay('#np-date', d) + settle
        + expect('!document.getElementById("dl-banner")', 'разгрузки ещё нет') + press('Начать тренировку') + settle + click('#memo-ok') + settle
        + 'for (const e of [...document.querySelectorAll("input[id^=\\"w-\\"]")].filter(e => !e.value)) __t.type("#" + e.id, 0, 20);' + typeAll('input[id^="r-"]', 5)],   // все пустые поля веса — 20: вписанный вес первого подхода сразу ставит его следующим (live.ts, 6 декабря 2026)
      [day.toLowerCase() + ': завершить', FINISH + settle + expect('!' + savedW + '.some(w => w.dl)', 'обычная тренировка без пометки')]
    ]),
    ['день 2: неделя разгрузки', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 7) + settle
      + expect('document.getElementById("dl-banner").textContent.startsWith("Похоже на накопленную усталость. ") && document.getElementById("dl-banner").textContent.includes("слабее прошлой, и тренировкой раньше было так же, поэтому по 25 ноября — неделя разгрузки: в каждом дне половина подходов на том же весе, запас на повтор больше")', 'плашка: почему разгрузка и до какого дня')
      + expect('!document.querySelector("#view .plan-row .tag")', 'у упражнений нет пометки «Разгрузка»: о разгрузке говорит плашка')
      + expect('document.querySelector("#view .plan-row").querySelectorAll(".chip").length === 2', 'разгибания ног — два подхода вместо трёх')],
    ['старт: запас на повтор больше', press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(exCard('Разгибания ног') + '.querySelector(".goal").textContent === "Цель: 2 × 8–12 повторов, каждый подход — до запаса 2: неделя разгрузки"', 'строка цели — с запасом на повтор больше: 2 вместо 1')
      + expect('document.getElementById("q-0-0").placeholder === "2"', 'серым в поле запаса — тоже 2')],
    ['завершить', typeAll('input[id^="r-"]', 8) + settle + FINISH + settle
      + expect(savedW + '.find(w => w.date === __t.day(7)).dl === true', 'тренировка недели разгрузки помечена')],
    ['журнал: пометка «разгрузка»', go('journal') + settle
      + expect('[...document.querySelectorAll("#view .wo")].filter(c => [...c.querySelectorAll(".wo-h .tag")].some(t => t.textContent === "разгрузка")).length === 1', 'пометка у одной тренировки')],
    ['день 3 той же недели — разгрузка идёт', go('workout') + settle + press('День 3') + settle + typeDay('#np-date', 9) + settle
      + expect('document.getElementById("dl-banner").textContent.startsWith("Неделя разгрузки по 25 ноября. В каждом дне половина подходов")', 'плашка: до какого дня')],
    ['после недели — прежние подходы', press('День 2') + settle + typeDay('#np-date', 14) + settle
      + expect('!document.getElementById("dl-banner") && ![...document.querySelectorAll("#view .plan-row .tag")].some(t => t.textContent === "Разгрузка")', 'разгрузки нет')
      + expect('document.querySelector("#view .plan-row").querySelectorAll(".chip").length === 3', 'разгибания ног — снова три подхода')]
  ] },

  /* «Обычная боль в мышцах» перед тренировкой (до 27 декабря 2026 — «Что-то болит?»; решение владельца, 6 декабря 2026; ui/sore.ts, core/rules.ts, soreDrop): в окне после «Начать тренировку» над памяткой —
     мышцы, которые сегодня основные; отмеченная убирает упражнения, где она основная: в карусели их нет, в записи они «не делал» с пометкой,
     в «Журнале» — «болело». В примерном журнале последний — «День 1», следующий — «День 2» с разгибаниями ног и жимом ногами */
  { name: 'тренировка: что-то болит', data: 'seed', app: true, steps: [
    ['старт: болит квадрицепс', go('workout') + settle + press('Начать тренировку') + settle
      + expect('document.getElementById("sore-h").textContent === "Обычная боль в мышцах" && document.querySelector("#memo-sheet .memo-in").firstElementChild.nextElementSibling.id === "sore"', 'вопрос — наверху окна, над памяткой')
      + expect('[...document.querySelectorAll("#sore .picks button")].map(b => b.textContent).join() === "Грудь,Верх спины,Задние дельты,Бицепс,Квадрицепс"', 'в списке — только мышцы, которые сегодня основные')
      + expect('document.getElementById("sore-off").textContent === "Ноет после прошлой тренировки? Отметь мышцу — её упражнения сегодня уйдут."', 'пока ничего не отмечено — что будет')
      + click('#sore-quads') + expect('document.getElementById("sore-quads").getAttribute("aria-pressed") === "true"', 'отмечено')
      + expect('document.getElementById("sore-off").textContent === "Сегодня без: Разгибания ног в тренажере, Жим ногами"', 'под списком — что уйдёт')
      + click('#memo-ok') + settle
      + expect('![...document.querySelectorAll("#view .ex h3")].some(h => /Разгибания ног|Жим ногами/.test(h.textContent))', 'в карусели их нет')
      + expect('document.querySelectorAll("#view .wk-dots > *").length === document.querySelectorAll("#view .wk-car .ex").length && document.querySelectorAll("#view .wk-car .ex").length === 6', 'полос сверху столько же, сколько упражнений')],
    ['подходы', allReps() + typeAll('input[id^="r-"]', 10)],
    ['завершить без вопроса о «не делал»', press('Завершить тренировку') + settle
      + expect('!__t.count("#view .confirm")', 'ушедшее по боли — не «упражнение без единого подхода»')
      + settle + OUT
      + expect(savedW + '.filter(w => w.sore).map(w => w.sore.join() + ":" + w.items.filter(i => i.sore && i.skip).map(i => i.ex).join()).join() === "quads:leg_ext,leg_press"', 'в записи — «не делал» с пометкой и мышца у тренировки')],
    ['журнал: пометка «болело»', go('journal') + settle
      + expect('[...document.querySelectorAll("#view .wo-h .tag")].filter(t => t.textContent === "болело: квадрицепс").length === 1', 'пометка у одной тренировки')]
  ] },

  /* Травма мышцы (решение владельца, 27 декабря 2026; core/injury.ts, ui/injury.ts; docs/03, раздел 39): «Кажется, травма» под «Следующим упражнением» останавливает
     упражнения, которые задевают мышцу; перед следующей тренировкой — «Травма: как грудь?», вес возвращается ступенями от веса до травмы, «Заболело» — на ступень назад */
  { name: 'тренировка: кажется, травма', data: 'seed', app: true, steps: [
    ['старт, жим гантелей: два подхода', go('workout') + settle + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + cardOf('Жим гантелей под углом 45') + type('#r-2-0', 9) + type('#q-2-0', 2) + type('#r-2-1', 8) + type('#q-2-1', 1)
      + expect('document.getElementById("inj-btn-2").textContent === "Кажется, травма"', 'ссылка на карточке упражнения')],
    ['окно травмы', click('#inj-btn-2') + settle
      + expect('document.querySelector("#inj-sheet .eyebrow").textContent === "Жим гантелей под углом 45, подход 3" && document.getElementById("inj-m-chest").getAttribute("aria-pressed") === "true"', 'упражнение и подход названы, основная мышца уже выбрана')
      + expect('!/уйд|уберу/i.test(document.getElementById("inj-sheet").textContent)', 'списка упражнений, которые уйдут, нет: решает дневник')
      + click('#inj-red-bruise') + expect('document.getElementById("inj-doc").textContent.startsWith("Сначала к врачу.")', 'синяк — сначала к врачу')
      + click('#inj-red-bruise') + expect('!document.getElementById("inj-doc")', 'снял — плашки нет')],
    ['продолжить без нагрузки на грудь', click('#inj-ok') + settle
      + expect('!document.getElementById("inj-sheet") && ' + goalOfCard('Жим гантелей под углом 45') + ' === "На сегодня всё: болит грудь."', 'упражнение остановлено')
      + expect(cardEl('Жим гантелей под углом 45') + '.querySelectorAll(\'input[id^="r-"]\').length === 2', 'остались записанные подходы')
      + expect('JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1].inj.chest.sx.join() === "load"', 'травма — в настройке профиля')],
    ['остальные подходы и завершить', typeAll('input[id^="r-"]', 10) + FINISH + settle
      + expect(savedW + '.filter(w => w.inj).map(w => w.inj.chest + ":" + w.items.filter(i => i.inj).map(i => i.ex + " " + i.sets).join()).join() === "0:incline_db " + ' + savedW + '.find(w => w.inj).items.find(i => i.ex === "incline_db").sets', 'в записи — день травмы')],
    ['журнал: метка', go('journal') + settle + expect('[...document.querySelectorAll("#view .wo-h .tag")].filter(t => t.textContent === "травма: грудь").length === 1', 'метка у одной тренировки')],
    ['план следующего дня', go('workout') + settle + expect('[...document.querySelectorAll("#view .plan-row .chip")].some(c => c.textContent === "Травма: вес — перед стартом")', 'у упражнений на грудь вместо весов — таблетка')],
    ['старт: травма — как грудь?', press('Начать тренировку') + settle
      + expect('document.querySelector("#inj-chest h2").textContent === "Травма: как грудь?" && document.getElementById("sore-h").textContent === "Обычная боль в мышцах" && !document.getElementById("sore-chest")', 'вопрос о травме — отдельно от обычной боли')
      + expect('!/Растягивай/.test(document.getElementById("memo-sheet").textContent)', 'совета растягивать мышцу нет')
      + expect('document.getElementById("inj-chest-t").textContent === "Пока без ответа — сегодня без нагрузки на грудь."', 'без ответа — без нагрузки')],
    ['не болит: первая ступень', click('#inj-chest-ok') + expect('/^[^:]+: сегодня [\\d.]+ кг вместо [\\d.]+, два подхода\\.$/.test(document.getElementById("inj-chest-t").textContent)', 'пример: вес сегодня и до травмы')
      + click('#memo-ok') + settle + expect('[...document.querySelectorAll("#view .ex .goal")].some(g => g.textContent.startsWith("После травмы, ступень 1 из 5. Цель: 2 × "))', 'карточка со ступенью')
      + expect('[...document.querySelectorAll("#view .ex")].filter(c => /После травмы/.test(c.textContent)).every(c => c.querySelector(\'input[id^="q-"]\').placeholder === "4+")', 'запас — не меньше четырёх')],
    ['подходы и завершить', allReps() + typeAll('input[id^="r-"]', 8) + FINISH + settle
      + expect(savedW + '.filter(w => w.inj).map(w => w.inj.chest).sort().join() === "0,1"', 'ступень засчитана')],
    ['следующая тренировка: заболело', go('workout') + settle + press('Начать тренировку') + settle + click('#inj-chest-ok') + click('#memo-ok') + settle
      + expect('[...document.querySelectorAll("#view .ex .goal")].some(g => g.textContent.startsWith("После травмы, ступень 2 из 5."))', 'вторая ступень')
      + 'const hurtI = [...document.querySelectorAll("#view .ex")].findIndex(c => /После травмы/.test(c.textContent)); document.getElementById("wk-dot-" + hurtI).click();' + settle
      + 'const hb = [...document.querySelectorAll("#view .ex")][hurtI].querySelector(\'[id^="inj-btn-"]\');' + expect('hb.textContent === "Заболело"', 'на карточке ступени ссылка — «Заболело»') + 'hb.click();' + settle
      + expect('/В следующий раз вес будет на ступень ниже/.test(document.getElementById("inj-sheet").textContent)', 'что будет в следующий раз') + click('#inj-ok') + settle
      + expect('![...document.querySelectorAll("#view .ex .goal")].some(g => /После травмы/.test(g.textContent))', 'на сегодня грудь закончена')]
  ] },
  /* то же, но травма случилась на прошлой тренировке, а отметил её атлет перед следующей: «Когда случилось?»; «Это не травма»; врач */
  { name: 'тренировка: травма на прошлой тренировке', data: 'seed', app: true, steps: [
    ['старт: кажется, травма', go('workout') + settle + press('Начать тренировку') + settle + click('#inj-past') + settle
      + expect('document.getElementById("inj-ok").disabled && !document.getElementById("inj-sx-load")', 'сначала мышца') + click('#inj-m-chest')
      + expect('document.getElementById("inj-on-" + __t.day(9)) || document.querySelectorAll(\'[id^="inj-on-"]\').length === 4', 'три последние тренировки мышцы и «Не на тренировке»')],
    ['дальше: вопрос о груди', click('#inj-ok') + settle
      + expect('document.querySelector("#inj-chest h2").textContent === "Травма: как грудь?"', 'вопрос — сразу')
      + expect(savedW + '.filter(w => w.inj && !w.open).length === 1 && ' + savedW + '.find(w => w.inj && !w.open).items.some(i => i.inj)', 'прошлая тренировка помечена: её веса основой плана не служат')],
    ['это не травма', click('#inj-chest-no') + settle
      + expect('!document.getElementById("inj-chest") && !' + savedW + '.some(w => w.inj) && !JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1].inj', 'пометок нет, план обычный')],
    ['синяк: сначала к врачу', click('#inj-past') + settle + click('#inj-m-chest') + click('#inj-red-bruise') + click('#inj-ok') + settle
      + expect('/Сначала к врачу/.test(document.getElementById("inj-chest").textContent) && !document.getElementById("inj-chest-ok")', 'до осмотра ответов нет')],
    ['врач разрешил, тянет', click('#inj-chest-doc') + settle + click('#inj-chest-pull') + click('#memo-ok') + settle
      + expect('[...document.querySelectorAll("#view .ex .goal")].some(g => g.textContent.startsWith("После травмы, ступень 1 из 5."))', 'первая ступень')]
  ] },

  /* Мышца болит долго (решение владельца, 6 декабря 2026; core/rules.ts, SORE; core/balance.ts, soreCut; ui/sore.ts, soreProgram): квадрицепс болел в двух прошлых
     «Днях 2» и болит сегодня — три из шести его тренировок за 3 недели. После «Завершить» дневник сам снижает ему объём в программе на пятую часть: 10 → 8,
     по подходу у разгибаний ног в «Днях 2 и 3»; жим ногами (по проценту) не трогает. Молча: ни строки над «Обзором», ни «Вернуть» (решения владельца) */
  { name: 'тренировка: мышца болит долго', data: 'sore', app: true, steps: [
    ['старт: снова болит квадрицепс', go('workout') + settle + press('Начать тренировку') + settle + click('#sore-quads') + click('#memo-ok') + settle
      + expect('![...document.querySelectorAll("#view .ex h3")].some(h => /Разгибания ног|Жим ногами/.test(h.textContent))', 'его упражнений сегодня нет')],
    ['подходы', allReps() + typeAll('input[id^="r-"]', 10)],
    ['завершить: объём ниже', press('Завершить тренировку') + settle + OUT
      + expect('location.hash === "#overview" && ![...document.querySelectorAll(".banner")].some(b => /снизил|болит|подходов в неделю/.test(b.textContent))', 'над «Обзором» строки нет: дневник снижает объём молча')
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];'
      + expect('c.program.sore.quads === __t.day(0) && c.program.since === __t.day(1) && ["wed", "fri"].map(d => c.program.slots[d].find(e => e.ex === "leg_ext").n).join() === "2,2" && !c.program.slots.wed.find(e => e.ex === "leg_press").n', 'в программе: разгибания ног по 2 подхода вместо 3, жим ногами как был, дата снижения')
      + expect('!c.program.prev || !c.program.prev.program', 'прежняя программа для «Вернуть прежнюю» не сохранена: снижение не отменяется')],
    ['следующая тренировка: разгибания ног — два подхода', go('workout') + settle
      + expect('[...document.querySelectorAll("#view .plan-row")].find(r => r.textContent.includes("Разгибания ног")).querySelectorAll(".chip").length === 2', 'в плане «Дня 3» — два подхода')]
  ] },

  /* программа второго профиля: приоритет «ягодицы» при лимите 60, известные веса, первая тренировка */
  /* День тренировки по порядку (просьба владельца, 2 декабря 2026; core/days.ts, nextDay): атлет день не выбирает — за днём последней пройденной тренировки
     следующий, по кругу; тренировка, где всё «не делал», день не продвигает; новая программа начинается с «Дня 1». В примерном журнале последний — «День 1» */
  { name: 'тренировка: день по порядку', data: 'seed', app: true, steps: [
    ['обзор: следующая — день 2', go('overview') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 2"', 'в следующей тренировке — «День 2»: последним был «День 1»')],
    ['тренировка: день 2, выбора дня нет', go('workout') + settle + expect('!document.querySelector("#view .seg[aria-label=\\"День программы\\"]") && document.querySelector("#view .plan-day > .pday-h b").textContent === "День 2"', 'выбора «День программы» нет, в плане — «День 2»')],
    ['день 2: старт', press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')],
    ['день 2: подходы', allReps() + typeAll('input[id^="r-"]', 10)],
    ['день 2: завершить', FINISH],
    ['дальше — день 3', go('workout') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 3"', 'после «Дня 2» — «День 3»')],
    ['день 3: ничего не сделал', press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok') + settle + FINISH],
    ['день 3 снова: всё «не делал» — день не пройден', go('workout') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 3"', 'тренировка без единого подхода день не продвигает')],
    ['день 3: старт', press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')],
    ['день 3: подходы', allReps() + typeAll('input[id^="r-"]', 10)],
    ['день 3: завершить', FINISH],
    ['после последнего дня — снова день 1', go('overview') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 1"', 'на «Обзоре» — «День 1»')
      + go('workout') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 1"', 'на «Тренировке» — тоже')],
    ['день 1: старт', press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')],
    ['день 1: подходы', allReps() + typeAll('input[id^="r-"]', 10)],
    ['день 1: завершить', FINISH + settle + go('workout') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 2"', 'дальше — «День 2»')],
    ['новая программа — снова с дня 1', go('program') + settle + mode('even') + settle + click('#prog-accept') + settle + accepted
      + expect(cfgMain + '.program.day1 === __t.day(2) && ' + cfgMain + '.program.day1 === ' + cfgMain + '.program.since', 'дни новой программы идут с первого с того же дня, с какого она действует: назавтра после последней тренировки')
      + go('workout') + settle + expect('document.querySelector("#view .plan-day > .pday-h b").textContent === "День 1"', 'после новой программы — «День 1», а не «День 2»')]
  ] },

  { name: 'программа второго профиля', steps: [
    ['второй профиль', pick('#prof', 'p2')],
    ['программа', go('program')],
    ['вручную', mode('manual')],
    ['равномерно', mode('even')],
    ['приоритет: ягодицы', mode('m:glutes')],
    ['лимит недели 50', maybe(pick('#pb-budget', 50))],
    ['лимит недели 60', maybe(pick('#pb-budget', 60))],
    ['что изменилось и почему', maybe(click('#prog-why > summary'))],
    ['убавить передним дельтам', maybe(click('#mn-delt_front'))],   // с днями «День N» кнопок у мышц нет (выбор владельца, 28 ноября 2026)
    ['прибавить разгибателям спины', maybe(click('#mp-erectors'))],
    ['известные веса: рабочий', go('setup') + settle + type('input[id^="kw-work-"]', 40)],
    ['известные веса: повторы', type('input[id^="kw-workR-"]', 8)],
    ['известные веса: максимум у другого', type('input[id^="kw-max-"]', 55, 1)],
    ['программа со стартовыми весами', go('program')],
    ['принять', click('#prog-accept')],
    ['обзор второго профиля', go('overview')],
    ['план второго профиля', go('workout')],
    ['старт', press('Начать тренировку')],
    ['подходы', typeAll('input[id^="w-"]', 30) + typeAll('input[id^="r-"]', 10)],
    ['завершить', FINISH],
    ['программа второго профиля после первой тренировки', go('program')],
    ['настройка второго профиля: известные веса ушли в журнал', go('setup')],
    ['в первый профиль', pick('#prof', 'me')],
    ['своя программа прежняя', go('program')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* только в приложении: «Настройка» короче (просьба владельца, 29 ноября 2026). Снаряд — раскрывающаяся группа: на входе во вкладку все свёрнуты,
     раскрытая остаётся раскрытой, пока работаешь на вкладке. В «Остальных настройках» — только «Профили» и «Данные». Профиль удаляется после подтверждения
     вместе со всеми его записями; «Мой дневник» тоже, и тогда он не возвращается пустым. С 18 декабря 2026 (просьба владельца) — и открытый: есть другие —
     открывается первый из них; последний — сброс: хранилище и память браузера дневника пустые, на «Обзоре» тур первого входа, как в первый раз */
  { name: 'настройка: снаряды свёрнуты и удаление профиля', app: true, steps: [
    ['настройка: все снаряды свёрнуты', go('setup') + settle + expect(gearBoxes + '.length >= 5 && ' + gearBoxes + '.every(d => !d.open)', 'все группы снарядов свёрнуты')
      + expect(gearBoxes + '.every(d => /^\\S.* \\d+$/.test(d.querySelector("summary").textContent))', 'в строке группы — снаряд и число упражнений')
      + expect(gearBoxes + '.reduce((n, d) => n + +d.querySelector("summary .cnt").textContent, 0) === ' + shownChips, 'числа в строках сходятся с упражнениями внутри')],
    ['раскрыть первый снаряд', click('#view .gear-box > summary') + settle + expect(gearBoxes + '.map(d => d.open).join() === [true, ...' + gearBoxes + '.slice(1).map(() => false)].join()', 'раскрыт только первый снаряд')],
    ['шаг веса в раскрытой группе: она не свернулась', type('#view .gear-box input[id^="gear-step-"]', '5') + settle + expect('document.querySelector("#view .gear-box").open', 'группа раскрыта и после сохранения шага')],
    ['уйти и вернуться: всё снова свёрнуто', go('overview') + settle + go('setup') + settle + expect(gearBoxes + '.every(d => !d.open)', 'все группы снарядов снова свёрнуты')],
    ['профили: профили и данные', go('profiles') + settle + expect(cardsH2 + ' === "Профили,Данные"', 'два раздела: профили и данные')
      + expect('!!document.getElementById("pr-del-me") && !!document.getElementById("pr-del-p2")', '«Удалить» — у каждого профиля, и у открытого')],
    ['удалить второй профиль: сначала вопрос', click('#pr-del-p2') + settle + expect('document.getElementById("pr-ask").textContent.startsWith("Удалить профиль «Второй профиль»?") && !document.getElementById("pr-del-p2")', 'подтверждение в строке профиля')],
    ['передумал', click('#pr-del-no') + settle + expect('!document.getElementById("pr-ask") && !!document.getElementById("pr-del-p2") && ' + stored + '.includes("config/p2")', 'вопрос закрыт, профиль на месте')],
    ['удалить второй профиль', click('#pr-del-p2') + settle + click('#pr-del-go') + settle + expect(toastIs('Профиль удалён: Второй профиль'), 'сообщение «Профиль удалён»')
      + 'const L = JSON.parse(' + stored + ');' + expect('!L.some(x => /^(config\\/p2|workouts_p2\\/|body_p2\\/|notes\\/coach_p2)/.test(x[0])) && L.some(x => x[0].startsWith("workouts/"))', 'записей второго профиля в хранилище нет, свои на месте')
      + expect(profRows + ' === "Мой дневник" && !document.getElementById("prof")', 'остался один профиль, переключателя в шапке нет')
      + expect('!!document.getElementById("pr-del-me")', 'у единственного профиля — «Удалить»: удаление начнёт дневник заново')],
    ['новый профиль', type('#pr-new', 'Новый') + click('#pr-add') + settle
      + expect('document.getElementById("prof").selectedOptions[0].textContent === "Новый" && !!document.getElementById("pr-del-me")', 'открыт новый профиль, у «Моего дневника» — «Удалить»')],
    ['удалить открытый профиль: сначала вопрос', click('#view button[id^="pr-del-p"]') + settle
      + expect('(t => t.startsWith("Удалить профиль «Новый»?") && t.includes("откроется профиль «Мой дневник»"))(document.getElementById("pr-ask").textContent)', 'в вопросе — какой профиль откроется')],
    ['удалить открытый профиль', click('#pr-del-go') + settle + expect(toastIs('Профиль удалён: Новый'), 'сообщение «Профиль удалён»')
      + 'const L = JSON.parse(' + stored + ');' + expect('!L.some(x => /^(config\\/p(?!rofiles)|workouts_p|body_p|notes\\/coach_p)/.test(x[0])) && L.some(x => x[0].startsWith("workouts/"))', 'записей «Нового» нет, у «Моего дневника» всё на месте')
      + expect(profRows + ' === "Мой дневник" && location.hash === "#profiles"', 'открыт «Мой дневник», вкладка та же')],
    ['новый профиль ещё раз', type('#pr-new', 'Новый') + click('#pr-add') + settle
      + expect('document.getElementById("prof").selectedOptions[0].textContent === "Новый"', 'открыт новый профиль')],
    ['удалить «Мой дневник»', click('#pr-del-me') + settle + click('#pr-del-go') + settle + expect(toastIs('Профиль удалён: Мой дневник'), 'сообщение «Профиль удалён»')
      + 'const L = JSON.parse(' + stored + '), P = L.find(x => x[0] === "config/profiles")[1];' + expect('!L.some(x => x[0] === "config/main" || x[0] === "notes/coach" || /^(workouts|body)\\//.test(x[0]))', 'записей «Моего дневника» в хранилище нет')
      + expect('P.me === false && P.list.map(p => p.n).join() === "Новый"', 'в списке профилей — только «Новый», с пометкой me: false') + expect(profRows + ' === "Новый"', 'на экране — один профиль')],
    ['после перезагрузки «Мой дневник» не вернулся', RELOAD],
    ['профиль после перезагрузки', go('profiles') + settle + expect(profRows + ' === "Новый" && !document.getElementById("prof")', 'один профиль «Новый»')],
    ['сохранить копию, удалить последний профиль: вопрос', click('#backup-all') + settle + expect('!!localStorage.getItem("td-backup")', 'дата копии запомнена')
      + click('#view button[id^="pr-del-"]') + settle
      + expect('(t => t.startsWith("Удалить профиль «Новый»? Все тренировки") && t.includes("дневник начнётся заново — как в первый раз"))(document.getElementById("pr-ask").textContent)', 'в вопросе — что дневник начнётся заново')],
    ['удалить последний профиль: дневник как в первый раз', click('#pr-del-go') + settle
      + expect('JSON.parse(' + stored + ').length === 0', 'в хранилище ничего нет: ни профилей, ни записей')
      + expect('!location.hash && ' + tourAt(0) + ' && document.body.classList.contains("onb-on")', '«Обзор» без вкладки в адресе: тур первого входа на весь экран')
      + expect('!document.getElementById("toast").textContent', 'сообщения прежнего действия нет')
      + expect('Object.keys(localStorage).filter(k => k.startsWith("td-")).join() === "td-profile" && localStorage.getItem("td-profile") === "me"', 'в памяти браузера — только открытый профиль: дата копии забыта')],
    ['после перезагрузки — снова первый вход', RELOAD],
    ['тур листается, профиль — «Мой дневник»', click('#onb-tour-next') + settle + expect(tourAt(1), 'вторая карточка тура')
      + click('#onb-tour-skip') + settle + click('#onb-build') + settle + expect('!!document.getElementById("onb") && document.getElementById("onb").dataset.step === "goal"', '«Собрать программу» — шаг «Цель и дни»')]
  ] },

  /* только в приложении: «Мелкая штанга» с весом грифа (просьба владельца, 2 декабря 2026; core/rules.ts, SMALL_BAR) — веса на ней только «гриф + шаг × n».
     Бицепс со штангой атлета лежит на обычной штанге: справочник профиля сам не меняется, атлет перекладывает упражнение сам */
  { name: 'упражнения: мелкая штанга с грифом', data: 'seed', app: true, steps: [
    ['«Мелкая штанга» — после встроенных снарядов, на ней бицепс со штангой атлета', go('setup') + settle
      + 'const G = ' + gearBoxes + '.map(d => d.id);' + expect('G.indexOf("gear-g_small") === G.indexOf("gear-dumbbell") + 1', '«Мелкая штанга» сразу после «Гантели»')
      + expect('document.querySelector("#gear-g_small .cnt").textContent.trim() === "1"', 'на ней одно упражнение: бицепс со штангой атлета дневник положил сам')
      + expect('!document.getElementById("gear-barbell") && !document.getElementById("gear-step-barbell")', 'группы «Штанга» нет: шаг всегда 2.5 (просьба владельца, 6 декабря 2026)')
      + 'const c0 = JSON.parse(' + stored + ').find(x => x[0] === "config/main");' + expect('!c0 || (!c0[1].small && !(c0[1].ex.barbell_curl || {}).gear)', 'записи атлета не переписаны: перенос — при чтении')],
    ['раскрыть: гриф 8, на ней бицепс со штангой', click('#gear-g_small > summary') + settle
      + expect('!document.getElementById("gear-step-g_small") && document.getElementById("gear-bar-g_small").value === "8"', 'только поле «Гриф, кг»: шаг всегда 2.5 (просьба владельца, 6 декабря 2026)')
      + expect('document.getElementById("gear-g_small").textContent.includes("Бицепс с EZ-штангой стоя")', 'в группе — «Бицепс с EZ-штангой стоя»')],
    ['план дня 2: веса бицепса и разминки — гриф и блины', go('workout') + settle + press('День 2') + settle + typeDay('#np-date', 0) + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + 'const card = [...document.querySelectorAll("#view .ex")].find(c => c.querySelector("h3").textContent === "Бицепс с EZ-штангой стоя"), ws = card ? [...card.querySelectorAll("input[id^=\\"w-\\"], input[id^=\\"ww-\\"]")].map(i => +i.value).filter(v => v > 0) : [];'
      + expect('ws.length > 0 && ws.every(v => v >= 8 && Math.abs((v - 8) / 2.5 - Math.round((v - 8) / 2.5)) < 1e-9)', 'все веса — 8 + 2.5 × n, не легче грифа')
      /* пока идёт тренировка, других вкладок нет (просьба владельца, 3 декабря 2026): к снарядам — после «Отменить» */
      + press('Отменить') + settle + press('Удалить тренировку') + settle],
    ['гриф 10 кг', go('setup') + settle + click('#gear-g_small > summary') + settle + type('#gear-bar-g_small', '10') + settle
      + expect(toastIs('Гриф сохранён: EZ-гриф — 10 кг'), 'сообщение «Гриф сохранён»')
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];' + expect('c.gear.g_small.bar === 10', 'в настройке гриф 10')],
    ['гриф не может быть пустым', type('#gear-bar-g_small', '0') + settle + expect(toastIs('Вес грифа должен быть больше нуля') + ' && document.getElementById("gear-bar-g_small").value === "10"', 'сообщение, в поле прежний гриф')],
    /* группы «Штанга» с 6 декабря 2026 нет: гриф 20 — это гриф «Мелкой штанги» 20; атлет перекладывает упражнение на другой снаряд «Добавить» у него */
    ['атлет сам кладёт бицепс со штангой на блок', click('#gear-cable > summary') + settle + pick('#gear-add-cable', 'barbell_curl') + click('#gear-btn-cable') + settle
      + expect('document.querySelector("#gear-g_small .cnt").textContent.trim() === "0"', 'на «Мелкой штанге» пусто')
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];' + expect('c.small === true && c.ex.barbell_curl.gear === "cable"', 'в настройке отметка small: выбор атлета держится')],
    ['перезагрузка', RELOAD],
    ['бицепс со штангой — там, куда его положил атлет', go('setup') + settle
      + expect('document.querySelector("#gear-g_small .cnt").textContent.trim() === "0" && document.getElementById("gear-cable").textContent.includes("Бицепс с EZ-штангой стоя")', 'дневник его обратно не перекладывает')]
  ] },

  /* только в приложении: «Топ упражнения» на «Обзоре» (просьба владельца, 2 декабря 2026; ui/fav.ts, ui/favbox.ts). Над следующей тренировкой, а не под ней;
     в примерных данных базовых в силовой роли нет («Масса») — три карточки «Добавь любимое упражнение». Выбор хранится в настройке профиля (fav) */
  { name: 'обзор: топ упражнения', data: 'seed', app: true, steps: [
    ['«Топ упражнения» — над следующей тренировкой, три карточки с плюсом', go('overview') + settle
      + 'const fav = document.getElementById("fav"), next = [...document.querySelectorAll("#view .eyebrow")].find(e => e.textContent === "Следующая тренировка");'
      + expect('fav && fav.querySelector("h2").textContent === "Топ упражнения" && !!next && !!(fav.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING)', 'блок «Топ упражнения» стоит над следующей тренировкой')
      + expect('document.querySelectorAll("#fav .fav-add").length === 3 && !document.getElementById("fav-edit") && ![...document.querySelectorAll("#view h2")].some(e => e.textContent === "Базовые")', 'три карточки «Добавь любимое упражнение», «Изменить» нет, «Базовых» нет')
      + expect('[...document.querySelectorAll("#fav-add-0 optgroup")].map(g => g.label).join() === "В программе,Ещё в журнале" && document.querySelector("#fav-add-0 option[value=\\"bench\\"]").parentElement.label === "В программе"', 'в списке сначала упражнения программы, потом остальные из журнала')],
    ['добавить жим лежа', pick('#fav-add-0', 'bench') + settle
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];' + expect('JSON.stringify(c.fav) === \'["bench"]\'', 'в настройке профиля — fav: ["bench"]')
      + expect('document.querySelectorAll("#fav button.ex-card").length === 1 && document.querySelectorAll("#fav .fav-add").length === 2 && !document.querySelector("#fav-add-0 option[value=\\"bench\\"]")', 'карточка жима лежа и две с плюсом; в списке жима больше нет')],
    ['добавить трицепс из-за головы', pick('#fav-add-0', 'tri_overhead') + settle
      + expect('[...document.querySelectorAll("#fav button.ex-card .nm")].map(e => e.textContent).join() === "Жим лежа,Трицепс из за головы на блоке с косичкой" && document.querySelectorAll("#fav .fav-add").length === 1', 'две карточки в порядке выбора и одна с плюсом')
      + expect('[...document.querySelectorAll("#fav button.ex-card")].every(c => c.querySelector(".big") && c.querySelectorAll(".sub").length === 1 && /^Расчётный максимум [\\d.]+ кг$/.test(c.querySelector(".sub").textContent) && !c.querySelector(".pill, .tag") && !!c.querySelector("svg"))', 'в карточке — лучший подход, расчётный максимум и мини-график; даты, статуса и «дальше» нет (просьба владельца, 2 декабря 2026)')],
    ['карточка открывает упражнение на «Прогрессе»', click('#fav button.ex-card', 1) + settle
      + expect('location.hash === "#progress" && document.querySelector("#ex-detail h3").textContent === "Трицепс из за головы на блоке с косичкой"', 'открыт «Прогресс» трицепса')
      + expect('scrollY > 0 && Math.abs(document.getElementById("ex-detail").getBoundingClientRect().top - 12) < 2', 'экран прокручен к карточке трицепса: она сверху, над ней 12 px (просьба владельца, 2 декабря 2026)')],
    ['назад к обзору', go('overview')],
    ['«Изменить» — у карточек крестик', click('#fav-edit') + settle
      + expect('document.querySelectorAll("#fav .fav-x").length === 2 && !document.querySelector("#fav button.ex-card") && document.getElementById("fav-edit").textContent === "Готово"', 'у двух карточек — «Убрать», кнопка — «Готово»')],
    ['убрать жим лежа', click('#fav-off-bench') + settle
      + 'const c = JSON.parse(' + stored + ').find(x => x[0] === "config/main")[1];' + expect('JSON.stringify(c.fav) === \'["tri_overhead"]\' && document.querySelectorAll("#fav .fav-add").length === 2', 'в настройке остался трицепс, карточек с плюсом снова две')],
    ['«Готово»', click('#fav-edit') + settle + expect('!document.querySelector("#fav .fav-x") && document.getElementById("fav-edit").textContent === "Изменить"', 'крестиков нет')],
    ['перезагрузка', RELOAD],
    ['после перезагрузки выбор тот же', go('overview') + settle + expect('[...document.querySelectorAll("#fav button.ex-card .nm")].map(e => e.textContent).join() === "Трицепс из за головы на блоке с косичкой"', 'в блоке — трицепс из-за головы')]
  ] },

  /* только в приложении: «Нагрузка по мышцам» на «Обзоре» — «Среднее» и «Эта неделя», как у фигуры на «Мышцах» (просьба владельца, 2 декабря 2026; bodyweek.ts):
     «Эта неделя» — подходы законченных тренировок текущей недели, те же числа, что в столбце этой недели таблицы по неделям на «Мышцах» */
  { name: 'обзор: нагрузка по мышцам за эту неделю', data: 'seed', app: true, steps: [
    ['«Нагрузка по мышцам»: «Среднее» и «Эта неделя»', go('overview') + settle + 'const sec = [...document.querySelectorAll(\"#view h2\")].find(e => e.textContent === \"Нагрузка по мышцам\").closest(\"section\");'
      + expect('[...sec.querySelectorAll(".seg[aria-label=\\"Что показать в нагрузке по мышцам\\"] button")].map(b => b.id + " " + b.textContent).join() === "ov-fact Среднее,ov-week Эта неделя" && document.getElementById("ov-fact").getAttribute("aria-pressed") === "true"', 'переключатель «Среднее» / «Эта неделя», открыто «Среднее»')
      + expect('sec.querySelector(".sec-h .sub").textContent.startsWith("Подходов в неделю, среднее за недели ") && !!sec.querySelector(".row a[href=\\"#muscles\\"]")', 'подпись — среднее за полные недели; «По неделям» — в строке переключателя')
      + expect('(c => !!c && ![...c.querySelectorAll("p")].some(p => /подход|поправки дневника|с отдыхом/.test(p.textContent)))([...document.querySelectorAll("#view .eyebrow")].find(e => e.textContent === "Следующая тренировка")?.closest(".card"))', 'в карточке следующей тренировки нет строки о подходах, времени и поправках (просьба владельца, 2 декабря 2026)')],
    ['эта неделя: сделанное за неделю', click('#ov-week') + settle + 'const sec = [...document.querySelectorAll(\"#view h2\")].find(e => e.textContent === \"Нагрузка по мышцам\").closest(\"section\");'
      + expect('document.getElementById("ov-week").getAttribute("aria-pressed") === "true" && sec.querySelector(".sec-h .sub").textContent.startsWith("Подходов за эту неделю: 1 тренировка из 3. ")', 'подпись: сколько тренировок недели сделано')
      + expect('sec.querySelectorAll(".meters .mn").length > 8 && [...sec.querySelectorAll(".meters .mn")].some(e => e.nextSibling.nextSibling.textContent === "0")', 'мышцы, которые на этой неделе ещё не работали, — с нулём')
      + 'window.__week = [...sec.querySelectorAll(".meters .mn")].map(e => [e.textContent, e.nextSibling.nextSibling.textContent]);'],
    ['на «Мышцах» — те же числа в столбце этой недели', go('muscles') + settle
      + expect('(no => window.__week.every(([n, v]) => !!document.querySelector("button.hc[aria-label=\\"" + n + ", неделя " + no + ": " + v + "\\"]")))(/Неделя (\\d+)/.exec(document.getElementById("week-badge").textContent)[1])', 'у каждой мышцы — то же число, что в таблице по неделям за эту неделю')],
    ['назад на «Обзор» — выбор тот же', go('overview') + settle
      + expect('document.getElementById("ov-week").getAttribute("aria-pressed") === "true"', 'открыта «Эта неделя»')],
    ['среднее снова', click('#ov-fact') + settle + 'const sec = [...document.querySelectorAll(\"#view h2\")].find(e => e.textContent === \"Нагрузка по мышцам\").closest(\"section\");'
      + expect('document.getElementById("ov-fact").getAttribute("aria-pressed") === "true" && sec.querySelector(".sec-h .sub").textContent.startsWith("Подходов в неделю, среднее за недели ")', 'снова среднее за полные недели')]
  ] },

  /* только в приложении: «Нагрузка на теле» на «Мышцах» — «Среднее» и «Эта неделя» вместо «По факту» и «По программе» (просьба владельца, 2 декабря 2026; bodyweek.ts).
     «Эта неделя» — подходы, сделанные за текущую неделю: те же числа, что в столбце этой недели в таблице по неделям, и сразу цветами зон, как «Среднее»
     (выбор владельца тем же днём, «Цветами зон сразу») */
  { name: 'мышцы: среднее и эта неделя', data: 'seed', app: true, steps: [
    ['нагрузка на теле: «Среднее» и «Эта неделя»', go('muscles') + settle
      + expect('[...document.querySelectorAll("#view .seg[aria-label=\\"Что показать на теле\\"] button")].map(b => b.id + " " + b.textContent).join() === "bm-fact Среднее,bm-week Эта неделя" && document.getElementById("bm-fact").getAttribute("aria-pressed") === "true"', 'переключатель «Среднее» / «Эта неделя», открыто «Среднее»')
      + expect('document.querySelector("#view .sec-h .note").textContent === "Подходов в неделю: среднее за недели 7, 8, 9." && !document.getElementById("view").textContent.includes("По программе") && !document.getElementById("bm-plan")', 'подпись — среднее за три полные недели; «По программе» нет')],
    ['мышца вне расчёта в «Среднем»: без кнопки «+»', click('text.bm-t', 4) + settle
      + expect('document.getElementById("bm-sel").textContent.startsWith("Пресс:") && document.querySelector("#view .why .sub").textContent === "Мышца вне расчёта: дневник сам подходы ей не выделяет и не считает её пробелом."', 'у мышцы вне расчёта нет совета про кнопку «+» на «Программе» — её с днями «День N» нет')],
    ['эта неделя: сделанное, цветами зон', click('#bm-week') + settle
      + expect('document.getElementById("bm-week").getAttribute("aria-pressed") === "true" && document.querySelector("#view .sec-h .note").textContent === "Подходов за эту неделю: 1 тренировка из 3."', 'подпись: сколько тренировок недели сделано')
      + expect('[...document.querySelectorAll("path.bm")].every(p => /\\bz-(none|low|base|opt|high|off)\\b/.test(p.getAttribute("class"))) && new Set([...document.querySelectorAll("path.bm.z-none")].map(p => p.getAttribute("aria-label").split(":")[0])).size > 1', 'мышцы — цветами зон, как в «Среднем»: квадрицепс и другие без подходов — «нет нагрузки»')
      + expect('(t => { const no = /Неделя (\\d+)/.exec(document.getElementById("week-badge").textContent)[1]; return [...document.querySelectorAll("text.bm-t")].every(t => !!document.querySelector("button.hc[aria-label=\\"" + t.firstChild.textContent.trim() + ", неделя " + no + ": " + t.querySelector(".bm-v").textContent + "\\"]")); })()', 'на фигуре — числа текущей недели из таблицы по неделям')
      + expect('(p => p.classList.contains("z-base") && p.getAttribute("aria-label") === "Грудь: 4 за эту неделю — ниже рабочей зоны")(document.querySelector("path.bm[aria-label^=\\"Грудь\\"]"))', 'подсказка у мышцы — число за эту неделю и зона')],
    ['эта неделя: грудь — из каких упражнений', click('text.bm-t', 2) + settle
      + expect('document.getElementById("bm-sel").textContent === "Грудь: 4 подхода за эту неделю (сила 4)" && document.querySelector("#view .why .pill").textContent.includes("ниже рабочей зоны") && document.querySelectorAll("#view .why .plan-row").length > 0', 'у груди — 4 подхода за эту неделю, все силовые (жим лежа по проценту), значок зоны и упражнения, из которых они сложились')
      + expect('Math.abs([...document.querySelectorAll("#view .why .plan-row b")].reduce((a, b) => a + parseFloat(b.textContent), 0) - 4) < 0.05', 'упражнения в сумме дают те же 4 подхода')],
    ['эта неделя: мышца, которая ещё не работала', click('text.bm-t', 6) + settle
      + expect('document.getElementById("bm-sel").textContent === "Квадрицепс: 0 подходов за эту неделю" && document.querySelector("#view .why p.sub").textContent === "На этой неделе мышца ещё не работала."', 'квадрицепс на этой неделе не работал')],
    ...session('день 2', 'День 2', 0, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')),
    ['после второй тренировки — 2 из 3', go('muscles') + settle + click('#bm-week') + settle
      + expect('document.querySelector("#view .sec-h .note").textContent === "Подходов за эту неделю: 2 тренировки из 3."', 'вторая тренировка недели — в «Этой неделе»')
      + expect('(t => { const no = /Неделя (\\d+)/.exec(document.getElementById("week-badge").textContent)[1]; return [...document.querySelectorAll("text.bm-t")].every(t => !!document.querySelector("button.hc[aria-label=\\"" + t.firstChild.textContent.trim() + ", неделя " + no + ": " + t.querySelector(".bm-v").textContent + "\\"]")); })()', 'числа те же, что в таблице')],
    ...session('день 3', 'День 3', 2, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')),
    ['все тренировки недели', go('muscles') + settle + click('#bm-week') + settle
      + expect('document.querySelector("#view .sec-h .note").textContent === "Подходов за эту неделю: все 3 тренировки."', 'неделя сделана: «все 3 тренировки»')
      + expect('(t => { const no = /Неделя (\\d+)/.exec(document.getElementById("week-badge").textContent)[1]; return [...document.querySelectorAll("text.bm-t")].every(t => !!document.querySelector("button.hc[aria-label=\\"" + t.firstChild.textContent.trim() + ", неделя " + no + ": " + t.querySelector(".bm-v").textContent + "\\"]")); })()', 'числа те же, что в таблице')],
    ['неделя сделана: у груди — упражнения трёх тренировок', click('text.bm-t', 2) + settle
      + expect('/^Грудь: [\\d.]+ подход\\S* за эту неделю/.test(document.getElementById("bm-sel").textContent) && !!document.querySelector("#view .why .pill") && document.querySelectorAll("#view .why .plan-row").length > 1', 'у груди — значок зоны и упражнения трёх тренировок')],
    ['среднее снова', click('#bm-fact') + settle + expect('document.getElementById("bm-fact").getAttribute("aria-pressed") === "true" && document.getElementById("bm-sel").textContent.includes(" в неделю")', 'в «Среднем» у мышцы — подходы в неделю и оценка')]
  ] },

  /* только в приложении (просьба владельца, 3 декабря 2026): фигура мышц по рисунку владельца — мышцы контурами поверх рисунка, подписи сбоку, как у схемы; на «Мышцах» нет фонового силуэта */
  { name: 'мышцы: фигура по рисунку', data: 'seed', app: true, steps: [
    ['фигура по рисунку, без фонового силуэта', go('muscles') + settle
      + expect('document.querySelectorAll("#view svg.bm-art").length === 2 && [...document.querySelectorAll("#view svg.bm-art image")].every(i => i.getAttribute("href").startsWith("data:image/webp;base64,")) && !document.querySelector("#view .bm-fig > svg:not(.bm-art)")', 'вид спереди и сзади — рисунок, схемы из точек нет')
      + expect('[...document.querySelectorAll("#view svg.bm-art")].map(s => [...s.querySelectorAll("text.bm-t")].map(t => t.firstChild.textContent.trim()).join("/")).join() === "Средние дельты/Передние дельты/Грудь/Бицепс/Пресс/Предплечья/Квадрицепс,Широчайшие/Верх спины/Задние дельты/Трицепс/Разгибатели спины/Ягодицы/Бицепс бедра/Икры"', 'подписи те же, что у схемы: спереди семь, сзади восемь')
      + expect('[...document.querySelectorAll("#view path.bm.art")].every(p => /\\bz-(none|low|base|opt|high|off)\\b/.test(p.getAttribute("class")) && p.classList.contains("z-off") === p.getAttribute("aria-label").endsWith("вне расчёта"))', 'мышца расчёта — цветом своей зоны, не закрашены только мышцы вне расчёта')
      + expect('[...document.querySelectorAll("#view svg.bm-art")].every(s => { const S = [...s.querySelectorAll(".bm-lead")].map(p => p.getAttribute("d").match(/-?[\\d.]+/g).map(Number)).map(n => [[n[0], n[1], n[2], n[3]], [n[2], n[3], n[4], n[5]]]); const d = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); const cr = (a, b) => d([a[0], a[1]], [a[2], a[3]], [b[0], b[1]]) * d([a[0], a[1]], [a[2], a[3]], [b[2], b[3]]) < 0 && d([b[0], b[1]], [b[2], b[3]], [a[0], a[1]]) * d([b[0], b[1]], [b[2], b[3]], [a[2], a[3]]) < 0; return S.every((x, i) => S.every((y, j) => j <= i || x.every(a => y.every(b => !cr(a, b))))); })', 'линии подписей не пересекаются')
      + expect('[...document.querySelectorAll("#view svg.bm-art")].every(s => [...s.querySelectorAll("text.bm-t")].every(t => { const b = t.getBBox(); return b.x >= 0 && b.x + b.width <= s.viewBox.baseVal.width; }))', 'подписи не выходят за фигуру')
      + expect('document.body.classList.contains("no-sil") && getComputedStyle(document.body, "::before").display === "none"', 'фонового силуэта на «Мышцах» нет')],
    ['ягодицы на рисунке', click('#view path.bm.art[aria-label^="Ягодицы"]') + settle
      + expect('document.getElementById("bm-sel").textContent.startsWith("Ягодицы: ") && document.querySelector("#view path.bm.art[aria-label^=\\"Ягодицы\\"]").classList.contains("sel") && document.querySelector("#view text.bm-t.sel").firstChild.textContent.trim() === "Ягодицы"', 'нажатие на мышцу выбирает её: оценка под фигурой, контур и подпись выделены')],
    ['«Обзор»: силуэт на месте', go('overview') + settle + expect('!document.body.classList.contains("no-sil") && getComputedStyle(document.body, "::before").display !== "none"', 'на других вкладках фоновый силуэт есть')],
  ] },

  /* только в приложении: под днями действующей программы на «Программе» — фигура с подходами мышц в неделю, которые она даёт (просьба владельца,
     3 декабря 2026). Мышца вне расчёта без подходов не закрашена и не подписана, как на «Обзоре»; нажатие на мышцу — из каких упражнений каких дней
     сложилась цифра (progbody.ts) */
  { name: 'программа: нагрузка мышц на фигуре', app: true, steps: [
    ['под днями — фигура', go('program') + settle
      + expect('(b => !!b && b.closest("section") === document.getElementById("pc-days").closest("section") && !!(document.getElementById("pc-days").compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && b.querySelectorAll("svg.bm-art").length === 2 && b.querySelector(".eyebrow").textContent === "Нагрузка мышц за неделю")(document.getElementById("prog-body"))', 'фигура — под днями «Действует сейчас», спереди и сзади')
      + expect('document.body.classList.contains("no-sil") && getComputedStyle(document.body, "::before").display === "none"', 'фонового силуэта на «Программе» нет: фигура и так на виду')
      + expect('[...document.querySelectorAll("#prog-body path.bm.art")].every(p => !/: 0 в неделю — вне расчёта$/.test(p.getAttribute("aria-label"))) && [...document.querySelectorAll("#prog-body svg.bm-art")].every(s => [...s.querySelectorAll("text.bm-t")].every(t => !!s.querySelector("path.bm.art[aria-label^=\\"" + t.firstChild.textContent.trim() + ":\\"]")))', 'мышц вне расчёта без подходов на фигуре нет — ни контура, ни подписи')],
    ['нажатие на грудь — из каких упражнений', click('#prog-body path.bm.art[aria-label^="Грудь"]') + settle
      + expect('(s => s.startsWith("Грудь: ") && Math.abs(parseFloat(s.slice(7)) - [...document.querySelectorAll("#prog-body-from b")].reduce((a, b) => a + parseFloat(b.textContent), 0)) < 0.3)(document.getElementById("prog-body-sel").textContent)', 'число груди — сумма упражнений программы')
      + expect('document.querySelectorAll("#prog-body-from .plan-row").length > 0 && [...document.querySelectorAll("#prog-body-from .plan-row .sub")].every(s => /^День \\d(, помогает)?$/.test(s.textContent)) && document.querySelector("#prog-body path.bm.art.sel").getAttribute("aria-label").startsWith("Грудь")', 'у каждого упражнения — его день')],
    ['снова на грудь — выбор снят', click('#prog-body path.bm.art[aria-label^="Грудь"]') + settle
      + expect('!document.getElementById("prog-body-sel") && !document.querySelector("#prog-body path.bm.art.sel")', 'выбора нет')],
    ['фигура: вид сзади', click('#prog-body .bm-flip') + settle + expect('document.querySelector("#prog-body .bodymap.flip").classList.contains("back")', 'карточка перевёрнута')],
  ] },

  /* только в приложении: новый профиль без копии упражнений получает встроенный справочник, а не пустой список */
  { name: 'новый профиль без копии упражнений', app: true, steps: [
    ['профили', go('profiles')],
    ['профиль без копии упражнений', click('#pr-copy') + type('#pr-new', 'Новичок') + click('#pr-add') + settle
      + expect('document.getElementById("prof").selectedOptions[0].textContent === "Новичок"', 'открыт профиль «Новичок»')],
    ...APP_TABS.map(v => opens(v, 'у новичка')),
    ['у новичка встроенный справочник', go('setup') + settle + expect(chips + ' === 78', '78 упражнений на снарядах') + expect(looseN + ' === "0"', '«без снаряда» пусто')
      /* (просьба владельца, 6 декабря 2026) групп «Штанга» и «Без снаряда» нет, у «Мелкой штанги» только гриф: шаг этих снарядов всегда 2.5 */
      + expect('!document.getElementById("gear-barbell") && !document.getElementById("gear-none") && !document.getElementById("gear-step-g_small") && !!document.getElementById("gear-bar-g_small")', 'нет групп «Штанга» и «Без снаряда», у «Мелкой штанги» — только гриф')
      + expect('!document.querySelector("#view button[aria-label^=\\"Убрать со снаряда\\"]")', 'крестика «убрать со снаряда» нет')],
    ['снаряд по названию не угадан — выбери', click('#ex-new') + settle + expect('![...document.getElementById("nx-gear").options].some(o => o.value === "none") && [...document.getElementById("nx-gear").options].some(o => o.value === "barbell")', 'в выборе снаряда нет «без снаряда», штанга есть')
      + type('#nx-n', 'Подъём на носки стоя') + click('#nx-save') + settle + expect(toastIs('Выбери снаряд') + ' && !!document.getElementById("nx-n") && ' + chips + ' === 78', 'сообщение «Выбери снаряд», форма открыта, упражнение не добавлено') + press('Отмена')],
    ['своё упражнение сверх списка', click('#ex-new') + settle + type('#nx-n', 'Подъём гантелей перед собой') + click('#nx-save') + settle + expect(chips + ' === 79', 'упражнений стало 79')],
    ['название из списка повторить нельзя', click('#ex-new') + settle + type('#nx-n', 'жим лежа') + click('#nx-save') + settle + expect(toastIs('Такое упражнение уже есть'), 'сообщение «Такое упражнение уже есть»') + press('Отмена')],
    ['программа вручную: в понедельник', go('program') + settle + mode('manual') + settle + pickAt('#pa-mon', 0) + click('#pb-mon')],
    ['программа вручную: в пятницу', pickAt('#pa-fri', -1) + click('#pb-fri')],
    ['принять', click('#prog-accept') + settle + expect('document.getElementById("toast").textContent.startsWith("Программа принята")', 'сообщение «Программа принята»')],
    ['первая тренировка: план понедельника', go('workout') + settle + press('Понедельник')],
    ['старт', press('Начать тренировку')],
    ['подходы', typeAll('input[id^="w-"]', 20) + typeAll('input[id^="r-"]', 12)],
    ['завершить', FINISH],
    ['журнал новичка: одна запись', go('journal') + settle + journal(1)],
    ['после перезагрузки открыт тот же профиль', RELOAD],
    ['профиль и справочник на месте', go('setup') + settle + expect('document.getElementById("prof").selectedOptions[0].textContent === "Новичок"', 'открыт профиль «Новичок»') + expect(chips + ' === 79', '79 упражнений на снарядах')],
    ['первый профиль не изменился', 'sessionStorage.setItem("n", String(JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/")).length));' + pick('#prof', 'me') + settle + go('journal') + settle
      + expect('document.querySelectorAll(".wo").length === +sessionStorage.getItem("n")', 'в своём журнале столько же записей, сколько в хранилище')]
  ] },

  /* только в приложении: встроенный справочник для профиля со своими упражнениями. Сам он ничего не меняет — только по кнопкам:
     разложить по снарядам то, что лежит «без снаряда», и добавить упражнения списка, которых нет. Карточки «Справочник упражнений»
     с «Изменить» и «Убрать» с днями «День N» нет (просьба владельца, 29 ноября 2026) */
  { name: 'справочник: разложить и добавить', app: true, steps: [
    ['план до раскладки', go('workout') + settle + 'sessionStorage.setItem("plan", document.getElementById("view").innerText);'],
    ['настройка: есть что разложить и добавить', go('setup') + settle + expect('!!document.getElementById("starter-sort") && !!document.getElementById("starter-add")', 'кнопки «Разложить по снарядам» и «Типовые упражнения»')
      + expect(looseN + ' !== "0"', 'есть упражнения без снаряда') + 'sessionStorage.setItem("n", String(' + chips + ')); sessionStorage.setItem("loose", ' + looseN + ');'],
    ['разложить по снарядам', click('#starter-sort') + settle + expect(looseN + ' === "0"', '«без снаряда» пусто') + expect('!document.getElementById("starter-sort")', 'кнопка «Разложить» исчезла')
      + expect('document.getElementById("toast").textContent === "Разложено по снарядам: " + sessionStorage.getItem("loose")', 'сообщение с числом разложенных') + expect(chips + ' === +sessionStorage.getItem("n")', 'упражнений столько же')],
    ['план после раскладки тот же', go('workout') + settle + expect('document.getElementById("view").innerText === sessionStorage.getItem("plan")', 'раскладка по снарядам не изменила план: шаг веса у упражнений прежний')],
    ['добавить типовые упражнения', go('setup') + settle + click('#starter-add') + settle + expect('document.getElementById("toast").textContent === "Добавлено упражнений: " + (78 - +sessionStorage.getItem("n"))', 'сообщение с числом добавленных')
      + expect(chips + ' === 78', 'упражнений стало 78') + expect(looseN + ' === "0"', '«без снаряда» пусто') + expect('!document.getElementById("starter-tools")', 'кнопок справочника больше нет')],
    ['в списке дня программы есть типовые', go('program') + settle + mode('manual') + settle + expect('[...document.querySelectorAll("#pa-mon option")].some(o => o.value === "face_pull")', 'в списке понедельника есть «Тяга к лицу на блоке»')],
    ['справочника и «Убрать» на «Упражнениях» и «Профилях» нет', go('setup') + settle + expect('!document.getElementById("catalogue") && !document.querySelector("button[id^=\\"ex-del-\\"]") && !document.getElementById("view").textContent.includes("Справочник упражнений")', 'на «Упражнениях» карточки «Справочник упражнений» и кнопок «Убрать» нет')
      + go('profiles') + settle + expect('!document.getElementById("catalogue") && !document.getElementById("view").textContent.includes("Справочник упражнений")', 'на «Профилях» тоже нет')],
    ['после перезагрузки то же', RELOAD],
    ['справочник после перезагрузки', go('setup') + settle + expect(chips + ' === 78', '78 упражнений на снарядах') + expect(looseN + ' === "0"', '«без снаряда» пусто')]
  ] },

  /* промежуточные ширины экрана: разметка от ширины зависит только в графиках, а страница нигде не должна стать шире экрана */
  { name: 'ширины экрана', steps: WIDTHS.flatMap(([w, h]) => [['ширина ' + w, size(w, h)], ...tabs('при ширине ' + w)]) },

  { name: 'советы', steps: [
    ['советы', maybe(tab('coach'))],
    ['раздел из первого замечания', maybe(click('.ins a.btn'))],
    ['советы снова', maybe(tab('coach'))],
    ['раздел из третьего замечания', maybe(click('.ins a.btn', 2))],
    ['большой экран', size(...BIG)],
    ['советы на большом экране', maybe(tab('coach'))]
  ] },

  { name: 'советы: сохранённый разбор', data: 'notes', steps: [
    ['советы', maybe(tab('coach'))],
    ['резервная копия хранит разбор', go('setup') + settle + MORE + settle + click('#backup-all')],
    ['после перезагрузки то же', RELOAD]
  ] },

  /* только в приложении: меню из пяти вкладок и тренировка без меню (просьбы владельца, 3 декабря 2026; ui/more.ts): «Мышцы» — вторая половина «Прогресса»,
     переключатель «Упражнения | Мышцы» вверху обеих; «Программа» — из «Ещё»; пока идёт тренировка, меню нет — внизу только «Завершить тренировку» и «Отменить»,
     адрес другой вкладки открывает тренировку; кнопки «не делал» нет */
  { name: 'меню: пять вкладок и тренировка без меню', data: 'seed', app: true, steps: [
    ['прогресс: упражнения и мышцы', go('progress') + settle + expect('[...document.querySelectorAll("#view .seg.halves button")].map(b => b.textContent + " " + b.getAttribute("aria-pressed")).join() === "Упражнения true,Мышцы false" && document.querySelector("#view .wrap").firstElementChild.classList.contains("halves") && CUR === "#progress"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'вверху «Прогресса» — переключатель «Упражнения | Мышцы», в меню горит «Прогресс»')],
    ['мышцы — из «Прогресса»', click('#half-muscles') + settle + expect('location.hash === "#muscles" && document.getElementById("half-muscles").getAttribute("aria-pressed") === "true" && !!document.querySelector("#view .flip") && CUR === "#progress"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'открыты «Мышцы» с фигурой, в меню по-прежнему горит «Прогресс»')],
    ['назад к упражнениям', click('#half-progress') + settle + expect('location.hash === "#progress" && document.getElementById("half-progress").getAttribute("aria-pressed") === "true"', 'снова «Упражнения»')],
    ['ещё: программа', tab('more') + settle + click('#more-program') + settle + expect('location.hash === "#program" && CUR === "#more"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'открыта «Программа», в меню горит «Ещё»')],
    ['тренировка: старт — меню нет', go('workout') + settle + press('Начать тренировку') + settle + 'if (document.getElementById("memo-ok")) ' + click('#memo-ok') + settle
      + expect(tabsOff + ' && document.body.classList.contains("wk-live")', 'меню нет')
      + expect('(b => [...b.querySelectorAll("button")].map(x => x.textContent.trim()).join() === "Завершить тренировку,Отменить" && Math.abs(innerHeight - b.getBoundingClientRect().bottom - 12) < 2 && getComputedStyle(b).position === "fixed")(document.querySelector(".wk-bar"))', 'внизу экрана — только панель «Завершить тренировку» и «Отменить»')
      + expect('!document.querySelector("#view button[aria-label=\\"Отметить «не делал»\\"]")', 'кнопки «не делал» нет')],
    ['адрес другой вкладки — снова тренировка', go('progress') + settle + expect('location.hash === "#workout" && !!document.querySelector(".wk-bar") && ' + tabsOff, 'пока идёт тренировка, открыта только она')],
    ['запуск с адресом «Обзора»', 'history.replaceState(null, "", "#overview");' + expect('location.hash === "#overview"', 'в адресе — «Обзор»')],
    ['перезагрузка посреди тренировки', RELOAD],
    ['после перезагрузки — тренировка без меню', settle + expect('location.hash === "#workout" && !!document.querySelector(".wk-bar") && ' + tabsOff, 'открыта тренировка, меню нет')],
    ['отменить — меню снова на месте', press('Отменить') + settle + press('Удалить тренировку') + settle + expect('location.hash === "#overview" && !(' + tabsOff + ') && !document.body.classList.contains("wk-live")', 'тренировка удалена, открыт «Обзор» с меню')]
  ] },

  /* только в приложении: лишнего на экранах нет (решение владельца, 25 ноября 2026) — вкладки «Советы» нет, на «Обзоре» сверху две плитки
     и нет блока «Требует внимания», на «Тренировке» нет выбора «Вариант плана»: план всегда с поправками дневника (с 26 ноября 2026 — без галочек) */
  { name: 'лишнего на экранах нет', data: 'seed', app: true, steps: [
    /* (просьба владельца, 3 декабря 2026) в меню пять вкладок — «Обзор», «Тренировка», «Журнал», «Прогресс», «Ещё»: все видны целиком, панель не листается (до того вкладок было восемь и панель листалась вбок) */
    ['меню: пять вкладок, «Советов» и «Настройки» нет', go('overview') + settle + 'await __t.pause(400);' + expect('[...document.querySelectorAll("#tabs a")].map(a => a.getAttribute("href") + " " + a.textContent).join() === "#overview Обзор,#workout Тренировка,#journal Журнал,#progress Прогресс,#more Ещё"', 'в меню пять вкладок: «Советов» нет, «Мышцы» — в «Прогрессе», «Программа», «Упражнения» и «Профили» — в «Ещё»')
      + expect('(w => w.scrollWidth <= w.clientWidth && [...w.querySelectorAll("a")].every(a => a.scrollWidth <= a.clientWidth))(document.getElementById("tabs"))', 'панель не листается')
      /* (просьба владельца, 3 декабря 2026) в меню только значки: подпись — текст ссылки за нижним краем вкладки, её читает диктор; вкладка не ниже 44 px */
      + expect('[...document.querySelectorAll("#tabs a")].every(a => { const t = [...a.childNodes].find(n => n.nodeType === 3), r = document.createRange(); r.selectNode(t); const A = a.getBoundingClientRect(); return r.getBoundingClientRect().top >= A.bottom && A.height >= 44 && getComputedStyle(a).overflow === "hidden" && getComputedStyle(a, "::before").width === "26px"; })', 'в меню только значки: подписей не видно, названия остались у ссылок, вкладка не ниже 44 px')
      /* (просьба владельца, 3 декабря 2026) в шапке нет переключателя профиля: профиль открывают в «Ещё» → «Профили»; список спрятан, разметка та же */
      + expect('!!document.getElementById("prof") && getComputedStyle(document.getElementById("prof-slot")).display === "none"', 'в шапке нет переключателя профиля')],
    ['профили: из «Ещё»', go('more') + settle + expect('[...document.querySelectorAll("#view .more-row")].map(a => a.getAttribute("href") + " " + a.querySelector("b").textContent).join() === "#program Программа,#setup Упражнения,#profiles Профили" && CUR === "#more"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'в «Ещё» — «Программа», «Упражнения», «Профили»')
      + click('#more-profiles') + settle + expect('location.hash === "#profiles" && !!document.getElementById("data-card") && CUR === "#more"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'открыты «Профили» с «Данными», в меню горит «Ещё»')],
    ['упражнения: из «Ещё»', go('more') + settle + click('#more-setup') + settle + expect('location.hash === "#setup" && CUR === "#more"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'открыты «Упражнения», в меню горит «Ещё»')
      + go('overview') + settle + expect('CUR === "#overview"'.replace('CUR', 'document.querySelector("#tabs a[aria-current=page]").getAttribute("href")'), 'на «Обзоре» горит «Обзор»')],
    ['обзор: две плитки, без «Требует внимания»', expect('[...document.querySelectorAll("#view .tiles.two .tile .l")].map(e => e.textContent).join() === "Тренировок записано,Индекс силы" && ![...document.querySelectorAll("#view h2")].some(e => e.textContent === "Требует внимания") && !document.querySelector("#view a[href=\\"#coach\\"]")', 'сверху только «Тренировок записано» и «Индекс силы», блока «Требует внимания» и ссылки на советы нет')],
    ['адрес «Советов» открывает обзор', go('coach') + settle + expect('location.hash === "#coach" && !!document.querySelector("#view .tiles.two") && document.querySelector("#tabs a[aria-current=page]").getAttribute("href") === "#overview"', 'по адресу #coach открыт «Обзор»')],
    /* просьбы владельца 26 ноября 2026: план выставляет дневник — без карточки поправок с галочками и без «Начать с пустого листа»; у весов плана нет повторов («8+») */
    ['план: с поправками, без галочек и выбора варианта', go('workout') + settle + expect('!document.querySelector("#view [aria-label=\\"Вариант плана\\"]") && !document.getElementById("view").innerText.includes("Только по моим правилам") && !document.querySelector("#view input[id^=\\"pp-\\"], #view .adj-box") && document.querySelectorAll("#view .plan-row .chip.adj").length > 0 && !document.querySelector("#view .plan-row .tag")', 'план с поправками дневника, галочек и переключателя варианта нет, у названий нет пометок')],
    ['план: у весов нет повторов, нет пустого листа', expect('document.querySelectorAll("#view .plan-row .chip").length > 0 && !document.querySelector("#view .plan-row .chip small") && ![...document.querySelectorAll("#view button")].some(b => b.textContent.trim() === "Начать с пустого листа")', 'у весов плана нет «8+», кнопки «Начать с пустого листа» нет')],
    ['обзор: значки зон без легенды', go('overview') + settle + expect('document.querySelectorAll("#view .meters.marks .pill.mark").length > 5 && ![...document.querySelectorAll("#view .meters.marks .pill")].some(p => p.textContent.trim())', 'у мышц только значок зоны')
      /* просьба владельца 2 декабря 2026: легенды значков зон под списком нет */
      + expect('!document.querySelector("#view .zkey, #view .scale") && !document.getElementById("view").textContent.includes("нет нагрузки")', 'легенды «нет нагрузки … выше зоны» под списком нет')
      /* просьба владельца 1 декабря 2026: мышц вне расчёта без нагрузки (икры, пресс, разгибатели спины) на «Обзоре» нет — с ними уходит пустая группа «Корпус»;
         предплечья тоже вне расчёта, но нагрузку им дают тяги и сгибания — они остаются */
      + expect('(n => !n.includes("Пресс") && !n.includes("Разгибатели спины") && !n.includes("Икры") && n.includes("Предплечья"))([...document.querySelectorAll("#view .meters.marks .mn")].map(e => e.textContent)) && ![...document.querySelectorAll("#view .meters.marks .grp")].some(e => e.textContent === "Корпус")', 'икр, пресса и разгибателей спины нет, группы «Корпус» тоже; предплечья с нагрузкой — на месте')],
    ['план на обзоре: у весов нет повторов', expect('document.querySelectorAll("#view .plan-row .chip").length > 0 && !document.querySelector("#view .plan-row .chip small")', 'на «Обзоре» у весов плана нет «8+»')],
    ['мышцы: значки зон без легенды', go('muscles') + settle + expect('document.querySelectorAll("#view td .pill.mark").length > 5 && ![...document.querySelectorAll("#view td .pill")].some(p => p.textContent.trim())', 'в таблице мышц у оценки только значок')
      /* просьба владельца 2 декабря 2026: ни под фигурой, ни под таблицей легенды цветов и значков зон нет */
      + expect('!document.querySelector("#view .scale, #view .zkey") && !document.getElementById("view").textContent.includes("неделя ещё идёт")', 'легенды зон нет ни под фигурой, ни под таблицей')],
    ['журнал: подходы свёрнуты', go('journal') + settle + expect('document.querySelectorAll("#view details.wo-fold").length > 3 && !document.querySelector("#view details.wo-fold[open]") && [...document.querySelectorAll("#view .wo-sum .pill")].some(p => p.textContent === "рекорд")', 'подходы упражнений свёрнуты, рядом с названием — отметка «рекорд»')],
    ['журнал: раскрыть подходы', click('#view details.wo-fold summary') + settle + expect('document.querySelectorAll("#view details.wo-fold[open]").length === 1 && document.querySelector("#view details.wo-fold[open] .chips .chip")', 'нажатие раскрывает подходы упражнения')],
    ['прогресс: только лучший подход', go('progress') + settle + expect('[...document.querySelectorAll("#ex-detail th")].some(t => t.textContent === "Лучший подход") && [...document.querySelectorAll("#ex-detail tbody tr")].every(r => r.querySelectorAll("td:nth-child(2) .chip").length === 1)', 'в истории упражнения у каждой тренировки один подход — лучший')],
    /* просьба владельца 26 ноября 2026: дни программы — каруселью, на «Мышцах» группы мышц — карточки карусели, без пояснения и «На чём основаны оценки» */
    /* новая программа с днями «День N» — в мастере (просьба владельца, 28 ноября 2026): её дни — карусель шага «Программа» */
    ['программа: дни каруселью', go('program') + settle + expect('document.querySelectorAll("#pc-days .pslot").length === 3 && document.querySelector("#pc-days .pslot[data-off=\\"0\\"] .pday-h b").textContent === "День 1" && (__t.at("prog"), document).querySelectorAll("#onb-days .pslot").length === 3', 'у текущей программы и у новой дни — карусель, открыт день 1')],
    ['программа: открыть день 2', click('#pc-dot-wed') + settle + expect('document.querySelector("#pc-days .pslot[data-off=\\"0\\"] .pday-h b").textContent === "День 2" && (__t.at("prog"), document).querySelector("#onb-days .pslot[data-off=\\"0\\"] .pday-h b").textContent === "День 1"', 'полоса открывает день 2 текущей программы, у новой — свой день')],
    ['мышцы: группы каруселью', go('muscles') + settle + expect('[...document.querySelectorAll("#mg-days .pday-h b")].map(e => e.textContent).join() === "Верх,Руки,Корпус,Ноги" && document.querySelectorAll("#mg-days .pslot[data-off=\\"0\\"] table.heat thead th").length === 7 && ![...document.querySelectorAll("#view summary")].some(e => e.textContent === "На чём основаны оценки") && !document.querySelector("#view section.card:has(#mg-days) .sec-h .note")', 'четыре карточки групп, в карточке четыре недели, без пояснения и «На чём основаны оценки»')],
    ['мышцы: открыть «Ноги»', click('#mg-dot-3') + settle + expect('document.querySelector("#mg-days .pslot[data-off=\\"0\\"] .pday-h b").textContent === "Ноги"', 'открыта карточка «Ноги»')],
    /* просьбы владельца 26 ноября 2026: в шапке нет названия и «записи на устройстве»; идущая тренировка без полей диапазона, прошлого раза, ориентиров, стрелок, «убрать» и поправок; в начале тренировки — памятка.
       29 ноября 2026: цель — диапазон повторов и запас — строкой под упражнением, поля повторов и запаса пустые */
    ['шапка без названия и «записи на устройстве»', expect('getComputedStyle(document.querySelector(".top .brand")).display === "none" && getComputedStyle(document.getElementById("sync")).display === "none"', 'названия приложения и статуса «записи на устройстве» не видно')],
    ['идущая тренировка: без ориентиров', go('workout') + settle + press('Начать тренировку') + settle + expect('document.querySelectorAll("#view input[id^=\\"w-\\"]").length > 0 && !document.querySelector("#view button[aria-label=\\"Отметить «не делал»\\"]") && !document.querySelector("#view input[id^=\\"rng-\\"], #view .set .track, #view .set .prev, #view .adj-box, #view button[aria-label=\\"Переместить выше\\"], #view button[aria-label=\\"Переместить ниже\\"], #view button[aria-label=\\"Убрать упражнение\\"]") && !document.getElementById("view").innerText.includes("прошлый раз") && [...document.querySelectorAll("#view input[id^=\\"r-\\"]")].every(e => /^\\d+–\\d+$/.test(e.placeholder))', 'у подходов только вес, повторы и запас, у упражнения нет «не делал» (просьба владельца, 3 декабря 2026), диапазона, прошлого раза, ориентиров «N+», стрелок, «убрать» и поправок; в поле повторов серым — диапазон цели')
      + expect('[...document.querySelectorAll("#view .ex")].filter(c => !c.querySelector(".cyc, .cyc-rows") && c.querySelector(".set.bare")).every(c => { const g = c.querySelector(".ex-meta .goal"), n = c.querySelectorAll(".set.bare:not(.head):not(.warm)").length; const m = g && new RegExp("^Цель: " + n + " × (\\\\d+–\\\\d+) повторов, (каждый подход — )?до запаса (1–2|2–3)(: со свободным весом отказ опасен|, последний подход — до отказа)?$").exec(g.textContent), q = [...c.querySelectorAll("input[id^=\\"q-\\"]")], r = [...c.querySelectorAll("input[id^=\\"r-\\"]")]; return m && !m[2] === (m[4] || "").startsWith(", последний") && r.length === n && r.every(e => !e.value && e.placeholder === m[1]) && q.length === n && q.every((e, i) => !e.value && e.placeholder === (m[4] && m[4].startsWith(", последний") && i === n - 1 ? "0" : m[3])); }) && document.querySelectorAll("#view .ex-meta .goal").length === document.querySelectorAll("#view .ex").length',
        'у каждого упражнения строка «Цель: N × диапазон повторов, каждый подход — до запаса 1–2» (со свободным весом — 2–3, просьба владельца 3 декабря 2026), поля повторов и запаса пустые — в них пишется факт, серым — диапазон и запас из строки цели, у подхода до отказа — 0')
      + expect('[...document.querySelectorAll("#view .ex-meta .goal")].filter(g => g.textContent.endsWith(", последний подход — до отказа")).length === 1 && [...document.querySelectorAll("#view .ex")].filter(c => c.querySelector(".ex-meta .goal") && c.querySelector(".ex-meta .goal").textContent.endsWith(", последний подход — до отказа")).every(c => { const p = [...c.querySelectorAll("input[id^=\\"q-\\"]")].map(e => e.placeholder); return p.length > 1 && p.pop() === "0" && p.every(x => x === "1–2"); })',
        'проверка запаса, которая в плане была пометкой у названия, — в строке цели одного упражнения: «…, до запаса 1–2, последний подход — до отказа», без приписки «проверка запаса», а в поле «Запас» последнего подхода серым 0 (просьбы владельца, 2 декабря 2026)') + expect(MEMO3 + ' && document.activeElement.id === "memo-ok"', 'поверх начатой тренировки — памятка из трёх карточек, как в онбординге (без «Время пошло» и «Подбери вес», просьба владельца 2 декабря 2026), кнопка «Понятно, начинаем» в фокусе')],
    ['памятка: понятно, начинаем', click('#memo-ok') + settle + expect('!document.getElementById("memo-sheet") && document.querySelectorAll("#view input[id^=\\"w-\\"]").length > 0', 'памятка закрыта, под ней — идущая тренировка')
      + expect(HINT_FADED, 'цифры плана в пустом поле подхода и рамка этого поля полупрозрачные, а у вписанного веса — нет: план не спутать с введёнными числами (просьба владельца, 3 декабря 2026)')],
    /* просьба владельца 28 ноября 2026: идущая тренировка — карусель упражнений, без шапки с датой; дальше — кнопкой.
       Кнопки «не делал», которая сама листала дальше, с 3 декабря 2026 нет (просьба владельца): несделанное пропускают кнопкой «Следующее упражнение».
       Карточки «Конец тренировки» с 3 декабря 2026 нет (просьба владельца): последняя карточка — последнее упражнение, завершают кнопки внизу */
    ['тренировка каруселью, без шапки', expect('!document.getElementById("wk-date") && ![...document.querySelectorAll("#view .eyebrow")].some(e => e.textContent === "Тренировка идёт") && (n => document.querySelectorAll("#wk-ex .pslot").length === n && document.querySelectorAll("#view .ex").length === n && document.querySelectorAll(".wk-dots button").length === n)(window.__dnevnik.S.draft.items.length)', 'шапки с датой и днём нет, каждое упражнение — карточка карусели, других карточек нет')
      + expect(open + ' === 0 && document.querySelectorAll("#wk-ex .pslot")[0].querySelector("#wk-next-0")', 'открыто первое упражнение, под ним — «Следующее упражнение»')],
    ['следующее упражнение', click('#wk-next-0') + settle + expect(open + ' === 1', 'открыто второе упражнение')],
    ['не сделал второе: дальше кнопкой', click('#wk-next-1') + settle + expect(open + ' === 2 && !document.getElementById("wk-dot-1").hasAttribute("data-done") && !document.getElementById("wk-dot-0").hasAttribute("data-done") && !document.querySelector("#view button[aria-label=\\"Отметить «не делал»\\"]")', 'кнопки «не делал» нет: открыто третье, второе без подходов на полосе не отмечено')],
    ['подходы первого: полоса отмечена', typeAll('input[id^="r-0-"]', 10) + settle + expect('document.getElementById("wk-dot-0").hasAttribute("data-done") && document.getElementById("wk-next-0").classList.contains("primary")', 'все подходы первого записаны: полоса отмечена, «Следующее упражнение» — главная кнопка')],
    ['последнее упражнение — последняя карточка', click('.wk-dots button', -1) + settle
      + expect('(c => !!c && !c.querySelector(".wk-next"))(document.querySelector("#wk-ex .pslot[data-off=\\"0\\"]")) && ' + open + ' === window.__dnevnik.S.draft.items.length - 1', 'открыто последнее упражнение, под ним нет кнопки «К завершению»')
      + expect('!document.querySelector("#view .wk-end") && !document.getElementById("add-ex") && !document.getElementById("wk-note") && !document.getElementById("eta") && ![...document.querySelectorAll("#view h3")].some(e => e.textContent === "Конец тренировки")', 'карточки «Конец тренировки» нет: ни «Добавить упражнение», ни заметки, ни времени по плану')
      + expect('[...document.querySelectorAll(".wk-bar button")].map(b => b.textContent.trim()).join() === "Завершить тренировку,Отменить"', 'завершают кнопки внизу экрана')],
    ['перезагрузка посреди тренировки', RELOAD],
    ['после перезагрузки — первое несделанное', settle + expect(open + ' === 1', 'открыто второе упражнение: первое сделано, у второго подходов нет')],
    /* замечание владельца 29 ноября 2026: новая тренировка того же дня открывалась на карточке, до которой долистали в отменённой */
    ['отменил и начал снова — первое упражнение', press('Отменить') + settle + press('Удалить тренировку') + settle + go('workout') + settle + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(open + ' === 0', 'новая тренировка открыта на первом упражнении, а не на третьем, как отменённая')]
  ] },

  /* только в приложении: проверка запаса (вывод 11 аудита) — отказ виден цифрой: в поле «Запас» последнего подхода серым 0, пустое так и записывается (просьба владельца, 2 декабря 2026) */
  { name: 'тренировка: проверка запаса', data: 'seed', app: true, steps: [
    ['старт: в последнем подходе серым 0', go('workout') + settle + press('Начать тренировку') + settle + click('#memo-ok') + settle
      + expect(CHK + ' && (p => p.length > 1 && p.pop() === "0" && p.every(x => x === "1–2"))([...' + CHK + '.querySelectorAll("input[id^=\\"q-\\"]")].map(e => e.placeholder))', 'у упражнения с проверкой запаса строка цели «…, последний подход — до отказа», в поле «Запас» серым 1–2, у последнего подхода — 0')],
    ['подходы проверки: повторы, запас пустой', 'for (const e of ' + CHK + '.querySelectorAll("input[id^=\\"r-\\"]")) __t.type("#" + e.id, 0, "10");' + settle
      + expect('[...' + CHK + '.querySelectorAll("input[id^=\\"r-\\"]")].every(e => e.value === "10") && [...' + CHK + '.querySelectorAll("input[id^=\\"q-\\"]")].every(e => !e.value)', 'повторы записаны, поля «Запас» пустые')],
    ['завершить: отказ записан нулём', FINISH + settle
      + expect('(i => !!i && /@0$/.test(i.sets) && i.sets.split(" ").slice(0, -1).every(x => !x.includes("@")))(' + savedW + '.find(w => w.date === __t.day(0)).items.find(i => i.note === "Проверка запаса: последний подход — до отказа"))', 'в записи у последнего подхода запас 0, у остальных — пусто, как в полях')]
  ] },

  /* только в приложении: загрузка резервной копии с экрана */
  { name: 'загрузка копии', data: 'empty', app: true, steps: [
    ['пустое приложение: есть кнопка загрузки', go('overview') + settle + click('#onb-tour-skip') + settle + expect('!!document.getElementById("onb-import")', 'на последней карточке тура пустого дневника есть кнопка «Загрузить резервную копию»')],
    ['не тот файл', loadCopy('"это не копия"') + settle + expect(box + ' && ' + box + '.textContent.includes("Копия не загружена")', 'сообщение «Копия не загружена»')],
    ['понятно', press('Понятно') + settle + expect('!' + box, 'сообщение закрыто')],
    ['чужой файл', loadCopy('JSON.stringify({ format: "other", version: 1 })') + settle + expect(box + ' && ' + box + '.textContent.includes("Копия не загружена")', 'чужой файл не принят') + press('Понятно')],
    ['копия новее приложения', loadCopy('JSON.stringify({ format: "training-diary-backup", version: 99, profiles: [] })') + settle + expect(box + ' && ' + box + '.textContent.includes("Копия не загружена")', 'копия новой версии не принята') + press('Понятно')],
    ['верная копия: видно, что внутри', loadCopy('__t.pack') + settle + expect(box + '.textContent.includes("Загрузить копию от") && ' + box + '.textContent.includes("24 тренировки") && ' + box + '.textContent.includes("Сейчас в нём записей нет")', 'состав копии и что сейчас записей нет')
      /* справочники примерных данных — неполные, как у копии первой версии: загрузка дополнит их встроенным (решение владельца, 25 ноября 2026) */
      + expect('document.getElementById("import-fill").textContent === "Справочник дополнится встроенным — «Мой дневник»: на снаряды — 6, новых упражнений — 55; «Второй профиль»: на снаряды — 5, новых упражнений — 45."', 'видно, как дополнится справочник каждого профиля')],
    ['отмена: записи не тронуты', press('Отмена') + settle + expect('!' + box + ' && ' + stored + ' === "[]"', 'после отмены в хранилище пусто')],
    ['заменить записи', loadCopy('__t.pack') + settle + click('#import-go') + settle + expect('document.getElementById("toast").textContent === "Копия загружена: 24 тренировки"', 'сообщение о загрузке 24 тренировок')
      + expect('JSON.parse(' + stored + ').length === 27', 'в хранилище 27 документов: список профилей, две настройки и 24 тренировки')
      + expect('JSON.parse(' + stored + ').filter(x => x[0].startsWith("config/") && x[1].ex).map(x => Object.keys(x[1].ex).length).join() === "78,78"', 'в справочнике каждого профиля 78 упражнений')],
    ['настройка: все упражнения на снарядах', go('setup') + settle + expect(chips + ' === 78 && ' + looseN + ' === "0" && !document.getElementById("starter-tools")', '78 упражнений на снарядах, «без снаряда» пусто, разложить и добавить нечего')],
    ['журнал: 24 записи', go('journal') + settle + expect('document.querySelectorAll(".wo").length === 24', 'в журнале 24 записи')],
    ['второй профиль на месте', expect('[...document.getElementById("prof").options].map(o => o.textContent).join() === "Мой дневник,Второй профиль"', 'в шапке два профиля')],
    ['после перезагрузки записи на месте', RELOAD],
    ['журнал после перезагрузки', expect('document.querySelectorAll(".wo").length === 24', 'в журнале 24 записи после перезагрузки')]
  ] },

  /* только в приложении: база браузера недоступна — приложение говорит об этом и не падает */
  { name: 'хранилище недоступно', data: 'empty', app: true, noStore: true, steps: [
    ['сообщение о сбое', go('overview') + settle + expect('!!document.querySelector(".banner.crit") && document.querySelector(".banner.crit").textContent.startsWith("Хранилище на этом устройстве недоступно")', 'сообщение о недоступном хранилище')
      + expect('document.getElementById("sync").textContent.trim() === "хранилище недоступно"', 'пометка в шапке «хранилище недоступно»')],
    ...TABS.slice(1).map(v => [v + ': открывается с тем же сообщением', go(v) + settle + expect('!!document.querySelector(".banner.crit")', 'сообщение о сбое на вкладке ' + v)])
  ] },

  /* справочники примерных данных неполные, а загрузка копии дополняет их встроенным: сначала они дополняются кнопками —
     полный справочник загрузка возвращает как есть, и записи после загрузки те же */
  { name: 'копия туда и обратно', app: true, steps: [
    ['полный справочник: первый профиль', go('setup') + settle + click('#starter-sort') + settle + click('#starter-add') + settle + expect('!document.getElementById("starter-tools")', 'разложить и добавить нечего')],
    ['полный справочник: второй профиль', pick('#prof', 'p2') + settle + go('setup') + settle + click('#starter-sort') + settle + click('#starter-add') + settle + expect('!document.getElementById("starter-tools")', 'разложить и добавить нечего')],
    ['профили', pick('#prof', 'me') + settle + go('profiles')],
    ['сохранить копию', 'sessionStorage.setItem("keep", ' + stored + ');' + click('#backup-all') + settle + 'const s = JSON.parse((await __t.look()).saved || "null");'
      + expect('s && /^dnevnik-backup-\\d{4}-\\d\\d-\\d\\d\\.json$/.test(s.filename)', 'имя файла копии с датой') + 'sessionStorage.setItem("file", s.text);'],
    ['испортить записи: удалить тренировку', go('journal') + settle + press('Удалить') + settle + click('.wo .btn.sm.danger:not(.ghost)') + settle + expect(stored + ' !== sessionStorage.getItem("keep")', 'записи изменились')],
    /* с днями «День N» в приложении с записями копию можно добавить, ничего не заменяя (просьба владельца, 29 ноября 2026): у первого профиля программы нет —
       удалённая тренировка возвращается обычной записью, остальное не меняется */
    ['добавить в историю: вернулась удалённая тренировка', go('profiles') + settle + loadCopy('sessionStorage.getItem("file")') + settle
      + expect('document.getElementById("import-add-note").textContent.includes("Не добавятся")', 'тренировки на те же даты не добавятся')
      + click('#import-add') + settle + expect(toastIs('В историю добавлено: 1 тренировка'), 'сообщение: добавлена одна тренировка')
      + 'const a = JSON.parse(' + stored + '), b = JSON.parse(sessionStorage.getItem("keep"));'
      + expect('a.length === b.length && a.every((x, i) => x[0] === b[i][0] && [x[1], Object.assign({}, x[1], { old: undefined })].some(d => JSON.stringify(d) === JSON.stringify(b[i][1])))',
        'записи снова те же, что в копии: удалённая тренировка вернулась (в профиле с программой — с пометкой «прежний дневник»), остальное не изменилось')],
    ['загрузить сохранённую копию', go('profiles') + settle + loadCopy('sessionStorage.getItem("file")') + settle + ALL + expect(box + ' && ' + box + '.textContent.includes("Сейчас в нём")', 'видно, сколько записей будет заменено')
      + expect('!document.getElementById("import-fill")', 'справочники полные: дополнять нечего') + click('#import-go')],
    ['записи те же, что до правки', expect(stored + ' === sessionStorage.getItem("keep")', 'после загрузки копии записи совпадают с сохранёнными')],
    ['сначала сохранить нынешние', loadCopy('sessionStorage.getItem("file")') + settle + ALL + press('Сначала сохранить нынешние') + settle + 'const s = JSON.parse((await __t.look()).saved || "null");'
      + expect('s && JSON.stringify(JSON.parse(s.text).profiles) === JSON.stringify(JSON.parse(sessionStorage.getItem("file")).profiles)', 'копия нынешних записей совпадает с загружаемой') + press('Отмена')],
    ['после перезагрузки записи те же', RELOAD],
    ['сверка после перезагрузки', expect(stored + ' === sessionStorage.getItem("keep")', 'после перезагрузки записи совпадают с сохранёнными')]
  ] },

  /* копия прежнего дневника поверх своей программы (просьба владельца, 28 ноября 2026; data/backup.ts, mergeBackup): у второго профиля примерных данных
     программа есть, а тренировок нет; в копии у него три тренировки, у первого — те же 24, что уже лежат. Тренировки ложатся в историю
     с пометкой «прежний дневник», план и программа остаются; с 29 ноября 2026 так же можно добавить и копию, которую сделало приложение */
  { name: 'копия прежнего дневника поверх программы', data: 'seed', app: true, steps: [
    ['второй профиль: обзор до загрузки', pick('#prof', 'p2') + settle + go('overview') + settle + 'sessionStorage.setItem("ov", document.getElementById("view").innerText);'],
    ['профили: данные', go('profiles')],
    ['копию приложения тоже можно добавить', loadCopy('JSON.stringify(Object.assign(JSON.parse(__t.pack), { app: true }))') + settle
      + expect(box + ' && document.getElementById("import-add") && document.getElementById("import-all") && !document.getElementById("import-go")', 'и у копии, которую сделало приложение, — «Добавить в историю» и «Заменить всё» (просьба владельца, 29 ноября 2026)') + press('Отмена')],
    ['копия прежнего дневника: дополнить историю', loadCopy(OLD_COPY) + settle + expect(box + ' && document.getElementById("import-add") && document.getElementById("import-all") && !document.getElementById("import-go")', 'кнопки «Добавить в историю» и «Заменить всё»')
      + expect('document.getElementById("import-add-note").textContent.includes("с пометкой «прежний дневник»") && document.getElementById("import-add-note").textContent.includes("Не добавятся 24 тренировки")', 'видно, что тренировки лягут с пометкой, а 24 на те же даты не добавятся')],
    ['заменить всё — прежнее подтверждение', click('#import-all') + settle + expect(box + '.textContent.includes("Все записи в приложении будут заменены") && document.getElementById("import-go")', '«Заменить всё» показывает прежнее подтверждение замены') + press('Отмена')],
    ['добавить в историю', loadCopy(OLD_COPY) + settle + click('#import-add') + settle + expect(toastIs('В историю добавлено: 3 тренировки'), 'сообщение: в историю добавлено три тренировки')
      + expect('JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts_p2/")).map(x => x[1].old).join() === "true,true,true"', 'три тренировки второго профиля помечены прежним дневником')
      + expect('JSON.parse(' + stored + ').filter(x => x[0].startsWith("workouts/") && !x[1].old).length === 24', 'тренировки первого профиля — как были')
      + expect('JSON.stringify(JSON.parse(' + stored + ').find(x => x[0] === "config/p2")[1]) === JSON.stringify(JSON.parse(__t.pack).profiles[1].config)', 'настройка и программа второго профиля не изменились')],
    ['журнал: пометка «прежний дневник»', go('journal') + settle + expect('document.querySelectorAll(".wo.old").length === 3 && [...document.querySelectorAll(".wo.old .wo-h .tag")].map(t => t.textContent).join() === "прежний дневник,прежний дневник,прежний дневник"', 'три записи другим фоном с пометкой «прежний дневник»')
      + expect(newestFirst + ' && [...document.querySelectorAll("#view .wo-h > .row > b")].map(b => b.textContent.split(",")[0]).join() === "Пятница,Среда,Понедельник"', 'и они от последней к первой')],
    ['обзор: план тот же, что до загрузки', go('overview') + settle + expect('document.getElementById("view").innerText === sessionStorage.getItem("ov")', '«Обзор» второго профиля — тот же, что до загрузки: план идёт по программе')],
    ['прогресс: серым — прежний дневник', go('progress') + settle + expect('document.querySelectorAll("#ex-detail tr.old").length > 0 && document.getElementById("ex-old") && [...document.querySelectorAll("#ex-detail .legend span")].some(e => e.textContent === "Прежний дневник")', 'в истории упражнения серые строки и серая линия «Прежний дневник»')],
    ['повторная загрузка ничего не добавляет', go('profiles') + settle + loadCopy(OLD_COPY) + settle + expect('document.getElementById("import-add-note").textContent.includes("Не добавятся 27 тренировок")', 'все тренировки копии уже в журнале')
      + click('#import-add') + settle + expect(toastIs('Новых тренировок в копии нет'), 'сообщение: новых тренировок нет')],
    ['после перезагрузки пометка на месте', RELOAD],
    ['журнал после перезагрузки', go('journal') + settle + expect('document.querySelectorAll(".wo.old").length === 3', 'три записи прежнего дневника после перезагрузки')]
  ] },

  /* напоминание о резервной копии (выбор владельца, 28 ноября 2026; ui/remind.ts) и две кнопки «Данных» (просьба владельца тем же днём):
     копии на устройстве не было — после «Завершить» над «Обзором» «Сохранить копию»; «Не сейчас» убирает его до следующей тренировки;
     сохранённая копия запоминает дату, и неделю напоминания нет; через семь дней без копии оно возвращается */
  { name: 'напоминание о резервной копии', data: 'seed', app: true, steps: [
    ['данные: две кнопки, копии ещё не было', go('profiles') + settle
      + expect('[...document.querySelectorAll("#backup-all, #import-backup")].map(b => b.textContent).join() === "Сохранить,Загрузить" && ![...document.querySelectorAll("#view button")].some(b => b.textContent.includes("CSV"))', 'в «Данных» только «Сохранить» и «Загрузить»')
      + expect('document.getElementById("backup-last").textContent === "Резервную копию на этом устройстве ещё не сохраняли."', 'видно, что копии ещё не было')],
    ...session('первая тренировка', 'День 2', 0, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')).slice(0, 3),
    ['первая тренировка: завершить', FINISH + settle + expect('location.hash === "#overview" && document.getElementById("backup-ask").textContent.startsWith("Резервной копии ещё нет")', 'после «Завершить» — напоминание о копии')],
    ['не сейчас', click('#backup-later') + settle + expect('!document.getElementById("backup-ask")', 'напоминание убрано')],
    ...session('вторая тренировка', 'День 3', 0, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')).slice(0, 3),
    ['вторая тренировка: завершить', FINISH + settle + expect('document.getElementById("backup-ask")', 'копии всё ещё нет — напоминание снова')],
    ['сохранить копию', click('#backup-now') + settle + 'const f = JSON.parse((await __t.look()).saved || "null");'
      + expect('f && JSON.parse(f.text).profiles.length === 2 && JSON.parse(f.text).app === true', 'сохранён файл со всеми профилями')
      + expect('!document.getElementById("backup-ask") && localStorage.getItem("td-backup") === __t.day(0)', 'напоминание ушло, дата копии запомнена')],
    ['данные: дата последней копии', go('profiles') + settle
      + expect('document.getElementById("backup-last").textContent.startsWith("Последняя резервная копия на этом устройстве — ")', 'в «Данных» — дата последней копии')],
    ...session('третья тренировка', 'День 1', 0, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')).slice(0, 3),
    ['третья тренировка: завершить', FINISH + settle + expect('location.hash === "#overview" && !document.getElementById("backup-ask")', 'копия сегодняшняя — напоминания нет')],
    ['копии семь дней', 'const [y, m, d] = localStorage.getItem("td-backup").split("-").map(Number); localStorage.setItem("td-backup", new Date(Date.UTC(y, m - 1, d - 7)).toISOString().slice(0, 10));'
      + go('profiles')],
    ...session('через неделю', 'День 2', 0, null, null, 'if (document.getElementById("memo-ok")) ' + click('#memo-ok')).slice(0, 3),
    ['через неделю: завершить', FINISH + settle + expect('document.getElementById("backup-ask").textContent.startsWith("Резервной копии не было с ")', 'семь дней без копии — напоминание вернулось')],
    ['после перезагрузки напоминания нет', RELOAD],
    ['данные после перезагрузки', go('profiles') + settle + expect('document.getElementById("backup-last").textContent.startsWith("Последняя резервная копия")', 'дата копии на месте')]
  ] },

  /* графики пальцем (просьба владельца, 3 декабря 2026: «если нажать на зону точки на графике, он её не выделяет»): нажатие выбирает точку или столбец
     под пальцем, ведение вбок — соседние, поднятый палец подсказку не прячет, нажатие мимо графика — прячет; мышью — как у эталона (chartpick.ts) */
  { name: 'прогресс: график пальцем', data: 'seed', app: true, steps: [
    ['прогресс: в «Дате» только дата', go('progress') + settle
      + expect('document.querySelectorAll("#ex-detail tbody tr").length > 0 && [...document.querySelectorAll("#ex-detail tbody td:first-child")].every(td => /^\\d{1,2} [а-я]+$/.test(td.textContent))', 'в столбце «Дата» истории упражнения — только дата, без дня программы')],
    ['палец на вторую точку графика', finger('#ex-detail svg rect[tabindex]', 'pointerdown', dot(1)) + settle
      + expect(crossOn(1) + ' && ' + TIP_ON, 'выбрана точка под пальцем: линия на ней, подсказка видна')],
    ['палец поднят — точка остаётся', finger('#ex-detail svg rect[tabindex]', 'pointerup', dot(1)) + finger('#ex-detail svg rect[tabindex]', 'pointerleave', dot(1)) + settle
      + expect(crossOn(1) + ' && ' + TIP_ON, 'подсказка второй точки осталась')],
    ['палец ведут вбок до четвёртой точки', finger('#ex-detail svg rect[tabindex]', 'pointermove', dot(3)) + settle
      + expect(crossOn(3) + ' && ' + TIP_ON, 'выбрана четвёртая точка')],
    ['нажатие мимо графика прячет подсказку', 'document.querySelector("#ex-detail h3").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", pointerId: 9, isPrimary: true }));' + settle
      + expect('document.querySelector("#ex-detail .tip").style.display === "none" && document.querySelector("#ex-detail svg line[visibility]").getAttribute("visibility") === "hidden"', 'подсказки и линии нет')],
    ['палец на столбец недели', finger('.chart svg g[tabindex]', 'pointerenter', '[0, 0]', 3) + finger('.chart svg g[tabindex]', 'pointerleave', '[0, 0]', 3) + settle
      + expect('(() => { const g = document.querySelectorAll(".chart svg g[tabindex]")[3], t = g.closest(".chart").querySelector(".tip"); return t.style.display === "block" && t.querySelector(".th").textContent.startsWith("Неделя " + g.getAttribute("aria-label").split(":")[0].slice(1)); })()', 'подсказка четвёртой недели видна и после того, как палец поднят')],
    ['мышь ушла со столбца — подсказки нет, как у эталона', point('.chart svg g[tabindex]', 'pointerleave', 3) + settle
      + expect('document.querySelectorAll(".chart svg g[tabindex]")[3].closest(".chart").querySelector(".tip").style.display === "none"', 'подсказка спрятана')]
  ] },

  /* «Журнал» от последней тренировки (просьба владельца, 3 декабря 2026): с днями «День N» и внутри недели тренировки от новых к старым — по дате тренировки,
     а не по порядку записи: у записи понедельника 3 ноября дату перенесли на субботу 8 ноября — она встаёт первой в своей неделе. В примерном журнале
     последняя неделя — понедельник 10 ноября, предпоследняя — понедельник, среда и пятница */
  { name: 'журнал: от последней тренировки', data: 'seed', app: true, steps: [
    ['журнал: новые сверху', go('journal') + settle + journal(24) + expect(newestFirst, 'недели и тренировки в каждой неделе — от последней к первой')
      + expect(weekTops + ' === "Понедельник, 10 ноября | Пятница, 7 ноября"', 'первая запись — последняя тренировка, в прошлой неделе первая — пятница')],
    ['правка: открыть запись 3 ноября', 'const card = [...document.querySelectorAll("#view .wo")].find(w => w.querySelector(".wo-h > .row > b").textContent === "Понедельник, 3 ноября"); [...card.querySelectorAll("button")].find(b => b.textContent.trim() === "Изменить").click();' + settle
      + expect('document.getElementById("wk-date").value === "2025-11-03"', 'открыта запись 3 ноября')],
    ['правка: дата — суббота 8 ноября', typeDay('#wk-date', -4) + settle + expect('document.getElementById("wk-date").value === "2025-11-08"', 'дата записи — 8 ноября')],
    ['правка: сохранить', press('Сохранить изменения') + OUT],
    ['журнал: запись встала по дате', go('journal') + settle + journal(24) + expect(newestFirst, 'порядок — по дате тренировки')
      + expect(weekTops + ' === "Понедельник, 10 ноября | Суббота, 8 ноября"', 'в прошлой неделе первая — суббота 8 ноября, а не пятница')],
    ['после перезагрузки то же', RELOAD],
    ['журнал после перезагрузки', go('journal') + settle + expect(newestFirst + ' && ' + weekTops + ' === "Понедельник, 10 ноября | Суббота, 8 ноября"', 'порядок тот же')]
  ] }
];
