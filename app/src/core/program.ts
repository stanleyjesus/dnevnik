/* Сборка программы: равномерно, приоритет, пауэрбилдинг.
   Перенесено из reference/src/core.js: тела функций без изменений. */
import { MUSCLE, MUSCLES, SLOT, SLOTS } from './catalog.ts';
import { fmt, list, nSets, plural, signed } from './format.ts';
import { clone } from './records.ts';
import { placed } from './gear.ts';
import { exName, isCycle, isLight, kindOf } from './config.ts';
import { estRir } from './sets.ts';
import { AUTO, goalOf, LIGHT_A } from './goals.ts';
import { lastSessionItem, rangeOf, startOf } from './plan.ts';
import { planned, tally } from './tally.ts';
import { ADDS } from './adapt.ts';
import { DAY_E, DAY_H, DAY_L, DAY_M, DL_LIGHT, SOLO, STRONG } from './strength.ts';
import { STARTER, STARTER_GEAR, lowName } from './starter.ts';
import { DAYS, awayDays, dayNo } from './days.ts';
import { armLift, avoidOf, BACK_EX, backEx, backFree, backSets, zonesOf, prioGroups, VARY_PEN, BASE_SETS, EVEN, swappable, GLUTE_PEN, GLUTE_WORK, HEAVY, HOLD, MAINT, maintAim, maintOf, MAX_EX, ORDER, TIME_EX, TYPE, appEx, appRules, applyRoles, asStored, canTarget, dayGap, dayOrder, fillTop, PAIR_PEN, pairClash, pairIgn, legsOnly, pairSplit, pairsOf, dayLinks, splitDays, splitOn, splitPairs, splitWords, heavyOf, inTime, MANY_EX, OFF_APP, isDeadlift, isoLift, lightFor, LONG_K, moreTime, programRoles, restOf, REST, rirText, roomFor, sameMuscles, stopOf, stretchOf, triadIds, PACE, warmTime, warmSets, freshFor, setCap, capWords, soloDaysOf, evenLifts } from './rules.ts';
import { estMinutes, fmtDur } from './time.ts';
import type { Tally } from './tally.ts';
import type { Roles } from './rules.ts';
import type { Add, BuildOpts, Cfg, Cut, DayOf, ExDef, Fold, LibEntry, Move, MuscleMap, OptOpts, ProgEntry, ProgNote, ProgSlots, Slot, Swap, Workout } from './types.ts';

export function currentSlots(workouts: Workout[], cfg: Cfg) {
  const pl = planned(workouts.filter(w => !w.open), cfg), out: ProgSlots = {};
  for (const sl of SLOTS) {
    const w = pl.t[sl.id];
    out[sl.id] = !w ? [] : w.items.filter(it => cfg.ex[it.ex]).map(it => {
      const e: ProgEntry = { ex: it.ex };
      if (!isCycle(cfg, it.ex) && !isLight(cfg, it.ex)) e.n = it.sets ? it.sets.filter(x => !x.warm).length : (+it.n! || 3);
      return e;
    });
  }
  return out;
}
export const wrapSlots = (slots: ProgSlots) => Object.fromEntries(SLOTS.map(sl => [sl.id, { items: slots[sl.id] || [] }]));
export const progTally = (cfg: Cfg, slots: ProgSlots) => tally(cfg, wrapSlots(slots));
export const ON_DAY: Record<string, string> = { mon: 'в понедельник', wed: 'в среду', fri: 'в пятницу' };
/* muscle priorities a programme can be built around */
export const PRIOS = [
  { id: 'legs', n: 'Ноги и ягодицы', m: ['quads', 'hams', 'glutes'] },
  { id: 'glutes', n: 'Ягодицы', m: ['glutes'] },
  { id: 'upper', n: 'Верх тела', m: ['chest', 'lats', 'upper_back', 'delt_front', 'delt_mid', 'delt_rear', 'biceps', 'triceps'] },
  { id: 'back', n: 'Спина', m: ['lats', 'upper_back', 'delt_rear'] },
  { id: 'chest', n: 'Грудь и плечи', m: ['chest', 'delt_front', 'delt_mid'] },
  { id: 'delts', n: 'Плечи', m: ['delt_front', 'delt_mid', 'delt_rear'] },   // (в эталоне нет) три пучка дельт без груди: решение владельца, 23 ноября 2026
  { id: 'arms', n: 'Руки', m: ['biceps', 'triceps'] }
];
/* a stock exercise for every muscle, used when the athlete's own list has nothing for it */
export const addDef = (k: string) => ADDS.find(a => a.key === k)!.def;
export const LIB: LibEntry[] = [
  { id: 'x_press', def: { n: 'Жим в тренажере на грудь', pat: 'h_push', m: { chest: 1, delt_front: 0.5, triceps: 0.5 } } },
  { id: 'x_pulldown', get def() { return appEx({ n: 'Вертикальная тяга в тренажере', pat: 'v_pull', m: { lats: 1, upper_back: 0.5, biceps: 0.5 } }); } },   // (в эталоне — постоянная карта) в приложении хват — половина подхода: rules.ts, appMap
  { id: 'x_pullover', def: { n: 'Пуловер на верхнем блоке', pat: 'iso', m: { lats: 1 }, lo: 10, hi: 15 } },
  { id: 'x_row', get def() { return appEx({ n: 'Горизонтальная тяга в тренажере', pat: 'h_pull', m: { upper_back: 1, lats: 0.5, delt_rear: 0.5, biceps: 0.5 } }); } },
  { id: 'x_ohp', def: addDef('ohp') },
  { id: 'x_raise', def: { n: 'Махи в стороны', pat: 'iso', m: { delt_mid: 1 }, lo: 10, hi: 20 } },
  { id: 'x_rear', def: addDef('rear') },
  { id: 'x_curl', get def() { return appEx({ n: 'Сгибания на бицепс', pat: 'iso', m: { biceps: 1 } }); } },
  { id: 'x_pushdown', def: { n: 'Разгибания на трицепс на блоке', pat: 'iso', m: { triceps: 1 } } },
  { id: 'x_wrist', def: { n: 'Сгибания кисти', pat: 'iso', m: { forearms: 1 } } },
  { id: 'x_abs', def: addDef('abs') },
  { id: 'x_rdl', get def() { return addDef('rdl'); } },          // (в эталоне — постоянная карта) в приложении разгибатели в ней помогают: rules.ts
  { id: 'x_backext', def: { n: 'Гиперэкстензия', pat: 'hinge', m: { erectors: 1, glutes: 0.5, hams: 0.5 }, lo: 10, hi: 15 } },
  { id: 'x_legext', def: { n: 'Разгибания ног', pat: 'iso', m: { quads: 1 }, lo: 10, hi: 15 } },
  { id: 'x_legcurl', def: { n: 'Сгибания ног', pat: 'iso', m: { hams: 1 }, lo: 10, hi: 15 } },
  { id: 'x_thrust', def: { n: 'Ягодичный мост', pat: 'hinge', m: { glutes: 1, hams: 0.5 } } },
  { id: 'x_calf', def: addDef('calf') }
];
/* Other exercises for the same place in a day. `same` — the main muscles are the same (an exact match of the whole muscle map first);
   `near` — at least one main muscle is shared. Percentage lifts and light days are not offered, a one-sided exercise changes
   for a one-sided one only, and a stock exercise is offered when the athlete's list has nothing with its muscles. */
export function swapsFor(cfg: Cfg, id: string, skip?: string[] | null) {
  const out: { same: Swap[]; near: Swap[] } = { same: [], near: [] }, e = cfg.ex[id];
  if (!e) return out;
  const mainOf = (m: MuscleMap | undefined) => Object.keys(m || {}).filter(k => m![k] >= 1).sort(), key = (m: MuscleMap | undefined) => JSON.stringify(Object.entries(m || {}).filter(x => x[1] > 0).sort());
  const dp = (x: string) => swappable(cfg, x);
  const mine = mainOf(e.m), own = Object.keys(cfg.ex).filter(dp), stop = stopOf(cfg);   // (в эталоне нет) стоп-упражнения в заменах не предлагаются (rules.ts, stopOf)
  const avoid = avoidOf(cfg);                                         // (в эталоне нет) упражнения, где основная мышца «Не тренировать», в заменах не предлагаются (rules.ts, avoidOf)
  const side = (n: string) => /(^|\s)лев/i.test(n) ? 'l' : /(^|\s)прав/i.test(n) ? 'r' : '';                 // the left wrist is not changed for the right one
  if (!mine.length || !dp(id)) return out;
  const pool: Swap[] = own.map(x => ({ id: x, n: cfg.ex[x].n, m: cfg.ex[x].m || {}, uni: !!cfg.ex[x].uni }))
    .concat(LIB.filter(L => !cfg.ex[L.id] && !own.some(x => key(cfg.ex[x].m) === key(L.def.m))).map(L => ({ id: L.id, n: L.def.n, m: L.def.m, uni: !!L.def.uni, def: L.def })));
  for (const c of pool) {
    if (c.id === id || (skip || []).includes(c.id) || c.uni !== !!e.uni || (side(c.n) && side(e.n) && side(c.n) !== side(e.n)) || stop(c.id, c.def)) continue;
    const cm = mainOf(c.m), shared = cm.filter(x => mine.includes(x)).length;
    if (!shared || cm.some(x => avoid[x])) continue;
    /* how alike two muscle maps are: what they share over what they cover together */
    const ks = [...new Set(Object.keys(c.m).concat(Object.keys(e.m || {})))], like = ks.reduce((a, k) => a + Math.min(c.m[k] || 0, e.m[k] || 0), 0) / (ks.reduce((a, k) => a + Math.max(c.m[k] || 0, e.m[k] || 0), 0) || 1);
    if (shared === mine.length && cm.length === mine.length) out.same.push(Object.assign(c, { exact: key(c.m) === key(e.m), like }));
    else out.near.push(Object.assign(c, { shared, main: cm, like }));
  }
  const byName = (a: Swap, b: Swap) => a.n.localeCompare(b.n, 'ru');
  const long = (x: Swap) => stretchOf(cfg.ex[x.id] || x.def);       // (в эталоне нет) с днями «День N» растянутый вариант выше (вывод 3 аудита)
  out.same.sort((a, b) => (b.exact - a.exact) || (b.like! - a.like!) || (long(b) - long(a)) || byName(a, b));
  out.near.sort((a, b) => (b.like! - a.like!) || (long(b) - long(a)) || byName(a, b));
  return out;
}
/* Fit a week to the limits and to one common level.
   Every muscle in the goal aims at `o.level` sets a week, a priority muscle at PRIO_K times that; nobody rises more than two sets above its aim.
   First the limits (a day, the week), then a local search: a shortfall costs more than an excess, so the muscles that got much more than the rest lose sets
   and the ones that lag get them. `noFill` stops after the limits. Percentage lifts are never touched. */
export const PRIO_K = 1.5;
export function optimise(c2: Cfg, slots: ProgSlots, o: OptOpts, define: (id: string, def: ExDef) => void) {
  const z = o.z, ign: Record<string, number> = o.ignore || {}, prio: Record<string, number> = o.prio || {}, lvl = o.level != null ? o.level : z.opt;
  const maint: Record<string, number> = o.maint || {};               // (в эталоне нет) мышцы на поддержании: треть уровня, не меньше четырёх (rules.ts, maintAim)
  const tgt = (m: string) => ign[m] ? 0 : prio[m] ? Math.min(z.high - 2, Math.round(lvl * PRIO_K)) : maint[m] ? maintAim(lvl) : lvl, top = (m: string) => tgt(m) + 2;
  const used = SLOTS.filter(sl => slots[sl.id].length), days = o.allDays || !used.length ? SLOTS.slice() : used;   // allDays: в расчёте все выбранные дни, а не только занятые — при сборке с нуля и всегда с днями «День N»; иначе только те, что заняли базовые
  const dayMax = Math.ceil(o.budget / days.length) + 2, cut: Cut[] = [], fold: Fold[] = [];
  const info = (id: string) => c2.ex[id] || (LIB.find(L => L.id === id) || {} as LibEntry).def || { m: {} } as ExDef;
  const mOf = (id: string) => info(id).m || {};
  const uniF = (id: string) => info(id).uni ? 0.5 : 1;
  const isDp = (id: string) => { const k = kindOf(c2, id); return k === 'compound' || k === 'iso'; };
  const cap = (id: string) => setCap(info(id));                               // (в эталоне нет) с днями «День N» — предел подходов в упражнении (rules.ts, SET_CAP); иначе пять, как у эталона
  /* (в эталоне нет) упражнение, где подходов больше предела (программа, принятая до него), сборка сразу опускает до предела */
  if (appRules()) for (const sl of SLOTS) for (const e of slots[sl.id]) if (e.n && isDp(e.ex) && !backEx(c2, e.ex) && e.n > cap(e.ex)) { e.chg = (e.chg || 0) - (e.n - cap(e.ex)); e.n = cap(e.ex); }
  const stop = stopOf(c2);                                                     // (в эталоне нет) стоп-упражнения сборка не ставит (rules.ts)
  const now = () => progTally(c2, slots);
  const total = (T: Tally) => SLOTS.reduce((a, sl) => a + (T.load[sl.id] || 0), 0);
  const sibling = (L: ProgEntry[], e: ProgEntry) => info(e.ex).uni ? L.find(x => x !== e && info(x.ex).uni && x.n === e.n && JSON.stringify(mOf(x.ex)) === JSON.stringify(mOf(e.ex))) || null : null;
  const step = (L: ProgEntry[], e: ProgEntry, k: number) => { const sb = sibling(L, e); e.n! += k; e.chg = (e.chg || 0) + k; if (sb) { sb.n! += k; sb.chg = (sb.chg || 0) + k; } };
  const weight = (L: ProgEntry[]) => L.reduce((a, e) => a + (info(e.ex).uni ? 0.5 : 1), 0);
  /* an exercise only for muscles left out of the count is the athlete's own business: its sets are in the week, but the search leaves it alone */
  const byHand = (id: string) => { const ms = Object.entries(mOf(id)).filter(x => x[1] > 0); return backEx(c2, id) || (ms.length > 0 && ms.every(x => ign[x[0]])); };   // (в эталоне нет) гиперэкстензию для поясницы поиск тоже не трогает (1 декабря 2026)
  /* how much of an exercise goes to muscles left out of the count: the search prefers a cleaner choice,
     and never brings in a new exercise where such a muscle is a main mover — that would be giving it sets after all */
  /* (в эталоне нет) хват — половина подхода предплечьям во всех тягах и сгибаниях (вывод 2 аудита): чистоте выбора он не мешает, иначе тяги проигрывали бы всему остальному */
  const aside = (id: string) => Object.entries(mOf(id)).reduce((a, x) => a + (ign[x[0]] && !(appRules() && OFF_APP[x[0]] && x[1] < 1) ? x[1] : 0), 0);
  const mainOff = (id: string) => Object.entries(mOf(id)).some(x => x[1] >= 1 && ign[x[0]]);

  /* frequency: a day trains a muscle when it gives it two sets or more (indirect work counts in halves, as everywhere);
     with two or more training days a muscle whose weekly aim allows it should have two such days, not one big one */
  /* (в эталоне нет) с выбранным временем на тренировку второй день весит больше: время заполняется подходами раньше, чем второй день достаётся всем мышцам,
     а он — требование владельца (решение 23 ноября 2026). Штраф за недостающий день 10 вместо 4, и ради второго дня баланс объёма может уступить 3 вместо 0.5 за шаг */
  const FQ = { sets: 2, days: 2, pen: o.time ? 10 : 4, slack: o.time ? 3 : 0.5 };
  const twice = (m: string) => !ign[m] && (o.split && o.split[m] ? o.split[m].length : days.length) >= FQ.days && tgt(m) >= FQ.sets * FQ.days;   // (в эталоне нет) сплит при двух днях подряд: у мышцы один день, второго не ищется
  const trainedDays = (m: string, dOf: DayOf) => SLOTS.filter(sl => dOf(sl.id, m) >= FQ.sets - 0.01).length;
  const thinOf = (dOf: DayOf) => MUSCLES.filter(m => twice(m.id) && trainedDays(m.id, dOf) < FQ.days).map(m => m.id);
  const miss = (dOf: DayOf) => MUSCLES.reduce((a, m) => a + (twice(m.id) ? Math.max(0, FQ.days - trainedDays(m.id, dOf)) : 0), 0);
  /* (в эталоне нет) дни подряд (решение владельца, 25 ноября 2026; rules.ts, pairsOf): мышца, основная в обоих днях пары, стоит поиску PAIR_PEN.
     Шаг, после которого таких мышц меньше, поиск берёт, даже когда объёмы от него не меняются: упражнение переезжает в другой день */
  /* Деление мышц по дням (rules.ts, pairSplit): новое упражнение встаёт и переезжает только в день, где все его основные мышцы могут быть.
     Деления нет (три дня подряд из трёх) — дни считаются как без отметки. (в эталоне нет) При сплите четырёх дней (rules.ts, splitDays) пары — все соседние дни (o.links) */
  /* (в эталоне нет) при четырёх днях без сплита правило касается только ног (выбор владельца «Ноги не подряд», 6 декабря 2026; rules.ts, pairIgn): o.pairIgn — мышцы, которых оно не касается */
  const pIgn = o.pairIgn || ign;
  const split = o.split || null, links = split ? o.links || pairsOf(c2, SLOTS) : [], clashOf = (ids: (d: string) => string[]) => links.length ? pairClash(links, ids, mOf, pIgn).length : 0;
  const allowedIn = (id: string, d: string) => !split || Object.entries(mOf(id)).every(([m, c]) => c < 1 || ign[m] || !split[m] || split[m].includes(d));
  const clashing = (e: ProgEntry, sl: Slot) => links.some(([a, b]) => (a === sl.id || b === sl.id) && Object.entries(mOf(e.ex)).some(([m, c]) => c >= 1 && !pIgn[m] && slots[a === sl.id ? b : a].some(x => (mOf(x.ex)[m] || 0) >= 1)));

  /* 0a. no muscle above the daily limit */
  for (let g = 0; g < 200; g++) {
    const T = now();
    let hit: { sl: Slot; m: string } | null = null;
    for (const sl of SLOTS) { for (const m of MUSCLES) if ((T.day[sl.id][m.id] || 0) > o.dayCap + 0.01) { hit = { sl, m: m.id }; break; } if (hit) break; }
    if (!hit) break;
    const e = slots[hit.sl.id].filter(x => x.n! > 1 && mOf(x.ex)[hit.m] > 0 && !backEx(c2, x.ex)).sort((a, b) => (mOf(b.ex)[hit.m] - mOf(a.ex)[hit.m]) || (b.n! - a.n!))[0];
    if (!e) break;
    step(slots[hit.sl.id], e, -1);
  }
  /* 0b. the week within the budget: sets go first from where a muscle is furthest above its target, priority muscles last */
  for (let g = 0; g < 400 && total(now()) > o.budget + 0.01; g++) {
    const T = now();
    let best: { sc: number; sl: Slot; e: ProgEntry } | null = null;
    const spare = (e: ProgEntry) => Math.min(...Object.entries(mOf(e.ex)).filter(x => x[1] > 0).map(([m, c]) => ign[m] ? 99 : (T.pv[m] || 0) - c * uniF(e.ex) - tgt(m) - (prio[m] ? 3 : 0)));
    for (const sl of SLOTS) for (const e of slots[sl.id]) { if (!e.n || e.n <= 2 || byHand(e.ex)) continue; const sc = spare(e) + 0.05 * T.load[sl.id]; if (!best || sc > best.sc) best = { sc, sl, e }; }
    if (best) { step(slots[best.sl.id], best.e, -1); continue; }
    for (const sl of SLOTS) for (const e of slots[sl.id]) { if (!e.n || byHand(e.ex) || e.pin) continue; const sc = spare(e) + 0.05 * T.load[sl.id]; if (!best || sc > best.sc) best = { sc, sl, e }; }
    if (!best) break;
    const L = slots[best.sl.id], sb = sibling(L, best.e);
    for (const x of [best.e, sb]) if (x) { L.splice(L.indexOf(x), 1); cut.push({ ex: x.ex, sl: best.sl }); }
  }
  /* 0c. (в эталоне нет) с выбранным временем на тренировку ни один день не длиннее него: подходы уходят из дня, который не укладывается, — оттуда,
         где мышца дальше всего выше своей цели; упражнение уходит целиком, когда у всех в этом дне по два подхода. Базовые и лёгкие дни не трогаются.
         (в эталоне нет) В дне сверх десяти упражнений (rules.ts, TIME_EX.day; решение владельца, 25 ноября 2026) уходит упражнение целиком.
         (в эталоне нет) Без выбранного времени — так же сверх девяти (MAX_EX), но только в дне с гиперэкстензией: доводка ставит её в раскладку,
         которую нашёл проход без неё, и в дне с девятью упражнениями её место освобождает упражнение целиком (3 декабря 2026, с пределом четыре подхода) */
  const many = (L: ProgEntry[]) => o.time ? weight(L) > TIME_EX.day + 0.6 : weight(L) > MAX_EX + 0.6 && L.some(e => backEx(c2, e.ex));
  for (let g = 0; (o.time || appRules()) && g < 400; g++) {
    const sl = SLOTS.find(x => slots[x.id].length && ((o.time && !inTime(estMinutes(c2, slots[x.id]), o.time)) || many(slots[x.id])));
    if (!sl) break;
    const T = now(), L = slots[sl.id];
    const spare = (e: ProgEntry) => Math.min(...Object.entries(mOf(e.ex)).filter(x => x[1] > 0).map(([m, c]) => ign[m] ? 99 : (T.pv[m] || 0) - c * uniF(e.ex) - tgt(m) - (prio[m] ? 3 : 0)));
    let best: ProgEntry | null = null, bs = 0;
    if (!many(L)) for (const e of L) { if (!e.n || e.n <= 2 || !isDp(e.ex) || byHand(e.ex)) continue; const sc = spare(e); if (!best || sc > bs) { best = e; bs = sc; } }
    if (best) { step(L, best, -1); continue; }
    for (const e of L) { if (!e.n || !isDp(e.ex) || byHand(e.ex) || e.pin) continue; const sc = spare(e); if (!best || sc > bs) { best = e; bs = sc; } }
    if (!best) break;
    const sb = sibling(L, best);
    for (const x of [best, sb]) if (x) { L.splice(L.indexOf(x), 1); cut.push({ ex: x.ex, sl }); }
  }
  if (o.noFill) return { left: [], cut, fold, once: [], hit: null };
  /* a local search. A shortfall below the aim costs six times more than an excess above aim + 2.
     One step changes one exercise; when a day or the week is full, two at once: a set or an exercise goes and another comes. */
  {
    const same = appRules(), sameM = (a: MuscleMap, b: MuscleMap) => JSON.stringify(Object.entries(a).filter(x => x[1] > 0).sort()) === JSON.stringify(Object.entries(b).filter(x => x[1] > 0).sort());
    const lim = (id: string) => info(id).pat === 'iso' ? 3 : 2;
    const cost = (pv: Record<string, number>) => MUSCLES.reduce((a, m) => { if (ign[m.id]) return a; const v = pv[m.id] || 0, d = tgt(m.id) - v, u = v - top(m.id); return a + (d > 0.25 ? 3 * d * d : 0) + (u > 0.01 ? 0.5 * u * u : 0); }, 0);
    /* two passes: first the volumes alone, to their balance; then the second training day for the muscles that have one,
       with steps that leave that balance as it is */
    /* (в эталоне нет) с днями «День N» и выбранным временем на тренировку потолка в девять упражнений нет: день берёт упражнения и подходы,
       пока укладывается в это время по оценке дневника (estMinutes) — подход с отдыхом, у пары сторон по подходу на каждую, минута на упражнение (rules.ts).
       Второй день мышцы тогда ищется с первого шага: время делят подходы и второй день, и второй день — требование (каждая мышца больше одного раза в неделю) */
    let fq = !!o.time;
    const rest = c2.rest || 120, setSec = (id: string) => { const r = same ? restOf(c2, id, info(id)) : rest; return info(id).uni ? 80 + r : 40 + r; };
    /* (в эталоне нет) с днями «День N» новое упражнение в дне — ещё и его разминочные подходы (rules.ts, WARM, warmTime; решение владельца, 25 ноября 2026; с 2 декабря 2026 — с отдыхом 2 мин перед рабочими),
       а прибавка времени считается по темпу атлета, как и сама оценка дня (estMinutes) */
    const paceK = same ? PACE.k : 1;
    const warmSec = (id: string, d: string) => same ? warmTime(warmSets(c2, id, freshFor(info(id).m, new Set(slots[d].flatMap(e => Object.entries(info(e.ex).m || {}).filter(x => x[1] > 0).map(x => x[0])))))) : 0;   // (в эталоне нет) с днями «День N» — отдых упражнения (rules.ts, restOf)
    /* (в эталоне нет) вывод 8 аудита, без выбранного времени (решение владельца, 25 ноября 2026; rules.ts, MANY_EX): когда поиск больше ничего не находит,
       в дне от шести упражнений упражнение в два подхода отдаёт их другому упражнению на ту же основную мышцу — если баланс недели от этого не хуже,
       второй день ни у кого не пропадает и лимиты дня соблюдены. Слитое в этот день поиск обратно не ставит, и поиск идёт дальше */
    const folding = same && !o.time;
    /* (в эталоне нет) разнообразие и прямая работа на ягодицы (просьба владельца, 28 ноября 2026; rules.ts, GLUTE_WORK): у упражнения, которое уже стоит
       в другом дне, есть замена — другое на те же основные мышцы, которого в программе нет; work — мост и отведение, которые справочник может дать */
    const mainKey = (id: string) => Object.keys(mOf(id)).filter(m => mOf(id)[m] >= 1).sort().join();
    const inWeek = (id: string) => SLOTS.some(x => slots[x.id].some(e => e.ex === id));
    /* многосуставное только на руки (жим узким хватом) — когда у его мышц в неделе уже есть изоляция: отдельная работа на трицепс начинается с неё.
       Руки в приоритете — без этого условия: там нужен объём, а жим узким даёт его сразу трём мышцам приоритета (rules.ts, armLift) */
    const mainsOf = (id: string) => Object.keys(mOf(id)).filter(m => mOf(id)[m] >= 1);
    const isoIn = (ids: (d: string) => string[], id: string) => mainsOf(id).every(m => prio[m] || SLOTS.some(x => ids(x.id).some(e => info(e).pat === 'iso' && (mOf(e)[m] || 0) >= 1)));
    const nowIds = (d: string) => slots[d].map(e => e.ex);
    const armOk = (id: string, def: ExDef) => !armLift(def) || isoIn(nowIds, id);
    /* и изоляция, ради которой оно встало, не уходит из недели, пока оно стоит: armBad — сколько таких упражнений осталось без неё */
    const armBad = (ids: (d: string) => string[]) => SLOTS.reduce((a, x) => a + ids(x.id).filter(id => armLift(info(id)) && !isoIn(ids, id)).length, 0);
    const poolOf = () => Object.keys(c2.ex).filter(id => isDp(id) && !c2.ex[id].uni && !stop(id) && armOk(id, info(id)) && !backEx(c2, id)).concat(LIB.filter(L => !c2.ex[L.id] && !L.def.uni && !stop(L.id, L.def) && armOk(L.id, L.def) && !backEx(c2, L.id, L.def) && !Object.keys(c2.ex).some(id => isDp(id) && sameM(mOf(id), L.def.m))).map(L => L.id));   // (в эталоне нет) без стоп-упражнений; гиперэкстензию для поясницы ставит сборка (buildProgram)
    const work = same && o.glutes ? GLUTE_WORK.filter(g => poolOf().some(id => !mainOff(id) && g.is(info(id)))) : [];
    const unmet = (ids: (d: string) => string[]) => work.filter(g => !SLOTS.some(x => ids(x.id).some(id => g.is(info(id))))).length;
    const foldOnce = () => {
      if (!folding) return false;
      const T = now(), vol0 = cost(T.pv), miss0 = miss((d, m) => T.day[d][m] || 0), unmet0 = unmet(nowIds), arm0 = armBad(nowIds);
      let best: { sc: number; sl: Slot; a: ProgEntry; b: ProgEntry } | null = null;
      for (const sl of days) {
        const L = slots[sl.id];
        if (weight(L) < MANY_EX - 0.01) continue;
        const ok = (e: ProgEntry) => !!e.n && isDp(e.ex) && !byHand(e.ex) && !info(e.ex).uni;
        for (const b of L) {
          if (!ok(b) || b.n! > 2 || b.pin) continue;
          for (const a of L) {
            if (a === b || !ok(a) || a.n! + b.n! > cap(a.ex) || !Object.entries(mOf(b.ex)).some(([m, c]) => c >= 1 && !ign[m] && (mOf(a.ex)[m] || 0) >= 1)) continue;
            const i = L.indexOf(b), nb = b.n!;
            a.n! += nb; L.splice(i, 1);
            const T2 = now(), vol = cost(T2.pv), fine = vol <= vol0 + 0.01 && miss((d, m) => T2.day[d][m] || 0) <= miss0 && unmet(nowIds) <= unmet0 && armBad(nowIds) <= arm0
              && !MUSCLES.some(m => (T2.day[sl.id][m.id] || 0) > Math.max(o.dayCap, T.day[sl.id][m.id] || 0) + 0.01 || (!ign[m.id] && (T2.pv[m.id] || 0) > (T.pv[m.id] || 0) + 0.01 && (T2.pv[m.id] || 0) > z.high + 0.01));
            a.n! -= nb; L.splice(i, 0, b);
            const sc = vol0 - vol + 0.01 * (stretchOf(info(a.ex)) - stretchOf(info(b.ex))) + 0.001 * (a.n! - nb);   // при равном балансе остаётся растянутый вариант (вывод 3), потом то, где подходов больше
            if (fine && (!best || sc > best.sc + 1e-9)) best = { sc, sl, a, b };
          }
        }
      }
      if (!best) return false;
      const L = slots[best.sl.id];
      step(L, best.a, best.b.n!); L.splice(L.indexOf(best.b), 1);
      fold.push({ ex: best.b.ex, sl: best.sl, into: best.a.ex, n: best.b.n!, was: !best.b.isNew || !!best.b.from });
      return true;
    };
    for (let g = 0; g < 360; g++) {
      const T = now(), tot = total(T), dNow = (d: string, m: string) => T.day[d][m] || 0, vol0 = cost(T.pv), base = vol0 + (fq ? FQ.pen * miss(dNow) : 0) + PAIR_PEN * clashOf(d => slots[d].map(e => e.ex)) + GLUTE_PEN * unmet(nowIds);
      const sec = o.time ? Object.fromEntries(SLOTS.map(sl => [sl.id, estMinutes(c2, slots[sl.id]) * 60])) : null;
      if (base < 0.01) { if (fq) { if (foldOnce()) continue; break; } fq = true; continue; }
      const pool = poolOf(), armN = armBad(nowIds);
      /* (в эталоне нет) разнообразие: другое упражнение на те же основные мышцы, которого в программе нет; want — мост или отведение, которого в неделе нет */
      const other = (id: string) => same && pool.some(x => x !== id && !inWeek(x) && !mainOff(x) && mainKey(x) === mainKey(id) && stretchOf(info(x)) >= stretchOf(info(id)));   // растянутый вариант не меняется на нерастянутый (вывод 3 аудита)
      const lack = work.filter(g => !SLOTS.some(x => slots[x.id].some(e => g.is(info(e.ex))))), want = (id: string) => lack.some(g => g.is(info(id)));
      const nDays = (id: string) => SLOTS.filter(x => slots[x.id].some(e => e.ex === id)).length;
      /* a step up is worth trying only for a muscle that is short, a step down alone only for one that is above the top */
      const short: Record<string, number> = {}, above: Record<string, number> = {};
      for (const m of MUSCLES) { if (ign[m.id]) continue; const v = T.pv[m.id] || 0; if (tgt(m.id) - v > 0.25) short[m.id] = 1; if (v - top(m.id) > 0.01) above[m.id] = 1; }
      const hits = (id: string, set: Record<string, number>) => Object.entries(mOf(id)).some(([m, c]) => c > 0 && set[m]);
      /* a muscle with one training day: work for it is worth trying on a day that does not train it yet */
      const thin: Record<string, number> = {}; if (fq) for (const m of thinOf(dNow)) thin[m] = 1;
      const fills = (id: string, sl: Slot) => Object.entries(mOf(id)).some(([m, c]) => c > 0 && thin[m] && dNow(sl.id, m) < FQ.sets - 0.01);
      const less: Move[] = [], more: Move[] = [];
      for (const sl of days) {
        const L = slots[sl.id], seen: ProgEntry[] = [];
        for (const e of L) {
          if (!e.n || !isDp(e.ex) || seen.includes(e) || byHand(e.ex)) continue;
          const sb = sibling(L, e);
          if (info(e.ex).uni && !sb) continue;
          if (sb) seen.push(sb);
          const a = { sl, e, id: e.ex, f: uniF(e.ex) * (sb ? 2 : 1) };
          if (e.n < cap(e.ex) && (hits(e.ex, short) || fills(e.ex, sl))) more.push(Object.assign({ dn: 1, dw: 0, pen: (e.n >= 4 ? 0.3 : 0) + 0.5 * aside(e.ex) }, a));
          if (e.n > 2) less.push(Object.assign({ dn: -1, dw: 0, pen: 0 }, a));
          if (e.n > 3) less.push(Object.assign({ dn: -2, dw: 0, pen: 0 }, a));       // two sets at once: they can move to another day as a new exercise
          if (!e.pin) less.push(Object.assign({ dn: -e.n, dw: -1, pen: e.isNew ? 0.1 : 0.8, drop: true }, a));     // an exercise the build put on its day for a reason stays there
        }
        /* (в эталоне нет) с днями «День N» в день не ставится второе упражнение с теми же мышцами: подходы прибавляются в том, что уже стоит.
           Иначе два варианта одного движения по два подхода занимают два места из девяти, и поиск застревает ниже достижимого уровня (rules.ts) */
        const twin = (id: string) => same && L.some(e => sameM(mOf(e.ex), mOf(id)));
        for (const id of pool) if ((hits(id, short) || fills(id, sl) || want(id)) && !mainOff(id) && allowedIn(id, sl.id) && !L.some(e => e.ex === id) && !twin(id) && !cut.some(c => c.ex === id && c.sl === sl) && !fold.some(c => c.ex === id && c.sl === sl)) more.push({ sl, e: null, id, f: uniF(id), dn: 2, dw: 1, pen: (c2.ex[id] ? 0.4 : 0.5) + 0.3 * aside(id) - LONG_K * stretchOf(info(id)), add: true });   // (в эталоне нет) растянутый вариант раньше (вывод 3 аудита)
      }
      const rate = (list: Move[]) => {
        const dt = list.reduce((a, x) => a + x.dn * x.f, 0);
        if (dt > 0.01 && tot + dt > o.budget + 0.01) return null;
        const pv = Object.assign({}, T.pv), dayM: Record<string, Record<string, number>> = {}, load: Record<string, number> = {}, wt: Record<string, number> = {};
        for (const a of list) {
          const k = a.dn * a.f, d = a.sl.id;
          load[d] = (load[d] || 0) + k; wt[d] = (wt[d] || 0) + a.dw; dayM[d] = dayM[d] || {};
          for (const [m, c] of Object.entries(mOf(a.id))) if (c > 0) { pv[m] = (pv[m] || 0) + c * k; dayM[d][m] = (dayM[d][m] || 0) + c * k; }
        }
        for (const d of Object.keys(load)) {
          if (load[d] > 0.01 && T.load[d] + load[d] > dayMax + 0.01) return null;
          if (wt[d] > 0 && weight(slots[d]) + wt[d] > (sec ? TIME_EX.day : MAX_EX) + 0.6) return null;   // (в эталоне нет) с выбранным временем — не больше десяти (rules.ts)
          if (sec) { const s = list.reduce((a, x) => a + (x.sl.id === d ? x.dn * setSec(x.id) + x.dw * 60 + (x.dw > 0 ? warmSec(x.id, d) : 0) : 0), 0); if (s > 0.01 && !inTime((sec[d] + (s + (sec[d] ? 0 : 300)) * paceK) / 60, o.time!)) return null; }   // (в эталоне нет) новому упражнению — его разминка, всё — по темпу атлета
          for (const [m, v] of Object.entries(dayM[d])) if (v > 0.01 && (T.day[d][m] || 0) + v > o.dayCap + 0.01) return null;
        }
        for (const a of list) if (a.add && nDays(a.id) - list.filter(x => x.drop && x.id === a.id).length + 1 > lim(a.id)) return null;
        /* (в эталоне нет) с выбранным временем на мышцу — не больше двух упражнений (у приоритета трёх), второе — когда в первом уже три подхода (rules.ts, roomFor) */
        if (sec) for (const a of list) if (a.add) {
          const L = slots[a.sl.id].filter(e => !list.some(x => x.drop && x.e === e)), sets = (e: ProgEntry) => e.n! + list.reduce((t, x) => t + (x.e === e && !x.drop ? x.dn : 0), 0);
          if (!roomFor(L, a.id, mOf, prio, ign, sets)) return null;
        }
        for (const m of Object.keys(pv)) if (!ign[m] && pv[m] > (T.pv[m] || 0) + 0.01 && pv[m] > z.high + 0.01) return null;
        /* a second day is not bought with the balance of the week: a step that the volumes themselves do not pay for
           may not lift any muscle above its top, nor leave one short */
        const vol = cost(pv);
        if (vol > vol0 - 0.01) {
          if (vol > vol0 + FQ.slack) return null;
          for (const m of Object.keys(pv)) if (!ign[m] && pv[m] > (T.pv[m] || 0) + 0.01 && pv[m] > top(m) + 0.01) return null;
        }
        const after = (d: string) => slots[d].filter(e => !list.some(x => x.drop && x.sl.id === d && (x.e === e || sibling(slots[d], x.e!) === e))).map(e => e.ex).concat(list.filter(x => x.add && x.sl.id === d).map(x => x.id));
        if (armBad(after) > armN) return null;   // (в эталоне нет) жим узким хватом не остаётся без изоляции на трицепс (rules.ts, armLift)
        return base - vol - (fq ? FQ.pen * miss((d, m) => (T.day[d][m] || 0) + ((dayM[d] || {})[m] || 0)) : 0) - PAIR_PEN * clashOf(after) - GLUTE_PEN * unmet(after) - list.reduce((a, x) => a + x.pen + (x.add && !x.from && nDays(x.id) - list.filter(y => y.drop && y.id === x.id).length > 0 && other(x.id) ? VARY_PEN : 0), 0) - 0.002 * dt;   // (в эталоне нет) то же упражнение в другом дне, когда есть замена, стоит VARY_PEN (rules.ts)
      };
      let best = null as { sc: number; list: Move[] } | null;
      const take = (list: Move[]) => { const sc = rate(list); if (sc != null && sc > 0.15 && (!best || sc > best.sc)) best = { sc, list }; };
      for (const a of more) take([a]);
      for (const a of less) if (hits(a.id, above)) take([a]);
      if (!best) for (const a of less) for (const b of more) if (a.e !== b.e) take([a, b]);
      /* the second pass may also carry an exercise over to another day as it is: the week's volumes stay, the days change */
      if (fq || links.length) for (const sl of days) for (const e of slots[sl.id]) {
        if (!e.n || !isDp(e.ex) || byHand(e.ex) || e.pin || info(e.ex).uni || !((fq && hits(e.ex, thin)) || clashing(e, sl))) continue;   // (в эталоне нет) и упражнение, из-за которого мышца основная в двух днях подряд
        for (const to of days) if (to !== sl && allowedIn(e.ex, to.id) && !slots[to.id].some(x => x.ex === e.ex || (same && sameM(mOf(x.ex), mOf(e.ex)))) && !cut.some(c => c.ex === e.ex && c.sl === to))   // (в эталоне нет) и не в день, где уже стоит упражнение с теми же мышцами
          take([{ sl, e, id: e.ex, f: 1, dn: -e.n, dw: -1, pen: 0.3, drop: true, to }, { sl: to, e: null, id: e.ex, f: 1, dn: e.n, dw: 1, pen: 0, add: true, n: e.n, from: sl }]);
      }
      if (!best) { if (fq) { if (foldOnce()) continue; break; } fq = true; continue; }
      for (const a of best.list) {
        const L = slots[a.sl.id];
        if (a.add) {
          if (!c2.ex[a.id]) define(a.id, clone((LIB.find(x => x.id === a.id) || {} as LibEntry).def));
          const e: ProgEntry = { ex: a.id, n: a.n || 2, isNew: true };
          if (a.from) e.from = a.from.id;                               // carried over from another day, not new to the programme
          if (kindOf(c2, a.id) === 'iso') L.push(e);
          else { let i = 0; L.forEach((x, j) => { const k = kindOf(c2, x.ex); if (k === 'base' || k === 'light' || k === 'compound') i = j + 1; }); L.splice(i, 0, e); }
        } else if (a.drop) { for (const x of [a.e, sibling(L, a.e!)]) if (x) { L.splice(L.indexOf(x), 1); if (!x.isNew || x.from) cut.push({ ex: x.ex, sl: a.sl, to: a.to ? a.to.id : null }); } }
        else step(L, a.e!, a.dn);
      }
    }
    /* half a set short still counts as level: indirect work comes in halves */
    const T = now(), left = MUSCLES.filter(m => !ign[m.id] && (T.pv[m.id] || 0) < tgt(m.id) - 0.75).map(m => m.id);
    const over = MUSCLES.filter(m => !ign[m.id] && !maint[m.id] && (T.pv[m.id] || 0) > top(m.id) + 1.25).map(m => m.id);   // (в эталоне нет) мышца на поддержании выше своей цели — попутная работа, а не перекос
    return { left, over, cut, fold, once: thinOf((d, m) => T.day[d][m] || 0), hit: left.length ? (total(T) >= o.budget - 1.5 ? 'budget' : 'full') : null };
  }

}
/* One step for one muscle in a draft programme: dir +1 adds a set (or a two-set exercise when nothing fits), -1 takes one away.
   o: { z, ignore, budget, dayCap }. Returns { ok, text } and changes `slots` in place. */
export function nudgeMuscle(c2: Cfg, slots: ProgSlots, m: string, dir: number, o: OptOpts, define: (id: string, def: ExDef) => void) {
  const info = (id: string) => c2.ex[id] || (LIB.find(L => L.id === id) || {} as LibEntry).def || { m: {} } as ExDef, mOf = (id: string) => info(id).m || {}, uniF = (id: string) => info(id).uni ? 0.5 : 1;
  const T = progTally(c2, slots), tot = SLOTS.reduce((a, sl) => a + (T.load[sl.id] || 0), 0), ign: Record<string, number> = o.ignore || {};
  const pair = (L: ProgEntry[], e: ProgEntry) => info(e.ex).uni ? L.find(x => x !== e && info(x.ex).uni && x.n === e.n && JSON.stringify(mOf(x.ex)) === JSON.stringify(mOf(e.ex))) || null : null;
  const label = (id: string, sl: Slot, sb?: ProgEntry | null) => exName(c2, id) + (sb ? ' и ' + exName(c2, sb.ex) : '') + ' (' + sl.s.toLowerCase() + ')';
  if (dir < 0) {
    let best: { sc: number; sl: Slot; e: ProgEntry } | null = null;
    for (const sl of SLOTS) for (const e of slots[sl.id]) {
      const c = mOf(e.ex)[m] || 0;
      if (!e.n || c <= 0 || (o.keep && o.keep(sl, e)) || backEx(c2, e.ex)) continue;   // (в эталоне нет) упражнение, которое атлет только что выбрал заменой, «−» не трогает (balance.ts); гиперэкстензию для поясницы — тоже
      /* the purest exercise for this muscle first: the neighbours should lose as little as possible, least of all those not yet in the working zone */
      const others = Object.entries(mOf(e.ex)).filter(([x, v]) => x !== m && v > 0 && !ign[x]);
      const side = others.reduce((a, x) => a + x[1], 0), harm = others.filter(([x, v]) => (T.pv[x] || 0) - v * uniF(e.ex) < o.z.opt).reduce((a, x) => a + x[1], 0);
      const sc = c * 3 - 0.5 * side - 0.5 * harm + 0.05 * e.n + 0.01 * T.load[sl.id];
      if (!best || sc > best.sc) best = { sc, sl, e };
    }
    if (!best) return { ok: false, text: SLOTS.some(sl => slots[sl.id].some(e => !e.n && (mOf(e.ex)[m] || 0) > 0)) ? (appRules() ? 'Эту мышцу нагружают только базовые и лёгкие дни: число подходов в них постоянное' : 'Эту мышцу нагружают только упражнения по процентам: число подходов в них задаёт волна') : 'В программе нет упражнений на эту мышцу' };
    const L = slots[best.sl.id], sb = pair(L, best.e);
    if (best.e.n! <= 1) { for (const x of [best.e, sb]) if (x) L.splice(L.indexOf(x), 1); return { ok: true, text: 'Убрано: ' + label(best.e.ex, best.sl, sb) }; }
    for (const x of [best.e, sb]) if (x) { x.n!--; x.chg = (x.chg || 0) - 1; }
    return { ok: true, text: '−1 подход: ' + label(best.e.ex, best.sl, sb) };
  }
  const sameM = (a: MuscleMap, b: MuscleMap) => JSON.stringify(Object.entries(a).filter(x => x[1] > 0).sort()) === JSON.stringify(Object.entries(b).filter(x => x[1] > 0).sort());
  const isDp = (id: string) => { const k = kindOf(c2, id); return k === 'compound' || k === 'iso'; };
  const days = SLOTS.filter(sl => slots[sl.id].length).length ? SLOTS.filter(sl => slots[sl.id].length) : SLOTS.slice();
  const stop = stopOf(c2);                                                     // (в эталоне нет) стоп-упражнение кнопка «+» не ставит
  /* (в эталоне нет) и упражнение, где основная — мышца «Не тренировать» (просьба владельца, 29 ноября 2026; rules.ts, avoidOf): выравнивание после замены
     в программе и на тренировке поднимает трицепс подходом, а не отжиманиями на брусьях, когда грудь отмечена */
  const avoid = avoidOf(c2), shun = (m0: MuscleMap) => Object.keys(m0).some(x => avoid[x] && m0[x] >= 1);
  const pool = Object.keys(c2.ex).filter(id => isDp(id) && !c2.ex[id].uni && !stop(id) && !shun(mOf(id)) && !backEx(c2, id)).concat(LIB.filter(L => !c2.ex[L.id] && !stop(L.id, L.def) && !shun(L.def.m) && !Object.keys(c2.ex).some(id => isDp(id) && sameM(mOf(id), L.def.m))).map(L => L.id));
  let best = null as { sc: number; sl: Slot; id: string; isAdd: boolean } | null, why = '', full = 0;                              // full: 1 — the week is full, 2 — one set is free but a new exercise takes two
  const rate = (sl: Slot, id: string, sets: number, isAdd: boolean) => {
    const c = mOf(id)[m] || 0, cost = sets * uniF(id), ms = Object.entries(mOf(id)).filter(x => x[1] > 0);
    if (c < (isAdd ? 1 : 0.5)) return;
    if (tot + cost > o.budget + 0.01) { full = Math.max(full, tot + 1 <= o.budget + 0.01 ? 2 : 1); return; }
    if (ms.some(([x, v]) => (T.day[sl.id][x] || 0) + v * cost > o.dayCap + 0.01)) { why = why || 'мешает лимит ' + o.dayCap + ' подходов на мышцу за тренировку'; return; }
    if (ms.some(([x, v]) => !ign[x] && x !== m && (T.pv[x] || 0) + v * cost > o.z.high + 0.01)) { why = why || 'соседние мышцы уже у верха рабочей зоны'; return; }
    if (o.fits && !o.fits(sl, id, sets, isAdd)) { why = why || o.fitsWhy || ''; return; }   // (в эталоне нет) после замены: день не длиннее времени, дни подряд не хуже (balance.ts)
    /* the purest exercise first, so the neighbours gain as little as possible; a new exercise only when the ones in the programme do not fit */
    const others = ms.filter(([x]) => x !== m), side = others.reduce((a, x) => a + x[1], 0), over = others.filter(([x]) => !ign[x] && (T.pv[x] || 0) >= o.z.opt).reduce((a, x) => a + x[1], 0);
    const sc = c * 2 - 0.3 * side - 0.3 * over - 0.012 * T.load[sl.id] - (isAdd ? 0.8 + 0.04 * slots[sl.id].length - LONG_K * stretchOf(info(id)) + (appRules() && !o.keep && SLOTS.some(x => slots[x.id].some(e => e.ex === id)) ? 0.3 : 0) : 0);   // (в эталоне нет) растянутый вариант раньше; то, чего в неделе ещё нет, — раньше (rules.ts, VARY_PEN), кроме выравнивания после замены (keep, balance.ts): там важнее вернуть объём, а повтор допустим, когда без него объём хуже
    if (!best || sc > best.sc) best = { sc, sl, id, isAdd };
  };
  for (const sl of days) {
    const L = slots[sl.id];
    for (const e of L) { if (!e.n || e.n >= setCap(info(e.ex)) || !isDp(e.ex) || backEx(c2, e.ex)) continue; if (info(e.ex).uni && !pair(L, e)) continue; rate(sl, e.ex, info(e.ex).uni ? 2 : 1, false); }   // (в эталоне нет) гиперэкстензия для поясницы — 2 подхода, «+» её не трогает
    /* a new exercise goes where the day is shorter; the athlete asked for it, so a long day is no reason to refuse */
    for (const id of pool) { if (L.some(e => e.ex === id)) continue; rate(sl, id, 2, true); }
  }
  if (!best) return { ok: false, text: full === 2 ? 'Свободен один подход, а новому упражнению нужно два: убавь ещё подход у другой мышцы'
    : full ? 'Свободных подходов нет: все ' + o.budget + ' в неделю распределены. Сначала убавь другой мышце кнопкой «−»'
    : 'Добавить некуда: ' + (why || 'в днях нет места, а в подходящих упражнениях уже ' + capWords()) };
  const L = slots[best.sl.id];
  if (best.isAdd) {
    if (!c2.ex[best.id]) define(best.id, clone((LIB.find(x => x.id === best!.id) || {} as LibEntry).def));
    const e = { ex: best.id, n: 2, isNew: true };
    if (kindOf(c2, best.id) === 'iso') L.push(e); else { let i = 0; L.forEach((x, j) => { const k = kindOf(c2, x.ex); if (k === 'base' || k === 'light' || k === 'compound') i = j + 1; }); L.splice(i, 0, e); }
    return { ok: true, text: 'Новое упражнение: ' + label(best.id, best.sl) + ', 2 подхода' };
  }
  const e = L.find(x => x.ex === best!.id), sb = pair(L, e!);
  for (const x of [e, sb]) if (x) { x.n!++; x.chg = (x.chg || 0) + 1; }
  return { ok: true, text: '+1 подход: ' + label(best.id, best.sl, sb) };
}
export function buildProgram(workouts: Workout[], cfg: Cfg, opts?: BuildOpts) {
  opts = opts || {};
  const done = workouts.filter(w => !w.open), z = cfg.zones, cfg0 = cfg;
  /* (в эталоне нет) Цели «Силы» и «Гибрида» с днями «День N» (решение владельца, 24 ноября 2026, пункт 8 вопросов сборки; rules.ts): по проценту идёт только
     цель — одно упражнение из списка или «Пауэрлифтерская тройка» (triad); под «Силой» остальные базовые справочника — обычные упражнения по двойной
     прогрессии. Сборка считает от справочника, как он сохранён (роли принятой программы сняты, asStored), и даёт ему роли новой цели; цели нет
     в справочнике — она берётся из встроенного и уходит в create. «Сейчас» (cur, before) — по ролям принятой программы, cfg0 */
  const byRole = appRules() && !opts.manual, tri = byRole && !!opts.strength && !!opts.triad && !opts.focus;
  /* (в эталоне нет) Два движения цели (просьба и выбор владельца, 1 декабря 2026; docs/03, раздел 29): под «Силой» и в «Гибриде» вторым выбирается ещё одно
     движение из того же списка (opts.lifts). У каждого — свой тяжёлый и лёгкий день, как у тройки; в «Гибриде» у каждого ещё и упражнение на массу.
     Под «Силой» мышцам обоих движений — в полтора раза больше, как одному */
  const pairIds = byRole && !tri && !opts.focus ? [...new Set((opts.lifts || []).filter(id => canTarget(cfg, id)))].slice(0, 2) : [], two = pairIds.length === 2, multi = tri || two;
  const aims = byRole ? (tri ? triadIds(cfg) : two ? pairIds : canTarget(cfg, opts.focus) ? [opts.focus!] : []) : [], added: Record<string, ExDef> = {};
  const aimAt = (id: string) => { const i = aims.indexOf(id); return i < 0 ? aims.length : i; };   // (в эталоне нет) движения цели — в своём порядке, остальное после них
  /* (в эталоне нет) «Гибрид» с остальными базовыми «как подсобка» (opts.others 'plain'; решение владельца, 25 ноября 2026, вывод 5 аудита): они идут обычными
     многосуставными по двойной прогрессии, как под «Силой», — экран выбирает это по умолчанию */
  const roles: Roles | null = aims.length ? { on: aims, plain: tri || !!opts.strength || opts.others === 'plain' } : null;
  if (byRole) {
    cfg = asStored(cfg);
    for (const id of aims) if (!cfg.ex[id]) {
      const def = added[id] = clone(STARTER[id]), g = def.gear;
      if (g && !cfg.gear[g] && STARTER_GEAR[g]) cfg.gear[g] = { n: STARTER_GEAR[g].n, step: STARTER_GEAR[g].step, own: true };   // свой снаряд встроенного списка: подтягивания, шаг 1 кг
      cfg.ex[id] = appEx(placed(cfg, Object.assign({ n: id }, def)));   // (в эталоне нет) карта — как у справочника в приложении: хват, присед (rules.ts, appMap)
    }
    applyRoles(cfg, roles);
  }
  const mix2 = two && !opts.strength;                                 // (в эталоне нет) «Гибрид» с двумя движениями: два дня на силу и упражнение на массу у каждого
  const focus = opts.focus && isCycle(cfg, opts.focus) ? opts.focus : null, hold = (!!focus || mix2) && opts.others !== 'grow';
  let strong = !focus && !!opts.strength;                             // силовой режим (в эталоне его нет: решение владельца, 19 ноября 2026); без базовых в программе он ничего не значит
  const solo = !!focus && !!opts.strength;                            // сила в одном базовом (в эталоне нет: решение владельца, 19 ноября 2026): оно идёт до трёх дней в неделю, дня «на массу» нет, подсобка — как в силовом режиме
  const group = !focus && !strong && !mix2 && prioGroups(PRIOS, opts.prio, cfg.ignore) || null, caps = cfg.caps;   // (в эталоне нет) с днями «День N» — до двух групп (prioGroups)
  const budget = Math.max(10, Math.min(caps.week, +opts.budget! > 0 ? +opts.budget! : caps.week));
  /* (в эталоне нет) упражнений в дне — от времени на тренировку (решение владельца, 23 ноября 2026): с днями «День N» и выбранным временем день заполняется,
     пока укладывается в него; без времени и с таблицей дней эталона — девять упражнений (rules.ts). moreT — следующее время из списка: его называют заметки,
     когда в дне больше не помещается. Без выбранного времени его не советуют: время задаёт и лимит недели «по времени», а он может выйти меньше нынешнего */
  const time = appRules() && +opts.time! > 0 ? +opts.time! : 0, moreT = time ? moreTime(time) : 0;
  const long = time ? 'в ' + fmtDur(time) + ' на тренировку больше не помещается' : 'в каждой тренировке уже по девять упражнений';
  const cur = currentSlots(done, cfg0), before = progTally(cfg0, cur);
  /* (в эталоне нет) «Сила: <упражнение>» с днями «День N»: мышцы цели — в приоритете, в полтора раза выше остальных; у изоляции два дня движения, а не три
     (решение владельца, 24 ноября 2026, пункт 8; strength.ts, ISO) */
  const mainsOf = (id: string) => Object.keys(cfg.ex[id].m || {}).filter(m => cfg.ex[id].m[m] >= 1 && !cfg.ignore[m]);
  const aimM = solo && byRole ? mainsOf(focus!) : two && strong ? [...new Set(pairIds.flatMap(mainsOf))] : [], soloDays = solo && appRules() ? soloDaysOf(cfg, focus!, SLOTS.length) : STRONG.days, easyOn = solo && appRules() && soloDays > SOLO.days;   // (в эталоне нет) с днями «День N» — два дня: тяжёлый и лёгкий (решение владельца, 25 ноября 2026; strength.ts, SOLO)
  /* числа тяжёлого и лёгкого дня цели; (в эталоне нет) с днями «День N» — «Новая схема» (решение владельца, 24 ноября 2026; strength.ts): тяжёлый 3 × 4 на 83%,
     лёгкий 3 × 8 на 75%, у изоляции 3 × 6 на 79% и 3 × 10 на 71%; с 4 декабря 2026 лёгкий — 3 × 6 на 79%, у изоляции 3 × 8 на 75% */
  const AH = focus && appRules() ? heavyOf(cfg, focus) : AUTO, AL = !appRules() ? LIGHT_A : focus ? lightFor(cfg, focus) : DAY_L;   // (в эталоне нет) у становой лёгкий день 3 × 6 на 79% (rules.ts, lightFor)
  /* (в эталоне нет) дни «День N»: «Сейчас» — вся нынешняя неделя, вместе с днями, которых в выбранной неделе нет, пока в них что-то стоит.
     Иначе при переходе с трёх дней на два «было» оказалось бы заниженным, а спад читался бы как рост */
  const away = awayDays(done, cfg0);
  let awaySets = 0;
  for (const d of away) {
    const t = progTally(cfg0, { [SLOTS[0].id]: d.items });
    for (const key of ['pv', 'ps', 'pp'] as const) for (const m of Object.keys(t[key])) before[key][m] = (before[key][m] || 0) + t[key][m];
    for (const m of Object.keys(t.prim)) before.prim[m] = true;
    awaySets += t.load[SLOTS[0].id] || 0;
  }
  /* by hand: the programme as it stands, to be edited in the page */
  if (opts.manual) return { manual: true, focus: null, others: null, name: (cfg.program && cfg.program.name) || 'Своя программа', slots: clone(cur), cur, goals: {} as Record<string, string | null>, create: {} as Record<string, ExDef>, notes: [] as ProgNote[], cfg: clone(cfg), before, after: away.length ? progTally(cfg, cur) : before, same: !away.length, away: awaySets, dropped: [] as string[], dropFrom: [] as string[], triad: null as string[] | null, lifts: null as string[] | null };
  const c2 = clone(cfg), slots = clone(byRole ? currentSlots(done, cfg) : cur), goals: Record<string, string | null> = {}, create: Record<string, ExDef> = clone(added), notes: ProgNote[] = [];   // (в эталоне нет) дни — по ролям новой цели
  if (byRole && c2.backEx !== false) c2.backEx = true;            // (в эталоне нет) гиперэкстензию ставит сборка дневника и до принятия программы (rules.ts, backOn; 3 декабря 2026)
  const note = (t: string, x?: string) => notes.push({ t, x });
  /* (в эталоне нет: решение владельца, 19 ноября 2026) дни без привязки к дням недели: в заметках «в день 2» вместо «в среду»;
     сколько дней выбрал атлет, столько и тренировочных — пустой день сборка занимает */
  const onDay = (id: string) => DAYS.week ? ON_DAY[id] : 'в день ' + dayNo(id), everyDay = !DAYS.week, NUM = ['', 'один', 'два', 'три', 'четыре'];
  const all = () => SLOTS.flatMap(sl => slots[sl.id]);
  const inProg = (id: string): any => all().some(e => e.ex === id);
  const now = () => progTally(c2, slots);
  const nm = (id: string) => exName(c2, id);
  const mOf = (id: string) => (c2.ex[id] || {} as ExDef).m || {};
  const setGoal = (id: string, g: string | null) => { goals[id] = g || null; if (g) c2.ex[id].goal = g; else delete c2.ex[id].goal; };
  const define = (id: string, def: ExDef) => { create[id] = def; c2.ex[id] = placed(c2, Object.assign({ n: id }, def)); };
  /* (в эталоне нет) порядок упражнений в дне (rules.ts, dayOrder; шаг в конце сборки) — здесь, а не только в конце: с выбранным временем порядок меняет
     разминку (первое упражнение на мышцу — с разминочными подходами), и день, который укладывался во время, после перестановки мог не уложиться
     (на встроенном справочнике с мышцами в приоритете — на 2–5 минут). Поэтому попытка уровня проверяет время уже переставленных дней (attempt, settle) */
  const ownM = MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => m.id), pmO = group && !ownM.every(m => group.m.includes(m)) ? group.m.filter(m => !cfg.ignore[m]) : aimM.length && !ownM.every(m => aimM.includes(m)) ? aimM : [];
  const mainsE = (e: ProgEntry) => Object.entries(mOf(e.ex)).filter(x => x[1] >= 1).map(x => x[0]);
  const worksE = (e: ProgEntry) => Object.entries(mOf(e.ex)).filter(x => x[1] > 0).map(x => x[0]);   // и помогающие: жим на грудь и жим на плечи не подряд (7 декабря 2026)
  /* (в эталоне нет) у «Гибрида» с двумя движениями первыми — оба: тяжёлый день одного, за ним лёгкий день другого, до остальных базовых (1 декабря 2026) */
  const goalIds = focus ? [focus] : mix2 ? aims : [], lightGoal = (e: ProgEntry) => mix2 && aims.some(g => e.ex === g + '_light');
  const tierE = (e: ProgEntry) => { const k = kindOf(c2, e.ex); return backEx(c2, e.ex) ? ORDER.rest + 2 : lightGoal(e) ? ORDER.goal + 0.5 : goalIds.some(g => e.ex === g || e.ex === g + '_light' || e.ex === g + '_mid' || e.ex === g + '_easy') ? ORDER.goal : k === 'base' ? ORDER.base : k === 'light' ? ORDER.light : (e.pin || mainsE(e).some(m => pmO.includes(m)) ? ORDER.prio : ORDER.rest) + (k === 'iso' ? 1 : 0); };
  const sideE = (e: ProgEntry) => (c2.ex[e.ex] || {} as ExDef).uni ? JSON.stringify(Object.entries(mOf(e.ex)).sort()) : null;
  const warmE = (e: ProgEntry, fresh: boolean) => warmSets(c2, e.ex, fresh);   // и без лишней разминки: развести упражнения, не удлиняя день (7 декабря 2026)
  const orderOf = (L: ProgEntry[]) => dayOrder(L, tierE, mainsE, sideE, worksE, warmE);
  /* a day for a new exercise: no heavy work for the same muscles that day, at most one new exercise a day, the shortest day first */
  const pickDay = (def: ExDef, skip?: ((sl: Slot) => boolean) | null) => {
    const T = now();
    const clash = (sl: Slot) => slots[sl.id].some(e => kindOf(c2, e.ex) !== 'iso' && Object.entries(def.m).some(([m, c]) => c >= 1 && mOf(e.ex)[m] > 0)) ? 1 : 0;
    const days = SLOTS.filter(sl => slots[sl.id].length && !(skip && skip(sl)) && !slots[sl.id].some(e => e.isNew && !isLight(c2, e.ex)));
    days.sort((a, b) => (clash(a) - clash(b)) || (T.load[a.id] - T.load[b.id]));
    return days[0] || null;
  };
  /* his own order: the percentage lifts first, then the rest; a new multi-joint exercise goes right after them, an isolation one to the end */
  const insert = (sl: Slot, e: ProgEntry) => {
    const L = slots[sl.id];
    if (kindOf(c2, e.ex) === 'iso') { L.push(e); return; }
    let i = 0;
    L.forEach((x, j) => { const k = kindOf(c2, x.ex); if (k === 'base' || k === 'light') i = j + 1; });
    L.splice(i || Math.min(1, L.length), 0, e);
  };
  const existing = (a: Add) => {
    for (let i = done.length - 1; i >= 0; i--) for (const it of done[i].items) if (a.cover(cfg.ex[it.ex])) return it.ex;
    return Object.keys(cfg.ex).find(id => a.cover(cfg.ex[id])) || null;
  };

  /* (в эталоне нет) Стоп-упражнения (решение владельца, 25 ноября 2026; rules.ts, stopOf): то, что стоит в днях, сборка меняет на первую замену
     на те же мышцы (swapsFor, где стоп-упражнений нет), а базовое или упражнение без замены убирает. Цель «Силы» и «Гибрида» атлет выбрал сам — она остаётся.
     (просьба владельца, 29 ноября 2026; rules.ts, avoidOf) Упражнение, где основная — мышца «Не тренировать», сборка убирает: замены на те же мышцы
     у него нет по смыслу, а базовое, которое стоит в днях, иначе осталось бы (базовые сборка не трогает). Цель «Силы» и «Гибрида» остаётся и здесь */
  const stop = stopOf(c2), avoid = avoidOf(c2), shunned = (id: string) => Object.entries((c2.ex[id] || {} as ExDef).m || {}).some(([x, v]) => avoid[x] && v >= 1);
  for (const sl of SLOTS) {
    const L = slots[sl.id];
    for (let i = L.length - 1; i >= 0; i--) {
      const e = L[i];
      if (e.ex === opts.focus || aims.includes(e.ex)) continue;
      if (shunned(e.ex)) { L.splice(i, 1); note(nm(e.ex) + ' — не в программе (' + sl.s.toLowerCase() + ')', 'Не тренировать: упражнения, где основная мышца отмечена, сборка не ставит.'); continue; }
      if (!stop(e.ex)) continue;
      const k = kindOf(c2, e.ex), sw = k === 'compound' || k === 'iso' ? swapsFor(c2, e.ex, L.map(x => x.ex)) : null, to = sw && sw.same.concat(sw.near).find(x => !isCycle(c2, x.id));   // (в эталоне нет) базовое сюда не встаёт: в «Массе» сборка базовые сама не ставит
      if (to) { if (!c2.ex[to.id]) define(to.id, clone(to.def!)); L[i] = Object.assign({}, e, { ex: to.id, was: e.ex }); note(nm(e.ex) + ' → ' + nm(to.id) + ' (' + sl.s.toLowerCase() + ')', 'Стоп-упражнение: сборка его не ставит. Вместо него — упражнение на те же мышцы.'); }
      else { L.splice(i, 1); note(nm(e.ex) + ' — не в программе (' + sl.s.toLowerCase() + ')', 'Стоп-упражнение: сборка его не ставит, а замены на те же мышцы в справочнике нет.'); }
    }
  }
  /* 0. (в эталоне этого шага нет: решение владельца, 19 ноября 2026) Порядок «сначала базовое, потом остальное» действует и в программе,
        собранной с нуля: упражнения по волне из справочника встают по одному в день, каждое первым (приоритетное — в понедельник).
        Приоритетное базовое, которого в программе ещё нет, встаёт первым в тренировочный день без другого базового, в самый лёгкий. */
  const scratch = SLOTS.every(sl => !slots[sl.id].length), put: string[] = [];
  /* (в эталоне нет) неделя перекладывается под другое число дней: дней не три или в неделе появился пустой день */
  const reshape = everyDay && (SLOTS.length !== 3 || (!scratch && SLOTS.some(sl => !cur[sl.id].length)));
  /* (в эталоне нет) Базовых больше, чем дней (решение владельца, 23 ноября 2026; правило приложения, rules.ts): с днями «День N» в тренировке
     одно базовое — лишнее не встаёт вторым, а уходит из программы с заметкой. Каким жертвовать, выбирает атлет (opts.drop, по порядку); без выбора —
     то, что по правилу оказалось бы лишним. Приоритетное базовое не уходит. Тем, чем принятая программа пожертвовала (program.drop),
     сборка возвращает, когда дней снова хватает */
  /* (в эталоне нет) В «Массе» базовые идут по двойной прогрессии, а под «Силой: <упражнение>» по проценту идёт одно упражнение: жертвовать там нечем,
     и списка «Без базового» нет (решение владельца, 24 ноября 2026, пункт 8). Правило действует в «Гибриде» и в силе нескольких движений */
  const oneBase = appRules() && !solo && (!!focus || strong || mix2), dropped: string[] = [], dropFrom: string[] = [], mine = (opts.drop || []).filter(id => isCycle(cfg, id) && id !== focus && !(multi && aims.includes(id)));
  let rivals = 0;
  const pickOut = (all: string[], byRule: string[]) => {            // byRule: первым — то, что по правилу лишнее всего
    const cands = [...new Set(all)];                                 // одно базовое, поставленное руками в два дня, — одно
    if (cands.length <= SLOTS.length) return [] as string[];
    rivals = cands.length;
    const keep = (id: string) => id === focus || (multi && aims.includes(id));   // (в эталоне нет) движения цели — тоже: их атлет выбрал сам
    for (const id of cands) if (!keep(id) && !dropFrom.includes(id)) dropFrom.push(id);
    const out = [...new Set(mine.concat(byRule).filter(id => cands.includes(id) && !keep(id)))].slice(0, cands.length - SLOTS.length);
    dropped.push(...out);
    return out;
  };
  /* (в эталоне нет) В «Массе» — и с мышцами в приоритете, и «Всем поровну» — базовые справочника с нуля сами не встают (решение владельца, 25 ноября 2026):
     силовой роли у них там нет (пункт 8), и первым в дне им стоять незачем — упражнения подбираются по мышцам из остального справочника.
     Базовые, которые в программе уже стоят, остаются; в «Силе» и «Гибриде» — как было */
  if (scratch && !(appRules() && !focus && !opts.strength && !mix2)) {
    const ls = Object.keys(cfg.ex).filter(id => isCycle(cfg, id) && (id === focus || aims.includes(id) || (!stop(id) && !shunned(id))));   // (в эталоне нет) стоп-упражнение и «Не тренировать» с нуля не встают; цель атлет выбрал сам
    if (focus) { ls.splice(ls.indexOf(focus), 1); ls.unshift(focus); }
    if (multi) ls.sort((a, b) => aimAt(a) - aimAt(b));   // (в эталоне нет) тройка встаёт по дням в своём порядке: приседания, жим лежа, становая; два движения — первыми, в порядке выбора
    if (oneBase) for (const id of pickOut(ls, ls.slice().reverse())) ls.splice(ls.indexOf(id), 1);   // с нуля лишнее — последнее по списку
    /* (в эталоне нет) без привязки к трём дням: если базовых больше, чем дней, остальные встают вторыми по кругу — не больше двух в день
       (с правилами приложения лишних уже нет: они ушли выше) */
    const room = everyDay && !oneBase ? SLOTS.length * 2 : SLOTS.length;
    /* (в эталоне нет) два движения цели — в дни с самыми ровными промежутками между тяжёлым и лёгким днём (выбор владельца, 8 декабря 2026; rules.ts, evenLifts):
       при трёх днях — первый и последний, средний остаётся дню на массу */
    const ev = two && appRules() && SLOTS.length >= 3 && ls.slice(0, 2).every(id => aims.includes(id)) ? evenLifts(SLOTS.length, 2, (a, b) => dayGap(cfg0, SLOTS, SLOTS[a].id, SLOTS[b].id), () => true, () => true, [], [], () => []) : null;
    const order = ev ? ev.H.concat(SLOTS.map((_, i) => i).filter(i => !ev.H.includes(i))) : SLOTS.map((_, i) => i);
    const dayAt = (i: number) => SLOTS[order[i % SLOTS.length]];
    ls.slice(0, room).forEach((id, i) => { slots[dayAt(i).id].push({ ex: id }); put.push(id); });
    if (put.length) note('Базовые — первыми в своих днях: ' + put.map((id, i) => nm(id) + ' (' + dayAt(i).s.toLowerCase() + (i >= SLOTS.length ? ', вторым' : '') + ')').join(', '), 'Программа собрана с нуля, поэтому ' + (appRules() ? 'базовые' : 'упражнения по волне') + ' встали по одному в день и первыми: сначала базовое на свежие силы, потом остальное.' + (put.length > SLOTS.length ? ' Базовых больше, чем дней, поэтому ' + list(put.slice(SLOTS.length).map(nm)) + ' — вторым упражнением.' : '') + (ls.length > room ? ' Дней ' + NUM[SLOTS.length] + ', поэтому не поместились: ' + list(ls.slice(room).map(nm)) + '.' : ''));
  }
  /* 0б. (в эталоне нет) Дней в неделе стало меньше: базовые, стоявшие в днях, которых больше нет, переезжают в оставшиеся — в день без лёгкого дня
         этого же базового, где базовых меньше, и встают после них. «Стояло в дне» — то, что в нём действует сейчас (awayDays): принятая программа,
         пока по ней в этом дне не тренировались, иначе последняя тренировка дня. Базовое, которое атлет убрал из дня сам, не возвращается */
  const movedFrom: Record<string, string> = {}, incoming: { x: string; d: string }[] = [];
  if (everyDay && !scratch) for (const d of away) for (const it of d.items) {
    const x = it.ex, lift = isCycle(cfg, x);
    /* (в эталоне нет) под «Силой» базовое справочника, которое не цель, — обычное упражнение, но и оно переезжает, а не пропадает вместе с днём (пункт 8) */
    if (!(lift || (cfg.ex[x] && cfg.ex[x].stored === 'cycle')) || inProg(x)) continue;
    if (oneBase && lift) { if (!incoming.some(v => v.x === x)) incoming.push({ x, d: d.id }); continue; }   // с правилами приложения встанет ниже, если ему хватит дня
    const T0 = now(), nBase = (sl: Slot) => slots[sl.id].filter(e => { const k = kindOf(cfg, e.ex); return k === 'base' || k === 'light'; }).length;
    const own = (sl: Slot) => slots[sl.id].some(e => isLight(cfg, e.ex) && cfg.ex[e.ex].of === x) ? 1 : 0;
    const day = SLOTS.slice().sort((a, b) => (own(a) - own(b)) || (nBase(a) - nBase(b)) || (T0.load[a.id] - T0.load[b.id]))[0];
    slots[day.id] = slots[day.id].filter(e => !(isLight(cfg, e.ex) && cfg.ex[e.ex].of === x));   // тяжёлый и лёгкий день одного базового в одной тренировке не стоят
    let at = 0;
    slots[day.id].forEach((e, k) => { const kind = kindOf(cfg, e.ex); if (kind === 'base' || kind === 'light') at = k + 1; });
    slots[day.id].splice(at, 0, { ex: x }); put.push(x); movedFrom[x] = d.id;
    note(nm(x) + ' — ' + onDay(day.id), 'Дней в неделе стало меньше, а это базовое стояло в дне, которого больше нет. Оно переехало сюда.');
  }
  /* 0в. (в эталоне нет) Дней в неделе стало больше: появился день без упражнений, а в другом стоят два базовых — второе переезжает в пустой день */
  if (everyDay && !scratch) for (const sl of SLOTS) {
    if (slots[sl.id].length) continue;
    const from = SLOTS.find(d => slots[d.id].filter(e => kindOf(cfg, e.ex) === 'base').length > 1);
    if (!from) break;
    const bases = slots[from.id].filter(e => kindOf(cfg, e.ex) === 'base'), e = bases[bases.length - 1];
    slots[from.id].splice(slots[from.id].indexOf(e), 1); slots[sl.id].push({ ex: e.ex }); put.push(e.ex); movedFrom[e.ex] = from.id;
    note(nm(e.ex) + ' — ' + onDay(sl.id), 'В неделе есть день без упражнений, а в другом дне стояли два базовых. Второе переехало сюда.');
  }
  /* 0г. (в эталоне нет) Одно базовое в тренировке (см. выше). Спорят за дни базовые, что стоят в днях, базовые из дней вне недели (шаг 0б),
         те, которыми принятая программа пожертвовала, и приоритетное, которого в программе нет. Лишних по правилу — сначала того, чем жертвовали,
         потом из дня вне недели, потом стоящее в своём дне не первым базовым, потом — с конца недели. Оставшиеся новые встают в день без
         другого базового: туда, где нет лёгкого дня этого же базового и лёгких дней меньше, при равенстве — в самый лёгкий. Если атлет убрал
         не то, что стояло вторым, второе базовое из дня, где их два, переезжает в день, оставшийся без базового */
  /* (в эталоне нет) В «Массе» лишних базовых нет: то, чем программа жертвовала, возвращается, а базовые из дней вне недели переехали шагом 0б (решение владельца,
     24 ноября 2026, пункт 8). Под «Силой: <упражнение>» базовые справочника — обычные упражнения: возвращать нечего */
  if (appRules() && !scratch) {
    const isHeavy = (e: ProgEntry) => kindOf(cfg, e.ex) === 'base', nLift = (sl: Slot) => slots[sl.id].filter(e => { const k = kindOf(cfg, e.ex); return k === 'base' || k === 'light'; }).length;
    const P = cfg.program, back = ((P && P.drop) || []).filter((id, i, a) => a.indexOf(id) === i && isCycle(cfg, id) && id !== focus && !inProg(id) && !incoming.some(v => v.x === id));
    const lone = (multi ? aims : focus ? [focus] : []).filter(x => !inProg(x) && !incoming.some(v => v.x === x));   // их ставит шаг ниже
    const inDays = SLOTS.flatMap(sl => slots[sl.id].filter(isHeavy).map((e, j) => ({ x: e.ex, j })));
    const out = !oneBase ? [] : pickOut(inDays.map(v => v.x).concat(incoming.map(v => v.x), back, lone),
      back.concat(incoming.slice().reverse().map(v => v.x), inDays.filter(v => v.j > 0).reverse().map(v => v.x), inDays.filter(v => !v.j).reverse().map(v => v.x)));
    for (const x of out) for (const sl of SLOTS) slots[sl.id] = slots[sl.id].filter(e => e.ex !== x && !(isLight(cfg, e.ex) && cfg.ex[e.ex].of === x));   // вместе со своим лёгким днём
    const place = (x: string) => {
      const T0 = now(), free = SLOTS.filter(sl => !slots[sl.id].some(isHeavy)), own = (sl: Slot) => slots[sl.id].some(e => isLight(cfg, e.ex) && cfg.ex[e.ex].of === x) ? 1 : 0;
      const day = (free.length ? free : SLOTS).slice().sort((a, b) => (own(a) - own(b)) || (nLift(a) - nLift(b)) || (T0.load[a.id] - T0.load[b.id]))[0];
      slots[day.id] = slots[day.id].filter(e => !(isLight(cfg, e.ex) && cfg.ex[e.ex].of === x));   // тяжёлый и лёгкий день одного базового в одной тренировке не стоят
      let at = 0;
      slots[day.id].forEach((e, k) => { const kind = kindOf(cfg, e.ex); if (kind === 'base' || kind === 'light') at = k + 1; });
      slots[day.id].splice(at, 0, { ex: x }); put.push(x);
      return day;
    };
    if (oneBase) for (const v of incoming) if (!out.includes(v.x)) { const day = place(v.x); movedFrom[v.x] = v.d; note(nm(v.x) + ' — ' + onDay(day.id), 'Дней в неделе стало меньше, а это базовое стояло в дне, которого больше нет. Оно переехало сюда.'); }
    const grew = !!P && Object.keys(P.slots).length < SLOTS.length;   // программа принята на меньшее число дней
    for (const x of back) if (!out.includes(x)) { const day = place(x); note(nm(x) + ' — ' + onDay(day.id), !oneBase ? 'Этим базовым программа жертвовала, когда дней не хватало. В «Массе» базовые идут по двойной прогрессии, и жертвовать ими не нужно: оно вернулось в программу.' : (grew ? 'Дней в неделе стало больше. Этим базовым программа жертвовала, потому что дней не хватало, — оно вернулось' : 'Этим базовым программа жертвовала, а теперь в списке «Без базового» выбрано другое. Оно вернулось') + ' в день без другого базового.'); }
    /* (в эталоне нет) У тройки и двух движений цели тяжёлые дни — в разных тренировках (docs/03, раздел 29, пункт 2), даже когда ничего не убрано:
       движения, которые уже стояли в одном дне (одно — целью прежней программы, другое — подсобкой), иначе становились тяжёлыми оба в этом дне
       (ошибка, найденная владельцем 1 декабря 2026). Переезжает второе: сначала базовое не из цели, потом то, что стоит в дне позже */
    if (out.length || multi) for (let g = 0; g < SLOTS.length; g++) {
      const two = SLOTS.find(sl => slots[sl.id].filter(isHeavy).length > 1);
      if (!two || !SLOTS.some(sl => !slots[sl.id].some(isHeavy))) break;
      const hv = slots[two.id].filter(x => isHeavy(x) && x.ex !== focus), e = hv.filter(x => !aims.includes(x.ex)).pop() || hv.pop()!;
      slots[two.id].splice(slots[two.id].indexOf(e), 1);
      const day = place(e.ex), stay = slots[two.id].find(x => isHeavy(x) && aims.includes(x.ex));
      movedFrom[e.ex] = movedFrom[e.ex] || two.id;
      note(nm(e.ex) + ' — ' + onDay(day.id), multi && aims.includes(e.ex) && stay ? 'У каждого движения цели свой тяжёлый день, и они стоят в разных тренировках, а в дне ' + dayNo(two.id) + ' тяжёлым уже идёт ' + nm(stay.ex) + '. Оно переехало сюда из дня ' + dayNo(two.id) + '.'
        : 'В тренировке одно базовое, а этот день остался без базового. Оно переехало сюда из дня ' + dayNo(two.id) + '.');
    }
  }
  if (dropped.length) {
    const many = dropped.length > 1, num = (n: number) => NUM[n] || String(n);
    note('Не в программе: ' + list(dropped.map(nm)), 'Базовых ' + num(rivals) + ', а дней ' + num(SLOTS.length) + ': в тренировке одно базовое, второе шло бы уже не на свежие силы. ' + (many ? 'Какие убрать, выбирается в списках' : 'Какое убрать, выбирается в списке') + ' «Без базового» над днями программы. Когда дней станет больше, ' + (many ? 'они вернутся в программу сами.' : 'оно вернётся в программу само.'));
  }
  /* (в эталоне нет) у «Силы: пауэрлифтерская тройка» так встаёт каждое движение тройки, которого в программе нет: по порядку тройки */
  for (const x of scratch ? [] : (multi ? aims : focus ? [focus] : []).filter(x => !inProg(x) && !dropped.includes(x))) {
    const T0 = now(), open = SLOTS.filter(sl => everyDay || slots[sl.id].length), free = open.filter(sl => !slots[sl.id].some(e => kindOf(cfg, e.ex) === 'base'));
    /* (в эталоне нет) с днями «День N» тяжёлый день не встаёт туда, где стоит лёгкий день этого же базового */
    const own = (sl: Slot) => everyDay && slots[sl.id].some(e => isLight(cfg, e.ex) && cfg.ex[e.ex].of === x) ? 1 : 0;
    const day = (free.length ? free : open).sort((a, b) => (own(a) - own(b)) || (T0.load[a.id] - T0.load[b.id]))[0];
    if (everyDay) slots[day.id] = slots[day.id].filter(e => !(isLight(cfg, e.ex) && cfg.ex[e.ex].of === x));
    slots[day.id].unshift({ ex: x }); put.push(x);
    note(nm(x) + ' — в программу ' + onDay(day.id), (tri ? 'В программе этого движения не было. Оно в тройке' : two ? 'В программе этого движения не было. Оно — одно из двух движений цели' : byRole ? 'В программе этого упражнения не было. Оно — цель программы' : 'В программе этого упражнения не было. Оно в приоритете') + ', поэтому встало первым — в день ' + (free.length ? 'без другого базового.' : 'с наименьшей нагрузкой.'));
  }

  /* 1. a light day belongs to the priority lift only */
  const midOk = (e: ProgEntry) => !cfg.ex[e.ex].mid && (!cfg.ex[e.ex].easy || (easyOn && cfg.ex[e.ex].of === focus));   // (в эталоне нет) среднего дня сборка больше не ставит: «Сила: <движение>» — два дня (решение владельца, 25 ноября 2026; strength.ts, SOLO); день техники — только у «Силы: <движение>» в три дня (4 декабря 2026)
  const stays = (e: ProgEntry) => !isLight(cfg, e.ex) || (((focus && cfg.ex[e.ex].of === focus) || (strong && isCycle(cfg, cfg.ex[e.ex].of!) && inProg(cfg.ex[e.ex].of!)) || (mix2 && aims.includes(cfg.ex[e.ex].of!))) && midOk(e));   // (в эталоне нет) mix2 — лёгкий день у обоих движений «Гибрида»   // в силовом режиме лёгкий день есть у каждого базового
  /* (в эталоне нет) После «Силы в одном базовом» лёгких дней у базового два. В любом другом режиме лёгкий день у базового один:
     остаётся самый дальний по календарю от тяжёлого дня, второй уходит */
  const extra: ProgEntry[] = [], told: string[] = [];
  if (!solo || appRules()) for (const id of [...new Set(all().filter(e => isLight(cfg, e.ex) && stays(e)).map(e => e.ex))]) {   // (в эталоне нет) с днями «День N» и у «Силы: <движение>» лёгкий день один
    const on = SLOTS.filter(sl => slots[sl.id].some(e => e.ex === id));
    if (on.length < 2) continue;
    const home = SLOTS.find(sl => slots[sl.id].some(e => e.ex === cfg.ex[id].of)), gap = (sl: Slot) => home ? dayGap(cfg0, SLOTS, sl.id, home.id) : 0;   // (в эталоне нет) с днями подряд — по их местам в неделе (rules.ts, dayGap)
    const keep = on.slice().sort((a, b) => gap(b) - gap(a))[0];
    for (const sl of on) if (sl !== keep) extra.push(...slots[sl.id].filter(e => e.ex === id));
  }
  for (const sl of SLOTS) slots[sl.id] = slots[sl.id].filter(e => {
    if (extra.includes(e)) { note('Убрано: ' + nm(e.ex) + ' ' + onDay(sl.id), (appRules() ? 'Движение идёт два дня в неделю: тяжёлый и лёгкий.' : 'Три дня движения — только в «Силе в одном базовом».') + ' Здесь лёгкий день один: остался самый дальний от тяжёлого.'); return false; }
    if (stays(e)) return true;
    if (!told.includes(e.ex)) { told.push(e.ex); note('Убрано: ' + nm(e.ex), cfg.ex[e.ex].mid ? 'Среднего дня больше нет: движение цели идёт два дня в неделю — тяжёлый и лёгкий.' : cfg.ex[e.ex].easy && appRules() ? 'День техники — третий день «Силы» с одним движением при трёх и четырёх тренировках в неделе.' : appRules() ? 'Лёгкий день есть только у того, что выбрано целью «Силы» или «Гибрида».' : 'Лёгкий день нужен только упражнению в приоритете.'); }   // (в эталоне нет) пункт 8: роль базового — у цели
    return false;
  });

  /* 2. the percentage lifts: priority, maintenance or the usual wave */
  const lifts = Object.keys(cfg.ex).filter(id => isCycle(cfg, id) && inProg(id)), held: string[] = [], back: string[] = [], grown: string[] = [];
  if (multi) lifts.sort((a, b) => aimAt(a) - aimAt(b));   // (в эталоне нет) тройка и два движения — в своём порядке
  if (!lifts.length) strong = false;
  for (const id of lifts) {
    /* the lift in priority goes by reserve; the others hold, or keep what they do. A lift the athlete put on «сила по запасу» himself stays on it.
       (в эталоне нет) Методика под цель (решение владельца, 24 ноября 2026): с днями «День N» по проценту идёт только силовая роль, которую задаёт цель.
       «Сила» и выбранное базовое — сила по запасу; остальные базовые вокруг выбранного — поддержание или, если «растут», сила по запасу раз в неделю;
       в «Массе» базовые — на двойной прогрессии */
    const goal = id === focus || (mix2 && aims.includes(id));        // (в эталоне нет) у «Гибрида» с двумя движениями цель — оба
    const was = goalOf(cfg0, id), want = appRules() ? (goal || strong ? 'auto' : focus || mix2 ? (hold ? 'hold' : 'auto') : null) : id === focus || strong ? 'auto' : hold ? 'hold' : was === 'auto' ? 'auto' : null;
    setGoal(id, want);
    if (want === 'hold' && was !== 'hold') held.push(id);
    if (!want && was) back.push(id);
    if (appRules() && want === 'auto' && was !== 'auto' && !goal && !strong) grown.push(id);
  }
  /* (в эталоне нет) Тяжёлый и лёгкий день движений цели — с ровными промежутками по неделе (выбор владельца «Ровные промежутки», 8 декабря 2026;
     rules.ts, evenLifts; docs/03, раздел 15.5, «Ровные промежутки»). Тяжёлый день, с которым ровно не выходит (средний из трёх дней через день), переезжает:
     первое движение — в более ранний день, первым в дне; лёгкий день, который уже стоит не там, — тоже. Возвращает день лёгкого дня каждого движения.
     При двух днях выбирать нечего; с таблицей дней эталона правила нет */
  const evenPlan = (ids: string[], pairs: boolean) => {
    const out: Record<string, Slot> = {};
    if (!appRules() || SLOTS.length < 3) return out;
    const at = (id: string) => { const i = SLOTS.findIndex(sl => slots[sl.id].some(e => e.ex === id)); return i < 0 ? undefined : i; };
    const home = ids.map(at), light = ids.map(id => at(id + '_light'));
    if (home.some(h => h == null)) return out;
    const T = now(), L = (d: number) => slots[SLOTS[d].id], mine = (x: string) => ids.some(id => x === id || x === id + '_light');
    const open = (d: number) => scratch || everyDay || L(d).length > 0;
    const okH = (d: number) => open(d) && !L(d).some(e => kindOf(c2, e.ex) === 'base' && !mine(e.ex));   // в тренировке одно тяжёлое базовое
    const lifts = (d: number) => L(d).filter(e => { const k = kindOf(c2, e.ex); return (k === 'base' || k === 'light') && !mine(e.ex); }).length;
    const pref = (Ls: number[]) => pairs ? [Ls.reduce((t, d) => t + lifts(d), 0), Ls.reduce((t, d) => t + T.load[SLOTS[d].id], 0)] : [Ls.reduce((t, d) => t + T.load[SLOTS[d].id], 0)];
    const ev = evenLifts(SLOTS.length, ids.length, (a, b) => dayGap(cfg0, SLOTS, SLOTS[a].id, SLOTS[b].id), okH, open, home, light, pref);
    if (!ev) return out;
    ids.forEach((id, i) => {
      const to = SLOTS[ev.H[i]], from = SLOTS[home[i]!];
      if (to !== from) {
        slots[to.id].unshift(slots[from.id].splice(slots[from.id].findIndex(e => e.ex === id), 1)[0]);
        const added = notes.find(v => v.t === nm(id) + ' — в программу ' + onDay(from.id));   // движение только что встало в программу — заметка одна
        if (added) { added.t = nm(id) + ' — в программу ' + onDay(to.id); added.x = (added.x || '') + ' День выбран так, чтобы между тяжёлым и лёгким днём промежутки по неделе были ровнее всего.'; }
        else note(nm(id) + ' — ' + onDay(to.id), 'Тяжёлый день переехал сюда из дня ' + dayNo(from.id) + ': так между тяжёлым и лёгким днём движения промежутки по неделе ровнее всего.');
      }
      const lt = SLOTS[ev.L[i]], lf = light[i] == null ? null : SLOTS[light[i]!];
      if (lf && lf !== lt) {
        const e = slots[lf.id].splice(slots[lf.id].findIndex(x => x.ex === id + '_light'), 1)[0];
        let k = 0;   // лёгкий день одного движения — первым в дне, как его ставит шаг 3; у двух — после силовых дней, как шаги 3а и 3в
        if (pairs) slots[lt.id].forEach((x, j) => { const kd = kindOf(c2, x.ex); if (kd === 'base' || kd === 'light') k = j + 1; });
        slots[lt.id].splice(k, 0, e);
      }
      out[id] = lt;
    });
    return out;
  };
  if (focus && inProg(focus)) {
    if (goalOf(cfg0, focus) !== 'auto') note(nm(focus) + ' — сила по запасу', AH.sets + ' × ' + AH.reps + ' одним весом, первый вес — ' + AH.pct + '% от расчётного максимума. Дальше решает запас в последнем подходе: ' + (appRules() ? AUTO.aim + '–' + (HEAVY.fast - 1) + ' повтора — на следующей неделе плюс шаг; ' + HEAVY.fast + ' и больше — сразу несколько шагов, но не больше ' + HEAVY.max * 100 + '% веса; 1 — вес тот же; ' : AUTO.aim + ' повтора и больше — на следующей неделе плюс шаг, 1 — вес тот же, ') + '0 или подходы не закрыты — минус ' + AUTO.down + '%.' + (appRules() ? ' Если шаг больше ' + HEAVY.big * 100 + '% веса, сначала растут повторы: ' + AH.sets + ' × ' + (AH.reps + 1) + ', ' + AH.sets + ' × ' + (AH.reps + HEAVY.reps) + ', потом шаг.' : '') + ' Запас отмечается в карточке упражнения.');
    /* (в эталоне нет) «Сила» с одним движением на два дня (становая, подтягивания, изоляция; при двух днях выбирать нечего) — тоже с ровными промежутками
       (8 декабря 2026): тяжёлый день, с которым ровно не выходит, переезжает до того, как ему ищется лёгкий */
    const evenSolo = solo && soloDays === SOLO.days ? evenPlan([focus], false) : {} as Record<string, Slot>;
    const lid = focus + '_light', home = SLOTS.find(sl => slots[sl.id].some(e => e.ex === focus));
    const at = slots[home!.id].findIndex(e => e.ex === focus);
    if (at > 0) { slots[home!.id].unshift(slots[home!.id].splice(at, 1)[0]); note(nm(focus) + ' — первым упражнением ' + onDay(home!.id), (byRole ? 'Цель программы' : 'Приоритетное упражнение') + ' делается на свежие силы, до всего остального.'); }
    if (solo) {
      /* 3б. (в эталоне нет) Сила в одном базовом: лёгкий день встаёт в каждый другой тренировочный день, пока движение не идёт STRONG.days раз в неделю.
             Сначала самый дальний по календарю день, при равенстве — менее нагруженный. Лёгкий день стоит первым, как в пауэрбилдинге;
             тот, что у базового уже есть, остаётся на месте. Новыми они помечаются в самом конце — как базовые шага 0.
             С днями «День N» движение идёт два дня — тяжёлый и лёгкий, у всех движений (решение владельца, 25 ноября 2026; strength.ts, SOLO);
             средний день, который ставила «Новая схема» 24 ноября, сборка убирает. С 4 декабря 2026 (просьба владельца) при трёх и четырёх тренировках
             у многосуставных, кроме становой и подтягиваний, — три дня: тяжёлый, лёгкий и день техники (rules.ts, soloDaysOf; strength.ts, DAY_E) */
      const mid = focus + '_mid', eid = focus + '_easy', par = cfg.ex[focus], iso = isoLift(cfg, focus), mine = (e: ProgEntry) => e.ex === lid || e.ex === mid || e.ex === eid;
      const T = now(), gap = (sl: Slot) => dayGap(cfg0, SLOTS, sl.id, home!.id), has = (sl: Slot) => slots[sl.id].some(mine);
      const free = SLOTS.filter(sl => sl !== home && (scratch || everyDay || slots[sl.id].length) && !has(sl)).sort((a, b) => (+(b === evenSolo[focus]) - +(a === evenSolo[focus])) || (gap(b) - gap(a)) || (T.load[a.id] - T.load[b.id]));
      const add = free.slice(0, Math.max(0, soloDays - 1 - SLOTS.filter(sl => sl !== home && has(sl)).length));   // (в эталоне нет) у изоляции в силовой роли — два дня
      if (add.length) {
        if (!cfg.ex[lid]) define(lid, { n: par.n + ' — лёгкий день', mode: 'light', of: focus, pat: par.pat || 'iso', m: clone(par.m || {}) });
        for (const day of add) slots[day.id].unshift({ ex: lid });
      }
      const on = SLOTS.filter(sl => sl !== home && has(sl));
      if (appRules()) {
        /* (в эталоне нет) с днями «День N» у всех движений лёгкий день один (решение владельца, 25 ноября 2026; strength.ts, SOLO): средний день,
           оставшийся от прежней программы, ушёл выше, а лишний лёгкий день — вместе с ним */
        /* (в эталоне нет) день техники (4 декабря 2026) — последний по кругу после тяжёлого, то есть перед ним; лёгкий — за тяжёлым */
        const ring = (sl: Slot) => (SLOTS.indexOf(sl) - SLOTS.indexOf(home!) + SLOTS.length) % SLOTS.length, seq = on.slice().sort((a, b) => ring(a) - ring(b));
        seq.forEach((sl, k) => { const to = easyOn && seq.length > 1 && k === seq.length - 1 ? eid : lid; for (const e of slots[sl.id]) if (mine(e)) e.ex = to; });
        if (on.length && !cfg.ex[lid] && !c2.ex[lid]) define(lid, { n: par.n + ' — лёгкий день', mode: 'light', of: focus, pat: par.pat || 'iso', m: clone(par.m || {}) });
        if (easyOn && seq.length > 1 && !cfg.ex[eid] && !c2.ex[eid]) define(eid, { n: par.n + ' — день техники', mode: 'light', of: focus, easy: true, pat: par.pat || 'iso', m: clone(par.m || {}) });
      }
      const days = on.map(sl => ({ sl, L: slots[sl.id].some(e => e.ex === mid) ? DAY_M : slots[sl.id].some(e => e.ex === eid) ? DAY_E : AL })), own = AH.sets + days.reduce((t, d) => t + d.L.sets, 0);
      const easyDays = days.filter(d => d.L === DAY_E).map(d => d.sl), litDays = days.filter(d => d.L !== DAY_E).map(d => d.sl);
      if (easyDays.length && appRules()) note('Сила: ' + nm(focus) + ' — три раза в неделю', 'Тяжёлый день — ' + onDay(home!.id) + ': ' + AH.sets + ' × ' + AH.reps + ' одним весом, вес решает запас в последнем подходе. '
        + 'Лёгкий день — ' + list(litDays.map(sl => onDay(sl.id))) + ': ' + AL.sets + ' × ' + AL.reps + ' на ' + AL.pct + '%, запас около ' + estRir(AL.pct, AL.reps) + '. День техники — ' + list(easyDays.map(sl => onDay(sl.id))) + ': ' + DAY_E.sets + ' × ' + DAY_E.reps + ' на ' + DAY_E.pct + '%, запас около ' + estRir(DAY_E.pct, DAY_E.reps)
        + ', до тяжёлого дня. Всего ' + own + ' подходов движения в неделю. По исследованиям при равном объёме частота на силу почти не влияет, а отдача от каждого следующего дня меньше: '
        + 'день техники добавляет подходы самого движения, но вес в нём легче и до отказа далеко. Третий день и точные повторы — правило дневника. Дня «на массу», как в «Гибриде», здесь нет.');   // (в эталоне нет) просьба владельца, 4 декабря 2026
      else if (on.length && appRules()) note('Сила: ' + nm(focus) + ' — два раза в неделю', 'Тяжёлый день — ' + onDay(home!.id) + ': ' + AH.sets + ' × ' + AH.reps + ' одним весом, вес решает запас в последнем подходе. '
        + 'Лёгкий день — ' + list(on.map(sl => onDay(sl.id))) + ': ' + AL.sets + ' × ' + AL.reps + ' на ' + AL.pct + '%. В обоих днях запас около ' + estRir(AL.pct, AL.reps) + ' повторов, вес лёгкого дня идёт за тяжёлым. Всего ' + own + ' подходов движения в неделю: '
        + 'по исследованиям прибавка силы от подходов самого движения быстро затухает, и больше 5–6 в неделю надёжной разницы не дают. Дни отличаются повторами: так силы прибавляется больше, чем от одинаковых тренировок. Точные повторы — правило дневника. Дня «на массу», как в «Гибриде», здесь нет.');   // (в эталоне нет) решение владельца, 25 ноября 2026
      else if (on.length) note('Сила: ' + nm(focus) + ' — ' + (on.length > 1 ? 'три раза' : 'два раза') + ' в неделю', 'Тяжёлый день — ' + onDay(home!.id) + ': ' + AH.sets + ' × ' + AH.reps + ' одним весом, вес решает запас в последнем подходе. ' + (on.length > 1 ? 'Лёгкие дни — ' : 'Лёгкий день — ') + list(on.map(sl => onDay(sl.id))) + ': ' + AL.sets + ' × ' + AL.reps + ' на ' + AL.pct + '%, в запасе около ' + estRir(AL.pct, AL.reps) + ' повторов; вес идёт за тяжёлым днём сам. Всего ' + own + ' подходов движения в неделю. По исследованиям для силы считаются подходы самого движения, и отдача от них быстро убывает'
        + (on.length > 1 ? ': что ' + own + ' лучше ' + (AH.sets + AL.sets) + ', надёжно не показано. Три дня — тренерское правило: частая практика движения без лишней усталости.' : '.') + ' Дня «на массу», как в пауэрбилдинге, здесь нет.');
      else note('Без лёгкого дня: ' + nm(focus), 'Лёгкий день ставится в другой тренировочный день, а он в программе один. Добавь упражнения во второй день и собери программу ещё раз — иначе базовое идёт на силу только раз в неделю.');
    }
    /* 3. a second, light day for the priority lift */
    const even = solo ? {} as Record<string, Slot> : evenPlan([focus], false);
    if (!solo && !inProg(lid)) {
      const at = SLOTS.find(sl => slots[sl.id].some(e => e.ex === focus))!, T = now(), gap = (sl: Slot) => dayGap(cfg0, SLOTS, sl.id, at.id);
      const day = even[focus] || SLOTS.filter(sl => sl !== at && (scratch || everyDay || slots[sl.id].length)).sort((a, b) => (gap(b) - gap(a)) || (T.load[a.id] - T.load[b.id]))[0];   // с нуля годится и день, который пока пуст
      if (day) {
        const par = cfg.ex[focus];
        if (!cfg.ex[lid]) define(lid, { n: par.n + ' — лёгкий день', mode: 'light', of: focus, pat: par.pat || 'iso', m: clone(par.m || {}) });
        slots[day.id].unshift({ ex: lid, isNew: true });
        note((DAYS.week ? 'Второй день ' : 'Второй раз в неделю — ') + onDay(day.id) + ': ' + nm(lid), AL.sets + ' × ' + AL.reps + ' на ' + AL.pct + '% от расчётного максимума, в запасе около ' + estRir(AL.pct, AL.reps) + ' повторов. ' + (appRules() ? 'Второй раз в неделю движение идёт на других повторах: по исследованиям так силы прибавляется больше, чем от одинаковых тренировок.' : 'Вторая практика движения за неделю, которая почти не утомляет.') + ' Вес идёт за основным днём сам. Стоит первым, пока ты свежий.');   // (в эталоне нет) с днями «День N» — «Новая схема»
      }
    }
  }
  /* (в эталоне нет) Два движения цели (просьба и выбор владельца, 1 декабря 2026; docs/03, раздел 29): числа дней у каждого свои — у изоляции 3 × 6 и 3 × 10,
     у становой лёгкий день 3 × 6 (rules.ts, heavyOf, lightFor); заметка одна на оба движения */
  const pairDays = (id: string) => { const H = heavyOf(cfg, id), L = lightFor(cfg, id); return nm(id) + ' — тяжёлый день ' + H.sets + ' × ' + H.reps + ' на ' + H.pct + '%, лёгкий ' + L.sets + ' × ' + L.reps + ' на ' + L.pct + '%'; };
  const pairNote = (lead: string, tail: string) => note(lead + ': ' + list(aims.map(nm)) + ' — каждое два раза в неделю', aims.map(pairDays).join('; ') + '. Тяжёлый день — одним весом, вес на следующую неделю решает запас в последнем подходе; вес лёгкого дня идёт за тяжёлым сам. В обоих днях запас около ' + estRir(DAY_L.pct, DAY_L.reps) + ' повторов. ' + tail);
  if (mix2) {
    /* 3в. (в эталоне нет) «Гибрид» с двумя движениями: каждое — как цель «Гибрида»: тяжёлый день первым в своём дне и лёгкий день в другой — туда, где базовых
           и лёгких дней меньше, при равенстве — в самый дальний по календарю от тяжёлого, как лёгкие дни силового режима (3а). Упражнение на массу
           у каждого — шаг 4 */
    const isLift = (e: ProgEntry) => { const k = kindOf(c2, e.ex); return k === 'base' || k === 'light'; }, nLifts = (sl: Slot) => slots[sl.id].filter(isLift).length;
    const nLight = (sl: Slot) => slots[sl.id].filter(e => kindOf(c2, e.ex) === 'light').length;   // два лёгких дня в одну тренировку — только когда иначе нельзя
    const homeOf = (id: string) => SLOTS.find(sl => slots[sl.id].some(e => e.ex === id)), lone: string[] = [];
    for (const id of aims) {
      const home = homeOf(id), at = home ? slots[home.id].findIndex(e => e.ex === id) : -1;
      if (at > 0) { slots[home!.id].unshift(slots[home!.id].splice(at, 1)[0]); note(nm(id) + ' — первым упражнением ' + onDay(home!.id), 'Движение цели делается на свежие силы, до всего остального.'); }
    }
    const even = evenPlan(aims, true);
    for (const id of aims) {
      const lid = id + '_light', home = homeOf(id);
      if (!home || inProg(lid)) continue;
      const gap = (sl: Slot) => dayGap(cfg0, SLOTS, sl.id, home.id), T = now();
      const day = even[id] || SLOTS.filter(sl => sl !== home && (scratch || everyDay || slots[sl.id].length)).sort((a, b) => (nLight(a) - nLight(b)) || (nLifts(a) - nLifts(b)) || (gap(b) - gap(a)) || (T.load[a.id] - T.load[b.id]))[0];
      if (!day) { lone.push(id); continue; }
      const par = cfg.ex[id];
      if (!cfg.ex[lid]) define(lid, { n: par.n + ' — лёгкий день', mode: 'light', of: id, pat: par.pat || 'iso', m: clone(par.m || {}) });
      let at = 0;
      slots[day.id].forEach((x, j) => { if (isLift(x)) at = j + 1; });
      slots[day.id].splice(at, 0, { ex: lid }); put.push(lid);
    }
    pairNote('Гибрид', 'У каждого движения ещё упражнение на массу в другой день. Два движения вместо одного — выбор атлета: прямых исследований «одно или два движения в приоритете» нет, это тренерская практика.');
    if (lone.length) note('Без лёгкого дня: ' + list(lone.map(nm)), 'Лёгкий день ставится в другой тренировочный день, а он в программе один. Добавь упражнения во второй день и собери программу ещё раз — иначе движение идёт на силу только раз в неделю.');
  }
  if (held.length && appRules()) note(list(held.map(nm)) + ' — поддержание', HOLD.sets + ' × ' + HOLD.reps + ' на ' + HOLD.pct + '% от расчётного максимума, раз в неделю; максимум не растёт, вес остаётся прежним. По исследованиям этого хватает, чтобы сила не уходила, а восстановление достаётся приоритету.');
  else if (held.length) note(list(held.map(nm)) + ' — поддержание', 'Та же волна, ' + Math.max(2, cfg.cycle.sets - 1) + ' подхода вместо ' + cfg.cycle.sets + ', расчётный максимум не растёт. Вес остаётся прежним — этого хватает, чтобы сила не уходила, а восстановление достаётся приоритету.');
  if (grown.length) note(list(grown.map(nm)) + ' — сила по запасу раз в неделю', DAY_H.sets + ' × ' + DAY_H.reps + ' одним весом, первый вес — ' + DAY_H.pct + '% от расчётного максимума; дальше решает запас в последнем подходе: ' + AUTO.aim + ' и больше — плюс шаг, 1 — вес тот же, 0 — минус ' + AUTO.down + '%.');
  if (back.length && appRules()) note(list(back.map(nm)) + ' — по двойной прогрессии', 'Без процентов от максимума: ' + BASE_SETS + ' подхода по ' + TYPE.compound.lo + '–' + (TYPE.compound.lo + TYPE.compound.w) + ' повторов ' + rirText(cfg, back) + ', каждый подход ведётся отдельно — взял верх диапазона, в следующий раз в этом подходе вес на шаг выше. Первый вес — от расчётного максимума по последним подходам.');
  else if (back.length) note(list(back.map(nm)) + ' — снова обычная волна', cfg.cycle.sets + ' подхода, расчётный максимум +' + fmt(cfg.cycle.inc, 1) + '% в неделю.');
  if (strong) {
    /* 3а. (в эталоне нет) Силовой режим: каждое базовое — первым в своём дне на силу по запасу и ещё раз лёгким днём в другой день недели.
           Лёгкий день встаёт туда, где базовых и лёгких дней меньше, при равенстве — в самый дальний по календарю день, и стоит сразу после тяжёлых базовых.
           Так в трёх днях с тремя базовыми выходит по одному тяжёлому и одному лёгкому в день. Лёгкий день, который у базового уже есть, остаётся на месте. */
    const isLift = (e: ProgEntry) => { const k = kindOf(c2, e.ex); return k === 'base' || k === 'light'; }, nLifts = (sl: Slot) => slots[sl.id].filter(isLift).length;
    const homeOf = (id: string) => SLOTS.find(sl => slots[sl.id].some(e => e.ex === id))!;
    for (const sl of SLOTS) {
      const L = slots[sl.id], heavy = L.filter(e => kindOf(c2, e.ex) === 'base');
      if (!heavy.length || !L.slice(0, heavy.length).some(e => kindOf(c2, e.ex) !== 'base')) continue;
      slots[sl.id] = heavy.concat(L.filter(e => kindOf(c2, e.ex) !== 'base'));
      note(list(heavy.map(e => nm(e.ex))) + ' — первым упражнением ' + onDay(sl.id), 'Тяжёлый день делается на свежие силы, до всего остального.');
    }
    const H = appRules() ? DAY_H : AUTO, L = appRules() ? DAY_L : LIGHT_A;   // (в эталоне нет) с днями «День N» — «Новая схема» (strength.ts)
    if (two) pairNote('Сила', 'По ' + (DAY_H.sets + DAY_L.sets) + ' подходов каждого движения в неделю: по исследованиям для силы считаются подходы самого движения, и 5–9 в неделю дают чуть больше, чем меньше пяти. Дни отличаются повторами: так силы прибавляется больше, чем от одинаковых тренировок. Два движения вместо одного — выбор атлета: прямых исследований «одно или два движения в приоритете» нет, это тренерская практика. Точные повторы — правило дневника.');   // (в эталоне нет) два движения цели
    else note((tri ? 'Тройка: ' + list(lifts.map(nm)) + ' — каждое' : 'Сила: ' + list(lifts.map(nm)) + ' —') + ' два раза в неделю', 'Тяжёлый день — ' + H.sets + ' × ' + H.reps + ' одним весом, первый вес — ' + H.pct + '% от расчётного максимума. Дальше решает запас в последнем подходе: ' + AUTO.aim + ' повтора и больше — на следующей неделе плюс шаг, 1 — вес тот же, 0 или подходы не закрыты — минус ' + AUTO.down + '%. Лёгкий день — ' + L.sets + ' × ' + L.reps + ' на ' + L.pct + '%' + (appRules() && lifts.some(id => isDeadlift(nm(id))) && (DL_LIGHT.reps !== L.reps || DL_LIGHT.pct !== L.pct) ? ', у становой — ' + DL_LIGHT.sets + ' × ' + DL_LIGHT.reps + ' на ' + DL_LIGHT.pct + '%' : '') + ', в запасе около ' + estRir(L.pct, L.reps) + ' повторов. '   // (в эталоне нет) лёгкий день становой — решение владельца, 25 ноября 2026
      + (appRules() ? 'Всего ' + (H.sets + L.sets) + ' подходов движения в неделю: по исследованиям для силы считаются подходы самого движения, и 5–9 в неделю дают чуть больше, чем меньше пяти. Дни отличаются повторами: так силы прибавляется больше, чем от одинаковых тренировок. Точные повторы — правило дневника.'
        : 'По исследованиям для силы считаются подходы самого движения, и 5–9 в неделю дают чуть больше, чем меньше пяти. Второй день как способ набрать их без лишней усталости — тренерское правило, а не вывод исследования.'));
    const lights: string[] = [], lone: string[] = [], even = two ? evenPlan(aims, true) : {} as Record<string, Slot>;
    for (const id of lifts.slice().sort((a, b) => SLOTS.indexOf(homeOf(a)) - SLOTS.indexOf(homeOf(b)))) {
      const lid = id + '_light';
      if (inProg(lid)) continue;
      const home = homeOf(id), gap = (sl: Slot) => dayGap(cfg0, SLOTS, sl.id, home.id), T = now();
      const nLight = (sl: Slot) => two ? slots[sl.id].filter(e => kindOf(c2, e.ex) === 'light').length : 0;   // (в эталоне нет) у двух движений два лёгких дня в одну тренировку — только когда иначе нельзя
      const day = even[id] || SLOTS.filter(sl => sl !== home && (scratch || everyDay || slots[sl.id].length)).sort((a, b) => (nLight(a) - nLight(b)) || (nLifts(a) - nLifts(b)) || (gap(b) - gap(a)) || (T.load[a.id] - T.load[b.id]))[0];
      if (!day) { lone.push(id); continue; }
      const par = cfg.ex[id];
      if (!cfg.ex[lid]) define(lid, { n: par.n + ' — лёгкий день', mode: 'light', of: id, pat: par.pat || 'iso', m: clone(par.m || {}) });
      let at = 0;
      slots[day.id].forEach((x, j) => { if (isLift(x)) at = j + 1; });
      slots[day.id].splice(at, 0, { ex: lid });
      put.push(lid); lights.push(nm(id) + ' — ' + onDay(day.id));
    }
    if (lights.length) note('Лёгкие дни: ' + lights.join(', '), 'Каждый стоит сразу после тяжёлого базового своего дня и не в тот день, когда это же упражнение идёт тяжело. Вес лёгкого дня сам идёт за тяжёлым.');
    if (lone.length) note('Без лёгкого дня: ' + list(lone.map(nm)), 'Лёгкий день ставится в другой тренировочный день, а он в программе один. Добавь упражнения во второй день и собери программу ещё раз — иначе базовое идёт на силу только раз в неделю.');
  }

  /* (в эталоне нет) у «Гибрида» с двумя движениями день на массу — у каждого (1 декабря 2026): упражнение, уже поставленное на массу другому движению,
     берётся последним */
  const massPins: string[] = [];
  for (const g of focus && inProg(focus) && !solo ? [focus] : mix2 ? aims.filter(inProg) : []) {
    /* 4. two strength days and a mass day: the remaining day gets an exercise for the main muscles of the lift, in its usual range and near failure */
    const fm: MuscleMap = cfg.ex[g].m || {}, mains = Object.keys(fm).filter(m => fm[m] >= 1 && !cfg.ignore[m]), lid = g + '_light';
    const dp = (id: string) => { const k = kindOf(c2, id); return k === 'compound' || k === 'iso'; };
    const hitsMain = (id: string) => mains.some(m => (mOf(id)[m] || 0) >= 1), offMain = (id: string) => Object.entries(mOf(id)).some(([m, c]) => c >= 1 && cfg.ignore[m]);
    const like = (id: string) => { const a = mOf(id), ks = [...new Set(Object.keys(a).concat(Object.keys(fm)))]; return ks.reduce((t, k) => t + Math.min(a[k] || 0, fm[k] || 0), 0) / (ks.reduce((t, k) => t + Math.max(a[k] || 0, fm[k] || 0), 0) || 1); };
    /* (в эталоне нет) без привязки к трём дням день на массу один: самый дальний от тяжёлого из дней, где этого движения нет;
       при двух днях свободного дня не остаётся, и упражнение на массу встаёт в лёгкий день — после лёгких подходов */
    let massDays = SLOTS.filter(sl => (scratch || everyDay || slots[sl.id].length > 0) && !slots[sl.id].some(e => e.ex === g || e.ex === lid)), joint = false;
    if (everyDay) {
      const home = SLOTS.find(sl => slots[sl.id].some(e => e.ex === g))!, gap = (sl: Slot) => dayGap(cfg0, SLOTS, sl.id, home.id), T = now();
      if (massDays.length) massDays = [massDays.slice().sort((a, b) => (gap(b) - gap(a)) || (T.load[a.id] - T.load[b.id]))[0]];
      else { massDays = SLOTS.filter(sl => slots[sl.id].some(e => e.ex === lid)).slice(0, 1); joint = true; }
    }
    const lead = (mix2 ? nm(g) + ': ' : '') + (DAYS.week ? 'Третий день ' : joint ? (mix2 ? 'масса' : 'Масса') + ' — вместе с лёгким днём, ' : (mix2 ? 'день' : 'День') + ' на массу — ');
    const tail = joint ? ' Дней в неделе два, отдельного дня на массу нет: упражнение стоит после лёгких подходов.' : DAYS.week ? ' Два дня движение идёт на силу, третий — на объём.' : ' Два дня движение идёт на силу, ещё один — на объём.';
    /* (в эталоне нет) у движения с нагрузкой на разгибатели спины упражнение на массу — без неё (rules.ts, backFree; 6 декабря 2026) */
    for (const sl of massDays) {
      const have = slots[sl.id].find(e => dp(e.ex) && hitsMain(e.ex) && !offMain(e.ex) && !e.pin && backFree(c2, cfg.ex[g], e.ex));
      if (have) { have.pin = true; massPins.push(have.ex); note(lead + onDay(sl.id) + ': ' + nm(have.ex), 'Упражнение на те же мышцы в режиме массы: ' + rangeOf(done, c2, have.ex).join('–') + ' повторов почти до отказа. Оно уже стоит в этом дне.'); continue; }
      const cand = Object.keys(c2.ex).filter(id => dp(id) && !c2.ex[id].uni && hitsMain(id) && !offMain(id) && !stop(id) && !slots[sl.id].some(e => e.ex === id) && backFree(c2, cfg.ex[g], id)).sort((a, b) => (+massPins.includes(a) - +massPins.includes(b)) || (inProg(b) - inProg(a)) || (like(b) - like(a)) || nm(a).localeCompare(nm(b), 'ru'))[0];
      if (!cand) continue;
      insert(sl, { ex: cand, n: 3, isNew: true, pin: true }); massPins.push(cand);
      note(lead + onDay(sl.id) + ': ' + nm(cand), '3 × ' + rangeOf(done, c2, cand).join('–') + ' почти до отказа: упражнение на те же мышцы в режиме массы.' + tail);
    }
  }
  /* (в эталоне нет) «Базовые, потом многосуставные, потом изоляция» у программы с нуля и порядок дня (orderOf), как их ставит сборка в конце. Ими же доводка поиска (шаг 8) смотрит на раскладку так, как её увидит сборка сразу после «Принять» */
  const ranked = (L: ProgEntry[]) => { const rank = (e: ProgEntry) => { const k = kindOf(c2, e.ex); return k === 'base' || k === 'light' ? 0 : k === 'compound' ? 1 : 2; }; return L.map((e, i) => ({ e, i })).sort((a, b) => (rank(a.e) - rank(b.e)) || (a.i - b.i)).map(x => x.e); };
  const asBuilt = (S: ProgSlots, rank: boolean): ProgSlots => Object.fromEntries(SLOTS.map(sl => {
    const L = rank ? ranked(clone(S[sl.id])) : clone(S[sl.id]), to = orderOf(L);
    return [sl.id, time && !inTime(estMinutes(c2, to), time) && inTime(estMinutes(c2, L), time) ? L : to];   // как в шаге в конце: время важнее порядка
  }));
  if (!focus || inProg(focus)) {
    /* 8. the muscles: one common level, the priority group PRIO_K times higher —
          the highest level, up to the working zone, that the limits give to every muscle.
          Around a lift in priority the percentage lifts stand as they are and everything else is built the same way. */
    const prio: Record<string, number> = {}, tracked = MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => m.id);
    if (group && !tracked.every(m => group.m.includes(m))) for (const m of group.m) if (!cfg.ignore[m]) prio[m] = 1;
    if (aimM.length && !tracked.every(m => aimM.includes(m))) for (const m of aimM) prio[m] = 1;   // (в эталоне нет) «Сила: <упражнение>»: мышцы цели в приоритете
    /* (в эталоне нет) мышцы на поддержании (пункт 11 вопросов владельца, 28 ноября 2026; rules.ts, maintOf): треть общего уровня, не меньше четырёх;
       уровень ищется по остальным мышцам — growing */
    const maint = maintOf(cfg0, prio), growing = tracked.filter(m => !maint[m]);
    /* muscles left out of the count get nothing from the build: an exercise where such a muscle is a main mover leaves the programme
       (a percentage lift is never touched). The athlete gives such a muscle its sets by hand, with «+» in the volume table. */
    /* (в эталоне нет) базовые справочника, которые под «Силой» и в «Гибриде» «как подсобка» идут обычными многосуставными, получают подходы сразу:
       так их читает принятая программа (rules.ts, appCfg), и сразу после «Принять» сборка не меняет их число */
    if (roles && roles.plain) for (const sl of SLOTS) for (const e of slots[sl.id]) { const x = c2.ex[e.ex]; if (x && x.stored === 'cycle' && x.mode !== 'cycle' && !(+e.n! > 0)) e.n = Math.min(BASE_SETS, setCap(x)); }
    const offMain = (id: string) => Object.entries(mOf(id)).some(([m, c]) => c >= 1 && cfg.ignore[m]), gone: { ex: string; sl: Slot }[] = [];
    for (const sl of SLOTS) slots[sl.id] = slots[sl.id].filter(e => { const k = kindOf(c2, e.ex); if ((k !== 'compound' && k !== 'iso') || !offMain(e.ex) || backEx(c2, e.ex)) return true; gone.push({ ex: e.ex, sl }); return false; });   // (в эталоне нет) гиперэкстензию для поясницы ставит шаг ниже
    const empty = SLOTS.every(sl => slots[sl.id].every(e => backEx(c2, e.ex)));   // (в эталоне нет) гиперэкстензия для поясницы программу пустой не делает
    /* (в эталоне нет) Гиперэкстензия (rules.ts, BACK_EX; docs/03, раздел 18, пункт 5): с 1 декабря 2026 — для больной поясницы по кнопке, с 3 декабря 2026 — всем
       по умолчанию, пока атлет её не выключил. Встаёт в два дня недели, самых дальних друг от друга (dayGap: и с днями подряд), при равенстве — где меньше упражнений,
       которые сборка не двигает и которые нагружают поясницу (базовые и лёгкие дни: становая, приседания со штангой), затем по порядку дней. Закреплена (pin):
       поиск её не двигает и не меняет, а её подходы и время учитывает; последней в дне её ставит порядок (tierE). Подходов — BACK_EX.sets, а в программе без
       становой и румынской тяги — BACK_EX.solo: число считается заново в начале каждого прохода поиска от того, что стоит в днях (backFix), поэтому доводка
       приходит к раскладке, где оно сходится с программой. Своя гиперэкстензия из справочника — раньше встроенной; стоп-упражнение не встаёт.
       Где она стояла в принятой программе, сборка ставит заново по тому же правилу */
    const backId = byRole && c2.backEx === true ? (() => {
      const own = Object.keys(c2.ex).filter(id => backEx(c2, id) && !c2.ex[id].uni && !stop(id)).sort((a, b) => (+(b === 'back_ext') - +(a === 'back_ext')) || nm(a).localeCompare(nm(b), 'ru'));
      if (own.length) return own[0];
      if (c2.ex.back_ext || stop('back_ext', STARTER.back_ext)) return null;
      define('back_ext', clone(STARTER.back_ext));
      return 'back_ext';
    })() : null;
    let backMax = BACK_EX.solo, backDays: string[] = [], backAt = 0;             // backMax — подходов не больше: BACK_EX.sets, когда она уступает мышцам (ниже, после поиска)
    const backFix = (S: ProgSlots) => { if (!backId) return; const n = Math.min(backMax, backSets(SLOTS.flatMap(sl => S[sl.id].filter(e => e.ex !== backId).map(e => nm(e.ex))))); for (const sl of SLOTS) for (const e of S[sl.id]) if (e.ex === backId) e.n = n; };   // подходов гиперэкстензии — от тяги с наклоном в программе (rules.ts, backSets)
    if (backId) {
      for (const sl of SLOTS) slots[sl.id] = slots[sl.id].filter(e => !backEx(c2, e.ex));
      const spine = (d: string) => slots[d].filter(e => { const k = kindOf(c2, e.ex); return k !== 'compound' && k !== 'iso' && zonesOf(nm(e.ex)).includes('lowback'); }).length;
      let pick = SLOTS.slice(0, BACK_EX.days).map(sl => sl.id), best = -1;
      if (SLOTS.length > BACK_EX.days) for (let i = 0; i < SLOTS.length; i++) for (let j = i + 1; j < SLOTS.length; j++) {
        const a = SLOTS[i].id, b = SLOTS[j].id, sc = dayGap(cfg0, SLOTS, a, b) * 100 - (spine(a) + spine(b));
        if (sc > best) { best = sc; pick = [a, b]; }
      }
      c2.ex[backId] = Object.assign({}, c2.ex[backId], { m: { erectors: 1 } });   // в расчёте сборки — только разгибатели: ягодицам и бицепсу бедра её помощь не засчитывается (3 декабря 2026)
      for (const d of pick) slots[d].push({ ex: backId, n: BACK_EX.sets, pin: true, isNew: !(cur[d] || []).some(e => e.ex === backId) });
      backFix(slots); backDays = pick; backAt = notes.length;
    }
    /* (в эталоне нет) в дне нет места ещё одному упражнению по два подхода: в нём девять упражнений, а с выбранным временем — оно уже не укладывается
       (место меряется упражнением по два подхода с отдыхом 2 мин, REST.iso: до 3 декабря 2026 столько же было у остальных многосуставных, REST.other) */
    const places = (L: ProgEntry[]) => L.reduce((a, e) => a + ((c2.ex[e.ex] || {} as ExDef).uni ? 0.5 : 1), 0);
    const crowded = (L: ProgEntry[]) => places(L) + 1 > (time ? TIME_EX.day : MAX_EX) + 0.6;   // (в эталоне нет) с выбранным временем — десять упражнений (rules.ts)
    const full = (L: ProgEntry[]) => crowded(L) || (!!time && !inTime(estMinutes(c2, L) + (60 + 2 * (40 + (appRules() ? REST.iso : c2.rest || 120))) / 60 * (appRules() ? PACE.k : 1), time));   // (в эталоне нет) прибавка — по темпу атлета
    /* (в эталоне нет) дни подряд (решение владельца, 25 ноября 2026; rules.ts, pairSplit): группы мышц делятся между днями пары, и каждая получает
       не меньше двух дней без двух подряд. Базовые и закреплённое стоят, где стоят: их дни своим группам остаются */
    /* (в эталоне нет) сплит при четырёх днях в «Массе» (решение владельца, 1 декабря 2026; rules.ts, splitDays): половины мышц — в днях 1 и 3 и в днях 2 и 4,
       какая где — по базовым и лёгким дням, которые сборка не двигает; соседние дни — разные половины, поэтому пары — все соседние дни,
       и дни подряд из настройки соблюдены сами */
    const fixedMain = (d: string) => slots[d].filter(e => { const k = kindOf(c2, e.ex); return (k !== 'compound' && k !== 'iso') || !!e.pin; }).flatMap(e => Object.entries(mOf(e.ex)).filter(x => x[1] >= 1).map(x => x[0]));
    const four = splitOn(SLOTS.length, byRole && !opts.focus && !opts.strength, cfg0.pairs, two) ? splitDays(SLOTS.map(x => x.id), cfg.ignore, fixedMain) : null;
    const pairLinks = four ? splitPairs(SLOTS) : pairsOf(cfg0, SLOTS);
    const split = four || (pairLinks.length ? pairSplit(pairLinks, SLOTS.map(x => x.id), fixedMain, m => prio[m] ? PRIO_K : maint[m] ? MAINT.k : 1, cfg.ignore) : null);
    const pIgn = four ? cfg.ignore : pairIgn(cfg.ignore, SLOTS.length), legs4 = !four && !!split && legsOnly(SLOTS.length);   // (в эталоне нет) при четырёх днях всё тело — правило только для ног (выбор владельца «Ноги не подряд», 6 декабря 2026)
    const allowedIn = (id: string, d: string) => !split || Object.entries(mOf(id)).every(([m, c]) => c < 1 || cfg.ignore[m] || !split[m] || split[m].includes(d));
    /* 8а. Выравнивание дней. (в эталоне нет) Дни 1…N: когда дней не три или в неделе появился новый день, тренировки выравниваются по длине —
           упражнение двойной прогрессии целиком переезжает из самого нагруженного дня в самый свободный, пока разница больше трёх подходов.
           Недельный объём мышц тот же; лимит на мышцу за тренировку не нарушается, и ни одна мышца не теряет тренировочный день.
           Базовые, лёгкие дни, закреплённое упражнение и парные стороны не трогаются.
           (в эталоне нет) С днями «День N» — при любом числе дней и по оценке времени, а не по подходам: пока самый длинный день дольше самого
           короткого больше чем на EVEN.min минут (просьба владельца, 25 ноября 2026; rules.ts, EVEN) */
    /* С днями «День N» дни выравниваются в каждой попытке уровня (attempt): поиск уровня видит выровненные дни — время, которое освободилось в длинном дне,
       идёт подходам, и сразу после «Принять» сборка не находит больше, чем предложила (просьба владельца, 25 ноября 2026) */
    type Ev = { evened: ProgEntry[]; text: string[]; shifted: Map<ProgEntry, number>; shiftText: Map<string, number> };
    const newEv = (): Ev => ({ evened: [], text: [], shifted: new Map(), shiftText: new Map() });   // shifted, shiftText — (в эталоне нет) подходы, переехавшие при выравнивании дней
    const byTime = appRules();
    const free = (e: ProgEntry) => { const k = kindOf(c2, e.ex); return !!e.n && (k === 'compound' || k === 'iso') && !e.pin && !c2.ex[e.ex].uni; };
    const insertIn = (L: ProgEntry[], e: ProgEntry) => {                 // как insert, для любой раскладки
      if (kindOf(c2, e.ex) === 'iso') { L.push(e); return; }
      let i = 0;
      L.forEach((x, j) => { const k = kindOf(c2, x.ex); if (k === 'base' || k === 'light') i = j + 1; });
      L.splice(i || Math.min(1, L.length), 0, e);
    };
    const evenDays = (S: ProgSlots, lv: number, r: OptRes, ev: Ev) => {
      const shape = () => JSON.stringify(SLOTS.map(sl => S[sl.id].map(e => e.ex + ':' + (e.n || 0))));
      /* (в эталоне нет) выравнивание меняет дни после поиска, и поиск от выровненной раскладки (сразу после «Принять») находил бы шаги, которых не сделал:
         поэтому после выравнивания поиск идёт ещё раз на том же уровне, и снова выравнивание — пока раскладка меняется (не больше трёх раз) */
      for (let pass = 0; pass < 3; pass++) {
      if (pass) {
        const was = shape(), r2 = optimise(c2, S, { z, ignore: cfg.ignore, prio, budget, dayCap: caps.day, level: lv, allDays: scratch || everyDay, time, split, links: pairLinks, pairIgn: pIgn, glutes: !!group && group.ids.includes('glutes'), maint }, define);
        r.cut = r.cut.concat(r2.cut); r.fold = r.fold.concat(r2.fold); r.left = r2.left; r.over = r2.over; r.once = r2.once; r.hit = r2.hit;
        if (shape() === was) break;
      }
      for (let g = 0; g < 60; g++) {
        const T1 = progTally(c2, S), len = (sl: Slot) => byTime ? estMinutes(c2, S[sl.id]) : T1.load[sl.id];
        const byLoad = SLOTS.slice().sort((a, b) => len(b) - len(a));
        let lo = byLoad[byLoad.length - 1];
        let hi = byLoad[0], diff = len(hi) - len(lo);
        if (diff <= (byTime ? EVEN.min : 3)) break;
        const got = (sl: Slot, m: string) => (T1.day[sl.id] || {} as Record<string, number>)[m] || 0;
        const trained = (m: string, dh: number, dl: number) => SLOTS.filter(sl => got(sl, m) + (sl === hi ? dh : sl === lo ? dl : 0) >= 2 - 0.01).length;   // дней, где мышце два подхода и больше
        /* сколько упражнение занимает в длинном дне: подходы, а с днями «День N» — минуты по оценке времени */
        const own = (e: ProgEntry) => byTime ? len(hi) - estMinutes(c2, S[hi.id].filter(x => x !== e)) : e.n!;
        const fits = (e: ProgEntry) => {
          if (own(e) >= diff || !allowedIn(e.ex, lo.id) || (time ? !inTime(estMinutes(c2, S[lo.id].concat([e])), time) || crowded(S[lo.id]) || !roomFor(S[lo.id], e.ex, mOf, prio, cfg.ignore, x => x.n!) : S[lo.id].length >= MAX_EX) || S[lo.id].some(x => x.ex === e.ex || sameMuscles(mOf(x.ex), mOf(e.ex)))) return false;   // и не туда, где уже стоит упражнение с теми же мышцами
          for (const [m, c] of Object.entries(mOf(e.ex))) {
            if (!(c > 0)) continue;
            if (got(lo, m) + c * e.n! > caps.day + 0.01) return false;
            if (cfg.ignore[m]) continue;
            /* (в эталоне нет) с днями «День N» мышца может отдать один из своих дней, если их и после переезда не меньше двух: требование —
               больше одного дня в неделю (решение владельца), а три дня из трёх — не требование. Иначе в трёх днях выравнивать почти нечем */
            if (byTime) { if (trained(m, -c * e.n!, c * e.n!) < Math.min(2, trained(m, 0, 0))) return false; continue; }
            if (got(hi, m) >= 2 - 0.01 && got(hi, m) - c * e.n! < 2 - 0.01 && (got(lo, m) >= 2 - 0.01 || got(lo, m) + c * e.n! < 2 - 0.01)) return false;   // мышца потеряла бы тренировочный день: длинный день её лишается, а короткий либо уже считался, либо до двух подходов не дотянет
          }
          return true;
        };
        /* (в эталоне нет) с днями «День N» переезжает и один подход: из упражнения длинного дня в то же упражнение короткого дня или в упражнение
           с теми же мышцами. Так выравниваются дни, где упражнения на каждую мышцу уже стоят в обоих днях (при двух днях — всегда) */
        const less = (L: ProgEntry[], e: ProgEntry) => estMinutes(c2, L.map(x => x === e ? Object.assign({}, x, { n: x.n! - 1 }) : x));
        const oneSet = (e: ProgEntry) => len(hi) - less(S[hi.id], e);
        const into = (e: ProgEntry) => S[lo.id].find(x => free(x) && x.n! < setCap(c2.ex[x.ex]) && (x.ex === e.ex || sameMuscles(mOf(x.ex), mOf(e.ex)))) || null;
        const shifts = (e: ProgEntry, x: ProgEntry) => {
          if (oneSet(e) >= diff || (time && !inTime(estMinutes(c2, S[lo.id].map(y => y === x ? Object.assign({}, y, { n: y.n! + 1 }) : y)), time))) return false;
          for (const [m, c] of Object.entries(mOf(e.ex))) {
            if (!(c > 0)) continue;
            if (got(lo, m) + c > caps.day + 0.01) return false;
            if (cfg.ignore[m]) continue;
            if (trained(m, -c, c) < Math.min(2, trained(m, 0, 0))) return false;
            /* второе упражнение на мышцу в дне — когда в первом от трёх подходов (rules.ts, TIME_EX): у упражнения, рядом с которым на ту же мышцу есть другое, их не меньше трёх */
            if (time && c >= 1 && e.n! - 1 < TIME_EX.next && S[hi.id].some(y => y !== e && (mOf(y.ex)[m] || 0) >= 1)) return false;
          }
          return true;
        };
        /* (в эталоне нет) с днями «День N» упражнения меняются днями: упражнение длинного дня уходит в короткий, а упражнение короткого с меньшим числом подходов —
           в длинный. Так выравниваются дни, когда в коротком дне уже десять упражнений и новому места нет. Проверки — те же, что у переезда целиком */
        const swaps = (e: ProgEntry, f: ProgEntry) => {
          if (!allowedIn(e.ex, lo.id) || !allowedIn(f.ex, hi.id)) return null;   // (в эталоне нет) дни подряд
          const H = S[hi.id].map(x => x === e ? f : x), L = S[lo.id].map(x => x === f ? e : x), t = len(hi) - estMinutes(c2, H);
          if (!(t > 0.01) || t >= diff || !(Math.abs(estMinutes(c2, H) - estMinutes(c2, L)) < diff - 0.01) || (time && !inTime(estMinutes(c2, L), time))) return null;
          const clash = (D: ProgEntry[], a: ProgEntry) => D.some(x => x !== a && (x.ex === a.ex || sameMuscles(mOf(x.ex), mOf(a.ex))));
          if (clash(L, e) || clash(H, f)) return null;
          if (time && (!roomFor(L.filter(x => x !== e), e.ex, mOf, prio, cfg.ignore, x => x.n!) || !roomFor(H.filter(x => x !== f), f.ex, mOf, prio, cfg.ignore, x => x.n!))) return null;
          const after = (sl: Slot, m: string) => got(sl, m) + (sl === hi ? 1 : sl === lo ? -1 : 0) * ((mOf(f.ex)[m] || 0) * f.n! - (mOf(e.ex)[m] || 0) * e.n!);
          for (const m of new Set(Object.keys(mOf(e.ex)).concat(Object.keys(mOf(f.ex))))) {
            if (after(hi, m) > Math.max(caps.day, got(hi, m)) + 0.01 || after(lo, m) > Math.max(caps.day, got(lo, m)) + 0.01) return null;
            if (!cfg.ignore[m] && SLOTS.filter(sl => after(sl, m) >= 2 - 0.01).length < Math.min(2, trained(m, 0, 0))) return null;
          }
          return t;
        };
        /* (в эталоне нет) ноги не подряд при четырёх днях (выбор владельца «Ноги не подряд», 6 декабря 2026; rules.ts, legsOnly): ноги — в двух днях из четырёх,
           и эти дни длиннее, а упражнение на каждую мышцу верха уже стоит в каждом дне — переносить его некуда, и дни без выбранного времени расходились
           до 50 минут. Тогда упражнение длинного дня вливается всеми подходами в упражнение с теми же мышцами короткого дня, не больше SET_CAP:
           у мышцы на одно упражнение меньше, а подходов и дней столько же. Как вывод 8 аудита — одно упражнение вместо двух, только через день */
        const folds = (e: ProgEntry, x: ProgEntry) => {
          if (x.n! + e.n! > setCap(c2.ex[x.ex])) return null;
          const H = S[hi.id].filter(y => y !== e), L = S[lo.id].map(y => y === x ? Object.assign({}, y, { n: y.n! + e.n! }) : y), t = len(hi) - estMinutes(c2, H);
          if (!(t > 0.01) || !(Math.abs(estMinutes(c2, H) - estMinutes(c2, L)) < diff - 0.01) || (time && !inTime(estMinutes(c2, L), time))) return null;
          for (const [m, c] of Object.entries(mOf(e.ex))) {
            if (!(c > 0)) continue;
            if (got(lo, m) + c * e.n! > caps.day + 0.01) return null;
            if (!cfg.ignore[m] && trained(m, -c * e.n!, c * e.n!) < Math.min(2, trained(m, 0, 0))) return null;
          }
          return t;
        };
        const find = () => {
          const moves: { e: ProgEntry; to: ProgEntry | null; with?: ProgEntry; all?: boolean; t: number }[] = S[hi.id].filter(e => free(e) && fits(e)).map(e => ({ e, to: null, t: own(e) }));
          if (byTime) for (const e of S[hi.id]) { if (!free(e) || e.n! <= 2) continue; const x = into(e); if (x && shifts(e, x)) moves.push({ e, to: x, t: oneSet(e) }); }
          if (byTime && !moves.length) for (const e of S[hi.id]) for (const f of S[lo.id]) { if (!free(e) || !free(f) || f.n! >= e.n!) continue; const t = swaps(e, f); if (t != null) moves.push({ e, to: null, with: f, t }); }
          if (byTime && !moves.length && legs4) for (const e of S[hi.id]) for (const x of S[lo.id]) { if (!free(e) || !free(x) || (x.ex !== e.ex && !sameMuscles(mOf(x.ex), mOf(e.ex)))) continue; const t = folds(e, x); if (t != null) moves.push({ e, to: x, all: true, t }); }
          return moves.sort((a, b) => Math.abs(diff / 2 - a.t) - Math.abs(diff / 2 - b.t))[0] || null;
        };
        let mv = find();
        /* (в эталоне нет) с днями «День N»: из самого длинного дня переносить нечего — в короткий день идёт что-то из следующего по длине: короткий день растёт, разница сжимается */
        if (!mv && byTime) for (const src of byLoad.slice(1, -1)) { hi = src; diff = len(hi) - len(lo); if (diff <= 0.01) break; mv = find(); if (mv) break; }
        /* (в эталоне нет) сплит при четырёх днях (rules.ts, splitDays): упражнения дня одной половины в день другой не переезжают, и самый короткий день
           часто из другой половины. Тогда день отдаёт самому короткому дню, куда его упражнения можно: обычно это день его половины. Правило «10 минут»
           для сплита ослаблено, но дни внутри половины выравниваются так же (решение владельца, 1 декабря 2026; docs/03, раздел 30, пункт 5) */
        if (!mv && byTime && four) for (const src of byLoad.slice(0, -1)) {
          for (const dst of byLoad.slice(byLoad.indexOf(src) + 1).reverse()) { hi = src; lo = dst; diff = len(hi) - len(lo); if (diff <= EVEN.min) break; mv = find(); if (mv) break; }
          if (mv) break;
        }
        if (!mv) break;
        const whole = (cand: ProgEntry, from: Slot, to: Slot) => {
          S[from.id].splice(S[from.id].indexOf(cand), 1);
          const src = cand.isNew ? cand.from : from.id;                  // новое упражнение ниоткуда не переезжало: о нём скажет заметка «Новое …»
          if (src && src !== to.id && (cur[src] || []).some(x => x.ex === cand.ex)) ev.text.push(nm(cand.ex) + ' (' + SLOT[src].s.toLowerCase() + ' → ' + to.s.toLowerCase() + ')');
          if (!cand.isNew) { cand.isNew = true; cand.from = from.id; }
          insertIn(S[to.id], cand); ev.evened.push(cand);
        };
        if (mv.with) { whole(mv.e, hi, lo); whole(mv.with, lo, hi); continue; }
        if (mv.all) {   // (в эталоне нет) упражнение влилось в упражнение короткого дня (folds)
          const e = mv.e, x = mv.to!;
          x.n! += e.n!; x.chg = (x.chg || 0) + e.n!; S[hi.id].splice(S[hi.id].indexOf(e), 1);
          r.fold.push({ ex: e.ex, sl: lo, into: x.ex, n: e.n!, was: !e.isNew || !!e.from });
          continue;
        }
        if (mv.to) {
          const e = mv.e, x = mv.to;
          e.n!--; e.chg = (e.chg || 0) - 1; x.n!++; x.chg = (x.chg || 0) + 1;
          /* переезд подхода назван, когда оба упражнения уже стояли в программе; у нового упражнения его подходы называет заметка «Новое …», а у прежнего — прибавка или убавка */
          if (!e.isNew && !x.isNew) {
            ev.shifted.set(e, (ev.shifted.get(e) || 0) - 1); ev.shifted.set(x, (ev.shifted.get(x) || 0) + 1);
            const k = nm(e.ex) + (x.ex !== e.ex ? ' → ' + nm(x.ex) : '') + ' (' + hi.s.toLowerCase() + ' → ' + lo.s.toLowerCase() + ')'; ev.shiftText.set(k, (ev.shiftText.get(k) || 0) + 1);
          }
          continue;
        }
        whole(mv.e, hi, lo);
      }
      }
    };
    /* (в эталоне нет) день, который после перестановки (orderOf) не укладывается во время, переставляется, и поиск идёт ещё раз на том же уровне:
       сначала он укорачивает такой день (шаг 0c), потом добирает. Не больше трёх раз; дни, которые и так укладываются, не трогаются — их порядок
       ставит шаг в конце сборки и пишет о нём заметку */
    const settle = (S: ProgSlots, lv: number, r: OptRes) => {
      for (let pass = 0; pass < 3; pass++) {
        const late = SLOTS.filter(sl => S[sl.id].length && !inTime(estMinutes(c2, orderOf(S[sl.id])), time));
        if (!late.length) return;
        for (const sl of late) S[sl.id] = orderOf(S[sl.id]);
        const r2 = optimise(c2, S, { z, ignore: cfg.ignore, prio, budget, dayCap: caps.day, level: lv, allDays: scratch || everyDay, time, split, links: pairLinks, pairIgn: pIgn, glutes: !!group && group.ids.includes('glutes'), maint }, define);
        r.cut = r.cut.concat(r2.cut); r.fold = r.fold.concat(r2.fold); r.left = r2.left; r.over = r2.over; r.once = r2.once; r.hit = r2.hit;
      }
    };
    let start = clone(slots);
    type Pick = { level: number; res: OptRes; slots: ProgSlots; ev: Ev };
    let why = null as string | null, pick = null as Pick | null;
    let tried: Record<number, { res: OptRes; slots: ProgSlots; ev: Ev }> = {};   // (в эталоне нет) последняя попытка каждого уровня: по ней видно, что остановило следующий
    const attempt = (lv: number) => {
      const trial = clone(start), r = optimise(c2, trial, { z, ignore: cfg.ignore, prio, budget, dayCap: caps.day, level: lv, allDays: scratch || everyDay, time, split, links: pairLinks, pairIgn: pIgn, glutes: !!group && group.ids.includes('glutes'), maint }, define), ev = newEv();
      if (byTime) evenDays(trial, lv, r, ev);                            // (в эталоне нет) с днями «День N» уровень судится по выровненным дням
      if (byTime && time) settle(trial, lv, r);                          // (в эталоне нет) и по времени дней в том порядке, в каком они встанут
      if (!pick) why = r.hit;
      tried[lv] = { res: r, slots: trial, ev };
      if (!pick || r.left.length < pick.res.left.length || (r.left.length === pick.res.left.length && lv > pick.level)) pick = { level: lv, res: r, slots: trial, ev };
      return { ok: !r.left.length, trial };
    };
    const aim = strong || solo ? Math.max(z.min, z.opt - STRONG.under) : z.opt;   // в силовом режиме и в силе в одном базовом подсобка целится ниже рабочей зоны
    const top = time && !strong && !solo ? fillTop(z, Object.keys(prio).length > 0, PRIO_K) : 0;
    /* (в эталоне нет) с выбранным временем на тренировку каждая мышца — хотя бы два дня в неделю (решение владельца: «мышца должна все эти дни тренироваться»).
       Время заполняется подходами раньше, чем второй день достаётся всем мышцам; если уровнем-тремя ниже второй день помещается всем, берётся он */
    const thin = (r: OptRes, sl: ProgSlots) => { const D = progTally(c2, sl).day; return (r.once || []).filter(m => !(solo && ((cfg.ex[focus!].m || {})[m] || 0) >= 1) && SLOTS.filter(x => ((D[x.id] || {} as Record<string, number>)[m] || 0) >= 2 - 0.01).length < 2); };
    let lv0 = 0, over0 = 0, thinUp: string[] = [];                     // thinUp — у них уровнем выше был бы один день в неделю: поэтому уровень ниже
    /* поиск уровня от раскладки from (в эталоне — один проход от того, что стоит в днях; с днями «День N» его повторяет доводка ниже) */
    const search = (from: ProgSlots) => {
    start = clone(from); backFix(start); pick = null; why = null; tried = {}; thinUp = [];
    const first = attempt(aim);
    if (!first.ok && aim > z.min) {
      /* the next guess: what the weakest muscle reached, a priority one counted at its share */
      const pv = progTally(c2, first.trial).pv, low = Math.min(...growing.map(m => (pv[m] || 0) / (prio[m] ? PRIO_K : 1)));
      let lv = Math.max(z.min, Math.min(aim - 1, Math.floor(low + 0.75)));
      if (attempt(lv).ok) { while (lv + 1 < aim && attempt(lv + 1).ok) lv++; }
      else while (lv > z.min && !attempt(--lv).ok);
    }
    /* (в эталоне нет) Дни 1…N, неделя перекладывается под другое число дней (то же условие, что у шага 8а): поиск идёт от раскладки, сложенной
       под прежнее число дней, и первый проход часто останавливается на уровне ниже достижимого — сразу после «Принять» та же сборка давала заметно
       больше. Поэтому поиск повторяется от найденной раскладки, пока общий уровень растёт (не больше четырёх раз) */
    if (reshape && !pick!.res.left.length && pick!.level < aim) for (let k = 0; k < 4; k++) {
      const was = pick!.level, cutWas = pick!.res.cut, foldWas = pick!.res.fold;
      start = clone(pick!.slots);
      const again = attempt(aim);
      if (!again.ok && aim > z.min) {
        const pv = progTally(c2, again.trial).pv, low = Math.min(...growing.map(m => (pv[m] || 0) / (prio[m] ? PRIO_K : 1)));
        let lv = Math.max(was + 1, Math.min(aim - 1, Math.floor(low + 0.75)));
        if (lv < aim) { if (attempt(lv).ok) { while (lv + 1 < aim && attempt(lv + 1).ok) lv++; } else while (lv > was + 1 && !attempt(--lv).ok); }
      }
      if (pick!.level === was) break;
      pick!.res.cut = cutWas.concat(pick!.res.cut); pick!.res.fold = foldWas.concat(pick!.res.fold);
    }
    /* (в эталоне нет) с выбранным временем в «Массе» и «Гибриде» время заполняется подходами (решение владельца, 25 ноября 2026; rules.ts, fillTop):
       уровень растёт выше начала рабочей зоны, пока все мышцы его достают, дни укладываются во время и неделя — в лимит */
    lv0 = pick!.level; over0 = (pick!.res.over || []).length;
    if (top && !pick!.res.left.length && lv0 >= aim) {
      /* каждый следующий уровень ищется сначала от раскладки предыдущего (так быстрее и обычно лучше), а не вышло — от исходной, как остальные уровни;
         уровень не берётся, если у него больше мышц заметно выше своего уровня, чем у начального: «Равномерно» остаётся равномерным */
      const start0 = start, good = () => !pick!.res.left.length && (pick!.res.over || []).length <= over0;
      for (let lv = lv0 + 1; lv <= top; lv++) {
        const was: Pick = pick!;
        start = start0;
        attempt(lv);
        if (pick !== was && good()) continue;
        pick = was; start = clone(was.slots);
        attempt(lv);
        if (pick !== was && good()) { pick!.res.cut = was.res.cut.concat(pick!.res.cut); pick!.res.fold = was.res.fold.concat(pick!.res.fold); continue; }
        pick = was; break;
      }
      start = start0;
    }
    const up = time && !pick!.res.left.length ? thin(pick!.res, pick!.slots) : [];
    if (up.length) for (let lv = pick!.level - 1; lv >= Math.max(z.min, Math.min(lv0, pick!.level) - 3); lv--) {   // (в эталоне нет) после заполнения времени — до тех же трёх уровней ниже, что и без него
      attempt(lv);
      const t = tried[lv];
      if (!t.res.left.length && !thin(t.res, t.slots).length) { pick = { level: lv, res: t.res, slots: t.slots, ev: t.ev }; thinUp = up; break; }
    }
    /* (в эталоне нет) дни подряд с выбранным временем: разминка во времени (25 ноября 2026) делает день вне пары дороже, и первый проход часто
       останавливается ниже достижимого — сразу после «Принять» та же сборка давала больше. Поэтому поиск повторяется от найденной раскладки,
       пока общий уровень растёт и второй день есть у всех мышц (не больше четырёх раз), — как у недели под другое число дней */
    if (split && time && !pick!.res.left.length) for (let k = 0; k < 4; k++) {
      const was = pick!, hi = Math.max(aim, top || 0);
      let got = null as typeof pick;
      start = clone(was.slots);
      for (let lv = was.level + 1; lv <= hi; lv++) {
        pick = was; attempt(lv);
        const t = tried[lv];
        if (t.res.left.length || thin(t.res, t.slots).length || (top && lv > aim && (t.res.over || []).length > over0)) break;
        got = { level: lv, res: t.res, slots: t.slots, ev: t.ev };
      }
      pick = was;
      if (!got) break;
      got.res.cut = was.res.cut.concat(got.res.cut); got.res.fold = was.res.fold.concat(got.res.fold);
      pick = got; thinUp = [];
    }
    };
    /* (в эталоне нет) Гиперэкстензия уступает мышцам (выбор владельца «Уступает мышцам», 3 декабря 2026; docs/03, раздел 18, пункт 5). Каждый проход поиска —
       и первый, и проходы доводки ниже — ищет раскладку с ней, а когда с ней у мышцы один день в неделю или дни расходятся по длине больше чем на EVEN.min минут
       (кроме сплита четырёх дней «Массы»: там это правило ослаблено) или день не укладывается в выбранное время, — ещё и без неё от той же раскладки.
       Без неё у мышцы два дня (дни ровнее, день во времени) — гиперэкстензия
       идёт по BACK_EX.sets подхода, а если мешает и так — сборка её не ставит, с заметкой. Решение — часть прохода, поэтому доводка приходит к раскладке,
       которую сборка после «Принять» найдёт снова, с тем же решением */
    const lone = (S: ProgSlots) => { const D = progTally(c2, S).day; return tracked.filter(m => !(solo && ((cfg.ex[focus!].m || {})[m] || 0) >= 1) && SLOTS.filter(x => ((D[x.id] || {} as Record<string, number>)[m] || 0) >= 2 - 0.01).length < 2); };
    const judge = (S: ProgSlots) => { const B = asBuilt(S, false), m = SLOTS.filter(sl => B[sl.id].length).map(sl => estMinutes(c2, B[sl.id])); return { lone: lone(S), uneven: !four && m.length > 1 && Math.max(...m) - Math.min(...m) > EVEN.min, late: !!time && m.some(x => !inTime(x, time)) }; };   // late — день не укладывается в выбранное время
    type Judged = ReturnType<typeof judge>;
    let backCut = 0, backWhy = null as Judged | null;                   // backCut: BACK_EX.sets — по два подхода, -1 — без неё; backWhy — что было бы с ней
    const strip = (S: ProgSlots): ProgSlots => Object.fromEntries(SLOTS.map(sl => [sl.id, S[sl.id].filter(e => e.ex !== backId)]));
    const withBack = (S: ProgSlots): ProgSlots => { const T = strip(S); for (const d of backDays) T[d].push({ ex: backId!, n: BACK_EX.sets, pin: true, isNew: !(cur[d] || []).some(e => e.ex === backId) }); return T; };
    /* каждый поиск прохода — от того же справочника: упражнения встроенного списка, которые добавил один поиск, другому не мешают */
    const book = () => ({ pick, why, tried, thinUp, lv0, over0, ex: Object.assign({}, c2.ex), made: Object.assign({}, create) });
    const reopen = (b: ReturnType<typeof book>) => {
      ({ pick, why, tried, thinUp, lv0, over0 } = b);
      for (const k of Object.keys(c2.ex)) if (!(k in b.ex)) delete c2.ex[k];
      Object.assign(c2.ex, b.ex);
      for (const k of Object.keys(create)) if (!(k in b.made)) delete create[k];
      Object.assign(create, b.made);
    };
    const decide = (from: ProgSlots) => {
      backCut = 0; backWhy = null; backMax = BACK_EX.solo;
      if (!backId) { search(from); return; }
      const at = book();
      search(withBack(from));
      const j3 = judge(pick!.slots);
      if (!j3.lone.length && !j3.uneven && !j3.late) return;
      const on = book(), had3 = SLOTS.some(sl => pick!.slots[sl.id].some(e => e.ex === backId && +e.n! > BACK_EX.sets));
      reopen(at); search(strip(from));
      const j0 = judge(pick!.slots), worse = (j: Judged) => j.lone.some(m => !j0.lone.includes(m)) || (j.uneven && !j0.uneven) || (j.late && !j0.late);
      if (!worse(j3)) { reopen(on); return; }
      backWhy = { lone: j3.lone.filter(m => !j0.lone.includes(m)), uneven: j3.uneven && !j0.uneven, late: j3.late && !j0.late };
      if (had3) {
        const off = book();
        reopen(at); backMax = BACK_EX.sets; search(withBack(from));
        if (!worse(judge(pick!.slots))) { backCut = BACK_EX.sets; return; }
        reopen(off);
      }
      backCut = -1;
    };
    decide(slots);
    /* (в эталоне нет) Сборка доводит программу до итога сама (29 ноября 2026, задача «Починить повторную сборку той же программы»). Поиск пошаговый
       и идёт от того, что стоит в днях: от пустых дней и от принятой программы он шёл разными путями, и сразу после «Принять» та же сборка
       иногда предлагала другую раскладку (49 из 592 сочетаний цели, дней и времени на встроенном справочнике). С днями «День N» найденная
       раскладка проверяется так, как её увидит сборка после «Принять»: в порядке дня, без пометок «новое», — и поиск идёт от неё ещё раз,
       пока раскладка не перестанет меняться (не больше трёх раз). Не изменилась — остаётся первый проход со своими пометками и заметками;
       изменилась — пометки «новое», «перенесено», «убрано» и число подходов считаются от того, что стояло в днях до сборки (cur) */
    if (byTime) {
      const shape = (S: ProgSlots) => SLOTS.map(sl => S[sl.id].map(e => e.ex + ':' + (e.n || '')).join(',')).join('|');
      const bare = (S: ProgSlots): ProgSlots => Object.fromEntries(SLOTS.map(sl => [sl.id, S[sl.id].map(e => Object.assign({ ex: e.ex }, e.n ? { n: e.n } : {}, e.pin ? { pin: true } : {}))]));   // как её сохранит «Принять»; закреплённое «на массу» сборка закрепит снова
      const keyOf = (d: string, ex: string) => d + ':' + ex, evKeys = (P: Pick) => new Set(SLOTS.flatMap(sl => P.slots[sl.id].filter(e => P.ev.evened.includes(e)).map(e => keyOf(sl.id, e.ex))));
      const ctx = { pick, why, tried, thinUp, lv0, over0, backCut, backWhy }, cuts = pick!.res.cut.slice(), folds = pick!.res.fold.slice(), texts = pick!.ev.text.slice();
      let fin = asBuilt(pick!.slots, empty || scratch), evened = evKeys(pick!), moved = false;
      for (let k = 0; k < 3; k++) {
        for (const id of Object.keys(create)) if (id !== backId && !SLOTS.some(sl => fin[sl.id].some(e => e.ex === id))) { delete create[id]; delete c2.ex[id]; }   // (в эталоне нет) гиперэкстензия остаётся: проход ищет и с ней
        decide(bare(fin));
        const P = pick!;
        if (shape(asBuilt(P.slots, false)) === shape(fin)) break;
        /* пометки второго прохода — от раскладки fin, а пометки fin — от того, что стояло в днях до сборки: одно складывается с другим.
           Упражнение в дне одно, поэтому прежнее место упражнения находится по дню и названию */
        const was = (d: string | undefined, ex: string) => d ? fin[d].find(x => x.ex === ex) || null : null, next = new Set<string>();
        for (const sl of SLOTS) for (const e of P.slots[sl.id]) {
          const src = e.isNew ? e.from : sl.id, q = was(src, e.ex), ev2 = P.ev.evened.includes(e);
          if (!q) { e.isNew = true; delete e.from; delete e.chg; continue; }
          const o = q.isNew ? q.from : src, chg = (q.chg || 0) + (e.chg || 0);
          if (chg) e.chg = chg; else delete e.chg;
          if (q.was) e.was = q.was;
          if (!o) { e.isNew = true; delete e.from; } else if (o === sl.id) { delete e.isNew; delete e.from; } else { e.isNew = true; e.from = o; }
          if (e.from && (ev2 || evened.has(keyOf(src!, e.ex)))) next.add(keyOf(sl.id, e.ex));
        }
        for (const c of P.res.cut) { const q = was(c.sl.id, c.ex); if (q && (!q.isNew || q.from)) cuts.push(q.isNew ? Object.assign({}, c, { sl: SLOT[q.from!] }) : c); }
        for (const f of P.res.fold) { const q = was(f.sl.id, f.ex); folds.push(Object.assign({}, f, { was: !!q && (!q.isNew || !!q.from) })); }
        texts.push(...P.ev.text);
        fin = asBuilt(P.slots, false); evened = next; moved = true;
      }
      if (!moved) ({ pick, why, tried, thinUp, lv0, over0, backCut, backWhy } = ctx);
      else {
        const res = pick!.res;
        res.cut = cuts.filter((c, i) => !fin[c.sl.id].some(e => e.ex === c.ex) && cuts.findIndex(x => x.ex === c.ex && x.sl === c.sl) === i);
        res.fold = folds;
        pick = { level: pick!.level, res, slots: fin, ev: { evened: SLOTS.flatMap(sl => fin[sl.id].filter(e => evened.has(keyOf(sl.id, e.ex)))), text: [...new Set(texts)], shifted: new Map(), shiftText: new Map() } };
      }
    }
    const level = pick!.level, res = pick!.res;
    for (const sl of SLOTS) slots[sl.id] = pick!.slots[sl.id];
    for (const id of Object.keys(create)) if (!SLOTS.some(sl => slots[sl.id].some(e => e.ex === id))) { delete create[id]; delete c2.ex[id]; }
    if (empty || scratch) for (const sl of SLOTS) slots[sl.id] = ranked(slots[sl.id]);
    /* 8а. Выравнивание дней после поиска — когда неделя перекладывается под другое число дней без правил приложения; с днями «День N» дни уже выровнены
       в попытке уровня (evenDays в attempt) */
    const ev = pick!.ev;
    if (reshape && !byTime) evenDays(slots, level, res, ev);
    const evened = ev.evened, shifted = ev.shifted;
    for (const id of Object.keys(create)) if (!SLOTS.some(sl => slots[sl.id].some(e => e.ex === id))) { delete create[id]; delete c2.ex[id]; }
    const shiftList = [...ev.shiftText].map(([k, n]) => k.replace(/\)$/, ', ' + nSets(n) + ')'));
    if (ev.text.length || shiftList.length) note('Дни выровнены по длине', ev.text.concat(shiftList).join(', ') + '. ' + (byTime && four ? 'Упражнение или подход переезжает из длинного дня в короткий, куда можно по половинам сплита, пока разница между ними больше ' + EVEN.min + ' минут' : byTime ? 'Упражнение или подход переезжает из самого длинного дня в самый короткий, пока разница между ними больше ' + EVEN.min + ' минут' : 'Упражнение целиком переехало из самого длинного дня в самый короткий') + ': объём за неделю тот же, меняется только день.');
    const T = now(), tot = SLOTS.reduce((a, sl) => a + (T.load[sl.id] || 0), 0);
    const names = (ids: string[]) => list(ids.map(m => MUSCLE[m].n.toLowerCase()));
    /* (в эталоне нет) заметка о гиперэкстензии — на её месте среди заметок: сколько подходов, а когда она уступила мышцам — почему */
    if (backId) {
      const cost = backWhy ? (backWhy.lone.length ? 'у мышц (' + names(backWhy.lone) + ') остался бы один день в неделю' : backWhy.uneven ? 'дни разошлись бы по длине больше чем на ' + EVEN.min + ' минут' : 'тренировка вышла бы длиннее ' + fmtDur(time!)) : '', late = !!backWhy && !backWhy.lone.length && !backWhy.uneven;
      const helpB = [SLOTS.length < 4 ? 'ещё одним днём' : '', time && moreT ? 'большим временем на тренировку' : ''].filter(Boolean);
      const how = 'Без веса, ' + BACK_EX.lo + '–' + BACK_EX.hi + ' повторов с запасом ' + BACK_EX.rir + ', последним упражнением';
      notes.splice(backAt, 0, backCut < 0 ? { t: 'Гиперэкстензии нет', x: 'С ней ' + cost + (time && !late ? ': в ' + fmtDur(time) + ' на тренировку всё не помещается' : '') + ', а ' + (backWhy && backWhy.lone.length ? 'второй день мышцы' : late ? 'время тренировки' : 'ровные дни') + ' важнее.' + (helpB.length ? ' Встанет с ' + helpB.join(' или с ') + '.' : '') + ' Выключается совсем в «Что беречь».' }
        : backCut ? { t: 'Гиперэкстензия ' + backDays.map(onDay).join(' и ') + ' — по ' + BACK_EX.sets + ' подхода', x: how + '. В программе без становой и румынской тяги их три, но тогда ' + cost + ', поэтому по ' + BACK_EX.sets + '. Выключается в «Что беречь».' }
        : { t: 'Гиперэкстензия ' + backDays.map(onDay).join(' и '), x: how + ': ' + BACK_EX.sets + ' подхода, а в программе без становой и румынской тяги — ' + BACK_EX.solo + '. Разгибатели спины в расчёт подходов не входят, а прямой работы им нужно немного. Выключается в «Что беречь».' });
    }
    const spanOf = (ids: string[]) => { const v = ids.map(m => T.pv[m] || 0), a = fmt(Math.min(...v), 1), b = fmt(Math.max(...v), 1); return a === b ? a : 'от ' + a + ' до ' + b; };
    const pm = tracked.filter(m => prio[m]), rest = growing.filter(m => !prio[m]), half = rest.filter(m => (T.pv[m] || 0) < z.opt - 0.01), kept = tracked.filter(m => maint[m]);
    let noRoom = (time ? 'в ' + fmtDur(time) + ' на тренировку больше не помещается' : 'в днях уже по девять упражнений ' + capWords()) + ' или мешает лимит ' + caps.day + ' подходов на мышцу за тренировку', roomFix = '';
    /* (в эталоне нет) с днями «День N» причина, по которой общий уровень не выше, — та, что остановила следующий уровень, а не первая попытка:
       иначе при свободных подходах заметка советовала увеличить лимит недели (решение владельца, 23 ноября 2026). Когда следующему уровню
       мешает не лимит, заметка называет мышцы, которые выше не поднять, и что поможет */
    const next = appRules() && !res.left.length ? tried[level + 1] : undefined;
    /* (в эталоне нет) с выбранным временем дни бывают полны и по числу упражнений (десять, rules.ts): тогда так и сказано, а большее время не советуется */
    const packedBy = (S: ProgSlots) => !!time && SLOTS.every(sl => crowded(S[sl.id])), longIn = (S: ProgSlots) => packedBy(S) ? 'в каждой тренировке уже по десять упражнений' : long;
    const helpsIn = (S: ProgSlots) => [SLOTS.length < 4 ? 'ещё один тренировочный день' : '', moreT && !packedBy(S) ? 'время на тренировку от ' + fmtDur(moreT) : ''].filter(Boolean);
    const helps = helpsIn(next ? next.slots : slots), used = ' Лимит недели тут ни при чём: занято ' + nSets(+tot.toFixed(1)) + ' из ' + budget + '.';
    if (thinUp.length) {
      /* (в эталоне нет) уровень взят ниже ради второго дня: так и сказано */
      why = 'full';
      noRoom = 'уровнем выше у части мышц (' + names(thinUp) + ') остался бы один день в неделю, а в ' + fmtDur(time) + ' на тренировку не помещается и то и другое';
      roomFix = used + ' Поможет ' + (helps.length ? helps.join(' или ') : 'замена упражнений вручную') + '.';
    } else if (next && next.res.hit) {
      why = next.res.hit;
      const short = next.res.left, packed = SLOTS.every(sl => full(next.slots[sl.id]));
      if (why === 'full' && short.length) {
        noRoom = names(short) + ' выше не поднять — ' + (packed ? longIn(next.slots) : 'упражнения на ' + (short.length > 1 ? 'них' : 'неё') + ' уже ' + capWords() + ' или упираются в лимит ' + caps.day + ' подходов на мышцу за тренировку');
        roomFix = used + ' Поможет ' + (packed ? (helps.length ? helps.join(' или ') : 'замена упражнений вручную') : 'ещё одно упражнение на ' + (short.length > 1 ? 'эти мышцы' : 'эту мышцу') + ' в справочнике') + '.';
      }
    }
    const plus = ' Точечно прибавить или убавить мышце можно кнопками «+» и «−» в таблице объёма.', sum = ' Всего ' + nSets(+tot.toFixed(1)) + ' при лимите ' + budget + '.';
    const lower = why === 'budget' ? 'Лимита ' + budget + ' подходов в неделю не хватает, чтобы довести все мышцы до рабочей зоны (от ' + z.opt + ')' : 'До рабочей зоны (от ' + z.opt + ') все мышцы разом не дотянуть: ' + noRoom;
    const nearly = 'Почти все мышцы в рабочей зоне (от ' + z.opt + '). На полподхода не дотягивают: ' + names(half) + ' — косвенная нагрузка считается половинами, поэтому ровно не сходится.';
    /* (в эталоне нет) время заполнено подходами (rules.ts, fillTop): заметка говорит, до какого уровня и что не дало подняться выше */
    let filled = '';
    if (top && level > aim) {
      const nx = tried[level + 1], stop = thinUp.length ? 'Уровнем выше у части мышц (' + names(thinUp) + ') остался бы один день в неделю.'
        : level >= top ? (pm.length ? 'Выше не поднимается: у приоритета потолок ' + (z.high - 2) + ' подходов, и с остальными выше ' + level + ' он перестал бы быть в полтора раза больше.' : 'Выше не поднимается: это верх рабочей зоны (до ' + z.high + ').')
        : !nx ? ''
        : nx.res.hit === 'budget' ? 'Выше не даёт лимит ' + budget + ' подходов в неделю.'
        : nx.res.left.length ? names(nx.res.left) + ' выше не поднять — ' + (SLOTS.every(sl => full(nx.slots[sl.id])) ? longIn(nx.slots) : 'упражнения на ' + (nx.res.left.length > 1 ? 'них' : 'неё') + ' уже ' + capWords() + ' или упираются в лимит ' + caps.day + ' подходов на мышцу за тренировку') + '.'
        : (nx.res.over || []).length > over0 ? 'Уровнем выше — перекос: ' + names(nx.res.over!) + ' заметно выше остальных.' : '';
      filled = ' Время на тренировку заполнено подходами: общий уровень поднят с ' + z.opt + ' до ' + level + ' подходов в неделю' + (pm.length ? ', у приоритета — до ' + Math.min(z.high - 2, Math.round(level * PRIO_K)) : '') + ', пока каждая тренировка укладывается в ' + fmtDur(time) + '.' + (stop ? ' ' + stop.charAt(0).toUpperCase() + stop.slice(1) : '');
    }
    const oneMore = DAYS.week ? 'четвёртый тренировочный день' : SLOTS.length < 4 ? 'ещё один тренировочный день' : '';   // при четырёх днях добавлять уже нечего
    const stuck = () => note('Не дотянуты: ' + names(res.left), res.hit === 'budget' ? 'Лимит ' + budget + ' подходов в неделю исчерпан. Чтобы закрыть остальное, нужен больший лимит' + (oneMore ? ' или ' + oneMore : '') + '.' : 'Добавлять некуда: ' + noRoom + '. Поможет ' + (oneMore ? oneMore + ' или ' : '') + 'замена упражнений вручную.');
    if (strong || solo) {
      if (res.left.length) stuck();
      /* (в эталоне нет) «Сила: <упражнение>» с днями «День N»: мышцы цели — в полтора раза выше остальных (решение владельца, 24 ноября 2026, пункт 8) */
      else if (pm.length) note('Мышцы цели — ' + spanOf(pm) + ', остальные — ' + spanOf(rest) + ' подходов в неделю', 'Мышцы цели (' + names(pm) + ') получают примерно в полтора раза больше остальных: сила движения растёт и с его мышцами — это тренерское правило. Остальная подсобка целится ниже рабочей зоны — в ' + aim + ' подходов в неделю вместо ' + z.opt + ': место в неделе и силы на восстановление отданы цели. Набранное при этом не уходит — по исследованиям для этого хватает и трети объёма, — но растут мышцы медленнее, чем в рабочей зоне.'
        + (level < aim ? ' До ' + aim + ' все мышцы разом не дотянуть: ' + (why === 'budget' ? 'не хватает лимита ' + budget + ' подходов в неделю' : noRoom) + ', поэтому уровни ниже, пропорция та же.' + roomFix : '') + sum + plus);
      else note('Подсобка — ' + spanOf(growing) + ' подходов на мышцу', 'В силовом режиме подсобка целится ниже рабочей зоны — в ' + aim + ' подходов в неделю вместо ' + z.opt + ': место в неделе и силы на восстановление отданы базовым. Набранное при этом не уходит — по исследованиям для этого хватает и трети объёма, — но растут мышцы медленнее, чем в рабочей зоне.'
        + (level < aim ? ' До ' + aim + ' все мышцы разом не дотянуть: ' + (why === 'budget' ? 'не хватает лимита ' + budget + ' подходов в неделю' : noRoom) + ', поэтому уровень общий, но ниже.' + roomFix : '') + sum + plus);
    } else if (!pm.length) {
      const span = spanOf(growing);
      if (res.left.length) stuck();
      else if (level < z.opt) note('Нагрузка поровну: ' + span + ' подходов на мышцу', lower + (why === 'budget' ? ', поэтому он разделён поровну. Чтобы поднять общий уровень, увеличь лимит недели.' : '. Поэтому уровень общий, но ниже.' + roomFix) + plus);
      else if (half.length) note('Нагрузка поровну: ' + span + ' подходов на мышцу', nearly + filled + sum + plus);
      else note('Все мышцы в рабочей зоне, поровну', 'Каждая мышца в цели получает ' + span + ' подходов в неделю, ни одна не выделяется.' + filled + sum);
    } else {
      const share = 'Приоритетные мышцы (' + names(pm) + ') получают примерно в полтора раза больше остальных, но не больше: каждый следующий подход прибавляет всё меньше, а остальным мышцам нужен свой объём. Остальные делят объём поровну. ';
      if (res.left.length) stuck();
      else note('Приоритет — ' + spanOf(pm) + ', остальные мышцы — ' + spanOf(rest) + ' подходов в неделю', share + (level < z.opt ? lower + (why === 'budget' ? ': уровни ниже, пропорция та же. Чтобы поднять всех, увеличь лимит недели.' : '. Уровни ниже, пропорция та же.' + roomFix) + plus
        : (half.length ? nearly : 'Все мышцы в рабочей зоне (от ' + z.opt + ').') + filled + sum));
    }
    /* (в эталоне нет) мышцы на поддержании: сколько им и почему (пункт 11 вопросов владельца, 28 ноября 2026) */
    if (kept.length && !res.left.length) note('Минимальный объём: ' + names(kept) + ' — ' + spanOf(kept) + ' подходов в неделю', 'Им треть общего уровня, но не меньше ' + MAINT.min + ' подходов в неделю: набранное держится и на трети объёма — это исследования. Освободившиеся подходы и время ушли мышцам, которые растут.');
    if (res.over!.length) note('Чуть выше своего уровня: ' + names(res.over!), 'Эти мышцы работают попутно почти во всех упражнениях на соседние или ' + (appRules() ? 'в базовых, где число подходов постоянное' : 'в упражнениях по процентам, где число подходов задаёт волна') + '. Убрать у них ещё — значит недодать соседям.');
    /* у лёгкого дня числа подходов и диапазона нет: в эталоне его строка читается как «undefined × 8–12». С днями «День N» её нет — о лёгком дне сказано своей заметкой */
    for (const sl of SLOTS) for (const e of slots[sl.id]) if (e.isNew && !e.from && !(everyDay && isLight(c2, e.ex))) {
      const ms = Object.entries(mOf(e.ex)).filter(x => x[1] >= 1).map(x => x[0]);
      note('Новое ' + onDay(sl.id) + ': ' + nm(e.ex), e.n + ' × ' + rangeOf(done, c2, e.ex).join('–') + '. ' + ms.map(m => MUSCLE[m].n + ': было ' + fmt(before.pv[m] || 0, 1) + ', станет ' + fmt(T.pv[m] || 0, 1) + ' в неделю').join('; ') + '.');
    }
    const ownChg = (e: ProgEntry) => (e.chg || 0) - (shifted.get(e) || 0);   // (в эталоне нет) без подходов, переехавших при выравнивании дней: о них своя заметка
    /* (в эталоне нет) с днями «День N» названы и подходы упражнения, перенесённого ради второго дня мышцы: заметка о переносе говорит «объём за неделю тот же» — про сам перенос */
    const moved = (k: number) => SLOTS.flatMap(sl => slots[sl.id].filter(e => (!e.isNew || (!!e.from && (evened.includes(e) || appRules()))) && (k > 0 ? ownChg(e) > 0 : ownChg(e) < 0)).map(e => nm(e.ex) + ' (' + sl.s.toLowerCase() + ') ' + signed(ownChg(e))));
    if (moved(1).length) note('Прибавлены подходы', moved(1).join(', ') + '.');
    if (moved(-1).length) note('Убраны подходы', moved(-1).join(', ') + '. Эти мышцы получали заметно больше, чем им отведено.');
    if (gone.length) {
      const off = MUSCLES.filter(m => cfg.ignore[m.id] && gone.some(g => (mOf(g.ex)[m.id] || 0) >= 1)).map(m => m.id), byEx: Record<string, string[]> = {};
      for (const g of gone) (byEx[g.ex] = byEx[g.ex] || []).push(g.sl.s.toLowerCase());
      note('Мышцы вне расчёта: ' + names(off) + ' — без подходов', 'Убрано: ' + Object.entries(byEx).map(([id, d]) => nm(id) + ' (' + d.join(', ') + ')').join(', ') + '. В этих упражнениях основная мышца — вне расчёта, а таким мышцам сборка подходы не даёт. Нужны — прибавь кнопкой «+» у мышцы в таблице объёма.');
    }
    /* frequency: what was carried over to another day, and the muscles that still have one day only */
    const carried = SLOTS.flatMap(sl => slots[sl.id].filter(e => e.from && e.from !== sl.id && !evened.includes(e)).map(e => nm(e.ex) + ' (' + SLOT[e.from!].s.toLowerCase() + ' → ' + sl.s.toLowerCase() + ')'));
    if (carried.length) note('Перенесено на другой день', carried.join(', ') + '. Чтобы каждая мышца получала нагрузку хотя бы в два дня недели: объём за неделю тот же, меняется только день.');
    /* в силе в одном базовом его основные мышцы работают в каждой тренировке: лёгкий день даёт им меньше двух подходов в счёте объёма, но днём без нагрузки его не назвать */
    const once = (res.once || []).filter(m => !(solo && ((cfg.ex[focus!].m || {})[m] || 0) >= 1) && SLOTS.filter(sl => ((T.day[sl.id] || {} as Record<string, number>)[m] || 0) >= 2 - 0.01).length < 2);
    /* (в эталоне нет) дни «День N»: когда во всех днях уже по девять упражнений (с выбранным временем — когда в него больше не помещается), мешает не лимит атлета,
       а длина тренировки — так и сказано. С выбранным временем заметка называет и следующее время из списка */
    if (once.length && everyDay && SLOTS.every(sl => full(slots[sl.id]))) {
      const can = ['добавить подход кнопкой «+» у мышцы', 'перенести упражнение вручную', SLOTS.length < 4 ? 'выбрать больше дней в неделю' : '', moreT && !packedBy(slots) ? 'выбрать время на тренировку от ' + fmtDur(moreT) : ''].filter(Boolean);
      note('Один день в неделю: ' + names(once), 'Второй день для этих мышц не поместился: ' + (time ? longIn(slots) + '.' : long + ', больше дневник в один день не ставит.') + ' Можно ' + can.slice(0, -1).join(', ') + ' или ' + can[can.length - 1] + '.');
    }
    else if (once.length) note('Один день в неделю: ' + names(once), 'Второй день для этих мышц не поместился: мешает лимит недели или дня, а переносить упражнения дальше — значит ломать баланс объёма. Можно добавить подход кнопкой «+» у мышцы или перенести упражнение вручную.');
    res.cut = res.cut.filter(c => !SLOTS.some(sl => slots[sl.id].some(e => e.ex === c.ex && e.from === c.sl.id)));
    if (res.cut.length) note('Убрано из программы', res.cut.map(c => nm(c.ex) + ' (' + c.sl.s.toLowerCase() + ')').join(', ') + ': эти упражнения давали лишнее мышцам, которые и так выше своего уровня, или не помещались в лимит недели' + (time ? ' либо в ' + fmtDur(time) + ' на тренировку' : '') + '.');
    /* (в эталоне нет) вывод 8 аудита: что из программы атлета слилось с другим упражнением того же дня */
    const folded = (res.fold || []).filter(f => f.was && slots[f.sl.id].some(e => e.ex === f.into) && !slots[f.sl.id].some(e => e.ex === f.ex));
    /* (в эталоне нет) дни подряд: что сборка сделала и какие мышцы всё же основные в обоих днях пары */
    if (four) {
      /* (в эталоне нет) сплит при четырёх днях: как поделены дни и что из этого вышло. Мышца основная в обеих половинах — так её нагружает
         упражнение, которое сборка не двигает, или упражнение, где основные мышцы из разных половин */
      const both = [...new Set(pairClash(pairLinks, d => slots[d].map(e => e.ex), mOf, cfg.ignore).map(x => x.m))];
      const m = SLOTS.filter(sl => slots[sl.id].length).map(sl => estMinutes(c2, slots[sl.id])), uneven = m.length > 1 && Math.max(...m) - Math.min(...m) > EVEN.min;
      const two = SLOTS.length === 2;   // (в эталоне нет) два дня подряд (просьба владельца, 6 декабря 2026): у мышцы один день
      note('Сплит: ' + splitWords(four) + (both.length ? ' · в обеих половинах: ' + names(both) : ''), (two ? 'Два дня идут подряд, поэтому мышцы делятся на две половины: у каждой мышцы один день в неделе, и второй день не приходится на неотдохнувшие мышцы.' : 'При четырёх днях мышцы делятся на две половины: у каждой мышцы два дня в неделе, а в дне меньше упражнений и больше подходов в каждом.') + ' При равном объёме за неделю сплит растит мышцы и силу так же, как «всё тело» (исследования); какие мышцы вместе — тренерское правило.' + (two ? '' : ' Соседние дни — разные половины, так что тренироваться можно и дни подряд.') + (both.length ? ' ' + names(both).replace(/^./, c => c.toUpperCase()) + ' — в обеих половинах: так стоят упражнения, которые сборка не двигает.' : '') + (uneven ? ' Половины по объёму разные, поэтому и дни разной длины.' : ''));
    }
    else if (pairLinks.length) {
      const both = [...new Set(pairClash(pairLinks, d => slots[d].map(e => e.ex), mOf, pIgn).map(x => x.m))], legs = legsOnly(SLOTS.length);
      const days = 'Дни подряд: ' + pairLinks.map(([a, b]) => dayNo(a) + '–' + dayNo(b)).join(', '), why = ' Это тренерское правило, прямых исследований нет.';
      if (legs) {
        /* (в эталоне нет) четыре дня без сплита: правило только для ног (выбор владельца «Ноги не подряд», 6 декабря 2026). Ноги, которые все вне расчёта
           («Не тренировать» бёдра и ягодицы), — правила нет и заметки нет */
        if (split) note(days + (both.length ? ' · ноги в обоих: ' + names(both) : ''), 'В двух днях подряд ноги — квадрицепс, ягодицы и бицепс бедра — основные только в одном: им на восстановление после тяжёлой работы нужно двое-трое суток, верху тела — меньше суток (обзор исследований). Верх тела — в любом дне; что делить только ноги — тренерское правило.' + (both.length ? ' ' + names(both).replace(/^./, c => c.toUpperCase()) + ' — в обоих днях: так стоят базовые и лёгкие дни, сборка их не двигает.' : ''));
      }
      else if (!split) note(days + ' — мышцы в обоих днях', 'Тренировки идут три дня подряд: у мышцы два дня в неделе, а не соседних дней только два — первый и последний, и средний день остался бы пустым. Поэтому дни собраны как без отметки.' + why);
      else {
        const m = SLOTS.filter(sl => slots[sl.id].length).map(sl => estMinutes(c2, slots[sl.id])), uneven = m.length > 1 && Math.max(...m) - Math.min(...m) > EVEN.min,
          free = !!time && SLOTS.some(sl => !pairLinks.some(l => l.includes(sl.id)));
        note(days + (both.length ? ' · в обоих: ' + names(both) : ''), 'В двух днях подряд мышца основная только в одном, второй её день в неделе — не соседний: после тяжёлой работы у неё есть сутки отдыха.' + why + (both.length ? ' ' + names(both).replace(/^./, c => c.toUpperCase()) + ' — в обоих днях: так стоят базовые и закреплённое упражнение, сборка их не двигает.' : '') + (uneven ? ' Дни из-за этого разной длины: мышцы делятся между днями пары группами — жимы, тяги, ноги, средние дельты.' : '') + (free ? ' Подходов со временем на тренировку может выйти больше или меньше, чем без отметки: в днях пары мышц меньше и разминка короче, а день вне пары берёт все мышцы.' : ''));
      }
    }
    if (folded.length) note('Одно упражнение вместо двух', folded.map(f => nm(f.into) + ' (' + f.sl.s.toLowerCase() + ') +' + f.n + ' вместо ' + nm(f.ex)).join(', ') + '. В длинном дне подходы на мышцу собраны в одно упражнение: для роста считаются подходы, а каждое упражнение — это ещё разминка и настройка снаряда.');
  }

  /* (в эталоне нет) Порядок упражнений в дне (решение владельца, 24 ноября 2026, вопрос сборки 13; rules.ts, dayOrder): первым движение цели «Гибрида» и «Силы: …»
     (тяжёлый или лёгкий день — как и было: «лёгкий день встаёт первым»), за ним базовое дня, лёгкие дни силового режима, упражнения мышц в приоритете
     и закреплённое «на массу»; на каждой ступени многосуставные до изоляции; соседние упражнения — на разные основные мышцы.
     Заметка называет дни, где сборка переставила то, что в них уже стояло; новое упражнение и так отмечено «новое» */
  /* (в эталоне нет) под «Силой» по проценту идёт только цель: базовые справочника, которые стояли в программе базовыми, теперь обычные многосуставные
     (решение владельца, 24 ноября 2026, пункт 8) */
  if (roles && roles.plain) {
    const off = [...new Set(all().map(e => e.ex))].filter(id => cfg.ex[id] && cfg.ex[id].stored === 'cycle' && cfg.ex[id].mode !== 'cycle' && cfg0.ex[id] && cfg0.ex[id].mode === 'cycle');
    if (off.length) note(list(off.map(nm)) + ' — по двойной прогрессии', (opts.strength ? 'Под «Силой»' : 'В «Гибриде» с остальными базовыми «как подсобка»') + ' по проценту идёт только цель. ' + (off.length > 1 ? 'Остальные базовые — обычные многосуставные' : 'Это базовое — обычное многосуставное') + ': ' + TYPE.compound.lo + '–' + (TYPE.compound.lo + TYPE.compound.w) + ' повторов ' + rirText(cfg, off) + ', после цели, подходов — сколько нужно мышцам.');
  }
  if (appRules()) {
    const pm = pmO, turned: string[] = [];
    for (const sl of SLOTS) {
      const L = slots[sl.id], to = orderOf(L);
      if (to === L) continue;
      if (time && !inTime(estMinutes(c2, to), time) && inTime(estMinutes(c2, L), time)) continue;   // (в эталоне нет) переставленный день не укладывается во время, а как стоит — укладывается: время важнее порядка (settle)
      slots[sl.id] = to;
      /* переставлено — то, что стояло в дне до сборки (cur), идёт в другом порядке: поиск мог убрать упражнение и вернуть его в тот же день
         на другое место, а порядок дня вернул его туда, где оно стояло, — это не перестановка (3 декабря 2026) */
      const had = (cur[sl.id] || []).map(e => e.ex), keep = to.map(e => e.ex).filter(id => had.includes(id));
      if (had.filter(id => keep.includes(id)).join() !== keep.join()) turned.push(sl.s.toLowerCase());
    }
    const up = pm.length ? (aimM.length ? ', затем упражнения на мышцы цели' : ', затем упражнения на мышцы в приоритете') : SLOTS.some(sl => slots[sl.id].some(e => e.pin && !backEx(c2, e.ex))) ? ', затем упражнение на массу' : '';
    if (turned.length) note('Порядок упражнений: ' + list(turned), 'Сначала ' + (focus ? lowName(nm(focus)) + (solo && byRole ? '' : ', затем остальные базовые') : tri ? 'тяжёлый день движения тройки, затем лёгкий' : two ? 'движения цели: тяжёлый день, затем лёгкий' : 'базовое дня') + up + ', многосуставные — раньше изоляции, соседние упражнения — на разные мышцы. По исследованиям в упражнении ближе к началу тренировки больше повторов и сильнее растёт сила; чередование мышц — правило дневника. Свой порядок — в «Вручную»: там сборка его не трогает.');
  }
  /* the first weights: named in the settings, or to be found in the first workout */
  if (!opts.manual) {
    const ids = [...new Set(SLOTS.flatMap(sl => slots[sl.id].map(e => e.ex)))].filter(id => !lastSessionItem(done, isLight(c2, id) ? c2.ex[id].of! : id, null, null));
    const got = ids.map(id => ({ id, s: startOf(done, c2, id) })).filter(x => x.s), none = ids.filter(id => !got.some(x => x.id === id) && !isLight(c2, id) && !backEx(c2, id));   // (в эталоне нет) гиперэкстензия для поясницы — без веса
    if (got.length) note('Стартовые веса — из «Настройки»', got.map(x => nm(x.id) + ' — ' + fmt(x.s!.w) + ' кг' + (x.s!.pct ? ' (' + x.s!.pct + '% от максимума ' + fmt(x.s!.tm, 1) + ')' : x.s!.src === 'max' ? ' (от разового максимума)' : '')).join('; ') + '. Первая тренировка начнётся с них, дальше веса ведёт журнал.');
    if (none.length && (got.length || done.length === 0)) note('Вес пока не задан: ' + none.length + ' ' + plural(none.length, ['упражнение', 'упражнения', 'упражнений']), list(none.map(nm)) + '. Его можно подобрать на первой тренировке — или указать рабочий вес либо разовый максимум в «Настройке» → «Известные веса», тогда дневник поставит его сам.');
  }
  /* базовые, поставленные шагом 0, помечаются новыми только теперь: заметку «Новое …» с числом подходов им писать не из чего, о них сказано выше */
  for (const sl of SLOTS) for (const e of slots[sl.id]) if (put.includes(e.ex)) { e.isNew = true; if (movedFrom[e.ex] && movedFrom[e.ex] !== sl.id) e.from = movedFrom[e.ex]; }
  if (solo) for (const sl of SLOTS) for (const e of slots[sl.id]) if ((e.ex === focus + '_light' || e.ex === focus + '_mid' || e.ex === focus + '_easy') && !cur[sl.id].some(x => x.ex === e.ex)) e.isNew = true;
  const sig = (S: ProgSlots) => SLOTS.map(sl => (S[sl.id] || []).map(e => e.ex + ':' + (e.n || '')).join(',')).join('|');
  /* (в эталоне нет) с днями «День N» программа та же, только если и роли те же: цель и то, идут ли остальные базовые обычными упражнениями */
  const rk = (R: Roles | null) => R ? R.on.slice().sort().join() + (R.plain ? '+' : '') : '';
  const same = !away.length && sig(slots) === sig(cur) && Object.keys(goals).every(id => (goalOf(cfg0, id) || null) === goals[id]) && (!byRole || rk(programRoles(cfg0.program)) === rk(roles));
  return { focus, others: focus || mix2 ? (roles && roles.plain && !solo ? 'plain' : hold ? 'hold' : 'grow') : null, prio: group ? group.id : '', budget, strength: strong || solo, name: tri ? 'Сила: пауэрлифтерская тройка' : solo ? 'Сила: ' + lowName(nm(focus!)) : focus ? 'Пауэрбилдинг: ' + lowName(nm(focus)) : two ? (strong ? 'Сила: ' : 'Пауэрбилдинг: ') + aims.map(id => lowName(nm(id))).join(' и ') : strong ? 'Сила: базовые два раза в неделю' : group ? 'Приоритет: ' + group.n.toLowerCase() : 'Равномерно на всё тело', slots, cur, goals, create, notes, cfg: c2, before, after: now(), same, away: awaySets, dropped, dropFrom, triad: tri ? aims.slice() : null, lifts: two ? aims.slice() : null };   // (в эталоне нет) lifts — два движения цели
}

export type OptRes = ReturnType<typeof optimise>;
