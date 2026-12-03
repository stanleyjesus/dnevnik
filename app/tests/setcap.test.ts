/* Предел подходов в одном упражнении (просьба владельца, 3 декабря 2026: жим ногами 5 + разгибания ног 5 в одном дне; выбор «Все до 4 подходов»;
   rules.ts — SET_CAP, setCap, capWords; docs/03, раздел 33). С днями «День N» дневник сам не ставит упражнению больше четырёх подходов:
   ни сборка, ни «+» у мышцы (выравнивание после замены), ни поправки плана. Подходы, которые записал атлет, не урезаются.
   С таблицей дней эталона — до пяти, как у эталона. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { MAX_SETS, SET_CAP, capWords, setCap } from '../src/core/rules.ts';
import type { Cfg, ExDef, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: unknown };
type Built = ReturnType<typeof Core.buildProgram>;
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const starter = (): Raw => withStarter(null) as Raw;
const seedRaw = (): Raw => readJson('data/config.json');
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
const laterW = (): Workout[] => Core.sortW(readJson('data/later.json').profiles[0].workouts.map((d: Record<string, unknown>) => Core.fromDoc(String(d.id), d)));
const most = (pr: Built) => Math.max(...Core.SLOTS.flatMap(sl => pr.slots[sl.id].map(e => +e.n! || 0)));
/* так программу принимает экран (acceptProgram), как в prio.test.ts */
function acceptAs(raw: Raw, pr: Built, slots: ProgSlots, since: string): Cfg {
  const r = plain(raw) as Raw; Object.assign(r.ex, plain(pr.create));
  r.program = { name: pr.name, focus: pr.focus || '', others: pr.others || '', prio: pr.prio, budget: pr.budget, since, made: since, slots };
  return Core.mergeCfg(r);
}

test('предел: с днями «День N» — четыре подхода у многосуставных, базовых, лёгких дней и изоляции; с таблицей дней эталона — пять, как у эталона', () => {
  const cfg = Core.mergeCfg(seedRaw()), ids = ['leg_press', 'leg_ext', 'bench', 'lat_pulldown'];
  assert.deepEqual(ids.map(id => setCap(cfg.ex[id])), [MAX_SETS, MAX_SETS, MAX_SETS, MAX_SETS]);
  assert.equal(capWords(), 'по пять подходов');
  withDays(3, () => {
    assert.deepEqual([SET_CAP.multi, SET_CAP.iso], [4, 4]);
    assert.deepEqual(ids.map(id => setCap(cfg.ex[id])), [4, 4, 4, 4]);
    assert.equal(setCap({ n: 'x', m: { chest: 1 }, mode: 'light' } as ExDef), 4);
    assert.equal(capWords(), 'по четыре подхода');
  });
});

test('сборка с днями «День N»: ни одного упражнения больше чем на четыре подхода — при любой цели, числе дней и времени; с таблицей дней эталона пять бывает', () => {
  const sc = Core.mergeCfg(starter());
  for (const days of [2, 3, 4]) withDays(days, () => {
    for (const o of [{}, { prio: 'glutes,arms' }, { prio: 'thighs', time: 150 }, { time: 90 }, { focus: 'squat', budget: 100 }, { focus: 'bench', budget: 80, strong: true }]) {
      const pr = Core.buildProgram([], sc, o as never);
      assert.ok(most(pr) <= 4, days + ' дн, ' + JSON.stringify(o) + ': ' + most(pr));
    }
  });
  const seed = Core.mergeCfg(seedRaw()), W = seedW();
  withDays(3, () => {
    for (const o of [{}, { prio: 'legs' }, { prio: 'legs', time: 120 }]) {
      const pr = Core.buildProgram(W, seed, o as never);
      assert.ok(most(pr) <= 4, 'примерные данные, ' + JSON.stringify(o) + ': ' + most(pr));
    }
  });
  /* с таблицей дней эталона — как у эталона: приоритет ног на примерных данных даёт упражнению пять подходов */
  assert.equal(most(Core.buildProgram(W, seed, { prio: 'legs' } as never)), MAX_SETS);
});

test('программа, принятая с пятью подходами: план их не урезает, а сборка сразу предлагает четыре — с пометкой «−1»', () => withDays(3, () => {
  const raw = starter(), pr = Core.buildProgram([], Core.mergeCfg(raw), {});
  const slots: ProgSlots = {}; for (const id of Object.keys(pr.slots)) slots[id] = pr.slots[id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const sl = Core.SLOTS[0].id, e0 = slots[sl].find(e => e.n === 4)!;
  e0.n = 5;                                                                    // так программу приняли до 3 декабря 2026
  const cfg = acceptAs(raw, pr, slots, '2025-11-20');
  assert.equal(Core.currentSlots([], cfg)[sl].find(e => e.ex === e0.ex)!.n, 5, 'в плане — пять, как принято');
  const again = Core.buildProgram([], cfg, {}), e1 = again.slots[sl].find(e => e.ex === e0.ex)!;
  assert.deepEqual([e1.n, e1.chg], [4, -1]);
  assert.ok(most(again) <= 4);
}));

test('«+» у мышцы (nudgeMuscle) упражнению больше четырёх не даёт: дальше — новое упражнение или «добавить некуда … по четыре подхода»', () => withDays(3, () => {
  const pr = Core.buildProgram([], Core.mergeCfg(starter()), {}), texts: string[] = [];
  const o = { z: Object.assign({}, pr.cfg.zones, { high: 99 }), ignore: pr.cfg.ignore, budget: 200, dayCap: 99 };
  for (let i = 0, r = { ok: true, text: '' }; i < 30 && r.ok; i++) texts.push((r = Core.nudgeMuscle(pr.cfg, pr.slots, 'quads', 1, o, (id: string, def: ExDef) => { pr.cfg.ex[id] = Core.placed(pr.cfg, Object.assign({ n: id }, def)); })).text);
  assert.ok(most(pr) <= 4, texts.join(' | '));
  assert.ok(texts.some(t => /^Новое/.test(t)) || texts.some(t => t.includes(capWords())), texts.join(' | '));
}));

test('план: «+1 подход» при плато — упражнению на три подхода четвёртый; пятого нет, а свои пять атлета план не урезает', () => {
  /* «неделей позже», жим ногами в среду: четыре недели без рекорда, последний подход до отказа — запас проверен, квадрицепсу по программе мало.
     С четырьмя подходами прибавлять некуда (plateau.test.ts). Здесь жим ногами — обычное упражнение (у базового в «Массе» подходов всегда четыре),
     а в записях — три подхода: без третьего, последний до отказа остаётся */
  const later = readJson('data/later.json').profiles[0], raw = plain(later.config) as Raw;
  delete raw.ex.leg_press.mode;
  const W3 = laterW().map(w => Object.assign({}, w, { items: w.items.map(it => it.ex === 'leg_press' ? Object.assign({}, it, { sets: it.sets.filter((_s, i) => i !== 2) }) : it) }));
  withDays(3, () => {
    const cfg = Core.mergeCfg(raw), a = Core.adapt(W3, cfg, 'wed', '2025-11-26'), p = a.props.find(x => x.ex === 'leg_press')!;
    assert.deepEqual([p.tag.split(' · ')[0], a.base.items[p.idx].sets.length, p.sets.length], ['Плато', 3, 4], p.tag);
    assert.match(p.notes[0], /а запас проверен: \+1 подход/);
    /* тяга верхнего блока в понедельник — пять подходов, которые записал сам атлет: план берёт их все */
    const LW = laterW().map(w => w.date === '2025-11-17' ? Object.assign({}, w, { items: w.items.map(it => it.ex === 'lat_pulldown' ? Object.assign({}, it, { sets: it.sets.concat([Object.assign({}, it.sets[it.sets.length - 1])]) }) : it) }) : w);
    const b = Core.applyAdapt(Core.adapt(LW, Core.mergeCfg(later.config), 'mon', '2025-11-24'), {}).items.find(it => it.ex === 'lat_pulldown')!;
    assert.equal(b.sets.length, 5);
  });
});
