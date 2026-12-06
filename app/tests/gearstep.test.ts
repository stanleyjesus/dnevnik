/* Шаг, который атлет не задаёт (просьба владельца, 6 декабря 2026: «в каждом зале стандартный гриф 20 килограмм … и шаг по блинам 2,5 килограмма»).
   С днями «День N» у «Штанги», «Мелкой штанги» и «Без снаряда» шаг всегда 2.5: шаг, сохранённый раньше или пришедший с копией, не читается,
   запись остаётся как есть. При шаге 2.5 всё считается, как раньше по умолчанию. Шаг тренажёра, блока, гантелей и своих снарядов — свой, как раньше.
   С таблицей дней эталона — как в эталоне (core/rules.ts, FIXED_STEP; docs/03, раздел 5) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { FIXED_STEP, fixedStep, quietGear } from '../src/core/rules.ts';
import type { Cfg, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
/** примерный профиль: жим лежа и становая — на штанге, бицепс со штангой — на «Мелкой штанге» (сам), и свои шаги из записей */
function raw(gear: Record<string, unknown> | null) {
  const r = readJson('data/config.json');
  r.ex.bench = Object.assign({}, r.ex.bench, { gear: 'barbell' });
  r.ex.x_dl = { n: 'Становая тяга', pat: 'hinge', m: { hams: 1, glutes: 1, erectors: 0.5 }, gear: 'barbell' };
  r.ex.x_odd = { n: 'Толкание саней', pat: 'knee', m: { quads: 1, glutes: 0.5 } };   // по названию снаряд не угадать — «без снаряда»
  if (gear) r.gear = gear;
  return r;
}
const OWN = { barbell: { step: 5 }, g_small: { n: 'Мелкая штанга', step: 1.25, bar: 10 }, none: { step: 1 }, dumbbell: { step: 1 }, machine: { step: 5 }, cable: { step: 1.25 }, belt: { n: 'Пояс', step: 0.5 } };
const steps = (c: Cfg) => Object.fromEntries(Object.entries(c.gear).map(([id, g]) => [id, g.step]));
const W: Workout[] = Core.sortW((readJson('data/workouts.json') as { date: string }[]).map(d => Core.fromDoc(d.date, d)));
const DATE = '2025-11-12';

test('с днями «День N» шаг штанги, «Мелкой штанги» и «Без снаряда» — 2.5, что бы ни лежало в записях; остальные снаряды — свой шаг', () => withDays(3, () => {
  assert.deepEqual(plain(FIXED_STEP), { barbell: 2.5, g_small: 2.5, none: 2.5 });
  assert.deepEqual(['barbell', 'g_small', 'none', 'machine', 'dumbbell'].map(fixedStep), [2.5, 2.5, 2.5, null, null]);
  assert.deepEqual(['barbell', 'g_small', 'none', 'machine'].map(quietGear), [true, false, false, false]);   // на «Упражнениях» нет только «Штанги»
  const r = raw(OWN), keep = JSON.stringify(r), c = Core.mergeCfg(r);
  assert.deepEqual(steps(c), { machine: 5, cable: 1.25, barbell: 2.5, dumbbell: 1, g_small: 2.5, belt: 0.5, none: 2.5 });
  assert.deepEqual(plain(c.gear.g_small), { n: 'Мелкая штанга', step: 2.5, bar: 10 });           // гриф — свой, шаг — 2.5
  assert.equal(JSON.stringify(r), keep, 'записи не переписываются: прежний шаг остаётся в них');
  /* упражнения берут шаг снаряда: базовое — округление, двойная прогрессия — шаг */
  assert.deepEqual([c.ex.bench.round, c.ex.x_dl.step, c.ex.barbell_curl.step, c.ex.x_odd.step, Core.gearOf(c, 'x_odd')], [2.5, 2.5, 2.5, 2.5, 'none']);
  assert.deepEqual(['bench', 'x_dl', 'barbell_curl', 'x_odd'].map(id => Core.stepOf(W, c, id)), [2.5, 2.5, 2.5, 2.5]);
}));

/** план дня с поправками дневника — то, что видит атлет */
const seen = (c: Cfg, slot: string) => plain(Core.applyAdapt(Core.adapt(W, c, slot, DATE)));
const OLD = { barbell: { step: 5 }, g_small: { step: 1 }, none: { step: 1.25 } };

test('с днями «День N» старый шаг штанги в записях ничего не меняет: план тот же, что без него', () => withDays(3, () => {
  const a = Core.mergeCfg(raw(null)), b = Core.mergeCfg(raw(OLD));
  for (const sl of Core.SLOTS) assert.deepEqual(seen(b, sl.id), seen(a, sl.id), sl.n);
}));

test('с таблицей дней эталона шаг каждого снаряда — из записей, как в эталоне', () => {
  assert.deepEqual(['barbell', 'g_small', 'none'].map(fixedStep), [null, null, null]);
  assert.equal(quietGear('barbell'), false);
  const c = Core.mergeCfg(raw(OWN));
  assert.deepEqual(steps(c), { machine: 5, cable: 1.25, barbell: 5, dumbbell: 1, g_small: 1.25, belt: 0.5, none: 1 });
  assert.deepEqual([c.ex.bench.round, c.ex.x_dl.step, c.ex.x_odd.step], [5, 5, 1]);
  /* и план с этим шагом другой: проверка выше что-то проверяет */
  const a = Core.mergeCfg(raw(null)), b = Core.mergeCfg(raw(OLD));
  assert.ok(Core.SLOTS.some(sl => JSON.stringify(seen(a, sl.id)) !== JSON.stringify(seen(b, sl.id))));
});
