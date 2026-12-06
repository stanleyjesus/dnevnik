/* Каждый день отдельно (просьба владельца, 29 ноября 2026; docs/03, раздел 27): упражнение, которое стоит в нескольких днях программы, с днями «День N»
   оценивается по каждому дню — тренировка сравнивается только с тренировками того же дня. Так считаются отметки журнала (rules.ts, dayMarks), статус на
   «Прогрессе» (statusDays), прирост (dayDelta) и «к прошлой» (prevInDay), «Плато», «Откат» и «Разгрузка» плана (adapt.ts). Максимум упражнения — общий.
   Атлет выдуман; «как раньше» — то же правило на всех тренировках подряд, без деления по дням. С таблицей дней эталона — как у эталона. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { dayDelta, dayMarks, ofDay, plateauOf, prevInDay, statusDays } from '../src/core/rules.ts';
import type { Session, Workout } from '../src/core/types.ts';

function withDays<T>(n: number | null, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const iso = (d0: string, add: number) => { const d = new Date(d0 + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
const MON = '2025-09-01', FX = 'lat_raise_db';
/** Тренировка: день, дата, упражнения — id и подходы «вес × повторы» */
const wo = (date: string, slot: string, items: [string, [number, number][]][]): Workout => ({ id: date, date, slot, note: '', open: false,
  items: items.map(([ex, sets]) => ({ ex, range: [8, 12], cyc: null, note: '', skip: false, rir: null, sets: sets.map(([w, r]) => ({ w, r })) })) }) as unknown as Workout;
/** Недели махов: в понедельник (день 1) и в пятницу (день 3) — подходы по неделям; null — в этот день упражнения нет */
function weeks(mon: ([number, number][] | null)[], fri: ([number, number][] | null)[], ex = FX) {
  const W: Workout[] = [];
  mon.forEach((s, k) => { if (s) W.push(wo(iso(MON, 7 * k), 'mon', [[ex, s]])); if (fri[k]) W.push(wo(iso(MON, 7 * k + 4), 'fri', [[ex, fri[k]!]])); });
  return W;
}
const x3 = (w: number, r: number): [number, number][] => [[w, r], [w, r], [w, r]];
/* то же правило на всех тренировках подряд — как было до 29 ноября 2026 */
const together = (ss: Session[]) => ss.map(x => Object.assign({}, x, { slot: 'mon' }));
const cfg0 = () => Core.mergeCfg(readJson('data/config.json'));
const tags = (W: Workout[], slot: string, date: string) => Core.adapt(W, cfg0(), slot, date).props.filter(p => /Плато|Откат|Разгрузка/.test(p.tag)).map(p => p.tag.split(' · ')[0] + ': ' + p.notes[0]);

test('пример владельца: махи 10 × 10 в первый день и 10 × 8 во второй — не застой и не откат, у каждого дня свой рост', () => withDays(3, () => {
  /* оба дня растут на повтор раз в две недели, в понедельник на седьмой неделе вес 11 кг */
  const W = weeks([10, 10, 11, 11, 12, 12].map(r => x3(10, r)).concat([x3(11, 10), x3(11, 10)]), [8, 8, 9, 9, 10, 10, 11, 11].map(r => x3(10, r)));
  const cfg = cfg0(), s = Core.exStats(W, cfg, FX, Core.program(W, cfg))!;
  const fri = (m: Record<string, string>) => Object.entries(m).filter(([wid]) => W.find(w => w.id === wid)!.slot === 'fri').map(([wid, v]) => wid.slice(5) + ':' + v);
  /* по дням: у пятницы только рекорды — 10 × 9, 10 × 10, 10 × 11 */
  assert.deepEqual(fri(dayMarks(s.ss)), ['09-19:pr', '10-03:pr', '10-17:pr']);
  /* раньше: пятница сравнивалась с понедельником — «застой» на второй, четвёртой и шестой неделе и «откат» на восьмой */
  assert.deepEqual(fri(dayMarks(together(s.ss))), ['09-12:flat', '09-26:flat', '10-10:flat', '10-24:down']);
  assert.deepEqual(statusDays(cfg, s), { st: 'up', days: [] });
  /* в плане обоих дней ни «Плато», ни «Отката», ни «Разгрузки» */
  assert.deepEqual([tags(W, 'mon', iso(MON, 56)), tags(W, 'fri', iso(MON, 60))], [[], []]);
}));

test('первый день растёт, второй стоит: застой — во втором дне, «Плато» — только в его плане', () => withDays(3, () => {
  const W = weeks([10, 10, 11, 11, 12, 12, 12, 12, 12].map((r, k) => x3(k >= 6 ? 11 : 10, k >= 6 ? r - 2 + (k - 6) : r)), Array.from({ length: 9 }, () => x3(10, 8)));
  const cfg = cfg0(), s = Core.exStats(W, cfg, FX, Core.program(W, cfg))!;
  assert.deepEqual(statusDays(cfg, s), { st: 'flat', days: ['fri'] });
  /* «Прогресс» пишет «застой: день 3»: в первом дне рост */
  assert.deepEqual(statusDays(cfg, { id: FX, ss: ofDay(s.ss, 'mon'), status: s.status }), { st: 'up', days: [] });
  assert.deepEqual(tags(W, 'mon', iso(MON, 63)), []);
  assert.deepEqual(tags(W, 'fri', iso(MON, 67)), ['Плато: в этом дне 4 недели без прибавки ни в одном подходе (лучший — 10 × 8, 12 сентября): сначала проверь запас — последний подход до отказа и запас 0. Выйдет больше повторов, чем обычно, — это не плато, и вес пойдёт вверх']);
  /* раньше рост понедельника закрывал застой пятницы: плато по всем тренировкам не видно */
  assert.equal(plateauOf(s.ss, iso(MON, 67), 1), null);
}));

test('«Откат» — только по своему дню: пятница после понедельника не откат', () => withDays(3, () => {
  /* четыре недели махи в оба дня, дальше — только в пятницу; результат не меняется */
  const W = weeks(Array.from({ length: 8 }, (_, k) => k < 4 ? x3(10, 10) : null), Array.from({ length: 8 }, () => x3(10, 7)));
  const cfg = cfg0(), ss = Core.exStats(W, cfg, FX, Core.program(W, cfg))!.ss, date = iso(MON, 60);
  /* раньше: лучший подход последних недель (пятница, 10 × 7) против прежних (понедельник, 10 × 10) — «Откат», все подходы −10% */
  assert.equal(plateauOf(ss, date, 1)!.tag, 'Откат');
  /* по дням: пятница восемь недель на 10 × 7 — плато, вес не снижается, сначала проверка запаса */
  assert.equal(plateauOf(ofDay(ss, 'fri'), date, 1)!.tag, 'Плато');
  assert.match(tags(W, 'fri', date)[0], /^Плато: 4 недели без прибавки ни в одном подходе/);
}));

test('«Разгрузка» сравнивает тренировку с прошлой тренировкой того же дня', () => withDays(3, () => {
  /* шесть упражнений в двух днях, во втором дне на два повтора меньше, оба дня растут */
  const six = ['incline_db', 'pec_fly', 'lat_pulldown', 'row_machine', 'lat_raise_db', 'tri_pushdown'], W: Workout[] = [];
  const day = (k: number, slot: string, r: number) => wo(iso(MON, 7 * k + (slot === 'fri' ? 4 : 0)), slot, six.map(ex => [ex, x3(20, r)] as [string, [number, number][]]));
  for (let k = 0; k < 4; k++) W.push(day(k, 'mon', 10 + (k >> 1)), day(k, 'fri', 8 + (k >> 1)));
  const cfg = cfg0(), a = Core.adapt(W, cfg, 'mon', iso(MON, 28));
  /* раньше: последняя тренировка (пятница) хуже прошлой (понедельник) у всех шести — разгрузка */
  const st = Core.allStats(W, cfg).filter(s => six.includes(s.id));
  assert.equal(st.filter(s => s.last.metric < s.ss[s.n - 2].metric * 0.98).length, 6);
  assert.deepEqual([a.deload, a.worse, a.of], [false, 0, 6]);
  /* спад в пятнице: пятница хуже прошлой пятницы у всех шести, но одна тренировка — ещё не усталость (две проверки подряд, 6 декабря 2026) */
  W[W.length - 1] = day(3, 'fri', 7);
  const b = Core.adapt(W, cfg, 'mon', iso(MON, 28));
  assert.deepEqual([b.deload, b.worse, b.of], [false, 6, 6]);
  /* настоящий спад: и понедельник до неё хуже прошлого понедельника — разгрузка */
  W[W.length - 2] = day(3, 'mon', 9);
  const c = Core.adapt(W, cfg, 'mon', iso(MON, 28));
  assert.deepEqual([c.deload, c.worse, c.of], [true, 6, 6]);
}));

test('«Неделей позже»: разгибания ног в среду и пятницу — прирост и отметки по своему дню, статусы прежние', () => {
  const later = readJson('data/later.json').profiles[0], W: Workout[] = Core.sortW(later.workouts.map((d: Record<string, unknown>) => Core.fromDoc(String(d.id), d)));
  withDays(3, () => {
    const cfg = Core.mergeCfg(later.config), s = Core.exStats(W, cfg, 'leg_ext', Core.program(W, cfg))!, d = dayDelta(s);
    /* последняя тренировка — пятница 15 ноября; прирост от первой пятницы, 17 октября (45 × 12): +11.2% за 5 тренировок вместо +13.9% от среды 10 сентября */
    assert.deepEqual([+d.delta.toFixed(1), d.first.date, d.n, +s.delta.toFixed(1)], [11.2, '2025-10-17', 5, 13.9]);
    /* 31 октября 47.5 × 12 — рекорд пятниц; раньше — «застой» после рекорда среды */
    assert.deepEqual([dayMarks(s.ss)['2025-10-31'], dayMarks(together(s.ss))['2025-10-31']], ['pr', 'flat']);
    /* «к прошлой» у пятницы 15 ноября — пятница 7 ноября, а не среда 12 ноября */
    assert.equal(prevInDay(s.ss, s.ss.length - 1)!.date, '2025-11-07');
    assert.deepEqual(statusDays(cfg, s), { st: 'up', days: [] });
  });
  /* с таблицей дней эталона — как у эталона: статус, прирост и прошлая тренировка — по всем тренировкам */
  const cfg = Core.mergeCfg(later.config), s = Core.exStats(W, cfg, 'leg_ext', Core.program(W, cfg))!;
  assert.deepEqual([statusDays(cfg, s), dayDelta(s).delta, prevInDay(s.ss, s.ss.length - 1)!.date], [{ st: s.status, days: [] }, s.delta, '2025-11-12']);
});
