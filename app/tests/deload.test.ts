/* Разгрузка неделей (решение владельца, 2 декабря 2026, вариант «Починить»; core/rules.ts, DELOAD; docs/03, раздел 31). С днями «День N» признаки
   общей усталости — те же, что в первой версии, но по ним начинается неделя разгрузки: 7 дней от первой разгрузочной тренировки в каждом дне половина
   подходов на весах прошлого раза, запас на повтор больше, у тяжёлого и лёгкого дня — тоже половина подходов тем же весом. Тренировка этой недели
   помечена dl: план после неё берёт подходы и веса из тренировки до неё, в прогресс и признаки усталости она не идёт, новая неделя — не раньше чем
   через 28 дней от начала прошлой. Раньше план брал число подходов из разгрузочной тренировки, и они не возвращались, а разгрузка шла несколько
   тренировок подряд и каждый раз снова делила подходы пополам. Атлет выдуман. С таблицей дней эталона — как у эталона. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, Ref } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { DELOAD, dlState } from '../src/core/rules.ts';
import type { Cfg, Item, SetRec, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const iso = (d0: string, add: number) => { const d = new Date(d0 + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
const MON = '2025-09-01', D0 = iso(MON, 28), F0 = iso(MON, 32), D1 = iso(MON, 35);
const SIX = ['incline_db', 'pec_fly', 'lat_pulldown', 'row_machine', 'lat_raise_db', 'tri_pushdown'];
/** настройка примерного профиля: жим лежа — тяжёлый день «Силы», его лёгкий день — в пятницу */
const raw0 = () => {
  const r = readJson('data/config.json');
  r.ex.bench = Object.assign({}, r.ex.bench, { goal: 'auto' });
  r.ex.bench_light = { n: 'Жим лежа — лёгкий день', mode: 'light', of: 'bench', pat: 'h_push', m: r.ex.bench.m };
  return r;
};
const cfg0 = (): Cfg => Core.mergeCfg(raw0());
const item = (ex: string, sets: SetRec[], cyc: Item['cyc'] = null, more?: Partial<Item>): Item => Object.assign({ ex, range: cyc ? null : [8, 12], cyc, note: '', skip: false, rir: null, sets }, more || {}) as Item;
const x3 = (w: number, r: number, q?: number): SetRec[] => [{ w, r }, { w, r }, q == null ? { w, r } : { w, r, q }];
const wo = (date: string, slot: string, items: Item[]): Workout => ({ id: date, date, slot, note: '', open: false, items });
/** Четыре недели: в понедельник шесть упражнений, разгибания ног (только по понедельникам) и тяжёлый день жима, в пятницу — шесть и лёгкий день;
    оба дня растут на повтор раз в две недели, а в последний понедельник и в последнюю пятницу все шесть просели на два повтора — две тренировки
    подряд (monDrop = false — только пятница) */
function history(monDrop = true): Workout[] {
  const W: Workout[] = [];
  for (let k = 0; k < 4; k++) {
    W.push(wo(iso(MON, 7 * k), 'mon', SIX.map(ex => item(ex, x3(20, monDrop && k === 3 ? 9 : 10 + (k >> 1)))).concat([item('leg_ext', x3(40, 12)), item('bench', x3(90, 4, 2), { pct: 83, reps: 4 }, { tm: 108.43 })])));
    W.push(wo(iso(MON, 7 * k + 4), 'fri', SIX.map(ex => item(ex, x3(20, k === 3 ? 7 : 8 + (k >> 1)))).concat([item('bench_light', x3(80, 8), { pct: 75, reps: 8 }, { tm: 108.43 })])));
  }
  return W;
}
/** Тренировка по плану дневника: веса плана, повторы — reps, у тяжёлого дня в последнем подходе запас q; по плану недели разгрузки — с пометкой dl */
function train(W: Workout[], cfg: Cfg, slot: string, date: string, reps: (ex: string) => number, q = 2): Workout[] {
  const a = Core.adapt(W, cfg, slot, date), sel = Core.applyAdapt(a, a.off0);
  const items = sel.items.map(it => Object.assign({}, it, { sets: it.sets.map((s, i): SetRec => {
    const o: SetRec = { w: s.w == null ? 20 : s.w, r: it.cyc ? it.cyc.reps : reps(it.ex) };
    if (it.cyc && i === it.sets.length - 1) o.q = q;
    return o;
  }) }));
  const w = wo(date, slot, items);
  if (a.dlw) w.dl = true;
  return Core.sortW(W.concat([w]));
}
const sets = (items: Item[]) => Object.fromEntries(items.map(it => [it.ex, it.sets.map(s => s.w)]));
const tags = (W: Workout[], cfg: Cfg, slot: string, date: string) => [...new Set(Core.adapt(W, cfg, slot, date).props.map(p => p.tag.split(' · ')[0]))].sort();
/** Неделя разгрузки записана: понедельник и пятница по её плану, повторов на один меньше, у тяжёлого дня запас 5 */
const deloaded = (cfg: Cfg) => {
  let W = train(history(), cfg, 'mon', D0, ex => ex === 'leg_ext' ? 11 : 10, 5);
  W = train(W, cfg, 'fri', F0, () => 8, 5);
  return W;
};

test('признаки усталости — неделя разгрузки: половина подходов на весах прошлого раза, у тяжёлого и лёгкого дня тоже', () => withDays(3, () => {
  const cfg = cfg0(), W = history(), a = Core.adapt(W, cfg, 'mon', D0);
  assert.deepEqual(DELOAD, { days: 7, every: 28, rir: 1 });
  /* в последнюю пятницу шесть упражнений из семи стали слабее прошлой пятницы, а в понедельник до неё — шесть из семи слабее прошлого понедельника */
  assert.deepEqual([a.deload, a.worse, a.of, a.dlw], [true, 6, 7, { start: D0, end: iso(D0, 6), first: true }]);
  /* по три подхода — два, на прошлых весах: разгибания ног не идут вверх, жим лежа — 2 × 4 на весе прошлого раза */
  assert.deepEqual(sets(Core.applyAdapt(a, a.off0).items), Object.assign(Object.fromEntries(SIX.map(ex => [ex, [20, 20]])), { leg_ext: [40, 40], bench: [90, 90] }));
  assert.deepEqual(tags(W, cfg, 'mon', D0), ['Разгрузка']);
  assert.ok(a.props.find(p => p.ex === 'pec_fly')!.notes[0].endsWith('запас на повтор больше'));
  /* пятница той же недели: разгрузка идёт и без признаков; подходов — половина от обычной пятницы, а не от разгрузочного понедельника */
  const W1 = train(W, cfg, 'mon', D0, () => 10, 5), b = Core.adapt(W1, cfg, 'fri', F0), base = Core.plan(W1, cfg, 'fri', F0);
  assert.ok(W1.find(w => w.date === D0)!.dl, 'тренировка по плану недели разгрузки помечена');
  assert.deepEqual([b.deload, b.dlw], [true, { start: D0, end: iso(D0, 6), first: false }]);
  assert.deepEqual(base.items.map(it => it.sets.length), [3, 3, 3, 3, 3, 3, 3]);
  const light = base.items.find(it => it.ex === 'bench_light')!.sets[0].w;
  assert.deepEqual(sets(Core.applyAdapt(b, b.off0).items), Object.assign(Object.fromEntries(SIX.map(ex => [ex, [20, 20]])), { bench_light: [light, light] }));
  /* в неделю разгрузки — ни прибавок, ни проверки запаса до отказа */
  assert.deepEqual([b.adds.length, tags(W1, cfg, 'fri', F0)], [0, ['Разгрузка']]);
}));

test('после недели разгрузки — прежние подходы и веса, как будто её не было; перерывом она не считается', () => withDays(3, () => {
  const cfg = cfg0(), W = deloaded(cfg), a = Core.adapt(W, cfg, 'mon', D1);
  assert.deepEqual(W.filter(w => w.dl).map(w => w.date), [D0, F0]);
  /* признаки усталости ещё видны (последняя пятница без разгрузки — та, что просела), но новая неделя — не раньше чем через 28 дней */
  assert.deepEqual([a.deload, a.dlw, dlState(W, D1)], [false, undefined, { on: null, can: false }]);
  /* план понедельника — тот же, что без недели разгрузки: по три подхода, веса идут от понедельника до неё */
  const without = W.filter(w => !w.dl);
  assert.deepEqual(plain(Core.plan(W, cfg, 'mon', D1)), plain(Core.plan(without, cfg, 'mon', D1)));
  assert.deepEqual(Core.plan(W, cfg, 'mon', D1).items.map(it => it.sets.length), [3, 3, 3, 3, 3, 3, 3, 3]);
  /* раньше: разгрузочная тренировка была шаблоном дня — по два подхода, а тяжёлый день считался от запаса 5 в разгрузке */
  const asNormal = W.map(w => Object.assign({}, w, { dl: undefined }));
  assert.deepEqual(Core.plan(asNormal, cfg, 'mon', D1).items.filter(it => SIX.includes(it.ex)).map(it => it.sets.length), [2, 2, 2, 2, 2, 2]);
  assert.notDeepEqual(sets(Core.plan(asNormal, cfg, 'mon', D1).items).bench, sets(Core.plan(W, cfg, 'mon', D1).items).bench);
  /* разгибания ног — только по понедельникам: последний обычный понедельник был 14 дней назад, но неделя разгрузки — не перерыв: вес идёт вверх, а не остаётся прежним, как «После перерыва» */
  assert.deepEqual(sets(Core.applyAdapt(a, a.off0).items).leg_ext, [42.5, 42.5, 42.5]);
  assert.ok(!tags(W, cfg, 'mon', D1).includes('После перерыва'), tags(W, cfg, 'mon', D1).join());
  /* в статистике упражнения тренировок недели разгрузки нет: она нарочно легче, рекордов, спада и признаков усталости в ней не ищут */
  const s = Core.exStats(W, cfg, 'incline_db', Core.program(W, cfg))!;
  assert.deepEqual([s.n, s.ss.some(x => x.date === D0 || x.date === F0)], [8, false]);
  /* недельный объём — по факту: разгрузочные подходы в нём есть */
  const dl = W.filter(w => w.dl), n = dl.reduce((k, w) => k + w.items.reduce((m, it) => m + it.sets.length, 0), 0);
  assert.equal(Object.values(Core.volume(dl, cfg)).reduce((k, x) => k + x.sets, 0), n);
}));

test('новая неделя разгрузки — не раньше чем через 28 дней от начала прошлой', () => withDays(3, () => {
  const cfg = cfg0();
  let W = deloaded(cfg);
  W = train(W, cfg, 'mon', D1, ex => ex === 'leg_ext' ? 12 : 10);
  W = train(W, cfg, 'fri', iso(D1, 4), () => 9);
  W = train(W, cfg, 'mon', iso(D1, 7), ex => ex === 'leg_ext' ? 12 : 10);
  W = train(W, cfg, 'fri', iso(D1, 11), () => 6);                  // снова спад
  /* через 21 день: признаки есть, разгрузки нет */
  const a = Core.adapt(W, cfg, 'mon', iso(D0, 21));
  assert.ok(a.of >= 6 && a.worse >= a.of / 2, a.worse + ' из ' + a.of);
  assert.deepEqual([a.deload, dlState(W, iso(D0, 21)).can], [false, false]);
  W = train(W, cfg, 'mon', iso(D0, 21), ex => ex === 'leg_ext' ? 12 : 8);   // и ещё: спад и в понедельник,
  W = train(W, cfg, 'fri', iso(D0, 25), () => 5);                              // и в пятницу — две тренировки подряд
  /* через 28 дней — новая неделя разгрузки */
  const b = Core.adapt(W, cfg, 'mon', iso(D0, 28));
  assert.deepEqual([b.deload, b.dlw], [true, { start: iso(D0, 28), end: iso(D0, 34), first: true }]);
}));

test('одна тренировка слабее прошлой — ещё не усталость: разгрузка — когда признаки видны две проверки подряд', () => withDays(3, () => {
  /* решение владельца 6 декабря 2026, «Две малые правки»: запас отмечают с ошибкой около повтора (Halperin и соавт., 2022) — около 3% по Эпли,
     больше порога 2%, поэтому одна просевшая тренировка бывает от шума. Просела только пятница: признаки видны, недели разгрузки нет */
  const cfg = cfg0(), W = history(false), a = Core.adapt(W, cfg, 'mon', D0);
  assert.deepEqual([a.deload, a.worse, a.of, a.dlw], [false, 6, 7, undefined]);
  assert.ok(!tags(W, cfg, 'mon', D0).includes('Разгрузка'), tags(W, cfg, 'mon', D0).join());
  /* понедельник после неё снова слабее — вторая проверка подряд: неделя разгрузки */
  const W1 = W.concat([wo(D0, 'mon', SIX.map(ex => item(ex, x3(20, 9))).concat([item('leg_ext', x3(40, 12)), item('bench', x3(90, 4, 2), { pct: 83, reps: 4 }, { tm: 108.43 })]))]);
  const b = Core.adapt(W1, cfg, 'fri', F0);
  assert.deepEqual([b.deload, b.dlw], [true, { start: F0, end: iso(F0, 6), first: true }]);
}));

test('неделя разгрузки — 7 дней от первой разгрузочной тренировки; тренировка через неделю и позже начинает новую', () => withDays(3, () => {
  const W = [wo('2025-09-29', 'mon', []), wo('2025-10-03', 'fri', []), wo('2025-11-03', 'mon', [])].map(w => Object.assign(w, { dl: true }));
  assert.deepEqual(dlState(W, '2025-10-05'), { on: { start: '2025-09-29', end: '2025-10-05' }, can: false });
  assert.deepEqual(dlState(W, '2025-10-06'), { on: null, can: false });
  assert.deepEqual(dlState(W, '2025-10-27'), { on: null, can: true });
  assert.deepEqual(dlState(W, '2025-11-05'), { on: { start: '2025-11-03', end: '2025-11-09' }, can: false });
  /* идущая тренировка неделю не начинает */
  assert.deepEqual(dlState([Object.assign(wo('2025-09-29', 'mon', []), { dl: true, open: true })], '2025-09-30'), { on: null, can: true });
}));

test('запись помнит неделю разгрузки; запись без неё — как у первой версии', () => {
  const w = wo('2025-09-29', 'mon', [item('pec_fly', x3(20, 9))]);
  assert.deepEqual(Core.toDoc(w), Ref.toDoc(w));
  assert.ok(!('dl' in Core.toDoc(w)) && !('dl' in Core.fromDoc(w.id, Core.toDoc(w))));
  const d = Core.toDoc(Object.assign({}, w, { dl: true }));
  assert.deepEqual([d.dl, Core.fromDoc(w.id, d).dl], [true, true]);
});

test('с таблицей дней эталона пометка не читается: разгрузка — как у эталона', () => {
  const W = withDays(3, () => deloaded(cfg0())), RC = Ref.mergeCfg(raw0()), cfg = Core.mergeCfg(raw0());
  for (const [slot, date] of [['mon', D1], ['fri', iso(D1, 4)]]) {
    const a = Core.adapt(W, cfg, slot, date), r = Ref.adapt(W, RC, slot, date), pick = (x: { deload: boolean; worse: number; of: number; props: { tag: string; sets: unknown[] }[] }) => plain({ deload: x.deload, worse: x.worse, of: x.of, props: x.props.map(p => [p.tag, p.sets]) });
    assert.deepEqual(pick(a), pick(r), slot);
    assert.equal(a.dlw, undefined);
  }
});
