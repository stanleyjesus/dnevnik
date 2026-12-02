/* Таймеры идущей тренировки (решение владельца, 1 декабря 2026; docs/03, раздел 20): core/pace.ts, warmUpSec и restSec.
   Таймер и прогноз должны совпадать: отсчёт разминки, подходы и отсчёты отдыха складываются ровно в оценку времени дневника (estMinutes) без темпа.
   С днями «День 1…3» на примерных данных из data/. Экран — ui/timer.ts, сценарий «тренировка: таймеры разминки и отдыха». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { TIMER, restSec, setPace, warmUpSec } from '../src/core/pace.ts';
import { byPct, REST, restOf, WARM, warmSets, warmTime } from '../src/core/rules.ts';
import type { Item, Workout } from '../src/core/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); setPace(1); } }
const seedCfg = () => Core.mergeCfg(readJson('data/config.json'));
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
/* план каждого дня после примерного журнала */
function plans() {
  const cfg = seedCfg(), W = seedW(), last = W[W.length - 1].date;
  return { cfg, days: Core.SLOTS.map((sl, i) => { const A = Core.adapt(W, cfg, sl.id, Core.addDays(last, i + 1)); return Core.applyAdapt(A, A.off0).items as Item[]; }) };
}

test('таймер и прогноз: разминка, подходы и отдых одного упражнения складываются в оценку времени', () => withDays(3, () => {
  const { cfg, days } = plans();
  let n = 0;
  for (const items of days) for (const it of items) {
    const sets = it.sets.filter(s => !s.warm && !s.skip).length;
    if (!sets) continue;
    const set = byPct(cfg, it.ex) || Core.isLight(cfg, it.ex) ? 25 : 40;
    const sum = warmUpSec(cfg, [it]) + sets * (set + restSec(cfg, it.ex));
    assert.equal(sum, Math.round(Core.estMinutes(cfg, [it], null, false, true) * 60), Core.exName(cfg, it.ex) + ': отсчёты и подходы — ровно оценка');
    n++;
  }
  assert.ok(n >= 12, 'проверено ' + n + ' упражнений');
}));

test('отсчёт разминки — до первого рабочего подхода: общая разминка, снаряд и разминочные подходы первого упражнения', () => withDays(3, () => {
  const { cfg, days } = plans();
  for (const items of days) {
    const first = items[0], k = warmSets(cfg, first.ex, true);
    assert.equal(warmUpSec(cfg, items), TIMER.warm + 60 + warmTime(k));
    assert.equal(warmTime(k), k * WARM.sec + (k ? WARM.last - WARM.rest : 0), 'по 1 мин 30 с на разминочный подход, перед рабочими отдых на минуту дольше');
    assert.ok(warmUpSec(cfg, items) >= 6 * 60 && warmUpSec(cfg, items) <= 12 * 60, 'от 6 до 12 минут');
    /* «не делал» у первого упражнения — разминка под следующее */
    const skip = Core.clone(items); skip[0].skip = true;
    assert.equal(warmUpSec(cfg, skip), TIMER.warm + 60 + warmTime(warmSets(cfg, skip[1].ex, true)));
  }
  assert.equal(warmUpSec(cfg, []), TIMER.warm, 'пустая тренировка — только общая разминка');
}));

test('отдых — по типу упражнения, у пары сторон — половина; темп атлета таймер не меняет', () => withDays(3, () => {
  const { cfg, days } = plans();
  const all = days.flat(), seen = new Set(all.map(it => restSec(cfg, it.ex)));
  for (const v of seen) assert.ok([REST.heavy, REST.light, REST.free, REST.other, REST.iso, REST.other / 2, REST.iso / 2, REST.free / 2].includes(v), 'отдых ' + v + ' с — из правил');
  const uni = Object.keys(cfg.ex).find(id => cfg.ex[id].uni);
  assert.ok(uni, 'в примерном справочнике есть упражнение на одну сторону');
  assert.equal(restSec(cfg, uni!), restOf(cfg, uni!) / 2, 'у пары сторон — половина: стороны идут по очереди');
  const before = all.map(it => [warmUpSec(cfg, [it]), restSec(cfg, it.ex)]);
  setPace(1.3);
  assert.deepEqual(all.map(it => [warmUpSec(cfg, [it]), restSec(cfg, it.ex)]), before, 'с темпом 1.3 отсчёты те же: таймер задаёт отдых по методике');
  assert.ok(Core.estMinutes(cfg, days[0]) > Core.estMinutes(cfg, days[0], null, false, true), 'а оценка времени — по темпу');
}));
