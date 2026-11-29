/* Две группы мышц в приоритете и «Не тренировать» (просьба владельца, 29 ноября 2026; rules.ts — PRIO_MAX, prioGroups, prioSecond, avoidList, avoidOf;
   docs/03, раздел 27). Встроенный справочник, профиль без записей, дни «День N»: обе группы получают те же полтора общего уровня, что одна;
   с выбранным временем дни укладываются в него и после перестановки упражнений; мышцы «Не тренировать» — вне расчёта, упражнений, где они основные,
   нет ни в программе, ни в заменах. С таблицей дней эталона — одна группа, как в эталоне, отметки «Не тренировать» нет. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { GLUTE_WORK, MAINT_GROUPS, PRIO_MAX, avoidList, avoidOf, inTime, maintOf, prioGroups, prioSecond } from '../src/core/rules.ts';
import type { Cfg, ExDef, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; maint?: string[]; avoid?: string[]; program?: unknown };
type Built = ReturnType<typeof Core.buildProgram>;
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const starter = (extra?: Partial<Raw>): Raw => Object.assign(withStarter(null) as Raw, extra || {});
const tracked = (cfg: Cfg) => Core.MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => m.id);
const daysOf = (pr: Built, m: string) => Core.SLOTS.filter(sl => ((pr.after.day[sl.id] || {})[m] || 0) >= 2 - 0.01).length;
const ids = (pr: Built) => Core.SLOTS.flatMap(sl => pr.slots[sl.id].map(e => e.ex));
const mainOf = (pr: Built, id: string) => Object.keys(pr.cfg.ex[id].m || {}).filter(m => pr.cfg.ex[id].m[m] >= 1);
const ids2 = (g: { id: string }[]) => g.map(x => x.id);
/* так программу принимает экран (acceptProgram), как в maint.test.ts */
function acceptAs(raw: Raw, pr: Built, since: string): Cfg {
  const r = plain(raw) as Raw; Object.assign(r.ex, plain(pr.create));
  const slots: ProgSlots = {}; for (const id of Object.keys(pr.slots)) slots[id] = pr.slots[id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  r.program = { name: pr.name, focus: pr.focus || '', others: pr.others || '', prio: pr.prio, budget: pr.budget, since, made: since, slots };
  return Core.mergeCfg(r);
}

test('группы в приоритете: до двух через запятую, в порядке выбора; вложенная группа и повтор отбрасываются; с таблицей дней эталона — одна', () => {
  withDays(3, () => {
    assert.equal(PRIO_MAX, 2);
    const g = prioGroups(Core.PRIOS, 'glutes,arms')!;
    assert.deepEqual([g.id, g.n, g.ids], ['glutes,arms', 'Ягодицы, Руки', ['glutes', 'arms']]);
    assert.deepEqual(g.m, ['glutes', 'biceps', 'triceps']);
    assert.equal(prioGroups(Core.PRIOS, 'arms,glutes')!.n, 'Руки, Ягодицы', 'порядок — как выбран');
    assert.equal(prioGroups(Core.PRIOS, 'legs,glutes')!.id, 'legs', 'ягодицы и так в «Ногах и ягодицах»');
    assert.equal(prioGroups(Core.PRIOS, 'glutes,legs')!.id, 'legs');
    assert.equal(prioGroups(Core.PRIOS, 'arms,arms,x')!.id, 'arms');
    assert.equal(prioGroups(Core.PRIOS, 'back,arms,glutes')!.id, 'back,arms', 'не больше двух');
    assert.equal(prioGroups(Core.PRIOS, ''), null);
    assert.equal(prioGroups(Core.PRIOS, 'glutes', { glutes: 1 }), null, 'все мышцы группы вне расчёта — её нет');
    assert.equal(prioGroups(Core.PRIOS, 'chest', { chest: 1 })!.id, 'chest', '«Грудь и плечи» без груди — плечи остаются');
  });
  assert.equal(prioGroups(Core.PRIOS, 'glutes,arms'), null, 'с таблицей дней эталона — только одна группа');
  assert.equal(prioGroups(Core.PRIOS, 'arms')!.id, 'arms');
});

test('вторая группа: не та же, не внутри первой и не вокруг неё, не всё тело вместе с первой; с таблицей дней эталона — никакой', () => {
  withDays(3, () => {
    const cfg = Core.mergeCfg(starter());
    assert.deepEqual(ids2(prioSecond(Core.PRIOS, cfg, 'glutes')), ['upper', 'back', 'chest', 'delts', 'arms']);
    assert.deepEqual(ids2(prioSecond(Core.PRIOS, cfg, 'upper')), ['glutes'], 'с «Ногами и ягодицами» в приоритете было бы всё тело');
    assert.deepEqual(ids2(prioSecond(Core.PRIOS, cfg, 'legs')), ['back', 'chest', 'delts', 'arms']);
    assert.deepEqual(ids2(prioSecond(Core.PRIOS, cfg, 'chest')), ['legs', 'glutes', 'back', 'delts', 'arms'], 'плечи частично пересекаются с «Грудью и плечами» — можно');
    assert.deepEqual(ids2(prioSecond(Core.PRIOS, Core.mergeCfg(starter({ avoid: ['glutes'] })), 'back')), ['legs', 'chest', 'delts', 'arms'], 'ягодиц «не тренировать» — их нет');
  });
  assert.deepEqual(prioSecond(Core.PRIOS, Core.mergeCfg(starter()), 'glutes'), []);
});

test('«Масса», ягодицы и руки, три дня без времени: обе группы — от 15 подходов, остальные — рабочая зона, у всех два дня; мост и отведение; после «Принять» — та же', () => withDays(3, () => {
  const raw = starter(), cfg = Core.mergeCfg(raw), pr = Core.buildProgram([], cfg, { prio: 'glutes,arms' }), one = Core.buildProgram([], cfg, { prio: 'glutes' });
  assert.equal(pr.name, 'Приоритет: ягодицы, руки');
  assert.equal(pr.prio, 'glutes,arms');
  const up = ['glutes', 'biceps', 'triceps'], pv = pr.after.pv;
  for (const m of tracked(cfg)) {
    if (up.includes(m)) assert.ok((pv[m] || 0) >= 15 - 0.01 && (pv[m] || 0) <= cfg.zones.high - 2 + 0.01, m + ': ' + pv[m]);
    else assert.ok((pv[m] || 0) >= cfg.zones.opt - 0.01, m + ': ' + pv[m]);
    assert.ok(daysOf(pr, m) >= 2, m + ': один день');
  }
  assert.equal(pv.glutes, one.after.pv.glutes, 'ягодицам столько же, сколько с одной группой');
  for (const g of GLUTE_WORK) assert.ok(ids(pr).some(id => g.is(pr.cfg.ex[id])), g.n);
  assert.match(pr.notes.find(n => /^Приоритет — /.test(n.t))!.x!, /бицепс, трицепс и ягодицы/);
  assert.equal(Core.buildProgram([], acceptAs(raw, pr, '2025-11-20'), { prio: 'glutes,arms' }).same, true, 'после «Принять»');
}));

test('с выбранным временем дни с мышцами в приоритете укладываются в него и после перестановки упражнений; три дня по 2 ч — обе группы в полтора раза выше остальных', () => {
  for (const [n, time, prio] of [[2, 60, 'arms'], [2, 90, 'glutes,arms'], [3, 60, 'glutes,arms'], [3, 90, 'arms'], [3, 90, 'back,arms'], [4, 60, 'glutes'], [4, 90, 'glutes,arms']] as [number, number, string][]) withDays(n, () => {
    const cfg = Core.mergeCfg(starter()), pr = Core.buildProgram([], cfg, { prio, time });
    for (const sl of Core.SLOTS) assert.ok(inTime(Core.estMinutes(pr.cfg, pr.slots[sl.id]), time), n + ' дня, ' + time + ', ' + prio + ': ' + sl.id + ' — ' + Core.estMinutes(pr.cfg, pr.slots[sl.id]).toFixed(1) + ' мин');
  });
  withDays(3, () => {
    /* три дня по 2 ч: обе группы — до верха уровня, остальные — выше начала рабочей зоны; после «Принять» — та же */
    const raw = starter(), cfg = Core.mergeCfg(raw), pr = Core.buildProgram([], cfg, { prio: 'glutes,arms', time: 120 }), pv = pr.after.pv, up = ['glutes', 'biceps', 'triceps'];
    const rest = tracked(cfg).filter(m => !up.includes(m)), low = Math.min(...rest.map(m => pv[m] || 0));
    assert.ok(low >= cfg.zones.opt + 1, 'остальные ' + low);
    for (const m of up) assert.ok((pv[m] || 0) >= Math.round(low * 1.5) - 1 - 0.01, m + ': ' + pv[m] + ' при остальных от ' + low);
    for (const sl of Core.SLOTS) assert.ok(inTime(Core.estMinutes(pr.cfg, pr.slots[sl.id]), 120), sl.id);
    assert.equal(Core.buildProgram([], acceptAs(raw, pr, '2025-11-20'), { prio: 'glutes,arms', time: 120 }).same, true, 'после «Принять»');
  });
});

test('«Не тренировать»: группы из настройки — известные, без групп на поддержании, не все сразу; мышцы — вне расчёта; с таблицей дней эталона отметка не действует', () => {
  assert.deepEqual(avoidList(['glutes', 'x', 'chest', 'chest']), ['chest', 'glutes']);
  assert.deepEqual(avoidList(['chest', 'arms'], ['arms']), ['chest'], 'группа на поддержании — не в «не тренировать»');
  assert.deepEqual(avoidList(MAINT_GROUPS.map(g => g.id)), [], 'не тренировать всё — никого');
  assert.deepEqual(avoidList('chest'), []);
  withDays(3, () => {
    const cfg = Core.mergeCfg(starter({ avoid: ['chest', 'arms'] }));
    assert.deepEqual(cfg.avoid, ['chest', 'arms']);
    assert.deepEqual(avoidOf(cfg), { chest: 1, biceps: 1, triceps: 1, forearms: 1 });
    for (const m of ['chest', 'biceps', 'triceps', 'forearms', 'calves', 'abs', 'erectors']) assert.equal(cfg.ignore[m], 1, m);
    assert.equal(Core.mergeCfg(starter({ avoid: [] })).avoid, undefined, 'пусто — поля нет');
    const both = Core.mergeCfg(starter({ maint: ['back'], avoid: ['chest', 'back'] }));
    assert.deepEqual([both.avoid, maintOf(both)], [['chest'], { lats: 1, upper_back: 1 }], 'спина на поддержании, грудь — не тренировать');
  });
  const ref = Core.mergeCfg(starter({ avoid: ['chest'] }));
  assert.equal(ref.ignore.chest, undefined, 'с таблицей дней эталона грудь в расчёте');
  assert.deepEqual(avoidOf(ref), {});
});

test('грудь «не тренировать»: упражнений, где она основная, нет ни в программе, ни в заменах; трицепс и передние дельты — в рабочей зоне; приоритет «Грудь и плечи» — на плечи', () => withDays(3, () => {
  const raw = starter({ avoid: ['chest'] }), cfg = Core.mergeCfg(raw);
  for (const o of [{}, { prio: 'glutes,arms' }, { time: 90 }]) {
    const pr = Core.buildProgram([], cfg, o), label = JSON.stringify(o);
    for (const id of ids(pr)) assert.ok(!mainOf(pr, id).includes('chest'), label + ': ' + Core.exName(pr.cfg, id));
    assert.ok((pr.after.pv.chest || 0) <= 4, label + ': грудь ' + pr.after.pv.chest + ' — только там, где она помогает');
    for (const m of ['triceps', 'delt_front']) assert.ok((pr.after.pv[m] || 0) >= (o.hasOwnProperty('time') ? 9 : cfg.zones.opt) - 0.01, label + ': ' + m + ' ' + pr.after.pv[m]);
    for (const sl of Core.SLOTS) for (const e of pr.slots[sl.id]) {
      const alts = Core.swapsFor(pr.cfg, e.ex), all = alts.same.concat(alts.near);
      for (const x of all) assert.ok(!Object.keys(x.m).some(m => x.m[m] >= 1 && m === 'chest'), label + ': замена ' + Core.exName(pr.cfg, e.ex) + ' → ' + x.n);
    }
    assert.equal(Core.buildProgram([], acceptAs(raw, pr, '2025-11-20'), o).same, true, label + ': после «Принять»');
  }
  /* выравнивание после замены и «+» у мышцы (nudgeMuscle): своё упражнение атлета, где грудь и трицепс основные (во встроенном справочнике таких нет), —
     не кандидат на «+» у трицепса; без отметки, когда других упражнений на трицепс нет, а лимиты сняты, — кандидат */
  const dips = { n: 'Отжимания на брусьях', pat: 'v_push', m: { chest: 1, triceps: 1, delt_front: 0.5 }, gear: 'none' } as ExDef;
  const plus = (av: string[] | undefined) => {
    const r = starter(av ? { avoid: av } : {}); r.ex.dips = dips;
    for (const id of Object.keys(r.ex)) if (id !== 'dips' && (r.ex[id].m.triceps || 0) >= 1) r.ex[id].stop = true;          // другие упражнения на трицепс — стоп
    const c = Core.mergeCfg(r);
    const pn = Core.buildProgram([], c, {}), o = { z: Object.assign({}, c.zones, { high: 99 }), ignore: pn.cfg.ignore, budget: 200, dayCap: 99 }, texts: string[] = [];
    if (!pn.cfg.ex.dips) pn.cfg.ex.dips = c.ex.dips;
    for (const sl of Core.SLOTS) pn.slots[sl.id] = pn.slots[sl.id].filter(e => e.ex !== 'dips');
    for (let i = 0, r0 = { ok: true, text: '' }; i < 40 && r0.ok && !/^Новое/.test(r0.text); i++) texts.push((r0 = Core.nudgeMuscle(pn.cfg, pn.slots, 'triceps', 1, o, (id: string, def: ExDef) => { pn.cfg.ex[id] = Core.placed(pn.cfg, Object.assign({ n: id }, def)); })).text);
    return { ids: ids(pn), texts };
  };
  const off = plus(undefined), on = plus(['chest']);
  assert.ok(off.ids.includes('dips'), 'без отметки отжимания на брусьях — кандидат: ' + off.texts.join(' | '));
  assert.ok(!on.ids.includes('dips') && !on.texts.some(t => /Отжимания/.test(t)), 'грудь «не тренировать» — их нет: ' + on.texts.join(' | '));
  const pc = Core.buildProgram([], cfg, { prio: 'chest' });
  assert.equal(pc.name, 'Приоритет: грудь и плечи');
  for (const m of ['delt_front', 'delt_mid']) assert.ok((pc.after.pv[m] || 0) >= 15 - 0.01, m + ': ' + pc.after.pv[m]);
  assert.equal(Core.buildProgram([], Core.mergeCfg(starter({ avoid: ['glutes'] })), { prio: 'glutes' }).name, 'Равномерно на всё тело', 'ягодиц «не тренировать» — приоритета на них нет');
}));

test('грудь «не тренировать» в профиле с программой: жим лежа, который стоит в днях, уходит с заметкой; после «Принять» — та же; цель «Гибрида» — жим лежа — остаётся', () => withDays(3, () => {
  const W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
  const raw = Object.assign(readJson('data/config.json'), { avoid: ['chest'] }) as Raw, cfg = Core.mergeCfg(raw);
  assert.ok(Core.SLOTS.some(sl => Core.currentSlots(W, cfg)[sl.id].some(e => e.ex === 'bench')), 'в примерной программе жим лежа есть');
  for (const o of [{}, { prio: 'back' }]) {
    const pr = Core.buildProgram(W, cfg, o), label = JSON.stringify(o);
    for (const id of ids(pr)) assert.ok(!mainOf(pr, id).includes('chest'), label + ': ' + Core.exName(pr.cfg, id));
    assert.ok(pr.notes.some(n => n.t.startsWith('Жим лежа — не в программе') && (n.x || '').startsWith('Не тренировать')), label + ': заметка — ' + pr.notes.map(n => n.t).join(' | '));
    assert.equal(Core.buildProgram(W, acceptAs(raw, pr, '2025-11-20'), o).same, true, label + ': после «Принять»');
  }
  const mix = Core.buildProgram(W, cfg, { focus: 'bench' });
  assert.ok(ids(mix).includes('bench'), 'цель «Гибрида» атлет выбрал сам');
}));

test('с таблицей дней эталона две группы не читаются: сборка — как без приоритета', () => {
  const cfg = Core.mergeCfg(starter());
  const pr = Core.buildProgram([], cfg, { prio: 'glutes,arms' }), even = Core.buildProgram([], cfg, {});
  assert.equal(pr.name, even.name);
  assert.equal(pr.prio, '');
  assert.deepEqual(pr.after.pv, even.after.pv);
});
