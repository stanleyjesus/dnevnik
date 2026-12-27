/* «Что-то болит?» перед тренировкой (решение владельца, 6 декабря 2026; core/rules.ts, soreDrop; ui/sore.ts; docs/03, раздел 35). С днями «День N»
   в окне после «Начать тренировку» атлет отмечает мышцы, которые ещё болят: упражнения, где отмеченная мышца основная, уходят из сегодняшней
   тренировки — в записи они «не делал» с пометкой sore, у тренировки — список мышц sore. Ушедшее по боли прошлым разом не служит: в следующий раз
   день идёт по плану от последнего раза, когда упражнение делали; «Не делал два раза» его не считает. Атлет выдуман, данные — примерные из data/.
   С таблицей дней эталона спрашивать нечего, а пометки не читаются.
   Мышца болит долго — за 3 недели отмечена на половине своих тренировок, не меньше трёх раз (отметки подряд, пока она не тренировалась, — одна),
   первые 2 недели программы не в счёт, — дневник
   снижает ей объём в программе на пятую часть, не ниже 4 в неделю и двух дней (rules.ts, SORE, soreDue; balance.ts, soreCut; ui/sore.ts, soreProgram). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, Ref } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { SKIP } from '../src/core/skips.ts';
import { isSore, SORE, soreDrop, soreDue, soreList, soreLow, soreMains } from '../src/core/rules.ts';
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

/* отметки подряд, между которыми мышца не тренировалась, — одна (выбор владельца «Подряд — одна», 27 декабря 2026): травма на 1–3 недели
   объём не снижает, снижение — когда мышца тренировалась и болит снова. В примерном журнале квадрицепс — в среду и пятницу, сегодня
   «День 2», 12 ноября, он болит; в окне 3 недель — шесть его тренировок, с 24 октября */
test('отметки «болит» подряд, пока мышца не тренировалась, — одна', () => withDays(3, () => {
  const cfg = Core.mergeCfg(seedRaw()), date = '2025-11-12';
  /* болит в даты sore; в даты skip упражнения на квадрицепс просто «не делал»; в даты kept отмечен, но упражнения сделаны (вернул в тренировку) */
  const due = (sore: string[], skip: string[] = [], kept: string[] = []) => {
    const W = seedW();
    for (const w of W) {
      if (sore.includes(w.date)) soreOut(w, soreDrop(cfg, w.items, ['quads']), ['quads']);
      if (kept.includes(w.date)) w.sore = ['quads'];
      if (skip.includes(w.date)) for (const i of soreDrop(cfg, w.items, ['quads'])) { const it = w.items[i]; it.skip = true; it.sets.forEach(x => { x.r = null; x.skip = true; }); }
    }
    const w: Workout = { id: date, date, slot: 'wed', note: '', open: false, items: Core.clone(W.find(x => x.date === '2025-10-15')!.items) };
    soreOut(w, soreDrop(cfg, w.items, ['quads']), ['quads']);
    return soreDue(Core.sortW(W.concat([w])), cfg, date, ['quads']);
  };
  /* по пятницам квадрицепс тренировался — три отметки, снижение */
  assert.deepEqual(due(['2025-10-29', '2025-11-05']), [{ m: 'quads', n: 3, of: 6 }]);
  /* по пятницам «не делал» — между отметками мышца не тренировалась: одна */
  assert.deepEqual(due(['2025-10-29', '2025-11-05'], ['2025-10-31', '2025-11-07']), []);
  /* болит на каждой тренировке 3 недели — одна (раньше было бы шесть из шести) */
  assert.deepEqual(due(['2025-10-24', '2025-10-29', '2025-10-31', '2025-11-05', '2025-11-07']), []);
  /* два раза подряд — одна, дальше тренировалась и болит снова: три */
  assert.deepEqual(due(['2025-10-24', '2025-10-29', '2025-11-05']), [{ m: 'quads', n: 3, of: 6 }]);
  /* подряд с 22 октября, до окна: отметки 24 и 29 октября — та же, что до окна, в счёт две — мало */
  assert.deepEqual(due(['2025-10-22', '2025-10-24', '2025-10-29', '2025-11-05']), []);
  /* отмечен, но упражнения сделаны — мышца тренировалась, следующая отметка в счёт */
  assert.deepEqual(due(['2025-10-24', '2025-10-29', '2025-11-05'], [], ['2025-10-31', '2025-11-07']), [{ m: 'quads', n: 3, of: 6 }]);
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

/* Разбор «болит 1–2–3 раза подряд» (21 декабря 2026): ушедшее по боли — с подходами плана того дня, а снижение объёма держится до новой программы */
test('упражнение без истории, ушедшее по боли, в следующий раз — с подходами плана того дня, а не ноль', () => withDays(3, () => {
  const cfg0 = Core.mergeCfg(seedRaw()), W0 = seedW(), date = Core.addDays(cfg0.start!, 7 * 9 + 2);
  /* новая программа сегодня: в «Дне 2» — гакк-приседания, которых в журнале нет */
  const slots = Core.currentSlots(W0, cfg0);
  slots.wed = slots.wed.concat([{ ex: 'hack', n: 3 }]);
  const cfg: Cfg = Object.assign({}, cfg0, { ex: Object.assign({}, cfg0.ex, { hack: Object.assign({}, cfg0.ex.leg_ext, { n: 'Гакк-приседания', m: { quads: 1, glutes: 1 } }) }), program: { name: 'п', focus: '', others: '', made: date, since: date, day1: date, slots } });
  const A = Core.adapt(W0, cfg, 'wed', date), items: Item[] = Core.clone(Core.applyAdapt(A, A.off0).items).filter((it: Item) => cfg.ex[it.ex]);
  const w: Workout = { id: date, date, slot: 'wed', note: '', open: false, items }, ix = soreDrop(cfg, items, ['quads']);
  assert.ok(ix.includes(items.findIndex(it => it.ex === 'hack')), 'гакк ушёл по боли');
  const planned = Object.fromEntries(ix.map(i => [items[i].ex, items[i].sets.length]));
  soreOut(w, ix, ['quads']);
  items.forEach(it => { if (!it.skip) it.sets.forEach(s => { s.r = it.cyc ? it.cyc.reps : it.range![0]; if (it.cyc) s.q = 2; if (s.w == null) s.w = 10; }); });
  const W = Core.sortW(W0.concat([w])), next = Core.plan(W, cfg, 'wed', Core.addDays(date, 7)).items;
  /* в следующий раз гакк — снова три подхода, вес подберёт атлет; раньше было ноль подходов, «не делал» при «Завершить» и «Не делал два раза» */
  assert.deepEqual(setsOf(next, 'hack'), [null, null, null]);
  for (const ex of Object.keys(planned)) assert.equal(next.find(it => it.ex === ex)!.sets.length, planned[ex], ex + ': подходов — как в плане того дня');
}));

test('снижение за долгую боль держится: «Мало объёма» его не возвращает, а после новой отметки подходов столько же', () => withDays(3, () => {
  const { cfg: c0, date, W: W0 } = longSore(), r = soreCut(c0, Core.currentSlots(W0, c0), 'quads')!;
  /* так программу пишет дневник после «Завершить» (ui/sore.ts, soreProgram); без пометки sore — та же неделя, принятая руками */
  const mk = (sore: boolean): Cfg => Object.assign({}, c0, { program: Object.assign({ name: 'Своя программа', focus: '', others: '', made: date, since: Core.addDays(date, 1), slots: r.slots }, sore ? { sore: { quads: date } } : {}) });
  const go = (cfg: Cfg, W: Workout[], slot: string, d: string, ms: string[] = []) => {
    const A = Core.adapt(W, cfg, slot, d), items: Item[] = Core.clone(Core.applyAdapt(A, A.off0).items).filter((it: Item) => cfg.ex[it.ex]);
    const w: Workout = { id: d, date: d, slot, note: '', open: false, items };
    if (ms.length) soreOut(w, soreDrop(cfg, items, ms), ms);
    items.forEach(it => { if (!it.skip) it.sets.forEach(s => { s.r = it.cyc ? it.cyc.reps : it.range![1]; if (it.cyc) s.q = 2; if (s.w == null) s.w = 10; }); });
    return { A, items, W: Core.sortW(W.concat([w])) };
  };
  const ext = (items: Item[]) => items.find(it => it.ex === 'leg_ext')!.sets.length;
  /* квадрицепс 8 — ниже рабочей зоны: без пометки «Мало объёма» сразу возвращает разгибаниям ног третий подход */
  const plainFri = go(mk(false), W0, 'fri', '2025-11-14');
  assert.deepEqual([ext(plainFri.items), plainFri.A.props.some(p => p.ex === 'leg_ext' && p.tag === 'Мало объёма')], [3, true]);
  /* со снижением — как мышце на минимальном объёме: два подхода, и в «Дне 2», где квадрицепс снова болит, — тоже */
  const cfg = mk(true);
  let s = go(cfg, W0, 'fri', '2025-11-14');
  assert.deepEqual([ext(s.items), s.A.props.some(p => p.tag === 'Мало объёма' && (cfg.ex[p.ex].m || {}).quads >= 1)], [2, false]);
  s = go(cfg, s.W, 'mon', '2025-11-17');
  s = go(cfg, s.W, 'wed', '2025-11-19', ['quads']);
  assert.equal(ext(s.items), 2);
  s = go(cfg, s.W, 'fri', '2025-11-21');
  s = go(cfg, s.W, 'mon', '2025-11-24');
  /* после новой отметки — подходы плана того дня, а не последнего раза до снижения */
  s = go(cfg, s.W, 'wed', '2025-11-26');
  assert.equal(ext(s.items), 2);
  assert.equal(quadsOf(cfg, Core.currentSlots(s.W, cfg)), 8);
  /* до новой программы: «Принять» пишет её без пометки sore — дальше обычные правила; с таблицей дней эталона правила нет */
  assert.deepEqual([soreLow(cfg), soreLow(mk(false))], [{ quads: 1 }, {}]);
  useDays(null, true);
  assert.deepEqual(soreLow(cfg), {});
}));

test('«После перерыва» — веса прошлого раза без повышения, а подходов столько, сколько в плане', () => withDays(3, () => {
  const cfg0 = Core.mergeCfg(seedRaw()), date = '2025-11-12';
  /* в «Дне 2» две недели перерыва: последний раз жим гантелей под углом был 22 октября, 4 подхода; программа, принятая сегодня, ставит 3 */
  const W = seedW().filter(w => !(w.slot === 'wed' && ['2025-10-29', '2025-11-05'].includes(w.date)));
  const last = W.filter(w => w.slot === 'wed').slice(-1)[0].items.find(it => it.ex === 'incline_db')!;
  const slots = Core.currentSlots(W, cfg0);
  slots.wed = slots.wed.map(e => e.ex === 'incline_db' ? { ex: e.ex, n: 3 } : e);
  const cfg: Cfg = Object.assign({}, cfg0, { program: { name: 'п', focus: '', others: '', made: date, since: date, slots } });
  const A = Core.adapt(W, cfg, 'wed', date), p = A.props.find(x => x.ex === 'incline_db')!;
  assert.equal(p.tag, 'После перерыва');
  assert.deepEqual(p.sets.map(x => x.w), last.sets.filter(x => !x.warm).slice(0, 3).map(x => x.w));
  /* с таблицей дней эталона — как у эталона: подходов, сколько было в прошлый раз */
  useDays(null, true);
  const R = Core.adapt(W, cfg, 'wed', date).props.find(x => x.ex === 'incline_db')!;
  assert.deepEqual([R.tag, R.sets.length], ['После перерыва', 4]);
}));
