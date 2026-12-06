/* «Что-то болит?» перед тренировкой (решение владельца, 6 декабря 2026; core/rules.ts, soreDrop; ui/sore.ts; docs/03, раздел 35). С днями «День N»
   в окне после «Начать тренировку» атлет отмечает мышцы, которые ещё болят: упражнения, где отмеченная мышца основная, уходят из сегодняшней
   тренировки — в записи они «не делал» с пометкой sore, у тренировки — список мышц sore. Ушедшее по боли прошлым разом не служит: в следующий раз
   день идёт по плану от последнего раза, когда упражнение делали; «Не делал два раза» его не считает. Атлет выдуман, данные — примерные из data/.
   С таблицей дней эталона спрашивать нечего, а пометки не читаются.
   Мышца болит долго — за 3 недели отмечена на половине своих тренировок, не меньше трёх раз, первые 2 недели программы не в счёт, — дневник
   снижает ей объём в программе на пятую часть, не ниже 4 в неделю и двух дней (rules.ts, SORE, soreDue; balance.ts, soreCut; ui/sore.ts, soreProgram). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, Ref } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { SKIP } from '../src/core/skips.ts';
import { isSore, SORE, soreDrop, soreDue, soreList, soreMains } from '../src/core/rules.ts';
import { soreCut } from '../src/core/balance.ts';
import type { Cfg, Item, ProgSlots, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedRaw = () => readJson('data/config.json');
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const OFF: Record<string, number> = { mon: 0, wed: 2, fri: 4 };
/** Упражнения ix ушли по боли мышц ms: так их оставляет окно «Что-то болит?» (ui/sore.ts, soreApply) */
const soreOut = (w: Workout, ix: number[], ms: string[]) => { for (const i of ix) { const it = w.items[i]; it.skip = true; it.sore = true; it.sets.forEach(s => { s.r = null; s.skip = true; }); } w.sore = ms; return w; };

/* тренировки по плану дневника после примерного журнала, сделанные по нижней границе; в дне `slot` болит `ms` — его упражнения уходят по боли
   (или, с sore = false, просто «не делал»). Останавливается перед тренировкой дня `slot`, которой предшествуют `times` таких тренировок */
function run(cfg: Cfg, ms: string[], slot: string, times: number, sore = true) {
  let W = seedW(), n = 0;
  const dateOf = (wk: number, sl: string) => Core.addDays(cfg.start!, 7 * (wk - 1) + OFF[sl]);
  const sched: [number, string][] = [[10, 'wed'], [10, 'fri']];
  for (let k = 11; k < 16; k++) for (const sl of ['mon', 'wed', 'fri']) sched.push([k, sl]);
  for (const [wk, sl] of sched) {
    const date = dateOf(wk, sl), A = Core.adapt(W, cfg, sl, date);
    if (sl === slot && n === times) return { W, date, A };
    const items: Item[] = Core.clone(Core.applyAdapt(A, A.off0).items).filter((it: Item) => cfg.ex[it.ex]);
    const w: Workout = { id: date, date, slot: sl, note: '', open: false, items };
    const ix = sl === slot ? soreDrop(cfg, items, ms) : [];
    items.forEach((it, i) => { if (!ix.includes(i)) it.sets.forEach(s => { s.r = it.cyc ? it.cyc.reps : it.range![0]; if (it.cyc) s.q = 2; if (s.w == null) s.w = 10; }); });
    if (ix.length) { soreOut(w, ix, ms); if (!sore) { delete w.sore; ix.forEach(i => delete items[i].sore); } n++; }
    W = Core.sortW(W.concat([w]));
  }
  throw new Error('тренировок с болью меньше ' + times);
}
const setsOf = (items: Item[], ex: string) => { const it = items.find(x => x.ex === ex); return it ? it.sets.map(s => s.w) : null; };

test('в списке — мышцы, которые в сегодняшнем плане основные, в порядке мышц; вне расчёта и гиперэкстензии нет', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), W = seedW(), date = Core.addDays(cfg.start!, 7 * 9 + 2);
  const items = Core.adapt(W, cfg, 'wed', date).base.items;
  const want = Core.MUSCLES.map((m: { id: string }) => m.id).filter((m: string) => items.some(it => soreMains(cfg, it.ex).includes(m)));
  assert.deepEqual(soreList(cfg, items), want);
  assert.ok(want.length > 0);
  /* предплечья и пресс — вне расчёта: болят они или нет, программе всё равно */
  assert.ok(!soreList(cfg, items).includes('forearms') && !soreList(cfg, items).includes('abs'));
  /* упражнение, уже отмеченное «не делал», в список мышц не идёт */
  const one = items.filter(it => soreMains(cfg, it.ex).length).slice(0, 1).map(it => Object.assign({}, it, { skip: true }));
  assert.deepEqual(soreList(cfg, one), []);
  /* гиперэкстензия у программы дневника — для поясницы, по боли она не уходит; выключил её — обычное упражнение */
  const back = Object.assign({}, cfg, { ex: Object.assign({}, cfg.ex, { hyper: { n: 'Гиперэкстензия', m: { glutes: 1, hams: 0.5 } } }), backEx: true }) as Cfg;
  assert.deepEqual([soreMains(back, 'hyper'), soreMains(Object.assign({}, back, { backEx: false }) as Cfg, 'hyper')], [[], ['glutes']]);
}));

test('отмеченная мышца убирает упражнения, где она основная, — и силовой роли тоже; где она помогает — остаются', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw());
  const items = ['bench', 'leg_press', 'incline_db', 'pec_fly', 'leg_ext', 'tri_pushdown', 'lat_pulldown'].map(ex => ({ ex, range: [8, 12], cyc: null, note: '', skip: false, rir: null, sets: [{ w: 20, r: null }] }) as unknown as Item);
  /* грудь: жим лежа, жим под углом, бабочка; трицепс в жимах только помогает — разгибания на блоке остаются */
  assert.deepEqual(soreDrop(cfg, items, ['chest']), [0, 2, 3]);
  assert.deepEqual(soreDrop(cfg, items, ['quads']), [1, 4]);
  assert.deepEqual(soreDrop(cfg, items, ['chest', 'quads']), [0, 1, 2, 3, 4]);
  /* ягодицы в жиме ногами помогают — он остаётся; бицепс в тяге помогает — она тоже */
  assert.deepEqual(soreDrop(cfg, items, ['glutes', 'biceps']), []);
  assert.deepEqual(soreDrop(cfg, items, []), []);
}));

test('запись помнит, что ушло по боли; запись без этого — как у первой версии', () => {
  const it: Item = { ex: 'leg_ext', range: [8, 12], cyc: null, note: '', skip: false, rir: null, sets: [{ w: 40, r: 10 }] } as Item;
  const w: Workout = { id: '2025-09-29', date: '2025-09-29', slot: 'mon', note: '', open: false, items: [it] };
  assert.deepEqual(Core.toDoc(w), Ref.toDoc(w));
  assert.ok(!('sore' in Core.toDoc(w)) && !('sore' in Core.fromDoc(w.id, Core.toDoc(w))));
  const s = soreOut(Core.clone(w), [0], ['quads']), d = Core.toDoc(s), back = Core.fromDoc(w.id, d);
  assert.deepEqual([d.sore, d.items[0].sore, back.sore, back.items[0].sore, back.items[0].skip], [['quads'], true, ['quads'], true, true]);
  /* пометка без «не делал» не пишется и не читается: упражнение сделано */
  const odd = Core.clone(w); odd.items[0].sore = true;
  assert.ok(!('sore' in Core.toDoc(odd).items[0]));
  assert.ok(!('sore' in Core.fromDoc(w.id, Object.assign(Core.toDoc(w), { items: [Object.assign(Core.toDoc(w).items[0], { sore: true })] })).items[0]));
  /* в резервной копии — те же поля: туда и обратно тренировка та же */
  assert.deepEqual(plain(Core.fromDoc(w.id, plain(d))), plain(back));
});

test('в следующий раз день идёт от последнего раза, когда упражнение делали: как будто сегодня его не было', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), { W, date } = run(cfg, ['quads'], 'wed', 1);
  const sore = W.filter(w => w.sore);
  assert.equal(sore.length, 1);
  const out = sore[0].items.filter(isSore).map(it => it.ex);
  assert.ok(out.length > 0 && out.every(ex => soreMains(cfg, ex).includes('quads')), out.join());
  assert.ok(sore[0].items.some(it => !it.skip), 'остальное сделано');
  /* план дня через неделю: у ушедших — подходы и веса, как если бы ушедших в той тренировке не было вовсе */
  const next = Core.plan(W, cfg, 'wed', date).items;
  const before = Core.plan(W.filter(w => w !== sore[0]), cfg, 'wed', date).items;
  for (const ex of out) {
    assert.ok(next.some(it => it.ex === ex), ex + ' остаётся в плане дня');
    assert.deepEqual(setsOf(next, ex), setsOf(before, ex), ex);
  }
  /* без пометки прошлым разом стал бы ушедший: жим ногами шёл бы вверх от веса плана, который не делали (192.5 вместо 170) */
  const asSkip = W.map(w => w === sore[0] ? Object.assign({}, w, { items: w.items.map(it => Object.assign({}, it, { sore: undefined })) }) : w);
  assert.deepEqual(out.filter(ex => JSON.stringify(setsOf(Core.plan(asSkip, cfg, 'wed', date).items, ex)) !== JSON.stringify(setsOf(before, ex))), ['leg_press']);
  /* в статистике упражнения той тренировки нет: подходов в ней не было */
  for (const ex of out) assert.ok(!Core.exStats(W, cfg, ex, Core.program(W, cfg))!.ss.some((x: { date: string }) => x.date === sore[0].date), ex);
}));

test('«Не делал два раза» ушедшее по боли не считает; просто «не делал» два раза — как раньше', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw());
  const a = run(cfg, ['quads'], 'wed', SKIP.times), b = run(cfg, ['quads'], 'wed', SKIP.times, false);
  const gone = (A: typeof a.A) => A.props.filter(p => p.tag === SKIP.tag).map(p => p.ex);
  assert.deepEqual(gone(a.A), [], 'по боли — не пропуск');
  assert.ok(gone(b.A).length > 0, 'те же пропуски без пометки — поправка есть');
}));

test('с таблицей дней эталона спрашивать нечего, а пометки не читаются', () => {
  const cfg = Core.mergeCfg(seedRaw());
  const items = [{ ex: 'leg_ext', range: [8, 12], cyc: null, note: '', skip: true, sore: true, rir: null, sets: [{ w: 40, r: null, skip: true }] } as unknown as Item];
  assert.deepEqual(soreList(cfg, [Object.assign({}, items[0], { skip: false, sore: undefined })]), []);
  assert.equal(isSore(items[0]), false);
});

/* примерный журнал, где квадрицепс болел в двух прошлых «Днях 2» (29 октября и 5 ноября), и сегодняшний «День 2» (12 ноября), где он болит снова:
   три отметки на шести его тренировках за 3 недели — половина */
function longSore(today = true) {
  const cfg = Core.mergeCfg(seedRaw()), date = '2025-11-12';
  let W = seedW();
  for (const w of W) if (['2025-10-29', '2025-11-05'].includes(w.date)) soreOut(w, soreDrop(cfg, w.items, ['quads']), ['quads']);
  const A = Core.adapt(W, cfg, 'wed', date), items: Item[] = Core.clone(Core.applyAdapt(A, A.off0).items).filter((it: Item) => cfg.ex[it.ex]);
  const w: Workout = { id: date, date, slot: 'wed', note: '', open: false, items };
  if (today) soreOut(w, soreDrop(cfg, items, ['quads']), ['quads']);
  items.forEach(it => { if (!it.skip) it.sets.forEach(s => { s.r = 10; if (s.w == null) s.w = 10; }); });
  return { cfg, date, W: Core.sortW(W.concat([w])) };
}
const quadsOf = (cfg: Cfg, slots: ProgSlots) => +(Core.progTally(cfg, slots).pv.quads || 0).toFixed(2);

test('мышца болит долго: половина своих тренировок за 3 недели, от трёх отметок; первые 2 недели программы и 3 недели после снижения не в счёт', () => withDays(3, () => {
  const { cfg, date, W } = longSore();
  assert.deepEqual(soreDue(W, cfg, date, ['quads']), [{ m: 'quads', n: 3, of: 6 }]);
  /* сегодня не болит — проверять нечего; без сегодняшней отметки две из шести — мало */
  assert.deepEqual(soreDue(W, cfg, date, []), []);
  const two = longSore(false);
  assert.deepEqual(soreDue(two.W, two.cfg, date, ['quads']), []);
  /* ещё одна тренировка с разгибаниями ног без отметки: три из семи — меньше половины */
  const more = W.concat([Object.assign(Core.clone(W.find(w => w.date === '2025-11-07')!), { id: '2025-11-10b', date: '2025-11-10' })]);
  assert.deepEqual(soreDue(Core.sortW(more), cfg, date, ['quads']), []);
  /* программа принята: отметки считаются с конца её второй недели, и до снижения нужно ещё 3 недели — самое раннее через 35 дней */
  const prog = (day1: string, sore?: Record<string, string>) => Object.assign({}, cfg, { program: { name: 'п', since: day1, day1, slots: {}, sore } }) as Cfg;
  assert.equal(SORE.calm + SORE.days, 35);
  assert.deepEqual(soreDue(W, prog(Core.addDays(date, -35)), date, ['quads']).map(x => x.m), ['quads']);
  assert.deepEqual(soreDue(W, prog(Core.addDays(date, -34)), date, ['quads']), []);
  /* после снижения — снова не раньше чем через 3 недели */
  assert.deepEqual(soreDue(W, prog('2025-01-06', { quads: Core.addDays(date, -20) }), date, ['quads']), []);
  assert.deepEqual(soreDue(W, prog('2025-01-06', { quads: Core.addDays(date, -21) }), date, ['quads']).map(x => x.m), ['quads']);
  /* снижение другой мышцы счёт квадрицепса не сбрасывает */
  assert.deepEqual(soreDue(W, prog('2025-01-06', { chest: Core.addDays(date, -1) }), date, ['quads']).map(x => x.m), ['quads']);
  /* с таблицей дней эталона правила нет */
  useDays(null, true);
  assert.deepEqual(soreDue(W, cfg, date, ['quads']), []);
}));

test('снижение объёма: на пятую часть, не меньше подхода, не ниже 4 в неделю и двух дней; только упражнения, где мышца основная', () => withDays(3, () => {
  const { cfg, W } = longSore(), slots = Core.currentSlots(W, cfg);
  /* примерная неделя: квадрицепс 10 — разгибания ног по 3 подхода в двух днях и жим ногами (базовое, число подходов задаёт цель) */
  const r = soreCut(cfg, slots, 'quads')!;
  assert.deepEqual([r.from, r.to, quadsOf(cfg, r.slots)], [10, 8, 8]);
  const changed = (['mon', 'wed', 'fri'] as const).flatMap(d => slots[d].filter((e, i) => JSON.stringify(e) !== JSON.stringify(r.slots[d][i])).map(e => d + ':' + e.ex));
  assert.deepEqual(changed, ['wed:leg_ext', 'fri:leg_ext']);
  assert.ok(!(['mon', 'wed', 'fri'] as const).some(d => r.slots[d].some(e => 'chg' in e)), 'пометок кнопок в программе нет');
  /* 15 → 12; не ниже 4: 5 → 4, а 4 не трогается */
  const hack: Cfg = Object.assign({}, cfg, { ex: Object.assign({}, cfg.ex, { hack: { n: 'Гакк-приседания', m: { quads: 1, glutes: 1 } } }) });
  const big: ProgSlots = { mon: [{ ex: 'leg_ext', n: 4 }, { ex: 'hack', n: 4 }], wed: [{ ex: 'leg_ext', n: 4 }], fri: [{ ex: 'hack', n: 3 }] };
  assert.deepEqual([quadsOf(hack, big), quadsOf(hack, soreCut(hack, big, 'quads')!.slots)], [15, 12]);
  assert.equal(quadsOf(hack, soreCut(hack, { mon: [{ ex: 'leg_ext', n: 3 }], wed: [{ ex: 'leg_ext', n: 2 }], fri: [] }, 'quads')!.slots), 4);
  assert.equal(soreCut(hack, { mon: [{ ex: 'leg_ext', n: 2 }], wed: [{ ex: 'leg_ext', n: 2 }], fri: [] }, 'quads'), null);
  /* последний подход упражнения уходит, только если у мышцы остаётся два дня: разгибания ног в «Дне 2» — единственные там на квадрицепс */
  const two: ProgSlots = { mon: [{ ex: 'leg_ext', n: 1 }, { ex: 'hack', n: 4 }], wed: [{ ex: 'leg_ext', n: 1 }], fri: [] }, t = soreCut(hack, two, 'quads')!;
  assert.deepEqual([quadsOf(hack, t.slots), t.slots.wed.map(e => e.ex + ':' + e.n).join()], [5, 'leg_ext:1']);
  assert.equal((['mon', 'wed', 'fri'] as const).filter(d => t.slots[d].some(e => soreMains(hack, e.ex).includes('quads'))).length, 2);
}));
