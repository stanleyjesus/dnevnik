/* День тренировки по порядку (просьба владельца, 2 декабря 2026): с днями «День N» атлет день не выбирает — дневник предлагает дни по порядку и по кругу
   (core/days.ts, nextDay), новая программа начинается с «Дня 1» (поле day1 программы; его пишет «Принять программу», ui/draft.ts, putProgram).
   С таблицей дней эталона следующий день — как у эталона (nextSlot). Всё — на примерных данных из data/. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, Ref } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { nextDay, useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import type { Cfg, Workout } from '../src/core/types.ts';
import { S, derive } from '../src/ui/state.ts';

const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
/* тренировка дня slot на дату date: подходы последней примерной тренировки; skip — всё «не делал», open — идёт */
const mk = (slot: string, date: string, o: { skip?: boolean; open?: boolean; old?: boolean; id?: string } = {}): Workout => {
  const w = plain(seedW().pop()!) as Workout;
  Object.assign(w, { id: o.id || date, date, slot, open: !!o.open });
  if (o.old) w.old = true;
  if (o.skip) for (const it of w.items) { it.skip = true; it.sets.forEach(s => { s.r = null; s.skip = true; }); }
  return w;
};
const cfgOf = (program: unknown = null): Cfg => Core.mergeCfg(Object.assign(withStarter(readJson('data/config.json')), program ? { program } : {}) as never);
const prog = (days: string[], extra: Record<string, unknown> = {}) => Object.assign({ name: 'Проба', since: '2025-11-17', made: '2025-11-17', slots: Object.fromEntries(days.map(id => [id, [{ ex: 'bench' }]])) }, extra);

test('пустой дневник и новая программа начинаются с «Дня 1»', () => {
  for (const n of [2, 3, 4]) withDays(n, () => {
    assert.equal(nextDay([], cfgOf()), 'mon');
    assert.equal(nextDay([], cfgOf(prog(Core.SLOTS.map(s => s.id)))), 'mon');
  });
});

test('дни идут по порядку и по кругу: за последним днём недели — снова «День 1»', () => {
  withDays(3, () => {
    const cfg = cfgOf();
    assert.equal(nextDay([mk('mon', '2025-11-17')], cfg), 'wed');
    assert.equal(nextDay([mk('mon', '2025-11-17'), mk('wed', '2025-11-19')], cfg), 'fri');
    assert.equal(nextDay([mk('mon', '2025-11-17'), mk('wed', '2025-11-19'), mk('fri', '2025-11-21')], cfg), 'mon');
  });
  withDays(2, () => { assert.equal(nextDay([mk('mon', '2025-11-17')], cfgOf()), 'wed'); assert.equal(nextDay([mk('wed', '2025-11-17')], cfgOf()), 'mon'); });
  withDays(4, () => { assert.equal(nextDay([mk('fri', '2025-11-17')], cfgOf()), 'd4'); assert.equal(nextDay([mk('d4', '2025-11-17')], cfgOf()), 'mon'); });
  /* день, которого при выбранном числе дней нет в неделе, ведёт к «Дню 1» */
  withDays(2, () => assert.equal(nextDay([mk('fri', '2025-11-17')], cfgOf()), 'mon'));
  /* на примерном журнале: последний — «День 1», дальше «День 2» */
  withDays(3, () => { const W = seedW(); assert.equal(W[W.length - 1].slot, 'mon'); assert.equal(nextDay(W, cfgOf()), 'wed'); });
});

test('пройденный день — законченная тренировка хотя бы с одним рабочим подходом', () => {
  withDays(3, () => {
    const cfg = cfgOf(), done = [mk('mon', '2025-11-17')];
    assert.equal(nextDay(done.concat(mk('wed', '2025-11-19', { skip: true })), cfg), 'wed', 'всё «не делал» — день не пройден, его предлагают снова');
    assert.equal(nextDay(done.concat(mk('wed', '2025-11-19', { open: true })), cfg), 'wed', 'идущая тренировка день не продвигает');
    assert.equal(nextDay(done.concat(mk('fri', '2025-11-19', { old: true })), cfg), 'wed', 'тренировка прежнего дневника не в счёт');
  });
});

test('последняя тренировка — по дате, а не по месту в списке', () => {
  withDays(3, () => {
    const cfg = cfgOf();
    assert.equal(nextDay([mk('wed', '2025-11-19'), mk('mon', '2025-11-17')], cfg), 'fri');
    assert.equal(nextDay([mk('wed', '2025-11-19', { id: '2025-11-19-2' }), mk('mon', '2025-11-19')], cfg), 'fri', 'две в один день — последняя по записи');
  });
});

test('новая программа — с «Дня 1»: тренировки до её даты day1 не в счёт; программа без day1 — счёт по всем', () => {
  withDays(3, () => {
    const W = [mk('mon', '2025-11-17'), mk('wed', '2025-11-19')], all = ['mon', 'wed', 'fri'];
    assert.equal(nextDay(W, cfgOf(prog(all))), 'fri', 'принята раньше, поля нет — как было');
    assert.equal(nextDay(W, cfgOf(prog(all, { day1: '2025-11-20' }))), 'mon', 'новая программа с 20-го: прежние дни не в счёт');
    assert.equal(nextDay(W.concat(mk('mon', '2025-11-20')), cfgOf(prog(all, { day1: '2025-11-20' }))), 'wed', 'после «Дня 1» новой программы — «День 2»');
    assert.equal(nextDay(W, cfgOf(prog(all, { day1: '2025-11-19' }))), 'fri', 'тренировка в день day1 — уже по новой программе');
  });
});

test('день, пустой в принятой программе, пропускается; без программы — все дни', () => {
  withDays(3, () => {
    const holes = cfgOf(prog(['mon', 'fri']));                       // «День 2» в программе пуст
    assert.equal(nextDay([mk('mon', '2025-11-17')], holes), 'fri');
    assert.equal(nextDay([mk('fri', '2025-11-17')], holes), 'mon');
    assert.equal(nextDay([], cfgOf(prog(['wed', 'fri']))), 'wed', 'пуст «День 1» — начинается со второго');
    assert.equal(nextDay([mk('mon', '2025-11-17')], cfgOf(Object.assign(prog([]), { slots: { mon: [], wed: [], fri: [] } }))), 'wed', 'программа вся пустая — дни как без неё');
  });
});

/* экраны: «Следующая тренировка» на «Обзоре» и план на «Тренировке» берут день из derive */
test('экран: с днями «День N» день — по порядку, с таблицей дней эталона — как у эталона', () => {
  const raw = withStarter(readJson('data/config.json')), W = seedW(), today = '2025-11-20';
  Object.assign(S, { cfgRaw: raw, cfg: Core.mergeCfg(raw), body: [] });
  try {
    S.workouts = W;
    assert.equal(derive().slot, Ref.nextSlot(W, Core.todayStr()), 'таблица дней эталона');
    withDays(3, () => {
      S.cfg = Core.mergeCfg(raw);
      const D = derive();
      assert.equal(D.slot, nextDay(D.W, D.cfg));
      assert.equal(D.slot, 'wed');
      S.workouts = Core.sortW(W.concat(mk('wed', today)));
      assert.equal(derive().slot, 'fri');
      S.workouts = Core.sortW(W.concat(mk('wed', today, { skip: true })));
      assert.equal(derive().slot, 'wed', 'всё «не делал» — тот же день');
    });
  } finally { S.workouts = []; S.cfg = Core.mergeCfg(null); }
});
