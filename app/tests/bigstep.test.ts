/* Крупный шаг веса (просьба владельца, 6 декабря 2026, вариант «8–16 + держать вес»; docs/03, раздел 36): rules.ts, RANGE_MAX, capRange, BIG,
   bigStep, jumpBand, aheadBand, jumpsOf, bandAt; план — plan.ts (hints), поправки — adapt.ts, вес по ходу — liveSets.
   Случай владельца: «Средние дельты в тренажере» 5 кг, шаг блока 2.5 кг (+50%), в тренировке стояло «2 × 8–28».
   - Диапазон не шире 8 и в поправке «Диапазон по шагу веса»: 8–16, а не 8–28 (ошибка — у поправки первой версии не было потолка).
   - Шаг больше 20% веса: подход на новом весе не идёт назад, пока в нём от 5 повторов (с поправкой на запас), и растёт до нижней границы и выше.
   - Меньше 5 — назад на прежний вес, и подход растёт до 20, прежде чем снова прибавить.
   - Каждый подход отдельно: на новый вес переходит только подход, взявший верх.
   - Многосуставное не остаётся на 6–10 первой тренировки: ширина от шага считается каждый раз (27 декабря 2026).
   С таблицей дней эталона — как у эталона: поправка «Диапазон по шагу веса» без потолка, своих диапазонов у подходов нет */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson, noBack } from './helpers.ts';
import { withStarter } from '../src/core/starter.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { adapt, applyAdapt } from '../src/core/adapt.ts';
import { aheadBand, appRange, bandAt, BIG, bigStep, capRange, jumpBand, liveSets, RANGE_MAX } from '../src/core/rules.ts';
import type { Cfg, SetRec, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const cfgOf = (): Cfg => Core.mergeCfg(noBack(readJson('data/config.json')));
const EX = 'lat_raise_machine';
/** тренировки дня 1 с одним упражнением раз в неделю со 2 ноября 2026; подходы текстом записи: «5x16 5x14», запас — «7.5x6@1» */
const log = (seq: string[], ex = EX): Workout[] => Core.sortW(seq.map((s, i) => { const date = day(i); return Core.fromDoc(date, { date, slot: 'mon', items: [{ ex, rng: '8-16', sets: s }] }); }));
const day = (i: number) => { const d = new Date(Date.UTC(2026, 10, 2 + 7 * i)); return d.toISOString().slice(0, 10); };
/** план следующей тренировки дня 1 после seq: веса подходов, диапазон упражнения и свой диапазон каждого подхода на этом весе */
function next(seq: string[], ex = EX) {
  const cfg = cfgOf(), W = log(seq, ex), date = day(seq.length), h = Core.hints(W, cfg, ex, 'mon', date);
  const A = adapt(W, cfg, 'mon', date), it = applyAdapt(A, {}).items.find(x => x.ex === ex)!;
  const n = Math.min(it.sets.length, seq[seq.length - 1].split(' ').length);   // подход «Мало объёма» сверх прошлого раза не смотрим
  const band = (i: number) => { const a = aheadBand(h.sets[i] && h.sets[i].jb, h.prevSets[i], it.sets[i].w, it.range!, 1, h.step); return a ? a.band.join('–') : '-'; };
  return { range: it.range!.join('–'), w: it.sets.slice(0, n).map(s => s.w), band: Array.from({ length: n }, (_, i) => band(i)) };
}
const S = (w: number, r: number, q?: number): SetRec => q == null ? { w, r } : { w, r, q };

test('крупный шаг: пороги и формулы', () => {
  assert.deepEqual(BIG, { share: 0.2, floor: 5, top: 20 });
  assert.equal(RANGE_MAX, 8);
  /* 5 → 7.5 — 50%, 7.5 → 10 — 33%, 10 → 12.5 — 25% — крупные; 12.5 → 15 — ровно 20%, 20 → 22.5 — 12.5% — нет */
  assert.deepEqual([[5, 2.5], [7.5, 2.5], [10, 2.5], [12.5, 2.5], [20, 2.5]].map(([w, s]) => bigStep(w, s)), [true, true, true, false, false]);
  withDays(3, () => {
    /* формула атлета 8 + 50 / 2.5 = 28 — с днями «День N» не шире 8 */
    assert.deepEqual(capRange(Core.formulaRange(5, 2.5, 8)), [8, 16]);
    assert.deepEqual(capRange(Core.formulaRange(40, 2.5, 8)), [8, 12]);
    /* на новом весе: 5 × 16 → 7.5 × 6, нижнюю границу не брал — свой диапазон 5–16; 7.5 × 8 — взял, обычный */
    assert.deepEqual(jumpBand([S(5, 16), S(7.5, 6)], [8, 16], 1, 2.5), { kind: 'new', band: [5, 16] });
    assert.deepEqual(jumpBand([S(5, 16), S(7.5, 6), S(7.5, 7)], [8, 16], 1, 2.5), { kind: 'new', band: [5, 16] });
    assert.equal(jumpBand([S(5, 16), S(7.5, 6), S(7.5, 8)], [8, 16], 1, 2.5), null);
    /* 6 повторов с запасом 4 — как 9 (запас по методике 1): нижняя граница взята, обычный диапазон */
    assert.equal(jumpBand([S(5, 16), S(7.5, 6, 4)], [8, 16], 1, 2.5), null);
    /* шаг не крупный: 20 → 22.5 — обычный диапазон */
    assert.equal(jumpBand([S(20, 12), S(22.5, 6)], [8, 12], 1, 2.5), null);
    /* после неудачной попытки: 7.5 × 4 → назад на 5 — свой верх 20, пока на 5 кг */
    assert.deepEqual(jumpBand([S(5, 16), S(7.5, 4), S(5, 17)], [8, 16], 1, 2.5), { kind: 'retry', band: [8, 20] });
    assert.deepEqual(jumpBand([S(5, 16), S(7.5, 4), S(5, 17), S(5, 18)], [8, 16], 1, 2.5), { kind: 'retry', band: [8, 20] });
    /* на новом весе было 6 и вес сняли по другой причине — не неудачная попытка */
    assert.equal(jumpBand([S(5, 16), S(7.5, 6), S(5, 15)], [8, 16], 1, 2.5), null);
    /* многосуставное 6–14: на новом весе — 5–14; у диапазона с низом 5 и меньше и с верхом от 20 своих диапазонов нет */
    assert.deepEqual(jumpBand([S(10, 14), S(12.5, 5)], [6, 14], 2, 2.5), { kind: 'new', band: [5, 14] });
    assert.equal(jumpBand([S(10, 14), S(12.5, 5)], [5, 9], 2, 2.5), null);
    assert.equal(jumpBand([S(5, 20), S(7.5, 4), S(5, 17)], [10, 20], 1, 2.5), null);
    /* подход этой тренировки: вес на крупный шаг тяжелее — 5–16; тот же — как прошлый раз; на новом весе меньше 5 и назад — 8–20 */
    assert.deepEqual(aheadBand(null, S(5, 16), 7.5, [8, 16], 1, 2.5), { kind: 'new', band: [5, 16] });
    assert.deepEqual(aheadBand({ kind: 'new', band: [5, 16] }, S(7.5, 6), 7.5, [8, 16], 1, 2.5), { kind: 'new', band: [5, 16] });
    assert.deepEqual(aheadBand({ kind: 'new', band: [5, 16] }, S(7.5, 4), 5, [8, 16], 1, 2.5), { kind: 'retry', band: [8, 20] });
    assert.equal(aheadBand({ kind: 'new', band: [5, 16] }, S(7.5, 6), 5, [8, 16], 1, 2.5), null);
    assert.equal(aheadBand(null, S(5, 15), 5, [8, 16], 1, 2.5), null);
    /* серая подсказка в поле «Повторы» — по весу подхода сейчас */
    assert.deepEqual(bandAt({ j: null, last: S(5, 16) }, 7.5, [8, 16], 1, 2.5), [5, 16]);
    assert.deepEqual(bandAt({ j: null, last: S(5, 16) }, 5, [8, 16], 1, 2.5), [8, 16]);
  });
  /* с таблицей дней эталона — как у эталона */
  assert.deepEqual(capRange(Core.formulaRange(5, 2.5, 8)), [8, 28]);
  assert.equal(jumpBand([S(5, 16), S(7.5, 6)], [8, 16], 1, 2.5), null);
  assert.equal(aheadBand(null, S(5, 16), 7.5, [8, 16], 1, 2.5), null);
});

test('случай владельца: «Средние дельты в тренажере» 5 кг при шаге 2.5 — 8–16, а не 8–28', () => withDays(3, () => {
  const cfg = cfgOf(), W = log(['5x14 5x12', '5x16 5x14']), date = day(2);
  assert.deepEqual(Core.hints(W, cfg, EX, 'mon', date).range, [8, 16]);
  const A = adapt(W, cfg, 'mon', date);
  assert.ok(!A.props.some(p => p.tag.includes('Диапазон по шагу веса')), A.props.map(p => p.tag).join());
  assert.deepEqual(applyAdapt(A, {}).items.find(x => x.ex === EX)!.range, [8, 16]);
  /* свой диапазон уже формулы на 2 и больше — поправка остаётся, но не шире 8: 12–15 → 12–20, а не 12–32 */
  const W2 = log(['5x14 5x13', '5x15 5x15'].map(s => s)).map(w => Object.assign(w, { items: w.items.map(it => Object.assign(it, { range: [12, 15] })) }));
  const p = adapt(W2, Object.assign(cfg, { ex: Object.assign({}, cfg.ex, { [EX]: Object.assign({}, cfg.ex[EX], { lo: 12, hi: 15 }) }) }), 'mon', date).props.find(x => x.ex === EX && x.tag === 'Диапазон по шагу веса');
  assert.ok(p, 'поправка по шагу веса у своего диапазона 12–15');
  assert.deepEqual(p!.range, [12, 20]);
}));

test('новый вес держится от 5 повторов, подходы переходят по одному', () => withDays(3, () => {
  /* 5 × 16 взял верх — на 7.5; второй подход на 5 кг остаётся; у подхода на 7.5 — свой диапазон 5–16 */
  assert.deepEqual(next(['5x16 5x14']), { range: '8–16', w: [7.5, 5], band: ['5–16', '-'] });
  /* 7.5 × 6 — ниже 8, но от 5: вес держится (до 6 декабря 2026 подход шёл назад на 5 кг) */
  assert.deepEqual(next(['5x16 5x14', '7.5x6 5x15']), { range: '8–16', w: [7.5, 5], band: ['5–16', '-'] });
  /* ровно 5 — тоже держится; 6 с запасом 0 — как 5 при запасе по методике 1 */
  assert.deepEqual(next(['5x16 5x14', '7.5x5 5x15']).w, [7.5, 5]);
  assert.deepEqual(next(['5x16 5x14', '7.5x6@0 5x15']).w, [7.5, 5]);
  /* второй подход взял 16 — тоже на 7.5, со своим диапазоном */
  assert.deepEqual(next(['5x16 5x14', '7.5x6 5x15', '7.5x7 5x16']), { range: '8–16', w: [7.5, 7.5], band: ['5–16', '5–16'] });
  /* первый подход дошёл до 8 — дальше обычный диапазон 8–16, второй ещё растёт */
  assert.deepEqual(next(['5x16 5x14', '7.5x6 5x15', '7.5x7 5x16', '7.5x8 7.5x6']), { range: '8–16', w: [7.5, 7.5], band: ['-', '5–16'] });
  /* обычный диапазон снова: ниже 8 — назад, как всегда */
  assert.deepEqual(next(['5x16 5x14', '7.5x8 5x15', '7.5x7 5x15']).w, [5, 5]);
}));

test('меньше 5 на новом весе — назад, и подход растёт до 20', () => withDays(3, () => {
  /* 7.5 × 4 — назад на 5 кг, свой верх 20 */
  assert.deepEqual(next(['5x16 5x14', '7.5x4 5x15']), { range: '8–16', w: [5, 5], band: ['8–20', '-'] });
  /* 17 на 5 кг — не верх: вес тот же; второй подход взял 16 — на 7.5 */
  assert.deepEqual(next(['5x16 5x14', '7.5x4 5x15', '5x17 5x16']), { range: '8–16', w: [5, 7.5], band: ['8–20', '5–16'] });
  /* 20 — снова попытка на 7.5 */
  assert.deepEqual(next(['5x16 5x14', '7.5x4 5x15', '5x17 5x16', '5x20 7.5x6']), { range: '8–16', w: [7.5, 7.5], band: ['5–16', '5–16'] });
  /* 4 с запасом 3 — как 6: не неудачная попытка, вес держится («Недогруз» поправки плана) */
  assert.deepEqual(next(['5x16 5x14', '7.5x4@3 5x15']).w, [7.5, 5]);
}));

test('шаг не крупный — всё как было', () => withDays(3, () => {
  /* махи в тренажере 20 кг: шаг 2.5 — 12.5% */
  const r = next(['20x12 20x10', '22.5x7 20x11']);
  assert.deepEqual(r.band, ['-', '-']);
  assert.deepEqual(r.w, [20, 20]);
}));

test('вес по ходу тренировки: на новом весе следующие легче, только когда меньше 5', () => withDays(3, () => {
  const R: [number, number] = [8, 16], jumps = [{ j: null, last: S(5, 16) }, { j: null, last: S(5, 16) }];
  /* оба подхода на 7.5 (оба взяли 16): 7.5 × 6 — следующий остаётся 7.5; без своего диапазона он стал бы легче */
  assert.deepEqual(liveSets([S(7.5, 6), { w: 7.5, r: null }], [7.5, 7.5], [false, false], R, 1, 2.5, 0, false, jumps).w, [7.5, 7.5]);
  assert.deepEqual(liveSets([S(7.5, 6), { w: 7.5, r: null }], [7.5, 7.5], [false, false], R, 1, 2.5, 0).w, [7.5, 5]);
  /* 7.5 × 4 — меньше 5: следующий легче */
  assert.deepEqual(liveSets([S(7.5, 4), { w: 7.5, r: null }], [7.5, 7.5], [false, false], R, 1, 2.5, 0, false, jumps).w, [7.5, 5]);
  /* после неудачной попытки (8–20): 5 × 18 — следующий не тяжелее; верх 16 + 2 сделал бы его тяжелее */
  const retry = [{ j: { kind: 'retry' as const, band: [8, 20] as [number, number] }, last: S(5, 17) }, { j: null, last: S(5, 15) }];
  assert.deepEqual(liveSets([S(5, 18), { w: 5, r: null }], [5, 5], [false, false], R, 1, 2.5, 0, false, retry).w, [5, 5]);
  assert.deepEqual(liveSets([S(5, 18), { w: 5, r: null }], [5, 5], [false, false], R, 1, 2.5, 0).w, [5, 7.5]);
}));

/* Подсказка «5–верх» — только когда вес для атлета новый (просьба владельца, 10 декабря 2026). Случай владельца: «Бицепс Bayesian curl», блок, шаг 2.5,
   2 × 8–14; второй подход перешёл с 11.25 на 13.75 (+22%), а первый — на 16.25: 16.25 × 11 с запасом 0. Серым у второго стояло «5–14». Правило веса то же:
   подход на новом весе держится от 5 повторов, меняется только подсказка (bandAt, seenAt) */
test('подсказка «5–верх» — только на весе, новом для атлета', () => withDays(3, () => {
  const EXB = 'bayesian_curl', W = log(['16.25x12@1 11.25x14@1'], EXB), date = day(1);
  const cfg = cfgOf(); cfg.ex[EXB].gear = 'cable';
  const h = Core.hints(W, cfg, EXB, 'mon', date), it = applyAdapt(adapt(W, cfg, 'mon', date), {}).items.find(x => x.ex === EXB)!;
  assert.deepEqual([it.range, it.sets.map(s => s.w), h.step], [[8, 14], [16.25, 13.75], 2.5]);
  const R = it.range as [number, number], jumps = h.prevSets.map((s, i) => ({ j: h.sets[i] && h.sets[i].jb, last: s, all: h.prevSets }));
  /* вес второго подхода — план, а не поправка по ходу: 16.25 × 11 с запасом 0 — 10 с поправкой на запас, в 8–14 */
  const L = liveSets([S(16.25, 11, 0), { w: 13.75, r: null }], [16.25, 13.75], [false, false], R, 1, 2.5, 0, false, jumps);
  assert.deepEqual(L.w, [16.25, 13.75]);
  /* без прошлого раза и сегодняшних подходов — «5–14», как раньше */
  assert.deepEqual(bandAt(jumps[1], 13.75, R, 1, 2.5), [5, 14]);
  /* в прошлый раз первый подход взял 12 на 16.25 — вес не новый: «8–14» */
  assert.deepEqual(bandAt(jumps[1], 13.75, R, 1, 2.5, h.prevSets), [8, 14]);
  /* сегодня первый подход: 16.25 × 11 с запасом 0 — тоже не новый */
  assert.deepEqual(bandAt({ j: null, last: S(11.25, 14, 1) }, 13.75, R, 1, 2.5, [S(16.25, 11, 0)]), [8, 14]);
  /* махи 5 → 7.5: никто не брал 8 на 7.5 и тяжелее — «5–16»; 7.5 × 6 сегодня — всё ещё новый; 7.5 × 9 — уже нет */
  const M: [number, number] = [8, 16], x = { j: null, last: S(5, 16), all: [S(5, 16), S(5, 16)] };
  assert.deepEqual(bandAt(x, 7.5, M, 1, 2.5, x.all), [5, 16]);
  assert.deepEqual(bandAt(x, 7.5, M, 1, 2.5, x.all.concat(S(7.5, 6, 1))), [5, 16]);
  assert.deepEqual(bandAt(x, 7.5, M, 1, 2.5, x.all.concat(S(7.5, 9, 1))), [8, 16]);
  /* 6 с запасом 4 — как 9: нижняя граница взята */
  assert.deepEqual(bandAt(x, 7.5, M, 1, 2.5, x.all.concat(S(7.5, 6, 4))), [8, 16]);
  /* после неудачной попытки — «8–20», как было */
  assert.deepEqual(bandAt({ j: { kind: 'new', band: [5, 16] }, last: S(7.5, 4) }, 5, M, 1, 2.5, [S(7.5, 9)]), [8, 20]);
  /* правило веса не меняется: 7.5 × 6 — следующий на 7.5, хотя подсказка у него «8–16», если кто-то уже брал 8 */
  assert.deepEqual(liveSets([S(7.5, 6), { w: 7.5, r: null }], [7.5, 7.5], [false, false], M, 1, 2.5, 0, false, [x, x]).w, [7.5, 7.5]);
}));

/* Многосуставное: диапазон от шага — каждый раз, а не только в первый (ошибка, найдена владельцем 27 декабря 2026). Случай владельца: «Жим в тренажере
   на плечи», шаг 2.5 кг, 10 → 12.5 кг (+25%): в тренировке стояло «3 × 6–10», 12.5 × 3 с запасом 0. Первая тренировка без веса пишет 6–10, и этот
   диапазон appRange читала как свой диапазон атлета */
test('многосуставное с крупным шагом: 6–14, а не 6–10 первой тренировки', () => withDays(3, () => {
  const cfg = Core.mergeCfg(noBack(withStarter(null))), SP = 'shoulder_press_machine';
  const W = (seq: string[], rng = '6-10', ex = SP): Workout[] => Core.sortW(seq.map((s, i) => Core.fromDoc(day(i), { date: day(i), slot: 'mon', items: [{ ex, rng, sets: s }] })));
  const plan = (seq: string[], rng?: string) => { const w = W(seq, rng), date = day(seq.length), h = Core.hints(w, cfg, SP, 'mon', date), it = applyAdapt(adapt(w, cfg, 'mon', date), {}).items.find(x => x.ex === SP)!;
    return { range: it.range!.join('–'), w: it.sets.slice(0, 3).map(s => s.w), band: h.prevSets.map((s, i) => { const a = aheadBand(h.sets[i].jb, s, it.sets[i].w, it.range!, 1, h.step); return a ? a.band.join('–') : '-'; }) }; };
  /* первая тренировка — веса ещё нет, диапазон самый узкий */
  assert.deepEqual(Core.hints([], cfg, SP, 'mon', day(0)).range, [6, 10]);
  /* вес известен: 10 повторов — ещё не верх, 12.5 кг рано (по Эпли вышло бы около 3); 14 — верх, на новом весе 5–14 */
  assert.deepEqual(plan(['10x10@1 10x9@1 10x8@1']), { range: '6–14', w: [10, 10, 10], band: ['-', '-', '-'] });
  assert.deepEqual(plan(['10x14@1 10x12@1 10x10@1'], '6-14'), { range: '6–14', w: [12.5, 10, 10], band: ['5–14', '-', '-'] });
  /* после тренировки со снимка: первый подход — назад на 10 кг и до 20 повторов, второй и третий — на 10 кг */
  assert.deepEqual(plan(['10x10@1 10x9@1 10x8@1', '12.5x3@0 10x11@1 10x10@1']), { range: '6–14', w: [10, 10, 10], band: ['6–20', '-', '-'] });
  /* вес вырос — диапазон снова уже: 6–14 прежних тренировок не остаётся; тяжёлым весам — 6–10, как было */
  assert.deepEqual([15, 20, 25, 60].map(w => Core.hints(W([w + 'x8@1'], '6-14'), cfg, SP, 'mon', day(1)).range), [[6, 13], [6, 11], [6, 10], [6, 10]]);
  /* свой шаг упражнения меняет ширину со следующей тренировки: 40 кг при шаге 5 — +12.5% */
  const raw = noBack(withStarter(null)); raw.ex![SP] = Object.assign({}, raw.ex![SP], { wstep: 5 }); const own = Core.mergeCfg(raw);
  assert.deepEqual(Core.hints(W(['40x8@1']), own, SP, 'mon', day(1)).range, [6, 11]);
  /* свой диапазон — с другой нижней границей или lo–hi справочника — остаётся */
  assert.deepEqual(appRange(cfg.ex[SP], [10, 15], 10, 2.5), [10, 15]);
  assert.deepEqual(appRange(Object.assign({}, cfg.ex[SP], { lo: 6, hi: 12 }), [6, 10], 10, 2.5), [6, 12]);
  assert.deepEqual(appRange(cfg.ex[EX] || { n: 'Махи', m: {}, pat: 'iso' }, [6, 10], 10, 2.5), [6, 10], 'у изоляции 6 — своя граница');
}));
