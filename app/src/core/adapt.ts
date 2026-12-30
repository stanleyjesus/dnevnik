/* Поправки дневника поверх правил атлета.
   Перенесено из reference/src/core.js: тела функций без изменений, кроме методики под цель с днями «День N» (rules.ts, решение владельца 24 ноября 2026). */
import { MUSCLE, MUSCLES, SLOTS } from './catalog.ts';
import { addDays, dnum, fmtDate } from './dates.ts';
import { fmt, nSets, plural } from './format.ts';
import { clone } from './records.ts';
import { exName, isLight, kindOf } from './config.ts';
import { effReps, estRir, TARGET, work } from './sets.ts';
import { goalOf, goalRange, GOALS, waveOf } from './goals.ts';
import { allStats, exStats, program, sessions, stalledSets } from './stats.ts';
import { formulaRange, hints, lastSessionItem, makeItem, plan, planCycle, roundTo, startWeight, suggestSet } from './plan.ts';
import { planned } from './tally.ts';
import { appRules, backEx, backOf, barFix, barOf, bodyFloor, onBar, byPct, capRange, pickOf, pickSets, dayRuns, DELOAD, dlState, lineCtx, lineFor, lineOf, MAINT, maintOf, prioOf, PLATEAU, plateauOf, rdlDef, RIR_CHECK, rirOf, rirOver, runStatus, setCap, shown, soreLow, stopOf, isInj, isTop, TOP } from './rules.ts';
import { estMinutes } from './time.ts';
import { SKIP, skipFixes } from './skips.ts';
import type { Tally } from './tally.ts';
import type { ExStat } from './stats.ts';
import type { Add, AddCtx, Addition, Cfg, Cyc, ExDef, MuscleMap, Prop, PropSet, Range, Session, Slot, Workout } from './types.ts';

/* ---------- adaptive layer: what the diary would change on top of the athlete's rules ---------- */
/* (в эталоне нет) с днями «День N» румынская тяга и жим над головой не предлагаются ради баланса движений — «нет тяги с наклоном», «нет вертикального жима»:
   решение владельца, 23 ноября 2026 (баланс движений не учитывается). Румынская тяга там же — с разгибателями, которые помогают (rules.ts) */
export const ADDS: Add[] = [
  { key: 'abs', id: 'x_abs', prio: 4, sets: 3, times: 2, def: { n: 'Пресс', pat: 'iso', m: { abs: 1 } }, cover: e => ((e || {} as ExDef).m || {} as MuscleMap).abs >= 1,
    need: c => c.pv('abs') < c.z.min, why: c => 'пресс по программе получает ' + nSets(c.pv('abs')) + ' в неделю при минимуме ' + c.z.min },
  { key: 'rdl', id: 'x_rdl', prio: 1, sets: 4, times: 1, get def() { return rdlDef(); }, cover: e => (e || {} as ExDef).pat === 'hinge',
    need: c => !appRules() && !c.pp('hinge'), why: c => 'в программе нет тяги с наклоном: разгибатели спины — ' + nSets(c.pv('erectors')) + ', ягодицы — ' + nSets(c.pv('glutes')) + ' в неделю' },
  { key: 'calf', id: 'x_calf', prio: 3, sets: 3, times: 2, def: { n: 'Подъёмы на носки', pat: 'iso', m: { calves: 1 } }, cover: e => ((e || {} as ExDef).m || {} as MuscleMap).calves >= 1,
    need: c => c.pv('calves') < c.z.min, why: c => 'икры по программе получают ' + nSets(c.pv('calves')) + ' в неделю при минимуме ' + c.z.min },
  { key: 'ohp', id: 'x_ohp', prio: 2, sets: 3, times: 1, def: { n: 'Жим над головой', pat: 'v_push', m: { delt_front: 1, delt_mid: 0.5, triceps: 0.5 } }, cover: e => (e || {} as ExDef).pat === 'v_push',
    need: c => !appRules() && !c.pp('v_push'), why: c => 'в программе нет вертикального жима: передние дельты — ' + nSets(c.pv('delt_front')) + ' в неделю' },
  { key: 'rear', id: 'x_rear', prio: 5, sets: 3, times: 2, def: { n: 'Обратная бабочка', pat: 'iso', m: { delt_rear: 1, upper_back: 0.5 } }, cover: e => ((e || {} as ExDef).m || {} as MuscleMap).delt_rear >= 1,
    need: c => c.pv('delt_rear') < c.z.opt && !c.prim('delt_rear'), why: c => 'задние дельты работают только косвенно: ' + nSets(c.pv('delt_rear')) + ' в неделю при рабочей зоне от ' + c.z.opt }
];
/* a missing exercise is not offered when every muscle it is for is outside the athlete's goal */
export const offGoal = (cfg: Cfg, a: Add) => Object.entries(a.def.m).filter(e => e[1] >= 1).every(e => cfg.ignore && cfg.ignore[e[0]]);
/* exercises the programme lacks, spread over the days so that no day gets all of them */
export function additions(workouts: Workout[], cfg: Cfg, pl: Tally) {
  const ctx: AddCtx = { z: cfg.zones, pv: m => pl.pv[m] || 0, pp: p => pl.pp[p] || 0, prim: m => !!pl.prim[m] };
  const load = Object.assign({}, pl.load), out: Record<string, Addition[]> = {};
  for (const sl of SLOTS) out[sl.id] = [];
  for (const a of ADDS) {
    if (!a.need(ctx) || offGoal(cfg, a)) continue;
    const covered = (sl: Slot) => !!pl.t[sl.id] && pl.t[sl.id].items.some(it => a.cover(cfg.ex[it.ex]));
    const free = SLOTS.filter(sl => pl.t[sl.id] && !covered(sl));
    let needN = a.times - SLOTS.filter(covered).length;
    let exId: string | null = null;
    for (let i = workouts.length - 1; i >= 0 && !exId; i--) for (const it of workouts[i].items) if (a.cover(cfg.ex[it.ex])) { exId = it.ex; break; }
    if (!exId) exId = Object.keys(cfg.ex).find(id => a.cover(cfg.ex[id])) || null;
    const def = exId ? null : a.def;
    while (needN-- > 0 && free.length) {
      free.sort((x, y) => load[x.id] - load[y.id]);
      const sl = free.shift();
      load[sl!.id] += a.sets;
      out[sl!.id].push({ key: 'add:' + a.key, a, exId: exId || a.id, def, name: exId ? exName(cfg, exId) : a.def.n, sets: a.sets, range: [8, 12], why: a.why(ctx) });
    }
  }
  return out;
}
export function adapt(workouts: Workout[], cfg: Cfg, slot: string, date: string) {
  const past = workouts.filter(w => !w.open && w.date < date);
  const base = plan(workouts, cfg, slot, date), z = cfg.zones, prog = program(past, cfg), pl = planned(past, cfg), props: Prop[] = [];
  /* (в эталоне нет) замена при долгом плато (решение владельца 26 ноября 2026, docs/03, раздел 21): своё упражнение двойной прогрессии на те же основные
     мышцы, как «Заменить» на «Программе» (program.ts, swapsFor), не из этого дня и не стоп-упражнение; сначала то, что есть в журнале, и то, чего нет
     в программе, затем по названию. null — замены нет */
  const swapPick = (id: string, inDay: string[]) => {
    const e = cfg.ex[id] || { m: {} } as ExDef, main = (m?: MuscleMap) => Object.keys(m || {}).filter(k => m![k] >= 1).sort().join(), stop = stopOf(cfg);
    const side = (n?: string) => /(^|\s)лев/i.test(n || '') ? 'l' : /(^|\s)прав/i.test(n || '') ? 'r' : '', dp = (x: string) => { const k = kindOf(cfg, x); return k === 'compound' || k === 'iso'; };
    if (!main(e.m)) return null;
    const c = Object.keys(cfg.ex).filter(x => x !== id && !inDay.includes(x) && dp(x) && !isLight(cfg, x) && !!cfg.ex[x].uni === !!e.uni && side(cfg.ex[x].n) === side(e.n) && !stop(x) && main(cfg.ex[x].m) === main(e.m));
    const seen = (x: string) => lastSessionItem(past, x, null, null) ? 0 : 1;
    c.sort((a, b) => (seen(a) - seen(b)) || (+prog.has(a) - +prog.has(b)) || exName(cfg, a).localeCompare(exName(cfg, b), 'ru'));
    return c[0] || null;
  };
  /* (в эталоне нет) с днями «День N» последняя тренировка упражнения сравнивается с прошлой тренировкой того же дня (просьба владельца 29 ноября 2026),
     а у переехавшего в другой день — с последней в старом дне (rules.ts, lineOf; 10 декабря 2026) */
  const runOf = (s: ExStat, P: Workout[]) => appRules() ? lineOf(s.ss, s.ss.length - 1, lineCtx(cfg, P, s.id)) : s.ss;
  const signs = (P: Workout[]) => {
    const dps = allStats(P, cfg).filter(s => s.active && !byPct(cfg, s.id) && !isLight(cfg, s.id) && !backEx(cfg, s.id) && runOf(s, P).length >= 2);   // (в эталоне нет) с днями «День N» базовое на двойной прогрессии — среди упражнений двойной прогрессии
    const worse = dps.filter(s => { const r = runOf(s, P); return s.last.metric < r[r.length - 2].metric * 0.98; });
    return { dps, worse, tired: dps.length >= 6 && worse.length >= dps.length / 2 };
  };
  const cur = signs(past), { dps, worse } = cur, dls = dlState(past, date);
  /* (в эталоне нет) с днями «День N» разгрузка — неделей (решение владельца, 2 декабря 2026; rules.ts, DELOAD): идёт, пока не прошло 7 дней от первой
     разгрузочной тренировки, а новая начинается по признакам усталости не раньше чем через 28 дней от начала прошлой. Признаки — две проверки подряд
     (решение владельца, 6 декабря 2026, «Две малые правки»; docs/03, раздел 31): и после последней тренировки, и до неё. Запас отмечают с ошибкой
     около повтора (Halperin и соавт., 2022) — около 3% по Эпли, больше порога 2%, и одна тренировка слабее прошлой бывает от шума */
  const lastAt = appRules() ? past.reduce((d, w) => !w.dl && w.date > d ? w.date : d, '') : '';
  const tired = cur.tired && (!appRules() || !dls.can || signs(past.filter(w => w.date < lastAt)).tired);
  const deload = appRules() ? !!dls.on || (dls.can && tired) : tired;
  const dlw = appRules() && deload ? dls.on ? { start: dls.on.start, end: dls.on.end, first: false } : { start: date, end: addDays(date, DELOAD.days - 1), first: true } : null;
  const short: Record<string, number> = {}, over: Record<string, number> = {}, used: Record<string, boolean> = {};
  /* his limits: nothing is added past the weekly total or past the daily amount for one muscle */
  const caps = cfg.caps, weekCap = Math.min(caps.week, cfg.program && +cfg.program.budget! > 0 ? +cfg.program.budget! : Infinity);
  let room = weekCap - SLOTS.reduce((a, sl) => a + (pl.load[sl.id] || 0), 0);
  const dayV: Record<string, number> = pl.day[slot] || {};
  const fitsDay = (e: ExDef, n: number) => Object.entries(e.m || {}).every(([m, c]) => !c || (dayV[m] || 0) + n * c * (e.uni ? 0.5 : 1) <= caps.day + 0.01);
  /* (в эталоне нет) мышце на поддержании «Мало объёма» — только ниже MAINT.min (пункт 11 вопросов владельца, 28 ноября 2026; rules.ts, maintOf);
     мышца в приоритете принятой программы растёт, даже если её группа отмечена (1 декабря 2026; rules.ts, prioOf) */
  const maint = Object.assign({}, maintOf(cfg, prioOf(cfg)), soreLow(cfg)), lowOf = (m: string) => maint[m] ? MAINT.min : z.opt;   // (в эталоне нет) и мышце, которой дневник снизил объём за долгую боль (rules.ts, soreLow; docs/03, раздел 35)
  for (const m of MUSCLES) { const v = pl.pv[m.id] || 0; if (v > 0 && v < lowOf(m.id) - 0.5 && pl.prim[m.id] && !cfg.ignore[m.id]) short[m.id] = v; if (v > z.high) over[m.id] = v; }
  const q = (n: number) => n + ' ' + plural(n, ['день', 'дня', 'дней']);
  const fixes = base.prog ? [] : skipFixes(workouts, cfg, slot, date, base.items);   // (в эталоне нет) два раза подряд не сделано (skips.ts)

  base.items.forEach((it, idx) => {
    const ex = cfg.ex[it.ex] || { m: {} } as ExDef, s = exStats(past, cfg, it.ex, prog);
    const seenAt = appRules() ? past.reduce((d, w) => w.date > d && w.items.some(x => x.ex === it.ex && !isInj(x) && work(x).length) ? w.date : d, '') : '';   // (в эталоне нет) неделя разгрузки — не перерыв, хотя её тренировок в статистике упражнения нет (rules.ts, DELOAD)
    const gap = s ? dnum(date) - dnum(seenAt > s.last.date ? seenAt : s.last.date) : 0;
    const push = (tag: string, notes: string[], sets: PropSet[], cyc?: Cyc | null, range?: Range | null) => props.push({ key: it.ex, ex: it.ex, idx, tag, notes, sets, cyc: cyc || null, range: range || null });
    const fix = fixes.find(f => f.ex === it.ex);
    if (fix) { props.push({ key: it.ex, ex: it.ex, idx, tag: SKIP.tag, notes: fix.notes, sets: [], cyc: null, range: null, drop: true, fix }); return; }   // (в эталоне нет) упражнение уходит из дня

    if (isLight(cfg, it.ex)) {                                         // the light day follows the lift's maximum, nothing to adjust
      /* (в эталоне нет) с днями «День N» в неделю разгрузки и у лёгкого дня половина подходов, вес тот же (решение владельца, 2 декабря 2026; rules.ts, DELOAD) */
      if (deload && appRules() && it.cyc && it.sets.length > 1) {
        const n = Math.ceil(it.sets.length / 2), w = it.sets[0].w;
        push('Разгрузка', [n + ' × ' + it.cyc.reps + ' вместо ' + it.sets.length + ' × ' + it.cyc.reps + ': половина подходов, вес тот же'], Array.from({ length: n }, () => ({ w, tg: [it.cyc!.reps, it.cyc!.reps] })));
      } else if (deload && appRules() && it.range && it.sets.length > 1) {   // лёгкий день на двойной прогрессии при крупном шаге (2 декабря 2026)
        const n = Math.ceil(it.sets.length / 2), R = it.range;
        push('Разгрузка', [n + ' ' + plural(n, ['подход', 'подхода', 'подходов']) + ' вместо ' + it.sets.length + ', вес тот же, запас на повтор больше'], it.sets.slice(0, n).map(k => ({ w: k.w, tg: [R[0], R[1]] })), null, R);
      }
      return;
    }
    if (backEx(cfg, it.ex)) return;                                   // (в эталоне нет) гиперэкстензия для поясницы: вес и подходы не меняются (выбор владельца, 1 декабря 2026; rules.ts, BACK_EX)
    if (it.cyc) {
      const c = planCycle(workouts, cfg, it.ex, date), rq = +ex.round! || 2.5;
      if (!c.prev) return;
      const ss = sessions(past, cfg, it.ex).filter(x => x.item.cyc);
      const failed = (x: Session) => { const p = x.item.sets.filter(k => !k.warm); return p.some(k => k.r == null || k.r < x.item.cyc!.reps); };
      const bq = barOf(cfg, it.ex), flat = (w: number) => bq > 0 ? onBar(w, rq, bq, 0) : +roundTo(w, rq).toFixed(3);   // (в эталоне нет) снаряд с грифом — к ближнему «гриф + шаг × n» (rules.ts, SMALL_BAR)
      if (deload && appRules() && c.scheme === 'top' && isTop(c.prev.item)) {
        /* (в эталоне нет) top set + backoff в неделю разгрузки — тяжёлый подход весом прошлого раза и один лёгкий (rules.ts, TOP; 2 декабря 2026) */
        const w = c.prev.top.w!, b = backOf({ w, r: null }, rq, bodyFloor(past, cfg, it.ex), bq);
        push('Разгрузка', ['1 × ' + TOP.reps + ' по ' + fmt(w) + ' кг и 1 × ' + (b ? b.reps : TOP.back) + ' легче вместо ' + c.sets + ' подходов: половина подходов, вес тот же'], [{ w, tg: [TOP.reps, TOP.reps] }, { w: b ? b.w : w, tg: [b ? b.reps : TOP.back, b ? b.reps : TOP.back] }], { pct: c.pct, reps: c.reps });
      } else if (deload) {
        const pp = appRules() && c.switched && c.prev.item.cyc ? c.prev.item.cyc : { pct: c.pct, reps: c.reps };   // (в эталоне нет) схема тяжёлого дня сменилась — в неделю разгрузки подходы прошлой схемы (rules.ts, schemePlan)
        const w = flat(c.prev.tm! * pp.pct / 100), n = Math.max(1, Math.ceil(c.sets / 2));
        push('Разгрузка', [n + ' × ' + pp.reps + ' по ' + fmt(w) + ' кг вместо ' + c.sets + ' × ' + pp.reps + ' по ' + fmt(c.w) + ': половина подходов, максимум без прибавки'], Array.from({ length: n }, () => ({ w, tg: [pp.reps, pp.reps] })), { pct: pp.pct, reps: pp.reps });
      } else if (c.auto) {
        /* «сила по запасу» moves its own weight after every session: nothing to add here */
      } else if (ss.length >= 2 && failed(ss[ss.length - 1]) && failed(ss[ss.length - 2])) {
        const wv = waveOf(cfg, it.ex), r0 = wv.order[0], p0 = wv.pct[r0], n0 = wv.sets(r0), tm = c.prev.tm! * 0.9, w = flat(tm * p0 / 100);
        push('Плато', ['два раза подряд подходы не закрыты: расчётный максимум −10% (до ' + fmt(tm, 1) + ' кг), ' + (appRules() ? 'дальше ' : 'волна заново с ') + n0 + ' × ' + r0 + ' по ' + fmt(w) + ' кг'], Array.from({ length: n0 }, () => ({ w, tg: [r0, r0] })), { pct: p0, reps: r0 });
      } else if (gap >= 14 && !c.repeat && !c.hard) {
        const w = flat(c.prev.tm! * c.pct / 100);
        if (w !== c.w) push('После перерыва', [q(gap) + ' без этого упражнения: ' + fmt(w) + ' кг вместо ' + fmt(c.w) + ', волна идёт дальше без прибавки к максимуму'], Array.from({ length: c.sets }, () => ({ w, tg: [c.reps, c.reps] })), { pct: c.pct, reps: c.reps });
      } else if (!c.repeat && !c.hard) {
        const qs = c.prev.sets.filter(k => k.q != null).map(k => k.q!);
        if (qs.length) {
          const exp = estRir(c.prev.item.cyc!.pct, c.prev.item.cyc!.reps), mn = Math.min(...qs);
          const same = Array.from({ length: c.sets }, w => w), cy = { pct: c.pct, reps: c.reps };
          if (mn >= exp + 2 && !c.hold) {
            const w = flat(c.tm! * 1.025 * c.pct / 100);
            if (w !== c.w) push('Недогруз', ['в прошлый раз запас ' + mn + ' при расчётных ' + exp + ': максимум занижен, ' + fmt(w) + ' кг вместо ' + fmt(c.w)], same.map(() => ({ w, tg: [c.reps, c.reps] })), cy);
          } else if (mn <= exp - 2) {
            const w = flat(c.prev.tm! * c.pct / 100);
            if (w !== c.w) push('Запас меньше расчётного', ['в прошлый раз запас ' + mn + ' при расчётных ' + exp + ': максимум завышен, эта неделя без прибавки — ' + fmt(w) + ' кг вместо ' + fmt(c.w)], same.map(() => ({ w, tg: [c.reps, c.reps] })), cy);
          }
        }
      }
      return;
    }

    const h = hints(workouts, cfg, it.ex, slot, date), prev = h.prevSets, lo = it.range![0], hi = it.range![1], step = h.step;
    if (!prev.length) return;
    const pre = pickSets(prev, [lo, hi], rirOf(cfg, it.ex));   // (в эталоне нет) пробный подход прошлого раза — как подход, чей вес он берёт (rules.ts, pickOf; 13 декабря 2026)
    if (deload) {
      const n = Math.max(1, Math.ceil(prev.length / 2));
      push('Разгрузка', [n + ' ' + plural(n, ['подход', 'подхода', 'подходов']) + ' вместо ' + prev.length + ' на весах прошлого раза, ' + (appRules() ? 'запас на повтор больше' : 'по 2 повтора в запасе')], pre.slice(0, n).map(p => ({ w: p.w, tg: [lo, Math.max(lo, (p.r == null ? lo : p.r) - (appRules() ? DELOAD.rir : 2))] })));   // (в эталоне нет) с днями «День N» запас на повтор больше (rules.ts, DELOAD)
      return;
    }
    if (s && gap >= 14 && h.sets.some(x => x.rule === 'up')) {
      const back = pre.map(p => ({ w: p.w, tg: [Math.max(lo, Math.min(hi, p.r == null ? lo : p.r)), hi] }));
      /* (в эталоне нет) с днями «День N» подходов — сколько в плане, а не сколько было в прошлый раз: иначе перерыв возвращал бы подходы, которые программа
         уже сняла, — снижение объёма за долгую боль (rules.ts, SORE; docs/03, раздел 35) и новую программу после перерыва */
      const n = appRules() && it.sets.length ? it.sets.length : back.length;
      push('После перерыва', [q(gap) + ' без этого упражнения: веса прошлого раза, без повышения'], Array.from({ length: n }, (_, i) => { const b = back[Math.min(i, back.length - 1)]; return { w: b.w, tg: b.tg.slice() }; }));
      return;
    }
    /* (в эталоне нет) первая тренировка двойной прогрессии при крупном шаге после прямых подходов или top set: веса — от того же максимума (rules.ts, schemePlan;
       2 декабря 2026), подходы прошлой схемы им не мерило — поправок по подходам нет */
    if (appRules() && h.dp && h.sets.some(x => x.rule === 'new')) return;
    /* (в эталоне нет) с днями «День N» плато — по тренду четырёх недель и без каскада после сброса (plateauOf, решение владельца 26 ноября 2026) */
    let stuck: { kind: 'check' | 'add'; why: string; m?: string } | null = null;   // (в эталоне нет) что делать при плато — вместе с обычными поправками подходов
    const lc = lineCtx(cfg, past, it.ex), day = s && appRules() ? lineFor(s.ss, slot, date, lc) : [];   // (в эталоне нет) тренировки этого дня: каждый день упражнения оценивается отдельно, переехавшее — с историей старого дня (rules.ts, lineFor)
    const plat = appRules() ? (s && s.status !== 'light' ? plateauOf(day, date, rirOf(cfg, it.ex)) : null) : s && s.n >= 4 && (s.status === 'flat' || s.status === 'down') ? { tag: s.status === 'down' ? 'Откат' : 'Плато', best: s.pr } : null;
    if (s && plat) {
      const b = plat.best.best, at = fmt(b.w) + ' × ' + b.r + ', ' + fmtDate(plat.best.date, true), here = appRules() && dayRuns(s.ss, lc).length > 1 ? 'в этом дне ' : '';
      const why = !appRules() ? s.sincePR + ' ' + plural(s.sincePR, ['тренировка', 'тренировки', 'тренировок']) + ' без рекорда (лучший — ' + at + ')'
        : plat.tag === 'Откат' ? here + 'за 4 недели лучший подход слабее прежнего больше чем на 5% (было ' + at + ')' : here + '4 недели без прибавки ни в одном подходе (лучший — ' + at + ')';
      /* (в эталоне нет) с днями «День N» при плато вес не снижается — шаги по порядку (решение владельца 26 ноября 2026, docs/03, раздел 21):
         проверка запаса, +1 подход мышце ниже 12 в неделю, через 8 недель — замена упражнения; −10% — только при откате */
      if (appRules() && plat.tag === 'Плато') {
        const mine = day.filter(x => dnum(date) - dnum(x.date) <= PLATEAU.days);
        /* проверка запаса за последние 8 недель — та, что дневник просил, или свой подход до отказа */
        if (!s.ss.some(x => dnum(date) - dnum(x.date) <= PLATEAU.swap && (x.item.note === RIR_CHECK.note || x.sets.some(k => k.q === 0)))) stuck = { kind: 'check', why: why + ': сначала проверь запас — последний подход до отказа и запас 0. Выйдет больше повторов, чем обычно, — это не плато, и вес пойдёт вверх' };
        else {
          const long = plateauOf(day, date, rirOf(cfg, it.ex), PLATEAU.swap), sw = long ? swapPick(it.ex, base.items.map(x => x.ex)) : null;
          if (long && sw) {
            const mk = makeItem(workouts, cfg, sw, slot, date, it.sets.length), h2 = hints(workouts, cfg, sw, slot, date), known = mk.sets.some(x => x.w != null);
            props.push({ key: it.ex, ex: it.ex, idx, tag: 'Плато: замена', swap: sw, cyc: null, range: mk.range!.slice(), sets: mk.sets.map((x, i) => ({ w: x.w, tg: h2.sets[i] ? h2.sets[i].target.slice() : mk.range!.slice() })),
              notes: ['8 недель без прибавки, хотя запас проверен: замена на «' + exName(cfg, sw) + '» — те же мышцы, другой стимул' + (known ? '' : '; вес подбери сам')] });
            return;
          }
          const low = Object.entries(ex.m || {}).filter(([m, c]) => c >= 1 && !cfg.ignore[m] && !maint[m] && (pl.pv[m] || 0) < PLATEAU.vol).map(([m]) => m).sort((a, c) => (pl.pv[a] || 0) - (pl.pv[c] || 0))[0];   // (в эталоне нет) мышце на поддержании подход при плато не прибавляется
          const cnt = (x: Session) => x.item.sets.filter(k => !k.warm).length, grew = mine.length > 1 && cnt(mine[mine.length - 1]) > cnt(mine[0]);   // (в эталоне нет) подходы плана, а не сделанные: недоделанная тренировка — не прибавка (rules.ts, keepLeft)
          if (low && !grew) stuck = { kind: 'add', m: low, why: why + ', а запас проверен: +1 подход — ' + MUSCLE[low].n.toLowerCase() + ' по программе ' + nSets(+(pl.pv[low] || 0).toFixed(1)) + ' в неделю, меньше ' + PLATEAU.vol };
        }
      } else {
        push(plat.tag, [why + ': все подходы −10%, повторы набираются заново до верха диапазона'],
          pre.map(p => { const k = Math.max(1, Math.round(p.w! * 0.1 / step)); return { w: Math.max(0, +(p.w! - k * step).toFixed(3)), tg: [Math.min(hi, (p.r == null ? lo : p.r) + 2), hi] }; }));
        return;
      }
    }

    const goal = goalOf(cfg, it.ex);
    if (goal && !(appRules() && byPct(cfg, it.ex))) {   // (в эталоне нет) тяжёлый день при крупном шаге — двойная прогрессия: диапазон задаёт схема дня (rules.ts, schemePlan; 2 декабря 2026)
      const R = goalRange(goal, prev.reduce((m, p) => Math.max(m, p.w || 0), 0), step);
      if (R[0] !== lo) {
        const shift = lo - R[0];
        push('Цель: ' + GOALS[goal].n, ['диапазон ' + lo + '–' + hi + ' → ' + R[0] + '–' + R[1] + ', потому что цель упражнения — ' + GOALS[goal].n + '; веса ' + (shift > 0 ? 'выше' : 'ниже') + ' из расчёта 2.5% на повтор' + (goal === 'strength' ? ', в запасе оставляй 2 повтора' : '')],
          it.sets.map(x => { const k = x.w! > 0 ? Math.round(shift * 0.025 * x.w! / step) : 0; return { w: x.w == null ? null : Math.max(0, +(x.w + k * step).toFixed(3)), tg: [R[0], R[1]] }; }), null, R);
        return;
      }
    }
    /* isolation: the range must be wide enough to survive one weight step (his own formula) */
    if (kindOf(cfg, it.ex) === 'iso') {
      const top = prev.reduce((m, p) => Math.max(m, p.w || 0), 0), F = capRange(formulaRange(top, step, lo));   // (в эталоне нет) с днями «День N» не шире 8 (rules.ts, capRange; 6 декабря 2026)
      if (top > 0 && F[1] >= hi + 2) {
        push('Диапазон по шагу веса', ['диапазон ' + lo + '–' + hi + ' → ' + F[0] + '–' + F[1] + ': шаг ' + fmt(step) + ' кг — это ' + fmt(step / top * 100, 0) + '% от ' + fmt(top) + ' кг, по твоей формуле на новом весе теряется около ' + (F[1] - F[0]) + ' повторов, и при верхней границе ' + hi + ' подход после повышения падает ниже ' + lo],
          ((G) => { const k = pickOf(prev, F, rirOf(cfg, it.ex)); for (let i = k.length - 1; i >= 0; i--) { const j = k[i]; if (j >= 0 && G[j] && G[i] && G[j].w != null && !(G[i].w != null && G[i].w! >= G[j].w!)) G[i] = { w: G[j].w, tg: F.slice() }; } return G; })(it.sets.map((x, i) => { const g = prev[i] ? suggestSet(prev[i], F, step) : null; return { w: g ? g.w : x.w, tg: g ? g.target.slice() : F.slice() }; })), null, F);   // (в эталоне нет) пробный подход — вес подхода тяжелее после него (rules.ts, pickOf)
        return;
      }
    }
    const sets = it.sets.map((x, i) => ({ w: x.w, tg: h.sets[i] ? h.sets[i].target.slice() : [lo, hi] })), notes: string[] = [], tags: string[] = [];
    const tag = (t: string) => { if (!tags.includes(t)) tags.push(t); }, stalled: Record<number, boolean> = {};
    if (stuck) { notes.push(stuck.why); tag('Плато'); }
    /* a set that has not moved for four sessions of this day while the sets before it did not grow either: one step down, rebuild the reps */
    const hist = s ? (appRules() ? day : s.ss.filter(x => x.slot === slot)).slice(-4) : [];   // (в эталоне нет) с днями «День N» — линия дня (rules.ts, lineFor)
    if (hist.length === 4 && (appRules() ? runStatus(day) : s!.status) === 'up' && hist[3].date === h.prevDate) {   // (в эталоне нет) с днями «День N» — статус этого дня
      for (const k of stalledSets(hist, hi)) {
        if (!sets[k.i] || !(k.w > 0)) continue;
        const nw = Math.max(0, +(k.w - step).toFixed(3)), t0 = Math.min(hi, k.r + Math.max(1, Math.round(step / k.w * 100 / 2.5)));
        sets[k.i] = { w: nw, tg: [t0, hi] };
        notes.push('подход ' + (k.i + 1) + ': ' + fmt(k.w) + ' → ' + fmt(nw) + ' кг, цель ' + t0 + '+ — четыре тренировки подряд на ' + fmt(k.w) + ' × ' + k.r + (k.i ? ', и подходы перед ним за это время не выросли' : ''));
        tag('Подход стоит'); stalled[k.i] = true;
      }
    }
    /* the same rule, read with the logged reserve: 10 reps with 3 left are worth 12, 12 reps to failure are worth 11 */
    prev.forEach((p, i) => {
      if (!sets[i] || !h.sets[i] || p.r == null || stalled[i] || h.sets[i].of != null) return;   // (в эталоне нет) пробный подход идёт за подходом, чей вес взял (ниже)
      const [lo, hi] = h.sets[i].jb ? h.sets[i].jb!.band : [it.range![0], it.range![1]];   // (в эталоне нет) крупный шаг веса: свой диапазон подхода (rules.ts, jumpBand; 6 декабря 2026)
      const aim = appRules() ? rirOf(cfg, it.ex) : TARGET, pr = appRules() ? p.r + (p.q == null ? 0 : rirOver(p.q, aim)) : effReps(p), base = h.sets[i].rule, rule = pr >= hi ? 'up' : pr < lo ? 'down' : 'hold', was = sets[i].w;   // (в эталоне нет) запас по упражнению (вывод 10 аудита); запас в диапазоне — в цели (rules.ts, RIR_BAND; 3 декабря 2026)
      const seen = p.q != null && (appRules() ? rirOver(p.q, aim) !== 0 : p.q !== aim) ? p.r + ' ' + plural(p.r, ['повтор', 'повтора', 'повторов']) + ' с запасом ' + p.q : null;
      if (rule === 'up') {
        const extra = p.w! > 0 && pr >= hi + 2 ? Math.floor(((pr - hi) * 0.025 * p.w!) / step) : 0;
        if (base === 'up' && extra < 1) return;
        const nw = +(p.w! + (1 + extra) * step).toFixed(3);
        sets[i] = { w: nw, tg: [lo, hi] };
        notes.push('подход ' + (i + 1) + ': ' + (extra >= 1 ? 'сразу ' : '') + fmt(nw) + ' кг вместо ' + fmt(was) + ' — в прошлый раз ' + (seen || p.r + ' повторов при верхней границе ' + hi));
        tag('Недогруз');
      } else if (rule !== base && rule === 'hold') {
        sets[i] = { w: p.w, tg: [Math.min(hi, Math.max(lo, pr + 1)), hi] };
        notes.push('подход ' + (i + 1) + ': остаётся ' + fmt(p.w) + ' кг вместо ' + fmt(was) + ' — ' + (p.q === 0 ? p.r + ' повторов получились только в отказ' : 'в прошлый раз ' + seen + ', до нижней границы хватало'));
        tag(p.q === 0 ? 'Отказ' : 'Недогруз');
      } else if (rule !== base && rule === 'down') {
        const nw = Math.max(0, +(p.w! - step).toFixed(3));
        sets[i] = { w: nw, tg: [lo, hi] };
        const kept = appRules() && p.q != null && p.q > 0;            // (в эталоне нет) запас был, а повторов с запасом этого упражнения меньше нижней границы (вывод 10 аудита)
        notes.push('подход ' + (i + 1) + ': ' + fmt(p.w) + ' → ' + fmt(nw) + ' кг — ' + (kept ? 'в прошлый раз ' + p.r + ' ' + plural(p.r, ['повтор', 'повтора', 'повторов']) + ' с запасом ' + p.q + (rirOver(p.q!, aim) ? ', а с запасом ' + aim + ' это меньше ' + lo : ' — меньше ' + lo) : p.r + ' повторов получились только в отказ'));
        tag(kept ? 'Перегруз' : 'Отказ');
      }
    });
    /* (в эталоне нет) пробный подход прошлого раза — за подходом, чей вес он взял, и после его поправки: не легче его (rules.ts, pickOf; 13 декабря 2026) */
    for (let i = h.sets.length - 1; i >= 0; i--) { const j = h.sets[i].of; if (j != null && sets[i] && sets[j] && sets[j].w != null && sets[j].w! > (sets[i].w || 0)) sets[i] = { w: sets[j].w, tg: [lo, hi] }; }
    /* (в эталоне нет) плато, запас проверен: +1 подход мышце ниже 12 в неделю — в пределах лимитов дня и недели; «Мало объёма» ей в этот раз уже не прибавляет */
    if (stuck && stuck.kind === 'add') {
      if (sets.length < setCap(ex) && room >= (ex.uni ? 0.5 : 1) - 0.01 && fitsDay(ex, 1)) { room -= ex.uni ? 0.5 : 1; sets.push({ w: sets[sets.length - 1].w, tg: [lo, hi] }); used[stuck.m!] = true; }
      else { notes.shift(); if (!notes.length) tags.length = 0; else tags.splice(tags.indexOf('Плато'), 1); }
    }
    /* weekly volume of the main muscle: one more set below the working zone, one less above it */
    for (const [m, c] of Object.entries(ex.m || {})) {
      if (c < 1) continue;
      if ((dayV[m] || 0) > caps.day + 0.01 && sets.length > 2 && !used['day-' + m]) {
        sets.pop();
        notes.push('−1 подход: ' + MUSCLE[m].n.toLowerCase() + ' в этот день — ' + nSets(+dayV[m].toFixed(1)) + ' при твоём лимите ' + caps.day + ' на мышцу за тренировку');
        used['day-' + m] = true; tag('Лимит на день');
        break;
      }
      /* (в эталоне нет) с днями «День N» подход прибавляется и упражнению, которое стоит («застой», «откат» по трём тренировкам), а не только растущему:
         общей усталости нет — при ней разгрузка (решение владельца 26 ноября 2026, пункт 4 разбора «Сила, масса и плато») */
      if (short[m] != null && sets.length < setCap(ex) && s && (s.status === 'up' || (appRules() && (s.status === 'flat' || s.status === 'down'))) && (!used[m] || ex.uni) && room >= (ex.uni ? 0.5 : 1) - 0.01 && fitsDay(ex, 1)) {
        room -= ex.uni ? 0.5 : 1;
        const l = sets[sets.length - 1];
        sets.push({ w: l.w, tg: [lo, hi] });
        notes.push('+1 подход: ' + MUSCLE[m].n.toLowerCase() + ' по программе — ' + nSets(+short[m].toFixed(1)) + ' в неделю, ' + (maint[m] ? 'минимальный объём от ' + MAINT.min : 'рабочая зона от ' + z.opt));   // (в эталоне нет) мышца на поддержании
        used[m] = true; tag('Мало объёма');
        break;
      }
      if (over[m] != null && sets.length > 2 && !used['-' + m]) {
        sets.pop();
        notes.push('−1 подход: ' + MUSCLE[m].n.toLowerCase() + ' по программе — ' + nSets(+over[m].toFixed(1)) + ' в неделю, выше ' + z.high + ' отдача мала');
        used['-' + m] = true; tag('Лишний объём');
        break;
      }
    }
    if (notes.length) { push(tags.join(' · '), notes, sets); if (stuck && stuck.kind === 'check') props[props.length - 1].note = RIR_CHECK.note; }
  });
  /* (в эталоне нет) с днями «День N» — проверка запаса: последний подход одного изолирующего упражнения до отказа (вывод 11 аудита, rules.ts, RIR_CHECK) */
  if (appRules() && !deload && past.length && dnum(date) - Math.min(...past.map(w => dnum(w.date))) >= RIR_CHECK.days
    && !past.some(w => dnum(date) - dnum(w.date) < RIR_CHECK.days && w.items.some(it => kindOf(cfg, it.ex) === 'iso' && work(it).some(s => s.q === 0)))) {
    let idx = -1;
    const fit = (id: string) => { const e = cfg.ex[id] || {} as ExDef; return !e.uni && Object.entries(e.m || {}).some(([m, c]) => c >= 1 && !cfg.ignore[m]); };   // не одна сторона и не мышца вне расчёта
    base.items.forEach((it, i) => { if (!it.cyc && kindOf(cfg, it.ex) === 'iso' && fit(it.ex) && !props.some(p => p.ex === it.ex) && lastSessionItem(past, it.ex, null, null)) idx = i; });
    if (idx >= 0) {
      const it = base.items[idx], h = hints(workouts, cfg, it.ex, slot, date);
      props.push({ key: it.ex, ex: it.ex, idx, tag: 'Проверка запаса', note: RIR_CHECK.note, cyc: null, range: null,
        notes: ['последний подход — до отказа и запас в нём 0: так видно, насколько точно ты оцениваешь запас. За четыре недели отказа в изоляции не было'],
        sets: it.sets.map((x, i) => ({ w: x.w, tg: h.sets[i] ? h.sets[i].target.slice() : it.range!.slice() })) });
    }
  }

  const adds = deload ? [] : (additions(past, cfg, pl)[slot] || []).filter(d => { const e = d.def || cfg.ex[d.exId] || {} as ExDef; if (room < d.sets - 0.01 || !fitsDay(e, d.sets)) return false; room -= d.sets; return true; });
  for (const d of adds) if (cfg.ex[d.exId] && !lastSessionItem(past, d.exId, null, null)) d.w = startWeight(past, cfg, d.exId, d.range);   // a named weight for an exercise new to the journal
  /* what is switched on by default: every change of weight, at most two extra sets and one new exercise per workout */
  const off0: Record<string, boolean> = {};
  /* a programme built around one lift stays lean: extra sets and new exercises are offered, not switched on */
  const lean = !!(cfg.program && (cfg.program.focus || cfg.program.lean || (cfg.program.lifts && cfg.program.lifts.length)));   // (в эталоне нет) и вокруг двух движений цели (1 декабря 2026)
  let extra = 0;
  for (const p of props) {
    const d = (p.sets.length - base.items[p.idx].sets.length) * ((cfg.ex[p.ex] || {} as ExDef).uni ? 0.5 : 1);
    if (d > 0) { if (lean || extra + d > 2) off0[p.key] = true; else extra += d; }
  }
  adds.slice().sort((a, b) => a.a.prio - b.a.prio).forEach((d, i) => { if (i > 0 || lean) off0[d.key] = true; });
  for (const p of props) if (p.swap) off0[p.key] = true;          // (в эталоне нет) замену при долгом плато дневник предлагает, а не включает
  /* (в эталоне нет) программа собрана под выбранное время (просьба владельца, 25 ноября 2026; docs/03, раздел 20): прибавки плана — подход сверх плана
     и новое упражнение — включены, только пока тренировка с ними укладывается в это время по оценке с темпом атлета; остальные предлагаются галочкой.
     Иначе план добавлял бы обратно то, что сборка или дневник убрали, чтобы тренировка влезла */
  const T = appRules() && cfg.program && cfg.program.fit ? cfg.program.fit.time : 0;
  if (T) {
    const more = props.filter(p => !off0[p.key] && p.sets.length > base.items[p.idx].sets.length).map(p => p.key).concat(adds.filter(d => !off0[d.key]).map(d => d.key));
    const long = () => shown(estMinutes(cfg, applyAdapt({ base, props, adds, off0, deload, dlw: dlw || undefined, worse: worse.length, of: dps.length }, off0).items)) > T;
    while (more.length && long()) off0[more.pop()!] = true;
  }
  /* (в эталоне нет) снаряд с грифом: поправка от веса прошлого раза не на сетке — к ближнему «гриф + шаг × n» (rules.ts, SMALL_BAR; 2 декабря 2026) */
  if (appRules()) { for (const p of props) for (const x of p.sets) x.w = barFix(cfg, p.ex, x.w); for (const d of adds) if (d.w != null) d.w = barFix(cfg, d.exId, d.w); }
  return { base, props, adds, off0, deload, dlw: dlw || undefined, worse: worse.length, of: dps.length };   // (в эталоне нет) dlw — неделя разгрузки; без неё поля нет, как у эталона
}
/* the plan with the chosen proposals applied; `off` holds the keys the athlete unticked */
export function applyAdapt(a: Adapted, off?: Record<string, boolean> | null) {
  off = off || {};
  const items = clone(a.base.items), create: Record<string, ExDef> = {}, used: string[] = [], gone: number[] = [];
  for (const p of a.props) {
    if (off[p.key] || !items[p.idx]) continue;
    if (p.drop) { gone.push(p.idx); used.push(p.key); continue; }   // (в эталоне нет) два раза подряд не сделано: упражнения в плане нет (skips.ts)
    items[p.idx].sets = p.sets.map(x => ({ w: x.w, r: null }));
    if (p.cyc) { items[p.idx].cyc = { pct: p.cyc.pct, reps: p.cyc.reps }; items[p.idx].tm = null; }
    if (p.range) items[p.idx].range = p.range.slice();
    if (p.note && !items[p.idx].note) items[p.idx].note = p.note;   // (в эталоне нет) проверка запаса
    if (p.swap) items[p.idx].ex = p.swap;                            // (в эталоне нет) замена при долгом плато
    used.push(p.key);
  }
  for (const d of a.adds) {
    if (off[d.key]) continue;
    if (d.def) create[d.exId] = d.def;
    items.push({ ex: d.exId, cyc: null, range: d.range.slice(), sets: Array.from({ length: d.sets }, () => ({ w: d.w == null ? null : d.w, r: null })), note: '', skip: false, rir: null });
    used.push(d.key);
  }
  return { items: gone.length ? items.filter((_, i) => !gone.includes(i)) : items, create, used };
}

export type Adapted = ReturnType<typeof adapt>;
