/* План следующей тренировки по правилам атлета.
   Перенесено из reference/src/core.js: тела функций без изменений, кроме методики под цель с днями «День N» (rules.ts, решение владельца 24 ноября 2026). */
import { SLOT, SLOTS } from './catalog.ts';
import { DAYS, dayStale, planView } from './days.ts';
import { addDays, dow } from './dates.ts';
import { isCycle, isLight } from './config.ts';
import { e1, estRir, work } from './sets.ts';
import { aheadBand, appRange, appRules, ownGrid, BACK_EX, backEx, barFix, barLow, barOf, BASE_SETS, bodyFloor, byPct, cycleNext, fromMax, HEAVY, heavyOf, isDl, isInj, isSore, jumpsOf, kinMax, lightAim, lightCap, lineLast, lightFor, logMax, onBar, pickOf, rirOf, roleRange, schemePlan, withBody } from './rules.ts';
import type { Jump, LightCap, SchemeOut } from './rules.ts';
import { AUTO, goalOf, goalRange, GOALS, lightOf, progPending, waveOf } from './goals.ts';
import { sessions } from './stats.ts';
import type { Cfg, ExDef, Item, ProgEntry, Range, SessRef, SetRec, Workout } from './types.ts';

/* ---------- planning by the athlete's own rules ---------- */
export function lastSessionItem(workouts: Workout[], exId: string, slot?: string | null, before?: string | null) {
  let same: SessRef | null = null, any: SessRef | null = null, dlSame: SessRef | null = null, dlAny: SessRef | null = null, inSame: SessRef | null = null, inAny: SessRef | null = null;
  for (const w of workouts) {
    if (before && !(w.date < before)) continue;
    if (w.open) continue;
    /* (в эталоне нет) сделанное на травмированную мышцу прошлым разом не служит: план продолжает с весов до травмы. Только когда другого раза нет — упражнение
       появилось после травмы, — берётся последнее сделанное (rules.ts, isInj; injury.ts) */
    if (w.items.some(it => it.ex === exId && isInj(it))) { for (const it of w.items) if (it.ex === exId && work(it).length) { inAny = { w, it }; if (w.slot === slot) inSame = { w, it }; } continue; }
    /* (в эталоне нет) тренировка недели разгрузки — прошлым разом, только когда другой нет: после неё план берёт подходы и веса тренировки до неё (rules.ts, DELOAD) */
    if (isDl(w)) { for (const it of w.items) if (it.ex === exId && it.sets.length) { dlAny = { w, it }; if (w.slot === slot) dlSame = { w, it }; } continue; }
    for (const it of w.items) if (it.ex === exId && it.sets.length && !isSore(it)) { any = { w, it }; if (w.slot === slot) same = { w, it }; }   // (в эталоне нет) ушедшее по боли прошлым разом не служит: день идёт от последнего раза, когда упражнение делали (rules.ts, soreDrop)
  }
  return same || any || dlSame || dlAny || inSame || inAny;
}
export function inferStep(workouts: Workout[], exId: string) {
  const ws: number[] = [];
  for (let i = workouts.length - 1; i >= 0 && ws.length < 24; i--)
    for (const it of workouts[i].items) if (it.ex === exId) for (const s of it.sets) if (!ws.includes(s.w!)) ws.push(s.w!);
  ws.sort((a, b) => a - b);
  let step = 0;
  for (let i = 1; i < ws.length; i++) { const d = +(ws[i] - ws[i - 1]).toFixed(3); if (d > 0 && (!step || d < step)) step = d; }
  return step || 2.5;
}
export const stepOf = (workouts: Workout[], cfg: Cfg, exId: string) => (cfg.ex[exId] && +cfg.ex[exId].step!) || (appRules() && cfg.ex[exId] && +cfg.ex[exId].round!) || inferStep(workouts, exId);   // (в эталоне нет) базовое на двойной прогрессии: шаг его снаряда
/* his formula: reps lost on a weight jump = step% / 2.5, lower bound 8, never narrower than 4 */
export const formulaRange = (w: number, step: number, lo = 8) => w > 0 ? [lo, lo + Math.max(4, Math.round((step / w * 100) / 2.5))] : [lo, lo + 4];
export function suggestSet(prev: SetRec | null | undefined, range: Range, step: number) {
  const [lo, hi] = range;
  if (!prev) return { w: null, rule: 'new', target: [lo, hi] };
  if (prev.r == null) return { w: prev.w, rule: 'repeat', target: [lo, hi] };
  if (prev.r >= hi) return { w: +(prev.w! + step).toFixed(3), rule: 'up', target: [lo, hi] };
  if (prev.r < lo) return { w: Math.max(0, +(prev.w! - step).toFixed(3)), rule: 'down', target: [lo, hi] };
  return { w: prev.w, rule: 'hold', target: [Math.min(hi, prev.r + 1), hi] };
}
export const roundTo = (v: number, q: number) => Math.round(v / q) * q;
export function planCycle(workouts: Workout[], cfg: Cfg, exId: string, before?: string | null) {
  const wv = waveOf(cfg, exId), order = wv.order, first = order[0], ex = cfg.ex[exId] || {} as ExDef, q = +ex.round! || 2.5, bar = barOf(cfg, exId);
  const rq = (v: number) => bar > 0 ? onBar(v, q, bar, 0) : +roundTo(v, q).toFixed(3);   // (в эталоне нет) снаряд с грифом — к ближнему «гриф + шаг × n» (rules.ts, SMALL_BAR)
  const all = sessions(workouts.filter(w => !w.open && (!before || w.date < before)), cfg, exId), ss = all.filter(s => s.item.cyc);
  /* (в эталоне нет) с днями «День N» схема тяжёлого дня — по шагу веса к максимуму: top set + backoff, прямые подходы или двойная прогрессия (rules.ts, schemePlan; 2 декабря 2026) */
  if (appRules() && wv.auto) return schemePlan(cycleOf(), cfg, exId, all.length ? all[all.length - 1] : null, q, bodyFloor(workouts.filter(w => !before || w.date < before), cfg, exId));
  return cycleOf() as ReturnType<typeof cycleOf> & Partial<SchemeOut>;
  function cycleOf() {
  /* (в эталоне нет) с днями «День N» последняя запись упражнения — по двойной прогрессии: расчётный максимум из её подходов (Эпли с поправкой на запас) */
  const fromLog = appRules() && all.length && !all[all.length - 1].item.cyc ? logMax(all[all.length - 1].item, rirOf(cfg, exId)) : null;
  if (!ss.length || fromLog) {                                      // no sessions yet: from the maximum the athlete named, if any
    const tm = fromLog || knownMax(cfg, exId), p0 = wv.pct[first];
    return { reps: first, pct: p0, sets: wv.sets(first), w: tm ? rq(tm * p0 / 100) : null, tm, prev: null, repeat: false, strong: wv.strong, hold: wv.hold, keep: wv.keep, known: !!tm, auto: wv.auto, verdict: wv.auto ? 'start' : undefined };
  }
  const last = ss[ss.length - 1], lr = last.item.cyc!.reps;
  const planned = last.item.sets.filter(s => !s.warm);
  const done = planned.length > 0 && planned.every(s => s.r != null && s.r >= lr) && !last.item.skip;
  const hard = last.sets.some(s => s.q === 0);
  const repeat = !done;
  const A = appRules() ? heavyOf(cfg, exId) : AUTO;               // (в эталоне нет) с днями «День N» — тяжёлый день 3 × 4, у изоляции 3 × 6 (rules.ts, heavyOf)
  const inWave = wv.pct[lr] === last.item.cyc!.pct || (appRules() && wv.auto && last.item.cyc!.pct === A.pct && lr > A.reps && lr <= A.reps + HEAVY.reps);   // the last session was planned by this wave; (в эталоне нет) тяжёлый день с прибавкой повторами
  if (wv.auto && inWave) {
    /* one weight, four by four: the last set says what the next week is */
    const lw = last.top.w, end = planned[planned.length - 1], rz = end && end.q != null ? end.q : null;
    const verdict = !done || hard ? 'down' : rz === 1 ? 'hold' : 'up';
    const N = appRules() ? cycleNext(planned, lr, AUTO.aim, q, A.reps, last.item.skip, bar) : null;   // (в эталоне нет) с днями «День N» решает последний подход: его вес и запас (rules.ts, cycleNext; 2 декабря 2026)
    if (N) return { reps: N.reps, pct: A.pct, sets: A.sets, w: N.w, tm: N.w / (A.pct / 100), prev: last, repeat: false, hard: false, strong: false, hold: false, keep: true, auto: true, verdict: N.verdict, rz: N.marked ? N.rz : null, closed: done, steps: N.steps };   // (в эталоне нет) выводы аудита 6 (rules.ts, heavyStep)
    const w = +(verdict === 'up' ? lw! + q : verdict === 'hold' ? lw! : Math.min(lw! - q, roundTo(lw! * (1 - AUTO.down / 100), q))).toFixed(3);
    return { reps: A.reps, pct: A.pct, sets: A.sets, w, tm: w / (A.pct / 100), prev: last, repeat: false, hard: false, strong: false, hold: false, keep: true, auto: true, verdict, rz, closed: done };
  }
  let reps: number, tm: number | null;
  if (!inWave) { reps = first; tm = last.tm; }                     // the wave was switched: start it from the top on the same maximum
  else if (repeat) { reps = lr; tm = last.tm; }
  else {
    const i = order.indexOf(lr);
    reps = order[(i + 1) % order.length];
    const grows = wv.perCycle ? i === order.length - 1 : true;     // the heavy wave adds once per cycle, the usual one every week
    tm = last.tm! * (grows && !hard ? 1 + wv.inc / 100 : 1);
  }
  const p = wv.pct[reps];
  return { reps, pct: p, sets: wv.sets(reps), w: repeat && inWave ? last.top.w : rq(tm! * p / 100), tm, prev: last, repeat: repeat && inWave, hard, strong: wv.strong, hold: wv.hold, keep: wv.keep, switched: !inWave, auto: wv.auto, verdict: wv.auto ? 'start' : undefined };
  }
}
export function planLight(workouts: Workout[], cfg: Cfg, exId: string, before?: string | null) {
  const ex = cfg.ex[exId] || {} as ExDef, par = ex.of, q = +ex.round! || +((cfg.ex[par!] || {} as ExDef).round)! || 2.5, LIGHT = lightOf(cfg, exId);
  const c = par ? planCycle(workouts, cfg, par, before) : null, tm = c && c.prev ? c.prev.tm : c && c.known ? c.tm : null;
  let min: number | null = null;
  if (!appRules() || withBody(cfg, par!)) {                          // never below the lightest weight ever logged in the lift (body weight in pull-ups); (в эталоне нет) с днями «День N» — только там, где в вес входит тело
    for (const x of workouts) for (const it of x.items) if (it.ex === par) for (const k of work(it)) if (k.w! > 0 && (min == null || k.w! < min)) min = k.w;
  }
  const bar = barOf(cfg, exId);                                     // (в эталоне нет) снаряд с грифом — к ближнему «гриф + шаг × n» (rules.ts, SMALL_BAR)
  const share = (t: number, pct: number) => { const v = bar > 0 ? onBar(t * pct / 100, q, bar, 0) : +roundTo(t * pct / 100, q).toFixed(3); return min != null && v < min ? min : v; };
  let w = tm ? share(tm, LIGHT.pct) : null, steps = 0, verdict: string | null = null, rz: number | null = null, marked = false, held: LightCap['by'] | null = null;
  if (appRules()) {                                                  // (в эталоне нет) лёгкий и средний день — от своего последнего подхода той же таблицей, что тяжёлый (rules.ts, cycleNext; 2 декабря 2026)
    const all = sessions(workouts.filter(x => !x.open && (!before || x.date < before)), cfg, exId), ss = all.filter(s => s.item.cyc), last = all.length && !all[all.length - 1].item.cyc ? null : ss[ss.length - 1];   // после двойной прогрессии при крупном шаге — снова доля максимума (rules.ts, schemeOf)
    const same = last && last.item.cyc!.reps === LIGHT.reps;         // схема дня сменилась (3 × 8 → 3 × 6, 4 декабря 2026) — снова доля максимума: вес на другие повторы прошлый подход не задаёт
    const N = same ? cycleNext(last!.item.sets, last!.item.cyc!.reps, Math.max(0, estRir(last!.item.cyc!.pct, last!.item.cyc!.reps)), q, null, last!.item.skip, bar, lightAim(cfg, exId)) : null;   // цель — запас 2, у дня техники 3 (rules.ts, lightAim)
    if (N) {
      /* легче тяжёлого дня хотя бы на шаг; у top set + backoff — не тяжелее его подходов легче, как их ставит план следующего тяжёлого дня: у них та же задача —
         6 повторов с запасом 2, — а граница «шаг ниже тяжёлого подхода» с ростом веса сжималась в процентах (просьба владельца, 13 декабря 2026; rules.ts, lightCap) */
      const cap = lightCap(c, q);
      verdict = N.verdict; rz = N.rz; marked = N.marked; steps = N.steps;
      w = N.w;
      if (cap && w > cap.w + 1e-9) { w = cap.w; held = cap.by; steps = Math.round((cap.w - N.top) / q); }   // уступка тяжёлому дню — не решение запаса: шаги — к весу плана, бывает и ниже прошлого
      if (min != null && w < min) w = min;
      w = Math.max(barLow(q, bar), +w.toFixed(3));
    }
  }
  return { pct: LIGHT.pct, reps: LIGHT.reps, sets: LIGHT.sets, w, tm, of: par, steps, verdict, rz, marked, held };   // held — граница тяжёлого дня удержала вес (lightWhy)
}
/* ---------- weights the athlete names before there is a journal: a one-rep maximum or a working weight ---------- */
/* the maximum an exercise without sessions is planned from: the named one, else the working weight raised by Epley over its reps plus the method's reserve */
export function knownMax(cfg: Cfg, exId: string, own?: boolean): number | null {
  const e = cfg.ex[exId] || {} as ExDef;
  if (+e.max! > 0) return +e.max!;
  if (!(+e.work! > 0)) { if (own) return null; const k = kinMax(cfg, exId, x => knownMax(cfg, x, true)); return k ? k.max : null; }   // (в эталоне нет) ничего не названо — оценка по похожему упражнению (rules.ts, kinMax); own — только свой названный вес
  const r = +e.workR! > 0 ? +e.workR! : byPct(cfg, exId) ? waveOf(cfg, exId).order[0] : Math.round(((+e.lo! || 8) + (+e.hi! || 12)) / 2);
  return e1(+e.work!, r + rirOf(cfg, exId));                       // (в эталоне нет) с днями «День N» запас по упражнению (вывод 10 аудита)
}
/* the weight a double-progression exercise starts with: the working weight as it is when its reps fit the range,
   else the weight for the middle of the range with the method's reserve, rounded down to the step */
export function startWeight(workouts: Workout[], cfg: Cfg, exId: string, range: Range) {
  const e = cfg.ex[exId] || {} as ExDef, lo = range[0], hi = range[1];
  if (+e.work! > 0 && !(+e.workR! > 0 && (+e.workR! < lo || +e.workR! > hi))) return barFix(cfg, exId, +e.work!);   // (в эталоне нет) снаряд с грифом — названный вес к ближнему на «гриф + шаг × n» (rules.ts, SMALL_BAR)
  const mx = knownMax(cfg, exId);
  if (!mx) return null;
  const step = stepOf(workouts, cfg, exId), bar = barOf(cfg, exId), x = mx / (1 + (Math.round((lo + hi) / 2) + rirOf(cfg, exId)) / 30), v = bar > 0 ? onBar(x, step, bar, -1) : Math.floor(x / step + 1e-6) * step;
  return v > 0 ? +v.toFixed(3) : null;
}
/* what the first plan of an exercise without sessions starts from: { w, tm, pct, reps, src } or null (there is a journal, or nothing is named) */
export function startOf(workouts: Workout[], cfg: Cfg, exId: string): { w: number; tm?: number | null; pct?: number; reps?: number; src: string; of?: string } | null {
  const done = workouts.filter(w => !w.open), e = cfg.ex[exId] || {} as ExDef, own = isLight(cfg, exId) ? cfg.ex[e.of!] || {} as ExDef : e;
  const est = +own.max! > 0 || +own.work! > 0 ? null : kinMax(cfg, isLight(cfg, exId) ? e.of! : exId, x => knownMax(cfg, x, true));   // (в эталоне нет) ничего не названо — оценка по похожему упражнению
  if (lastSessionItem(done, isLight(cfg, exId) ? e.of! : exId, null, null) || !(+own.max! > 0 || +own.work! > 0 || est)) return null;
  const src = +own.max! > 0 ? 'max' : est ? 'est' : 'work', of: { of?: string } = est ? { of: est.of } : {};   // of — от какого упражнения оценка: есть только у оценки
  /* (в эталоне нет) при шаге больше 5% максимума тяжёлый и лёгкий день — двойная прогрессия: старт без процента, на середину диапазона (rules.ts, schemePlan; 2 декабря 2026) */
  if (appRules() && (isLight(cfg, exId) ? byPct(cfg, e.of!) && planCycle(done, cfg, e.of!, null).scheme === 'dp' : byPct(cfg, exId) && planCycle(done, cfg, exId, null).scheme === 'dp')) { const st = hints(done, cfg, exId).start; return st ? Object.assign({ w: st, src }, of) : null; }
  if (isLight(cfg, exId)) { const c = planLight(done, cfg, exId, null); return c.w ? Object.assign({ w: c.w, tm: c.tm, pct: c.pct, reps: c.reps, src }, of) : null; }
  if (byPct(cfg, exId)) { const c = planCycle(done, cfg, exId, null); return c.w ? Object.assign({ w: c.w, tm: c.tm, pct: c.pct, reps: c.reps, src }, of) : null; }
  const w = startWeight(done, cfg, exId, rangeOf(done, cfg, exId));
  return w ? Object.assign({ w, src: +e.work! > 0 && w === barFix(cfg, exId, +e.work!) ? 'work' : src }, of) : null;
}
/** (в эталоне нет) Подход в подсказках плана: jb — свой диапазон при крупном шаге веса, по которому прочитан прошлый раз (rules.ts, jumpBand;
    6 декабря 2026); диапазон подхода этой тренировки — aheadBand от него, прошлого раза и веса подхода. of — пробный подход прошлого раза: номер
    подхода, чей вес он взял (rules.ts, pickOf; 13 декабря 2026) */
export type HintSet = { w: number | null; rule: string; target: number[]; jb?: Jump; of?: number };
/* hints for one exercise in a workout being planned or edited */
export function hints(workouts: Workout[], cfg: Cfg, exId: string, slot?: string | null, before?: string | null) {
  const ex = cfg.ex[exId] || {} as ExDef;
  const p = appRules() && slot ? lineLast(workouts, cfg, exId, slot, before, lastSessionItem(workouts, exId, slot, before), lastSessionItem(workouts, exId, null, before)) : lastSessionItem(workouts, exId, slot, before);   // (в эталоне нет) переехавшее в другой день — с последнего раза в любом дне (rules.ts, lineLast; 10 декабря 2026)
  let step = stepOf(workouts, cfg, exId);
  const g = goalOf(cfg, exId);
  /* (в эталоне нет) тяжёлый и лёгкий день силовой роли при крупном шаге — двойная прогрессия (rules.ts, schemePlan; 2 декабря 2026): диапазон — от схемы базового,
     у лёгкого дня той же ширины от своих повторов; в первый раз и после прямых подходов вес — от того же максимума, на середину диапазона */
  const par = appRules() && isLight(cfg, exId) ? ex.of! : exId, pc = appRules() && cfg.ex[par] && byPct(cfg, par) ? planCycle(workouts, cfg, par, before) : null;
  const dp = pc && pc.scheme === 'dp' && pc.range ? { R: (par === exId ? pc.range : [lightFor(cfg, exId).reps, lightFor(cfg, exId).reps + pc.range[1] - pc.range[0]]) as Range, tm: pc.tm, sets: par === exId ? pc.sets : lightFor(cfg, exId).sets } : null;
  if (dp && par !== exId) step = +((cfg.ex[par] || {} as ExDef).round!) || stepOf(workouts, cfg, par);   // шаг лёгкого дня — снаряда его базового
  const range = dp ? dp.R : appRules() ? appRange(ex, roleRange(workouts, cfg, exId, p, step) ? null : p && p.it.range, p ? p.it.sets.reduce((m, x) => Math.max(m, x.w || 0), 0) : 0, step) : (p && p.it.range) || (g && GOALS[g].lo ? goalRange(g, 0, step) : [ex.lo || 8, ex.hi || 12]);
  const prevSets = p ? p.it.sets.filter(s => !s.warm) : [];
  /* (в эталоне нет) гиперэкстензия для поясницы (выбор владельца, 1 декабря 2026; rules.ts, BACK_EX): 12–15 повторов, вес прошлого раза — без веса, пока атлет сам его не вписал */
  if (backEx(cfg, exId)) { const R: Range = [BACK_EX.lo, BACK_EX.hi]; return { step, range: R, prevDate: p ? p.w.date : null, prevSlot: p ? p.w.slot : null, prevSkipped: p ? p.it.skip : false, prevSets, sets: prevSets.map((s): HintSet => ({ w: s.w == null ? 0 : s.w, rule: 'hold', target: R.slice() })), start: 0 as number | null }; }
  /* (в эталоне нет) прошлый раз упражнение шло по проценту, а теперь — по двойной прогрессии: каждый подход начинается с веса от расчётного максимума прошлого раза */
  const bar = barOf(cfg, exId), onIt = <T extends { w: number | null }>(x: T): T => bar > 0 && x.w != null ? Object.assign(x, { w: barFix(cfg, exId, x.w) }) : x;   // (в эталоне нет) снаряд с грифом: вес прошлого раза не на сетке — к ближнему «гриф + шаг × n» (rules.ts, SMALL_BAR)
  const tm = dp ? (p && p.it.cyc ? dp.tm : null) : appRules() && p && p.it.cyc && !byPct(cfg, exId) ? logMax(p.it, rirOf(cfg, exId)) : null, w0 = tm ? fromMax(tm, range, rirOf(cfg, exId), step, bar) : null;
  /* (в эталоне нет) крупный шаг веса: подход на новом весе держится от 5 повторов, после неудачной попытки растёт до 20 (rules.ts, jumpBand; 6 декабря 2026) */
  const J = !tm && !dp && p ? jumpsOf(workouts, exId, p.w.slot, before, prevSets.length, range, rirOf(cfg, exId), step) : [];
  const jumpSet = (s: SetRec, i: number): HintSet => {
    const j = J[i], g = onIt(suggestSet(s, j ? j.band : range, step)), a = aheadBand(j, s, g.w, range, rirOf(cfg, exId), step);
    return j || a ? Object.assign(g, { target: g.rule === 'hold' ? g.target : a ? a.band.slice() : range.slice(), jb: j || undefined }) : g;
  };
  const sets = prevSets.map((s, i): HintSet => tm ? { w: w0, rule: 'new', target: range.slice() } : jumpSet(s, i));
  /* (в эталоне нет) пробный подход прошлого раза — вес подхода тяжелее после него, каким его ставит план, если своё правило даёт меньше (rules.ts, pickOf; 13 декабря 2026) */
  if (!tm) { const k = pickOf(prevSets, range, rirOf(cfg, exId)); for (let i = k.length - 1; i >= 0; i--) { const u = k[i] >= 0 ? sets[k[i]].w : null; if (u != null && !(sets[i].w != null && sets[i].w! >= u)) sets[i] = { w: u, rule: 'up', target: range.slice(), of: k[i] }; } }   // с конца: подход, за которым идёт пробный, уже догнал свой следующий
  return { step, range, prevDate: p ? p.w.date : null, prevSlot: p ? p.w.slot : null, prevSkipped: p ? p.it.skip : false, prevSets, sets, start: p ? null : dp ? (dp.tm ? fromMax(dp.tm, range, rirOf(cfg, exId), step, bar) : null) : startWeight(workouts, cfg, exId, range), dp: dp ? dp.sets : 0 };
}
export function nextSlot(workouts: Workout[], today?: string | null) {
  const done = workouts.filter(w => !w.open && w.slot);
  if (!done.length) { if (!DAYS.week) return SLOTS[0].id; const d = today ? dow(today) : 1; return SLOTS.slice().sort((a, b) => ((a.dow - d + 7) % 7) - ((b.dow - d + 7) % 7))[0].id; }   // дни без привязки к дням недели: дневник начинается с дня 1
  const i = SLOTS.findIndex(s => s.id === done[done.length - 1].slot);
  return SLOTS[(i + 1) % SLOTS.length].id;
}
export function nextDate(slot: string, today: string, workouts: Workout[]) {
  const want = SLOT[slot].dow, taken = workouts.some(w => w.date === today && !w.open);
  if (!DAYS.week) return taken ? addDays(today, 1) : today;           // дни без привязки к дням недели: тренировка — сегодня, а если сегодняшняя уже записана — завтра
  for (let k = taken ? 1 : 0; k < 8; k++) { const d = addDays(today, k); if (dow(d) === want) return d; }
  return today;
}
/* one exercise of a plan: by its wave, as a light day, or by double progression; `n` fixes the number of sets */
export function makeItem(workouts: Workout[], cfg: Cfg, exId: string, slot: string, date: string, n?: number): Item {
  if (appRules() && (isLight(cfg, exId) || byPct(cfg, exId))) {   // (в эталоне нет) тяжёлый и лёгкий день при крупном шаге — двойная прогрессия по каждому подходу (hints; 2 декабря 2026)
    const h = hints(workouts, cfg, exId, slot, date);
    if (h.dp) {
      const sets = h.sets.slice(0, h.dp).map(x => ({ w: x.w, r: null as number | null }));
      while (sets.length < h.dp) sets.push({ w: sets.length ? sets[sets.length - 1].w : h.start, r: null });
      return ownGrid(cfg, exId, { ex: exId, cyc: null, range: h.range.slice(), sets, note: '', skip: false, rir: null });   // (в эталоне нет) свой шаг упражнения: вес на его сетке (rules.ts, ownGrid; 18 декабря 2026)
    }
  }
  if (isLight(cfg, exId)) {
    const c = planLight(workouts, cfg, exId, date);
    return ownGrid(cfg, exId, { ex: exId, cyc: { pct: c.pct, reps: c.reps }, range: null, sets: Array.from({ length: c.sets }, () => ({ w: c.w, r: null })), note: '', skip: false, rir: null, tm: c.tm ? +c.tm.toFixed(2) : null });
  }
  if (byPct(cfg, exId)) {
    const c = planCycle(workouts, cfg, exId, date), top = appRules() && c.scheme === 'top';   // (в эталоне нет) top set + backoff: первый подход тяжёлый, остальные легче (rules.ts, schemePlan)
    return ownGrid(cfg, exId, { ex: exId, cyc: { pct: c.pct, reps: c.reps }, range: null, sets: Array.from({ length: c.sets }, (_, i) => ({ w: top && i ? c.back! : c.w, r: null })), note: '', skip: false, rir: null, tm: c.keep && c.tm ? +c.tm.toFixed(2) : null });
  }
  const h = hints(workouts, cfg, exId, slot, date);
  let sets = h.sets.map(x => ({ w: x.w, r: null }));
  if (!(n! > 0) && appRules() && (isCycle(cfg, exId) || (cfg.ex[exId] || {} as ExDef).stored === 'cycle')) n = BASE_SETS;  // (в эталоне нет) базовое на двойной прогрессии — четыре подхода; и базовое справочника, которое под «Силой» идёт обычным упражнением (rules.ts)
  if (n! > 0) { if (sets.length > n!) sets = sets.slice(0, n); while (sets.length < n!) sets.push({ w: sets.length ? sets[sets.length - 1].w : h.start, r: null }); }
  return ownGrid(cfg, exId, { ex: exId, cyc: null, range: h.range.slice(), sets, note: '', skip: false, rir: null });
}
export function plan(workouts: Workout[], cfg: Cfg, slot: string, date: string) {
  let tpl: Workout | null = null, dlTpl: Workout | null = null;
  for (const w of workouts) if (!w.open && w.slot === slot && w.date < date && !dayStale(cfg, slot, w)) { if (isDl(w)) dlTpl = w; else tpl = w; }   // дни «День N»: см. dayStale
  if (!tpl) tpl = dlTpl;                                            // (в эталоне нет) тренировка недели разгрузки — шаблоном, только когда другой нет (rules.ts, DELOAD)
  const prog = progPending(cfg, slot, tpl);
  /* (в эталоне нет) ушедшее по боли — с подходами, которые стояли в плане того дня: вес — от последнего раза, когда упражнение делали, а число подходов —
     от плана, иначе упражнение без истории получало бы ноль подходов, а снижение объёма за долгую боль терялось бы (rules.ts, isSore; docs/03, раздел 35); с травмой — так же (isInj; раздел 39) */
  const src: ProgEntry[] = prog ? cfg.program!.slots[slot].filter(e => cfg.ex[e.ex]) : tpl ? planView(tpl).items.map(it => isSore(it) ? { ex: it.ex, n: it.sets.filter(x => !x.warm).length } : isInj(it) ? { ex: it.ex, n: it.inj } : { ex: it.ex }) : [];   // (в эталоне нет) упражнение, заменённое на тренировке, в шаблоне — прежнее (days.ts, planView)
  const items = src.map(e => makeItem(workouts, cfg, e.ex, slot, date, prog || e.n ? e.n : 0));
  return { slot, date, template: prog ? null : tpl ? tpl.id : null, prog, items };
}
/* ---------- a new programme: the current one rebuilt around one priority ---------- */
/* the range the next plan of a double-progression exercise ends up with (its goal may move it) */
export function rangeOf(workouts: Workout[], cfg: Cfg, exId: string) {
  const p = lastSessionItem(workouts.filter(w => !w.open), exId, null, null), ex = cfg.ex[exId] || {} as ExDef, g = goalOf(cfg, exId);
  if (backEx(cfg, exId)) return [BACK_EX.lo, BACK_EX.hi];          // (в эталоне нет) гиперэкстензия для поясницы (1 декабря 2026)
  if (appRules()) { const q = stepOf(workouts, cfg, exId); return appRange(ex, roleRange(workouts, cfg, exId, p, q) ? null : p && p.it.range, p ? p.it.sets.reduce((m, x) => Math.max(m, x.w || 0), 0) : 0, q); }   // (в эталоне нет) по типу упражнения; диапазон силовой роли своим не считается (rules.ts, roleRange; 27 декабря 2026)
  const cur = (p && p.it.range) || [ex.lo || 8, ex.hi || 12];
  if (g && GOALS[g].lo) {
    const top = p ? p.it.sets.reduce((m, x) => Math.max(m, x.w || 0), 0) : 0, R = goalRange(g, top, stepOf(workouts, cfg, exId));
    if (R[0] !== cur[0]) return R;
  }
  return cur;
}
