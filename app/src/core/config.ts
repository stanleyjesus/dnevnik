/* Настройка профиля: значения по умолчанию и чтение сохранённого.
   Перенесено из reference/src/core.js: тела функций без изменений. */
import { clone } from './records.ts';
import { GEAR, NO_GEAR, placed } from './gear.ts';
import { ezNames, smallMove } from './starter.ts';
import { OFF_APP, SMALL_BAR, appCfg, appEx, appRules, avoidList, avoidOf, careList, fixedStep, injList, maintList, ownStep, pairList, smallGear } from './rules.ts';
import { weekList } from './days.ts';
import type { Cfg, ExDef } from './types.ts';

/* ---------- config ---------- */
export const OFF_DEFAULT: Record<string, number> = { calves: 1, abs: 1, erectors: 1 };
export function mergeCfg(raw: any): Cfg {
  raw = raw || {};
  if (appRules()) raw = ezNames(smallMove(raw).raw);                       // (в эталоне нет) бицепс со штангой и французский жим — на «Мелкой штанге», пока атлет не выбрал сам (просьба владельца, 2 декабря 2026; starter.ts, smallMove); с прежним названием — «… с EZ-штангой» (6 декабря 2026; starter.ts, ezNames)
  const c = {
    start: raw.start || null,
    zones: Object.assign({ min: 4, opt: 10, high: 20 }, raw.zones || {}),
    cycle: { inc: 2, sets: 4, pct: { 5: 77, 4: 82, 3: 87 } },
    method: raw.method || '',
    ex: {}
  } as unknown as Cfg;                                       // остальные поля настройки дописываются ниже
  if (raw.cycle) { c.cycle.inc = +raw.cycle.inc || 0; c.cycle.sets = +raw.cycle.sets || 4; if (raw.cycle.pct) c.cycle.pct = Object.assign({}, raw.cycle.pct); }
  c.gear = {};
  { const rg = raw.gear || {};
    for (const g of GEAR) { const v = +((rg[g.id] || {}).step); c.gear[g.id] = { n: g.n, step: fixedStep(g.id) || (v > 0 ? v : g.step) }; }   // (в эталоне нет) с днями «День N» шаг штанги — всегда 2.5 (просьба владельца, 6 декабря 2026; rules.ts, FIXED_STEP)
    if (appRules()) c.gear[SMALL_BAR.id] = smallGear(rg[SMALL_BAR.id]);   // (в эталоне нет) «Мелкая штанга» с весом грифа — в каждом профиле, после встроенных (просьба владельца, 2 декабря 2026; rules.ts, SMALL_BAR)
    for (const [id, g] of Object.entries<any>(rg)) if (!c.gear[id] && id !== NO_GEAR && g && String(g.n || '').trim()) c.gear[id] = { n: String(g.n).trim(), step: +g.step > 0 ? +g.step : 2.5, own: true };
    c.gear[NO_GEAR] = { n: 'Без снаряда', step: fixedStep(NO_GEAR) || (+((rg[NO_GEAR] || {}).step) > 0 ? +rg[NO_GEAR].step : 2.5) }; }
  /* steps written by older versions are not read any more: the step is the equipment's. A light day rounds as its lift does, so it goes second */
  for (const [id, e] of Object.entries<any>(raw.ex || {})) if (e.mode !== 'light') c.ex[id] = ownStep(placed(c, Object.assign({ n: id }, e)));   // (в эталоне нет) свой шаг упражнения — с днями «День N» вместо шага снаряда (просьба владельца, 18 декабря 2026; rules.ts, ownStep)
  for (const [id, e] of Object.entries<any>(raw.ex || {})) if (e.mode === 'light') c.ex[id] = ownStep(placed(c, Object.assign({ n: id }, e)));
  for (const id of Object.keys(c.ex)) c.ex[id] = appEx(c.ex[id]);   // (в эталоне нет) румынская тяга с картой прежнего правила по названию: разгибатели помогают (решение владельца, 23 ноября 2026)
  c.program = raw.program && raw.program.slots ? clone(raw.program) : null;
  /* muscles left out of the count: the diary gives them no sets of its own and does not call them a gap.
     Calves, abs and erectors are out by default (the athlete adds to them by hand); a stored 0 puts a muscle back in. */
  c.ignore = {};
  { const ig = Object.assign({}, OFF_DEFAULT, appRules() ? OFF_APP : {}, raw.ignore || {}); for (const k of Object.keys(ig)) if (ig[k]) c.ignore[k] = 1; }   // (в эталоне нет) с днями «День N» предплечья тоже вне расчёта (решение владельца, 25 ноября 2026; rules.ts, OFF_APP)
  c.rir = raw.rir != null && +raw.rir >= 0 && +raw.rir <= 4 ? Math.round(+raw.rir) : 1;   // reps left in reserve by the method
  c.bw = raw.bw === 'track' ? 'track' : 'gain';                 // body weight: watched for gaining, or only recorded
  /* the athlete's own limits: sets for one muscle in one training day, working sets in the whole week */
  c.caps = { day: 11, week: 100 };
  if (raw.caps) { if (+raw.caps.day > 0) c.caps.day = +raw.caps.day; if (+raw.caps.week > 0) c.caps.week = +raw.caps.week; }
  c.rest = +raw.rest >= 30 && +raw.rest <= 600 ? +raw.rest : 120;   // seconds of rest between sets, for the time estimate
  /* (в эталоне нет) что беречь и дни программы подряд (решение владельца, 25 ноября 2026; rules.ts, ZONES и pairsOf): поля есть, только когда что-то отмечено */
  { const care = careList(raw.care), pairs = pairList(raw.pairs); if (care.length) c.care = care; if (pairs.length) c.pairs = pairs; }
  /* (в эталоне нет) дни недели из мастера (просьба владельца, 6 декабря 2026): по ним сборка считает промежутки между днями (8 декабря 2026; rules.ts, dayPlaces) */
  { const week = weekList(raw.week); if (week.length) c.week = week; }
  if (raw.backEx === false) c.backEx = false;                        // (в эталоне нет) гиперэкстензия выключена (rules.ts, backOn): с 3 декабря 2026 она всем по умолчанию, поэтому хранится только «выключена»; прежнее true — как нет поля
  { const maint = maintList(raw.maint); if (maint.length) c.maint = maint; }   // (в эталоне нет) мышцы на поддержании (пункт 11 вопросов владельца, 28 ноября 2026; rules.ts, maintOf)
  { const avoid = avoidList(raw.avoid, c.maint); if (avoid.length) { c.avoid = avoid; Object.assign(c.ignore, avoidOf(c)); } }   // (в эталоне нет) «Не тренировать» (просьба владельца, 29 ноября 2026; rules.ts, avoidOf): с днями «День N» их мышцы вне расчёта
  { const inj = injList(raw.inj); if (inj) c.inj = inj; }           // (в эталоне нет) травмы мышц (решение владельца, 27 декабря 2026; injury.ts)
  appCfg(c);                                                         // (в эталоне нет) программа вокруг одного базового с «Растут как раньше»: остальные базовые — сила по запасу (решение владельца, 24 ноября 2026)
  return c;
}
export const exName = (cfg: Cfg, id: string) => (cfg.ex[id] && cfg.ex[id].n) || id;
export const isCycle = (cfg: Cfg, id: string) => !!(cfg.ex[id] && cfg.ex[id].mode === 'cycle');
/* the light day of a priority lift is its own exercise: a fixed share of that lift's maximum, far from failure */
export const isLight = (cfg: Cfg, id: string) => !!(cfg.ex[id] && cfg.ex[id].mode === 'light');
export const LIGHT = { pct: 75, reps: 5, sets: 3 };
/* what an exercise is: a percentage lift, its light day, a multi-joint accessory or an isolation move */
export const kindOf = (cfg: Cfg, id: string) => { const e = cfg.ex[id] || {} as ExDef; return e.mode === 'cycle' ? 'base' : e.mode === 'light' ? 'light' : e.pat && e.pat !== 'iso' ? 'compound' : 'iso'; };
/* reps scheme order inside the wave: 5 -> 4 -> 3 -> 5 ... */
export const cycleOrder = (cfg: Cfg) => Object.keys(cfg.cycle.pct).map(Number).sort((a, b) => b - a);
