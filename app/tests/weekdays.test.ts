/* Дни недели вместо числа дней (просьба владельца, 6 декабря 2026): в мастере атлет отмечает дни недели, из них — число дней программы,
   а при двух днях — идут ли они подряд: тогда «Масса» — сплит (core/days.ts, WEEKDAYS, weekList, weekPairs, weekOf; core/rules.ts, splitOn; split.test.ts).
   При трёх и четырёх днях дни подряд программу не меняют (выбор владельца тем же днём). День программы остаётся «Днём N»: «День 1» — первый отмеченный день от понедельника */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { DAY_COUNTS, useDays, WEEKDAYS, weekList, weekOf, weekPairs } from '../src/core/days.ts';
import { pairsOf, twoInRow } from '../src/core/rules.ts';
import { withStarter } from '../src/core/starter.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
/* все наборы из n дней недели по порядку */
const weeks = (n: number): number[][] => {
  const out: number[][] = [], go = (from: number, got: number[]) => { if (got.length === n) { out.push(got); return; } for (let d = from; d <= 7; d++) go(d + 1, got.concat(d)); };
  go(1, []);
  return out;
};

test('семь дней недели от понедельника', () => {
  assert.deepEqual(WEEKDAYS, ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']);
});

test('дни недели из настройки: целые 1–7 без повторов по порядку, негодное — пусто', () => {
  assert.deepEqual(weekList([5, 1, 3]), [1, 3, 5]);
  assert.deepEqual(weekList([1, 1, 8, 0, 2.5, '3', null, 7]), [1, 7]);
  assert.deepEqual(weekList('1,3,5'), []);
  assert.deepEqual(weekList(undefined), []);
});

test('дни подряд — соседние дни программы, между которыми сутки, и воскресенье с понедельником по кругу', () => {
  assert.deepEqual(weekPairs([1, 3, 5]), [], 'Пн, Ср, Пт — подряд нет');
  assert.deepEqual(weekPairs([1, 2, 3]), ['mon-wed', 'wed-fri'], 'Пн, Вт, Ср: дни 1–2 и 2–3');
  assert.deepEqual(weekPairs([1, 2, 4, 5]), ['mon-wed', 'fri-d4'], 'Пн, Вт, Чт, Пт: дни 1–2 и 3–4');
  assert.deepEqual(weekPairs([1, 5, 6, 7]), ['wed-fri', 'fri-d4', 'd4-mon'], 'Пн, Пт, Сб, Вс: воскресенье и понедельник — тоже подряд');
  assert.deepEqual(weekPairs([6, 7]), ['mon-wed'], 'Сб и Вс: дни 1 и 2 подряд');
  assert.deepEqual(weekPairs([1, 7]), ['wed-mon'], 'Пн и Вс: за днём 2 (Вс) — день 1 (Пн)');
  assert.deepEqual(weekPairs([1, 4]), [], 'Пн и Чт — не подряд');
  for (const w of weeks(2)) assert.equal(twoInRow(weekPairs(w)), w[1] - w[0] === 1 || w[1] - w[0] === 6, w.join() + ': два дня подряд');
});

test('при двух днях правила «Дни подряд» нет — только сплит; при трёх и четырёх подряд не все дни', () => {
  withDays(2, () => assert.deepEqual(pairsOf(Core.mergeCfg(Object.assign(withStarter(readJson('data/config.json')), { days: 2, pairs: ['mon-wed'] }) as never), Core.SLOTS), []));
  for (const n of [3, 4]) withDays(n, () => {
    for (const w of weeks(n)) {
      const pairs = weekPairs(w), cfg = Core.mergeCfg(Object.assign(withStarter(readJson('data/config.json')), { days: n, week: w, pairs }) as never);
      assert.ok(pairs.length < n, w.join() + ': пар меньше, чем дней');
      assert.deepEqual(pairsOf(cfg, Core.SLOTS).map(p => p.join('-')), pairs, w.join() + ': сборка видит те же дни подряд');
    }
  });
  assert.ok(weeks(4).every(w => weekPairs(w).length >= 1), 'четыре дня из семи без дней подряд не бывают');
});

test('какие дни отмечены: сохранённые, а без них — первые по календарю с теми же днями подряд или через равные промежутки', () => {
  assert.deepEqual(weekOf({ week: [2, 4, 6] }, 3), [2, 4, 6], 'сохранённые');
  assert.deepEqual(weekOf(null, 2), [1, 4]);
  assert.deepEqual(weekOf({}, 3), [1, 3, 5]);
  assert.deepEqual(weekOf({}, 4), [1, 2, 4, 5]);
  assert.deepEqual(weekOf({ week: [1, 3, 5] }, 2), [1, 4], 'отмечено три дня, а дней два (поменяли без дней недели) — как без отметки');
  assert.deepEqual(weekOf({ pairs: ['mon-wed'] }, 3), [1, 2, 4], 'дни 1 и 2 подряд — Пн, Вт, Чт');
  assert.deepEqual(weekOf({ pairs: ['mon-wed', 'wed-fri'] }, 3), [1, 2, 3], 'дни 1–2 и 2–3 подряд — Пн, Вт, Ср');
  assert.deepEqual(weekOf({ pairs: ['fri-d4'] }, 4), [1, 3, 5, 6], 'при четырёх днях только 3–4 подряд — Пн, Ср, Пт, Сб');
  assert.deepEqual(weekOf({ pairs: ['fri-d4'] }, 3), [1, 3, 5], 'пара с днём вне недели не в счёт');
  assert.deepEqual(weekOf({ week: [1, 3, 5] }, 5), [1, 3, 5], 'негодное число дней — три');
  assert.deepEqual(weekOf({ pairs: ['mon-wed'] }, 2), [1, 2], 'два дня подряд без отметки дней — Пн, Вт');
  assert.deepEqual(weekOf({ pairs: ['wed-mon'] }, 2), [1, 7], 'Вс и Пн — Пн, Вс');
  for (const n of DAY_COUNTS) for (const w of weeks(n)) {
    const got = weekOf({ pairs: weekPairs(w) }, n);
    assert.equal(got.length, n);
    assert.deepEqual(weekPairs(got), weekPairs(w), w.join() + ': дни подряд на экране — те же, что сохранены');
  }
});
