/* Несделанные подходы остаются в плане (решение владельца, 30 декабря 2026, выбор «Как в плане»; docs/03, раздел 40): rules.ts, keepLeft и seenSets;
   зовёт их ui/workout.ts («Завершить») и ui/journal.ts. Число подходов упражнения план берёт из прошлой записи дня: сделал один подход из четырёх —
   в следующий раз снова четыре, а в объём по факту и в журнал идёт один.
   - Подходы без повторов остаются в записи «не делал» (x-) со своим весом; веса нет — вес последнего сделанного.
   - Дни силовой роли (число подходов задаёт схема) и упражнения, которые задела травма (число помнит inj), — как были: пустые подходы не пишутся.
   С таблицей дней эталона — как у эталона: пустые подходы выбрасываются, и подходов в плане меньше */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noBack, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { adapt, applyAdapt } from '../src/core/adapt.ts';
import { keepLeft, seenSets } from '../src/core/rules.ts';
import type { Cfg, Item, SetRec, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const EX = 'leg_ext';
const S = (w: number | null, r: number | null, q?: number): SetRec => q == null ? { w, r } : { w, r, q };
const item = (sets: SetRec[], extra?: Partial<Item>): Item => Object.assign({ ex: EX, range: [8, 12], cyc: null, sets, note: '', skip: false, rir: null }, extra || {}) as Item;
const day = (i: number) => new Date(Date.UTC(2026, 10, 2 + 7 * i)).toISOString().slice(0, 10);
/** тренировка дня 1, как её пишет «Завершить» (ui/workout.ts, finishWorkout), и обратно из хранилища */
function done(i: number, it: Item): Workout {
  const x = Core.clone(it);
  keepLeft(x);
  x.sets = x.sets.filter((s: SetRec) => s.r != null || !!s.skip);
  const w = { id: day(i), date: day(i), slot: 'mon', note: '', open: false, items: [x] } as Workout;
  return Core.fromDoc(w.id, Core.toDoc(w));
}
/** примерные настройки; focus — программа, где дневник подходов сам не прибавляет: «Гибрид» */
const cfgOf = (focus = ''): Cfg => {
  const raw = noBack(readJson('data/config.json'));
  raw.program = { name: 'Проверка', focus, since: day(0), made: day(0), slots: { mon: [{ ex: EX, n: 4 }], wed: [], fri: [] } };
  return Core.mergeCfg(raw);
};
const next = (W: Workout[], cfg: Cfg, i: number) => { const A = adapt(W, cfg, 'mon', day(i)); return applyAdapt(A, A.off0).items.find(x => x.ex === EX)!; };

test('«Завершить»: подходы без повторов остаются в записи несделанными', () => withDays(3, () => {
  const it = item([S(40, 13, 1), S(40, null), S(37.5, null), S(null, null)]);
  keepLeft(it);
  assert.deepEqual(it.sets, [S(40, 13, 1), { w: 40, r: null, skip: true }, { w: 37.5, r: null, skip: true }, { w: 40, r: null, skip: true }], 'вес свой, а пустой — последнего сделанного');
  assert.deepEqual(seenSets(it), [S(40, 13, 1)], 'в журнале — только сделанный');
  /* формат записи прежний: x- у несделанных */
  assert.equal((Core.toDoc({ id: 'x', date: day(0), slot: 'mon', note: '', open: false, items: [it] } as Workout) as { items: { sets: string }[] }).items[0].sets, '40x13@1 40x- 37.5x- 40x-');
  /* разминочный подход без повторов — не несделанный */
  const wm = item([{ w: 20, r: null, warm: true }, S(40, 10), S(40, null)]);
  keepLeft(wm);
  assert.deepEqual(wm.sets.map(s => !!s.skip), [false, false, true]);
  /* сделано всё — запись не меняется */
  const all = item([S(40, 10, 1), S(40, 9, 1)]), was = Core.clone(all);
  keepLeft(all);
  assert.deepEqual(all, was);
}));

test('дни силовой роли, травма и таблица дней эталона — как были', () => {
  const blank = () => [S(100, 4, 2), S(100, null), S(100, null)];
  withDays(3, () => {
    for (const x of [item(blank(), { ex: 'bench', cyc: { pct: 83, reps: 4 }, range: null } as Partial<Item>), item(blank(), { inj: 3 } as Partial<Item>)]) {
      keepLeft(x);
      assert.deepEqual(x.sets, blank());
    }
  });
  const x = item(blank());
  keepLeft(x);
  assert.deepEqual(x.sets, blank(), 'с таблицей дней эталона правила нет');
  assert.equal(seenSets(item([S(40, 10), { w: 40, r: null, skip: true }])).length, 2, 'и в журнале подходы как у эталона');
});

test('сделал один подход из четырёх — в следующий раз снова четыре', () => withDays(3, () => {
  const full = item([S(40, 10, 1), S(40, 10, 1), S(40, 9, 1), S(40, 9, 1)]), one = item([S(40, 10, 1), S(40, null), S(40, null), S(40, null)]);
  for (const focus of ['', 'bench']) {
    const cfg = cfgOf(focus), W = Core.sortW([done(0, full), done(1, full), done(2, one)]), it = next(W, cfg, 3);
    assert.equal(it.sets.length, 4, (focus ? '«Гибрид»' : '«Масса»') + ': подходов — как в плане');
    assert.deepEqual(it.sets.map(s => s.w), [40, 40, 40, 40], 'веса — от прошлого раза');
    /* и дважды подряд — тоже четыре */
    assert.equal(next(Core.sortW(W.concat([done(3, one)])), cfg, 4).sets.length, 4);
    /* в объём по факту — только сделанный подход, в объём программы — все четыре */
    const quads = (w: Workout) => Object.values(Core.volume([w], cfg))[0].m.quads;
    assert.deepEqual([quads(W[2]), quads(W[0])], [1, 4]);
    assert.equal(Core.planned(W, cfg).pv.quads, 4);
    assert.equal(Core.work(W[2].items[0]).length, 1);
  }
  /* запись без правила (до 30 декабря 2026): пустых подходов в ней нет — плану взять число подходов неоткуда, их возвращает атлет в правке записи */
  const old = Core.fromDoc(day(2), { date: day(2), slot: 'mon', items: [{ ex: EX, rng: '8-12', sets: '40x10@1' }] });
  assert.equal(next(Core.sortW([done(0, full), done(1, full), old]), cfgOf('bench'), 3).sets.length, 1);
}));
