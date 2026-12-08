/* Цели «Силы» и «Гибрида» (решение владельца, 24 ноября 2026, пункт 8 вопросов сборки; docs/03, раздел 15.4; docs/04, раздел 3.3в).
   С днями «День N» «базовое» — роль в программе: по проценту идёт только цель — одно упражнение из списка или «Пауэрлифтерская тройка».
   Под «Силой» остальные базовые справочника — обычные многосуставные по двойной прогрессии, под «Гибридом» — как ставит переключатель.
   Цели, которой нет в справочнике, сборка берёт из встроенного. Числа на примерных данных — те же, что в docs/04, раздел 3.3в. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { DAY_E, DAY_H, DAY_L, DL_LIGHT, EASY_AIM, ISO, ISO_LIGHT, SOLO, TARGETS, TRIAD, TRIAD_DAYS } from '../src/core/strength.ts';
import { asStored, backFree, canTarget, isoLift, programRoles, soloDaysOf, soloWide, targetIds, targetName, targetOf, triadIds } from '../src/core/rules.ts';
import { STARTER_GEAR, withStarter } from '../src/core/starter.ts';
import { forceMode, lostMode, mixText, modeAfter, modeKey, soloText, triadOk } from '../src/ui/goal.ts';
import type { BuildOpts, Cfg, ExDef, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; gear?: Record<string, { n: string; step: number }>; program?: Record<string, unknown> };
type Built = ReturnType<typeof Core.buildProgram>;
const seedRaw = (): Raw => noBack(readJson('data/config.json'));
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
/* справочник так, как его читает приложение — с днями «День N»: предплечья вне расчёта (вывод 2 аудита) и другие правила mergeCfg. Не вызывать внутри withDays */
const appCfg = (raw: Raw): Cfg => withDays(3, () => Core.mergeCfg(raw));
const loads = (pr: Built) => Core.SLOTS.map(sl => pr.after.load[sl.id]);
const total = (pr: Built) => loads(pr).reduce((a, b) => a + b, 0);
const span = (pr: Built, ms: string[]) => { const v = ms.map(m => pr.after.pv[m] || 0); return Core.fmt(Math.min(...v), 1) + '–' + Core.fmt(Math.max(...v), 1); };
const tracked = (cfg: Cfg) => Core.MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => m.id);
const titles = (pr: Built) => pr.notes.map(n => n.t);
const daysWith = (pr: Built, id: string) => Core.SLOTS.filter(sl => pr.slots[sl.id].some(e => e.ex === id)).map(sl => sl.id);
const STRONG80: BuildOpts = { strength: true, budget: 80 }, TRI: BuildOpts = { strength: true, triad: true, budget: 80 };
/* общее для любой сборки: лимиты атлета не нарушены, в днях — только упражнения справочника сборки */
function sound(pr: Built, budget: number) {
  assert.ok(total(pr) <= budget + 0.01, 'подходов больше лимита недели: ' + total(pr));
  assert.deepEqual(Core.ruleBreaks(pr.cfg, pr.after), [], 'лимиты атлета нарушены');
  for (const sl of Core.SLOTS) for (const e of pr.slots[sl.id]) assert.ok(pr.cfg.ex[e.ex], 'упражнения нет в справочнике сборки: ' + e.ex);
}
/* так программу принимает экран (acceptProgram): новые упражнения — со своим снарядом, отметки, дни; сила и тройка — в программе */
function acceptAs(raw: Raw, pr: Built, since: string): Raw {
  const r = plain(raw);
  for (const [id, def] of Object.entries(plain(pr.create))) if (!r.ex[id]) { const g = def.gear; if (g && STARTER_GEAR[g] && !(r.gear && r.gear[g])) { r.gear = r.gear || {}; r.gear[g] = plain(STARTER_GEAR[g]); } r.ex[id] = def; }
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  r.program = Object.assign({ name: pr.name, focus: pr.focus || '', others: pr.others || '', since, made: since, slots }, pr.strength ? { strength: true, lean: true } : {}, pr.triad ? { triad: pr.triad.slice() } : {}, pr.dropped.length ? { drop: pr.dropped.slice() } : {});
  return r;
}

test('список целей: восемь упражнений и тройка; цель ищется в справочнике по id и по названию, а нет её там — берётся из встроенного', () => {
  assert.deepEqual(TARGETS, ['bench', 'squat', 'leg_press', 'pullup', 'deadlift', 'hip_thrust', 'ohp', 'barbell_curl']);
  assert.deepEqual([TRIAD, TRIAD_DAYS], [['squat', 'bench', 'deadlift'], 3]);
  const cfg = Core.mergeCfg(seedRaw());
  assert.deepEqual(targetIds(cfg), TARGETS, 'в примерных данных у целей те же id, что во встроенном; приседаний и становой в справочнике нет');
  assert.deepEqual([cfg.ex.deadlift, targetName(cfg, 'deadlift'), targetName(cfg, 'bench')], [undefined, 'Становая тяга', 'Жим лежа']);
  assert.deepEqual([canTarget(cfg, 'deadlift'), canTarget(cfg, 'bench'), canTarget(cfg, 'bench_light'), canTarget(cfg, 'nope'), canTarget(cfg, null)], [true, true, false, false, false]);
  /* своя становая под своим id — та же цель */
  const raw = seedRaw(); raw.ex.my_dl = { n: 'Становая тяга', pat: 'hinge', m: { hams: 1, glutes: 1, erectors: 0.5 }, gear: 'barbell' };
  const own = Core.mergeCfg(raw);
  assert.deepEqual([targetOf(own, 'deadlift'), triadIds(own)], ['my_dl', ['squat', 'bench', 'my_dl']]);
});

test('пауэрлифтерская тройка, три дня, лимит 80: каждое движение — тяжёлый день 3 × 4 и лёгкий 3 × 6; в каждом дне один тяжёлый и один лёгкий; 24 / 20 / 23 подхода, мышцы 8–12', () => {
  const cfg = appCfg(seedRaw()), W = seedW();
  withDays(3, () => {
    const pr = Core.buildProgram(W, cfg, TRI);
    sound(pr, 80);
    assert.deepEqual([loads(pr), total(pr), span(pr, tracked(cfg))], [[24, 20, 23], 67, '8–12']);
    assert.deepEqual([pr.name, pr.triad, pr.focus, pr.strength], ['Сила: пауэрлифтерская тройка', ['squat', 'bench', 'deadlift'], null, true]);
    /* приседаний и становой в справочнике нет: сборка взяла их из встроенного, на штанге */
    assert.deepEqual([pr.create.squat.n, pr.create.squat.gear, pr.create.deadlift.n, pr.create.deadlift.gear], ['Приседания со штангой', 'barbell', 'Становая тяга', 'barbell']);
    /* день начинается тяжёлым днём одного движения, за ним — лёгкий день другого */
    assert.deepEqual(Core.SLOTS.map(sl => pr.slots[sl.id].slice(0, 2).map(e => e.ex + ':' + Core.kindOf(pr.cfg, e.ex))), [['bench:base', 'squat_light:light'], ['squat:base', 'deadlift_light:light'], ['deadlift:base', 'bench_light:light']]);
    for (const sl of Core.SLOTS) assert.equal(pr.slots[sl.id].filter(e => ['base', 'light'].includes(Core.kindOf(pr.cfg, e.ex))).length, 2, sl.n);
    /* подходы движения — от роли («Новая схема», 24 ноября 2026): 3 в тяжёлый день, 3 в лёгкий, всего 6; лёгкий день 3 × 6 на 79% (с 4 декабря 2026, до него 3 × 8 на 75%) с запасом около 2 считается целым;
       у становой лёгкий день тоже 3 × 6 на 79% (вывод 9 аудита, 25 ноября 2026) */
    for (const id of TRIAD) {
      assert.deepEqual([Core.waveOf(pr.cfg, id).sets(4), plain(Core.waveOf(pr.cfg, id).pct), plain(Core.lightOf(pr.cfg, id + '_light'))], [DAY_H.sets, { 4: 83 }, id === 'deadlift' ? DL_LIGHT : DAY_L], id);
      for (const sl of Core.SLOTS) for (const e of pr.slots[sl.id]) if (e.ex === id || e.ex === id + '_light') assert.equal(e.n, undefined, id + ': подходы не от роли');
    }
    assert.deepEqual([pr.after.ps.chest, pr.after.ps.quads], [6, 6]);
    assert.deepEqual(pr.goals, { squat: 'auto', bench: 'auto', deadlift: 'auto' });
    /* остальные базовые справочника — обычные упражнения: жим ногами сборка убрала (квадрицепсу хватает приседаний), подтягивания — по двойной прогрессии */
    assert.deepEqual(['leg_press', 'pullup'].map(id => [pr.cfg.ex[id].mode, pr.cfg.ex[id].stored]), [[undefined, 'cycle'], [undefined, 'cycle']]);
    assert.deepEqual([daysWith(pr, 'leg_press'), daysWith(pr, 'pullup')], [[], ['fri']]);
    assert.ok(pr.notes.find(n => n.t === 'Убрано из программы')!.x!.startsWith('Жим ногами (день 2)'), titles(pr).join(' | '));
    for (const t of ['Тройка: Приседания со штангой, Жим лежа и Становая тяга — каждое два раза в неделю', 'Подтягивания — по двойной прогрессии', 'Приседания со штангой — в программу в день 2', 'Становая тяга — в программу в день 3']) assert.ok(titles(pr).includes(t), t + ' | ' + titles(pr).join(' | '));
    /* справочник профиля сборка не трогает */
    assert.deepEqual([cfg.ex.squat, cfg.ex.leg_press.mode], [undefined, 'cycle']);
  });
});

test('тройка — только с трёх дней: при двух её нет в списке, «Сила» по кнопке — первое упражнение списка; «Все базовые» с днями «День N» не предлагаются', () => {
  const lifts = TARGETS.slice();
  assert.deepEqual([triadOk(), forceMode(['bench']), lostMode('s', ['bench']), lostMode('s', []), modeAfter('s', [])], [false, 's', false, true, 'even'], 'таблица дней эталона: как раньше');
  withDays(2, () => {
    assert.deepEqual([triadOk(), forceMode(lifts), lostMode('p', lifts), modeAfter('p', lifts)], [false, 's:bench', true, 's:bench']);
    assert.deepEqual([lostMode('s', lifts), modeAfter('s', lifts)], [true, 's:bench'], 'силовой режим «все базовые», принятый раньше, остаётся «Силой»');
  });
  for (const n of [3, 4]) withDays(n, () => {
    assert.deepEqual([triadOk(), forceMode(lifts), lostMode('p', lifts), lostMode('s', lifts), modeAfter('s', lifts)], [true, 'p', false, true, 'p'], n + ' дня');
    assert.deepEqual([lostMode('s:deadlift', lifts), lostMode('s:nope', lifts), modeAfter('s:nope', lifts), lostMode('l:nope', lifts), modeAfter('l:nope', lifts)], [false, true, 'p', true, 'even'], n + ' дня');
  });
  /* под «Силой» с днями «День N» переключателя «Остальные базовые» нет: на лимит по времени он не влияет */
  withDays(3, () => assert.deepEqual([modeKey({ focus: 's:bench', others: 'grow' }), modeKey({ focus: 'p', others: 'grow' }), modeKey({ focus: 'l:bench', others: 'grow' })], ['s:bench', 'p', 'l:bench|grow']));
  assert.equal(modeKey({ focus: 's:bench', others: 'grow' }), 's:bench|grow');
});

test('сила в одном движении, становая тяга, три дня, лимит 80: тяжёлый и лёгкий день 3 × 6, мышцы цели 12–13 — в полтора раза выше остальных 8–10; другие базовые — обычные упражнения', () => {
  const cfg = appCfg(seedRaw()), W = seedW(), aim = ['hams', 'glutes'];
  withDays(3, () => {
    const pr = Core.buildProgram(W, cfg, Object.assign({ focus: 'deadlift' }, STRONG80));
    sound(pr, 80);
    assert.deepEqual([loads(pr), total(pr), pr.name, pr.focus, pr.strength, pr.triad], [[22, 25, 24], 71, 'Сила: становая тяга', 'deadlift', true, null]);
    /* два дня — тяжёлый и лёгкий, среднего нет; у становой лёгкий день 3 × 6 на 79% (выводы аудита, 25 ноября 2026). С 8 декабря 2026 — с ровными промежутками
       (выбор владельца; rules.ts, evenLifts): тяжёлый день 1, лёгкий день 3 — 4 и 3 суток (до того тяжёлый день 2, лёгкий день 1, дни 24 / 21 / 26) */
    assert.deepEqual([daysWith(pr, 'deadlift'), daysWith(pr, 'deadlift_light'), daysWith(pr, 'deadlift_mid')], [['mon'], ['fri'], []]);
    assert.deepEqual([span(pr, aim), span(pr, tracked(cfg).filter(m => !aim.includes(m)))], ['12–13', '8–10']);
    assert.deepEqual([Object.keys(pr.create).slice(0, 2), pr.goals], [['deadlift', 'deadlift_light'], { deadlift: 'auto' }]);
    assert.deepEqual([pr.create.deadlift_mid, plain(Core.lightOf(pr.cfg, 'deadlift_light'))], [undefined, DL_LIGHT]);
    assert.equal(pr.notes.find(n => n.t === 'Сила: Становая тяга — два раза в неделю')!.x!.split('. ').slice(0, 3).join('. '), 'Тяжёлый день — в день 1: 3 × 4 одним весом, вес решает запас в последнем подходе. Лёгкий день — в день 3: 3 × 6 на 79%. В обоих днях запас около 2 повторов, вес лёгкого дня идёт за тяжёлым');
    assert.ok(pr.notes.find(n => n.t === 'Сила: Становая тяга — два раза в неделю')!.x!.includes('Всего 6 подходов движения в неделю'));
    assert.deepEqual(['bench', 'leg_press', 'pullup'].map(id => pr.cfg.ex[id].mode), [undefined, undefined, undefined]);
    for (const t of ['Сила: Становая тяга — два раза в неделю', 'Мышцы цели — от 12 до 13, остальные — от 8 до 10 подходов в неделю', 'Жим лежа, Жим ногами и Подтягивания — по двойной прогрессии', 'Становая тяга — в программу в день 1']) assert.ok(titles(pr).includes(t), t + ' | ' + titles(pr).join(' | '));
    const why = pr.notes.find(n => n.t.endsWith('— по двойной прогрессии'))!.x!;
    assert.ok(why.startsWith('Под «Силой» по проценту идёт только цель. Остальные базовые — обычные многосуставные: 6–10 повторов с запасом 1'), why);
    assert.ok(!titles(pr).some(t => t.startsWith('Не в программе')), 'под «Силой» базовыми не жертвуют');
  });
});

test('все восемь движений «Силы», три дня, лимит 80: подходы по дням, мышцы цели и остальные, самая длинная тренировка — как в docs/04, раздел 3.3в', () => {
  const cfg = appCfg(seedRaw()), W = seedW(), ms = tracked(cfg);
  const want: Record<string, [number, number[], string, string, string]> = {
    /* с 3 декабря 2026 отдых в многосуставных на ноги и со штангой — 3 мин (выбор владельца; rules.ts, REST): подходов в неделю столько же, тренировки
       на 5 минут длиннее (до того 1 ч 35 мин, у становой 1 ч 40 мин), у жима лежа и бицепса дни выровнены иначе (были 22 / 24 / 23 и 24 / 24 / 23).
       С того же дня в упражнении не больше четырёх подходов (выбор владельца; rules.ts, SET_CAP): у жима стоя 68 подходов вместо 67 (дни были 24 / 20 / 23).
       С 4 декабря 2026 у многосуставных, кроме становой и подтягиваний, третий день — день техники 3 × 8 на 73% (просьба владельца; rules.ts, soloDaysOf):
       подходов в неделе на 1–3 больше, мышцам цели — на полподхода больше, тренировки — до 1 ч 45 мин. У жима лежа груди 15.5: поиск не снимает подход
       в жиме гантелей — передним дельтам стало бы меньше 8. До того — жим лежа 69, 22 / 23 / 24, 12–12, 8–10, 1 ч 40 мин; приседания 71, 24 / 21 / 26, 12–14;
       жим ногами 70, 23 / 22 / 25, 12–12, 1 ч 40 мин; ягодичный мост 71, 25 / 21 / 25, 12–12, 8–10, 1 ч 40 мин; жим стоя 68, 23 / 20 / 25, 1 ч 40 мин.
       С 8 декабря 2026 у становой и бицепса тяжёлый день переехал из дня 2 в день 1, лёгкий — в день 3 (ровные промежутки; rules.ts, evenLifts):
       до того 24 / 21 / 26 и 22 / 24 / 25 */
    bench: [71, [22, 23, 26], '15.5–15.5', '7.8–10', '1 ч 45 мин'],
    squat: [72, [26, 22, 24], '12.5–14.5', '8–10', '1 ч 45 мин'],
    leg_press: [72, [25, 23, 24], '13.5–13.5', '7.8–10', '1 ч 45 мин'],
    pullup: [69, [24, 25, 20], '12–12', '8–12', '1 ч 40 мин'],
    deadlift: [71, [22, 25, 24], '12–13', '8–10', '1 ч 45 мин'],
    hip_thrust: [72, [25, 21, 26], '12.5–12.5', '8–10.8', '1 ч 45 мин'],
    ohp: [70, [24, 22, 24], '12.5–12.5', '8–10', '1 ч 45 мин'],
    barbell_curl: [71, [23, 24, 24], '14–14', '8–10', '1 ч 45 мин']
  };
  withDays(3, () => {
    for (const t of TARGETS) {
      const pr = Core.buildProgram(W, cfg, Object.assign({ focus: t }, STRONG80));
      sound(pr, 80);
      const aims = Object.keys(pr.cfg.ex[t].m).filter(m => pr.cfg.ex[t].m[m] === 1 && ms.includes(m));
      const longest = Core.fmtDur(Math.max(...Core.SLOTS.map(sl => Core.estMinutes(pr.cfg, pr.slots[sl.id]))));
      assert.deepEqual([total(pr), loads(pr), span(pr, aims), span(pr, ms.filter(m => !aims.includes(m))), longest], want[t], t);
      /* среднего дня нет; день техники — у многосуставных, кроме становой и подтягиваний (4 декабря 2026) */
      const wide = !['deadlift', 'pullup', 'barbell_curl'].includes(t);
      assert.deepEqual([daysWith(pr, t).length, daysWith(pr, t + '_light').length, daysWith(pr, t + '_easy').length, daysWith(pr, t + '_mid').length], [1, 1, wide ? 1 : 0, 0], t + ': тяжёлый, лёгкий и день техники, среднего нет');
      assert.equal(soloWide(pr.cfg, t), wide, t);
    }
  });
});

test('день техники (4 декабря 2026): «Сила» с одним движением при трёх и четырёх тренировках — тяжёлый, лёгкий 3 × 6 на 79% и день техники 3 × 8 на 73% до тяжёлого; при двух тренировках, у становой, подтягиваний и изоляции, у тройки и двух движений — два дня', () => {
  /* просьба владельца: «в программе на силу, там, где 3 и 4 дня, … третий день … 3 на 8, но с хорошим запасом»; «только если выбирает конкретное движение»,
     тройка — по-прежнему два дня; у двух движений — тоже два (выбор владельца тем же днём). Становая, подтягивания и бицепс — два дня (strength.ts, SOLO) */
  assert.deepEqual([SOLO, DAY_E, EASY_AIM, Core.estRir(DAY_E.pct, DAY_E.reps)], [{ days: 2, wide: 3, from: 3 }, { pct: 73, reps: 8, sets: 3 }, 3, 3]);
  const raw = seedRaw(), cfg = appCfg(raw), W = seedW();
  withDays(3, () => {
    const full = Core.mergeCfg(noBack(withStarter(null)) as Raw);   // встроенный справочник: в нём все восемь движений
    assert.deepEqual(TARGETS.map(t => soloWide(full, t)), [true, true, true, false, false, true, true, false], 'день техники — у жима лежа, приседаний, жима ногами, моста и жима стоя');
    assert.deepEqual([2, 3, 4].map(n => soloDaysOf(full, 'bench', n)), [2, 3, 3]);
  });
  assert.equal(soloWide(Core.mergeCfg(noBack(withStarter(null)) as Raw), 'bench'), false, 'с таблицей дней эталона дня техники нет');
  /* дни: тяжёлый, лёгкий — в самом дальнем от тяжёлого, день техники — последним по кругу, то есть перед тяжёлым */
  const where: Record<number, [string[], string[], string[]]> = { 3: [['mon'], ['wed'], ['fri']], 4: [['mon'], ['fri'], ['d4']] }, accepted: Record<number, Raw> = {};
  for (const n of [3, 4]) withDays(n, () => {
    const pr = Core.buildProgram(W, cfg, Object.assign({ focus: 'bench' }, STRONG80));
    sound(pr, 80);
    assert.deepEqual([daysWith(pr, 'bench'), daysWith(pr, 'bench_light'), daysWith(pr, 'bench_easy'), daysWith(pr, 'bench_mid')], [...where[n], []], n + ' дня');
    assert.deepEqual(plain(pr.create.bench_easy), { n: 'Жим лежа — день техники', mode: 'light', of: 'bench', easy: true, pat: 'h_push', m: { chest: 1, triceps: 0.5, delt_front: 0.5 } });
    assert.deepEqual([plain(Core.lightOf(pr.cfg, 'bench_easy')), plain(Core.lightOf(pr.cfg, 'bench_light'))], [DAY_E, DAY_L]);
    const note = pr.notes.find(v => v.t === 'Сила: Жим лежа — три раза в неделю')!;
    assert.ok(note.x!.startsWith('Тяжёлый день — в день 1: 3 × 4 одним весом, вес решает запас в последнем подходе. Лёгкий день — в ' + (n === 3 ? 'день 2' : 'день 3') + ': 3 × 6 на 79%, запас около 2. День техники — в ' + (n === 3 ? 'день 3' : 'день 4') + ': 3 × 8 на 73%, запас около 3, до тяжёлого дня. Всего 9 подходов движения в неделю.'), String(note.x));
    assert.ok(!titles(pr).includes('Сила: Жим лежа — два раза в неделю'));
    for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].filter(e => e.ex.startsWith('bench')).length <= 1, sl.id + ': два дня движения в одной тренировке');
    /* день техники идёт первым в своём дне, как лёгкий (docs/03, раздел 15.3) */
    assert.equal(pr.slots[where[n][2][0]][0].ex, 'bench_easy');
    /* три дня: до тяжёлого дня — день техники; дни принятой программы при двух тренировках — тяжёлый и лёгкий, день техники уходит с заметкой */
    const acc = acceptAs(raw, pr, '2025-11-20');
    accepted[n] = acc;
  });
  for (const n of [3, 4]) withDays(2, () => {
    const two = Core.buildProgram(W, Core.mergeCfg(accepted[n]), Object.assign({ focus: 'bench' }, STRONG80));
    assert.deepEqual([daysWith(two, 'bench_easy'), Core.SLOTS.flatMap(sl => two.slots[sl.id]).filter(e => e.ex.startsWith('bench')).map(e => e.ex).sort()], [[], ['bench', 'bench_light']], n + ' → 2');
  });
  /* та же программа под «Гибридом» с жимом лежа — день техники уходит с заметкой */
  withDays(3, () => {
    const mix = Core.buildProgram(W, Core.mergeCfg(accepted[3]), { focus: 'bench', others: 'plain' });
    const gone = mix.notes.find(v => v.t === 'Убрано: Жим лежа — день техники');
    assert.ok(gone && gone.x === 'День техники — третий день «Силы» с одним движением при трёх и четырёх тренировках в неделе.', mix.notes.map(v => v.t).join(' | '));
    assert.deepEqual([daysWith(mix, 'bench_easy'), daysWith(mix, 'bench').length, daysWith(mix, 'bench_light').length], [[], 1, 1]);
  });
  withDays(2, () => {
    const pr = Core.buildProgram(W, cfg, Object.assign({ focus: 'bench' }, STRONG80));
    assert.deepEqual([daysWith(pr, 'bench_easy'), pr.create.bench_easy], [[], undefined]);
    assert.ok(titles(pr).includes('Сила: Жим лежа — два раза в неделю'), titles(pr).join(' | '));
  });
  /* становая, подтягивания, изоляция, тройка и два движения — без дня техники и при четырёх тренировках */
  withDays(4, () => {
    for (const t of ['deadlift', 'pullup', 'barbell_curl']) {
      const pr = Core.buildProgram(W, cfg, Object.assign({ focus: t }, STRONG80));
      assert.deepEqual([daysWith(pr, t).length, daysWith(pr, t + '_light').length, daysWith(pr, t + '_easy').length, pr.create[t + '_easy']], [1, 1, 0, undefined], t);
    }
    for (const o of [TRI, { strength: true, budget: 80, lifts: ['bench', 'squat'] }, { strength: true, budget: 80, lifts: ['bench', 'ohp'] }] as BuildOpts[]) {
      const pr = Core.buildProgram(W, cfg, o);
      assert.ok(Core.SLOTS.every(sl => pr.slots[sl.id].every(e => !e.ex.endsWith('_easy'))) && !Object.keys(pr.create).some(id => id.endsWith('_easy')), JSON.stringify(o));
    }
  });
  /* экран: строка о программе и пояснение новой программы */
  withDays(3, () => assert.deepEqual([soloText(3, false, true), soloText(4, false, true), soloText(3, false, false), soloText(2, false, true)], [
    'Оно идёт в каждой тренировке: тяжёлый день 3 × 4 с весом по запасу, лёгкий день и день техники.', 'Оно идёт три дня из четырёх: тяжёлый день 3 × 4 с весом по запасу, лёгкий день и день техники.',
    'Оно идёт два дня из трёх: тяжёлый день 3 × 4 с весом по запасу и лёгкий день.', 'Оно идёт в каждой тренировке: тяжёлый день 3 × 4 с весом по запасу и лёгкий день.']));
});

test('изоляция в силовой роли, бицепс со штангой: два дня — тяжёлый 3 × 6 на 79% по запасу и лёгкий 3 × 8 на 75%; бицепс 14, остальные 8–10', () => {
  assert.deepEqual([ISO, ISO_LIGHT], [{ pct: 79, reps: 6, sets: 3, days: 2 }, { pct: 75, reps: 8, sets: 3 }], 'лёгкий день изоляции — 3 × 8 на 75% с 4 декабря 2026 (до него — 3 × 10 на 71%)');
  const raw = seedRaw(), ref = Core.mergeCfg(plain(raw)), cfg = appCfg(plain(raw)), W = seedW();
  assert.equal(isoLift(ref, 'barbell_curl'), false, 'с таблицей дней эталона изоляции в силовой роли нет');
  withDays(3, () => {
    const pr = Core.buildProgram(W, cfg, Object.assign({ focus: 'barbell_curl' }, STRONG80));
    sound(pr, 80);
    assert.deepEqual([loads(pr), total(pr), pr.name], [[23, 24, 24], 71, 'Сила: бицепс с EZ-штангой стоя']);   // (до 3 декабря 2026 — 24 / 24 / 23; rules.ts, REST; до 8 декабря 2026 — 22 / 24 / 25, тяжёлый день 2, лёгкий день 1)
    assert.deepEqual([daysWith(pr, 'barbell_curl'), daysWith(pr, 'barbell_curl_light')], [['mon'], ['fri']]);
    assert.deepEqual([span(pr, ['biceps']), span(pr, tracked(cfg).filter(m => m !== 'biceps'))], ['14–14', '8–10']);
    assert.deepEqual([isoLift(pr.cfg, 'barbell_curl'), isoLift(pr.cfg, 'barbell_curl_light'), isoLift(pr.cfg, 'bench'), isoLift(ref, 'barbell_curl')], [true, true, false, false]);
    assert.ok(titles(pr).includes('Сила: Бицепс с EZ-штангой стоя — два раза в неделю'), titles(pr).join(' | '));
    /* принятая программа: в день 1 — тяжёлый день 3 × 6 на 79%, в день 3 — лёгкий 3 × 8 на 75% (до 8 декабря 2026 — в днях 2 и 1) */
    const acc = Core.mergeCfg(acceptAs(raw, pr, '2025-11-13'));
    const heavy = Core.plan(W, acc, 'mon', '2025-11-17').items.find(it => it.ex === 'barbell_curl')!, light = Core.plan(W, acc, 'fri', '2025-11-17').items.find(it => it.ex === 'barbell_curl_light')!;
    /* со 2 декабря 2026 схема — по шагу веса (docs/03, раздел 25.3): на примерных данных максимум бицепса по подходам — 39 кг, шаг штанги 2.5 кг — 6.4%
       от него, больше 5%: оба дня — двойная прогрессия, 3 × 6–8 и 3 × 8–10 (до 4 декабря 2026 — 10–12). Тяжёлый — с весов журнала, лёгкий — по Эпли
       от того же максимума на середину диапазона с запасом 1: 39 / (1 + 10/30) = 29.25. Со 2 декабря 2026 бицепс со штангой — на «Мелкой штанге» (гриф 8,
       docs/03, раздел 32): веса журнала 30 и 27.5 — к ближнему на «8 + 2.5 × n», 30.5 и 28; лёгкий 29.25 — вниз, 28 */
    assert.deepEqual([Core.planCycle(W, acc, 'barbell_curl', '2025-11-17').scheme, heavy.sets.length, heavy.cyc, heavy.range], ['dp', 3, null, [6, 8]]);
    assert.deepEqual([light.sets.length, light.cyc, light.range], [3, null, [8, 10]]);
    assert.deepEqual([heavy.sets.map(x => x.w), light.sets.map(x => x.w)], [[30.5, 28, 28], [28, 28, 28]]);
    /* «Гибрид» вокруг изоляции — тоже 3 × 6; вокруг базового — 3 × 4 */
    assert.ok(mixText(3, true).includes('3 × 6') && mixText(3).includes('3 × 4'));
  });
  assert.equal(soloText(2, true), 'Оно идёт в каждой тренировке: тяжёлый день 3 × 6 с весом по запасу и лёгкий день.');
  assert.equal(soloText(3, true), 'Оно идёт два дня из трёх: тяжёлый день 3 × 6 с весом по запасу и лёгкий день.');
  assert.equal(soloText(4, true), 'Оно идёт два дня из четырёх: тяжёлый день 3 × 6 с весом по запасу и лёгкий день.');
  /* не изоляция: с днями «День N» — тоже два дня, тяжёлый 3 × 4 и лёгкий, без среднего (выводы аудита, 25 ноября 2026) */
  withDays(3, () => assert.deepEqual([soloText(2), soloText(3), soloText(4)], ['Оно идёт в каждой тренировке: тяжёлый день 3 × 4 с весом по запасу и лёгкий день.', 'Оно идёт два дня из трёх: тяжёлый день 3 × 4 с весом по запасу и лёгкий день.', 'Оно идёт два дня из четырёх: тяжёлый день 3 × 4 с весом по запасу и лёгкий день.']));
});

test('цели нет в справочнике: сборка берёт её из встроенного вместе со снарядом — подтягивания на своём снаряде с шагом 1 кг; справочник профиля не меняется', () => {
  const raw = seedRaw(); delete raw.ex.pullup;
  const cfg = appCfg(raw), W = seedW().map(w => Object.assign({}, w, { items: w.items.filter(it => it.ex !== 'pullup') }));
  withDays(3, () => {
    const pr = Core.buildProgram(W, cfg, Object.assign({ focus: 'pullup' }, STRONG80));
    sound(pr, 80);
    assert.deepEqual([pr.create.pullup.gear, pr.create.pullup.mode, plain(pr.cfg.gear.g_pullup), cfg.gear.g_pullup, cfg.ex.pullup], ['g_pullup', 'cycle', { n: 'Подтягивания', step: 1, own: true }, undefined, undefined]);
    assert.deepEqual([Core.stepOf(W, pr.cfg, 'pullup'), daysWith(pr, 'pullup'), daysWith(pr, 'pullup_light'), daysWith(pr, 'pullup_mid'), loads(pr)], [1, ['fri'], ['mon'], [], [24, 25, 20]]);
    assert.ok(titles(pr).includes('Подтягивания — в программу в день 3') && titles(pr).includes('Сила: Подтягивания — два раза в неделю'), titles(pr).join(' | '));
    /* принятая программа: подтягивания и их снаряд — в справочнике, шаг тот же */
    const acc = Core.mergeCfg(acceptAs(raw, pr, '2025-11-13'));
    assert.deepEqual([acc.ex.pullup.gear, acc.gear.g_pullup.step, Core.stepOf(W, acc, 'pullup')], ['g_pullup', 1, 1]);
  });
});

test('лёгкий день новой цели — доля от расчётного максимума с первой недели (у становой 3 × 6 на 79%); «не легче самого лёгкого веса в журнале» — только там, где в вес входит тело', () => {
  const raw = seedRaw(); delete raw.ex.pullup;
  const W = seedW().map(w => Object.assign({}, w, { items: w.items.filter(it => it.ex !== 'pullup') }));
  /* одна тяжёлая тренировка цели, которой раньше не было: 3 × 4 одним весом, запас 2 в последнем подходе */
  const heavy = (ex: string, kg: number, slot: string) => Core.fromDoc('2025-11-12', { date: '2025-11-12', slot, items: [{ ex, cyc: '83/4', sets: [1, 1, 2].map(q => kg + 'x4@' + q).join(' ') }] });
  withDays(3, () => {
    const dl = Core.buildProgram(W, Core.mergeCfg(plain(raw)), Object.assign({ focus: 'deadlift' }, STRONG80));
    const a1 = Core.mergeCfg(acceptAs(raw, dl, '2025-11-12')), W1 = Core.sortW(W.concat(heavy('deadlift', 120, 'fri')));
    const l1 = Core.planLight(W1, a1, 'deadlift_light', null);
    assert.deepEqual([Core.fmt(l1.tm!, 1), l1.w, l1.sets, l1.reps], ['144.6', 115, 3, 6], 'становая: 120 / 0.83 = 144.6, 79% — 114.2, до шага штанги — 115 кг, хотя легче 120 её ещё не записывали');
    /* без подтягиваний в справочнике тяжёлый день становой — день 3, лёгкий — день 1; среднего дня сборка не ставит (выводы аудита, 25 ноября 2026) */
    assert.deepEqual([daysWith(dl, 'deadlift'), daysWith(dl, 'deadlift_light'), daysWith(dl, 'deadlift_mid')], [['fri'], ['mon'], []]);
    assert.equal(Core.plan(W1, a1, 'mon', '2025-11-17').items.find(it => it.ex === 'deadlift_light')!.sets[0].w, 115, 'в плане дня — тот же вес');
    /* средний день программы, принятой 24 ноября, до пересборки планируется как раньше: 3 × 6 на 79% */
    const m24 = plain(acceptAs(raw, dl, '2025-11-12')); m24.ex.deadlift_mid = { n: 'Становая тяга — средний день', mode: 'light', of: 'deadlift', mid: true, pat: 'hinge', m: plain(m24.ex.deadlift.m) };
    const m1 = Core.planLight(W1, Core.mergeCfg(m24), 'deadlift_mid', null);
    assert.deepEqual([m1.w, m1.sets, m1.reps], [115, 3, 6], 'средний день: 79% от 144.6 — 114.2, до шага штанги — 115 кг');
    const pu = Core.buildProgram(W, Core.mergeCfg(plain(raw)), Object.assign({ focus: 'pullup' }, STRONG80));
    const a2 = Core.mergeCfg(acceptAs(raw, pu, '2025-11-12')), W2 = Core.sortW(W.concat(heavy('pullup', 80, 'fri')));
    const l2 = Core.planLight(W2, a2, 'pullup_light', null);
    assert.deepEqual([Core.fmt(l2.tm!, 1), l2.w], ['96.4', 80], 'подтягивания: 79% — 76.2 кг, но в вес входит тело, и легче 80 их не записывали');
  });
});

test('среднего дня сборка не ставит: в программе, принятой 24 ноября, он уходит с заметкой — и под «Силой», и в «Гибриде»; программа с двумя лёгкими днями получает один', () => {
  const raw = seedRaw(), W = seedW();
  withDays(3, () => {
    const dl = Core.buildProgram(W, Core.mergeCfg(plain(raw)), Object.assign({ focus: 'deadlift' }, STRONG80)), r = acceptAs(raw, dl, '2025-11-13');
    /* так программу «Силы» собирали 24 ноября: тяжёлый день, лёгкий и средний */
    const m24 = plain(r); m24.ex.deadlift_mid = { n: 'Становая тяга — средний день', mode: 'light', of: 'deadlift', mid: true, pat: 'hinge', m: plain(m24.ex.deadlift.m) };
    (m24.program as { slots: ProgSlots }).slots.fri.unshift({ ex: 'deadlift_mid' });
    for (const opts of [Object.assign({ focus: 'deadlift' }, STRONG80), { focus: 'deadlift' }] as BuildOpts[]) {
      const pr = Core.buildProgram(W, Core.mergeCfg(plain(m24)), opts), what = JSON.stringify(opts);
      sound(pr, +(opts.budget || 100));
      /* с 8 декабря 2026 тяжёлый день переезжает из дня 2 в день 1, лёгкий — в день 3: ровные промежутки (rules.ts, evenLifts); до того — дни 2 и 1 */
      assert.deepEqual([daysWith(pr, 'deadlift'), daysWith(pr, 'deadlift_light'), daysWith(pr, 'deadlift_mid')], [['mon'], ['fri'], []], what);
      const gone = pr.notes.find(n => n.t === 'Убрано: Становая тяга — средний день');
      assert.equal(gone && gone.x, 'Среднего дня больше нет: движение цели идёт два дня в неделю — тяжёлый и лёгкий.', what + ': ' + titles(pr).join(' | '));
    }
    /* программа «Силы» с двумя лёгкими днями (так её собирали до 24 ноября 2026): лёгкий день остаётся один, среднего нет */
    const old = plain(m24); delete old.ex.deadlift_mid;
    const slots = (old.program as { slots: ProgSlots }).slots;
    for (const id of Object.keys(slots)) slots[id] = slots[id].map(e => e.ex === 'deadlift_mid' ? { ex: 'deadlift_light' } : e);
    const again = Core.buildProgram(W, Core.mergeCfg(old), Object.assign({ focus: 'deadlift' }, STRONG80));
    sound(again, 80);
    assert.deepEqual([daysWith(again, 'deadlift'), daysWith(again, 'deadlift_light'), daysWith(again, 'deadlift_mid'), 'deadlift_mid' in again.create], [['mon'], ['fri'], [], false]);
  });
});

test('«Гибрид» вокруг цели, которой нет в справочнике: приседания по запасу и лёгкий день, остальные базовые на поддержании, третье базовое уходит — в тренировке одно базовое', () => {
  const cfg = appCfg(seedRaw()), W = seedW();
  withDays(3, () => {
    const pr = Core.buildProgram(W, cfg, { focus: 'squat', budget: 100 });
    sound(pr, 100);
    /* до 3 декабря 2026, пока в упражнении было до 5 подходов (rules.ts, SET_CAP), — [25, 25, 28] и 78 */
    assert.deepEqual([loads(pr), total(pr), span(pr, tracked(cfg)), pr.name], [[28, 24, 25], 77, '10–13', 'Пауэрбилдинг: приседания со штангой']);
    assert.deepEqual([daysWith(pr, 'squat'), daysWith(pr, 'squat_light'), pr.dropped, pr.goals], [['fri'], ['mon'], ['pullup'], { bench: 'hold', leg_press: 'hold', squat: 'auto' }]);
    assert.deepEqual(['bench', 'leg_press'].map(id => pr.cfg.ex[id].mode), ['cycle', 'cycle'], 'под «Гибридом» остальные базовые — по проценту, как ставит переключатель');
    for (const t of ['Не в программе: Подтягивания', 'Приседания со штангой — в программу в день 3', 'Жим лежа и Жим ногами — поддержание']) assert.ok(titles(pr).includes(t), t + ' | ' + titles(pr).join(' | '));
  });
});

test('принятая программа: роли читаются из неё, а хранилище не переписывается; сразу после «Принять» сборка та же; «Масса» читает справочник, как он сохранён', () => {
  const raw = seedRaw(), W = seedW();
  const r = withDays(3, () => acceptAs(raw, Core.buildProgram(W, Core.mergeCfg(plain(raw)), TRI), '2025-11-13')), saved = JSON.stringify(r);
  assert.deepEqual([r.program!.strength, r.program!.triad, r.ex.leg_press.mode, r.ex.squat.mode], [true, ['squat', 'bench', 'deadlift'], 'cycle', undefined], 'в справочнике роли нет');
  /* с таблицей дней эталона ролей нет: справочник — как сохранён */
  const ref = Core.mergeCfg(plain(r));
  assert.deepEqual([programRoles(ref.program), ref.ex.leg_press.mode, ref.ex.squat.mode], [null, 'cycle', undefined]);
  withDays(3, () => {
    const cfg = Core.mergeCfg(plain(r));
    assert.deepEqual(programRoles(cfg.program), { on: ['squat', 'bench', 'deadlift'], plain: true });
    assert.deepEqual(['squat', 'bench', 'deadlift', 'leg_press', 'pullup'].map(id => [cfg.ex[id].mode, cfg.ex[id].stored]), [['cycle', ''], ['cycle', undefined], ['cycle', ''], [undefined, 'cycle'], [undefined, 'cycle']]);
    const st = asStored(cfg);
    assert.deepEqual([st.ex.leg_press.mode, st.ex.squat.mode, 'stored' in st.ex.leg_press, cfg.ex.leg_press.mode], ['cycle', undefined, false, undefined], 'asStored — копия, cfg не трогает');
    /* план дня 1: тяжёлый жим — top set + backoff, 1 × 4 на 86% и два легче (шаг 2.5 кг — меньше 2.5% максимума, docs/03, раздел 25.3), лёгкий день
       приседаний 3 × 6 на 79% (с 4 декабря 2026), остальное — по типу упражнения */
    const items = Core.plan(W, cfg, 'mon', '2025-11-17').items;
    assert.deepEqual(items.slice(0, 2).map(it => [it.ex, it.sets.length, plain(it.cyc)]), [['bench', 3, { pct: 86, reps: 4 }], ['squat_light', 3, { pct: 79, reps: 6 }]]);
    assert.deepEqual(items.find(it => it.ex === 'lat_pulldown')!.range, [6, 10], 'вертикальная тяга — многосуставное: 6–10');
    const pull = Core.plan(W, cfg, 'fri', '2025-11-21').items.find(it => it.ex === 'pullup')!;
    assert.deepEqual([pull.cyc || null, pull.range, pull.sets.length], [null, [6, 10], 4], 'подтягивания под «Силой» — обычное многосуставное, четыре подхода');
    const again = Core.buildProgram(W, cfg, TRI);
    assert.deepEqual([again.same, loads(again)], [true, [24, 20, 23]]);
    /* «Масса»: роли сняты, базовые справочника — снова базовые (по двойной прогрессии 6–10), приседания, добавленные тройкой, — обычное упражнение */
    const mass = Core.buildProgram(W, cfg, {});
    assert.deepEqual([mass.same, mass.cfg.ex.leg_press.mode, mass.cfg.ex.pullup.mode, mass.cfg.ex.squat.mode], [false, 'cycle', 'cycle', undefined]);
    /* «Гибрид» вокруг жима: цель по запасу, остальные базовые справочника — на поддержании (жима ногами в программе тройки нет); лёгкие дни тройки уходят */
    const pb = Core.buildProgram(W, cfg, { focus: 'bench' });
    assert.deepEqual([pb.cfg.ex.bench.mode, pb.cfg.ex.pullup.mode, plain(pb.goals), daysWith(pb, 'squat_light'), daysWith(pb, 'deadlift_light')], ['cycle', 'cycle', { bench: 'auto', pullup: 'hold' }, [], []]);
  });
  assert.equal(JSON.stringify(r), saved, 'принятая программа изменилась от чтения');
});

test('«Гибрид» со становой (6 декабря 2026, «Две малые правки»): упражнение на массу — без нагрузки на разгибатели спины и не со свободным весом — ягодичный мост в тренажёре вместо румынской тяги; у остальных движений — как было', () => {
  const opts = (focus: string) => ({ focus, others: 'plain', prio: '', budget: 100, strength: false, triad: false, time: 0 }) as unknown as BuildOpts;
  for (const d of [2, 3, 4]) withDays(d, () => {
    const cfg = Core.mergeCfg(plain(withStarter(null)) as never);
    const build = (g: string) => Core.buildProgram([], cfg, opts(g));
    const pins = (pr: Built) => Core.SLOTS.flatMap(sl => pr.slots[sl.id].filter(e => e.pin && e.ex !== 'back_ext').map(e => e.ex));
    const dl = build('deadlift');
    /* до 6 декабря 2026 — румынская тяга со штангой: самое похожее по мышцам, и с ней тяга от пола была в каждой тренировке при трёх днях */
    assert.deepEqual(pins(dl), ['glute_bridge_machine'], d + ' дня');
    assert.ok(!Core.SLOTS.some(sl => dl.slots[sl.id].some(e => e.ex === 'rdl')), 'румынской тяги в программе нет');
    if (d === 3) assert.deepEqual(Core.SLOTS.filter(sl => !dl.slots[sl.id].some(e => /^deadlift/.test(e.ex))).map(sl => sl.id), ['wed'], 'день без становой есть');
    /* жим лежа и приседания на разгибатели не давят — их упражнения на массу те же */
    assert.deepEqual([pins(build('bench')), pins(build('squat'))], [['incline_press_machine'], ['bulgarian']], d + ' дня');
    assert.deepEqual([backFree(cfg, cfg.ex.deadlift, 'rdl'), backFree(cfg, cfg.ex.deadlift, 'db_rdl'), backFree(cfg, cfg.ex.deadlift, 'glute_bridge_machine'), backFree(cfg, cfg.ex.bench, 'rdl')], [false, false, true, true]);
  });
  /* с таблицей дней эталона правила нет */
  const cfg = Core.mergeCfg(plain(withStarter(null)) as never);
  assert.equal(backFree(cfg, cfg.ex.deadlift, 'rdl'), true);
});
