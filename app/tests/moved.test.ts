/* Переезд в другой день (выбор владельца «Переезд с историей», 10 декабря 2026; docs/03, раздел 27.1): упражнение, которое после пересборки
   программы встало в другой день, забирает свою историю с собой — «к прошлой», прирост, отметки журнала, статус, «Плато» и вес плана продолжают
   его последний раз в старом дне (rules.ts, lineBack, lineOf, lineFor, dayLines, lineLast). Упражнение в двух днях недели — по-прежнему каждый день отдельно
   (perday.test.ts). Атлет выдуман, даты — в году примерных данных. С таблицей дней эталона — как у эталона. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { dayDelta, dayMarks, dayRuns, lineCtx, lineFor, ofDay, plateauOf, prevInDay, statusDays } from '../src/core/rules.ts';
import type { Cfg, Workout } from '../src/core/types.ts';

function withDays<T>(n: number | null, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const iso = (d0: string, add: number) => { const d = new Date(d0 + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + add); return d.toISOString().slice(0, 10); };
const MON = '2025-09-01', FX = 'lat_raise_db', OFF: Record<string, number> = { mon: 0, wed: 2, fri: 4 };
/** Тренировка недели k в дне slot: подходы «вес × повторы» (и запас) */
const wo = (k: number, slot: string, sets: [number, number, number?][], ex = FX): Workout => {
  const date = iso(MON, 7 * k + OFF[slot]);
  return { id: date, date, slot, note: '', open: false, items: [{ ex, range: [8, 12], cyc: null, note: '', skip: false, rir: null, sets: sets.map(([w, r, q]) => q == null ? { w, r } : { w, r, q }) }] } as unknown as Workout;
};
const x3 = (w: number, r: number, q?: number): [number, number, number?][] => [[w, r, q], [w, r, q], [w, r, q]];
/** Настройка с принятой программой: упражнение стоит в днях days */
function cfgWith(days: string[], since: string): Cfg {
  const cfg = Core.mergeCfg(readJson('data/config.json'));
  cfg.program = { since, slots: { mon: days.includes('mon') ? [{ ex: FX }] : [], wed: days.includes('wed') ? [{ ex: FX }] : [], fri: days.includes('fri') ? [{ ex: FX }] : [] } };
  return cfg;
}
const statOf = (W: Workout[], cfg: Cfg) => Core.exStats(W, cfg, FX, Core.program(W, cfg))!;
const tags = (W: Workout[], cfg: Cfg, slot: string, date: string) => Core.adapt(W, cfg, slot, date).props.filter(p => p.ex === FX && /Плато|Откат/.test(p.tag)).map(p => p.tag + ': ' + p.notes[0]);

test('переехало из третьего дня во второй: «к прошлой», прирост, отметки и статус продолжают старый день', () => withDays(3, () => {
  /* шесть недель в пятницу, после пересборки — в среду; в среду 10 × 12 с запасом 2 — лучше последней пятницы (10 × 10 с запасом 1) */
  const W = [10, 11, 10, 11, 12, 10].map((r, k) => wo(k, 'fri', x3(r === 12 ? 9 : 10, r === 12 ? 12 : r, 1))).concat([wo(6, 'wed', x3(10, 12, 2))]);
  const cfg = cfgWith(['wed'], iso(MON, 42)), s = statOf(W, cfg), at = lineCtx(cfg, W, FX), last = s.ss.length - 1;
  /* раньше: в среде прошлой тренировки нет — «–», прирост «0% с <среды>», в линии одна тренировка */
  assert.equal(ofDay(s.ss, 'wed').length, 1);
  /* теперь: «к прошлой» — последняя пятница, +7.3% (повторы с запасом 14 против 11, по Эпли) */
  const p = prevInDay(s.ss, last, at)!;
  assert.deepEqual([p.slot, p.date, +Core.pct(s.last.metric, p.metric).toFixed(1)], ['fri', iso(MON, 39), 7.3]);
  /* прирост — от первой пятницы, все семь тренировок */
  const d = dayDelta(s, at);
  assert.deepEqual([d.first.date, d.n], [iso(MON, 4), 7]);
  /* отметка среды — рекорд линии; пятница больше не идёт отдельным днём */
  assert.equal(dayMarks(s.ss, at)[iso(MON, 44)], 'pr');
  assert.deepEqual(dayRuns(s.ss, at).map(g => [g.slot, g.ss.length]), [['wed', 7]]);
  assert.deepEqual(statusDays(cfg, s), { st: 'up', days: [] });
}));

test('«Плато» после переезда видно сразу, а не через 5–6 недель', () => withDays(3, () => {
  /* шесть недель в пятницу на 10 × 8, две недели в среду на 10 × 8 */
  const W = Array.from({ length: 6 }, (_, k) => wo(k, 'fri', x3(10, 8))).concat([wo(6, 'wed', x3(10, 8)), wo(7, 'wed', x3(10, 8))]);
  const cfg = cfgWith(['wed'], iso(MON, 42)), date = iso(MON, 58), ss = statOf(W, cfg).ss;
  /* раньше: в среде две тренировки — плато не видно */
  assert.equal(plateauOf(ofDay(ss, 'wed'), date, 1), null);
  /* теперь: линия среды — восемь недель без прибавки; день один, «в этом дне» не пишется */
  assert.equal(lineFor(ss, 'wed', date, lineCtx(cfg, W, FX)).length, 8);
  assert.match(tags(W, cfg, 'wed', date)[0], /^Плато[^:]*: 4 недели без прибавки ни в одном подходе/);
}));

test('вернулось в прежний день: вес плана — с последнего раза в другом дне, а не со старой записи этого дня', () => withDays(3, () => {
  /* четыре недели в пятницу на 10 кг, четыре недели в среду, где вес дошёл до 12.5, после новой пересборки — снова в пятницу */
  const W = Array.from({ length: 4 }, (_, k) => wo(k, 'fri', x3(10, 10))).concat([10, 12, 8, 10].map((r, k) => wo(4 + k, 'wed', x3(k < 2 ? 11 : 12.5, r))));
  const cfg = cfgWith(['fri'], iso(MON, 56)), date = iso(MON, 60);
  /* прошлый раз в пятнице — четыре недели назад, 10 кг */
  assert.equal(Core.lastSessionItem(W, FX, 'fri', date)!.w.date, iso(MON, 25));
  /* план пятницы — от последней среды, 12.5 кг */
  assert.deepEqual(Core.makeItem(W, cfg, FX, 'fri', date).sets.map(x => x.w), [12.5, 12.5, 12.5]);
  /* «к прошлой» у первой пятницы после среды — последняя среда */
  const W2 = W.concat([wo(8, 'fri', x3(12.5, 11))]), s = statOf(W2, cfg);
  assert.equal(prevInDay(s.ss, s.ss.length - 1, lineCtx(cfg, W2, FX))!.date, iso(MON, 51));
  /* с таблицей дней эталона — как у эталона: прошлый раз этого дня */
  withDays(null, () => assert.deepEqual(Core.makeItem(W, cfg, FX, 'fri', date).sets.map(x => x.w), Core.makeItem(W, Core.mergeCfg(readJson('data/config.json')), FX, 'fri', date).sets.map(x => x.w)));
}));

test('стало сразу в двух днях: новый день — отдельно, даже пока прежний ещё не повторился', () => withDays(3, () => {
  /* махи были только в пятницу; новая программа ставит их в понедельник и пятницу, понедельник уже был, пятницы ещё нет */
  const W = [wo(0, 'fri', x3(10, 10)), wo(1, 'mon', x3(10, 11))];
  const both = cfgWith(['mon', 'fri'], iso(MON, 7)), one = cfgWith(['mon'], iso(MON, 7));
  /* пятница осталась в программе — понедельник начинается заново; программа без пятницы — понедельник продолжает её */
  assert.equal(prevInDay(statOf(W, both).ss, 1, lineCtx(both, W, FX)), null);
  assert.equal(prevInDay(statOf(W, one).ss, 1, lineCtx(one, W, FX))!.date, iso(MON, 4));
  /* пятница повторилась через четыре дня — дни идут рядом при любой программе: понедельник отдельно, пятница — к прошлой пятнице */
  const W2 = W.concat([wo(1, 'fri', x3(10, 8))]);
  for (const cfg of [both, one]) {
    const s = statOf(W2, cfg), at = lineCtx(cfg, W2, FX);
    assert.deepEqual([prevInDay(s.ss, 1, at), prevInDay(s.ss, 2, at)!.date], [null, iso(MON, 4)]);
    /* статус и «застой: день N» — по двум дням, как при «каждом дне отдельно» */
    assert.deepEqual(dayRuns(s.ss, at).map(g => g.slot), ['mon', 'fri']);
  }
}));

test('одно упражнение в двух днях недели — каждый день отдельно, как раньше', () => withDays(3, () => {
  /* понедельник и пятница четыре недели; в понедельник 10 × 10, в пятницу 10 × 8 */
  const W: Workout[] = [];
  for (let k = 0; k < 4; k++) W.push(wo(k, 'mon', x3(10, 10)), wo(k, 'fri', x3(10, 8)));
  for (const cfg of [cfgWith(['mon', 'fri'], iso(MON, 0)), Core.mergeCfg(readJson('data/config.json'))]) {
    const s = statOf(W, cfg), at = lineCtx(cfg, W, FX);
    /* первая пятница — без прошлой: понедельник вернулся через три дня */
    assert.equal(prevInDay(s.ss, 1, at), null);
    assert.equal(prevInDay(s.ss, s.ss.length - 1, at)!.date, iso(MON, 18));
    assert.deepEqual(dayRuns(s.ss, at).map(g => [g.slot, g.ss.length]), [['mon', 4], ['fri', 4]]);
  }
}));

test('день, где упражнение было в плане, но ушло по боли, — в ходу: это не переезд', () => withDays(3, () => {
  /* среда и пятница четыре недели; две среды упражнение ушло по боли (не сделано, пометка sore), пятницы шли */
  const sore = (k: number): Workout => { const w = wo(k, 'wed', x3(12, 10)); w.items[0] = Object.assign(w.items[0], { skip: true, sore: true, sets: w.items[0].sets.map(x => ({ w: x.w, r: null, skip: true })) }); return w; };
  const W: Workout[] = [];
  for (let k = 0; k < 6; k++) W.push(k < 4 ? wo(k, 'wed', x3(10, 10)) : sore(k), wo(k, 'fri', x3(k < 4 ? 10 : 12, 10)));
  const cfg = Core.mergeCfg(readJson('data/config.json')), date = iso(MON, 44);
  /* план среды — от последней сделанной среды (10 кг), а не от пятницы (12 кг) */
  assert.deepEqual(Core.makeItem(W, cfg, FX, 'wed', date).sets.map(x => x.w), [10, 10, 10]);
  /* следующая среда сделана — «к прошлой» у неё прошлая сделанная среда */
  const W2 = W.concat([wo(6, 'wed', x3(10, 11))]), s = statOf(W2, cfg);
  assert.equal(prevInDay(s.ss, s.ss.length - 1, lineCtx(cfg, W2, FX))!.date, iso(MON, 23));
}));

test('с таблицей дней эталона — «к прошлой» и прирост по всем тренировкам подряд', () => {
  const W = [10, 11].map((r, k) => wo(k, 'fri', x3(10, r))).concat([wo(2, 'wed', x3(10, 12))]);
  const cfg = cfgWith(['wed'], iso(MON, 14)), s = statOf(W, cfg);
  assert.equal(prevInDay(s.ss, 2)!.date, iso(MON, 11));
  assert.deepEqual([dayDelta(s).n, dayDelta(s).delta], [s.n, s.delta]);
});
