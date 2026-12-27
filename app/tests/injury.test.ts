/* «Кажется, травма» (решение владельца, 27 декабря 2026; core/injury.ts, ui/injury.ts; docs/03, раздел 39). С днями «День N» атлет отмечает мышцу,
   которую потянул: её упражнения сегодня уходят, а дальше перед каждой тренировкой — вопрос, и вес возвращается ступенями 50 / 65 / 75 / 85 / 95%
   от веса до травмы. Сделанное на травмированную мышцу прошлым разом, прогрессом и плато не служит. Атлет выдуман, данные — примерные из data/.
   С таблицей дней эталона ничего этого нет, запись без травмы — как у первой версии. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, Ref } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { nextDay, useDays } from '../src/core/days.ts';
import { BODY, isInj } from '../src/core/rules.ts';
import { STARTER } from '../src/core/starter.ts';
import { skipFixes } from '../src/core/skips.ts';
import { hitBy, INJ, injActive, injClose, injDates, injDoctor, injForget, injItem, injPast, injPlan, injReps, injState, injStop, injWord, nextStep, stretches, weightBefore } from '../src/core/injury.ts';
import type { Cfg, ExDef, Injury, Item, SetRec, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); BODY.kg = 0; } }
const seedRaw = () => readJson('data/config.json');
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const load = (on: string, ...more: string[]): Injury => ({ on, sx: ['load', ...more] });
const ws = (it: Item | undefined) => it ? it.sets.map(s => s.w) : null;
const fullOf = (W: Workout[], cfg: Cfg, slot: string, date: string) => { const n = new Map(Core.plan(W, cfg, slot, date).items.map(it => [it.ex, it.sets.length])); return (it: Item) => n.get(it.ex) || 0; };
const planOf = (W: Workout[], cfg: Cfg, slot: string, date: string): Item[] => { const A = Core.adapt(W, cfg, slot, date); return Core.clone(Core.applyAdapt(A, A.off0).items); };
/* простое упражнение: веса подходов, повторы */
const item = (ex: string, w: (number | null)[], r: number | null = null, range: [number, number] = [6, 10]): Item => ({ ex, range, cyc: null, note: '', skip: false, rir: null, sets: w.map(v => ({ w: v, r } as SetRec)) }) as Item;
const wk = (date: string, slot: string, items: Item[], inj?: Record<string, number>): Workout => Object.assign({ id: date, date, slot, note: '', open: false, items }, inj ? { inj } : {}) as Workout;
const D = (k: number) => Core.addDays('2025-09-01', k);

/** Журнал дальше по плану дневника: с дня `from` тренировка каждый раз по ответам ans(номер тренировки мышцы) на вопрос о травме m */
function walk(cfg: Cfg, W: Workout[], m: string, ans: ('bad' | 'pull' | 'ok' | null)[], days: [string, string][]) {
  let n = 0;
  const seen: { date: string; k: number; items: Item[]; was: Record<string, (number | null)[]> }[] = [];   // was — веса до травмы
  for (const [date, slot] of days) {
    let items = planOf(W, cfg, slot, date);
    const act = injActive(W, cfg, date).filter(a => a.m === m && items.some(it => hitBy(cfg, it.ex, a.m, a.x)));
    const w = wk(date, slot, items);
    if (act.length) {
      const a = ans[n++], k = nextStep(act[0].st, act[0].x, a), was = Object.fromEntries(items.map(it => [it.ex, weightBefore(W, cfg, it, slot, date)]));
      items = injPlan(W, cfg, items, { [m]: k }, fullOf(W, cfg, slot, date), slot, date);
      w.items = items; if (a) w.inj = { [m]: k };
      seen.push({ date, k, items: Core.clone(items), was });
    }
    items.forEach(it => { if (!it.skip) it.sets.forEach(s => { s.r = it.cyc ? it.cyc.reps : it.range![0] + 1; if (s.w == null) s.w = 10; }); });
    W = Core.sortW(W.concat([w]));
  }
  return { W, seen };
}
/* примерный журнал кончается второй тренировкой десятой недели; дальше — по дням программы */
const DAYS: [string, string][] = [[10, 4, 'fri'], [11, 0, 'mon'], [11, 2, 'wed'], [11, 4, 'fri'], [12, 0, 'mon'], [12, 2, 'wed'], [12, 4, 'fri'], [13, 0, 'mon'], [13, 2, 'wed'], [13, 4, 'fri']].map(([w, d, s]) => [Core.addDays('2025-09-08', 7 * (+w - 1) + +d), s as string]);

test('что задевает травма: мышца основная или помогает — всегда, только тянется — когда болит от растяжения или в покое', () => withDays(3, () => {
  const cfg = Core.mergeCfg({ ex: Core.clone(STARTER) }), hit = (id: string, m: string, ...sx: string[]) => hitBy(cfg, id, m, { on: '2025-09-01', sx });
  assert.deepEqual(['bench', 'incline_db', 'pec_fly', 'tri_pushdown', 'leg_press', 'pullup'].map(id => hit(id, 'chest', 'load')), [true, true, true, false, false, false]);
  assert.deepEqual(['pullup', 'lat_pulldown', 'leg_press'].map(id => hit(id, 'chest', 'load', 'stretch')), [true, true, false]);
  assert.ok(hit('pullup', 'chest', 'rest'));
  /* помогающая мышца: трицепс в жиме лежа, бицепс в тяге */
  assert.ok(hit('bench', 'triceps', 'load') && hit('lat_pulldown', 'biceps', 'load'));
  /* таблица растяжения: только упражнения, где мышца по карте не работает */
  for (const id of Object.keys(cfg.ex)) for (const m of Core.MUSCLES) if (stretches(cfg, id, m.id)) assert.ok(!((cfg.ex[id].m || {})[m.id] > 0), id + ' ' + m.id);
  assert.ok(stretches(cfg, 'rdl', 'lats') && stretches(cfg, 'incline_curl', 'delt_front') && !stretches(cfg, 'bench', 'delt_mid'));
  /* лёгкий день читается по своему базовому */
  const light = Object.assign({}, cfg, { ex: Object.assign({}, cfg.ex, { pullup_l: Object.assign({}, cfg.ex.pullup, { n: 'x', pat: undefined, mode: 'light', of: 'pullup' }) as ExDef }) });
  assert.ok(stretches(light, 'pullup_l', 'chest'));
  for (const m of Core.MUSCLES) assert.ok(injWord(m.id).nom && injWord(m.id).acc && injWord(m.id).pron);
}));

test('ступени по ответам: болит — на месте, тянет — та же, не болит — выше; заболело в подходе — на ступень ниже', () => withDays(3, () => {
  const x = load(D(0)), st = (...ks: (number | null)[]) => injState(ks.map((k, i) => wk(D(2 * i), 'mon', [], k == null ? undefined : { chest: k })), 'chest', x);
  const next = (s: ReturnType<typeof st>, y = x) => (['bad', 'pull', 'ok'] as const).map(a => nextStep(s, y, a));
  assert.deepEqual(next(st(0)), [0, 1, 1]);                          // первый раз: и «Тянет», и «Не болит» — первая ступень
  assert.deepEqual(next(st(0, 1)), [0, 1, 2]);
  assert.deepEqual(next(st(0, 1, 2, 3, 4)), [0, 4, 5]);
  assert.deepEqual(next(st(0, 1, 2, 3, 4, 5)), [0, 5, 6]);
  assert.ok(st(0, 1, 2, 3, 4, 5, 6).over);
  assert.equal(nextStep(st(0, 1), x, null), 0);                      // без ответа — без нагрузки
  /* заболело на третьей — вторая, потом снова третья */
  assert.deepEqual(next(st(0, 1, 2, -3)), [0, 2, 2]);
  assert.deepEqual(next(st(0, 1, 2, -3, 2)), [0, 2, 3]);
  assert.deepEqual(next(st(0, -1)), [0, 1, 1]);
  /* боль вернулась между тренировками: последняя ступень — ещё раз */
  assert.deepEqual(next(st(0, 1, 2, 0)), [0, 2, 2]);
  assert.deepEqual(next(st(0, 1, 2, 0, 0)), [0, 2, 2]);
  /* заболело на обычном плане — последняя ступень */
  assert.deepEqual([st(0, 1, 2, 3, 4, 5, -6).over, ...next(st(0, 1, 2, 3, 4, 5, -6))], [false, 0, 5, 5]);
  /* болит в покое: до первого «Не болит» — без нагрузки; врач не разрешил — всегда */
  assert.deepEqual([next(st(0), load(D(0), 'rest')), next(st(0, 1), load(D(0), 'rest'))], [[0, 0, 1], [0, 1, 2]]);
  assert.deepEqual(next(st(0, 1), Object.assign({ doc: true }, x)), [0, 0, 0]);
  /* тренировки до травмы, открытая и прежнего дневника не считаются */
  const odd = [wk(D(-2), 'mon', [], { chest: 5 }), Object.assign(wk(D(1), 'mon', [], { chest: 3 }), { open: true }), Object.assign(wk(D(3), 'mon', [], { chest: 4 }), { old: true })];
  assert.deepEqual(next(injState(odd, 'chest', x)), [0, 1, 1]);
}));

test('к врачу: болит дольше недели или боль вернулась второй раз', () => withDays(3, () => {
  const x = load(D(0)), at = (day: number, ...ks: number[]) => injDoctor(injState(ks.map((k, i) => wk(D(i), 'mon', [], { chest: k })), 'chest', x), D(day));
  assert.deepEqual([at(5, 0), at(7, 0), at(8, 0)], [null, null, 'long']);
  assert.deepEqual([at(4, 0, 1, -2), at(6, 0, 1, -2, 1, 0)], [null, 'back']);
  assert.equal(at(8, 0, 1, -2), null);                               // неделя — от возврата боли, а не от травмы
}));

test('ступени веса: доля веса каждого подхода до травмы, на первых двух половина подходов, потом обычный план без прибавки', () => withDays(3, () => {
  const raw = seedRaw(); raw.inj = { chest: load('2025-11-12') };
  const cfg = Core.mergeCfg(raw), before = seedW();
  const { seen, W } = walk(cfg, before, 'chest', ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'], DAYS);
  assert.deepEqual(seen.slice(0, 6).map(s => s.k), [1, 2, 3, 4, 5, 6]);
  for (const s of seen.slice(0, 5)) {
    const slot = DAYS.find(d => d[0] === s.date)![1], plan = Core.plan(before, cfg, slot, s.date).items;
    for (const it of s.items.filter(y => isInj(y))) {
      const n = plan.find(y => y.ex === it.ex)!.sets.length, base = s.was[it.ex], step = Core.stepOf(before, cfg, it.ex);
      assert.equal(it.inj, n, it.ex);
      if (it.skip) continue;
      assert.equal(it.sets.length, s.k <= 2 ? Math.ceil(n / 2) : n, it.ex + ' ' + s.k);
      it.sets.forEach((x, i) => { const v = base[i]! * INJ.pct[s.k - 1] / 100; assert.ok(x.w! <= v + 1e-6 && x.w! > v - step - 1e-6, it.ex + ' ' + s.k + ': ' + x.w + ' от ' + base[i]); });
    }
  }
  /* шестая — обычный план: пометок нет, подходов столько же, вес не выше, чем до травмы */
  const last = seen[5], slot = DAYS.find(d => d[0] === last.date)![1];
  const own = last.items.filter(it => ((cfg.ex[it.ex] || { m: {} }).m || {}).chest > 0);
  assert.ok(own.length > 0 && own.every(it => !isInj(it)));
  for (const it of own) { const p = Core.plan(before, cfg, slot, last.date).items.find(y => y.ex === it.ex)!, was = last.was[it.ex]; assert.equal(it.sets.length, p.sets.length); it.sets.forEach((x, i) => assert.ok(x.w! <= was[i]!, it.ex)); }
  /* травма позади: больше не спрашивают, и план идёт с весов до травмы */
  assert.deepEqual(injActive(W, cfg), []);
  assert.equal(seen.length, 6);
}));

test('лёгкие тренировки после травмы не видны плану, прогрессу, плато и «Не делал два раза»', () => withDays(3, () => {
  const raw = seedRaw(); raw.inj = { chest: load('2025-11-12') };
  const cfg = Core.mergeCfg(raw), before = seedW(), { W } = walk(cfg, before, 'chest', ['bad', 'ok', 'ok', 'ok'], DAYS.slice(0, 7));
  const chest = ['bench', 'incline_db'].filter(id => before.some(w => w.items.some(it => it.ex === id)));
  assert.ok(chest.length > 0);
  for (const id of chest) {
    const a = Core.sessions(before, cfg, id), b = Core.sessions(W, cfg, id);
    assert.deepEqual(plain(b), plain(a), id);
    const l = Core.lastSessionItem(W, id, null)!;
    assert.ok(l.w.date <= '2025-11-12' && !isInj(l.it), id);
  }
  /* упражнения груди не делали и два раза подряд — «Не делал два раза» молчит */
  { const twice = walk(cfg, before, 'chest', ['bad', 'bad', 'bad', 'bad', 'bad', 'bad'], DAYS.slice(0, 7)).W; for (const slot of ['mon', 'wed', 'fri']) assert.deepEqual(skipFixes(twice, cfg, slot, '2025-12-01', Core.plan(twice, cfg, slot, '2025-12-01').items).filter(f => chest.includes(f.ex)), [], slot); }
  /* число подходов дня то же: половина подходов и ушедшие упражнения шаблон не урезают */
  for (const slot of ['mon', 'wed', 'fri']) {
    const n = (V: Workout[], date: string) => Object.fromEntries(Core.plan(V, cfg, slot, date).items.map(it => [it.ex, it.sets.length]));
    const now = n(W, '2025-12-01');
    for (const [ex, c] of Object.entries(n(before, '2025-12-01'))) if (hitBy(cfg, ex, 'chest', cfg.inj!.chest)) assert.equal(now[ex], c, slot + ' ' + ex);
  }
  /* поправки не убирают упражнений и не объявляют откат из-за лёгких тренировок */
  const A = Core.adapt(W, cfg, 'mon', '2025-12-01');
  assert.ok(!A.props.some(p => chest.includes(p.ex) && (p.drop || /Плато|Откат|Недогруз/.test(p.tag))));
}));

test('заболело в подходе: записанное остаётся, остальное уходит; сделанное до него не меняется', () => withDays(3, () => {
  const cfg = Core.mergeCfg({ ex: Core.clone(STARTER) }), x = load(D(0));
  const d = Object.assign(wk(D(0), 'mon', [item('pec_fly', [30, 30], 10), item('bench', [80, 80, 80]), item('leg_press', [100, 100]), item('incline_db', [24, 24, 24]), item('pullup', [80, 80])]), { open: true });
  d.items[1].sets[0].r = 8; d.items[1].sets[1].r = 5;
  injStop(d, cfg, 'chest', x, 1);
  assert.deepEqual(d.items.map(it => [it.inj || 0, it.skip, it.sets.filter(s => s.r != null).length, it.sets.filter(s => s.skip).length]), [[0, false, 2, 0], [3, false, 2, 1], [0, false, 0, 0], [3, true, 0, 3], [0, false, 0, 0]]);
  /* болит и от растяжения — уходят и подтягивания */
  injStop(d, cfg, 'chest', load(D(0), 'stretch'), 1);
  assert.deepEqual([d.items[4].skip, d.items[4].inj], [true, 2]);
  /* заболело на последнем записанном подходе: упражнение всё равно прервано, его вес прошлым разом не станет */
  const e = Object.assign(wk(D(0), 'mon', [item('bench', [80, 80], 8)]), { open: true });
  injStop(e, cfg, 'chest', x, 0);
  assert.deepEqual([e.items[0].inj, e.items[0].skip], [2, false]);
}));

test('вес, которого на снаряде нет, — упражнение ждёт: гриф, вес тела, один шаг', () => withDays(3, () => {
  const cfg = Core.mergeCfg({ ex: Core.clone(STARTER) });
  const at = (ex: string, w: number[], k: number) => { const W = [wk(D(0), 'mon', [item(ex, w, 8)])], it = injItem(W, cfg, item(ex, w), k, w.length, 'mon', D(7)); return it.skip ? 'ждёт' : ws(it); };
  /* штанга: 35 кг × 50% легче грифа 20 */
  assert.deepEqual([at('bench', [35, 35], 1), at('bench', [35, 35], 2), at('bench', [100, 95, 95], 1), at('bench', [100, 95, 95], 3)], ['ждёт', [22.5], [50, 47.5], [75, 70, 70]]);
  /* подтягивания: вес ступени — с тела */
  BODY.kg = 80;
  assert.deepEqual([at('pullup', [100, 100], 3), at('pullup', [100, 100], 4), at('pullup', [81, 81], 5)], ['ждёт', [85, 85], 'ждёт']);
  BODY.kg = 0;
  /* гантели 2 кг: легче шага нет */
  assert.equal(at('incline_db', [2, 2], 1), 'ждёт');
  /* без веса (нули и пусто) — с третьей ступени, как в плане */
  const none = (k: number) => { const it = injItem([], cfg, item('pec_fly', [null as unknown as number, null as unknown as number]), k, 2, 'mon', D(7)); return it.skip ? 'ждёт' : ws(it); };
  assert.deepEqual([none(2), none(3)], ['ждёт', [null, null]]);
}));

test('силовой день: до последней ступени — по 6 повторов без процента, на последней — своя схема', () => withDays(3, () => {
  const raw = { ex: Core.clone(STARTER), start: '2025-09-01' };
  raw.ex.bench = Object.assign({}, raw.ex.bench, { mode: 'cycle', goal: 'auto' });
  (raw.ex as Record<string, ExDef>).bench_light = { n: 'Жим лежа — лёгкий день', m: raw.ex.bench.m, mode: 'light', of: 'bench' } as ExDef;
  const cfg = Core.mergeCfg(raw), top: Item = { ex: 'bench', range: null, cyc: { pct: 86, reps: 4 }, note: '', skip: false, rir: null, tm: 116, sets: [{ w: 100, r: null }, { w: 92.5, r: null }, { w: 92.5, r: null }] } as Item;
  const W = [wk(D(0), 'mon', [Object.assign(Core.clone(top), { sets: top.sets.map((s, i) => ({ w: s.w, r: i ? 6 : 4, q: 2 })) })])];
  const at = (k: number) => injItem(W, cfg, Core.clone(top), k, 3, 'mon', D(7));
  assert.deepEqual([at(1).cyc, at(1).range, ws(at(1))], [null, [6, 6], [50, 50]]);
  assert.deepEqual([at(4).cyc, at(4).range, ws(at(4))], [null, [6, 6], [85, 85, 85]]);
  assert.deepEqual([at(5).cyc, ws(at(5)), at(5).tm], [{ pct: 86, reps: 4 }, [95, 87.5, 87.5], null]);
  assert.deepEqual([0, 1, 2].map(i => injReps(cfg, at(5), 5, i)), [4, 6, 6]);
  assert.equal(injReps(cfg, at(2), 2), 6);
  /* лёгкий день: свои повторы, без процента */
  const light: Item = { ex: 'bench_light', range: null, cyc: { pct: 79, reps: 6 }, note: '', skip: false, rir: null, sets: [{ w: 90, r: null }, { w: 90, r: null }, { w: 90, r: null }] } as Item;
  const l = injItem([], cfg, light, 3, 3, 'wed', D(7));
  assert.deepEqual([l.cyc, l.range, ws(l)], [null, [6, 6], [67.5, 67.5, 67.5]]);
  /* двойная прогрессия: середина диапазона, на последней ступени — низ */
  assert.deepEqual([injReps(cfg, item('pec_fly', [30], null, [8, 12]), 2), injReps(cfg, item('pec_fly', [30], null, [8, 12]), 5)], [10, 8]);
}));

test('две травмы: упражнение идёт по меньшей ступени', () => withDays(3, () => {
  const cfg = Object.assign(Core.mergeCfg({ ex: Core.clone(STARTER) }), { inj: { chest: load(D(0)), triceps: load(D(0)) } }) as Cfg;
  const W = [wk(D(-1), 'mon', [item('bench', [100, 100], 8), item('pec_fly', [40, 40], 8), item('leg_press', [150], 8)])];
  const o = injPlan(W, cfg, [item('bench', [100, 100]), item('pec_fly', [40, 40]), item('leg_press', [150])], { chest: 4, triceps: 3 }, it => it.sets.length, 'mon', D(7));
  assert.deepEqual(o.map(ws), [[75, 75], [32.5, 32.5], [150]]);
  assert.deepEqual(o.map(it => it.inj || 0), [2, 2, 0]);
  /* добавленное дневником сверх плана на травмированную мышцу не ставится */
  assert.equal(injPlan(W, cfg, [item('pec_fly', [40])], { chest: 6, triceps: 6 }, () => 0, 'mon', D(7)).length, 0);
}));

test('травма была раньше: веса — от тренировок до неё, записи с того дня — без нагрузки; «Это не травма» возвращает сделанное', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), W = seedW(), dates = injDates(W, cfg, 'chest');
  assert.equal(dates.length, 3);
  assert.ok(dates[0] > dates[1] && dates[1] > dates[2]);
  const x = load(dates[1]), fixed = injPast(W, cfg, 'chest', x);
  assert.deepEqual(fixed.map(w => w.date).sort(), W.filter(w => w.date >= dates[1] && w.items.some(it => hitBy(cfg, it.ex, 'chest', x))).map(w => w.date));
  const V = Core.sortW(W.map(w => fixed.find(f => f.id === w.id) || w)), c2 = Object.assign({}, cfg, { inj: { chest: x } }) as Cfg;
  for (const w of fixed) { assert.deepEqual(w.inj, { chest: 0 }); for (const it of w.items) assert.equal(isInj(it), hitBy(cfg, it.ex, 'chest', x), it.ex); }
  /* исходные записи не тронуты, в новых изменились только пометки */
  assert.ok(W.every(w => !w.inj && w.items.every(it => !it.inj)));
  const strip = (w: Workout) => { const c = plain(w); delete c.inj; c.items.forEach(it => { delete it.inj; }); return c; };
  fixed.forEach(w => assert.deepEqual(strip(w), plain(W.find(v => v.id === w.id)!)));
  for (const id of new Set(fixed.flatMap(w => w.items.filter(isInj).map(it => it.ex)))) { const l = Core.lastSessionItem(V, id, null); assert.ok(l && (l.w.date < dates[1] || !W.some(w => w.date < dates[1] && w.items.some(it => it.ex === id))), id); }
  assert.deepEqual(injActive(V, c2).map(a => [a.m, a.st.step, a.st.loaded]), [['chest', 0, false]]);
  /* ошибся: сделанные целиком упражнения снова обычные */
  const back = injForget(V, c2, 'chest', x);
  assert.deepEqual(plain(Core.sortW(V.map(w => back.find(f => f.id === w.id) || w)).map(w => strip(w))), plain(W));
  assert.ok(back.every(w => !w.inj && w.items.every(it => !it.inj || it.skip || it.sets.some(s => s.skip))));
}));

test('ступень засчитывается, когда её сделали; ждущие веса упражнения её не держат', () => withDays(3, () => {
  const cfg = Object.assign(Core.mergeCfg({ ex: Core.clone(STARTER) }), { inj: { chest: load(D(0)) } }) as Cfg;
  const run = (items: Item[], k: number) => { const w = wk(D(3), 'mon', items, { chest: k }); injClose(w, cfg); return w.inj ? w.inj.chest : null; };
  const light = (r: number | null) => Object.assign(item('bench', [50, 50], r), { inj: 4 }), wait = () => Object.assign(item('bench', [50]), { inj: 4, skip: true });
  assert.deepEqual([run([light(8)], 1), run([light(null)], 1), run([wait()], 1), run([wait(), light(null)], 1), run([item('leg_press', [100], 8)], 2)], [1, null, 1, null, null]);
  assert.deepEqual([run([wait()], 0), run([light(null)], -2)], [0, -2]);
}));

test('день, где всё ушло из-за травмы, пройден: дальше — следующий', () => withDays(3, () => {
  const cfg = Core.mergeCfg(Object.assign(seedRaw(), {})), W = seedW(), last = W[W.length - 1].date;
  const gone = Object.assign(item('bench', [80, 80]), { skip: true, inj: 2 }), w = wk(Core.addDays(last, 2), 'fri', [gone], { chest: 0 });
  assert.deepEqual([nextDay(W, cfg), nextDay(W.concat([w]), cfg)], ['wed', 'mon']);
  const A = Core.adapt(W.concat([w]), cfg, 'fri', Core.addDays(last, 9));
  assert.deepEqual(A.base.items.map(it => [it.ex, it.sets.length]), [['bench', 2]]);
}));

test('запись помнит травму; без неё и с таблицей дней эталона — как у первой версии', () => {
  const it = item('bench', [80, 80], 8), w = wk('2025-09-29', 'mon', [it]);
  assert.deepEqual(Core.toDoc(w), Ref.toDoc(w));
  assert.ok(!('inj' in Core.toDoc(w)) && !('inj' in Core.fromDoc(w.id, Core.toDoc(w))) && !('inj' in Core.fromDoc(w.id, Core.toDoc(w)).items[0]));
  const v = wk('2025-09-29', 'mon', [Object.assign(Core.clone(it), { inj: 4 })], { chest: -2 }), d = Core.toDoc(v), back = Core.fromDoc(w.id, plain(d));
  assert.deepEqual([d.inj, d.items[0].inj, back.inj, back.items[0].inj], [{ chest: -2 }, 4, { chest: -2 }, 4]);
  /* мусор в пометках не читается */
  const odd = Core.fromDoc(w.id, Object.assign(plain(d), { inj: { chest: 9, lats: 'x', quads: 1.5 } }));
  assert.ok(!('inj' in odd));
  /* с таблицей дней эталона травмы нет, а сделанное — обычный прошлый раз */
  const cfg = Core.mergeCfg({ ex: Core.clone(STARTER), inj: { chest: load('2025-09-29') } });
  assert.deepEqual([injActive([v], cfg), isInj(v.items[0]), Core.lastSessionItem([v], 'bench')!.w.id], [[], false, v.id]);
});

test('недельный объём: подход лёгким весом после травмы без отметки запаса — за половину, подходы дня травмы — целиком', () => withDays(3, () => {
  const cfg = Object.assign(Core.mergeCfg({ ex: Core.clone(STARTER), start: '2025-09-01' }), { inj: { chest: load(D(0)) } }) as Cfg;
  const vol = (w: Workout) => { const v = Core.volume([w], cfg)[1]; return v.m.chest; };
  const plainV = vol(wk(D(0), 'mon', [item('pec_fly', [40, 40], 10, [8, 12])]));
  const it = () => Object.assign(item('pec_fly', [20, 20], 10, [8, 12]), { inj: 4 });
  assert.deepEqual([vol(wk(D(0), 'mon', [it()], { chest: 0 })), vol(wk(D(0), 'mon', [it()], { chest: 1 })), vol(wk(D(0), 'mon', [it()], { chest: -1 }))], [plainV, plainV / 2, plainV / 2]);
}));
