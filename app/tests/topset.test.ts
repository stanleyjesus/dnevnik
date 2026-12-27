/* Схема тяжёлого дня по шагу веса и top set + backoff (просьба владельца, 2 декабря 2026; документ «Методика силы: тяжёлый и лёгкий день», решения
   по всем 11 вопросам — «как рекомендовано»; docs/03, раздел 25.3; rules.ts, TOP, schemeOf, schemePlan, backOf, topSets).
   Схему выбирает шаг веса к максимуму по подходам: не больше 2.5% — у жима лежа, приседаний и становой top set + backoff (1 × 4 с запасом 1, потом
   2 × 6 с запасом 2 — легче, от сегодняшнего тяжёлого), подтягивания — так всегда, лёгкие не легче тела; от 2.5% до 5% — прямые подходы 3 × 4;
   больше 5% — двойная прогрессия 3 × 4–6 и лёгкий 3 × 8–10. Назад — когда максимум ниже порога больше чем на 5%. Числа выдуманы */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { BODY, backOf, cycleNext, dpRange, isTop, lightCap, lightWhy, schemeOf, TOP, topSets } from '../src/core/rules.ts';
import type { Cfg, ExDef, ItemDoc, SetRec, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; gear?: Record<string, { n: string; step: number }> };
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const S = (w: number | null, r: number | null, q?: number): SetRec => q == null ? { w, r } : { w, r, q };
/** примерный профиль: жим лежа, подтягивания, жим штанги стоя и бицепс со штангой — в силовой роли, у каждого лёгкий день */
function cfg0(): Cfg {
  const r: Raw = readJson('data/config.json');
  r.gear = { pull: { n: 'Подтягивания', step: 1 } };
  const ex = r.ex, lite = (of: string) => ({ n: ex[of].n + ' — лёгкий день', mode: 'light', of, pat: ex[of].pat, m: ex[of].m });
  ex.bench = Object.assign({}, ex.bench, { gear: 'barbell', goal: 'auto' });
  ex.pullup = Object.assign({}, ex.pullup, { gear: 'pull', goal: 'auto' });
  ex.ohp = { n: 'Жим штанги стоя', mode: 'cycle', goal: 'auto', pat: 'v_push', gear: 'barbell', m: { delt_front: 1, delt_mid: 0.5, triceps: 0.5 } };
  ex.barbell_curl = Object.assign({}, ex.barbell_curl, { mode: 'cycle', goal: 'auto', gear: 'barbell' });
  for (const id of ['bench', 'pullup', 'ohp', 'barbell_curl']) ex[id + '_light'] = lite(id);
  return Core.mergeCfg(r);
}
const D1 = '2025-11-10', D2 = '2025-11-17', D3 = '2025-11-24';
const rec = (date: string, ex: string, item: Omit<ItemDoc, 'ex'>): Workout => Core.fromDoc(date, { date, slot: 'mon', items: [Object.assign({ ex }, item)] });
const log = (...ws: Workout[]) => Core.sortW(ws);
const item = (W: Workout[], c: Cfg, ex: string, date = D3) => { const it = Core.makeItem(W, c, ex, 'mon', date); return plain({ cyc: it.cyc, range: it.range, w: it.sets.map(s => s.w) }); };

test('схема по шагу веса к максимуму: top set — не больше 2.5%, двойная прогрессия — больше 5%, назад — когда максимум ниже порога на 5%', () => withDays(3, () => {
  const c = cfg0();
  assert.deepEqual(TOP, { pct: 86, reps: 4, aim: 1, back: 6, backAim: 2, at: 0.025, dp: 0.05, keep: 0.05, lifts: ['bench', 'squat', 'deadlift', 'pullup'], always: ['pullup'], body: [3, 6] });
  /* жим лежа, шаг 2.5 кг: top set — с максимума 100 кг; назад к прямым — ниже 95 (2.5 / 0.95 ≈ 2.63%) */
  assert.deepEqual([120, 100, 99].map(M => schemeOf(c, 'bench', M, 2.5, null)), ['top', 'top', 'straight']);
  assert.deepEqual([96, 95, 94].map(M => schemeOf(c, 'bench', M, 2.5, 'top')), ['top', 'top', 'straight']);
  /* двойная прогрессия — с максимума меньше 50 кг; после прямых подходов — ниже 47.5 (5% / 0.95 ≈ 5.26%); после неё прямые — с 50 */
  assert.deepEqual([50, 49].map(M => schemeOf(c, 'bench', M, 2.5, null)), ['straight', 'dp']);
  assert.deepEqual([48, 47].map(M => schemeOf(c, 'bench', M, 2.5, 'straight')), ['straight', 'dp']);
  assert.deepEqual([50, 49.9].map(M => schemeOf(c, 'bench', M, 2.5, 'dp')), ['straight', 'dp']);
  /* top set — только у жима лежа, приседаний, становой и подтягиваний; жим стоя — прямые подходы при любом максимуме */
  assert.deepEqual([schemeOf(c, 'ohp', 200, 2.5, null), schemeOf(c, 'ohp', 40, 2.5, null)], ['straight', 'dp']);
  /* подтягивания — всегда; изоляция — никогда */
  assert.deepEqual([schemeOf(c, 'pullup', 120, 1, null), schemeOf(c, 'pullup', 30, 2.5, 'dp')], ['top', 'top']);
  assert.deepEqual([schemeOf(c, 'barbell_curl', 200, 2.5, null), schemeOf(c, 'barbell_curl', 39, 2.5, null)], ['straight', 'dp']);
  /* максимума нет — прежняя схема, без записей — прямые подходы */
  assert.deepEqual([schemeOf(c, 'bench', null, 2.5, null), schemeOf(c, 'bench', null, 2.5, 'dp')], ['straight', 'dp']);
  /* диапазон двойной прогрессии: шаг 5–7% — 2 повтора, шире на повтор за каждые 3% сверх 7% */
  assert.deepEqual([45, 36, 35, 25, 24].map(M => dpRange(2.5, M, 4)), [[4, 6], [4, 6], [4, 7], [4, 7], [4, 8]]);
  assert.deepEqual([dpRange(2.5, 45, 8), dpRange(2.5, 45, 6)], [[8, 10], [6, 8]]);
}));

test('с таблицей дней эталона схемы нет: прямые подходы, запись 86% × 4 — обычная', () => {
  const c = cfg0();
  assert.equal(schemeOf(c, 'bench', 120, 2.5, null), 'straight');
  assert.equal(isTop({ ex: 'bench', cyc: { pct: 86, reps: 4 }, range: null, sets: [], note: '', skip: false, rir: null }), false);
});

test('лёгкие подходы — от сегодняшнего тяжёлого: по Эпли на 6 с запасом 2, к ближнему шагу; подтягивания не легче тела', () => {
  /* 102.5 × 4 с запасом 1 → 95; с запасом 3 → 100; отказ → 92.5; 3 из 4 → 90 (документ, раздел «Top set + backoff») */
  assert.deepEqual([S(102.5, 4, 1), S(102.5, 4, 3), S(102.5, 4, 0), S(102.5, 3)].map(s => backOf(s, 2.5)), [95, 100, 92.5, 90].map(w => ({ w, reps: 6 })));
  /* до тяжёлого подхода — вес при запасе 1; не отмечен — как запас 1; запас 5 — не тяжелее тяжёлого */
  assert.deepEqual([S(102.5, null), S(102.5, 4), S(102.5, 4, 5)].map(s => backOf(s, 2.5)!.w), [95, 95, 102.5]);
  assert.deepEqual([backOf(S(null, null), 2.5), backOf(S(100, 4), 0)], [null, null]);
  /* подтягивания, тело 80, шаг 1 кг: 92 × 4 с запасом 1 → 85 × 6; 84 × 4 → по расчёту 77, легче тела: с весом тела 80, по Эпли до запаса 2 — 4 повтора;
     82 × 4 в отказ — 2 повтора, но не меньше трёх */
  assert.deepEqual([backOf(S(92, 4, 1), 1, 80), backOf(S(84, 4, 1), 1, 80), backOf(S(82, 4, 0), 1, 80)], [{ w: 85, reps: 6 }, { w: 80, reps: 4 }, { w: 80, reps: 3 }]);
});

test('по ходу тренировки: лёгкие — от тяжёлого, между ними таблица по ходу, вес, вписанный руками, не меняется; вес тяжёлого на следующий раз', () => {
  const P = [102.5, 95, 95], no = [false, false, false], at = (sets: SetRec[], fixed = no, body?: number) => topSets(sets, sets.map((s, j) => s.w != null ? s.w : P[j]), fixed, 2.5, body);
  assert.deepEqual(at([S(102.5, null), S(95, null), S(95, null)]).w, [102.5, 95, 95]);
  assert.deepEqual(at([S(102.5, 4, 3), S(95, null), S(95, null)]).w, [102.5, 100, 100], 'тяжёлый с запасом 3 — лёгкие 100');
  assert.deepEqual(at([S(102.5, 3), S(95, null), S(95, null)]).w, [102.5, 90, 90], 'тяжёлый — 3 из 4: лёгкие 90');
  /* между лёгкими: 95 × 6 с запасом 4 → 100, с запасом 1 → 92.5 (таблица «по ходу») */
  const up = at([S(102.5, 4, 1), S(95, 6, 4), S(95, null)]);
  assert.deepEqual([up.w, up.reps, up.why], [[102.5, 95, 100], 6, { i: 1, w: 100, dir: 1 }]);
  assert.deepEqual(at([S(102.5, 4, 1), S(95, 6, 1), S(95, null)]).w, [102.5, 95, 92.5]);
  /* вес лёгкого вписан руками — его и следующих лёгких дневник не меняет */
  assert.deepEqual(topSets([S(102.5, 4, 3), S(97.5, null), S(97.5, null)], [102.5, 97.5, 97.5], [false, true, true], 2.5).w, [102.5, 97.5, 97.5]);
  /* подтягивания, тело 80: лёгкие с весом тела, 4 повтора; отказ в лёгком — легче тела не бывает */
  const pull = topSets([S(84, 4, 1), S(80, 4, 0), S(80, null)], [84, 80, 80], no, 1, 80);
  assert.deepEqual([pull.w, pull.reps, pull.why], [[84, 80, 80], 4, null]);
  /* вес тяжёлого подхода на следующий раз — тем же правилом, что план (cycleNext по тяжёлому подходу) */
  const next = (q?: number, r = 4) => { const x = cycleNext([S(102.5, r, q)], TOP.reps, TOP.aim, 2.5, TOP.reps)!; return [x.w, x.verdict, x.steps, x.marked]; };
  /* запас тяжёлого подхода: 2 и больше — выше (4 — два шага), 1 и не отмечен — тот же, 0 и не все повторы — на 5% ниже */
  assert.deepEqual([next(3), next(4), next(1), next(), next(0), next(undefined, 3)],
    [[105, 'up', 1, true], [107.5, 'up', 2, true], [102.5, 'hold', 0, true], [102.5, 'hold', 0, false], [97.5, 'down', -1, true], [97.5, 'down', -1, true]]);
});

test('план: переход на top set — 86% того же максимума, лёгкие от тяжёлого; дальше вес тяжёлого — по его запасу; назад к прямым — при спаде', () => withDays(3, () => {
  const c = cfg0();
  /* прямые 3 × 4 по 85 с запасом 2: максимум 85 × (1 + 6/30) = 102, шаг 2.45% — top set: 86% — 87.7, до шага — 87.5; лёгкие 87.5 × 4 при запасе 1 → 80 */
  const W1 = log(rec(D1, 'bench', { cyc: '83/4', sets: '85x4@2 85x4@2 85x4@2' }));
  const c1 = Core.planCycle(W1, c, 'bench', D2);
  assert.deepEqual([c1.scheme, c1.switched, c1.w, c1.back, c1.backReps, c1.verdict], ['top', true, 87.5, 80, 6, 'start']);
  assert.deepEqual(item(W1, c, 'bench', D2), { cyc: { pct: 86, reps: 4 }, range: null, w: [87.5, 80, 80] });
  /* следующий раз — по запасу тяжёлого подхода, лёгкие считаются заново */
  const at = (sets: string) => { const W = log(W1[0], rec(D2, 'bench', { cyc: '86/4', sets })); const p = Core.planCycle(W, c, 'bench', D3); return [p.scheme, p.w, p.back, p.verdict]; };
  assert.deepEqual(at('87.5x4@1 80x6@2 80x6@2'), ['top', 87.5, 80, 'hold']);
  assert.deepEqual(at('87.5x4@3 80x6@2 80x6@2'), ['top', 90, 82.5, 'up']);
  assert.deepEqual(at('87.5x4 80x6 80x6'), ['top', 87.5, 80, 'hold'], 'запас не отмечен — как цель 1: вес тот же');
  assert.deepEqual(at('87.5x4@0 80x6@2 80x6@2'), ['top', 82.5, 75, 'down']);
  /* максимум упал больше чем на 5% ниже порога (90.7 < 95): снова прямые подходы, 83% от него — 75 */
  assert.deepEqual(at('80x4@0 70x6@0 70x6@0'), ['straight', 75, null, 'start']);
  /* лёгкий день — как был: доля того же максимума, легче тяжёлого подхода; с 4 декабря 2026 — 79% (3 × 6): 85 / 0.83 = 102.4, 79% — 80.9, до шага — 80 */
  assert.equal(Core.planLight(W1, c, 'bench_light', D2).w, 80);
  /* в записи — 86% × 4: первый подход тяжёлый, остальные лёгкие */
  assert.equal(isTop(Core.makeItem(W1, c, 'bench', 'mon', D2)), true);
}));

test('подтягивания: top set всегда, лёгкие не легче тела — с весом тела повторов столько, сколько выйдет до запаса 2', () => withDays(3, () => {
  const c = cfg0();
  try {
    BODY.kg = 80;
    /* прямые подходы 90 × 4 с запасом 2: максимум 108; 86% — 92.9, шаг 1 кг — 93; лёгкие 86 × 6 */
    const W1 = log(rec(D1, 'pullup', { cyc: '83/4', sets: '90x4@2 90x4@2 90x4@2' }));
    assert.deepEqual(item(W1, c, 'pullup', D2), { cyc: { pct: 86, reps: 4 }, range: null, w: [93, 86, 86] });
    /* тяжёлый 84 × 4 с запасом 1 — вес тот же; лёгкие по расчёту 77 — с весом тела, 4 повтора */
    const W2 = log(W1[0], rec(D2, 'pullup', { cyc: '86/4', sets: '84x4@1 80x4@2 80x4@2' })), p = Core.planCycle(W2, c, 'pullup', D3);
    assert.deepEqual([p.scheme, p.w, p.back, p.backReps], ['top', 84, 80, 4]);
    assert.deepEqual(item(W2, c, 'pullup'), { cyc: { pct: 86, reps: 4 }, range: null, w: [84, 80, 80] });
    /* веса тела нет — самый лёгкий вес подтягиваний в журнале */
    BODY.kg = 0;
    assert.deepEqual(item(W2, c, 'pullup'), { cyc: { pct: 86, reps: 4 }, range: null, w: [84, 80, 80] });
  } finally { BODY.kg = 0; }
}));

test('двойная прогрессия при крупном шаге: жим стоя 3 × 4–6 и лёгкий 3 × 6–8 по каждому подходу; после неё — прямые подходы от того же максимума', () => withDays(3, () => {
  const c = cfg0();
  /* прямые 3 × 4 по 35 с запасом 2: максимум 42, шаг 2.5 кг — 5.95%, больше 5.26%: двойная прогрессия 4–6. Вес — от того же максимума на середину
     диапазона с запасом 2: 42 / (1 + 7/30) = 34.05, до шага вниз — 32.5; лёгкий 6–8 (с 4 декабря 2026, до него 8–10) — 42 / (1 + 9/30) = 32.3 → 30 */
  const W1 = log(rec(D1, 'ohp', { cyc: '83/4', sets: '35x4@2 35x4@2 35x4@2' }));
  assert.deepEqual([Core.planCycle(W1, c, 'ohp', D2).scheme, item(W1, c, 'ohp', D2)], ['dp', { cyc: null, range: [4, 6], w: [32.5, 32.5, 32.5] }]);
  assert.deepEqual(item(W1, c, 'ohp_light', D2), { cyc: null, range: [6, 8], w: [30, 30, 30] });
  /* поправок нет: диапазон задаёт схема дня, а не цель упражнения («Цель: …»), а подходы прошлой схемы — не мерило для двойной прогрессии («Недогруз») */
  const A = Core.adapt(W1, c, 'mon', D2), it = Core.applyAdapt(A, A.off0).items.find(x => x.ex === 'ohp')!;
  assert.deepEqual([A.props.filter(p => p.ex === 'ohp').map(p => p.tag), it.range, it.sets.map(x => x.w)], [[], [4, 6], [32.5, 32.5, 32.5]]);
  /* дальше — двойная прогрессия по каждому подходу: 37.5 × 6, 6, 5 с запасом 2 → 40, 40, 37.5 (сценарий документа) */
  const W2 = log(W1[0], rec(D2, 'ohp', { rng: '4-6', sets: '37.5x6@2 37.5x6@2 37.5x5@2' }));
  assert.deepEqual(item(W2, c, 'ohp'), { cyc: null, range: [4, 6], w: [40, 40, 37.5] });
  /* максимум вырос до 57 (45 × 6 с запасом 2): шаг 4.4% — снова прямые подходы, 83% от 57 — 47.3 → 47.5; лёгкий день — 79% от него (45), а не от своих подходов */
  const W3 = log(W1[0], rec(D2, 'ohp', { rng: '4-6', sets: '45x6@2 45x6@2 45x6@2' }), rec(D2, 'ohp_light', { rng: '6-8', sets: '35x8@2 35x8@2 35x8@2' }));
  assert.deepEqual(item(W3, c, 'ohp'), { cyc: { pct: 83, reps: 4 }, range: null, w: [47.5, 47.5, 47.5] });
  assert.deepEqual(item(W3, c, 'ohp_light'), { cyc: { pct: 79, reps: 6 }, range: null, w: [45, 45, 45] });
  /* изоляция в силовой роли: 3 × 6–8 и 3 × 8–10 (до 4 декабря 2026 — 10–12) */
  const W4 = log(rec(D1, 'barbell_curl', { cyc: '79/6', sets: '30x6@2 30x6@2 30x6@2' }));
  assert.deepEqual([item(W4, c, 'barbell_curl', D2).range, item(W4, c, 'barbell_curl_light', D2).range], [[6, 8], [8, 10]]);
}));

test('после «Силы» и «Гибрида» диапазон тяжёлого дня 4–6 не остаётся: в «Массе» — диапазон по типу, свой диапазон атлета — прежний (ошибка, 27 декабря 2026)', () => withDays(3, () => {
  /* то же упражнение без силовой роли: у базового справочника роль снята (goal), остальные — обычные упражнения, движение цели «Силы» */
  const c = cfg0(), m = cfg0();
  delete m.ex.bench.goal;
  for (const id of ['ohp', 'barbell_curl']) { delete m.ex[id].mode; delete m.ex[id].goal; }
  const rng = (W: Workout[], k: Cfg, ex: string, date = D3) => [item(W, k, ex, date).range, Core.rangeOf(W, k, ex)];
  /* 37.5 × 6, 6, 5 с запасом 2: шаг к максимуму 5.3%, тяжёлый день шёл на 4–6. Под ролью — дальше 4–6, без неё — 6–10; подходы, где вышло
     6 повторов, держат вес, а подход с 5 — на шаг легче: обычное правило двойной прогрессии */
  const S1 = { rng: '4-6', sets: '37.5x6@2 37.5x6@2 37.5x5@2' };
  for (const id of ['bench', 'ohp']) {
    const W = log(rec(D1, id, S1));
    assert.deepEqual([item(W, c, id, D2).range, rng(W, m, id, D2)], [[4, 6], [[6, 10], [6, 10]]], id);
  }
  assert.deepEqual(item(log(rec(D1, 'ohp', S1)), m, 'ohp', D2), { cyc: null, range: [6, 10], w: [37.5, 37.5, 35] });
  /* изоляция: 6–8 тяжёлого дня — снова 8–12 */
  const C1 = log(rec(D1, 'barbell_curl', { rng: '6-8', sets: '30x8@2 30x7@2 30x7@2' }));
  assert.deepEqual([item(C1, c, 'barbell_curl', D2).range, rng(C1, m, 'barbell_curl', D2)], [[6, 8], [[8, 12], [8, 12]]]);
  /* упражнение уже застряло и на 4–6 выросло: по последней записи шаг — 3.9%, но раньше с тем же диапазоном шёл тяжёлый день */
  const up = { rng: '4-6', sets: '50x6@2 50x6@2 50x6@2' };
  assert.deepEqual(rng(log(rec(D1, 'ohp', S1), rec(D2, 'ohp', up)), m, 'ohp'), [[6, 10], [6, 10]]);
  /* свой диапазон атлета остаётся: 4–6 на весе, где силовая роль шла бы по проценту, — и после тяжёлых дней по проценту; другой верх;
     диапазон, вписанный позже прежнего; упражнение, которое целью не бывает */
  assert.deepEqual(rng(log(rec(D1, 'ohp', up)), m, 'ohp'), [[4, 6], [4, 6]]);
  assert.deepEqual(rng(log(rec(D1, 'ohp', { cyc: '83/4', sets: '50x4@2 50x4@2 50x4@2' }), rec(D2, 'ohp', up)), m, 'ohp'), [[4, 6], [4, 6]]);
  assert.deepEqual(rng(log(rec(D1, 'ohp', { rng: '4-10', sets: '37.5x6@2 37.5x6@2 37.5x5@2' })), m, 'ohp', D2), [[4, 10], [4, 10]]);
  assert.deepEqual(rng(log(rec(D1, 'ohp', { rng: '5-8', sets: '37.5x6@2 37.5x6@2' }), rec(D2, 'ohp', up)), m, 'ohp'), [[4, 6], [4, 6]]);
  assert.deepEqual(rng(log(rec(D1, 'barbell_curl', { rng: '6-10', sets: '30x8@2 30x8@2' })), m, 'barbell_curl', D2), [[6, 10], [6, 10]]);
  const row = Object.keys(m.ex).find(id => m.ex[id].pat === 'h_pull' && m.ex[id].mode !== 'cycle')!;
  assert.deepEqual(rng(log(rec(D1, row, { rng: '4-6', sets: '20x6@2 20x6@2' })), m, row, D2), [[4, 6], [4, 6]]);
}));

test('с таблицей дней эталона диапазон прошлой записи остаётся, как у эталона', () => {
  const c = cfg0(); delete c.ex.ohp.mode; delete c.ex.ohp.goal;
  assert.deepEqual(Core.rangeOf(log(rec(D1, 'ohp', { rng: '4-6', sets: '37.5x6@2 37.5x6@2' })), c, 'ohp'), [4, 6]);
});

test('лёгкий день не тяжелее подходов легче тяжёлого дня: разница с тяжёлым подходом в процентах не тает (просьба владельца, 13 декабря 2026)', () => withDays(3, () => {
  const c = cfg0(), day = (k: number) => new Date(Date.UTC(2025, 8, 1 + k)).toISOString().slice(0, 10);
  const doc = (date: string, slot: string, ex: string, cyc: string, sets: string) => Core.fromDoc(date, { date, slot, items: [{ ex, cyc, sets }] });
  /* тяжёлый 120 × 4 с запасом 2, подходы легче 115; лёгкий день 115 × 6 с запасом 3 — запас говорит «выше», 117.5; до 13 декабря граница была шаг ниже
     тяжёлого подхода (122.5 − 2.5 = 120), теперь — подходы легче следующего тяжёлого дня: 122.5 при запасе 1 → по Эпли на 6 с запасом 2 — 112.5 */
  const W = Core.sortW([doc(day(0), 'mon', 'bench', '86/4', '120x4@2 115x6@2 115x6@2'), doc(day(4), 'fri', 'bench_light', '79/6', '115x6@3 115x6@3 115x6@3')]);
  const p = Core.planCycle(W, c, 'bench', day(7)), L = Core.planLight(W, c, 'bench_light', day(11));
  assert.deepEqual([p.w, p.back, L.w, L.verdict, L.held, L.steps], [122.5, 112.5, 112.5, 'up', 'back', -1]);
  assert.equal(lightWhy(L.verdict!, L.rz, L.marked, L.steps, L.held), 'в прошлый раз запас 3 в последнем подходе: вес ниже — лёгкий день не тяжелее подходов легче в тяжёлом дне');
  assert.deepEqual(item(W, c, 'bench_light', day(11)).w, [112.5, 112.5, 112.5]);
  /* граница не мешает — лёгкий день по своему запасу, held нет */
  const W2 = Core.sortW([W[0], doc(day(4), 'fri', 'bench_light', '79/6', '105x6@3 105x6@3 105x6@3')]), L2 = Core.planLight(W2, c, 'bench_light', day(11));
  assert.deepEqual([L2.w, L2.verdict, L2.held, L2.steps, lightWhy(L2.verdict!, L2.rz, L2.marked, L2.steps, L2.held)], [107.5, 'up', null, 1, 'в прошлый раз запас 3 в последнем подходе: плюс шаг']);
  /* подтягивания с подходами легче на весе тела (другие повторы), прямые подходы и таблица дней эталона — шаг ниже тяжёлого дня, как было;
     упёрся в неё при запасе «выше» — «вес тот же», а не «плюс шаг» */
  assert.deepEqual([lightCap({ w: 84, scheme: 'top', back: 80, backReps: 4 }, 1), lightCap({ w: 100, scheme: 'straight', back: null }, 2.5), lightCap({ w: 122.5, scheme: 'top', back: 112.5, backReps: 6 }, 2.5), lightCap(null, 2.5)],
    [{ by: 'heavy', w: 83 }, { by: 'heavy', w: 97.5 }, { by: 'back', w: 112.5 }, null]);
  assert.equal(lightWhy('up', 3, true, 0, 'heavy'), 'в прошлый раз запас 3 в последнем подходе: вес тот же — лёгкий день не тяжелее тяжёлого дня');
  /* выдуманный атлет, у которого всё идёт «хорошо»: тяжёлый подход от 100 кг каждый раз с запасом 2, подходы легче с запасом 2, лёгкий день с запасом 3.
     Обе прибавляют по шагу в неделю; без границы разница оставалась 7.5 кг — при 200 кг лёгкий день был бы 192.5 (3.75%), тяжелее подходов
     легче (190). С границей — 187.5, и лёгкий день ни в одну неделю не тяжелее подходов легче той же недели */
  let L3: Workout[] = [], top = 0, light = 0, back = 0;
  const gap: number[] = [];
  for (let i = 0; top < 200; i++) {
    const pc = Core.planCycle(L3, c, 'bench', day(7 * i));
    top = pc.w ?? 100; back = backOf(S(top, 4, 2), 2.5)!.w;
    L3 = Core.sortW(L3.concat(doc(day(7 * i), 'mon', 'bench', '86/4', top + 'x4@2 ' + back + 'x6@2 ' + back + 'x6@2')));
    light = Core.planLight(L3, c, 'bench_light', day(7 * i + 4)).w!;
    L3 = Core.sortW(L3.concat(doc(day(7 * i + 4), 'fri', 'bench_light', '79/6', [light, light, light].map(w => w + 'x6@3').join(' '))));
    assert.ok(light <= back, 'неделя ' + (i + 1) + ': лёгкий день ' + light + ' тяжелее подходов легче ' + back);
    gap.push(1 - light / top);
  }
  assert.deepEqual([top, back, light, gap.length], [200, 190, 187.5, 41]);
  assert.ok(Math.min(...gap) > 0.05, 'разница с тяжёлым подходом — больше 5% (без границы к 200 кг она сжималась до 3.75%): ' + Math.min(...gap).toFixed(3));
}));
