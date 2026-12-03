/* Замена упражнения на тренировке (просьба владельца, 29 ноября 2026; ui/wkswap.ts, docs/03, раздел 26): «Только сегодня» и «Заменить в программе».
   Запись тренировки помнит, что заменено (of, once); шаблон дня видит прежнее упражнение (days.ts, planView), а замена «в программе» после «Завершить»
   пишется в принятую программу (balance.ts, swapWeek). Примерные данные из data/ с днями «День 1…3»; профиль со встроенным справочником — для выравнивания. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noBack, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { planView, useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { SKIP } from '../src/core/skips.ts';
import { SHIFT_MIN, swapWeek } from '../src/core/balance.ts';
import type { Cfg, Item, ProgSlots, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedRaw = () => readJson('data/config.json');
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const WED = '2025-11-12';                                            // среда десятой недели: часы проверок
const exs = (items: Item[]) => items.map(it => it.ex);
const planOf = (W: Workout[], cfg: Cfg, slot: string, date: string) => { const A = Core.adapt(W, cfg, slot, date); return { A, items: Core.applyAdapt(A, A.off0).items }; };
const item = (ex: string, extra?: Partial<Item>): Item => Object.assign({ ex, range: [8, 12], cyc: null, sets: [{ w: 10, r: 10 }], note: '', skip: false, rir: null }, extra || {}) as Item;

/* тренировка дня slot по плану дневника: упражнение from заменено на to (once — только сегодня); part — в прежнем уже записано столько подходов,
   остальные ушли в замену. Всё сделано по нижней границе диапазона */
function session(W: Workout[], cfg: Cfg, slot: string, date: string, from: string, to: string, once: boolean, part = 0): Workout {
  const { A, items: plan0 } = planOf(W, cfg, slot, date), items: Item[] = Core.clone(plan0);
  for (const d of A.adds) if (d.def && !cfg.ex[d.exId]) cfg.ex[d.exId] = Core.placed(cfg, Object.assign({ n: d.exId }, d.def));   // новое упражнение поправки плана — в справочник, как при «Начать тренировку» (ui/workout.ts)
  const i = items.findIndex(it => it.ex === from), it = items[i];
  assert.ok(i >= 0, from + ' нет в плане: ' + exs(items).join());
  assert.ok(Core.swapsFor(cfg, from, exs(items)).same.some(x => x.id === to), to + ' — не замена для ' + from);
  const nu = Core.makeItem(W, cfg, to, slot, date, it.sets.length - part);
  nu.of = from; if (once) nu.once = true;
  if (part) { it.sets.forEach((s, k) => { if (k >= part) s.skip = true; }); items.splice(i + 1, 0, nu); } else items[i] = nu;
  for (const x of items) x.sets.forEach(s => { if (s.skip) return; s.r = x.cyc ? x.cyc.reps : x.range![0]; if (x.cyc) s.q = 2; if (s.w == null) s.w = 10; });
  return { id: date, date, slot, note: '', open: false, items };
}
/* то же, но упражнение from не сделано («не делал»), как его оставляет «Завершить тренировку» */
function skipped(W: Workout[], cfg: Cfg, slot: string, date: string, from: string): Workout {
  const items: Item[] = Core.clone(planOf(W, cfg, slot, date).items);
  for (const x of items) {
    if (x.ex === from) { x.skip = true; x.sets.forEach(s => { s.r = null; s.skip = true; }); continue; }
    x.sets.forEach(s => { s.r = x.cyc ? x.cyc.reps : x.range![0]; if (x.cyc) s.q = 2; if (s.w == null) s.w = 10; });
  }
  return { id: date, date, slot, note: '', open: false, items };
}

test('планом дня тренировка с заменой видна с прежним упражнением на том же месте; замена, рядом с которой прежнее осталось, в план не идёт', () => {
  const w = { items: [item('a'), item('b', { of: 'x', once: true }), item('c'), item('d', { of: 'y' })] };
  const v = planView(w);
  assert.deepEqual(exs(v.items), ['a', 'x', 'c', 'y']);
  assert.ok(v.items.every(it => it.of == null && it.once == null), 'у прежнего упражнения пометок замены нет');
  assert.deepEqual(exs(w.items), ['a', 'b', 'c', 'd'], 'сама запись не меняется');
  assert.equal(v.items[1].sets, w.items[1].sets, 'подходы — как в тренировке');
  const part = { items: [item('x', { sets: [{ w: 10, r: 10 }, { w: 10, r: null, skip: true }] }), item('b', { of: 'x' }), item('c')] };
  assert.deepEqual(exs(planView(part).items), ['x', 'c'], 'часть подходов сделана в прежнем — шаблону хватает его');
  const plain = { items: [item('a'), item('c')] };
  assert.equal(planView(plain), plain, 'без замен — та же запись');
});

test('запись: что заменено и только ли сегодня — переживает хранилище; запись без замен — та же, что у первой версии', () => {
  const w: Workout = { id: WED, date: WED, slot: 'wed', note: '', open: false, items: [item('row_machine', { of: 'tbar_row', once: true }), item('leg_ext', { of: 'leg_press' }), item('pec_fly')] };
  const doc = Core.toDoc(w);
  assert.deepEqual(doc.items.map(x => [x.ex, x.of, x.once]), [['row_machine', 'tbar_row', true], ['leg_ext', 'leg_press', undefined], ['pec_fly', undefined, undefined]]);
  assert.ok(!('of' in doc.items[2]) && !('once' in doc.items[2]), 'у упражнения без замены полей нет');
  const back = Core.fromDoc(WED, JSON.parse(JSON.stringify(doc)));
  assert.deepEqual(back.items.map(x => [x.ex, x.of, x.once]), [['row_machine', 'tbar_row', true], ['leg_ext', 'leg_press', undefined], ['pec_fly', undefined, undefined]]);
  const odd = Core.fromDoc(WED, { date: WED, slot: 'wed', items: [{ ex: 'a', sets: '10x10', once: true }, { ex: 'b', sets: '10x10', of: 5 as never, once: true }] });
  assert.ok(odd.items.every(x => x.of == null && x.once == null), '«только сегодня» без того, что заменено, и не строка — не замена');
  const seed = readJson('data/workouts.json')[0];
  assert.deepEqual(Core.toDoc(Core.fromDoc(seed.date, seed)), Core.toDoc(Core.fromDoc(seed.date, JSON.parse(JSON.stringify(seed)))));
  assert.ok(!JSON.stringify(Core.toDoc(Core.fromDoc(seed.date, seed))).includes('"of"'), 'прежние записи — без новых полей');
});

test('«Только сегодня»: в следующий раз в этом дне — прежнее упражнение на своём месте, с весом от последнего раза, когда его делали', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), W = seedW();
  const before = planOf(W, cfg, 'wed', WED).items;
  const W2 = Core.sortW(W.concat([session(W, cfg, 'wed', WED, 'tbar_row', 'row_machine', true)]));
  const next = planOf(W2, cfg, 'wed', Core.addDays(WED, 7)).items;
  assert.deepEqual(exs(next), exs(before), 'тот же план дня, тяга Т-грифа на месте');
  /* вес — от последнего раза, когда упражнение делали: как будто тренировки с заменой не было (две недели без него — «После перерыва», веса прошлого раза) */
  const { A, items: alone } = planOf(W, cfg, 'wed', Core.addDays(WED, 7)), t1 = next.find(it => it.ex === 'tbar_row')!;
  assert.deepEqual(t1.sets.map(s => s.w), alone.find(it => it.ex === 'tbar_row')!.sets.map(s => s.w));
  assert.ok(A.props.some(p => p.ex === 'tbar_row' && p.tag === 'После перерыва'), A.props.map(p => p.tag + ' ' + p.ex).join());
  assert.deepEqual(Core.currentSlots(W2, cfg).wed.map(e => e.ex), exs(before).filter(id => cfg.ex[id]), 'неделя на «Программе» — та же');
  assert.ok(!next.some(it => it.ex === 'row_machine'), 'замена в план не попала');
  assert.ok(Core.lastSessionItem(W2.filter(w => !w.open), 'row_machine', null, null), 'а у замены теперь есть история');
}));

test('«Только сегодня» два раза подряд — не «Не делал два раза»; два настоящих пропуска — поправка, как раньше', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw());
  const run = (twice: (W: Workout[], date: string) => Workout) => {
    let W = seedW();
    for (const [sl, d] of [['wed', WED], ['fri', '2025-11-14'], ['mon', '2025-11-17'], ['wed', '2025-11-19'], ['fri', '2025-11-21'], ['mon', '2025-11-24']] as [string, string][])
      W = Core.sortW(W.concat([sl === 'wed' ? twice(W, d) : skipped(W, cfg, sl, d, '')]));   // другие дни сделаны целиком
    return Core.adapt(W, cfg, 'wed', '2025-11-26');
  };
  const swapped = run((W, d) => session(W, cfg, 'wed', d, 'tbar_row', 'row_machine', true));
  assert.ok(!swapped.props.some(p => p.ex === 'tbar_row' && p.tag === SKIP.tag), JSON.stringify(swapped.props.map(p => p.tag + ' ' + p.ex)));
  assert.ok(swapped.base.items.some(it => it.ex === 'tbar_row'), 'тяга Т-грифа в плане');
  const missed = run((W, d) => skipped(W, cfg, 'wed', d, 'tbar_row'));
  assert.ok(missed.props.some(p => p.ex === 'tbar_row' && p.tag === SKIP.tag && p.drop), 'без замены — «Не делал два раза»');
}));

test('«Заменить в программе»: после тренировки новое упражнение — в этом дне программы на месте прежнего, с теми же подходами; прежнее больше не планируется', () => withDays(3, () => {
  const raw = seedRaw(), cfg = Core.mergeCfg(raw), W = seedW();
  const w = session(W, cfg, 'wed', WED, 'tbar_row', 'row_machine', false), W2 = Core.sortW(W.concat([w]));
  const slots: ProgSlots = Core.currentSlots(W2, cfg), was = Core.clone(slots);
  assert.equal(slots.wed.findIndex(e => e.ex === 'tbar_row'), 3, 'шаблон дня до записи в программу — с прежним упражнением');
  const r = swapWeek(cfg, slots, 'wed', [{ of: 'tbar_row', ex: 'row_machine' }], null, () => assert.fail('своя программа: выравнивания нет'));
  assert.deepEqual(r, { done: [{ of: 'tbar_row', ex: 'row_machine' }], tail: '' });
  assert.deepEqual(slots.wed[3], { ex: 'row_machine', n: 4 });
  assert.deepEqual(Object.assign({}, slots, { wed: was.wed }), was, 'остальное в неделе — как было');
  const cfg2 = Core.mergeCfg(Object.assign({}, raw, { program: { name: 'Своя программа', focus: '', others: '', lean: true, since: Core.addDays(WED, 1), made: WED, slots } }));
  const next = planOf(W2, cfg2, 'wed', Core.addDays(WED, 7)).items;
  assert.equal(next[3].ex, 'row_machine');
  assert.equal(next[3].sets.length, 4);
  assert.ok(next[3].sets.every(s => s.w != null), 'вес — от сегодняшних подходов');
  assert.ok(!next.some(it => it.ex === 'tbar_row'));
  assert.deepEqual(swapWeek(cfg, Core.clone(slots), 'wed', [{ of: 'tbar_row', ex: 'row_machine' }], null, () => {}).done, [], 'прежнего в дне уже нет — замена пропускается');
  assert.deepEqual(swapWeek(cfg, Core.clone(was), 'wed', [{ of: 'tbar_row', ex: 'leg_ext' }], null, () => {}).done, [], 'новое в этом дне уже есть — пропускается');
}));

test('часть подходов сделана в прежнем упражнении: они остаются ему, оставшиеся — «не делал», в план идёт прежнее с полным числом подходов', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), W = seedW();
  const w = Core.fromDoc(WED, JSON.parse(JSON.stringify(Core.toDoc(session(W, cfg, 'wed', WED, 'tbar_row', 'row_machine', true, 2)))));
  const t = w.items.find(it => it.ex === 'tbar_row')!, nu = w.items.find(it => it.ex === 'row_machine')!;
  assert.deepEqual(t.sets.map(s => [s.r != null, !!s.skip]), [[true, false], [true, false], [false, true], [false, true]]);
  assert.equal(nu.sets.length, 2);
  assert.equal(Core.work(t).length, 2, 'в объём по факту — два подхода прежнего');
  const W2 = Core.sortW(W.concat([w])), next = planOf(W2, cfg, 'wed', Core.addDays(WED, 7)).items;
  const t1 = next.find(it => it.ex === 'tbar_row')!;
  assert.equal(next.indexOf(t1), 3);
  assert.equal(t1.sets.length, 4);
  assert.ok(t1.sets.every(s => s.w != null), 'у подходов без повторов — прежний вес');
  assert.ok(!next.some(it => it.ex === 'row_machine'));
  assert.equal(Core.currentSlots(W2, cfg).wed[3].n, 4);
}));

test('программа, которую собрал дневник: замена в программе возвращает мышцам недельный объём до замены, как «Заменить» при сборке', () => withDays(3, () => {
  const cfg = Core.mergeCfg(noBack(withStarter(null)) as never), pr = Core.buildProgram([], cfg, {});
  const d = Core.SLOTS.map(sl => sl.id).find(id => pr.slots[id].some(e => e.ex === 'squat'))!;
  const vol = (s: ProgSlots) => { const pv = Core.progTally(pr.cfg, s).pv; return Object.fromEntries(Core.MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => [m.id, pv[m.id] || 0])); };
  const was = vol(pr.slots), alone: ProgSlots = Core.clone(pr.slots);
  const o = { z: cfg.zones, ignore: cfg.ignore, budget: +pr.budget! || cfg.caps.week, dayCap: cfg.caps.day, time: 0, rest: cfg.rest };
  const r = swapWeek(pr.cfg, pr.slots, d, [{ of: 'squat', ex: 'hip_thrust' }], o, () => {});
  assert.deepEqual(r.done, [{ of: 'squat', ex: 'hip_thrust' }]);
  assert.match(r.tail, /^\. Объём мышц выровнен: .*квадрицепс \+/);
  const now = vol(pr.slots);
  for (const m of Object.keys(now)) assert.ok(Math.abs(now[m] - was[m]) <= SHIFT_MIN + 0.01, m + ': ' + was[m] + ' → ' + now[m]);
  swapWeek(pr.cfg, alone, d, [{ of: 'squat', ex: 'hip_thrust' }], null, () => {});
  assert.ok(vol(alone).quads <= was.quads - 4 + 0.01, '«Вручную» и своя программа: раскладку решает атлет — квадрицепс теряет подходы приседаний');
}));
