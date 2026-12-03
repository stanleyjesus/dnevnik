/* Гиперэкстензия (docs/03, раздел 18, пункт 5): rules.ts — BACK_EX, backOn, backEx, backSets, autoProg; сборка — buildProgram (program.ts), план — hints, rangeOf
   (plan.ts), поправки — adapt.ts. Встроенный справочник, профиль без записей. С 1 декабря 2026 (выбор владельца «Выбор атлета») — для больной поясницы по кнопке;
   с 3 декабря 2026 (владелец: «сделай как предлагаешь») — всем по умолчанию: два дня, последней, без веса, 2 × 12–15 с запасом 3, а в программе без становой
   и румынской тяги — по 3 подхода; вес дневник не меняет. Выключена (backEx: false), своя программа и таблица дней эталона — как раньше без неё. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { BACK_EX, autoProg, backEx, backOn, backSets, careOf, dayGap, inTime, restOf, rirOf, swappable, warmSets } from '../src/core/rules.ts';
import { fitBudget } from '../src/ui/fit.ts';
import type { BuildOpts, Cfg, ExDef, Item, ProgramCfg, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; care?: string[]; backEx?: boolean; pairs?: string[]; program?: ProgramCfg };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-03';
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const starter = (extra?: Partial<Raw>): Raw => Object.assign(withStarter(null) as Raw, extra || {});
const off = (extra?: Partial<Raw>) => starter(Object.assign({ backEx: false }, extra || {}));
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

const prog = (extra?: Partial<ProgramCfg>): ProgramCfg => Object.assign({ name: 'п', focus: '', others: '', since: SINCE, made: SINCE, slots: { mon: [{ ex: 'back_ext', n: 2 }], wed: [], fri: [{ ex: 'back_ext', n: 2 }] } }, extra || {});
const hingeIn = (pr: Built) => Core.SLOTS.some(sl => pr.slots[sl.id].some(e => /станов|румынск/i.test(Core.exName(pr.cfg, e.ex))));

test('гиперэкстензия: всем по умолчанию с днями «День N», у программы, которую собрал дневник; выключатель — backEx: false; своя программа — обычное упражнение', () => {
  assert.equal(Core.mergeCfg(starter()).backEx, undefined, 'по умолчанию поля нет, настройка как у эталона');
  assert.equal(Core.mergeCfg(starter({ backEx: false })).backEx, false, 'выключена');
  assert.equal(Core.mergeCfg(starter({ backEx: true })).backEx, undefined, 'прежнее «включена для поясницы» — как по умолчанию');
  assert.equal(Core.mergeCfg(starter({ backEx: 'no' as unknown as boolean })).backEx, undefined);
  assert.equal(backOn(Core.mergeCfg(starter({ program: prog() }))), false, 'с таблицей дней эталона её нет');
  assert.deepEqual([autoProg(null), autoProg(prog()), autoProg(prog({ lean: true })), autoProg(prog({ lean: true, strength: true }))], [false, true, false, true], 'собрал дневник: не «Вручную» и не своя');
  withDays(3, () => {
    assert.equal(backOn(Core.mergeCfg(starter({ program: prog() }))), true, 'программа дневника — включена');
    assert.equal(backOn(Core.mergeCfg(starter({ program: prog(), care: ['lowback'] }))), true, 'и при больной пояснице');
    assert.equal(backOn(Core.mergeCfg(starter({ program: prog(), backEx: false }))), false, 'выключил — выключена');
    assert.equal(backOn(Core.mergeCfg(starter({ program: prog({ lean: true }) }))), false, 'своя программа и «Вручную» — гиперэкстензия как обычное упражнение');
    assert.equal(backOn(Core.mergeCfg(starter())), false, 'без принятой программы в плане — обычное упражнение (сборка включает её в своей копии настройки)');
    const cfg = Core.mergeCfg(starter({ program: prog(), care: ['lowback'] }));
    assert.deepEqual([backEx(cfg, 'back_ext'), backEx(cfg, 'x', { n: 'Гиперэкстензия с блином' }), backEx(cfg, 'rdl'), backEx(cfg, 'deadlift')], [true, true, false, false]);
    assert.deepEqual([rirOf(cfg, 'back_ext'), warmSets(cfg, 'back_ext', true), restOf(cfg, 'back_ext')], [BACK_EX.rir, 0, 120], 'запас 3, без разминки, отдых 2 мин');
    assert.deepEqual([careOf(cfg, 'back_ext'), careOf(cfg, 'deadlift')], [['lowback'], ['lowback']], 'при больной пояснице у неё красная пилюля, как у всех упражнений на поясницу');
    assert.equal(swappable(cfg, 'back_ext'), false, 'её не меняют — выключают в «Что беречь»');
    assert.ok(!Core.swapsFor(cfg, 'rdl').same.concat(Core.swapsFor(cfg, 'rdl').near).some(x => x.id === 'back_ext'), 'и в заменах её нет');
    assert.equal(swappable(Core.mergeCfg(starter({ program: prog(), backEx: false })), 'back_ext'), true, 'выключена — меняется, как раньше');
  });
});

test('подходов в дне: со становой или румынской тягой в программе — 2, без них — 3', () => {
  assert.deepEqual([backSets(['Жим лежа', 'Румынская тяга с гантелями']), backSets(['Становая тяга']), backSets(['Становая тяга сумо', 'Гиперэкстензия']), backSets(['Тяга на прямых ногах']),
    backSets(['Приседания со штангой', 'Ягодичный мост со штангой', 'Тяга штанги в наклоне']), backSets([])], [2, 2, 2, 2, 3, 3]);
});

test('выключена — гиперэкстензии в программе нет; программу «Вручную» сборка не трогает', () => withDays(3, () => {
  for (const opts of [{}, { time: 90 }, { strength: true, triad: true }] as BuildOpts[]) assert.deepEqual(backDays(Core.buildProgram([], Core.mergeCfg(off({ care: ['lowback'] })), opts)), [], JSON.stringify(opts));
  const own = Core.buildProgram([], Core.mergeCfg(starter()), { manual: true });
  assert.deepEqual(backDays(own), [], '«Вручную» — как стоит');
}));

const noteOf = (pr: Built, re: RegExp) => pr.notes.find(n => re.test(n.t));
/* мышцы расчёта, у которых меньше двух дней с двумя и больше подходами */
const lone = (pr: Built) => Core.MUSCLES.map(m => m.id).filter(m => !pr.cfg.ignore[m] && Core.SLOTS.filter(sl => ((pr.after.day[sl.id] || {})[m] || 0) >= 2 - 0.01).length < 2);
const places = (pr: Built, d: string) => pr.slots[d].reduce((a, e) => a + ((pr.cfg.ex[e.ex] || {} as ExDef).uni ? 0.5 : 1), 0);
test('по умолчанию: гиперэкстензия в двух днях, последней в дне, по 2 подхода, без становой и румынской тяги — по 3, без лишних подходов поиска; день укладывается во время', () => {
  for (const days of [2, 3, 4]) withDays(days, () => {
    for (const opts of [{}, { time: 60 }, { time: 90 }, { prio: 'glutes' }, { strength: true, triad: true }, { focus: 'deadlift', strength: true }, { focus: 'squat', others: 'plain', time: 75 }] as BuildOpts[]) {
      if (opts.triad && days < 3) continue;
      const k = days + ' дня ' + JSON.stringify(opts), pr = Core.buildProgram([], Core.mergeCfg(starter()), opts), at = backDays(pr);
      /* в короткой тренировке она уступает мышцам (тест ниже); без выбранного времени на встроенном справочнике — всегда в программе */
      if (opts.time && noteOf(pr, /^Гиперэкстензии нет$/)) { assert.deepEqual(at, [], k); continue; }
      assert.equal(at.length, BACK_EX.days, k + ': ' + sig(pr.slots));
      const two = !!noteOf(pr, / — по 2 подхода$/);
      assert.ok(!two || !!opts.time, k + ': без времени — без уступки');
      for (const d of at) {
        const L = pr.slots[d], e = L.find(x => x.ex === 'back_ext')!;
        assert.equal(e.n, hingeIn(pr) || two ? BACK_EX.sets : BACK_EX.solo, k + ': подходов ' + sig(pr.slots));
        assert.equal(L[L.length - 1].ex, 'back_ext', k + ': последней в дне ' + d);
        if (opts.time) assert.ok(inTime(Core.estMinutes(pr.cfg, L), opts.time), k + ': день ' + d + ' не дольше выбранного времени');
      }
      assert.ok(noteOf(pr, /^Гиперэкстензия в день/), k + ': заметка');
      assert.ok(pr.create.back_ext || pr.cfg.ex.back_ext, k);
    }
  });
  withDays(3, () => {
    const dl = Core.buildProgram([], Core.mergeCfg(starter()), { focus: 'deadlift', strength: true });
    assert.ok(hingeIn(dl) && backDays(dl).every(d => dl.slots[d].find(e => e.ex === 'back_ext')!.n === BACK_EX.sets), 'со становой — по 2: ' + sig(dl.slots));
  });
});

/* Уступает мышцам (выбор владельца «Уступает мышцам», 3 декабря 2026; docs/03, раздел 18, пункт 5): когда с ней у мышцы остаётся один день в неделю, а без неё — два,
   или дни расходятся по длине больше чем на 10 минут, или день не укладывается в выбранное время, а без неё — нет, — по 2 подхода, а мешает и так — её нет.
   Примеры — встроенный справочник, как собирает экран; числа — с отдыхом 3 мин в многосуставных на ноги и со штангой (3 декабря 2026, rules.ts, REST) */
test('уступает мышцам: 2 дня по 1 ч — без неё, как с выключенной; «Сила: жим лежа», 2 дня по 1 ч 30 мин — по 2 подхода; приоритет плеч, 3 дня по 1 ч 15 мин — по 2 подхода ради ровных дней', () => {
  /* сборка, сборка с выключенной и сборка сразу после «Принять»; дни — те, что выбраны, пока идёт проверка (withDays) */
  const both = (focus: string, time: number) => {
    const raw = starter(), a = draft(Core.mergeCfg(plain(raw)), focus, time), b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode)), focus, time);
    return { pr: a.pr, off: draft(Core.mergeCfg(off()), focus, time).pr, again: b.pr };
  };
  const tot = (pr: Built) => Core.SLOTS.reduce((s, sl) => s + (pr.after.load[sl.id] || 0), 0);
  /* «Масса — поровну», 2 дня по 1 ч: с ней у широчайших, квадрицепса и бицепса бедра остался бы один день */
  withDays(2, () => {
    const c = both('even', 60), n = noteOf(c.pr, /^Гиперэкстензии нет$/);
    assert.deepEqual(backDays(c.pr), []);
    assert.ok(n && /один день в неделю/.test(n.x!) && /в 1 ч на тренировку/.test(n.x!), String(n && n.x));
    assert.deepEqual([tot(c.pr), lone(c.pr)], [tot(c.off), lone(c.off)], 'как с выключенной');
    assert.ok(c.again.same && sig(c.again.slots) === sig(c.pr.slots), 'сразу после «Принять» — та же');
  });
  /* «Сила: жим лежа», 2 дня по 1 ч 30 мин: по 3 подхода средним дельтам остался бы один день; по 2 — один день только у задних дельт, как и без неё
     (до 3 декабря 2026, до предела четыре подхода в упражнении, так было у «Массы — грудь» с задними дельтами: теперь там становая или румынская тяга и подходов и так 2) */
  withDays(2, () => {
    const c = both('s:bench', 90), n = noteOf(c.pr, / — по 2 подхода$/);
    assert.deepEqual(backDays(c.pr).map(d => c.pr.slots[d].find(e => e.ex === 'back_ext')!.n), [BACK_EX.sets, BACK_EX.sets], sig(c.pr.slots));
    assert.ok(n && /один день в неделю/.test(n.x!), String(n && n.x));
    assert.deepEqual(lone(c.pr), lone(c.off), 'как с выключенной');
    assert.ok(c.again.same && sig(c.again.slots) === sig(c.pr.slots), 'сразу после «Принять» — та же');
  });
  /* «Масса — плечи», 3 дня по 1 ч 15 мин: по 3 подхода дни разошлись бы по длине больше чем на 10 минут */
  withDays(3, () => {
    const c = both('m:delts', 75), n = noteOf(c.pr, / — по 2 подхода$/);
    assert.ok(n && /разошлись бы по длине/.test(n.x!), String(n && n.x));
    const m = Core.SLOTS.map(sl => Core.estMinutes(c.pr.cfg, c.pr.slots[sl.id]));
    assert.ok(Math.max(...m) - Math.min(...m) <= 10, m.join(' / '));
    assert.ok(c.again.same && sig(c.again.slots) === sig(c.pr.slots), 'сразу после «Принять» — та же');
  });
});

/* на встроенном справочнике — четыре цели, 2–4 дня, без времени, 1 ч и 1 ч 30 мин: сразу после «Принять» та же программа; с гиперэкстензией у мышц не меньше
   дней, чем с выключенной; в дне не больше десяти упражнений; уступила — заметка, гиперэкстензии нет */
test('с гиперэкстензией по умолчанию: та же программа после «Принять», второй день мышц не теряется, упражнений в дне не больше десяти', () => {
  for (const days of [2, 3, 4]) withDays(days, () => {
    for (const focus of ['even', 'm:glutes', 'l:squat', 's:bench']) for (const time of [0, 60, 90]) {
      const k = days + ' дня, ' + focus + ', ' + time + ' мин', raw = starter(), a = draft(Core.mergeCfg(plain(raw)), focus, time), pr = a.pr;
      const b = draft(Core.mergeCfg(accept(raw, pr, time, a.mode)), focus, time);
      assert.ok(b.pr.same && sig(b.pr.slots) === sig(pr.slots), k + ': та же\n' + sig(pr.slots) + '\n' + sig(b.pr.slots));
      for (const sl of Core.SLOTS) assert.ok(places(pr, sl.id) <= (time ? 10 : 9), k + ': упражнений в ' + sl.id);
      if (!backDays(pr).length) { assert.ok(noteOf(pr, /^Гиперэкстензии нет$/), k + ': заметка'); continue; }
      const no = lone(draft(Core.mergeCfg(off()), focus, time).pr);
      assert.deepEqual(lone(pr).filter(x => !no.includes(x)), [], k + ': один день в неделю только из-за гиперэкстензии');
    }
  });
});

test('дни гиперэкстензии: самые дальние друг от друга, при равенстве — без тяжёлых для поясницы базовых', () => {
  withDays(3, () => {
    assert.deepEqual(backDays(Core.buildProgram([], Core.mergeCfg(starter()), {})), ['mon', 'fri'], 'три дня: первый и третий');
    const cfg = Core.mergeCfg(starter({ pairs: ['wed-fri'] })), pr = Core.buildProgram([], cfg, {}), at = backDays(pr);
    assert.equal(dayGap(cfg, Core.SLOTS, at[0], at[1]), Math.max(...[['mon', 'wed'], ['wed', 'fri'], ['mon', 'fri']].map(([a, b]) => dayGap(cfg, Core.SLOTS, a, b))), 'с днями подряд — самые дальние');
  });
  withDays(4, () => {
    /* тройка: в днях 1 и 3 — тяжёлые приседания и становая, в днях 2 и 4 их нет */
    const pr = Core.buildProgram([], Core.mergeCfg(starter()), { strength: true, triad: true });
    assert.deepEqual(backDays(pr), ['wed', 'd4'], sig(pr.slots));
  });
});

test('стоп-упражнение не встаёт; своя гиперэкстензия из справочника — раньше встроенной', () => withDays(3, () => {
  const raw = starter(); raw.ex.back_ext.stop = true;
  assert.deepEqual(backDays(Core.buildProgram([], Core.mergeCfg(raw), {})), []);
  const own = starter(); delete own.ex.back_ext; own.ex.hyper = { n: 'Гиперэкстензия на римском стуле', pat: 'hinge', m: { erectors: 1, glutes: 0.5, hams: 0.5 }, gear: 'machine' } as ExDef;
  const pr = Core.buildProgram([], Core.mergeCfg(own), {});
  assert.equal(Core.SLOTS.filter(sl => pr.slots[sl.id].some(e => e.ex === 'hyper')).length, 2);
  assert.ok(!pr.create.back_ext, 'встроенную не добавляет');
}));

test('сразу после «Принять» — та же программа; выключили — гиперэкстензия уходит', () => {
  const CASES: [number, string, number][] = [[2, 'even', 0], [2, 'm:glutes', 60], [3, 'even', 90], [3, 'p', 0], [3, 's:deadlift', 75], [3, 'l:squat', 90], [4, 'even', 60], [4, 'p', 90]];
  for (const [days, focus, time] of CASES) withDays(days, () => {
    const k = days + ' дня, ' + focus + ', ' + time + ' мин', raw = starter(), a = draft(Core.mergeCfg(plain(raw)), focus, time);
    const acc = accept(raw, a.pr, time, a.mode), b = draft(Core.mergeCfg(acc), focus, time);
    assert.equal(sig(b.pr.slots), sig(a.pr.slots), k);
    assert.ok(b.pr.same, k + ': та же');
    const no = plain(acc); no.backEx = false;
    assert.deepEqual(backDays(draft(Core.mergeCfg(no), focus, time).pr), [], k + ': выключена');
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
  const raw = starter(), pr = Core.buildProgram([], Core.mergeCfg(raw), {}), cfg = Core.mergeCfg(accept(raw, pr, 0, 'even')), n = pr.slots.mon.find(e => e.ex === 'back_ext')!.n!;
  const first = Core.plan([], cfg, 'mon', SINCE).items.find(it => it.ex === 'back_ext')!;
  assert.deepEqual(plain(first.sets), Array.from({ length: n }, () => ({ w: 0, r: null })));
  assert.deepEqual(first.range, [BACK_EX.lo, BACK_EX.hi]);
  assert.deepEqual(Core.rangeOf([], cfg, 'back_ext'), [BACK_EX.lo, BACK_EX.hi]);
  for (const w0 of [undefined, 5]) {
    const W = weeks(cfg, 10, w0), date = Core.addDays(SINCE, 70), it = Core.plan(W, cfg, 'mon', date).items.find(x => x.ex === 'back_ext')!;
    assert.deepEqual(it.sets.map(s => s.w), Array(n).fill(w0 || 0), 'десять недель на верхе диапазона — вес тот же, что вписал атлет');
    const A = Core.adapt(W, cfg, 'mon', date);
    assert.deepEqual(A.props.filter(x => x.ex === 'back_ext').map(x => x.tag), [], 'поправок нет');
  }
  /* выключена или своя программа — та же гиперэкстензия обычное упражнение: верх диапазона — следующий вес */
  for (const mut of [(r: Raw) => { r.backEx = false; }, (r: Raw) => { r.program!.lean = true; }]) {
    const r0 = plain(accept(raw, pr, 0, 'even')); mut(r0);
    const cfg0 = Core.mergeCfg(r0), W0 = weeks(cfg0, 2, 5), h0 = Core.hints(W0, cfg0, 'back_ext', 'mon', Core.addDays(SINCE, 14));
    assert.ok(h0.sets.every(s => s.w! > 5), JSON.stringify(h0.sets));
  }
}));
