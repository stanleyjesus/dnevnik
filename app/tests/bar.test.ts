/* Вес пустого грифа (просьба владельца, 2 декабря 2026): снаряд «Мелкая штанга» — короткий гриф 8 кг для бицепса со штангой и французского жима.
   Вес на нём — только «гриф + шаг × n» (8, 10.5, 13, 15.5 при шаге 2.5) и не легче грифа: стартовый вес, план, поправки, вес по ходу тренировки,
   разминка и дни силовой роли. Это точность веса, а не методика: правила считают как раньше, меняется только округление (rules.ts, SMALL_BAR).
   Только с днями «День N»; с таблицей дней эталона вес грифа не читается, у снарядов без грифа — всё как было */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { STARTER, smallMove, smallOwn, withStarter } from '../src/core/starter.ts';
import { OLY_BAR, SMALL_BAR, backOf, barFix, barOf, cycleMove, cycleNext, fromMax, liveOf, liveSets, olyBar, onBar, warmPlan } from '../src/core/rules.ts';
import type { ExDef, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
type Raw = { ex: Record<string, ExDef>; gear?: Record<string, { n?: string; step?: number; bar?: number }>; small?: boolean; [k: string]: unknown };
const starter = (): Raw => plain(withStarter(null)) as Raw;
const docs = (list: { date: string; slot: string; items: { ex: string; rng?: string; cyc?: string; sets: string }[] }[]): Workout[] => Core.sortW(list.map(d => Core.fromDoc(d.date, d)));

test('«Мелкая штанга»: гриф 8 кг, шаг 2.5; бицепс со штангой и французский жим лежат на ней; в каждом профиле с днями «День N»', () => withDays(3, () => {
  assert.deepEqual(SMALL_BAR, { id: 'g_small', n: 'EZ-гриф', step: 2.5, bar: 8 });
  assert.deepEqual(Object.keys(STARTER).filter(id => STARTER[id].gear === 'g_small'), ['barbell_curl', 'preacher_curl', 'skullcrusher']);   // скамья Скотта — с 6 декабря 2026 (EZ-гриф)
  const cfg = Core.mergeCfg(starter());
  /* после встроенных снарядов, со своим грифом; название встроенное — не переименовывается и не убирается */
  assert.deepEqual(Core.gearList(cfg).map(g => g.id), ['machine', 'cable', 'barbell', 'dumbbell', 'g_small', 'g_pullup']);
  assert.deepEqual(plain(cfg.gear.g_small), { n: 'EZ-гриф', step: 2.5, bar: 8 });
  assert.deepEqual(['barbell_curl', 'skullcrusher', 'preacher_curl', 'bench', 'db_bench'].map(id => barOf(cfg, id)), [8, 8, 8, 20, 0]);   // жим лежа — олимпийский гриф (13 декабря 2026), гантели — без грифа
  /* профиль, где «Мелкой штанги» нет в записях (примерные данные): она есть, и бицепс со штангой атлета дневник читает лежащим на ней (smallMove, ниже) */
  const sample = Core.mergeCfg(readJson('data/config.json'));
  assert.deepEqual(plain(sample.gear.g_small), { n: 'EZ-гриф', step: 2.5, bar: 8 });
  assert.equal(Core.gearOf(sample, 'barbell_curl'), 'g_small');
  assert.equal(barOf(sample, 'barbell_curl'), 8);
  /* свой гриф из записей, шаг — всегда 2.5 (просьба владельца, 6 декабря 2026; gearstep.test.ts); неверные значения — по умолчанию */
  const own = starter(); own.gear = Object.assign({}, own.gear, { g_small: { n: 'Мелкая штанга', step: 1.25, bar: 10 } });
  assert.deepEqual(plain(Core.mergeCfg(own).gear.g_small), { n: 'EZ-гриф', step: 2.5, bar: 10 });
  own.gear!.g_small = { bar: -3, step: 0 };
  assert.deepEqual(plain(Core.mergeCfg(own).gear.g_small), { n: 'EZ-гриф', step: 2.5, bar: 8 });
}));

test('с таблицей дней эталона гриф не читается: «Мелкая штанга» из записей — свой снаряд, без записи её нет', () => {
  const cfg = Core.mergeCfg(starter());
  assert.deepEqual(plain(cfg.gear.g_small), { n: 'EZ-гриф', step: 2.5, own: true });
  assert.equal(barOf(cfg, 'barbell_curl'), 0);
  assert.equal(Core.mergeCfg(readJson('data/config.json')).gear.g_small, undefined);
  /* и упражнения не перекладываются: бицепс со штангой примерных данных — на «Штанге», по названию */
  assert.equal(Core.gearOf(Core.mergeCfg(readJson('data/config.json')), 'barbell_curl'), 'barbell');
});

test('дневник сам кладёт бицепс со штангой и французский жим профиля на «Мелкую штангу», пока атлет не выбрал снаряд сам', () => withDays(3, () => {
  const raw: Raw = {
    ex: {
      barbell_curl: { n: 'Бицепс со штангой стоя', pat: 'iso', m: { biceps: 1 } },                       // без снаряда в записи: «Штанга» по названию
      skullcrusher: { n: 'Французский жим лежа', pat: 'iso', m: { triceps: 1 }, gear: 'barbell', step: 2.5 },  // «Штанга» выбрана, шаг старой версии
      x_curl: { n: 'Подъём штанги на бицепс', pat: 'iso', m: { biceps: 1 } },                             // своё, не из списка: по названию
      x_fr: { n: 'Французский жим', pat: 'iso', m: { triceps: 1 } },                                        // своё, без снаряда: «без снаряда» только потому, что снаряда нет
      x_fr_db: { n: 'Французский жим с гантелями', pat: 'iso', m: { triceps: 1 } },                         // на гантелях — не трогается
      x_fr_none: { n: 'Французский жим сидя', pat: 'iso', m: { triceps: 1 }, gear: 'none' },               // «без снаряда» выбрал атлет
      x_preacher: { n: 'Подъём штанги на бицепс на скамье Скотта', pat: 'iso', m: { biceps: 1 } },          // скамья Скотта со штангой — тоже (6 декабря 2026)
      preacher_curl: { n: 'Сгибания рук со штангой на скамье Скотта', pat: 'iso', m: { biceps: 1 }, gear: 'barbell' },
      bench: { n: 'Жим лежа', pat: 'push', m: { chest: 1 }, gear: 'barbell', mode: 'cycle' }
    }
  };
  const before = JSON.stringify(raw), cfg = Core.mergeCfg(raw);
  const on = (c: typeof cfg) => Object.keys(raw.ex).map(id => Core.gearOf(c, id));
  assert.deepEqual(on(cfg), ['g_small', 'g_small', 'g_small', 'g_small', 'dumbbell', 'none', 'g_small', 'g_small', 'barbell']);
  assert.deepEqual([cfg.ex.skullcrusher.step, barOf(cfg, 'x_curl')], [2.5, 8], 'шаг — снаряда, гриф 8');
  assert.equal(JSON.stringify(raw), before, 'записи не меняются: перенос — при чтении');
  const m = smallMove(raw);
  assert.deepEqual(m.moved, ['barbell_curl', 'skullcrusher', 'x_curl', 'x_fr', 'x_preacher', 'preacher_curl']);
  assert.deepEqual(plain(m.raw.gear!.g_small), { n: 'EZ-гриф', step: 2.5, bar: 8 });
  assert.equal(m.raw.ex.skullcrusher.step, undefined, 'шаг старой версии уходит, как у кнопки «Разложить по снарядам»');
  /* лёгкий день не перекладывается: его гриф — гриф базового */
  const lt: Raw = { ex: { barbell_curl: { n: 'Бицепс со штангой стоя', pat: 'iso', m: { biceps: 1 }, mode: 'cycle' }, barbell_curl_light: { n: 'Бицепс со штангой стоя — лёгкий день', pat: 'iso', m: { biceps: 1 }, mode: 'light', of: 'barbell_curl' } } };
  assert.deepEqual([smallMove(lt).moved, barOf(Core.mergeCfg(lt), 'barbell_curl_light')], [['barbell_curl'], 8]);
  /* атлет сам переложил бицепс со штангой на «Штангу» (кнопка «Добавить» в «Упражнениях»): перенос записан, отметка small — дальше дневник их не трогает */
  const own = plain(raw) as Raw;
  smallOwn(own); own.ex.barbell_curl.gear = 'barbell';
  assert.equal(own.small, true);
  const after = Core.mergeCfg(own);
  assert.deepEqual(on(after), ['barbell', 'g_small', 'g_small', 'g_small', 'dumbbell', 'none', 'g_small', 'g_small', 'barbell']);
  assert.deepEqual([smallMove(own).moved, barOf(after, 'barbell_curl')], [[], 20]);   // на «Штанге» — олимпийский гриф (13 декабря 2026)
  /* отметка второй раз ничего не меняет */
  const again = plain(own) as Raw; smallOwn(again);
  assert.deepEqual(again, own);
  /* с таблицей дней эталона — как в записях */
  useDays(null, true);
  assert.deepEqual(on(Core.mergeCfg(raw)), ['barbell', 'barbell', 'barbell', 'none', 'dumbbell', 'none', 'barbell', 'barbell', 'barbell']);
}));

test('вес на снаряде с грифом: вниз, к ближнему и вверх до «гриф + шаг × n», не легче грифа', () => {
  const at = (x: number) => [onBar(x, 2.5, 8, -1), onBar(x, 2.5, 8, 0), onBar(x, 2.5, 8, 1)];
  assert.deepEqual([7, 9, 10, 10.5, 11.7, 12, 12.5, 15].map(at), [[8, 8, 8], [8, 8, 10.5], [8, 10.5, 10.5], [10.5, 10.5, 10.5], [10.5, 10.5, 13], [10.5, 13, 13], [10.5, 13, 13], [13, 15.5, 15.5]]);
  /* ровно посередине — вниз */
  assert.equal(onBar(9.25, 2.5, 8, 0), 8);
  /* гриф кратен шагу — веса те же, что от нуля, но не легче грифа */
  assert.deepEqual([onBar(31, 2.5, 20, -1), onBar(12, 2.5, 20, -1)], [30, 20]);
});

test('стартовый вес и план двойной прогрессии — на «гриф + шаг × n»; вес, записанный до грифа, — к ближнему на сетке', () => withDays(3, () => {
  const raw = starter();
  raw.ex.barbell_curl.max = 20; raw.ex.skullcrusher.work = 10; raw.ex.skullcrusher.workR = 10;
  const cfg = Core.mergeCfg(raw);
  /* максимум 20: на середину 8–12 с запасом 1 по Эпли 13.85 — вниз до 13, а не 12.5; названный рабочий вес 10 — к ближнему 10.5, это всё ещё «рабочий» */
  assert.deepEqual([plain(Core.startOf([], cfg, 'barbell_curl')), plain(Core.startOf([], cfg, 'skullcrusher'))], [{ w: 13, src: 'max' }, { w: 10.5, src: 'work' }]);
  assert.deepEqual([fromMax(20, [8, 12], 1, 2.5, 8), fromMax(20, [8, 12], 1, 2.5)], [13, 12.5]);
  /* прибавка шагом от веса на сетке остаётся на сетке; 12.5, записанное до грифа, план ставит к ближнему — 13 */
  const W = docs([{ date: '2026-03-02', slot: 'mon', items: [{ ex: 'barbell_curl', rng: '8-12', sets: '10.5x12@1 10.5x16@1 12.5x9@1' }] }]);
  assert.deepEqual(Core.makeItem(W, cfg, 'barbell_curl', 'mon', '2026-03-04').sets.map(s => s.w), [10.5, 13, 13]);
  const A = Core.adapt(W, cfg, 'mon', '2026-03-04');
  assert.deepEqual(Core.applyAdapt(A, A.off0).items.find(it => it.ex === 'barbell_curl')!.sets.map(s => s.w), [10.5, 13, 13]);
  assert.deepEqual([barFix(cfg, 'barbell_curl', 12.5), barFix(cfg, 'barbell_curl', 10), barFix(cfg, 'tbar_row', 12.3), barFix(cfg, 'barbell_curl', null)], [13, 10.5, 12.3, null]);   // Т-бар — без грифа
}));

test('вес по ходу тренировки: легче и тяжелее — на «гриф + шаг × n», на пустом грифе легче некуда', () => {
  /* 13 × 5 в 8–12: по Эпли на 9 повторов — 11.7; без грифа 10, с грифом 8 кг — 10.5 */
  assert.deepEqual([liveOf({ w: 13, r: 5 }, [8, 12], 1, 2.5, 8), liveOf({ w: 13, r: 5 }, [8, 12], 1, 2.5)], [{ w: 10.5, dir: -1 }, { w: 10, dir: -1 }]);
  assert.equal(liveOf({ w: 8, r: 5 }, [8, 12], 1, 2.5, 8), null);
  assert.deepEqual(liveOf({ w: 13, r: 16 }, [8, 12], 1, 2.5, 8), { w: 15.5, dir: 1 });
  assert.deepEqual(liveSets([{ w: 13, r: 5 }, { w: 13, r: null }, { w: 13, r: null }], [13, 13, 13], [false, false, false], [8, 12], 1, 2.5, 8).w, [13, 10.5, 10.5]);
  /* день силовой роли: запас 4 — тяжелее, отказ — легче; на пустом грифе легче некуда */
  assert.deepEqual([cycleMove({ w: 13, r: 6, q: 4 }, 6, 2, 2.5, false, 8), cycleMove({ w: 13, r: 6, q: 0 }, 6, 2, 2.5, false, 8), cycleMove({ w: 8, r: 6, q: 0 }, 6, 2, 2.5, false, 8)], [15.5, 10.5, null]);
  /* следующий раз после отказа — на 5% ниже, к ближнему на сетке, не тяжелее последнего подхода */
  assert.equal(cycleNext([{ w: 20.5, r: 6, q: 0 }], 6, 2, 2.5, 6, false, 8)!.w, 18);
  assert.deepEqual(backOf({ w: 30.5, r: null }, 2.5, null, 8), { w: 28, reps: 6 });
});

test('разминка «Р»: не легче пустого грифа и на «гриф + шаг × n»', () => withDays(3, () => {
  const cfg = Core.mergeCfg(starter()), w = (L: ReturnType<typeof warmPlan>) => L.map(x => [x.w, x.r]);
  /* без грифа при 13 кг было бы 5 × 6 и 10 × 3 — легче пустого грифа; с грифом — один подход на пустом грифе */
  assert.deepEqual(w(warmPlan(cfg, 'barbell_curl', 2, 13, 2.5)), [[8, 6]]);
  assert.deepEqual(w(warmPlan(cfg, 'tbar_row', 2, 13, 2.5)), [[5, 6], [10, 3]]);   // тяга Т-бара — на «Штанге», но пишут блины: без грифа
  assert.deepEqual(w(warmPlan(cfg, 'barbell_curl', 2, 25.5, 2.5)), [[10.5, 6], [18, 3]]);   // 80% — 20.4: вниз до 18
  /* работа на пустом грифе — разминать нечего */
  assert.deepEqual(warmPlan(cfg, 'barbell_curl', 2, 8, 2.5), []);
}));

test('олимпийский гриф 20 кг: на «Штанге» вес не легче пустого грифа — разминка румынской тяги при 25 кг — 20 × 6 (ошибка, найдена владельцем 13 декабря 2026)', () => withDays(3, () => {
  const raw = starter();
  raw.ex.x_good = { n: 'Гуд морнинг', pat: 'hinge', m: { hams: 1 }, gear: 'barbell' };                // своё на «Штанге» — гриф с блинами
  raw.ex.x_tbar = { n: 'Тяга Т-бар узким хватом', pat: 'h_pull', m: { upper_back: 1 }, gear: 'barbell' };  // пишут блины — без грифа
  raw.ex.x_plate = { n: 'Наклоны с блином', pat: 'hinge', m: { hams: 1 }, gear: 'barbell' };
  raw.ex.rdl.max = 25;
  const cfg = Core.mergeCfg(raw), w = (L: ReturnType<typeof warmPlan>) => L.map(x => [x.w, x.r]);
  assert.equal(OLY_BAR, 20);
  assert.deepEqual(['rdl', 'bench', 'squat', 'deadlift', 'ohp', 'hip_thrust', 'barbell_row', 'incline_bench', 'close_grip_bench', 'wrist_curl', 'x_good'].map(id => barOf(cfg, id)), Array(11).fill(20));
  /* тяга Т-бара и гиперэкстензия лежат на «Штанге», но вес у них — блины; гантели, тренажёр — без грифа, EZ-гриф — свой */
  assert.deepEqual(['tbar_row', 'back_ext', 'x_tbar', 'x_plate', 'db_rdl', 'leg_press', 'barbell_curl'].map(id => barOf(cfg, id)), [0, 0, 0, 0, 0, 0, 8]);
  assert.deepEqual([olyBar(cfg, 'rdl'), olyBar(cfg, 'tbar_row'), olyBar(cfg, 'barbell_curl')], [true, false, false]);
  /* случай владельца: рабочий вес 25 — было 12.5 × 6 и 20 × 3, теперь один подход на пустом грифе */
  assert.deepEqual(w(warmPlan(cfg, 'rdl', 2, 25, 2.5)), [[20, 6]]);
  assert.deepEqual(w(warmPlan(cfg, 'rdl', 2, 35, 2.5)), [[20, 6], [27.5, 3]], '50% — 17.5: пустой гриф, 80% — как было');
  assert.deepEqual(w(warmPlan(cfg, 'bench', 4, 30, 2.5)), [[20, 6], [22.5, 2], [25, 1]], '40% и 60% — пустой гриф один раз');
  assert.deepEqual(warmPlan(cfg, 'rdl', 2, 20, 2.5), [], 'работа на пустом грифе — разминать нечего');
  assert.deepEqual(w(warmPlan(cfg, 'bench', 4, 100, 2.5)), [[40, 6], [60, 4], [75, 2], [90, 1]], 'от грифа далеко — как было');
  /* и в других правилах: стартовый вес от максимума, вес по ходу тренировки, вес следующего раза после отказа — не легче 20 */
  assert.deepEqual([plain(Core.startOf([], cfg, 'rdl')), fromMax(25, [6, 10], 2, 2.5)], [{ w: 20, src: 'max' }, 17.5]);
  assert.deepEqual([liveOf({ w: 22.5, r: 2 }, [6, 10], 2, 2.5, 20), liveOf({ w: 22.5, r: 2 }, [6, 10], 2, 2.5)], [{ w: 20, dir: -1 }, { w: 17.5, dir: -1 }]);
  assert.deepEqual([cycleNext([{ w: 20, r: 3, q: 0 }], 4, 2, 2.5, 4, false, 20)!.w, cycleNext([{ w: 20, r: 3, q: 0 }], 4, 2, 2.5, 4, false)!.w], [20, 17.5]);
  /* с таблицей дней эталона гриф не читается — как у эталона */
  useDays(null, true);
  const ref = Core.mergeCfg(raw);
  assert.deepEqual([barOf(ref, 'rdl'), w(warmPlan(ref, 'rdl', 2, 25, 2.5))], [0, [[12.5, 6], [20, 3]]]);
}));

test('бицепс со штангой в силовой роли: вес тяжёлого и лёгкого дня — на «гриф + шаг × n»', () => withDays(3, () => {
  const raw = starter();
  raw.ex.barbell_curl.max = 60;
  const pr = Core.buildProgram([], Core.mergeCfg(raw), { focus: 'barbell_curl', strength: true, budget: 80 }), cfg = pr.cfg;
  assert.equal(barOf(cfg, 'barbell_curl_light'), 8, 'лёгкий день — гриф своего движения');
  /* шаг 2.5 к максимуму 60 — 4%: прямые подходы; 79% от 60 — 47.4: к ближнему 48, а не 47.5; лёгкий 75% (с 4 декабря 2026, до него 71%) — 45: 45.5, а не 45 */
  const c = Core.planCycle([], cfg, 'barbell_curl'), l = Core.planLight([], cfg, 'barbell_curl_light');
  assert.deepEqual([c.scheme, c.pct, c.w, l.pct, l.w], ['straight', 79, 48, 75, 45.5]);
}));
