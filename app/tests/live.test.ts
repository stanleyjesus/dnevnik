/* Вес по ходу тренировки (просьба владельца, 28 ноября 2026; docs/03, раздел 25): rules.ts, LIVE, liveOf, liveSets; на экране — ui/live.ts.
   Подход на нижней границе диапазона или ниже (с поправкой на запас) — следующим подходам вес легче по Эпли, на повтор выше нижней границы;
   легче верха на 2 повтора и больше — тяжелее, на середину диапазона; вес, вписанный атлетом, и записанные подходы не меняются */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { LIVE, liveBlank, liveOf, liveSets, RIR_BAND, rirBand, rirOf, rirOver } from '../src/core/rules.ts';
import type { SetRec, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const S = (w: number | null, r: number | null, q?: number): SetRec => q == null ? { w, r } : { w, r, q };

test('вес по ходу тренировки: что подход говорит следующим', () => {
  assert.deepEqual(LIVE, { buf: 1, high: 2 });
  /* пример владельца: 8–12, запас по методике 1. 40 × 8 с запасом 1 — нижняя граница: по Эпли 52 кг, на 9 повторов с запасом 1 — 39, вниз до шага 37.5 */
  assert.deepEqual(liveOf(S(40, 8, 1), [8, 12], 1, 2.5), { w: 37.5, dir: -1 });
  /* с запасом 0 это как 7 повторов: тоже легче; запас не отмечен — как по методике, то же, что с запасом 1 */
  assert.deepEqual(liveOf(S(40, 8, 0), [8, 12], 1, 2.5), { w: 37.5, dir: -1 });
  assert.deepEqual(liveOf(S(40, 8), [8, 12], 1, 2.5), { w: 37.5, dir: -1 });
  /* 6 повторов в отказ — по Эпли 48 кг, на 9 с запасом 1 — 36, вниз до шага 35 */
  assert.deepEqual(liveOf(S(40, 6, 0), [8, 12], 1, 2.5), { w: 35, dir: -1 });
  /* 9 повторов с запасом 1 — в диапазоне: ничего не меняется */
  assert.equal(liveOf(S(40, 9, 1), [8, 12], 1, 2.5), null);
  /* запас диапазоном (просьба владельца, 3 декабря 2026; rules.ts, RIR_BAND): запас 1–2 — в цели, повторы как есть. 8 с запасом 2 — нижняя граница:
     легче, по Эпли от 8 + 2 = 10 повторов — 53.3 кг, на 9 с запасом 1 — 40, но не меньше чем на шаг: 37.5 (до 3 декабря 2026 это было как 9 с запасом 1 — без поправки);
     9 с запасом 2 — в диапазоне; 8 с запасом 3 — вне диапазона, как раньше: как 10, ничего не меняется */
  assert.deepEqual(liveOf(S(40, 8, 2), [8, 12], 1, 2.5), { w: 37.5, dir: -1 });
  assert.equal(liveOf(S(40, 9, 2), [8, 12], 1, 2.5), null);
  assert.equal(liveOf(S(40, 8, 3), [8, 12], 1, 2.5), null);
  /* со свободным весом запас 2–3: 80 × 7 с запасом 3 — в цели, в 6–10 ничего не меняется; 80 × 6 с запасом 3 — нижняя граница, легче */
  assert.equal(liveOf(S(80, 7, 3), [6, 10], 2, 2.5), null);
  assert.equal(liveOf(S(80, 6, 3), [6, 10], 2, 2.5)!.dir, -1);
  /* легче верха на 2: 13 с запасом 2 — в цели, как 13: не тяжелее; 13 с запасом 3 — как 15: тяжелее */
  assert.equal(liveOf(S(20, 13, 2), [8, 12], 1, 2.5), null);
  assert.equal(liveOf(S(20, 13, 3), [8, 12], 1, 2.5)!.dir, 1);
  /* со свободным весом запас по методике 2: 80 × 6 с запасом 1 в 6–10 — это как 5; на 7 с запасом 2 — 75.9, вниз до 75 */
  assert.deepEqual(liveOf(S(80, 6, 1), [6, 10], 2, 2.5), { w: 75, dir: -1 });
  /* легче верха на 2 и больше: 20 × 14 с запасом 1 — на середину диапазона (10 с запасом 1) по Эпли 21.95, вниз до шага 20 — но не меньше чем на шаг вверх */
  assert.deepEqual(liveOf(S(20, 14, 1), [8, 12], 1, 2.5), { w: 22.5, dir: 1 });
  assert.deepEqual(liveOf(S(20, 25, 1), [8, 12], 1, 2.5), { w: 25, dir: 1 });
  assert.equal(liveOf(S(20, 13, 1), [8, 12], 1, 2.5), null);
  /* нечем считать: нет повторов, нет веса, вес не больше шага */
  assert.equal(liveOf(S(40, null), [8, 12], 1, 2.5), null);
  assert.equal(liveOf(S(null, 6), [8, 12], 1, 2.5), null);
  assert.equal(liveOf(S(2.5, 5, 0), [8, 12], 1, 2.5), null);
});

test('запас диапазоном: в диапазоне — в цели, вне его — как раньше', () => {
  /* просьба владельца, 3 декабря 2026 (docs/03, раздел 25.4): запас по методике 1 — «1–2», 2 — «2–3» */
  assert.equal(RIR_BAND, 1);
  assert.deepEqual([rirBand(1), rirBand(2)], ['1–2', '2–3']);
  /* в диапазоне — 0; вне его — как раньше, от запаса по методике: 3 при «1–2» — плюс 2 */
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(q => rirOver(q, 1)), [-1, 0, 0, 2, 3, 4]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(q => rirOver(q, 2)), [-2, -1, 0, 0, 2, 3]);
});

test('вес по ходу тренировки: веса подходов упражнения', () => {
  const R: [number, number] = [8, 12], no = [false, false, false];
  /* подход 1 на нижней границе — подходам 2 и 3 вес легче */
  assert.deepEqual(liveSets([S(40, 8, 1), S(40, null), S(40, null)], [40, 40, 40], no, R, 1, 2.5), { w: [40, 37.5, 37.5], why: { i: 0, w: 37.5, dir: -1 } });
  /* подход 2 тем весом в диапазоне — поправка остаётся, третий тоже легче */
  assert.deepEqual(liveSets([S(40, 8, 1), S(37.5, 10, 1), S(37.5, null)], [40, 40, 40], no, R, 1, 2.5), { w: [40, 37.5, 37.5], why: { i: 0, w: 37.5, dir: -1 } });
  /* подход 2 опять на нижней границе — третий ещё легче, причина — подход 2 */
  assert.deepEqual(liveSets([S(40, 8, 1), S(37.5, 7, 1), S(37.5, null)], [40, 40, 40], no, R, 1, 2.5), { w: [40, 37.5, 35], why: { i: 1, w: 35, dir: -1 } });
  /* вес подхода 3 вписал атлет — не трогаем */
  assert.deepEqual(liveSets([S(40, 8, 1), S(40, null), S(42.5, null)], [40, 40, 40], [false, false, true], R, 1, 2.5).w, [40, 37.5, 42.5]);
  /* подход исправлен на 10 повторов — веса возвращаются к плану, строки нет */
  assert.deepEqual(liveSets([S(40, 10, 1), S(37.5, null), S(37.5, null)], [40, 40, 40], no, R, 1, 2.5), { w: [40, 40, 40], why: null });
  /* план уже легче поправки (веса по подходам убывают) — вес не меняется и строки нет */
  assert.deepEqual(liveSets([S(40, 8, 1), S(37.5, null), S(35, null)], [40, 37.5, 35], no, R, 1, 2.5), { w: [40, 37.5, 35], why: null });
  /* подход легче верха — следующим вес тяжелее, но не легче плана */
  assert.deepEqual(liveSets([S(20, 15, 1), S(20, null), S(25, null)], [20, 20, 25], no, R, 1, 2.5), { w: [20, 22.5, 25], why: { i: 0, w: 22.5, dir: 1 } });
  /* веса в плане нет: подход 1 атлет взвесил сам, следующие получают его вес, а после поправки — её */
  assert.deepEqual(liveSets([S(40, 10, 1), S(null, null), S(null, null)], [null, null, null], [true, false, false], R, 1, 2.5), { w: [40, 40, 40], why: null });
  assert.deepEqual(liveSets([S(40, 8, 1), S(null, null), S(null, null)], [null, null, null], [true, false, false], R, 1, 2.5), { w: [40, 37.5, 37.5], why: { i: 0, w: 37.5, dir: -1 } });
  /* вес вписан после повторов и запаса (ошибка, найдена владельцем 6 декабря 2026: экран не пересчитывал веса после ввода веса — ui/live.ts, liveApply;
     здесь — что даёт расчёт, когда его зовут): до веса следующим нечего брать, с весом — его */
  assert.deepEqual(liveSets([S(null, 10, 1), S(null, null), S(null, null)], [null, null, null], no, R, 1, 2.5).w, [null, null, null]);
  assert.deepEqual(liveSets([S(40, 10, 1), S(null, null), S(null, null)], [null, null, null], [true, false, false], R, 1, 2.5).w, [40, 40, 40]);
  /* неделя разгрузки (still): поправок по запасу нет, но пустой подход берёт вес подхода выше; вес плана остаётся */
  assert.deepEqual(liveSets([S(40, 6, 0), S(null, null), S(null, null)], [null, null, null], [true, false, false], R, 1, 2.5, 0, true), { w: [40, 40, 40], why: null });
  assert.deepEqual(liveSets([S(40, 6, 0), S(40, null), S(37.5, null)], [40, 40, 37.5], no, R, 1, 2.5, 0, true), { w: [40, 40, 37.5], why: null });
  /* записанные подходы не меняются, даже когда подход перед ними дал поправку */
  assert.deepEqual(liveSets([S(40, 8, 1), S(40, 6, 0), S(40, null)], [40, 40, 40], no, R, 1, 2.5).w, [40, 40, 35]);
});

test('вес по ходу тренировки: поправки складываются, а не возвращают к плану', () => {
  const R: [number, number] = [8, 12], no = [false, false, false, false];
  /* пример владельца (3 декабря 2026), «Бабочка», 8–12 с запасом 1, в плане подходы 3 и 4 — 65 и 62.5. 82.5 × 12 с запасом 3 — как 14 повторов:
     по Эпли 123.75, на 10 с запасом 1 — 90.5, вниз до 90. Подходы 2–4 — 90 */
  assert.deepEqual(liveSets([S(82.5, 12, 3), S(82.5, null), S(65, null), S(62.5, null)], [82.5, 82.5, 65, 62.5], no, R, 1, 2.5), { w: [82.5, 90, 90, 90], why: { i: 0, w: 90, dir: 1 } });
  /* 90 × 8 с запасом 1 — нижняя граница: по Эпли 117, на 9 с запасом 1 — 87.75, вниз до 87.5. Подходы 3 и 4 — 87.5 от 90, а не план 65 и 62.5 */
  assert.deepEqual(liveSets([S(82.5, 12, 3), S(90, 8, 1), S(90, null), S(90, null)], [82.5, 82.5, 65, 62.5], no, R, 1, 2.5), { w: [82.5, 90, 87.5, 87.5], why: { i: 1, w: 87.5, dir: -1 } });
  /* шаг 5: вниз до 85 */
  assert.deepEqual(liveSets([S(82.5, 12, 3), S(90, 8, 1), S(90, null), S(90, null)], [82.5, 82.5, 65, 62.5], no, R, 1, 5).w, [82.5, 90, 85, 85]);
  /* наоборот: подход 1 ниже диапазона — легче, подход 2 тем весом легче верха на 2 — тяжелее, но не обратно к плану 40, на котором подход 1 не вышел */
  assert.deepEqual(liveSets([S(40, 6, 0), S(35, 14, 1), S(35, null), S(35, null)], [40, 40, 40, 40], no, R, 1, 2.5), { w: [40, 35, 37.5, 37.5], why: { i: 1, w: 37.5, dir: 1 } });
});

test('вес по ходу тренировки на примерных данных: план дня 1, подход на нижней границе', () => withDays(3, () => {
  const W = seedW(), cfg = Core.mergeCfg(readJson('data/config.json'));
  const it = Core.plan(W, cfg, 'mon', '2025-11-19').items.find(x => x.ex === 'leg_curl_seated')!, step = Core.stepOf(W, cfg, it.ex);
  assert.deepEqual([it.range, it.sets.map(s => s.w), step, rirOf(cfg, it.ex)], [[8, 12], [37.5, 37.5, 35, 35], 2.5, 1]);
  /* 37.5 × 8 с запасом 1: по Эпли 48.75, на 9 с запасом 1 — 36.6, вниз до 35. Второй подход — 35 вместо 37.5, третий и четвёртый по плану и так 35 */
  const sets = it.sets.map((s, i) => i ? S(s.w, null) : S(s.w, 8, 1));
  assert.deepEqual(liveSets(sets, it.sets.map(s => s.w), sets.map(() => false), it.range!, rirOf(cfg, it.ex), step), { w: [37.5, 35, 35, 35], why: { i: 0, w: 35, dir: -1 } });
}));

/* после перезагрузки страницы пустой вес приходит из записи нулём («0x?»): у двойной прогрессии в подходе без повторов он снова пустой, а записанный
   подход, день силовой роли, гиперэкстензия и законченная запись не меняются (ошибка, найдена владельцем 6 декабря 2026; rules.ts, liveBlank) */
test('вес по ходу тренировки: пустой вес после перезагрузки — снова пустой', () => withDays(3, () => {
  const cfg = Core.mergeCfg(readJson('data/config.json'));
  cfg.ex.hyperext = { n: 'Гиперэкстензия', m: { erectors: 1 } } as typeof cfg.ex[string]; cfg.backEx = true;   // гиперэкстензия программы дневника (rules.ts, backEx)
  const doc = Core.toDoc({ id: 'x', date: '2025-11-19', slot: 'mon', note: '', open: true, items: [
    { ex: 'leg_curl_seated', cyc: null, range: [8, 12], sets: [S(20, 10, 1), S(null, null), S(null, null)], note: '', skip: false, rir: null },
    { ex: 'bench', cyc: { pct: 83, reps: 4 }, range: null, sets: [S(null, null), S(null, null)], note: '', skip: false, rir: null },
    { ex: 'hyperext', cyc: null, range: [12, 15], sets: [S(0, null), S(0, null)], note: '', skip: false, rir: null }] });
  assert.equal(doc.items[0].sets, '20x10@1 0x? 0x?');
  const w = Core.fromDoc('x', doc), shut = Core.fromDoc('x', Object.assign({}, doc, { open: false }));
  liveBlank(w, cfg); liveBlank(shut, cfg);
  assert.deepEqual(w.items.map(it => it.sets.map(s => s.w)), [[20, null, null], [0, 0], [0, 0]]);
  assert.deepEqual(shut.items[0].sets.map(s => s.w), [20, 0, 0]);
  /* без дней «День N» — как у эталона */
  const ref = Core.fromDoc('x', doc);
  useDays(null, true); liveBlank(ref, cfg); useDays(3, false);
  assert.deepEqual(ref.items[0].sets.map(s => s.w), [20, 0, 0]);
}));
