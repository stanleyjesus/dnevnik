/* Что задано в дне силовой роли (вопрос и выбор владельца, 1 декабря 2026; docs/03, раздел 25.2): то же правило, что у двойной прогрессии — вес один,
   каждый подход до запаса около 2, повторов не больше заданных, дошёл до запаса раньше — повторов меньше. rules.ts, heavyVerdict и cycleLive; на экране —
   ui/live.ts (cycLive). Подход заметно легче задуманного (запас на 2 больше расчётного) — следующие тяжелее (cycleUp, cycleSets), вниз вес по ходу не идёт.
   Вес тяжёлого дня на следующую неделю решают подходы с самым тяжёлым весом: все на заданные повторы — по запасу последнего, как раньше; первый на заданные,
   следующие короче — тот же вес; уже первый короче, отказ где-либо — вниз. Лёгкий день — на шаг ниже, когда уже первый подход короче или в последнем запас 0 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { cycleLive, cycleSets, cycleUp, heavyVerdict } from '../src/core/rules.ts';
import type { BuildOpts, ExDef, ItemDoc, ProgSlots, SetRec, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: Record<string, unknown> };
type Built = ReturnType<typeof Core.buildProgram>;
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const S = (w: number | null, r: number | null, q?: number): SetRec => q == null ? { w, r } : { w, r, q };
const brief = (x: ReturnType<typeof cycleLive>) => x && [x.kind, x.i, x.q, x.next ? [x.next.w, x.next.reps, x.next.verdict] : null];
const one = (date: string, slot: string, item: ItemDoc) => Core.fromDoc(date, { date, slot, items: [item] });
function acceptAs(raw: Raw, pr: Built, since: string): Raw {
  const r = plain(raw);
  for (const [id, def] of Object.entries(plain(pr.create))) if (!r.ex[id]) r.ex[id] = def;
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  r.program = Object.assign({ name: pr.name, focus: pr.focus || '', others: pr.others || '', since, made: since, slots }, pr.strength ? { strength: true, lean: true } : {});
  return r;
}

test('силовой день: что решают подходы — подход до запаса, следующие короче — норма', () => {
  /* бицепс со штангой, тяжёлый день изоляции 3 × 6, запас 2 (числа выдуманы) */
  const v = (sets: SetRec[], skip?: boolean) => { const x = heavyVerdict(sets, 6, skip); return [x.verdict, x.closed, x.first, x.hard, x.rz]; };
  /* все подходы по 6: по запасу последнего — 2 и больше или не отмечен — выше, 1 — тот же */
  assert.deepEqual(v([S(60, 6, 3), S(60, 6, 2), S(60, 6, 2)]), ['up', true, true, false, 2]);
  assert.deepEqual(v([S(60, 6), S(60, 6), S(60, 6)]), ['up', true, true, false, null]);
  assert.deepEqual(v([S(60, 6, 3), S(60, 6, 2), S(60, 6, 1)]), ['hold', true, true, false, 1]);
  /* пример владельца: 6, 5, 4 с запасом 2 — первый на все повторы, следующие короче: вес тот же */
  assert.deepEqual(v([S(60, 6, 2), S(60, 5, 2), S(60, 4, 2)]), ['hold', false, true, false, 2]);
  /* уже первый короче — вес велик: вниз; отказ где-либо — вниз; упражнение не сделано — вниз, как раньше */
  assert.deepEqual(v([S(60, 5, 2), S(60, 5, 2), S(60, 4, 2)]), ['down', false, false, false, 2]);
  assert.deepEqual(v([S(60, 6, 2), S(60, 6, 0), S(60, 5, 2)]), ['down', false, true, true, 2]);
  assert.deepEqual(v([S(60, 6, 2), S(60, 6, 2), S(60, 6, 2)], true), ['down', false, false, false, 2]);
  assert.deepEqual(v([]), ['down', false, false, false, null]);
  /* вес стал тяжелее по ходу: решают подходы с самым тяжёлым весом — первый из них короче шести — вниз, оба по 6 — по запасу последнего */
  assert.deepEqual(v([S(60, 6, 4), S(62.5, 5, 2), S(62.5, 4, 2)]), ['down', false, false, false, 2]);
  assert.deepEqual(v([S(60, 6, 4), S(62.5, 6, 2), S(62.5, 5, 2)]), ['hold', false, true, false, 2]);
  assert.deepEqual(v([S(60, 6, 4), S(62.5, 6, 2), S(62.5, 6, 2)]), ['up', true, true, false, 2]);
});

test('силовой день: подход заметно легче задуманного — следующие тяжелее', () => {
  /* 60 × 6 с запасом 4: по Эпли 80, на 6 с запасом 2 — 63.2, вниз до шага: 62.5; с запасом 3 — вес тот же */
  assert.equal(cycleUp(S(60, 6, 4), 6, 2, 2.5), 62.5);
  assert.equal(cycleUp(S(60, 6, 3), 6, 2, 2.5), null);
  assert.equal(cycleUp(S(60, 6, 2), 6, 2, 2.5), null);
  assert.equal(cycleUp(S(60, 5, 4), 6, 2, 2.5), null);
  /* повторов больше заданных: 8 без запаса — как 6 с запасом 4 */
  assert.equal(cycleUp(S(60, 8), 6, 2, 2.5), 62.5);
  /* не меньше чем на шаг: 100 × 4 с запасом 4 — 105.6 → 105; 30 × 6 с запасом 4 — 31.6 → шаг, 32.5; шага нет — не меняется */
  assert.equal(cycleUp(S(100, 4, 4), 4, 2, 2.5), 105);
  assert.equal(cycleUp(S(30, 6, 4), 6, 2, 2.5), 32.5);
  assert.equal(cycleUp(S(60, 6, 4), 6, 2, 0), null);
  /* веса подходов: записанные остаются, следующие — тяжелее; исправил запас — снова вес плана; вниз вес не идёт */
  const plan = [60, 60, 60];
  assert.deepEqual(cycleSets([S(60, 6, 4), S(60, null), S(60, null)], plan, 6, 2, 2.5), { w: [60, 62.5, 62.5], why: { i: 0, w: 62.5 } });
  assert.deepEqual(cycleSets([S(60, 6, 2), S(62.5, null), S(62.5, null)], plan, 6, 2, 2.5), { w: [60, 60, 60], why: null });
  assert.deepEqual(cycleSets([S(60, 6, 4), S(62.5, 6, 1), S(62.5, null)], plan, 6, 2, 2.5), { w: [60, 62.5, 62.5], why: { i: 0, w: 62.5 } });
  assert.deepEqual(cycleSets([S(60, 6, 0), S(60, null), S(60, null)], plan, 6, 2, 2.5), { w: [60, 60, 60], why: null });
});

test('силовой день: строка по ходу подходов', () => {
  const H = { r0: 6 };
  /* подход ушёл ближе к отказу, чем задано, а подходы ещё есть: следующий остановить раньше */
  assert.deepEqual(brief(cycleLive([S(60, 6, 2), S(60, 6, 1), S(60, null)], 6, 2, 2.5, H)), ['low', 1, 1, null]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 0), S(60, null), S(60, null)], 6, 2, 2.5, H)), ['low', 0, 0, null]);
  /* остановился на запасе 2 раньше шести, запас не отмечен, ничего не записано — сказать нечего */
  assert.equal(cycleLive([S(60, 6, 2), S(60, 5, 2), S(60, null)], 6, 2, 2.5, H), null);
  assert.equal(cycleLive([S(60, 6), S(60, null), S(60, null)], 6, 2, 2.5, H), null);
  assert.equal(cycleLive([S(60, null), S(60, null), S(60, null)], 6, 2, 2.5, H), null);
  /* записан последний — у тяжёлого дня вес следующего раза */
  assert.deepEqual(brief(cycleLive([S(60, 6, 2), S(60, 5, 2), S(60, 4, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [60, 6, 'hold']]);
  assert.deepEqual(brief(cycleLive([S(60, 5, 2), S(60, 5, 2), S(60, 4, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [57.5, 6, 'down']]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 3), S(60, 6, 2), S(60, 6, 1)], 6, 2, 2.5, H)), ['end', 2, 1, [60, 6, 'hold']]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 3), S(60, 6, 2), S(60, 6, 0)], 6, 2, 2.5, H)), ['end', 2, 0, [57.5, 6, 'down']]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 3), S(60, 6, 2), S(60, 6, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [62.5, 6, 'up']]);
  assert.deepEqual(brief(cycleLive([S(60, 6), S(60, 6), S(60, 6)], 6, 2, 2.5, H)), ['end', 2, null, [62.5, 6, 'up']]);
  /* запас 5 — несколько шагов; шаг больше 5% веса — сначала повторы, а первый подход короче на 3 × 7 — назад на повтор тем же весом */
  assert.deepEqual(brief(cycleLive([S(100, 4, 6), S(100, 4, 6), S(100, 4, 5)], 4, 2, 2.5, { r0: 4 })), ['end', 2, 5, [107.5, 4, 'up']]);
  assert.deepEqual(brief(cycleLive([S(30, 6, 2), S(30, 6, 2), S(30, 6, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [30, 7, 'reps']]);
  assert.deepEqual(brief(cycleLive([S(30, 6, 2), S(30, 6, 2), S(30, 5, 2)], 7, 2, 2.5, H)), ['end', 2, 2, [30, 6, 'back']]);
  /* подход заметно легче: дальше тяжелее; запас ниже заданного в последнем записанном — главнее */
  assert.deepEqual(brief(cycleLive([S(60, 6, 4), S(62.5, null), S(62.5, null)], 6, 2, 2.5, H)), ['up', 0, 4, null]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 4), S(62.5, 6, 2), S(62.5, null)], 6, 2, 2.5, H)), ['up', 0, 4, null]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 4), S(62.5, 6, 1), S(62.5, null)], 6, 2, 2.5, H)), ['low', 1, 1, null]);
  assert.equal(cycleLive([S(60, 6, 4), S(60, null), S(60, null)], 6, 2, 0, null), null, 'поддержание — одним весом');
  assert.deepEqual(brief(cycleLive([S(60, 6, 4), S(62.5, 6, 2), S(62.5, 6, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [65, 6, 'up']]);
  assert.deepEqual(brief(cycleLive([S(60, 6, 4), S(62.5, 5, 2), S(62.5, 5, 2)], 6, 2, 2.5, H)), ['end', 2, 2, [60, 6, 'down']], 'вниз после прибавки — на шаг');
  /* лёгкий день и поддержание: вес следующего раза в строке не пишется — он зависит и от прошлых раз */
  assert.deepEqual(brief(cycleLive([S(75, 8, 1), S(75, null), S(75, null)], 8, 2, 2.5, null)), ['low', 0, 1, null]);
  assert.equal(cycleLive([S(75, 8, 2), S(75, 7, 2), S(75, 6, 1)], 8, 2, 2.5, null), null);
  /* веса нет — и веса следующего раза нет */
  assert.equal(cycleLive([S(null, 6, 2), S(null, 6, 2), S(null, 6, 2)], 6, 2, 2.5, H), null);
});

test('силовой день: вес следующего раза в строке — тот же, что даст план', () => {
  const raw: Raw = readJson('data/config.json'), W = seedW();
  withDays(3, () => {
    const opts: BuildOpts = { focus: 'bench', strength: true, budget: 80 };
    const pr = Core.buildProgram(W, Core.mergeCfg(plain(raw)), opts), acc = Core.mergeCfg(acceptAs(raw, pr, '2025-11-12'));
    const sl = Core.SLOTS.find(s => pr.slots[s.id].some(e => e.ex === 'bench'))!.id, step = +acc.ex.bench.round! || 2.5;
    const cases: [string, [number, number, string]][] = [
      ['100x4@2 100x4@2 100x4@2', [102.5, 4, 'up']], ['100x4@2 100x4@1 100x4@1', [100, 4, 'hold']], ['100x4@2 100x4@1 100x4@0', [95, 4, 'down']],
      ['100x4@3 100x4@3 100x4@6', [110, 4, 'up']], ['100x4 100x4 100x4', [102.5, 4, 'up']], ['100x4@2 100x4@0 100x4@2', [95, 4, 'down']],
      /* подход до запаса: следующие короче — вес тот же; уже первый короче — вниз */
      ['100x4@2 100x3@2 100x2@2', [100, 4, 'hold']], ['100x4@3 100x4@2 100x3@2', [100, 4, 'hold']], ['100x3@2 100x3@2 100x2@2', [95, 4, 'down']],
      ['100x4@1 100x3@0 100x3@0', [95, 4, 'down']],
      /* вес стал тяжелее по ходу: решают подходы с самым тяжёлым весом */
      ['100x4@4 105x4@2 105x4@2', [107.5, 4, 'up']], ['100x4@4 105x4@2 105x3@2', [105, 4, 'hold']],
      /* вниз после прибавки по ходу — на один шаг: 100 было легко, 105 тяжело */
      ['100x4@4 105x3@2 105x3@2', [102.5, 4, 'down']], ['100x4@4 105x4@0 105x3@2', [102.5, 4, 'down']]];
    for (const [sets, want] of cases) {
      const rec = one('2025-11-12', sl, { ex: 'bench', cyc: '83/4', sets }), W1 = Core.sortW(W.concat(rec));
      const c = Core.planCycle(W1, acc, 'bench', '2025-11-17'), x = cycleLive(rec.items[0].sets, 4, 2, step, { r0: 4 })!;
      assert.deepEqual([c.w, c.reps, c.verdict], want, sets);
      assert.deepEqual([x.next!.w, x.next!.reps, x.next!.verdict], want, sets + ': строка');
    }
  });
});

test('лёгкий день: следующие подходы короче — не «не закрыты»; уже первый короче или запас 0 — на шаг ниже', () => {
  const raw: Raw = readJson('data/config.json'), W = seedW();
  withDays(3, () => {
    const opts: BuildOpts = { focus: 'bench', strength: true, budget: 80 };
    const pr = Core.buildProgram(W, Core.mergeCfg(plain(raw)), opts), acc = Core.mergeCfg(acceptAs(raw, pr, '2025-11-12'));
    const day = (id: string) => Core.SLOTS.find(s => pr.slots[s.id].some(e => e.ex === id))!.id;
    const W1 = Core.sortW(W.concat(one('2025-11-12', day('bench'), { ex: 'bench', cyc: '83/4', sets: '100x4@2 100x4@2 100x4@2' })));
    const L0 = Core.planLight(W1, acc, 'bench_light', null), tm = +L0.tm!.toFixed(2);
    assert.deepEqual([L0.w, L0.steps], [90, 0], '75% от 120.5 — 90 кг');
    const light = (sets: string) => { const L = Core.planLight(Core.sortW(W1.concat(one('2025-11-13', day('bench_light'), { ex: 'bench_light', cyc: '75/8', sets, tm }))), acc, 'bench_light', null); return [L.w, L.steps, L.move]; };
    assert.deepEqual(light('90x8@2 90x7@2 90x6@2'), [90, 0, 0], '8, 7, 6 с запасом 2 — вес тот же');
    assert.deepEqual(light('90x7@2 90x6@2 90x6@2'), [87.5, -1, -1], 'уже первый короче — на шаг ниже');
    assert.deepEqual(light('90x8@2 90x8@2 90x8@0'), [87.5, -1, -1], 'запас 0 в последнем — на шаг ниже');
  });
});
