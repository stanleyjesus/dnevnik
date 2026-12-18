/* Свой шаг упражнения (просьба владельца, 18 декабря 2026: «во время тренировки можно было поменять шаг веса у упражнения, если там например необычный
   тренажер или блок и программа запомнила изменения для этого упражнения»). С днями «День N» шаг, поставленный в идущей тренировке, хранится в справочнике
   профиля полем wstep и действует вместо шага снаряда; у «Штанги», «EZ-грифа» и «Без снаряда» шаг всегда 2.5 — своего нет; лёгкий день идёт шагом
   своего базового; вес плана — на сетке своего шага. С таблицей дней эталона поле не читается (core/rules.ts, ownStep; docs/03, раздел 38) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { applyRoles, asStored, barFix, ownOf, stepHome } from '../src/core/rules.ts';
import type { Cfg, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const W: Workout[] = Core.sortW((readJson('data/workouts.json') as { date: string }[]).map(d => Core.fromDoc(d.date, d)));
const DATE = '2025-11-12';
/** примерный профиль; разгибания ног (тренажёр по названию) — со своим шагом, если он задан; жим лежа — на штанге */
function raw(own: Record<string, number>) {
  const r = readJson('data/config.json');
  r.ex.bench = Object.assign({}, r.ex.bench, { gear: 'barbell' });
  for (const [id, v] of Object.entries(own)) r.ex[id] = Object.assign({}, r.ex[id], { wstep: v });
  return r;
}
const seen = (c: Cfg, slot: string) => plain(Core.applyAdapt(Core.adapt(W, c, slot, DATE)));
const legExt = (c: Cfg, slot: string) => seen(c, slot).items.find(it => it.ex === 'leg_ext')!;

test('с днями «День N» свой шаг упражнения — вместо шага снаряда, у остальных упражнений снаряда шаг прежний', () => withDays(3, () => {
  const r = raw({ leg_ext: 5 }), keep = JSON.stringify(r), c = Core.mergeCfg(r);
  assert.equal(Core.gearOf(c, 'leg_ext'), 'machine');
  assert.deepEqual([c.ex.leg_ext.step, c.ex.leg_ext.wstep, ownOf(c, 'leg_ext'), Core.stepOf(W, c, 'leg_ext')], [5, 5, 5, 5]);
  assert.deepEqual([c.gear.machine.step, c.ex.leg_curl_lying.step, Core.stepOf(W, c, 'leg_curl_lying'), ownOf(c, 'leg_curl_lying')], [2.5, 2.5, 2.5, 0]);
  assert.equal(JSON.stringify(r), keep, 'записи при чтении не меняются');
  /* вес на сетке своего шага: к ближнему «шаг × n», ровно посередине — вниз */
  assert.deepEqual([47.5, 48, 52.4, 52.6].map(w => barFix(c, 'leg_ext', w)), [45, 50, 50, 55]);
  assert.deepEqual([barFix(c, 'leg_curl_lying', 47.5)], [47.5], 'без своего шага вес плана не трогается');
}));

test('с днями «День N» план идёт шагом упражнения: веса записей прежнего шага встают на его сетку, остальные упражнения — как без него', () => withDays(3, () => {
  const a = Core.mergeCfg(raw({})), b = Core.mergeCfg(raw({ leg_ext: 5 }));
  /* среда: в прошлый раз 50 × 10, 47.5 × 12, 45 × 7 — без своего шага 50, 50, 42.5; с шагом 5 — 50, 50, 40 */
  assert.deepEqual(legExt(a, 'wed').sets.map(s => s.w), [50, 50, 42.5]);
  assert.deepEqual(legExt(b, 'wed').sets.map(s => s.w), [50, 50, 40]);
  for (const sl of ['mon', 'wed', 'fri']) {
    const x = legExt(b, sl);
    if (x) assert.ok(x.sets.every(s => s.w! % 5 === 0), sl + ': ' + x.sets.map(s => s.w));
    const pa = seen(a, sl), pb = seen(b, sl);
    assert.deepEqual(pb.items.filter(it => it.ex !== 'leg_ext'), pa.items.filter(it => it.ex !== 'leg_ext'), sl);
  }
}));

test('своего шага нет у «Штанги», «EZ-грифа» и «Без снаряда», у гиперэкстензии и с таблицей дней эталона', () => {
  withDays(3, () => {
    const r = raw({ bench: 5, barbell_curl: 1, leg_press: 5 });   // жим ногами — без снаряда (по названию не угадать)
    const c = Core.mergeCfg(r);
    assert.deepEqual(['bench', 'barbell_curl', 'leg_press'].map(id => Core.gearOf(c, id)), ['barbell', 'g_small', 'none']);
    assert.deepEqual(['bench', 'barbell_curl', 'leg_press'].map(id => [c.ex[id].wstep, ownOf(c, id), Core.stepOf(W, c, id), stepHome(c, id)]),
      [[undefined, 0, 2.5, null], [undefined, 0, 2.5, null], [undefined, 0, 2.5, null]]);
    assert.equal(stepHome(c, 'leg_ext'), 'leg_ext', 'тренажёр — шаг меняется');
    const rh = raw({ hyperext: 5 });
    rh.ex.hyperext = Object.assign({ n: 'Гиперэкстензия', pat: 'hinge', m: { erectors: 1 }, gear: 'machine' }, rh.ex.hyperext);
    const hx = Object.assign(Core.mergeCfg(rh), { backEx: true });   // гиперэкстензия, которую ставит сборка дневника
    assert.deepEqual([Core.gearOf(hx, 'hyperext'), stepHome(hx, 'hyperext')], ['machine', null], 'гиперэкстензия — без веса, шаг не меняется');
  });
  /* таблица дней эталона: поле не читается, шаг — от снаряда */
  const c = Core.mergeCfg(raw({ leg_ext: 5 }));
  assert.deepEqual([c.ex.leg_ext.step, 'wstep' in c.ex.leg_ext, ownOf(c, 'leg_ext'), stepHome(c, 'leg_ext')], [2.5, false, 0, null]);
  assert.deepEqual(plain(Core.adapt(W, c, 'wed', DATE)), plain(Core.adapt(W, Core.mergeCfg(raw({})), 'wed', DATE)));
});

test('лёгкий день идёт шагом своего базового; смена роли и справочник «как сохранён» свой шаг не теряют', () => withDays(3, () => {
  const r = raw({});
  r.ex.leg_press = Object.assign({}, r.ex.leg_press, { gear: 'machine', wstep: 5 });
  r.ex.leg_press_light = { n: 'Жим ногами — лёгкий день', mode: 'light', of: 'leg_press', pat: 'knee', m: r.ex.leg_press.m };
  r.ex.leg_ext = Object.assign({}, r.ex.leg_ext, { wstep: 5 });
  const c = Core.mergeCfg(r);
  assert.deepEqual([c.ex.leg_press.mode, c.ex.leg_press.round, c.ex.leg_press.wstep], ['cycle', 5, 5]);
  assert.deepEqual([c.ex.leg_press_light.round, 'wstep' in c.ex.leg_press_light, ownOf(c, 'leg_press_light')], [5, false, 5]);
  assert.deepEqual([stepHome(c, 'leg_press'), stepHome(c, 'leg_press_light')], ['leg_press', 'leg_press'], 'шаг лёгкого дня задаётся у базового');
  /* роль «по двойной прогрессии» и обратно: шаг упражнения остаётся */
  applyRoles(c, { on: [], plain: true });
  assert.deepEqual([c.ex.leg_press.mode, c.ex.leg_press.step, c.ex.leg_press.stored], [undefined, 5, 'cycle']);
  const st = asStored(c);
  assert.deepEqual([st.ex.leg_press.mode, st.ex.leg_press.round, st.ex.leg_press.wstep, st.ex.leg_press_light.round], ['cycle', 5, 5, 5]);
  applyRoles(c, { on: ['leg_ext'], plain: false });
  assert.deepEqual([c.ex.leg_ext.mode, c.ex.leg_ext.round, c.ex.leg_ext.wstep], ['cycle', 5, 5]);
}));

test('шаг, равный нулю или не числом, не читается: шаг снаряда', () => withDays(3, () => {
  for (const v of [0, -5, 'abc', null]) {
    const r = raw({}); r.ex.leg_ext = Object.assign({}, r.ex.leg_ext, { wstep: v });
    const c = Core.mergeCfg(r);
    assert.deepEqual([c.ex.leg_ext.step, 'wstep' in c.ex.leg_ext, ownOf(c, 'leg_ext')], [2.5, false, 0], String(v));
  }
}));
