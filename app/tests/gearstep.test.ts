/* Шаг, который атлет не задаёт (просьба владельца, 6 декабря 2026: «в каждом зале стандартный гриф 20 килограмм … и шаг по блинам 2,5 килограмма»).
   С днями «День N» у «Штанги», «Мелкой штанги» и «Без снаряда» шаг всегда 2.5: шаг, сохранённый раньше или пришедший с копией, не читается,
   запись остаётся как есть. При шаге 2.5 всё считается, как раньше по умолчанию. Шаг тренажёра, блока, гантелей и своих снарядов — свой, как раньше.
   С таблицей дней эталона — как в эталоне (core/rules.ts, FIXED_STEP; docs/03, раздел 5) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { FIXED_STEP, fixedStep, quietGear, zonesOf } from '../src/core/rules.ts';
import { EZ_WAS, STARTER, STARTER_GEAR, ezNames, lowName, starterMissing, starterOf, withStarter } from '../src/core/starter.ts';
import { pasteMatch } from '../src/core/paste.ts';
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
  assert.deepEqual(plain(c.gear.g_small), { n: 'EZ-гриф', step: 2.5, bar: 10 });           // гриф — свой, шаг — 2.5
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

/* EZ-гриф (просьба владельца, 6 декабря 2026: «мелкую штангу переименуй в EZ-гриф, а соответствующие ей упражнения … тоже на EZ-штангу»; starter.ts, EZ_WAS) */
test('EZ-гриф: снаряд и упражнения на нём — с новыми названиями; профиль с прежними читается с новыми, записи не меняются; прежние названия узнаются', () => {
  assert.equal(STARTER_GEAR.g_small.n, 'EZ-гриф');
  assert.deepEqual([STARTER.barbell_curl.n, STARTER.preacher_curl.n, STARTER.skullcrusher.n], ['Бицепс с EZ-штангой стоя', 'Сгибания рук на скамье Скотта с EZ-штангой', 'Французский жим лежа с EZ-штангой']);   // скамья Скотта — владелец: «перенеси тоже»
  assert.deepEqual(Object.keys(EZ_WAS), Object.keys(STARTER).filter(id => STARTER[id].gear === 'g_small'), 'прежнее название — у каждого упражнения на EZ-грифе');
  /* прежние названия узнаются: старый профиль, копия, программа текстом */
  assert.deepEqual(['Бицепс со штангой стоя', 'Французский жим лежа', 'Сгибания рук на скамье Скотта', 'Бицепс с EZ-штангой стоя'].map(n => starterOf('x', n)), ['barbell_curl', 'skullcrusher', 'preacher_curl', 'barbell_curl']);
  assert.ok(!starterMissing({ x1: { n: 'Бицепс со штангой стоя' }, x2: { n: 'французский жим лежа' }, x3: { n: 'Сгибания рук на скамье Скотта' } }).some(id => STARTER[id].gear === 'g_small'), 'не добавляются вторым разом');
  /* «EZ» внутри фразы — заглавными; места, которые бережёт атлет, — те же */
  assert.deepEqual([lowName('EZ-гриф'), lowName('Бицепс с EZ-штангой стоя'), lowName('Жим лежа')], ['EZ-гриф', 'бицепс с EZ-штангой стоя', 'жим лежа']);
  assert.deepEqual(Object.keys(EZ_WAS).map(id => zonesOf(STARTER[id].n)), Object.values(EZ_WAS).map(n => zonesOf(n)));
  const raw: { ex: Record<string, any>; small?: boolean } = { ex: {
    barbell_curl: { n: 'Бицепс со штангой стоя', pat: 'iso', m: { biceps: 1 }, mode: 'cycle' },                                     // без снаряда: на EZ-гриф дневник кладёт сам
    barbell_curl_light: { n: 'Бицепс со штангой стоя — лёгкий день', pat: 'iso', m: { biceps: 1 }, mode: 'light', of: 'barbell_curl' },
    skullcrusher: { n: 'Французский жим лежа', pat: 'iso', m: { triceps: 1 }, gear: 'barbell' },
    x_curl: { n: 'Подъём штанги на бицепс', pat: 'iso', m: { biceps: 1 } },                                                       // своё название — как есть
    x_ez: { n: 'Тяга EZ-штанги к подбородку', pat: 'v_push', m: { delt_side: 1 } }                                                  // «EZ» в названии — на EZ-гриф
  } };
  const before = JSON.stringify(raw), names = (c: Cfg) => Object.keys(raw.ex).map(id => c.ex[id].n);
  withDays(3, () => {
    const c = Core.mergeCfg(raw);
    assert.deepEqual(names(c), ['Бицепс с EZ-штангой стоя', 'Бицепс с EZ-штангой стоя — лёгкий день', 'Французский жим лежа с EZ-штангой', 'Подъём штанги на бицепс', 'Тяга EZ-штанги к подбородку']);
    assert.deepEqual(['barbell_curl', 'skullcrusher', 'x_curl', 'x_ez'].map(id => Core.gearOf(c, id)), ['g_small', 'g_small', 'g_small', 'g_small']);
    assert.equal(c.gear.g_small.n, 'EZ-гриф');
    assert.equal(JSON.stringify(raw), before, 'записи не меняются: названия — при чтении');
    const fresh = withStarter(null);
    assert.equal(ezNames(fresh), fresh, 'встроенный список уже с новыми названиями — менять нечего');
    /* атлет переложил бицепс на блок: это то же упражнение встроенного списка — название новое, как в новом профиле */
    const own = plain(raw) as typeof raw; own.small = true; own.ex.barbell_curl.gear = 'cable';
    assert.equal(Core.mergeCfg(own).ex.barbell_curl.n, 'Бицепс с EZ-штангой стоя');
    /* своё упражнение с прежним названием на гантелях — не EZ: название остаётся */
    const db = plain(raw) as typeof raw; db.ex = { x_fr: { n: 'Французский жим лежа', pat: 'iso', m: { triceps: 1 }, gear: 'dumbbell' } };
    assert.equal(Core.mergeCfg(db).ex.x_fr.n, 'Французский жим лежа');
    /* примерные данные: бицепс со штангой — на EZ-грифе с новым названием */
    assert.equal(Core.mergeCfg(readJson('data/config.json')).ex.barbell_curl.n, 'Бицепс с EZ-штангой стоя');
    /* программа текстом: прежнее и новое название, короче по смыслу — то же упражнение */
    const st = Core.mergeCfg(withStarter(null)), m = (n: string) => pasteMatch(st, n);
    assert.deepEqual(['Бицепс со штангой стоя', 'Бицепс со штангой', 'бицепс с EZ-штангой', 'Французский жим', 'Французский жим лежа', 'Жим штанги лёжа'].map(m),
      ['barbell_curl', 'barbell_curl', 'barbell_curl', 'skullcrusher', 'skullcrusher', 'bench']);
  });
  /* с таблицей дней эталона — как в записях */
  assert.deepEqual(names(Core.mergeCfg(raw)), Object.values(raw.ex).map(e => e.n));
  assert.equal(Core.mergeCfg(readJson('data/config.json')).ex.barbell_curl.n, 'Бицепс со штангой стоя');
});
