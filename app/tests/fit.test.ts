/* Лимит недели от времени на тренировку (функция 41 в docs/05; решение владельца, 19 ноября 2026; в эталоне этого нет).
   Атлет называет время на одну тренировку — дневник берёт самый большой лимит недели, при котором самая длинная тренировка
   собранной программы укладывается. Время сравнивается так, как оно показано в заголовке дня: с округлением до 5 минут.
   Числа на примерных данных — те же, что в docs/04, раздел 2: первая таблица — с таблицей дней эталона (там в дне девять упражнений, как в эталоне),
   вторая — с днями «День 1…3», как в приложении. Сам список на экране проверяет сценарий «программа: время на тренировку». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { TIMES, TIME_HINTS, fitBudget, shown, timeHint, timeOf } from '../src/ui/fit.ts';
import { useDays } from '../src/core/days.ts';
import type { BuildOpts, Workout } from '../src/core/types.ts';

const LIMITS = [40, 50, 60, 70, 80, 90, 100];
const table = (t: Record<number, number>) => (b: number) => t[b];

test('время сравнивается так, как оно показано в заголовке дня: округление до 5 минут', () => {
  for (const m of [2, 3, 58, 62, 63, 87.4, 87.5, 92.4, 92.5, 107, 118]) assert.equal(Core.fmtDur(shown(m)), Core.fmtDur(m), m + ' мин');
  assert.deepEqual([2, 62, 63, 92, 93, 107, 108].map(shown), [5, 60, 65, 90, 95, 105, 110]);
});

test('список времени — от часа до двух с половиной с шагом 15 минут; нет настройки — не ограничено', () => {
  assert.deepEqual(TIMES, [60, 75, 90, 105, 120, 135, 150]);   // до 2 ч 30 мин — просьба владельца, 25 ноября 2026
  assert.equal(timeOf(null), 0); assert.equal(timeOf(undefined), 0); assert.equal(timeOf({}), 0);
  assert.equal(timeOf({ time: 90 }), 90); assert.equal(timeOf({ time: 0 }), 0); assert.equal(timeOf({ time: -15 }), 0);
  assert.equal(timeOf({ time: 'полтора часа' as unknown as number }), 0);
});

/* подсказка у времени в мастере (просьба владельца, 3 декабря 2026): кому какое время подходит; выбор и сборку она не меняет */
test('подсказка у времени: до 1 ч 15 мин — первый год, 1 ч 30 и 1 ч 45 — больше года, от 2 ч — после 2–3 лет; «не ограничено» — своя', () => {
  assert.deepEqual(TIMES.map(timeHint), [TIME_HINTS[0], TIME_HINTS[0], TIME_HINTS[1], TIME_HINTS[1], TIME_HINTS[2], TIME_HINTS[2], TIME_HINTS[2]]);
  assert.equal(TIME_HINTS[0], 'Хватит для роста — лучший выбор в первый год');
  assert.equal(TIME_HINTS[1], 'Для большинства, кто тренируется больше года');
  assert.equal(TIME_HINTS[2], 'Максимум объёма — имеет смысл после 2–3 лет');
  assert.equal(timeHint(0), '');                                       // «не ограничено»: подсказку с длиной тренировки пишет мастер (onboard.ts)
  assert.equal(timeHint(100), TIME_HINTS[1]);                          // время из записей не из списка — по тем же границам
});

test('берётся самый большой лимит, при котором самая длинная тренировка укладывается', () => {
  const longest = table({ 40: 63, 50: 69, 60: 79, 70: 88, 80: 101, 90: 107, 100: 115 });
  assert.deepEqual(fitBudget(LIMITS, longest, 75), { budget: 50, fits: true, min: 69 });
  assert.deepEqual(fitBudget(LIMITS, longest, 90), { budget: 70, fits: true, min: 88 });
  assert.deepEqual(fitBudget(LIMITS, longest, 105), { budget: 90, fits: true, min: 107 }, '107 минут показаны как 1 ч 45 — значит, укладывается');
  assert.deepEqual(fitBudget(LIMITS, longest, 120), { budget: 100, fits: true, min: 115 });
  assert.deepEqual(fitBudget(LIMITS.slice().reverse(), longest, 90).budget, 70, 'порядок списка лимитов не важен');
});

test('не укладывается ни один лимит: самый малый и честное «не помещается»', () => {
  const longest = table({ 40: 63, 50: 69, 60: 79, 70: 88, 80: 101, 90: 107, 100: 115 });
  assert.deepEqual(fitBudget(LIMITS, longest, 60), { budget: 40, fits: false, min: 63 });
});

test('длительность не обязана расти с лимитом: больший лимит, который укладывается, не пропускается', () => {
  /* числа условные. На примерных данных спад есть только на минуту (дневник неделей позже, «Сила: подтягивания», отдых 2:00: 99.5 мин при лимите 80 и 98.5 при 90),
     на экране обе — 1 ч 40, и на выбор лимита он не влияет; правило держит эта таблица */
  const longest = table({ 40: 59, 50: 72, 60: 80, 70: 92, 80: 101, 90: 103, 100: 101 });
  assert.equal(fitBudget(LIMITS, longest, 100).budget, 100);
  assert.equal(fitBudget(LIMITS, longest, 90).budget, 70);
});

test('сборки-примерки идут сверху вниз и только пока ответ не найден', () => {
  const asked: number[] = [], longest = (b: number) => { asked.push(b); return b + 10; };
  fitBudget(LIMITS, longest, 120);
  assert.deepEqual(asked, [100]);
  asked.length = 0; fitBudget(LIMITS, longest, 90);
  assert.deepEqual(asked, [100, 90, 80]);
  asked.length = 0; fitBudget(LIMITS, longest, 30);
  assert.deepEqual(asked, [100, 90, 80, 70, 60, 50, 40], 'каждый лимит спрошен один раз, даже когда не подошёл ни один');
});

test('примерные данные: лимит по времени на настоящих сборках — «Равномерно», гибрид, сила; отдых 2 минуты и полторы', () => {
  const cfg = Core.mergeCfg(noBack(readJson('data/config.json')));
  const W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
  const cases: [string, BuildOpts, number, Record<number, number | null>][] = [
    ['Равномерно, отдых 2:00', {}, 120, { 60: null, 75: 50, 90: 70, 105: 80, 120: 100, 135: 100, 150: 100 }],
    ['Равномерно, отдых 1:30', {}, 90, { 60: 50, 75: 70, 90: 80, 105: 100, 120: 100, 135: 100, 150: 100 }],
    ['Равномерно, отдых 3:00', {}, 180, { 60: null, 75: null, 90: 50, 105: 60, 120: 70, 135: 80, 150: 100 }],
    ['Гибрид: жим лежа, отдых 2:00', { focus: 'bench' }, 120, { 60: 40, 75: 50, 90: 70, 105: 90, 120: 100, 135: 100, 150: 100 }],
    ['Сила: все базовые, отдых 2:00', { strength: true }, 120, { 60: 40, 75: 60, 90: 70, 105: 100, 120: 100, 135: 100, 150: 100 }],
    ['Сила: жим лежа, отдых 2:00', { focus: 'bench', strength: true }, 120, { 60: 40, 75: 50, 90: 70, 105: 100, 120: 100, 135: 100, 150: 100 }]
  ];
  for (const [name, opts, rest, want] of cases) {
    const memo: Record<number, number> = {};
    const longest = (b: number) => memo[b] ?? (memo[b] = (pr => Math.max(...Core.SLOTS.map(sl => Core.estMinutes(pr.cfg, pr.slots[sl.id], rest))))(Core.buildProgram(W, cfg, Object.assign({ budget: b }, opts))));
    for (const t of TIMES) {
      const f = fitBudget(LIMITS, longest, t);
      assert.equal(f.fits ? f.budget : null, want[t], name + ', время ' + t);
      if (!f.fits) { assert.equal(f.budget, 40, name + ': не помещается — самый малый лимит'); assert.ok(shown(longest(40)) > t); continue; }
      assert.ok(shown(longest(f.budget)) <= t, name + ': самая длинная тренировка длиннее названного времени');
      for (const b of LIMITS.filter(v => v > f.budget)) assert.ok(shown(longest(b)) > t, name + ', время ' + t + ': лимит ' + b + ' тоже укладывается, а выбран ' + f.budget);
    }
  }
});

test('дни «День 1…3»: сборка сама укладывает каждый день во время, поэтому лимит по времени — лимит профиля, а с большим временем в дне не меньше упражнений', () => {
  /* решение владельца 23 ноября 2026: упражнений в дне — от времени на тренировку; 25 ноября 2026: время заполняется подходами выше 10 на мышцу, а в тренировке
     не больше десяти упражнений (rules.ts, fillTop и TIME_EX). Числа — в docs/04, раздел 2, вторая таблица; на экране их проверяет сценарий
     «программа: время на тренировку». Пара: подходов в неделю и упражнений в самом полном дне (стороны в паре — два упражнения).
     Отдых дневник ставит упражнению сам (просьба владельца, 25 ноября 2026; rules.ts, restOf): отдых профиля здесь ни при чём, и сборка с любым одна и та же */
  useDays(3, false);
  try {
    const W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
    const cases: [string, BuildOpts, Record<number, [number, number]>][] = [
      /* С 3 декабря 2026 отдых в многосуставных на ноги и со штангой — 3 мин, в остальных многосуставных — 2 мин 30 с (выбор владельца; rules.ts, REST):
         в то же время входит примерно на десятую меньше подходов (до того «Равномерно» — 41 / 59 / 71 / 86 / 100, «Гибрид» — 33 / 46 / 63 / 76 / 89 / 100).
         С того же дня в упражнении не больше четырёх подходов (выбор владельца; rules.ts, SET_CAP): «Равномерно» от 2 ч — 91–92 вместо 100,
         в десять упражнений дня больше не входит; до 1 ч 45 мин подходов почти столько же, раскладка другая */
      ['Равномерно', {}, { 60: [39, 5], 75: [50, 7], 90: [65, 8], 105: [79, 8], 120: [92, 10], 135: [91, 10], 150: [91, 10] }],
      ['Гибрид: жим лежа', { focus: 'bench' }, { 60: [30, 4], 75: [43, 6], 90: [54, 7], 105: [72, 9], 120: [84, 10], 135: [96, 10], 150: [100, 10] }],
      /* пункт 8 (решение владельца, 24 ноября 2026): под «Силой» — тройка или одно упражнение, по проценту идёт только цель, остальные базовые — обычные упражнения */
      /* «Новая схема» (решение владельца, 24 ноября 2026): тяжёлый день 3 × 4, лёгкий 3 × 8 и идёт в объём целиком — подсобке нужно меньше подходов */
      /* тройка за 1 ч 15 мин — 47 подходов: прежние 46 были неустойчивы, сразу после «Принять» сборка давала 47 (доводка поиска, 29 ноября 2026).
         С 2 декабря 2026 перед рабочими после разминки отдых 2 мин (выбор владельца; rules.ts, warmTime): упражнение с разминкой на минуту длиннее,
         в то же время входит меньше подходов — до 1 ч 30 мин везде, дальше и под «Силой» ничего не меняется */
      ['Сила: пауэрлифтерская тройка', { strength: true, triad: true }, { 60: [29, 4], 75: [42, 6], 90: [56, 8], 105: [65, 8], 120: [67, 9], 135: [67, 9], 150: [67, 9] }],
      /* в 1 ч 45 мин подходов на два меньше, чем в 1 ч 30 мин: уровень мышц тот же (8–12), раскладка другая. Под «Силой» время подходами не заполняется: подсобка ниже рабочей зоны.
         Выводы аудита (решение владельца, 25 ноября 2026): предплечья вне расчёта, «Сила: <движение>» — два дня без среднего: подходов под «Силой» меньше.
         Дни выровнены по длине (просьба владельца, 25 ноября 2026; rules.ts, EVEN): от 1 ч 30 мин в самом полном дне девять упражнений, а не десять.
         Разминочные подходы по типу упражнения (решение владельца, 25 ноября 2026; rules.ts, WARM): в то же время входит меньше подходов.
         «Сила: становая тяга» за 1 ч 15 мин — девять упражнений в самом полном дне, за 1 ч 30 мин — восемь (со 2 по 3 декабря 2026): в дне 3 девять упражнений по
         два подхода, у большинства мышца уже работала и разминки нет; с отдыхом 3 мин в многосуставных на ноги и со штангой и пределом в четыре подхода
         в упражнении (3 декабря 2026, rules.ts, REST и SET_CAP) — семь и восемь.
         Под «Силой» с 1 ч 45 мин подсобка уже на своём уровне, и время от отдыха не зависит.
         С 4 декабря 2026 у жима лежа при трёх тренировках третий день — день техники 3 × 8 (просьба владельца; rules.ts, soloDaysOf): он занимает место
         в дне, а полтора подхода груди поиск не снимает — передние дельты держит жим гантелей (до того — 36 / 6, 48 / 7, 63 / 7, 72 / 9, 69 / 9 …);
         у становой третьего дня нет.
         С 8 декабря 2026 у становой тяжёлый и лёгкий день — с ровными промежутками (выбор владельца; rules.ts, evenLifts): тяжёлый день переехал из дня 2 в день 1,
         лёгкий — в день 3 (до того — 50 / 7, 63 / 8, 71 / 9, 71 / 10 …) */
      ['Сила: жим лежа', { focus: 'bench', strength: true }, { 60: [34, 5], 75: [48, 7], 90: [61, 9], 105: [72, 8], 120: [71, 9], 135: [71, 9], 150: [71, 9] }],
      ['Сила: становая тяга', { focus: 'deadlift', strength: true }, { 60: [36, 6], 75: [48, 8], 90: [61, 8], 105: [72, 8], 120: [71, 9], 135: [71, 9], 150: [71, 9] }]
    ];
    for (const [name, opts, want] of cases) {
      const cfg = Core.mergeCfg(noBack(readJson('data/config.json')));
      for (const t of TIMES) {
        const memo: Record<number, ReturnType<typeof Core.buildProgram>> = {}, at = (b: number) => memo[b] ?? (memo[b] = Core.buildProgram(W, cfg, Object.assign({ budget: b, time: t }, opts)));
        const longest = (b: number) => Math.max(...Core.SLOTS.map(sl => Core.estMinutes(at(b).cfg, at(b).slots[sl.id])));
        const f = fitBudget(LIMITS, longest, t), pr = at(f.budget);
        assert.deepEqual([f.fits, f.budget], [true, 100], name + ', время ' + t + ': укладывается лимит профиля');
        assert.ok(Core.SLOTS.every(sl => shown(Core.estMinutes(pr.cfg, pr.slots[sl.id])) <= t), name + ', время ' + t + ': тренировка длиннее названного времени');
        assert.deepEqual([+Core.SLOTS.reduce((a, sl) => a + pr.after.load[sl.id], 0).toFixed(1), Math.max(...Core.SLOTS.map(sl => pr.slots[sl.id].length))], want[t], name + ', время ' + t);
      }
      /* отдых профиля — прежняя настройка: с днями «День N» он ни на что не влияет */
      const fast = Core.mergeCfg(noBack(readJson('data/config.json'))); fast.rest = 60;
      const a = Core.buildProgram(W, cfg, Object.assign({ budget: 100, time: 90 }, opts)), b = Core.buildProgram(W, fast, Object.assign({ budget: 100, time: 90 }, opts));
      assert.deepEqual(Core.SLOTS.map(sl => b.slots[sl.id].map(e => e.ex + ':' + e.n)), Core.SLOTS.map(sl => a.slots[sl.id].map(e => e.ex + ':' + e.n)), name + ': отдых профиля изменил сборку');
    }
  } finally { useDays(null, true); }
});
