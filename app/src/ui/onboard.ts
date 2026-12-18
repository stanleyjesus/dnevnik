/* Онбординг: первый вход в пустой профиль (решение владельца, 25 ноября 2026). В эталоне этого нет.
   Пока в профиле нет ни тренировок, ни программы, «Обзор» — не карточка «В дневнике пока пусто», а мастер на весь экран, без вкладок:
     0. Тур (просьбы владельца, 18 декабря 2026; tour.ts) — только в первом входе, без номера шага: пять карточек о том, зачем дневник,
        в конце — «Собрать программу» (шаг «Цель») и «Загрузить резервную копию»; своей программы и текста в первом входе нет;
     1. Старт — только в мастере новой программы: собрать программу, разложить свою по дням или вставить её текстом;
        текст дневник делит на дни и упражнения (core/paste.ts), названия сверяет со справочником, незнакомые атлет выбирает сам;
     2. Цель и дни — масса, сила или гибрид, у каждой цели строка, что она даёт (18 декабря 2026), с тем же уточняющим списком, что на «Программе»,
        дни недели (с 6 декабря 2026 вместо числа дней), время на тренировку (отдых между подходами дневник ставит упражнению сам); «Показать программу»;
     3. Программа — дни собранного черновика (тот же черновик и те же правки, что на «Программе», draft.ts); у упражнения, которое знает
        встроенный справочник, — «Как делать», тот же экран, что в идущей тренировке (howto.ts; просьба владельца, 1 декабря 2026);
        под днями — свёрнутое «Есть ограничения?»: что болит, стоп-упражнения, гиперэкстензия (care.ts), «Минимальный объём» и «Не тренировать»
        (до 18 декабря 2026 — отдельный шаг «Что беречь» и строки на шаге цели), и фигура с нагрузкой мышц за неделю (до того — на шаге «Программа готова»);
     4. Веса — последний шаг до «Принять программу»; ничего не обязательно, сверху «Не знаю — подберу на тренировке» (просьба владельца, 2 декабря 2026) — оно сразу принимает программу; на виду главные движения —
        силовая роль и самое тяжёлое упражнение каждой семьи оценки (mainIds), по ним дневник оценивает похожие со штангой и гантелями
        (core/rules.ts, kinMax); остальные упражнения программы и шаг веса снарядов (по умолчанию обычный) — свёрнутыми строками;
        что не названо и не оценено, подбирается на первой тренировке;
        вес тела и сколько раз подряд атлет подтягивается (решение владельца, 25 ноября 2026, пункт 3 разбора): старт подтягиваний — вес тела
        на столько повторов, а меньше нижней границы диапазона — вместо них встаёт первая замена на те же мышцы (вертикальная тяга) с пояснением;
     5. Памятка — только в первом входе.
   Программа принимается на последнем шаге, «Веса», — кнопкой «Принять программу» (просьбы владельца, 18 декабря 2026: шага «Программа готова» нет,
   с 1 декабря 2026 до этого «Принять» было на нём); в первом входе за ней — памятка и первая тренировка.
   До неё черновик шага «Программа» живёт в S.ui.prog и после этого шага не пересобирается: шаг «Веса» считает
   старт, диапазоны и роли упражнений по копии настройки с этим черновиком (look; putProgram в draft.ts — то, что запишет «Принять»), а замена
   упражнения с весом тела ложится в программу при «Принять» (held). Шаг веса снарядов, известные веса и вес тела сохраняются сразу: это знание
   о зале и об атлете, а не о программе; у упражнения, которое придёт в справочник вместе с программой, известный вес ждёт «Принять» в его описании.
   Расчёт тот же, что на вкладках: мастер только ведёт по шагам. Он идёт только с днями «День N» — с таблицей дней эталона
   (общие сценарии сверки с артефактом) пустой «Обзор» прежний. «Пропустить» возвращает прежний пустой «Обзор» до перезагрузки.
   Новая программа (просьба владельца, 28 ноября 2026): с днями «День N» блока сборки на «Программе» нет — кнопка «Собрать новую программу»
   открывает этот же мастер (kind 'new') прямо на вкладке «Программа», без вкладок. Шаги те же, без переноса записей из файла и без памятки
   (она и так встречает каждую тренировку); «Отмена» на любом шаге оставляет действующую программу, «Принять программу» на последнем шаге, «Веса»,
   принимает новую и открывает «Программу». Ушёл на другую вкладку — мастер ждёт на том же шаге. Сборка, замены и «Принять» — те же,
   что были в блоке: черновик общий (draft.ts).
   Таблицы мышц с «−» и «+» в мастере нет (выбор владельца, 28 ноября 2026): подходы мышцам ставит дневник */
import { $, C, h, toInt, toNum } from './dom.ts';
import { PT, S } from './state.ts';
import { dbErr, toast } from './toast.ts';
import { saveCfg } from './storage.ts';
import { D, go, render } from './render.ts';
import { acceptProgram, dayLoad, loadText, progDay, progSig } from './program.ts';
import { builtDay } from './builtday.ts';
import { bodyMap } from './bodymap.ts';   // фигура с нагрузкой мышц на последнем шаге (просьба владельца, 25 ноября 2026)   // у программы, которую собрал дневник, только «Заменить» (решение владельца, 25 ноября 2026)
import { careBox, muscleRows } from './care.ts';
import { memoCards } from './memo.ts';
import { carousel } from './carousel.ts';   // дни программы каруселью   // что беречь и дни подряд (решение владельца, 25 ноября 2026)
import { progDraft, progFocus, progLifts, putProgram } from './draft.ts';
import { goalOf, goalPicker, modeBudget, othersOf } from './goal.ts';
import { rulesBox } from './program.ts';
import { TIMES, timeHint, timeOf } from './fit.ts';
import { weekDays } from './platform.ts';
import { importBox, pickBackup } from './importer.ts';
import { tourView, TOUR_N } from './tour.ts';
import { DAY_COUNTS, useDays, WEEKDAYS, weekOf, weekPairs } from '../core/days.ts';
import { appRules, backEx, BASE_SETS, byPct, fixedStep, KIN, kinOf, stopOf, withBody } from '../core/rules.ts';
import { pasteDays, pasteMatch } from '../core/paste.ts';
import type { PasteDay } from '../core/paste.ts';
import type { Cfg, ExDef } from '../core/types.ts';
import type { Built, El, Kid, RawCfg, View } from './types.ts';

declare const __DEV__: boolean;

type Step = 'tour' | 'start' | 'goal' | 'paste' | 'prog' | 'weights' | 'memo';
/** Программа из текста: text — как вставлен, days — разбор, pick — что взять в строке «день-строка» (id, '' — не брать, NEW — новое упражнение),
    gear — снаряд нового упражнения, fill — разбор ещё не разложен в черновик */
interface Paste { text: string; days: PasteDay[] | null; pick: Record<string, string>; gear: Record<string, string>; fill: boolean }
/** Мастер открытого профиля: gen — поколение профиля (storage.ts, openProfile), path — собрать, своя или текстом, focus — режим сборки,
    fold — какие свёрнутые блоки шагов «Программа» и «Веса» открыты, took — программа принята в мастере (на шаге «Веса»);
    reps — сколько раз подряд атлет делает упражнение с весом тела, away — такие упражнения, которые пока заменены: id → чем (замена ложится в программу при «Принять»),
    day — какой день программы открыт в карусели шага «Программа» (с 0), card — какая карточка тура открыта (с 0) */
interface Onb { gen: number; kind: 'first' | 'new'; step: Step; path: 'build' | 'own' | 'paste'; focus: string; fold: Record<string, boolean>; took: boolean; done: boolean; paste: Paste; reps: Record<string, number>; away: Record<string, { to: string }>; day: number; card: number }
const NEW = '+new';
let O: Onb | null = null;
/* сколько дней было до того, как в мастере новой программы выбрали другое число: помнится до «Принять», и после «Отмены» тоже — число дней сохранено сразу */
let was: { gen: number; n: number } | null = null;
/* профили, где мастер пропустили: до перезагрузки страницы там прежний пустой «Обзор» */
const skipped = new Set<string>();

/* профиль пуст: ни одной тренировки с рабочими подходами, нет идущей тренировки и принятой программы — как у пустого «Обзора» */
const fresh = () => !skipped.has(S.profile) && !S.cfg.program && !(S.draft && S.draft.open) && !S.workouts.some(w => w.items.some(it => C.work(it).length));

/** Мастер на экране: идёт или должен начаться. Пока программа в нём не принята, он заканчивается сам, как только профиль перестал быть пустым (загружена копия) */
export function onbOn(): boolean {
  if (S.conn !== 'ready' || !S.canWrite || weekDays() || !appRules()) return false;
  if (O && O.gen === S.gen && O.kind === 'new') return !O.done ? false : fresh();   // мастер новой программы идёт на «Программе»
  if (O && O.gen === S.gen) {
    if (!O.done && !O.took && !fresh()) O.done = true;
    return !O.done;
  }
  return fresh();
}
/* первый вход начинается с тура (tour.ts), новая программа — с выбора, как собрать */
const blank = (kind: Onb['kind'], focus: string): Onb => ({ gen: S.gen, kind, step: kind === 'first' ? 'tour' : 'start', path: 'build', focus, fold: {}, took: false, done: false, paste: { text: '', days: null, pick: {}, gear: {}, fill: false }, reps: {}, away: {}, day: 0, card: 0 });
/** Пустой «Обзор» после «Пропустить»: «Собрать программу» ведёт сразу к шагу «Цель» — тур атлет уже видел, «Назад» вернёт к его последней карточке */
export function onbAgain() { skipped.delete(S.profile); shown = ''; O = Object.assign(blank('first', 'even'), { step: 'goal' as Step, card: TOUR_N - 1 }); render(); }
/** Удалён последний профиль — дневник как в первый раз (profdel.ts, просьба владельца 18 декабря 2026): мастер забывает всё — где его пропускали,
    идущий мастер, число дней до новой программы и шаг на экране; первый вход снова начинается с тура */
export function onbForget() { skipped.clear(); O = null; was = null; shown = ''; tourAt = -1; }
/** Мастер новой программы на «Программе»: идёт, пока его не закончили и не отменили */
export function newOn(): boolean {
  return !!O && O.gen === S.gen && O.kind === 'new' && !O.done && S.conn === 'ready' && S.canWrite && !weekDays() && appRules();
}
/** «Собрать новую программу» на «Программе»: мастер начинается с режима, по которому собрана действующая программа */
export function onbNew() {
  const cfg = D.cfg, cur = C.currentSlots(D.W, cfg);
  shown = ''; S.ui.prog = null;
  O = blank('new', progFocus(cfg.program, progLifts(cfg), C.SLOTS.every(sl => !cur[sl.id].length)));
  render();
}
/* ушли с «Программы» после «Принять» — мастер новой программы закончен; до «Принять» (а оно — на шаге «Веса») он ждёт: вернувшись, атлет продолжает с того же шага */
addEventListener('hashchange', () => { if (O && O.kind === 'new' && O.took && location.hash !== '#program') { O.done = true; S.ui.prog = null; } });
/* (только при разработке) сценарии сверки экранов читают у черновика мастера то, чего на шаге «Программа» нет (выбор владельца, 28 ноября 2026):
   название, лимит недели, подходы в неделю у черновика и сейчас, правки и заметки сборки — у эталона и с таблицей дней эталона это видно в блоке «Новая программа» */
if (__DEV__) (window as unknown as { __dnevnikProg: unknown }).__dnevnikProg = () => {
  const st = S.ui.prog, pr = st && st.draft;
  if (!st || !pr) return null;
  const cfg = D.cfg, cur = C.currentSlots(D.W, cfg), empty = C.SLOTS.every(sl => !cur[sl.id].length);
  const total = (t: typeof pr.after) => C.SLOTS.reduce((a, sl) => a + t.load[sl.id], 0);
  return { name: pr.name, cap: st.focus === 'manual' ? cfg.caps.week : st.budget, sets: Math.round(total(pr.after) * 2) / 2,
    now: empty && !pr.away ? '' : dayLoad(total(pr.before) + (pr.away || 0)), notes: pr.notes.map(n => n.t),
    hand: (pr.hand || []).map(x => x.m + ': ' + x.t).join('\n'), why: (pr.hand || []).map(x => x.m + ': ' + x.t).concat(pr.notes.map(n => n.t + ' ' + n.x)).join('\n') };
};

/** Что возьмёт дневник для первой тренировки упражнения без журнала: строка под полями известных весов (здесь и в «Настройке»).
    Читает свежую настройку, поэтому строка следует за вводом без перерисовки страницы */
export function startLine(id: string, c: Cfg = S.cfg) {   // мастер до «Принять» передаёт настройку с черновиком программы (look)
  const s = C.startOf(D.W, c, id);
  if (!s) return 'вес подберёшь на первой тренировке';
  const by = s.src === 'est' && s.of ? 'оценка по «' + C.exName(c, s.of) + '»' : '', w = (by ? '≈ ' : '') + C.fmt(s.w) + ' кг';
  /* (в эталоне нет) схема тяжёлого дня по шагу веса (2 декабря 2026; core/rules.ts, schemePlan): top set — тяжёлый подход и лёгкие, двойная прогрессия — диапазон */
  const p = appRules() && byPct(c, id) ? C.planCycle(D.W, c, id, null) : null;
  if (p && p.scheme === 'top') return 'старт: ' + w + ' — ' + p.pct + '% от максимума ' + C.fmt(p.tm, 1) + ', 1 × ' + p.reps + ', потом ' + (p.sets - 1) + ' × ' + p.backReps + ' по ' + C.fmt(p.back!) + ' кг' + (by ? ' — ' + by : '');
  if (p && p.scheme === 'dp') return 'старт: ' + w + ' на ' + p.range![0] + '–' + p.range![1] + ' повторов (от максимума ' + C.fmt(p.tm, 1) + ')' + (by ? ' — ' + by : '');
  if (s.pct) return 'старт: ' + w + ' — ' + s.pct + '% от максимума ' + C.fmt(s.tm, 1) + ', ' + C.waveOf(c, id).sets(s.reps!) + ' × ' + s.reps + (by ? ' — ' + by : '');
  return 'старт: ' + w + ' на ' + C.rangeOf(D.W, c, id).join('–') + ' повторов' + (by ? ' — ' + by : s.src === 'work' ? '' : ' (от максимума ' + C.fmt(C.knownMax(c, id), 1) + ')');
}

const seq = (o: Onb): Step[] => (o.path === 'own' ? ['start', 'prog', 'weights', 'memo'] as Step[] : o.path === 'paste' ? ['start', 'paste', 'prog', 'weights', 'memo'] as Step[] : ['start', 'goal', 'prog', 'weights', 'memo'] as Step[]).filter(x => x === 'memo' ? o.kind === 'first' : x !== 'start' || o.kind === 'new');   // у новой программы памятки нет: она встречает каждую тренировку; в первом входе вместо старта — тур, у него нет номера шага
const to = (step: Step) => { O!.step = step; O!.day = 0; render(); };   // на шаг «Программа» мастер приходит к первому дню
function skip() { skipped.add(S.profile); O!.done = true; render(); }
/* новая программа: «Отмена» — действующая программа остаётся */
function cancel() { O!.done = true; S.ui.prog = null; render(); }
/* мастер закончен: дальше — обычные вкладки */
function finish(view: string) { O!.done = true; S.ui.plan = null; go(view); }
/* шаг мастера: номер, заголовок, пояснение в одну-две строки, содержимое и кнопки внизу */
let shown = '';   // шаг, который на экране: появление шага (data-enter) — только при переходе на него, а не при каждой перерисовке внутри шага
function frame(title: string, text: string | null, body: Kid[], back: (() => void) | null, next: Kid) {
  const o = O!, all = seq(o), n = all.indexOf(o.step) + 1, enter = shown !== o.step;
  shown = o.step;
  /* программа принимается только на последнем шаге, «Веса» (просьбы владельца, 1 и 18 декабря 2026): до него на любом шаге — «Отмена» или «Пропустить»,
     в первом входе после него — памятка с «В дневник» */
  const end = o.kind === 'new' ? h('button', { type: 'button', class: 'btn ghost sm', id: 'onb-cancel', onclick: cancel }, 'Отмена')
    : o.took ? h('button', { type: 'button', class: 'btn ghost sm', id: 'onb-end', onclick: () => finish('overview') }, 'В дневник')
    : h('button', { type: 'button', class: 'btn ghost sm', id: 'onb-skip', onclick: skip }, 'Пропустить');
  /* полоса шагов и «Готово на N%» сверху, «Назад» и «Дальше» — внизу за чертой (новый дизайн, 26 ноября 2026) */
  return h('section', { class: 'card', id: 'onb', 'data-step': o.step, 'data-path': o.path, 'data-enter': enter ? '' : null, style: 'max-width:760px;margin:0 auto;width:100%' },
    h('div', { class: 'onb-steps', 'aria-hidden': 'true' }, all.map((_, i) => h('i', { class: i < n - 1 ? 'on' : i === n - 1 ? 'on now' : null }))),
    h('div', { class: 'onb-top' }, h('span', null, h('b', null, 'Готово на ' + Math.round(n / all.length * 100) + '%')), end),
    h('div', { class: 'sec-h' }, h('div', null, h('div', { class: 'eyebrow', id: 'onb-n' }, 'Шаг ' + n + ' из ' + all.length), h('h2', null, title))),
    text ? h('p', { class: 'note', style: 'margin-bottom:12px' }, text) : null,
    body,
    h('div', { class: 'row onb-foot', style: 'margin-top:16px;justify-content:space-between' },
      back ? h('button', { type: 'button', class: 'btn', id: 'onb-back', onclick: back }, 'Назад') : h('span'), next));
}
/* черновик программы: тот же, что на «Программе»; режим берётся из мастера, пока на «Программе» его не выбрали */
function draft() {
  const cfg = D.cfg, o = O!;
  /* «Остальные базовые» в «Гибриде» — всегда как подсобка, мастер о них не спрашивает (просьба владельца, 6 декабря 2026): и у новой программы,
     даже если действующая принята с «Растут как раньше» — та идёт, как принята, пока её не заменят */
  if (!S.ui.prog) S.ui.prog = { focus: o.focus, others: othersOf(null), budget: modeBudget(o.focus, cfg.caps.week), draft: null, key: '', daysWas: o.kind === 'new' && was && was.gen === S.gen ? was.n : undefined };
  const cur = C.currentSlots(D.W, cfg), empty = C.SLOTS.every(sl => !cur[sl.id].length);
  const d = progDraft(cfg, cur, empty, progLifts(cfg), '');
  o.focus = d.st.focus;
  if (o.path === 'paste' && o.paste.fill) { o.paste.fill = false; fillDraft(d.pr); d.st.edited = true; return progDraft(cfg, cur, empty, progLifts(cfg), ''); }
  return d;
}
/* программа из текста — в дни черновика «Вручную»: упражнения по порядку, подходы из текста (без них — три), новые упражнения — в справочник при «Принять» */
function fillDraft(pr: ReturnType<typeof progDraft>['pr']) {
  const P = O!.paste, stamp = Date.now().toString(36);
  let k = 0;
  C.SLOTS.forEach((sl, d) => {
    const day = (P.days || [])[d], list: { ex: string; n: number; isNew: boolean }[] = [];
    if (day) day.items.forEach((it, i) => {
      let id = P.pick[d + '-' + i] || '';
      if (id === NEW) {
        const g = C.guessEx(it.name);
        if (!g) return;
        const def: ExDef = Object.assign({ n: it.name.slice(0, 60) }, g);
        if (P.gear[d + '-' + i] && P.gear[d + '-' + i] !== C.NO_GEAR) def.gear = P.gear[d + '-' + i];
        if (it.w && it.lo) { def.work = it.w; def.workR = it.lo; }
        id = 'x_' + stamp + '_' + k++;
        pr.create[id] = def; pr.cfg.ex[id] = C.placed(pr.cfg, def);
      }
      if (!id || !pr.cfg.ex[id] || list.some(e => e.ex === id)) return;
      list.push({ ex: id, n: Math.max(1, Math.min(6, it.n || 3)), isNew: true });
    });
    pr.slots[sl.id] = list;
  });
  pr.after = C.progTally(pr.cfg, pr.slots);
}
const total = (load: Record<string, number>) => C.SLOTS.reduce((a, sl) => a + load[sl.id], 0);
/* дни недели вместо числа дней (просьба владельца, 6 декабря 2026): атлет отмечает, в какие дни тренируется, — от двух до четырёх.
   Из отмеченных — число дней программы и дни подряд (core/days.ts, weekPairs; просьба владельца тем же днём): при двух днях подряд «Масса» — сплит
   (core/rules.ts, splitOn), при трёх — правило «Дни подряд»: в двух соседних днях мышцы делятся, третий день — всё тело. При четырёх днях «Масса» — сплит
   и так, а у «Силы» и «Гибрида» в днях подряд не делятся только ноги (выбор владельца «Ноги не подряд», 6 декабря 2026; core/rules.ts, legsOnly).
   Строки «Дни подряд» в мастере нет. Сохраняется сразу, как и раньше число дней */
const daysRow = () => {
  const cur = weekOf(S.cfgRaw, C.SLOTS.length);
  const flip = async (d: number) => {
    const next = cur.includes(d) ? cur.filter(x => x !== d) : cur.concat(d).sort((a, b) => a - b), n = next.length, pairs = weekPairs(next);
    if (n < DAY_COUNTS[0]) { toast('Нужно хотя бы два дня в неделю'); return; }
    if (n > DAY_COUNTS[DAY_COUNTS.length - 1]) { toast('Не больше четырёх дней в неделю: сначала сними другой день'); return; }
    const more = n !== C.SLOTS.length;
    if (more && O!.kind === 'new' && !(was && was.gen === S.gen)) was = { gen: S.gen, n: C.SLOTS.length };   // новая программа: «Вернуть прежнюю» вернёт и число дней, как на «Программе»
    if (more && S.ui.prog && O!.kind === 'new') S.ui.prog.daysWas = was!.n;
    if (!(await saveCfg(raw => { raw.week = next; if (n === 3) delete raw.days; else raw.days = n; if (pairs.length) raw.pairs = pairs; else delete raw.pairs; }))) return;
    if (more) { useDays(n, false); if (S.ui.prog) S.ui.prog.draft = null; if (O!.path === 'paste') O!.paste.fill = true; }
    else if (S.ui.prog && S.ui.prog.focus !== 'manual') S.ui.prog.draft = null;   // дни подряд меняют сборку; свою программу атлет раскладывает сам — её черновик остаётся
    S.ui.plan = null; render(true);
  };
  return h('div', { class: 'pf', id: 'pw' }, h('span', null, 'Дни недели'), h('div', { class: 'picks', role: 'group', 'aria-label': 'Дни тренировок' },
    WEEKDAYS.map((t, i) => h('button', { type: 'button', class: 'btn sm', id: 'pw-' + (i + 1), 'aria-pressed': String(cur.includes(i + 1)), onclick: () => flip(i + 1) }, t))));
};

/* собрать программу: с тура первого входа и со старта новой программы */
const build = () => { O!.path = 'build'; if (O!.focus === 'manual') O!.focus = 'even'; S.ui.prog = null; to('goal'); };
/* старт — только в мастере новой программы: записи уже есть, переноса из файла здесь нет — он на вкладке «Профили» → «Данные».
   Первый вход начинается с тура (просьбы владельца, 18 декабря 2026): в конце — «Собрать программу» и «Загрузить резервную копию»; до того (2 декабря 2026)
   там было три пункта — собрать, своя, загрузить. Своя программа и программа текстом — здесь */
function vStart(): View {
  const opt = (id: string, title: string, text: string, act: () => void) => h('button', { type: 'button', class: 'ex-card', id, onclick: act }, h('span', { class: 'nm' }, title), h('span', { class: 'sub' }, text));
  return [frame('Новая программа', 'Текущая действует, пока не примешь новую.', [
    h('div', { class: 'stack', style: 'gap:8px' },
      opt('onb-build', 'Собрать программу', 'Под твою цель и время.', build),
      opt('onb-own', 'Своя программа', 'Свои упражнения по дням, начиная с текущих.', () => { O!.path = 'own'; O!.focus = 'manual'; S.ui.prog = null; to('prog'); }),
      opt('onb-paste', 'Вставить программу текстом', 'Из заметок — дневник разложит сам.', () => { O!.path = 'paste'; O!.focus = 'manual'; to('paste'); }))], null, h('span'))];
}
/* тур первого входа (tour.ts): карточка появляется справа, когда листают вперёд, и слева — назад или с шага «Цель» */
let tourAt = -1;
function vTour(): View {
  const o = O!, dir = shown !== 'tour' ? (shown ? 'back' : 'next') : o.card === tourAt ? null : o.card > tourAt ? 'next' : 'back';
  shown = 'tour'; tourAt = o.card;
  return [tourView(o.card, { card: n => { o.card = n; render(); }, build, upload: pickBackup }, importBox(), dir)];
}

const EXAMPLE = 'День 1\nЖим лежа 4×6–8 80 кг\nТяга верхнего блока 3×10\nМахи гантелями в стороны 3×12\n\nДень 2\nПриседания со штангой 4×6–8\nРумынская тяга 3×8\nСгибания ног лежа 3×12';
function vPaste(): View {
  const cfg = D.cfg, P = O!.paste;
  const ids = Object.keys(cfg.ex).filter(id => cfg.ex[id].mode !== 'light').sort((a, b) => C.exName(cfg, a).localeCompare(C.exName(cfg, b), 'ru'));
  const parse = () => {
    const el = $('onb-text') as HTMLTextAreaElement | null, text = el ? el.value : P.text, days = pasteDays(text);
    P.text = text;
    if (!days.length) { P.days = null; toast('Не нашёл упражнений: по одному в строке, дни — «День 1», «День 2»'); render(true); return; }
    P.days = days; P.pick = {}; P.gear = {};
    days.forEach((d, n) => d.items.forEach((it, i) => { const id = pasteMatch(cfg, it.name); P.pick[n + '-' + i] = id || ''; P.gear[n + '-' + i] = C.gearGuess(it.name) || C.gearList(cfg)[0].id; }));   // «без снаряда» нет (просьба владельца, 6 декабря 2026): не угадан по названию — первый снаряд списка, его видно в выборе
    render(true);
  };
  const days = P.days ? P.days.slice(0, 4) : null;
  const chosen = days ? days.some((d, n) => d.items.some((_, i) => !!P.pick[n + '-' + i])) : false;
  const sets = (it: PasteDay['items'][number]) => (it.n || 3) + (it.lo ? ' × ' + it.lo + (it.hi ? '–' + it.hi : '') : ' подх.') + (it.w ? ' · ' + C.fmt(it.w) + ' кг' : '');
  const row = (n: number, it: PasteDay['items'][number], i: number) => {
    const key = n + '-' + i, v = P.pick[key] || '', known = !!C.guessEx(it.name);
    return h('div', { class: 'stack', style: 'gap:4px;padding:6px 0' },
      h('div', { class: 'sub' }, it.line, !v ? h('span', { class: 'tag', style: 'margin-left:6px' }, 'выбери') : null),
      h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:8px' },
        h('select', { id: 'onb-pick-' + key, class: 'grow', style: 'min-width:0', 'aria-label': 'Упражнение: ' + it.line, onchange: e => { P.pick[key] = e.target.value; render(true); } },
          h('option', { value: '', selected: !v, text: '— не брать —' }),
          known ? h('option', { value: NEW, selected: v === NEW, text: 'Новое: ' + it.name }) : null,
          ids.map(id => h('option', { value: id, selected: v === id, text: C.exName(cfg, id) }))),
        h('span', { class: 'sub', style: 'white-space:nowrap' }, sets(it))),
      v === NEW ? h('label', { class: 'f' }, h('span', null, 'Снаряд'), h('select', { id: 'onb-gear-' + key, onchange: e => { P.gear[key] = e.target.value; } },
        C.gearList(cfg).map(g => h('option', { value: g.id, selected: P.gear[key] === g.id, text: g.n })))) : null);
  };
  const next = async () => {
    const n = Math.max(2, Math.min(4, days!.length));
    if (n !== C.SLOTS.length) { if (!(await saveCfg(raw => { if (n === 3) delete raw.days; else raw.days = n; }))) return; useDays(n, false); }
    /* вес из текста — рабочий вес с повторами, если своего у упражнения ещё нет; его видно и можно поправить в шаге «Веса» */
    const named = days!.flatMap((d, k) => d.items.map((it, i) => ({ it, id: P.pick[k + '-' + i] }))).filter(x => x.id && x.id !== NEW && x.it.w && x.it.lo && !(+S.cfg.ex[x.id].work! > 0) && !(+S.cfg.ex[x.id].max! > 0));
    if (named.length && !(await saveCfg(raw => { for (const x of named) if (raw.ex[x.id] && !raw.ex[x.id].work) { raw.ex[x.id].work = x.it.w; raw.ex[x.id].workR = x.it.lo; } }))) return;
    S.ui.prog = null; S.ui.plan = null; P.fill = true; to('prog');
  };
  return [frame('Программа текстом', 'Дни — строками «День 1», «День 2», под ними упражнения по одному в строке.', [
    h('textarea', { id: 'onb-text', rows: 9, placeholder: EXAMPLE, 'aria-label': 'Программа текстом', oninput: e => { P.text = e.target.value; } }, P.text),
    h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { type: 'button', class: 'btn', id: 'onb-parse', onclick: parse }, 'Разобрать')),
    days ? h('div', { id: 'onb-parsed', style: 'margin-top:12px' },
      h('p', { class: 'sub', style: 'margin-bottom:8px' }, 'Дней: ' + P.days!.length + '.' + (P.days!.length > 4 ? ' Возьмутся первые четыре.' : P.days!.length < 2 ? ' Второй заполнишь дальше.' : '') + ' Незнакомое выбери из списка.'),
      days.map((d, n) => h('div', { style: 'margin-bottom:10px' }, h('b', null, 'День ' + (n + 1) + (d.name ? ' · ' + d.name : '')), d.items.map((it, i) => row(n, it, i))))) : null],
    () => to('start'), h('button', { type: 'button', class: 'btn primary', id: 'onb-next', disabled: !chosen, onclick: next }, 'Дальше'))];
}

/* за выбранное время не уложиться даже с самым малым лимитом недели — та же подсказка, что была под выбором времени на «Программе» */
const fitNote = (d: ReturnType<typeof draft>) => d.fit && !d.fit.fits ? h('p', { class: 'sub', id: 'pt-note', role: 'status', style: 'margin:-4px 0 12px' }, 'За ' + C.fmtDur(d.time) + ' не уложиться: даже ' + d.fit.budget + ' подходов в неделю — это тренировка ≈ ' + C.fmtDur(d.fit.min) + '. Выбери больше времени или больше дней в неделю.') : null;

/* подсказка под выбором времени (просьба владельца, 3 декабря 2026): кому какое время подходит (fit.ts, timeHint); у «не ограничено» —
   самая долгая тренировка черновика, та же оценка, что в заголовке дня на следующем шаге. Выбор и сборку подсказка не меняет */
function timeNote(d: ReturnType<typeof draft>, time: number) {
  const mins = C.SLOTS.filter(sl => d.pr.slots[sl.id].length).map(sl => C.estMinutes(d.pr.cfg, d.pr.slots[sl.id], D.cfg.rest));
  const text = time ? timeHint(time) : mins.length ? 'Если время не важно: тренировки до ' + C.fmtDur(Math.max(...mins)) : '';
  return text ? h('p', { class: 'sub', id: 'pt-hint', style: 'margin:-6px 0 14px' }, text) : null;
}

function vGoal(): View {
  const cfg = D.cfg, d = draft(), st = d.st, time = timeOf(S.cfgRaw), now = O!.kind === 'new';   // новая программа: и то, что было в блоке сборки на «Программе»
  return [frame('Цель и дни', null, [
    h('div', { class: 'row', style: 'align-items:flex-end;margin-bottom:10px' },
      goalPicker(st, cfg, progLifts(cfg), d.pick, true),
      /* «Гибрид»: базовых больше, чем дней, — каким жертвовать (решение владельца, 23 ноября 2026). Раньше это было в блоке сборки на «Программе» (просьба владельца, 28 ноября 2026).
         Выбора «Остальные базовые» в мастере нет (просьба владельца, 6 декабря 2026): они всегда как подсобка (draft) */
      (now ? d.pr.dropped : []).map((x, i) => h('label', { class: 'f' }, h('span', null, 'Без базового'), h('select', { id: 'pd-drop' + (i ? '-' + i : ''), onchange: e => {
        const v = e.target.value, next = d.pr.dropped.slice(), j = next.indexOf(v);
        if (j >= 0) next[j] = next[i];
        next[i] = v; st.drop = next; st.draft = null; render(true);
      } }, d.pr.dropFrom.map(id => h('option', { value: id, selected: id === x, text: C.exName(cfg, id) }))))),
      daysRow(),
      h('label', { class: 'f' }, h('span', null, 'Время на тренировку'), h('select', { id: 'pt', onchange: async e => { const v = +e.target.value; await saveCfg(raw => { if (v) raw.time = v; else delete raw.time; }); if (!v) { st.budget = modeBudget(st.focus, cfg.caps.week); delete st.keep; } st.draft = null; render(true); } },
        [0].concat(TIMES.includes(time) || !time ? TIMES : TIMES.concat(time).sort((a, b) => a - b)).map(v => h('option', { value: v, selected: v === time, text: v ? 'до ' + C.fmtDur(v) : 'не ограничено' }))))),
    timeNote(d, time),                                                 // кому какое время подходит (просьба владельца, 3 декабря 2026)
    /* «Минимальный объём» и «Не тренировать» с 18 декабря 2026 — на шаге «Программа», в «Есть ограничения?» (до того — здесь, под приоритетом; выбор владельца, 29 ноября 2026) */
    now ? fitNote(d) : null],
    () => { if (O!.kind === 'first') { O!.card = TOUR_N - 1; to('tour'); } else to('start'); }, h('button', { type: 'button', class: 'btn primary', id: 'onb-next', onclick: () => to('prog') }, 'Показать программу'))];
}

/* дни программы — карусель (carousel.ts); открытый день хранится в мастере (O.day) */
function dayCarousel(days: HTMLElement[]): Kid[] {
  return carousel(days, O!, { id: 'onb-days', dot: i => 'onb-dot-' + C.SLOTS[i].id, lab: i => C.SLOTS[i].n, aria: 'Дни программы' });
}

/* строка под заголовком шага «Программа» (примерка, 18 декабря 2026): цель, дни недели и подходы в неделю — «Масса · Пн, Ср, Пт · 74 подхода в неделю» */
function progLine(pr: Built, own: boolean) {
  const days = weekOf(S.cfgRaw, C.SLOTS.length).map(d => WEEKDAYS[d - 1]).join(', '), sets = total(pr.after.load);
  return [own ? '' : GOAL_WORD[goalOf(O!.focus)] || '', days, sets ? loadText(sets) + ' в неделю' : ''].filter(Boolean).join(' · ');
}
const GOAL_WORD: Partial<Record<ReturnType<typeof goalOf>, string>> = { mass: 'Масса', force: 'Сила', mix: 'Гибрид' };
/* под фигурой — сколько мышц программы в рабочей зоне (примерка, 18 декабря 2026: польза программы видна до «Принять»). Считается, а не обещается:
   мышцы вне расчёта и «Не тренировать» не в счёт, у «Минимального объёма» и под «Силой» мышцы бывают ниже зоны — так и написано числом */
function zoneLine(cfg: Cfg, pv: Record<string, number>) {
  const ms = C.MUSCLES.filter(m => !cfg.ignore[m.id]), n = ms.filter(m => C.zone(pv[m.id] || 0, cfg.zones) === 'opt').length, z = cfg.zones;
  if (!ms.length || !n) return null;
  return h('p', { class: 'sub', id: 'onb-zone', style: 'margin:4px 0 8px' }, 'Рабочая зона — ' + z.opt + '–\u2060' + z.high + ' подходов на мышцу в неделю: '
    + (n === ms.length ? 'в ней все ' + n + ' ' + C.plural(n, ['мышца', 'мышцы', 'мышц']) + ' программы.' : 'в ней ' + n + ' ' + C.plural(n, ['мышца', 'мышцы', 'мышц']) + ' из ' + ms.length + '.'));
}
function vProg(): View {
  const o = O!, d = draft(), pr = d.pr, P = D.cfg.program, own = o.path !== 'build', now = o.kind === 'new';
  /* программа принимается на последнем шаге, «Веса» (просьбы владельца, 1 и 18 декабря 2026); дальше — пока есть что принять: дни не пусты, или действует прежняя */
  const next = h('button', { type: 'button', class: 'btn primary', id: 'onb-next', disabled: !d.changed && !P, onclick: () => to('weights') }, 'Дальше');
  /* «Есть ограничения?» (примерка, 18 декабря 2026): что болит, стоп-упражнения и гиперэкстензия (careBox) и у программы, которую собирает дневник,
     «Минимальный объём» и «Не тренировать» (muscleRows) — свёрнуто: большинству отмечать нечего. До 18 декабря 2026 — шаг «Что беречь» и строки на шаге цели */
  const limits = h('details', { class: 'onb-box gear-box onb-fold', id: 'onb-fold-limits', style: 'margin-top:12px', open: !!o.fold.limits, ontoggle: e => { o.fold.limits = e.target.open; } },
    h('summary', null, h('span', { class: 'onb-sum' }, h('b', null, 'Есть ограничения?'), h('span', { class: 'sub' }, own ? 'Что болит, чего не делаешь' : 'Что болит, чего не делаешь, какие мышцы не качать'))),
    careBox(false, !own),                                              // выключатель гиперэкстензии — у программы, которую собирает дневник (с 3 декабря 2026 — включена по умолчанию)
    own ? null : muscleRows(),
    own ? null : h('p', { class: 'sub', style: 'margin:8px 0 0' }, 'Меняешь — программа выше пересобирается сразу.'));
  const sets = total(pr.after.load);
  return [frame('Твоя программа', progLine(pr, own), [
    /* у своей программы дни недели — здесь; строки «Дни подряд» у программы, которую собрал дневник, с 6 декабря 2026 нет (daysRow) */
    own ? h('div', { class: 'row', style: 'align-items:flex-end;margin-bottom:10px' }, daysRow()) : null,
    now && !own ? fitNote(d) : null,
    /* у упражнения — «Как делать» (просьба владельца, 1 декабря 2026): понять, что за упражнение, пока выбираешь замену */
    dayCarousel(C.SLOTS.map(sl => own ? progDay(pr.cfg, sl, pr.slots[sl.id], pr.after.load[sl.id], null, d.edit, null, true) : builtDay(pr.cfg, sl, pr.slots[sl.id], pr.after.load[sl.id], d.edit, true))),
    /* новая программа (просьба владельца, 28 ноября 2026): из блока под днями черновика — только нарушения лимитов; таблицы мышц с «−» и «+»,
       счётчика свободных подходов и заметок сборки нет (выбор владельца тем же днём) */
    now ? rulesBox(C.ruleBreaks(pr.cfg, pr.after)) : null,
    limits,
    /* фигура с нагрузкой мышц за неделю — под днями (до 18 декабря 2026 — на шаге «Программа готова»; просьба владельца, 25 ноября 2026) */
    sets ? h('div', { id: 'onb-body-map', style: 'margin-top:14px' }, h('div', { class: 'eyebrow', style: 'margin-bottom:4px' }, 'Нагрузка мышц за неделю: ' + loadText(sets)),
      zoneLine(pr.cfg, pr.after.pv), bodyMap(pr.after.pv, { z: pr.cfg.zones, ignore: pr.cfg.ignore, sel: null, pick: null })) : null],
    () => to(o.path === 'own' ? 'start' : o.path === 'paste' ? 'paste' : 'goal'), next)];
}

/* Программа, которую примет «Принять программу» на шаге «Веса» (просьбы владельца, 1 и 18 декабря 2026): черновик шага «Программа» —
   после него черновик не пересобирается, правки и замены атлета на месте, — и замены упражнений с весом тела с шага «Веса»:
   упражнение меняется в днях на первую замену с теми же подходами, а где замена уже стоит, подходы прибавляются к ней */
function held(): Built {
  const pr = (S.ui.prog && S.ui.prog.draft) || draft().pr, away = Object.entries(O!.away);
  if (!away.length) return pr;
  const slots = C.clone(pr.slots);
  for (const [id, a] of away) for (const sl of Object.keys(slots)) {
    const L = slots[sl], i = L.findIndex(e => e.ex === id), j = L.findIndex(e => e.ex === a.to);
    if (i < 0) continue;
    const n = +L[i].n! || BASE_SETS;                                    // подтягивания в «Массе» — базовое на двойной прогрессии, без числа подходов (rules.ts, BASE_SETS)
    if (j >= 0) { L[j] = Object.assign({}, L[j], { n: (+L[j].n! || 0) + n }); L.splice(i, 1); } else L[i] = Object.assign({}, L[i], { ex: a.to, n });
  }
  return Object.assign({}, pr, { slots });
}
/* настройка, какой её сделает «Принять программу»: по ней шаг «Веса» считает старт, диапазоны и роли упражнений (базовое в силовой роли) */
function look(fin: Built): Cfg {
  const raw = C.clone(S.cfgRaw || {}) as RawCfg;
  if (!raw.ex) raw.ex = {};
  putProgram(raw, Object.assign({}, fin, { create: C.clone(fin.create) }), null);   // putProgram кладёт описания новых упражнений в настройку как есть и ставит им цель: черновик не трогаем
  return Object.assign(C.mergeCfg(raw), { start: D.cfg.start });
}
/* программа, как её примут: упражнения, которым нужен вес, по порядку дней — без лёгких и средних дней (их вес — доля максимума тяжёлого)
   и без гиперэкстензии: она без веса (core/rules.ts, backEx) */
function progIds(cfg: Cfg) {
  const cur = C.currentSlots(D.W, cfg);
  return [...new Set(C.SLOTS.flatMap(sl => cur[sl.id].map(e => e.ex)))].filter(id => cfg.ex[id] && cfg.ex[id].mode !== 'light' && !backEx(cfg, id));
}
/* известный вес и повторы упражнения: в настройку профиля сразу; у упражнения, которое придёт в справочник вместе с программой, — в его описание,
   его запишет «Принять» */
async function putEx(id: string, mut: (e: ExDef) => void) {
  if (S.cfgRaw && S.cfgRaw.ex && S.cfgRaw.ex[id]) return saveCfg(r => { const e = r.ex[id]; if (e) mut(e); });
  const pr = S.ui.prog && S.ui.prog.draft;
  if (!pr || !pr.create[id]) return false;
  mut(pr.create[id]);
  return true;
}
/* Главные движения шага «Веса» (просьба владельца, 2 декабря 2026): длинный список полей отпугивал до первой тренировки, поэтому на виду — только то,
   что атлет скорее знает и что больше всего даёт дневнику: упражнения в силовой роли (их вес — процент от максимума) и по одному на каждую семью
   оценки (core/rules.ts, KIN) — самое тяжёлое в семье из справочника: жим лежа, приседания, становая, тяга штанги, бицепс со штангой. По нему дневник
   оценивает похожие упражнения программы (kinMax), даже когда самого его в программе нет. Не больше четырёх: сначала силовая роль, потом семьи,
   где оценивать больше. Остальные упражнения — свёрнутым списком. Доли и правила оценки прежние (docs/03, раздел 15.6) — меняется только, какие поля на виду */
const MAIN_MAX = 4;
/** need — упражнения программы без журнала, которым нужен вес; logged — есть ли упражнение в журнале. Порядок — как на экране */
export function mainIds(cfg: Cfg, need: string[], logged: (id: string) => boolean): string[] {
  const stop = stopOf(cfg), out = need.filter(id => byPct(cfg, id));
  const count = new Map<string, number>();
  for (const id of need) { const k = kinOf(cfg, id); if (k) count.set(k.fam, (count.get(k.fam) || 0) + 1); }
  const fams = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || Object.keys(KIN).indexOf(a) - Object.keys(KIN).indexOf(b));
  for (const fam of fams) {
    let lead = '', lk = 0;                                               // самое тяжёлое в семье; при равной доле — то, что стоит в программе
    for (const x of Object.keys(cfg.ex)) {
      const o = kinOf(cfg, x);
      if (!o || o.fam !== fam) continue;
      if (o.k > lk || (o.k === lk && need.includes(x) && !need.includes(lead))) { lead = x; lk = o.k; }
    }
    /* стоп-упражнение атлет не делает, а у записанного в журнале вес уже есть: семья без главного движения — её упражнения в свёрнутом списке */
    if (lead && !stop(lead) && !logged(lead) && !out.includes(lead)) out.push(lead);
  }
  return out.slice(0, MAIN_MAX);
}
/** Что дневник оценит по главному движению lead: упражнения программы той же семьи, легче его, без своего названного веса */
function kinFollow(cfg: Cfg, lead: string, need: string[]): string[] {
  const me = kinOf(cfg, lead);
  if (!me) return [];
  return need.filter(id => { const o = kinOf(cfg, id), e = cfg.ex[id]; return id !== lead && !!o && o.fam === me.fam && o.k <= me.k && !(+e.max! > 0) && !(+e.work! > 0); });
}
const low = (s: string) => /^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);   // «EZ-гриф» — как есть (6 декабря 2026)
/** Строка под главным движением: что по нему оценит дневник, после ввода — с весом старта («жим гантелей лежа ≈ 30 кг») */
function kinText(cfg: Cfg, lead: string, need: string[]): string {
  const fol = kinFollow(cfg, lead, need);
  if (!fol.length) return '';
  return 'по нему дневник оценит: ' + fol.map(id => { const s = C.startOf(D.W, cfg, id); return low(C.exName(cfg, id)) + (s && s.src === 'est' ? ' ≈ ' + C.fmt(s.w) + ' кг' : ''); }).join(', ');
}
function vWeights(): View {
  const o = O!, fin = held(), cfg = look(fin), ids = progIds(cfg), done = D.W.filter(w => !w.open), view = o.kind === 'new' ? 'program' : 'memo';
  /* штанга и «без снаряда» — шаг 2.5, настраивать нечего; у «Мелкой штанги» — только гриф (просьба владельца, 6 декабря 2026; core/rules.ts, FIXED_STEP) */
  const gears = [...new Set(ids.map(id => C.gearOf(cfg, id)))].filter(g => !fixedStep(g) || cfg.gear[g].bar != null);
  const logged = (id: string) => !!C.lastSessionItem(done, id, null, null);
  /* свёрнутые блоки шага: открытый остаётся открытым, пока атлет на шаге, — экран после ввода рисуется заново */
  const fold = (key: string, title: Kid, ...body: Kid[]) => h('details', { class: 'onb-box gear-box onb-fold', id: 'onb-fold-' + key, open: !!o.fold[key], ontoggle: e => { o.fold[key] = e.target.open; } }, h('summary', null, title), ...body);
  const setStep = async (g: string, val: string) => {
    const v = toNum(val);
    if (!(v! > 0)) { toast('Шаг должен быть больше нуля'); render(true); return; }
    if (!(await saveCfg(r => { r.gear = r.gear || {}; r.gear[g] = Object.assign({}, r.gear[g], { step: v }); }))) return;
    S.ui.plan = null;
    render(true);
  };
  /* вес пустого грифа «Мелкой штанги» (просьба владельца, 2 декабря 2026; core/rules.ts, SMALL_BAR): по умолчанию 8 кг — стоит в поле, его можно поправить */
  const setBar = async (g: string, val: string) => {
    const v = toNum(val);
    if (!(v! > 0)) { toast('Вес грифа должен быть больше нуля'); render(true); return; }
    if (!(await saveCfg(r => { r.gear = r.gear || {}; r.gear[g] = Object.assign({}, r.gear[g], { bar: v }); }))) return;
    S.ui.plan = null; render(true);
  };
  const barRow = (g: string, own = false) => cfg.gear[g].bar == null ? null : h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:8px' },
    own ? h('span', { class: 'grow', style: 'min-width:0' }, cfg.gear[g].n) : h('span', { class: 'grow sub', style: 'min-width:0' }, 'гриф'),   // own — своей строкой: шага у снаряда нет (6 декабря 2026)
    h('input', { class: 'num sm', type: 'text', inputmode: 'decimal', id: 'onb-bar-' + g, placeholder: 'кг', 'aria-label': 'Вес грифа, кг: ' + cfg.gear[g].n, value: C.fmt(cfg.gear[g].bar!, 3), onchange: e => setBar(g, e.target.value) }),
    h('span', { class: 'sub', style: 'min-width:96px' }, 'кг'));
  /* вес тела и упражнения, где он входит в вес: подтягивания, отжимания, брусья — без журнала, и те, что пока заменены */
  const bodyIds = ids.filter(id => withBody(cfg, id) && !logged(id)).concat(Object.keys(o.away).filter(id => cfg.ex[id] && !ids.includes(id)));
  const need = ids.filter(id => !bodyIds.includes(id) && !logged(id)), main = mainIds(cfg, need, logged), rest = ids.filter(id => !bodyIds.includes(id) && !main.includes(id));
  const refresh = () => {
    const c = look(held());
    for (const id of ids) { const out = $('kw-out-' + id); if (out) out.textContent = startLine(id, c); }
    for (const id of main) { const out = $('kw-kin-' + id); if (out) out.textContent = kinText(c, id, need); }
  };
  const set = async (id: string, k: 'work' | 'workR' | 'max', el: El) => {
    const txt = el.value.trim(), v = toNum(txt);
    if (txt && !(v! > 0)) { toast('Нужно число больше нуля'); el.value = ''; return; }
    const val = txt ? (k === 'workR' ? Math.max(1, Math.round(v!)) : v) : null;
    if ((+look(held()).ex[id][k]! || null) === val) return;
    if (!(await putEx(id, e => { if (val) e[k] = val; else delete e[k]; }))) return;
    S.ui.plan = null;
    refresh();
  };
  const inp = (id: string, k: 'work' | 'workR' | 'max', ph: string, lab: string) => h('input', { class: 'num sm', type: 'text', inputmode: k === 'workR' ? 'numeric' : 'decimal', id: 'kw-' + k + '-' + id, placeholder: ph, 'aria-label': lab + ': ' + C.exName(cfg, id), value: +cfg.ex[id][k]! > 0 ? C.fmt(+cfg.ex[id][k]!, 3) : '', onchange: e => set(id, k, e.target) });
  /* у главного движения вне программы строки старта нет — только что по нему оценит дневник */
  const row = (id: string) => {
    const nm = h('div', { class: 'kw-n' }, C.exName(cfg, id), C.isCycle(cfg, id) && ids.includes(id) ? h('span', { class: 'tag', style: 'margin-left:6px' }, 'базовое') : null);
    if (logged(id)) return h('div', { class: 'kw-row' }, nm, h('div', { class: 'kw-log sub' }, 'Есть в журнале — веса берутся из него.'));
    const lead = main.includes(id), inProg = ids.includes(id), kin = lead ? kinText(cfg, id, need) : '';
    return h('div', { class: 'kw-row' }, nm, inp(id, 'work', 'раб. кг', 'Рабочий вес, кг'), inp(id, 'workR', 'повт.', 'Повторов с рабочим весом'), inp(id, 'max', 'макс. кг', 'Разовый максимум, кг'),
      inProg ? h('div', { class: 'kw-out sub', id: 'kw-out-' + id, text: startLine(id, cfg) }) : null,
      lead && (kin || !inProg) ? h('div', { class: 'kw-out sub', id: 'kw-kin-' + id, text: kin }) : null);
  };
  const bw = S.body.length ? S.body[S.body.length - 1].kg : null;
  /* у подсобки повторов должно хватать на нижнюю границу диапазона; базовое в силовой роли (цель «Силы» и «Гибрида») не заменяется — по повторам дневник оценит его максимум */
  const plainEx = (id: string) => { const k = C.kindOf(cfg, id); return k === 'compound' || k === 'iso'; };
  const lo = (id: string) => plainEx(id) ? C.rangeOf(D.W, cfg, id)[0] : 1;
  const fit = (id: string, kg: number | null) => putEx(id, e => { if (!kg || !(o.reps[id] >= lo(id))) return; e.work = kg; e.workR = o.reps[id]; delete e.max; });
  const setBw = async (el: El) => {
    const kg = toNum(el.value);
    if (!(kg! > 20 && kg! < 400)) { toast('Введи вес в килограммах'); el.value = bw ? C.fmt(bw, 1) : ''; return; }
    try { await S.db!.doc(PT().body + '/' + D.today).set({ date: D.today, kg }); } catch (e) { dbErr(e); return; }
    for (const id of bodyIds) if (!o.away[id]) await fit(id, kg);
    S.ui.plan = null; render(true);
  };
  /* меньше нижней границы — упражнение с весом тела пока меняется на первую замену на те же мышцы; программа ещё не принята,
     поэтому замена ложится в неё при «Принять» (held), а новое для справочника упражнение — в черновик, как при замене на шаге «Программа» */
  const setReps = async (id: string, el: El) => {
    const n = toInt(el.value);
    if (el.value.trim() === '' || n == null || n < 0) { if (el.value.trim()) toast('Нужно число повторов'); delete o.reps[id]; render(true); return; }
    o.reps[id] = n;
    if (n < lo(id) && !o.away[id]) {
      const sw = C.swapsFor(cfg, id, []), to = sw.same[0] || sw.near[0], pr = S.ui.prog && S.ui.prog.draft;
      if (to && pr && (pr.cfg.ex[to.id] || to.def)) {
        if (!pr.cfg.ex[to.id]) { pr.create[to.id] = C.clone(to.def!); pr.cfg.ex[to.id] = C.placed(pr.cfg, Object.assign({ n: to.id }, to.def)); }
        o.away[id] = { to: to.id };
      }
    } else if (n >= lo(id) && o.away[id]) delete o.away[id];
    if (!o.away[id]) await fit(id, bw);
    S.ui.plan = null; render(true);
  };
  const bodyRow = (id: string) => {
    const n = o.reps[id], away = o.away[id] && o.away[id].to;
    const line = away ? 'меньше ' + lo(id) + ' — пока вместо них «' + C.exName(cfg, away) + '»'
      : n == null ? 'сколько раз подряд получается сейчас' : !bw ? 'укажи вес тела — старт посчитается от него' : startLine(id, cfg);
    return h('div', { class: 'kw-row' }, h('div', { class: 'kw-n' }, C.exName(cfg, id)),
      h('input', { class: 'num sm', type: 'text', inputmode: 'numeric', id: 'bw-reps-' + id, placeholder: 'раз', 'aria-label': 'Сколько раз подряд: ' + C.exName(cfg, id), value: n != null ? String(n) : '', onchange: e => setReps(id, e.target) }),
      h('div', { class: 'kw-out sub', id: 'bw-out-' + id, text: line }));
  };
  /* каждый блок шага — отдельной карточкой: шаг веса, упражнения с весом тела, веса упражнений (просьба владельца, 26 ноября 2026) */
  const bodyBox = bodyIds.length ? h('div', { class: 'onb-box' },
    h('div', { class: 'eyebrow', style: 'margin-bottom:4px' }, 'Упражнения с весом тела'),
    h('p', { class: 'note', style: 'margin-bottom:8px' }, 'Вес тела и сколько раз подряд получается.'),
    h('div', { class: 'row', id: 'onb-bw', style: 'flex-wrap:nowrap;gap:8px;margin-bottom:8px' }, h('span', { class: 'grow', style: 'min-width:0' }, 'Вес тела'),
      h('input', { class: 'num sm', type: 'text', inputmode: 'decimal', id: 'onb-bw-kg', placeholder: 'кг', 'aria-label': 'Вес тела, кг', value: bw ? C.fmt(bw, 1) : '', onchange: e => setBw(e.target) }), h('span', { class: 'sub', style: 'min-width:96px' }, 'кг')),
    h('div', { class: 'kw', id: 'onb-body' }, bodyIds.map(bodyRow))) : null;
  const head = h('div', { class: 'kw-row kw-head' }, h('span', null, 'Упражнение'), h('span', null, 'Рабочий вес, кг'), h('span', null, 'Повторов'), h('span', null, 'Разовый максимум, кг'), h('span', null, 'Что возьмёт дневник'));
  /* шаг веса снарядов — свёрнутой строкой (просьба владельца, 2 декабря 2026): по умолчанию обычный шаг снаряда, его видно в строке и можно поправить здесь
     или во вкладке «Упражнения». До 2 декабря 2026 поля были пустыми, и «Дальше» не пускало, пока шаг не введён у каждого снаряда */
  const gearText = gears.map(g => low(cfg.gear[g].n) + (fixedStep(g) ? ': ' + C.fmt(cfg.gear[g].bar!) + ' кг' : ' ' + C.fmt(cfg.gear[g].step) + (cfg.gear[g].bar != null ? ' (гриф ' + C.fmt(cfg.gear[g].bar!) + ')' : ''))).join(' · ');
  const gearBox = gears.length ? fold('gear', h('span', { class: 'onb-sum' }, h('b', null, 'Шаг веса'), h('span', { class: 'sub', id: 'onb-gear-sum' }, gearText)),
    h('div', { class: 'stack', id: 'onb-gear', style: 'gap:6px' }, gears.flatMap(g => fixedStep(g) ? [barRow(g, true)] : [h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:8px' },
      h('span', { class: 'grow', style: 'min-width:0' }, cfg.gear[g].n),
      h('input', { class: 'num sm', type: 'text', inputmode: 'decimal', id: 'onb-step-' + g, placeholder: 'кг', 'aria-label': 'Шаг веса, кг: ' + cfg.gear[g].n, value: C.fmt(cfg.gear[g].step, 3), onchange: e => setStep(g, e.target.value) }),
      h('span', { class: 'sub', style: 'min-width:96px' }, 'кг')), barRow(g)]))) : null;
  /* «Не знаю — подберу на тренировке» (просьба владельца, 2 декабря 2026): ни одно поле шага не обязательно, вес без названного подберётся на первой тренировке.
     Шаг последний (18 декабря 2026), поэтому кнопка сразу принимает программу, как «Принять программу» внизу; принимать нечего — открывает тренировку */
  const same = sameProg(fin);
  const skipW = h('button', { type: 'button', class: 'ex-card', id: 'onb-noweights', style: 'margin-bottom:12px', onclick: () => same ? finish('workout') : take(view) },
    h('span', { class: 'nm' }, 'Не знаю — подберу на тренировке'), h('span', { class: 'sub' }, same ? 'Открыть тренировку без весов' : 'Принять программу без весов'));
  return [frame('Веса', null, [
    skipW,
    gearBox,                                                           // шаг веса — сразу под «Не знаю» (просьба владельца, 2 декабря 2026)
    main.length ? h('div', { class: 'onb-box', id: 'onb-main' }, h('div', { class: 'eyebrow', style: 'margin-bottom:4px' }, 'Главные движения'),
      h('p', { class: 'note', style: 'margin-bottom:8px' }, 'Рабочий вес с повторами или разовый максимум. По ним дневник оценит похожие.'),
      h('div', { class: 'kw', id: 'known' }, head, main.map(row))) : null,
    bodyBox,
    rest.length ? fold('rest', h('span', { class: 'onb-sum' }, h('b', null, main.length ? 'Остальные упражнения' : 'Веса упражнений'), h('span', { class: 'sub' }, rest.length + ' — вес можно не вводить')),
      h('div', { class: 'kw', id: main.length ? 'onb-rest' : 'known' }, head, rest.map(row))) : null],
    () => to('prog'), takeBtn(same, view))];
}

/* последний шаг первого входа — памятка: на чём держать внимание в подходе (просьба владельца, 26 ноября 2026); та же встречает каждую тренировку.
   Программа уже принята, поэтому «Назад» нет */
function vMemo(): View {
  return [frame('Памятка', null, [memoCards()], null, h('button', { type: 'button', class: 'btn primary', id: 'onb-go', onclick: () => finish('workout') }, 'Открыть первую тренировку'))];
}
/* «Принять программу» — только на последнем шаге, «Веса» (просьбы владельца, 1 и 18 декабря 2026; до 18 декабря — на шаге «Программа готова»):
   в первом входе за ней — памятка и первая тренировка, у новой программы — «Программа» с ней и «Вернуть прежнюю».
   Новая программа совпала с действующей — принимать нечего, остаётся открыть тренировку */
function sameProg(fin: Built) {
  const pr = S.ui.prog && S.ui.prog.draft;
  return !!pr && pr.same && progSig(fin.slots) === progSig(pr.cur) && !!D.cfg.program;
}
function takeBtn(same: boolean, view: string) {
  return same ? h('button', { type: 'button', class: 'btn primary', id: 'onb-go', onclick: () => finish('workout') }, 'Открыть тренировку')
    : h('button', { type: 'button', class: 'btn primary', id: 'onb-accept', onclick: () => take(view) }, 'Принять программу');
}
async function take(view: string) {
  const fin = held(), o = O!, memo = view === 'memo';
  o.took = true;                                                       // перерисовка внутри acceptProgram показывает уже памятку (первый вход) или вкладку (новая программа)
  if (memo) { o.step = 'memo'; o.day = 0; } else o.done = true;
  await acceptProgram(fin, null);
  if (!S.cfg.program) { o.took = false; o.done = false; o.step = 'weights'; render(); return; }
  was = null;
  if (!memo) finish(view);
}

/** Мастер вместо пустого «Обзора» (kind 'first') или вместо «Программы» (kind 'new', onbNew) */
export function vOnboard(kind: Onb['kind'] = 'first'): View {
  if (!O || O.gen !== S.gen || O.kind !== kind) { shown = ''; O = blank(kind, 'even'); }
  const v = O.step === 'goal' ? vGoal() : O.step === 'paste' ? vPaste() : O.step === 'prog' ? vProg() : O.step === 'weights' ? vWeights() : O.step === 'memo' ? vMemo() : O.step === 'tour' ? vTour() : vStart();
  return v;
}
