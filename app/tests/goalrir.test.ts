/* Повторы по плану, запас — замер (просьба владельца, 2 декабря 2026; документ «Методика силы: тяжёлый и лёгкий день»; docs/03, раздел 25.2).
   В тяжёлом, лёгком и среднем дне и в поддержании повторы — задание, больше заданных не делают; запас пишут, какой вышел (cycRir: лишние повторы — в запас,
   не сделал все — 0, не отмечен — расчётный). По ходу тренировки (cycleMove, cycleSets): запас 4 и больше — следующие подходы тяжелее, 2 и 3 — тот же вес,
   1 и 0 — легче, по Эпли на те же повторы с запасом 2, не меньше шага; поддержание — только легче. На следующую тренировку (cycleNext) решает последний
   подход: запас 2 и больше — выше (4 и больше — несколько шагов), 1 — тот же, 0 или не все повторы — на 5% ниже веса плана, но не тяжелее последнего
   подхода. Лёгкий день — так же, от своего веса. Строка под подходами — cycleLive, на экране ui/live.ts (cycLive) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { cycleLive, cycleMove, cycleNext, cycleSets, cycRir } from '../src/core/rules.ts';
import type { BuildOpts, ExDef, ItemDoc, ProgSlots, SetRec, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: Record<string, unknown> };
type Built = ReturnType<typeof Core.buildProgram>;
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const S = (w: number | null, r: number | null, q?: number): SetRec => q == null ? { w, r } : { w, r, q };
const brief = (x: ReturnType<typeof cycleLive>) => x && [x.kind, x.i, x.q, x.next ? [x.next.w, x.next.reps, x.next.verdict] : x.w];
const one = (date: string, slot: string, item: ItemDoc) => Core.fromDoc(date, { date, slot, items: [item] });
function acceptAs(raw: Raw, pr: Built, since: string): Raw {
  const r = plain(raw);
  for (const [id, def] of Object.entries(plain(pr.create))) if (!r.ex[id]) r.ex[id] = def;
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  r.program = Object.assign({ name: pr.name, focus: pr.focus || '', others: pr.others || '', since, made: since, slots }, pr.strength ? { strength: true, lean: true } : {});
  return r;
}
function benchDay<T>(fn: (acc: ReturnType<typeof Core.mergeCfg>, day: (id: string) => string, W: Workout[]) => T): T {
  const raw: Raw = readJson('data/config.json'), W = seedW();
  return withDays(3, () => {
    const opts: BuildOpts = { focus: 'bench', strength: true, budget: 80 };
    const pr = Core.buildProgram(W, Core.mergeCfg(plain(raw)), opts), acc = Core.mergeCfg(acceptAs(raw, pr, '2025-11-12'));
    return fn(acc, (id: string) => Core.SLOTS.find(s => pr.slots[s.id].some(e => e.ex === id))!.id, W);
  });
}

test('силовой день: запас подхода — замер, повторы — задание', () => {
  /* жим лежа, тяжёлый день 3 × 4, расчётный запас 2 (числа выдуманы) */
  assert.equal(cycRir(S(100, 4, 3), 4, 2), 3);
  assert.equal(cycRir(S(100, 4), 4, 2), 2, 'не отмечен — расчётный');
  assert.equal(cycRir(S(100, 3, 2), 4, 2), 0, 'не сделал все повторы — как отказ');
  assert.equal(cycRir(S(100, 6), 4, 2), 4, 'лишние повторы идут в запас');
  assert.equal(cycRir(S(100, 5, 1), 4, 2), 2);
  assert.equal(cycRir(S(100, null, 2), 4, 2), null);
});

test('силовой день: вес следующего подхода по запасу — вверх и вниз', () => {
  /* 100 × 4: запас 4 — по Эпли 126.7, на 4 с запасом 2 — 105.6, вниз до шага: 105; 6 — 111.1 → 110; 3 и 2 — тот же; 1 — 97.2, вверх до шага: 97.5; 0 — 95; 3 из 4 — 92.5 */
  assert.equal(cycleMove(S(100, 4, 4), 4, 2, 2.5), 105);
  assert.equal(cycleMove(S(100, 4, 6), 4, 2, 2.5), 110);
  assert.equal(cycleMove(S(100, 4, 3), 4, 2, 2.5), null);
  assert.equal(cycleMove(S(100, 4, 2), 4, 2, 2.5), null);
  assert.equal(cycleMove(S(100, 4), 4, 2, 2.5), null, 'запас не отмечен — расчётный, вес тот же');
  assert.equal(cycleMove(S(100, 4, 1), 4, 2, 2.5), 97.5);
  assert.equal(cycleMove(S(100, 4, 0), 4, 2, 2.5), 95);
  assert.equal(cycleMove(S(100, 3), 4, 2, 2.5), 92.5);
  assert.equal(cycleMove(S(100, 6), 4, 2, 2.5), 105, 'шесть вместо четырёх — как запас 4');
  /* не меньше шага в обе стороны: 30 × 6 с запасом 4 — 31.6 → 32.5; с запасом 1 — 29.2 → 27.5; шага или веса нет — не меняется */
  assert.equal(cycleMove(S(30, 6, 4), 6, 2, 2.5), 32.5);
  assert.equal(cycleMove(S(30, 6, 1), 6, 2, 2.5), 27.5);
  assert.equal(cycleMove(S(100, 4, 4), 4, 2, 0), null);
  assert.equal(cycleMove(S(null, 4, 4), 4, 2, 2.5), null);
  /* поддержание — по ходу только легче */
  assert.equal(cycleMove(S(100, 4, 4), 4, 2, 2.5, true), null);
  assert.equal(cycleMove(S(100, 4, 1), 4, 2, 2.5, true), 97.5);
  /* веса подходов: записанные остаются, следующие — за последним подходом, который сдвинул вес; исправил запас — снова вес плана */
  const plan = [100, 100, 100];
  assert.deepEqual(cycleSets([S(100, 4, 4), S(100, null), S(100, null)], plan, 4, 2, 2.5), { w: [100, 105, 105], why: { i: 0, w: 105, dir: 1 } });
  assert.deepEqual(cycleSets([S(100, 4, 1), S(100, null), S(100, null)], plan, 4, 2, 2.5), { w: [100, 97.5, 97.5], why: { i: 0, w: 97.5, dir: -1 } });
  assert.deepEqual(cycleSets([S(100, 4, 2), S(105, null), S(105, null)], plan, 4, 2, 2.5), { w: [100, 100, 100], why: null });
  assert.deepEqual(cycleSets([S(100, 4, 3), S(100, null), S(100, null)], plan, 4, 2, 2.5), { w: [100, 100, 100], why: null });
  assert.deepEqual(cycleSets([S(100, 4, 4), S(105, 4, 1), S(105, null)], plan, 4, 2, 2.5), { w: [100, 105, 102.5], why: { i: 1, w: 102.5, dir: -1 } }, 'вверх, потом вниз');
  assert.deepEqual(cycleSets([S(100, 4, 4), S(105, 4, 2), S(105, null)], plan, 4, 2, 2.5), { w: [100, 105, 105], why: { i: 0, w: 105, dir: 1 } });
  assert.deepEqual(cycleSets([S(100, 4, 4), S(100, null), S(100, null)], plan, 4, 2, 2.5, true), { w: [100, 100, 100], why: null }, 'поддержание');
  assert.deepEqual(cycleSets([S(100, 4, 0), S(100, null), S(100, null)], plan, 4, 2, 2.5, true), { w: [100, 95, 95], why: { i: 0, w: 95, dir: -1 } });
});

test('силовой день: вес следующего раза решает последний подход', () => {
  const N = (sets: SetRec[], reps = 4, r0: number | null = 4, skip?: boolean) => { const x = cycleNext(sets, reps, 2, 2.5, r0, skip); return x && [x.w, x.reps, x.verdict, x.rz, x.marked]; };
  assert.deepEqual(N([S(100, 4, 2), S(100, 4, 2), S(100, 4, 2)]), [102.5, 4, 'up', 2, true]);
  assert.deepEqual(N([S(100, 4, 2), S(100, 4, 2), S(100, 4, 3)]), [102.5, 4, 'up', 3, true]);
  assert.deepEqual(N([S(100, 4), S(100, 4), S(100, 4)]), [102.5, 4, 'up', 2, false]);
  assert.deepEqual(N([S(100, 4, 2), S(100, 4, 2), S(100, 4, 1)]), [100, 4, 'hold', 1, true]);
  /* вниз — на 5% от веса плана (первого подхода), но не тяжелее последнего: снижение по ходу и на неделю не складываются */
  assert.deepEqual(N([S(100, 4, 2), S(100, 4, 2), S(100, 4, 0)]), [95, 4, 'down', 0, true]);
  assert.deepEqual(N([S(100, 4, 2), S(100, 4, 2), S(100, 3)]), [95, 4, 'down', 0, true]);
  assert.deepEqual(N([S(100, 4, 0), S(95, 4, 1), S(92.5, 4, 0)]), [92.5, 4, 'down', 0, true]);
  /* вес менялся по ходу — от веса последнего подхода */
  assert.deepEqual(N([S(100, 4, 1), S(97.5, 4, 2), S(97.5, 4, 2)]), [100, 4, 'up', 2, true]);
  assert.deepEqual(N([S(100, 4, 4), S(105, 4, 2), S(105, 4, 2)]), [107.5, 4, 'up', 2, true]);
  assert.deepEqual(N([S(100, 4, 4), S(105, 4, 1), S(102.5, 4, 1)]), [102.5, 4, 'hold', 1, true]);
  /* запас 4 и больше — несколько шагов, не больше 10% */
  assert.deepEqual(N([S(100, 4, 3), S(100, 4, 3), S(100, 4, 6)]), [110, 4, 'up', 6, true]);
  /* шаг больше 5% веса — сначала повторы; не все повторы на 3 × 7 — назад на повтор тем же весом */
  assert.deepEqual(N([S(30, 6, 2), S(30, 6, 2), S(30, 6, 2)], 6, 6), [30, 7, 'reps', 2, true]);
  assert.deepEqual(N([S(30, 7, 2), S(30, 7, 2), S(30, 6)], 7, 6), [30, 6, 'back', 0, true]);
  /* лёгкий день: только вес, без прибавки повторами */
  assert.deepEqual(N([S(30, 8, 2), S(30, 8, 2), S(30, 8, 2)], 8, null), [32.5, 8, 'up', 2, true]);
  /* упражнение не сделано — вниз; веса нет — сказать нечего */
  assert.deepEqual(N([S(100, null), S(100, null), S(100, null)], 4, 4, true), [95, 4, 'down', 0, false]);
  assert.equal(N([S(null, 4, 2), S(null, 4, 2)]), null);
});

test('силовой день: строка по ходу подходов', () => {
  const H = { r0: 4 };
  /* после подхода: тяжелее, легче, отметь запас или ничего */
  assert.deepEqual(brief(cycleLive([S(100, 4, 4), S(100, null), S(100, null)], 4, 2, 2.5, H)), ['up', 0, 4, 105]);
  assert.deepEqual(brief(cycleLive([S(100, 4, 1), S(100, null), S(100, null)], 4, 2, 2.5, H)), ['down', 0, 1, 97.5]);
  assert.deepEqual(brief(cycleLive([S(100, 3), S(100, null), S(100, null)], 4, 2, 2.5, H)), ['down', 0, 0, 92.5]);
  assert.deepEqual(brief(cycleLive([S(100, 4), S(100, null), S(100, null)], 4, 2, 2.5, H)), ['mark', 0, null, null]);
  assert.equal(cycleLive([S(100, 4, 2), S(100, null), S(100, null)], 4, 2, 2.5, H), null);
  assert.equal(cycleLive([S(100, 4, 3), S(100, null), S(100, null)], 4, 2, 2.5, H), null);
  assert.equal(cycleLive([S(100, null), S(100, null), S(100, null)], 4, 2, 2.5, H), null);
  /* вверх, потом вниз: решает последний подход, который сдвинул вес */
  assert.deepEqual(brief(cycleLive([S(100, 4, 4), S(105, 4, 1), S(105, null)], 4, 2, 2.5, H)), ['down', 1, 1, 102.5]);
  assert.deepEqual(brief(cycleLive([S(100, 4, 4), S(105, 4, 2), S(105, null)], 4, 2, 2.5, H)), ['up', 0, 4, 105]);
  /* поддержание: по ходу только легче, вес следующего раза не считается */
  assert.equal(cycleLive([S(100, 4, 4), S(100, null), S(100, null)], 4, 2, 2.5, null, true), null);
  assert.deepEqual(brief(cycleLive([S(100, 4, 0), S(100, null), S(100, null)], 4, 2, 2.5, null, true)), ['down', 0, 0, 95]);
  assert.equal(cycleLive([S(100, 4, 2), S(100, 4, 2), S(100, 4, 2)], 4, 2, 2.5, null, true), null);
  /* записан последний — вес следующего раза */
  assert.deepEqual(brief(cycleLive([S(100, 4, 2), S(100, 4, 2), S(100, 4, 2)], 4, 2, 2.5, H)), ['end', 2, 2, [102.5, 4, 'up']]);
  assert.deepEqual(brief(cycleLive([S(100, 4, 2), S(100, 4, 2), S(100, 4, 1)], 4, 2, 2.5, H)), ['end', 2, 1, [100, 4, 'hold']]);
  assert.deepEqual(brief(cycleLive([S(100, 4, 2), S(100, 4, 0), S(95, 3)], 4, 2, 2.5, H)), ['end', 2, 0, [95, 4, 'down']]);
  assert.deepEqual(brief(cycleLive([S(100, 4, 2), S(100, 4, 2), S(100, 4, 2)], 8, 2, 2.5, { r0: null })), ['end', 2, 0, [95, 8, 'down']], 'лёгкий день: 4 из 8 — вниз');
  assert.equal(cycleLive([S(null, 4, 2), S(null, 4, 2), S(null, 4, 2)], 4, 2, 2.5, H), null, 'веса нет — и веса следующего раза нет');
});

test('силовой день: вес следующего раза в строке — тот же, что даст план', () => benchDay((acc, day, W) => {
  /* 60 кг: максимум 70–80 кг, шаг 2.5 кг — больше 2.5% от него, тяжёлый день — прямые подходы 3 × 4 (с 2 декабря 2026 при шаге меньше — top set, topset.test.ts) */
  const sl = day('bench'), step = +acc.ex.bench.round! || 2.5;
  const cases: [string, [number, number, string]][] = [
    ['60x4@2 60x4@2 60x4@2', [62.5, 4, 'up']], ['60x4@2 60x4@1 60x4@1', [60, 4, 'hold']], ['60x4@2 60x4@1 60x4@0', [57.5, 4, 'down']],
    ['60x4@3 60x4@3 60x4@6', [65, 4, 'up']], ['60x4 60x4 60x4', [62.5, 4, 'up']], ['60x4@2 60x4@2 60x3', [57.5, 4, 'down']],
    /* вес менялся по ходу: решает последний подход */
    ['60x4@1 57.5x4@2 57.5x4@2', [60, 4, 'up']], ['60x4@4 62.5x4@2 62.5x4@2', [65, 4, 'up']], ['60x4@4 62.5x3 57.5x4@1', [57.5, 4, 'hold']],
    ['60x3 55x4@2 55x4@2', [57.5, 4, 'up']], ['60x4@0 57.5x4@1 55x4@0', [55, 4, 'down']]];
  for (const [sets, want] of cases) {
    const rec = one('2025-11-12', sl, { ex: 'bench', cyc: '83/4', sets }), W1 = Core.sortW(W.concat(rec));
    const c = Core.planCycle(W1, acc, 'bench', '2025-11-17'), x = cycleLive(rec.items[0].sets, 4, 2, step, { r0: 4 })!;
    assert.deepEqual([c.scheme, c.w, c.reps, c.verdict], ['straight', ...want], sets);
    assert.deepEqual([x.next!.w, x.next!.reps, x.next!.verdict], want, sets + ': строка');
  }
}));

test('лёгкий день: строка и план — от своего последнего подхода той же таблицей', () => benchDay((acc, day, W) => {
  const W1 = Core.sortW(W.concat(one('2025-11-12', day('bench'), { ex: 'bench', cyc: '83/4', sets: '100x4@2 100x4@2 100x4@2' })));
  const L0 = Core.planLight(W1, acc, 'bench_light', null), tm = +L0.tm!.toFixed(2);
  assert.deepEqual([L0.w, L0.steps, L0.verdict], [90, 0, null], 'первый раз — 75% от расчётного максимума');
  const cases: [string, [number, number, string]][] = [
    ['90x8@2 90x8@2 90x8@2', [92.5, 1, 'up']], ['90x8@2 90x8@2 90x8@1', [90, 0, 'hold']], ['90x8@2 90x7@2 90x6@2', [85, -1, 'down']],
    ['90x8@4 95x8@2 95x8@2', [97.5, 1, 'up']], ['90x8@1 87.5x8@2 87.5x8@2', [90, 1, 'up']]];
  for (const [sets, want] of cases) {
    const rec = one('2025-11-13', day('bench_light'), { ex: 'bench_light', cyc: '75/8', sets, tm });
    const L = Core.planLight(Core.sortW(W1.concat(rec)), acc, 'bench_light', null), x = cycleLive(rec.items[0].sets, 8, 2, 2.5, { r0: null })!;
    assert.deepEqual([L.w, L.steps, L.verdict], want, sets);
    assert.deepEqual([x.next!.w, x.next!.verdict], [want[0], want[2]], sets + ': строка');
  }
}));
