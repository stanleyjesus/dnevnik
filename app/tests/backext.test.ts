/* Гиперэкстензия для поясницы (выбор владельца «Выбор атлета», 1 декабря 2026; docs/03, раздел 18, пункт 5): rules.ts — BACK_EX, backOn, backEx;
   сборка — buildProgram (program.ts), план — hints, rangeOf (plan.ts), поправки — adapt.ts. Встроенный справочник, профиль без записей.
   Атлет отметил поясницу и сам включил галочку: гиперэкстензия встаёт в два дня, последней, без веса, 2 × 12–15 с запасом 3; вес дневник не меняет.
   Без галочки, без отметки поясницы и с таблицей дней эталона — всё как раньше. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { BACK_EX, backEx, backOn, careOf, dayGap, inTime, restOf, rirOf, swappable, warmSets } from '../src/core/rules.ts';
import { fitBudget } from '../src/ui/fit.ts';
import type { BuildOpts, Cfg, ExDef, Item, ProgramCfg, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; care?: string[]; backEx?: boolean; pairs?: string[]; program?: ProgramCfg };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-03';
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const starter = (extra?: Partial<Raw>): Raw => Object.assign(withStarter(null) as Raw, extra || {});
const sore = (extra?: Partial<Raw>) => starter(Object.assign({ care: ['lowback'], backEx: true }, extra || {}));
const backDays = (pr: Built) => Core.SLOTS.filter(sl => pr.slots[sl.id].some(e => e.ex === 'back_ext')).map(sl => sl.id);
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');
/* так программу принимает экран (acceptProgram), как в same.test.ts */
function accept(raw: Raw, pr: Built, time: number, mode: string): Raw {
  const r = plain(raw); for (const [id, d] of Object.entries(pr.create)) if (!r.ex[id]) r.ex[id] = plain(d);
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const p: ProgramCfg = { name: pr.name, focus: pr.focus || '', others: pr.others || '', since: SINCE, made: SINCE, slots };
  if (pr.prio) p.prio = pr.prio;
  if (+pr.budget!) p.budget = +pr.budget!;
  if (pr.strength) { p.strength = true; p.lean = true; }
  if (pr.triad) p.triad = pr.triad.slice();
  if (time) p.fit = { time, rest: Core.mergeCfg(r).rest, mode, days: Core.SLOTS.length };
  if (pr.dropped.length) p.drop = pr.dropped.slice();
  r.program = p;
  return r;
}
/* цель так, как её выбирает экран (same.test.ts): «even» — «Масса», «m:<группа>», «p» — тройка, «s:<движение>» — «Сила», «l:<движение>» — «Гибрид» */
function draft(cfg: Cfg, focus: string, time: number) {
  const lift = focus.startsWith('l:') ? focus.slice(2) : null, solo = focus.startsWith('s:') ? focus.slice(2) : null, prio = focus.startsWith('m:') ? focus.slice(2) : '', triad = focus === 'p';
  const budgets = [40, 50, 60, 70, 80, 90, 100, 110, 120].filter(v => v < cfg.caps.week).concat(cfg.caps.week);
  const build = (budget: number) => Core.buildProgram([], cfg, { focus: lift || solo, others: 'plain', prio, budget, strength: !!solo || triad, triad, time });
  const mode = focus + (lift ? '|plain' : '');
  if (!time) return { pr: build(solo || triad ? Math.min(80, cfg.caps.week) : cfg.caps.week), mode };
  const P = cfg.program, F = P && P.fit, held = F && F.time === time && F.mode === mode && F.days === Core.SLOTS.length ? budgets.filter(b => b <= +P!.budget!) : [];
  const memo: Record<number, Built> = {}, made = (b: number) => (memo[b] = memo[b] || build(b));
  const fit = fitBudget(held.length ? held : budgets, b => Math.max(...Core.SLOTS.map(sl => Core.estMinutes(made(b).cfg, made(b).slots[sl.id]))), time);
  return { pr: made(fit.budget), mode };
}

test('гиперэкстензия для поясницы: только с днями «День N», с отметкой поясницы и включённой галочкой', () => {
  assert.equal(Core.mergeCfg(starter()).backEx, undefined, 'не включена — поля нет, настройка как у эталона');
  assert.equal(Core.mergeCfg(starter({ backEx: 'yes' as unknown as boolean })).backEx, undefined);
  assert.equal(backOn(Core.mergeCfg(sore())), false, 'с таблицей дней эталона её нет');
  withDays(3, () => {
    assert.equal(backOn(Core.mergeCfg(sore())), true);
    assert.equal(backOn(Core.mergeCfg(starter({ backEx: true }))), false, 'без отметки поясницы галочка не действует');
    assert.equal(backOn(Core.mergeCfg(starter({ care: ['lowback'] }))), false, 'по умолчанию выключена');
    const cfg = Core.mergeCfg(sore());
    assert.deepEqual([backEx(cfg, 'back_ext'), backEx(cfg, 'x', { n: 'Гиперэкстензия с блином' }), backEx(cfg, 'rdl'), backEx(cfg, 'deadlift')], [true, true, false, false]);
    assert.deepEqual([rirOf(cfg, 'back_ext'), warmSets(cfg, 'back_ext', true), restOf(cfg, 'back_ext')], [BACK_EX.rir, 0, 120], 'запас 3, без разминки, отдых 2 мин');
    assert.deepEqual(careOf(cfg, 'back_ext'), [], 'у неё нет красной пилюли «Поясница»');
    assert.deepEqual(careOf(cfg, 'deadlift'), ['lowback'], 'у становой пилюля остаётся');
    assert.deepEqual(careOf(Core.mergeCfg(starter({ care: ['lowback'] })), 'back_ext'), ['lowback'], 'галочка выключена — гиперэкстензия с пилюлей, как раньше');
    assert.equal(swappable(cfg, 'back_ext'), false, 'её не меняют — выключают в «Что беречь»');
    assert.ok(!Core.swapsFor(cfg, 'rdl').same.concat(Core.swapsFor(cfg, 'rdl').near).some(x => x.id === 'back_ext'), 'и в заменах её нет');
    assert.equal(swappable(Core.mergeCfg(starter({ care: ['lowback'] })), 'back_ext'), true, 'галочка выключена — меняется, как раньше');
  });
});

test('без галочки сборка та же, что раньше: гиперэкстензии в программе нет', () => withDays(3, () => {
  for (const opts of [{}, { time: 90 }, { strength: true, triad: true }] as BuildOpts[]) {
    const a = Core.buildProgram([], Core.mergeCfg(starter({ care: ['lowback'] })), opts), b = Core.buildProgram([], Core.mergeCfg(starter({ backEx: true })), opts);
    assert.deepEqual(backDays(a), [], JSON.stringify(opts));
    assert.deepEqual(plain(b.slots), plain(a.slots), JSON.stringify(opts) + ': галочка без поясницы ничего не меняет');
  }
}));

test('галочка включена: гиперэкстензия в двух днях, по 2 подхода, последней в дне, без лишних подходов поиска; день укладывается во время', () => {
  for (const days of [2, 3, 4]) withDays(days, () => {
    for (const opts of [{}, { time: 60 }, { time: 90 }, { prio: 'glutes' }, { strength: true, triad: true }, { focus: 'deadlift', strength: true }, { focus: 'squat', others: 'plain', time: 75 }] as BuildOpts[]) {
      const k = days + ' дня ' + JSON.stringify(opts), pr = Core.buildProgram([], Core.mergeCfg(sore()), opts), at = backDays(pr);
      assert.equal(at.length, BACK_EX.days, k + ': ' + sig(pr.slots));
      for (const d of at) {
        const L = pr.slots[d], e = L.find(x => x.ex === 'back_ext')!;
        assert.equal(e.n, BACK_EX.sets, k + ': подходов');
        assert.equal(L[L.length - 1].ex, 'back_ext', k + ': последней в дне ' + d);
        if (opts.time) assert.ok(inTime(Core.estMinutes(pr.cfg, L), opts.time), k + ': день ' + d + ' не дольше выбранного времени');
      }
      assert.ok(pr.notes.some(n => /^Поясница: Гиперэкстензия/.test(n.t)), k + ': заметка');
      assert.ok(pr.create.back_ext || pr.cfg.ex.back_ext, k);
    }
  });
});

test('дни гиперэкстензии: самые дальние друг от друга, при равенстве — без тяжёлых для поясницы базовых', () => {
  withDays(3, () => {
    assert.deepEqual(backDays(Core.buildProgram([], Core.mergeCfg(sore()), {})), ['mon', 'fri'], 'три дня: первый и третий');
    const cfg = Core.mergeCfg(sore({ pairs: ['wed-fri'] })), pr = Core.buildProgram([], cfg, {}), at = backDays(pr);
    assert.equal(dayGap(cfg, Core.SLOTS, at[0], at[1]), Math.max(...[['mon', 'wed'], ['wed', 'fri'], ['mon', 'fri']].map(([a, b]) => dayGap(cfg, Core.SLOTS, a, b))), 'с днями подряд — самые дальние');
  });
  withDays(4, () => {
    /* тройка: в днях 1 и 3 — тяжёлые приседания и становая, в днях 2 и 4 их нет */
    const pr = Core.buildProgram([], Core.mergeCfg(sore()), { strength: true, triad: true });
    assert.deepEqual(backDays(pr), ['wed', 'd4'], sig(pr.slots));
  });
});

test('стоп-упражнение не встаёт и с галочкой; своя гиперэкстензия из справочника — раньше встроенной', () => withDays(3, () => {
  const raw = sore(); raw.ex.back_ext.stop = true;
  assert.deepEqual(backDays(Core.buildProgram([], Core.mergeCfg(raw), {})), []);
  const own = sore(); delete own.ex.back_ext; own.ex.hyper = { n: 'Гиперэкстензия на римском стуле', pat: 'hinge', m: { erectors: 1, glutes: 0.5, hams: 0.5 }, gear: 'machine' } as ExDef;
  const pr = Core.buildProgram([], Core.mergeCfg(own), {});
  assert.equal(Core.SLOTS.filter(sl => pr.slots[sl.id].some(e => e.ex === 'hyper')).length, 2);
  assert.ok(!pr.create.back_ext, 'встроенную не добавляет');
}));

test('сразу после «Принять» — та же программа; галочку выключили — гиперэкстензия уходит', () => {
  const CASES: [number, string, number][] = [[2, 'even', 0], [2, 'm:glutes', 60], [3, 'even', 90], [3, 'p', 0], [3, 's:deadlift', 75], [3, 'l:squat', 90], [4, 'even', 60], [4, 'p', 90]];
  for (const [days, focus, time] of CASES) withDays(days, () => {
    const k = days + ' дня, ' + focus + ', ' + time + ' мин', raw = sore(), a = draft(Core.mergeCfg(plain(raw)), focus, time);
    const acc = accept(raw, a.pr, time, a.mode), b = draft(Core.mergeCfg(acc), focus, time);
    assert.equal(sig(b.pr.slots), sig(a.pr.slots), k);
    assert.ok(b.pr.same, k + ': та же');
    const off = plain(acc); delete off.backEx;
    assert.deepEqual(backDays(draft(Core.mergeCfg(off), focus, time).pr), [], k + ': без галочки');
  });
});

/* тренировки дня 1 по плану: гиперэкстензия — всегда 15 повторов с запасом 3 (верх диапазона), остальное — как план, с верхом диапазона */
function weeks(cfg: Cfg, n: number, w0?: number) {
  const W: Workout[] = [];
  for (let k = 0; k < n; k++) {
    const date = Core.addDays(SINCE, 7 * k), p = Core.plan(W, cfg, 'mon', date);
    const items: Item[] = p.items.map(it => Object.assign({}, it, { sets: it.sets.map(s => ({ w: it.ex === 'back_ext' ? (k === 0 && w0 != null ? w0 : s.w) : s.w == null ? 20 : s.w, r: it.ex === 'back_ext' ? BACK_EX.hi : it.range ? it.range[1] : 4, q: it.ex === 'back_ext' ? BACK_EX.rir : 1 })) }));
    W.push({ id: 'w' + k, date, slot: 'mon', items, note: '' } as Workout);
  }
  return W;
}
test('план: без веса, 12–15 с запасом 3; вес дневник не прибавляет, поправок плато и объёма у неё нет', () => withDays(3, () => {
  const raw = sore(), pr = Core.buildProgram([], Core.mergeCfg(raw), {}), cfg = Core.mergeCfg(accept(raw, pr, 0, 'even'));
  const first = Core.plan([], cfg, 'mon', SINCE).items.find(it => it.ex === 'back_ext')!;
  assert.deepEqual(plain(first.sets), [{ w: 0, r: null }, { w: 0, r: null }]);
  assert.deepEqual(first.range, [BACK_EX.lo, BACK_EX.hi]);
  assert.deepEqual(Core.rangeOf([], cfg, 'back_ext'), [BACK_EX.lo, BACK_EX.hi]);
  for (const w0 of [undefined, 5]) {
    const W = weeks(cfg, 10, w0), date = Core.addDays(SINCE, 70), it = Core.plan(W, cfg, 'mon', date).items.find(x => x.ex === 'back_ext')!;
    assert.deepEqual(it.sets.map(s => s.w), [w0 || 0, w0 || 0], 'десять недель на верхе диапазона — вес тот же, что вписал атлет');
    const A = Core.adapt(W, cfg, 'mon', date);
    assert.deepEqual(A.props.filter(x => x.ex === 'back_ext').map(x => x.tag), [], 'поправок нет');
  }
  /* без галочки та же гиперэкстензия — обычное упражнение: верх диапазона — следующий вес */
  const off = plain(accept(raw, pr, 0, 'even')); delete off.backEx;
  const cfg0 = Core.mergeCfg(off), W0 = weeks(cfg0, 2, 5), h0 = Core.hints(W0, cfg0, 'back_ext', 'mon', Core.addDays(SINCE, 14));
  assert.ok(h0.sets.every(s => s.w! > 5), JSON.stringify(h0.sets));
}));
