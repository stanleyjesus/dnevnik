/* Травма мышцы: «Кажется, травма» (решение владельца, 27 декабря 2026; docs/03, раздел 39). В эталоне этого нет, только с днями «День N».
   Атлет почувствовал боль в подходе и отметил мышцу (ui/injury.ts). Дальше дневник сам решает, от чего отказаться и каким весом возвращать мышцу:
   1. Какие упражнения задевает травма (hitBy): где мышца работает — основная или помогает, во всех днях. Если болит, «когда тянется» или «в покое», — ещё и те,
      где она только растягивается (STRETCH).
   2. Перед каждой тренировкой с такими упражнениями — вопрос «Травма: как <мышца>?». «Болит» и нет ответа — упражнения уходят, ступень на месте;
      «Тянет» — та же ступень, в первый раз первая; «Не болит» — на ступень выше (nextStep). Заболело в подходе — упражнения на сегодня всё, в следующий раз
      на ступень ниже.
   3. Ступени (INJ.pct) — доля веса каждого подхода до травмы: 50, 65, 75, 85, 95%, на первых двух половина подходов, запас большой; потом обычный план
      с весов до травмы, без прибавки в первый раз. Тяжёлый день силовой роли до последней ступени — по 6 повторов вместо 4.
   4. Вес, которого на снаряде нет (легче грифа, тела в подтягиваниях, одного шага), — упражнение ждёт следующей ступени.
   Что было на тренировке, помнит запись: у тренировки inj — мышца → 0 (без нагрузки), 1–5 (ступень), минус ступень (на ней заболело), 6 (обычный план: травма
   позади); у упражнения inj — сколько подходов у него в обычном плане. Ступень считается по записям (injState), поэтому отменённая или удалённая тренировка
   поправляет её сама. Прошлым разом, прогрессом, плато, «Не делал два раза» такие упражнения не служат (rules.ts, isInj).
   На чём стоит [И]: нагрузка с первых дней возвращает в строй раньше, чем долгий покой (Bayer и соавт., 2017: со 2-го дня против 9-го — 62.5 и 83 дня);
   вести нагрузку можно по боли (Hickey и соавт., 2017 — обзор; Hickey и соавт., 2020: лёгкая боль не хуже полного её отсутствия); первые 1–3 дня мышцу
   разгружают (Dubois и Esculier, 2020). Всё это — о бедре и голени у спортсменов, группы маленькие; для груди и рук прямых данных нет. Доли веса, половина подходов,
   запас, таблица растяжения и сроки «к врачу» — тренерские правила [Т]. Суставы и сухожилия сюда не входят. */
import { MUSCLE, MUSCLES } from './catalog.ts';
import { dnum } from './dates.ts';
import { isLight } from './config.ts';
import { work } from './sets.ts';
import { exKey } from './starter.ts';
import { lastSessionItem, stepOf } from './plan.ts';
import { appRules, BACK_EX, backEx, backOf, barOf, bodyFloor, byPct, heavyOf, HINGE_NAME, isInj, isTop, lineLast, onBar, TOP } from './rules.ts';
import type { Cfg, ExDef, Injury, Item, SetRec, Workout } from './types.ts';

/** Ступени возврата: pct — доли веса до травмы; half — на скольких первых ступенях половина подходов; free — с какой ступени возвращаются упражнения
    без веса; reps — повторы тяжёлого дня силовой роли до последней ступени; rir и last — запас на ступенях и на последней; days — сколько дней боли и
    back — сколько возвратов боли, после которых — к врачу; over — отметка «обычный план» */
export const INJ = { pct: [50, 65, 75, 85, 95], half: 2, free: 3, reps: 6, rir: 4, last: 3, days: 7, back: 2, over: 6 };
/** Ответ на «Травма: как <мышца>?» */
export type InjAns = 'bad' | 'pull' | 'ok';

/* Где мышца растягивается под весом, хотя по карте мышц не работает: по типу движения (pat), id встроенного справочника и названию. Анатомия и практика тренеров [Т]:
   грудь, широчайшие и трицепс тянет, когда рука уходит вверх; передние дельты — когда локоть за спиной; бицепс — прямая рука в сторону или с весом внизу;
   бицепс бедра и икры — в приседе и жиме ногами; квадрицепс — в сгибаниях ног лежа; спину и поясницу — наклон с весом, поясницу — ещё присед и скручивания */
const OVER = /пуловер|из за головы/;
const STRETCH: Record<string, { pat?: string[]; ids?: string[]; name?: RegExp }> = {
  chest: { pat: ['v_pull'], name: OVER },
  lats: { pat: ['v_push'], name: new RegExp(OVER.source + '|' + HINGE_NAME.source) },
  upper_back: { name: HINGE_NAME },
  delt_front: { ids: ['incline_curl', 'bayesian_curl'], name: /bayesian|байес|сгибани.* на наклонной скамье/ },
  delt_rear: { pat: ['v_pull'] },
  biceps: { ids: ['cable_fly', 'cable_fly_low', 'db_fly'], name: new RegExp('разводк|сведени|кроссовер|' + HINGE_NAME.source) },
  triceps: { name: /пуловер/ },
  abs: { ids: ['back_ext'], name: /пуловер|гиперэкст/ },
  erectors: { ids: ['tbar_row', 'barbell_row', 'cable_crunch', 'abs', 'ohp'], pat: ['knee'], name: /тяга .*в наклоне|т ?бар|скручив|жим .*стоя/ },
  quads: { ids: ['leg_curl_lying'], name: /сгибани\S* ног лежа/ },
  hams: { pat: ['knee'] },
  calves: { pat: ['knee'] }
};
/** Мышца словами для окна и вопроса: как грудь, без нагрузки на грудь, напряги её */
const WORDS: Record<string, [string, string, string]> = {
  chest: ['грудь', 'грудь', 'её'], lats: ['спина', 'спину', 'её'], upper_back: ['спина', 'спину', 'её'],
  delt_front: ['плечо', 'плечо', 'его'], delt_mid: ['плечо', 'плечо', 'его'], delt_rear: ['плечо', 'плечо', 'его'],
  biceps: ['бицепс', 'бицепс', 'его'], triceps: ['трицепс', 'трицепс', 'его'], forearms: ['предплечье', 'предплечье', 'его'],
  abs: ['пресс', 'пресс', 'его'], erectors: ['поясница', 'поясницу', 'её'], quads: ['квадрицепс', 'квадрицепс', 'его'],
  hams: ['бицепс бедра', 'бицепс бедра', 'его'], glutes: ['ягодицы', 'ягодицы', 'их'], calves: ['икры', 'икры', 'их']
};
/** Название мышцы m: nom — «как грудь», acc — «нагрузка на грудь», pron — «напряги её» */
export const injWord = (m: string) => { const w = WORDS[m] || [(MUSCLE[m] || { n: m }).n.toLowerCase(), (MUSCLE[m] || { n: m }).n.toLowerCase(), 'её']; return { nom: w[0], acc: w[1], pron: w[2] }; };

/* упражнение, по которому читается движение: у лёгкого дня — его базовое */
const homeOf = (cfg: Cfg, id: string) => { const e = cfg.ex[id]; return e && e.mode === 'light' && e.of && cfg.ex[e.of] ? e.of : id; };
/** Тянется ли мышца m в упражнении id под весом, хотя по карте мышц в нём не работает */
export function stretches(cfg: Cfg, id: string, m: string): boolean {
  const t = STRETCH[m], h = homeOf(cfg, id), e = cfg.ex[h];
  if (!t || !e || (e.m || {})[m] > 0) return false;
  return (!!t.pat && !!e.pat && t.pat.includes(e.pat)) || (!!t.ids && t.ids.includes(h)) || (!!t.name && t.name.test(' ' + exKey(e.n) + ' '));
}
/** Задевает ли травма x мышцы m упражнение id: мышца в нём работает (основная или помогает) или тянется, а болит и от этого */
export function hitBy(cfg: Cfg, id: string, m: string, x: Injury): boolean {
  if (((cfg.ex[id] || {} as ExDef).m || {})[m] > 0) return true;
  return (x.sx.includes('stretch') || x.sx.includes('rest')) && stretches(cfg, id, m);
}

/** Где мышца на пути назад: step — последняя сделанная ступень (0 — ещё не нагружали); low — на следующей заболело или боль вернулась: сначала эта же ступень ещё раз;
    loaded — после травмы мышцу уже нагружали; back — сколько раз боль возвращалась; since — с какой даты болит; over — травма позади */
export interface InjState { step: number; low: boolean; loaded: boolean; back: number; since: string; over: boolean }
/** Состояние травмы x мышцы m по законченным тренировкам не позже даты to */
export function injState(workouts: Workout[], m: string, x: Injury, to?: string | null): InjState {
  const s: InjState = { step: 0, low: false, loaded: false, back: 0, since: x.on, over: false };
  let bad = true;
  const own = workouts.filter(w => !w.open && !w.old && w.date >= x.on && !(to && w.date > to) && !!w.inj && w.inj[m] != null)
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
  for (const w of own) {
    const k = w.inj![m];
    if (k === INJ.over) { s.over = true; return s; }
    if (k > 0) { s.step = k; s.low = false; s.loaded = true; bad = false; continue; }
    if (k < 0) { s.step = -k - 1; s.low = true; s.loaded = true; s.back++; s.since = w.date; bad = true; continue; }
    if (!bad) { s.low = true; s.back++; s.since = w.date; bad = true; }   // боль вернулась между тренировками: последняя сделанная ступень — ещё раз
  }
  return s;
}
/** Мышцы с травмой, которая ещё не позади, по порядку справочника — с днями «День N» */
export function injActive(workouts: Workout[], cfg: Cfg, to?: string | null): { m: string; x: Injury; st: InjState }[] {
  const I = cfg.inj;
  if (!appRules() || !I) return [];
  return MUSCLES.filter(m => I[m.id]).map(m => ({ m: m.id, x: I[m.id], st: injState(workouts, m.id, I[m.id], to) })).filter(a => !a.st.over);
}
/** Ступень этой тренировки по ответу: 0 — без нагрузки, 6 — обычный план. Болит в покое и ещё не нагружали — вес возвращается только после «Не болит» */
export function nextStep(st: InjState, x: Injury, ans: InjAns | null): number {
  if (!ans || ans === 'bad' || x.doc) return 0;
  if (ans === 'pull') return x.sx.includes('rest') && !st.loaded ? 0 : Math.max(1, Math.min(st.step, INJ.pct.length));
  return st.low ? Math.max(1, st.step) : Math.min(INJ.over, st.step + 1);
}
/** Пора к врачу: болит дольше недели (day — дата тренировки) или боль вернулась второй раз */
export const injDoctor = (st: InjState, day: string): 'long' | 'back' | null => st.back >= INJ.back ? 'back' : dnum(day) - dnum(st.since) > INJ.days ? 'long' : null;

/** Ступень упражнения id: наименьшая у травм, которые его задевают (ks — мышца → ступень этой тренировки); null — травма его не задевает */
export function stepFor(cfg: Cfg, id: string, ks: Record<string, number> | null | undefined): number | null {
  let k: number | null = null;
  for (const m of Object.keys(ks || {})) { const x = cfg.inj && cfg.inj[m], v = Math.abs(ks![m]); if (x && hitBy(cfg, id, m, x) && (k == null || v < k)) k = v; }
  return k;
}
/** Повторы подхода i лёгкого упражнения it на ступени k — одно число: середина диапазона, на последней ступени — его низ; в силовом дне — повторы плана */
export const injReps = (cfg: Cfg, it: Item, k: number, i = 0) => it.cyc ? (i > 0 && isTop(it) ? (backOf(it.sets[0], 1) || { reps: TOP.back }).reps : it.cyc.reps) : !it.range ? 0 : k >= INJ.pct.length && !backEx(cfg, it.ex) ? it.range[0] : Math.floor((it.range[0] + it.range[1]) / 2);
/** Запас ступени k — не меньше: на последней вес почти прежний, и 4 повтора при низе диапазона уже не выходит */
export const injRir = (k: number) => k >= INJ.pct.length ? INJ.last : INJ.rir;

/* подходы последнего раза до травмы, если упражнение шло так же, как в плане (по проценту или по диапазону): от них доля ступени. light — другого раза, кроме
   лёгких после травмы, у упражнения нет: их вес идёт как есть */
function beforeInj(workouts: Workout[], cfg: Cfg, it: Item, slot: string, date: string): { sets: SetRec[]; light: boolean } | null {
  const p = lineLast(workouts, cfg, it.ex, slot, date, lastSessionItem(workouts, it.ex, slot, date), lastSessionItem(workouts, it.ex, null, date));
  if (!p) return null;
  const sets = p.it.sets.filter(s => !s.warm), light = isInj(p.it);
  return sets.length && (light || !!p.it.cyc === !!it.cyc) ? { sets, light } : null;
}
/** Вес подхода i до травмы: из последнего раза, когда упражнение делали здоровым, а без него — из плана */
export function weightBefore(workouts: Workout[], cfg: Cfg, it: Item, slot: string, date: string): (number | null)[] {
  const b = beforeInj(workouts, cfg, it, slot, date), src = b ? b.sets : it.sets.filter(s => !s.warm);
  return it.sets.map((_, i) => { const s = src[Math.min(i, src.length - 1)]; return s ? s.w : null; });
}
const gone = (it: Item, n: number): Item => Object.assign({}, it, { sets: it.sets.map(s => ({ w: s.w, r: null, skip: true })), note: '', skip: true, inj: n });
/** Упражнение плана it на ступени k: 0 и вес, которого на снаряде нет, — уходит (skip); 1–5 — лёгкий вариант; 6 — как в плане, но не тяжелее, чем до травмы.
    n — сколько подходов у него в обычном плане */
export function injItem(workouts: Workout[], cfg: Cfg, it: Item, k: number, n: number, slot: string, date: string): Item {
  const L = INJ.pct.length;
  if (it.skip || !it.sets.length) return it;
  if (k <= 0) return gone(it, n);
  const b = beforeInj(workouts, cfg, it, slot, date), src = b ? b.sets : it.sets.filter(s => !s.warm), at = (i: number) => { const s = src[Math.min(i, src.length - 1)]; return (s && s.w) || 0; };
  if (k > L) {                                                       // травма позади: обычный план, без добавочных подходов и не тяжелее, чем до травмы
    const sets = it.sets.slice(0, n), cap = !!b && !b.light && sets.some((s, i) => at(i) > 0 && s.w != null && s.w > at(i));
    return cap ? Object.assign({}, it, { sets: sets.map((s, i) => at(i) > 0 && s.w != null && s.w > at(i) ? Object.assign({}, s, { w: at(i) }) : s) }, it.cyc ? { tm: null } : {}) : Object.assign({}, it, { sets });
  }
  const e = cfg.ex[it.ex] || {} as ExDef, heavy = (!!it.cyc || byPct(cfg, it.ex)) && !isLight(cfg, it.ex), top = src.reduce((a, s) => Math.max(a, s.w || 0), 0);
  const step = +e.step! || +e.round! || +((cfg.ex[e.of!] || {} as ExDef).round!) || stepOf(workouts, cfg, it.ex), bar = barOf(cfg, it.ex), body = bodyFloor(workouts, cfg, it.ex) || 0;
  const share = b && b.light ? 1 : INJ.pct[k - 1] / 100, flat = heavy && k < L, low = bar || body || step;
  if (!(top > 0) && k < INJ.free) return gone(it, n);                // без веса легче не сделать: упражнение возвращается с третьей ступени
  if (top > 0 && top * share < low - 1e-6) return gone(it, n);       // такого веса на снаряде нет
  const ws = (i: number) => { const v = (flat ? top : at(i)) * share; return !(v > 0) ? it.sets[0] ? top > 0 ? low : it.sets[0].w : null : bar > 0 ? onBar(v, step, bar, -1) : +Math.max(low, Math.floor(v / step + 1e-6) * step).toFixed(3); };
  const cnt = Math.max(1, Math.min(k <= INJ.half ? Math.ceil(n / 2) : n, it.sets.length));
  const o: Item = Object.assign({}, it, { sets: Array.from({ length: cnt }, (_, i) => ({ w: ws(i), r: null })), note: '', skip: false, inj: n });
  if (o.cyc) o.tm = null;
  if (backEx(cfg, it.ex)) o.range = [BACK_EX.lo, BACK_EX.hi];
  else if (it.cyc && k < L) { const r = heavy ? Math.max(INJ.reps, heavyOf(cfg, it.ex).reps) : it.cyc.reps; o.cyc = null; o.range = [r, r]; }   // лёгкие подходы силового дня — без процента: их вес ни от какого максимума не считается
  else if (heavy && it.range && k < L) o.range = [Math.max(INJ.reps, it.range[0]), Math.max(INJ.reps, it.range[1])];
  return o;
}
/** План тренировки items со ступенями ks (мышца → ступень): упражнения, которые травма не задевает, — те же. full — сколько подходов у упражнения в обычном плане;
    0 — его в плане нет, дневник предложил добавить: на травмированную мышцу он ничего не добавляет */
export const injPlan = (workouts: Workout[], cfg: Cfg, items: Item[], ks: Record<string, number>, full: (it: Item) => number, slot: string, date: string): Item[] =>
  items.flatMap(it => { const k = stepFor(cfg, it.ex, ks), n = k == null ? 0 : full(it); return k == null ? [it] : n > 0 ? [injItem(workouts, cfg, it, k, n, slot, date)] : []; });
/** Травмы, которые задевают упражнения items: про них вопрос перед тренировкой */
export const injAsk = (workouts: Workout[], cfg: Cfg, items: Item[], date: string) => injActive(workouts, cfg, date).filter(a => items.some(it => hitBy(cfg, it.ex, a.m, a.x)));

/** Боль в подходе: упражнения тренировки d, которые задевает травма мышцы m, на сегодня всё. Записанные подходы остаются, остальные — «не делал»; cur — упражнение,
    на котором заболело: оно прервано, даже если все подходы записаны. Сделанные целиком до него — как были */
export function injStop(d: Workout, cfg: Cfg, m: string, x: Injury, cur: number) {
  d.items.forEach((it, i) => {
    if (it.skip || !hitBy(cfg, it.ex, m, x)) return;
    const own = it.sets.filter(s => !s.warm), left = own.filter(s => s.r == null && !s.skip);
    if (i !== cur && !left.length) return;
    it.inj = it.inj! > 0 ? it.inj : Math.max(1, own.length);
    left.forEach(s => { s.skip = true; });
    if (!own.some(s => s.r != null)) it.skip = true;
  });
}
/** «Завершить»: ступень засчитывается, когда мышцу на ней нагружали или когда нагружать было нечем (вес ступени легче, чем есть на снаряде). Упражнения
    были, а ни одного подхода не записано — тренировки мышцы не было: отметки нет, ступень та же */
export function injClose(d: Workout, cfg: Cfg) {
  if (!d.inj) return;
  for (const m of Object.keys(d.inj)) {
    const x = cfg.inj && cfg.inj[m], own = x ? d.items.filter(it => !it.sore && hitBy(cfg, it.ex, m, x)) : [], load = own.filter(it => !it.skip);
    if (d.inj[m] > 0 && !(load.length ? load.some(it => work(it).length) : own.length)) delete d.inj[m];
  }
  if (!Object.keys(d.inj).length) delete d.inj;
}
/** Травма была раньше, а отмечена только сейчас: законченные тренировки с даты x.on, где мышца m работала, — уже «без нагрузки», их веса планом не служат.
    Возвращает исправленные копии этих тренировок */
export function injPast(workouts: Workout[], cfg: Cfg, m: string, x: Injury): Workout[] {
  const own = workouts.filter(w => !w.open && !w.old), out: Workout[] = [];
  for (const w of own) {
    if (w.date < x.on || !w.items.some(it => hitBy(cfg, it.ex, m, x))) continue;
    const items = w.items.map(it => {
      if (!hitBy(cfg, it.ex, m, x) || it.inj! > 0) return it;
      const was = own.filter(v => v.slot === w.slot && v.date < x.on).map(v => v.items.find(y => y.ex === it.ex)).filter(Boolean).pop(), P = cfg.program, pe = P && P.slots && w.slot && (P.slots[w.slot] || []).find(e => e.ex === it.ex);
      const cnt = (y?: Item) => !y ? 0 : y.inj! > 0 ? y.inj! : y.sets.filter(s => !s.warm).length;
      return Object.assign({}, it, { inj: Math.max(1, cnt(it), was ? cnt(was) : (pe && pe.n) || 0) });
    });
    out.push(Object.assign({}, w, { items, inj: Object.assign({}, w.inj, { [m]: 0 }) }));
  }
  return out;
}
/** «Это не травма»: отметки мышцы m убираются из законченных тренировок. Упражнения, сделанные целиком, снова обычные; прерванные и ушедшие остаются
    помеченными — их веса прошлым разом не служат. Возвращает исправленные копии тренировок */
export function injForget(workouts: Workout[], cfg: Cfg, m: string, x: Injury): Workout[] {
  return workouts.filter(w => !w.open && !w.old && w.date >= x.on && !!w.inj && w.inj[m] != null).map(w => {
    const inj = Object.assign({}, w.inj), v: Workout = Object.assign({}, w);
    delete inj[m];
    if (Object.keys(inj).length) v.inj = inj; else delete v.inj;
    v.items = w.items.map(it => {
      if (!isInj(it) || it.skip || it.sets.some(s => s.skip) || !hitBy(cfg, it.ex, m, x) || stepFor(cfg, it.ex, inj) != null) return it;
      const o = Object.assign({}, it); delete o.inj; return o;
    });
    return v;
  });
}
/** Даты последних тренировок, где мышца m работала, от последней: «Когда случилось?» */
export function injDates(workouts: Workout[], cfg: Cfg, m: string, n = 3): string[] {
  const out: string[] = [];
  for (const w of workouts) if (!w.open && !w.old && w.items.some(it => work(it).length && ((cfg.ex[it.ex] || {} as ExDef).m || {})[m] > 0) && !out.includes(w.date)) out.push(w.date);
  return out.sort().reverse().slice(0, n);
}
/** Подход сделан лёгким весом после травмы: на тренировке w мышцу упражнения it вели по ступени (volume.ts) */
export const injSoft = (w: Workout, it: Item) => isInj(it) && Object.values(w.inj || {}).some(k => k !== 0 && Math.abs(k) < INJ.over);
