/* Выбор сценария сборки на экране «Программа» (функция 39 в docs/05). В эталоне это один список «Как собрать»
   на все сценарии сразу; здесь — кнопки цели и один уточняющий список, который зависит от цели
   (решение владельца, 19 ноября 2026). Расчёт не меняется: выбор сводится к тому же значению режима, что и пункт
   прежнего списка — 'manual', 'even', 'm:<группа мышц>', 's', 'l:<базовое>'. Одного значения в эталоне нет:
   's:<базовое>' — сила в одном базовом (решение владельца, 19 ноября 2026).
   С днями «День N» (решение владельца, 24 ноября 2026, пункт 8 вопросов сборки) «Сила» и «Гибрид» выбирают цель из одного списка
   (core/strength.ts, TARGETS): под «Силой» — «Пауэрлифтерская тройка» ('p', когда в неделе от трёх дней) или одно упражнение ('s:<id>'),
   под «Гибридом» — одно из тех же восьми ('l:<id>'). «Все базовые» ('s') с днями «День N» не предлагаются.
   (в эталоне нет) С днями «День N» под «Силой» и «Гибридом» есть и второе движение (просьба и выбор владельца, 1 декабря 2026): 's:<id>,<id>' и 'l:<id>,<id>' —
   у каждого свой тяжёлый и лёгкий день (core/program.ts, opts.lifts). */
import { C, h } from './dom.ts';
import { DAY_H, ISO, STRONG, TRIAD_DAYS } from '../core/strength.ts';
import { appRules, prioGroups, prioList, prioSecond, targetName } from '../core/rules.ts';
import type { Cfg } from '../core/index.ts';
import type { ProgUi } from './types.ts';

/** Цель программы: масса (поровну или с группой мышц в приоритете), сила (все базовые два раза в неделю или одно базовое три раза), гибрид (пауэрбилдинг вокруг одного базового), вручную */
export type Goal = 'mass' | 'force' | 'mix' | 'hand';
const GOALS: [Goal, string][] = [['mass', 'Масса'], ['force', 'Сила'], ['mix', 'Гибрид'], ['hand', 'Вручную']];
/* (в эталоне нет) в мастере под целью — что она даёт, в двух словах (слова владельца, 18 декабря 2026): выбор цели — это выбор результата */
const GOAL_LINE: Partial<Record<Goal, string>> = { mass: 'Максимальный рост мышц', force: 'Максимальный рост силы в движении', mix: 'Умеренный рост силы и массы' };
/** Какой цели принадлежит режим сборки */
export const goalOf = (focus: string): Goal => focus === 'manual' ? 'hand' : focus === 's' || focus === 'p' || focus.startsWith('s:') ? 'force' : focus.startsWith('l:') ? 'mix' : 'mass';
/** Базовое, вокруг которого выбран режим: у гибрида ('l:<базовое>') и у силы в одном базовом ('s:<базовое>'); у двух движений — первое */
export const liftOf = (focus: string) => focus.startsWith('l:') || focus.startsWith('s:') ? focus.slice(2).split(',')[0] : null;
/** (в эталоне нет) Все движения режима: одно или два (1 декабря 2026) */
export const liftsOf = (focus: string) => focus.startsWith('l:') || focus.startsWith('s:') ? focus.slice(2).split(',') : [];
/** (в эталоне нет) Два движения цели: 's:<id>,<id>' или 'l:<id>,<id>', только с днями «День N» */
export const pairOf = (focus: string) => { const L = liftsOf(focus); return appRules() && L.length === 2 ? L : null; };

/** Смена режима сборки. Цель «Сила» приходит со своим лимитом недели (подсобке в ней отведено меньше);
    уходя от неё, лимит возвращается к тому, что стоял до неё: 80 — число силового режима, а не выбор атлета для остальных.
    Между «всеми базовыми» и одним базовым лимит не меняется. modeBudget — лимит, с которого режим начинается, когда его не задаёт время на тренировку */
export const modeBudget = (focus: string, week: number) => goalOf(focus) === 'force' ? Math.min(STRONG.budget, week) : week;
export function setMode(st: ProgUi, focus: string, week: number) {
  const to = goalOf(focus) === 'force', from = goalOf(st.focus) === 'force';
  if (to && !from) { st.keep = st.budget; st.budget = modeBudget(focus, week); }
  else if (!to && from) { st.budget = st.keep ?? week; delete st.keep; }
  st.focus = focus;
}
/** Пауэрлифтерская тройка предлагается с днями «День N», когда в неделе хватает дней: каждому движению свой тяжёлый день */
export const triadOk = () => appRules() && C.SLOTS.length >= TRIAD_DAYS;
/** «Сила», выбранная кнопкой: с таблицей дней эталона — все базовые; с днями «День N» — тройка, а при двух днях — первое упражнение списка */
export const forceMode = (lifts: string[]) => !appRules() ? 's' : triadOk() ? 'p' : 's:' + lifts[0];
/** Режим, которого больше не из чего собрать: базовое убрано из справочника или перестало считаться по процентам. Такой выбор возвращается к «Равномерно».
    С днями «День N» не собрать и «Все базовые» (их больше нет в списке), и тройку при двух днях: «Сила» остаётся «Силой» (modeAfter) */
export const lostMode = (focus: string, lifts: string[]) => focus === 's' ? appRules() || !lifts.length : focus === 'p' ? !triadOk() : liftOf(focus) != null && !liftsOf(focus).every(id => lifts.includes(id));   // (в эталоне нет) у двух движений — оба
/** Чем заменить режим, которого не собрать */
export const modeAfter = (focus: string, lifts: string[]) => appRules() && goalOf(focus) === 'force' && lifts.length ? forceMode(lifts) : 'even';

/* Слова о днях режима при выбранном числе дней в неделе (в эталоне дней всегда три, и слова — как при трёх).
   Сила в одном базовом идёт не больше трёх дней (с днями «День N» — два); у гибрида при двух днях отдельного дня «на массу» нет — упражнение на массу стоит в лёгкий день */
/** Тяжёлый день движения: с днями «День N» — 3 × 4, у изоляции в силовой роли — 3 × 6 («Новая схема», 24 ноября 2026; core/strength.ts, DAY_H и ISO);
    с таблицей дней эталона — 4 × 4 */
const heavy = (iso?: boolean) => iso ? ISO.sets + ' × ' + ISO.reps : appRules() ? DAY_H.sets + ' × ' + DAY_H.reps : '4 × 4';
/** Сила в одном базовом в пояснении к новой программе; iso — изоляция: она идёт два дня, а не три. С днями «День N» у всех движений два дня —
    тяжёлый и лёгкий (решение владельца, 25 ноября 2026; core/strength.ts, SOLO); wide — с 4 декабря 2026 (просьба владельца) у многосуставных, кроме становой
    и подтягиваний, при трёх и четырёх тренировках три дня: ещё день техники (core/rules.ts, soloWide) */
export const soloText = (n: number, iso?: boolean, wide?: boolean) => appRules() && wide && n >= 3 ? (n === 3 ? 'Оно идёт в каждой тренировке' : 'Оно идёт три дня из четырёх') + ': тяжёлый день ' + heavy(iso) + ' с весом по запасу, лёгкий день и день техники.'
  : iso || appRules() ? (n === 2 ? 'Оно идёт в каждой тренировке' : 'Оно идёт два дня из ' + (n === 3 ? 'трёх' : 'четырёх')) + ': тяжёлый день ' + heavy(iso) + ' с весом по запасу и лёгкий день.'
  : n >= 4 ? 'Оно идёт три дня из четырёх: тяжёлый день 4 × 4 с весом по запасу и два лёгких дня.'
  : n === 2 ? 'Оно идёт в каждой тренировке: тяжёлый день 4 × 4 с весом по запасу и лёгкий день.'
  : 'Оно идёт в каждой тренировке: тяжёлый день 4 × 4 с весом по запасу и лёгкие дни в остальные.';
/** Сила в одном базовом в строке о действующей программе: on — в скольких днях недели движение стоит сейчас (от двух), n — сколько в неделе дней.
    Считается по тому, что стоит в днях, а не по выбранному числу дней: после смены числа дней действующая программа остаётся прежней */
export const soloNow = (on: number, n: number) => (on >= n ? 'оно идёт в каждой тренировке' : 'оно идёт ' + (on === 2 ? 'два дня' : 'три дня') + ' из ' + (n === 3 ? 'трёх' : 'четырёх'))
  + ' — тяжёлый день' + (on === 2 ? ' и лёгкий' : appRules() ? ', лёгкий и день техники' : on >= n ? ' и лёгкие' : ' и два лёгких');   // (в эталоне нет) с днями «День N» третий день — день техники (4 декабря 2026)
/** Гибрид в пояснении к новой программе */
export const mixText = (n: number, iso?: boolean) => n === 2 ? 'Оно идёт оба дня на силу — ' + heavy(iso) + ' с весом по запасу и лёгкий день; упражнение на массу стоит в лёгкий день.'
  : 'Оно идёт два дня на силу — ' + heavy(iso) + ' с весом по запасу и лёгкий день — и один день на массу.';

/** Режим сборки одной строкой — для лимита недели, найденного по времени: «остальные базовые» входят в него только там, где на сборку влияют
    (с днями «День N» под «Силой» их нет: остальные базовые там — обычные упражнения) */
/** «Остальные базовые» в «Гибриде» для принятой программы P. С днями «День N» вариантов два — «Как подсобка» и «Растут как раньше» (решение владельца,
    25 ноября 2026): программа, принятая с «Поддержанием» или без выбора, показывается с «Как подсобка», а в ней базовые идут, как приняты, пока атлет
    не примет новую. С таблицей дней эталона — как в эталоне: поддержание, если не выбрано «растут» */
export const othersOf = (P: { others?: string | null } | null | undefined): ProgUi['others'] => P && P.others === 'grow' ? 'grow' : appRules() ? 'plain' : 'hold';
export const modeKey = (st: { focus: string; others: string }) => st.focus + (st.focus.startsWith('l:') || (st.focus.startsWith('s:') && !appRules()) ? '|' + st.others : '');

/** Кнопки цели и уточняющий список для строки выбора сценария; pick — выбрать режим сборки по его значению.
    Нажатие на уже выбранную цель ничего не делает: черновик с правками вручную остаётся. noHand — без кнопки «Вручную» (онбординг, onboard.ts) */
export function goalPicker(st: ProgUi, cfg: Cfg, lifts: string[], pick: (focus: string) => void, noHand?: boolean) {
  const now = goalOf(st.focus);
  /* выбор под целью запоминается: вернувшись к ней, попадаешь на те же мышцы или то же базовое */
  if (now === 'mass') st.mass = st.focus; else if (now === 'mix') st.mix = st.focus; else if (now === 'force') st.force = st.focus;
  const to: Record<Goal, string> = { mass: st.mass || 'even', force: st.force && !lostMode(st.force, lifts) ? st.force : forceMode(lifts), mix: st.mix && liftsOf(st.mix).every(id => lifts.includes(id)) ? st.mix : 'l:' + lifts[0], hand: 'manual' };
  /* (в эталоне нет) с днями «День N» в списках — цели «Силы» и «Гибрида»: упражнение, которого нет в справочнике, называется по встроенному */
  const name = (id: string) => appRules() ? targetName(cfg, id) : C.exName(cfg, id);
  /* сила и гибрид строятся вокруг базовых: без базовых в справочнике этих целей нет */
  const goals = GOALS.filter(g => (lifts.length || (g[0] !== 'force' && g[0] !== 'mix')) && !(noHand && g[0] === 'hand'));   // noHand — онбординг: «своя программа» там выбирается на первом шаге
  /* (в эталоне нет) с днями «День N» — вторая группа в приоритете (просьба владельца, 29 ноября 2026; core/rules.ts, prioGroups и prioSecond):
     список «Ещё в приоритете» появляется, когда выбрана первая группа. Сменилась первая — вторая остаётся, если с новой сочетается */
  const pg = now === 'mass' && st.focus.startsWith('m:') ? prioGroups(C.PRIOS, st.focus.slice(2), cfg.ignore) : null, first = pg ? pg.ids[0] : '', second = pg && pg.ids[1] || '';
  const withSecond = (v: string) => second && v.startsWith('m:') && prioSecond(C.PRIOS, cfg, v.slice(2)).some(g => g.id === second) ? v + ',' + second : v;
  const list = (id: string, label: string, items: string[][], sel = st.focus, to = (v: string) => v) => h('label', { class: 'f' }, h('span', null, label),
    h('select', { id, onchange: e => pick(to(e.target.value)) }, items.map(o => h('option', { value: o[0], selected: o[0] === sel, text: o[1] }))));
  const more = appRules() && first ? prioSecond(C.PRIOS, cfg, first) : [];
  /* (в эталоне нет) с днями «День N» — второе движение «Силы» и «Гибрида» (выбор владельца, 1 декабря 2026): список «Второе движение» под первым,
     когда выбрано одно движение (не тройка). Сменилось первое — второе остаётся, если это не то же упражнение */
  const kind = now === 'force' ? 's:' : 'l:', one = appRules() && (now === 'force' || now === 'mix') && st.focus.startsWith(kind) ? liftOf(st.focus)! : '', two = one ? liftsOf(st.focus)[1] || '' : '';
  const keepTwo = (v: string) => two && v.startsWith(kind) && v.slice(2) !== two ? v + ',' + two : v;
  return [
    h('div', { class: 'pf', id: 'pg' }, h('span', null, 'Цель'), h('div', { class: 'seg multi', role: 'group', 'aria-label': 'Цель программы' },
      goals.map(g => h('button', { type: 'button', id: 'pg-' + g[0], 'aria-pressed': String(g[0] === now), onclick: () => { if (g[0] !== now) pick(to[g[0]]); } }, g[1], noHand && GOAL_LINE[g[0]] ? h('small', null, GOAL_LINE[g[0]]) : null)))),
    now === 'mass' ? list('pm', 'Мышцы в приоритете', [['even', 'Всем поровну']].concat(prioList(C.PRIOS).filter(g => g.m.some(m => !cfg.ignore[m])).map(g => ['m:' + g.id, g.n])),   // (в эталоне нет) группы, все мышцы которой «Не тренировать», нет; с днями «День N» — только отдельные группы (1 декабря 2026; core/rules.ts, prioList)
      first ? 'm:' + first : st.focus, withSecond)
      : now === 'mix' ? list('pl', 'Базовое в приоритете', lifts.map(id => ['l:' + id, name(id)]), one ? 'l:' + one : st.focus, keepTwo)
      : now === 'force' ? list('ps', 'Базовые на силу', (!appRules() ? [['s', 'Все базовые']] : triadOk() ? [['p', 'Пауэрлифтерская тройка']] : []).concat(lifts.map(id => ['s:' + id, name(id)])), one ? 's:' + one : st.focus, keepTwo) : null,
    more.length ? list('pm2', 'Ещё в приоритете', [['m:' + first, 'Нет']].concat(more.map(g => ['m:' + first + ',' + g.id, g.n]))) : null,
    one ? list(now === 'force' ? 'ps2' : 'pl2', 'Второе движение', [[kind + one, 'Нет']].concat(lifts.filter(id => id !== one).map(id => [kind + one + ',' + id, name(id)]))) : null
  ];
}
