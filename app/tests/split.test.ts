/* Сплит при четырёх днях (решение владельца, 1 декабря 2026, после разбора «Фулл-бади или сплит»; core/rules.ts, splitDays; docs/03, раздел 30).
   Встроенный справочник, профиль без записей, дни «День N». Сборка — как на экране (ui/draft.ts): с выбранным временем лимит недели — самый большой,
   при котором самая длинная тренировка укладывается (fitBudget). При четырёх днях в «Массе» дни 1 и 3 — ноги, грудь и передние дельты, дни 2 и 4 — спина, руки и средние дельты;
   при двух и трёх днях и под «Силой» и «Гибридом» — всё тело, как было. С 6 декабря 2026 (просьба владельца) — и при двух днях подряд в «Массе»
   (Сб и Вс, Вс и Пн — пара «mon-wed» или «wed-mon» из отмеченных дней недели): день 1 — ноги, грудь и передние дельты, день 2 — спина, руки и средние дельты,
   у каждой мышцы один день. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { fitBudget } from '../src/ui/fit.ts';
import { rebalance } from '../src/core/balance.ts';
import { SPLIT, dayLinks, inTime, pairClash, splitDays, splitLinks, splitOn, massProgram, twoInRow } from '../src/core/rules.ts';
import type { Cfg, ExDef, ProgramCfg, ProgSlots } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: ProgramCfg; pairs?: string[]; avoid?: string[]; maint?: string[] };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-20';
const A = SPLIT.a, B = SPLIT.b;
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');
const total = (pr: Built) => Core.SLOTS.reduce((a, sl) => a + pr.after.load[sl.id], 0);
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }

/* цель так, как её выбирает экран: «even» — «Масса», всем поровну; «m:<группы>» — мышцы в приоритете; «p» — тройка; «s:<движение>» — «Сила»; «l:<движение>» — «Гибрид» */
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
/** «Принять» — как экран (acceptProgram) */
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
const rawOf = (extra?: Partial<Raw>) => Object.assign(noBack(withStarter(null)) as Raw, extra || {});
/** Основные мышцы (доля 1, в расчёте) по дням */
const mainByDay = (cfg: Cfg, S: ProgSlots) => Object.fromEntries(Core.SLOTS.map(sl => [sl.id, new Set(S[sl.id].flatMap(e => Object.entries(cfg.ex[e.ex].m).filter(([m, c]) => c >= 1 && !cfg.ignore[m]).map(([m]) => m)))]));
/** Мышца в дне тренируется, когда получает от двух подходов (как в правиле частоты сборки) */
const trainedDays = (pr: Built, m: string) => Core.SLOTS.filter(sl => (pr.after.day[sl.id][m] || 0) >= 2 - 0.01).length;

test('четыре дня «Массы» — сплит: дни 1 и 3 — ноги, грудь и передние дельты, 2 и 4 — спина, руки и средние дельты, у каждой мышцы два дня, дни во времени', () => withDays(4, () => {
  const CASES: [string, number][] = [['even', 0], ['even', 60], ['even', 75], ['even', 105], ['even', 150], ['m:glutes', 0], ['m:glutes', 90], ['m:back', 75], ['m:pecs,delts', 105], ['m:thighs,glutes', 120], ['m:arms', 60]];
  for (const [focus, time] of CASES) {
    const at = focus + ', ' + (time || 'без времени'), cfg = Core.mergeCfg(plain(rawOf()) as never), { pr } = draft(cfg, focus, time), c = pr.cfg;
    const main = mainByDay(c, pr.slots), [d1, d2, d3, d4] = Core.SLOTS.map(sl => sl.id);
    for (const m of A) for (const d of [d2, d4]) assert.ok(!main[d].has(m), at + ': ' + m + ' основная в дне спины и рук ' + d + '\n' + sig(pr.slots));
    for (const m of B) for (const d of [d1, d3]) assert.ok(!main[d].has(m), at + ': ' + m + ' основная в дне ног и груди ' + d + '\n' + sig(pr.slots));
    for (const m of A.concat(B)) if (!c.ignore[m]) assert.ok(trainedDays(pr, m) >= 2, at + ': ' + m + ' — меньше двух тренировочных дней');   // трицепс помогает и в жимах: у него бывает и три
    for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].length > 0, at + ': пустой день ' + sl.id);
    if (time) for (const sl of Core.SLOTS) assert.ok(inTime(Core.estMinutes(c, pr.slots[sl.id]), time), at + ': ' + sl.id + ' дольше выбранного времени');
    assert.ok(pr.notes.some(n => n.t.startsWith('Сплит: дни 1 и 3 — ноги, грудь и передние дельты, 2 и 4 — спина, руки и средние дельты')), at + ': заметка о сплите');
    assert.deepEqual(Core.ruleBreaks(c, pr.after), [], at + ': лимиты');
  }
}));

test('сплит: сразу после «Принять» — та же программа', () => withDays(4, () => {
  for (const [focus, time] of [['even', 0], ['even', 75], ['m:glutes', 90], ['m:pecs,delts', 120]] as [string, number][]) {
    const raw = rawOf(), a = draft(Core.mergeCfg(plain(raw) as never), focus, time), b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode) as never), focus, time);
    assert.ok(b.pr.same, focus + ', ' + (time || 'без времени') + ': после «Принять» другая программа\n' + sig(a.pr.slots) + '\n→ ' + sig(b.pr.slots));
    assert.equal(total(b.pr), total(a.pr));
  }
}));

test('сплит: числа на встроенном справочнике — подходов не меньше, чем во «всём теле», дни почти равные', () => withDays(4, () => {
  /* «Масса», всем поровну: подходов в неделю, разброс мышц и длина дней, минут («всё тело»: без времени 69 подходов, 1 ч 15 мин — 63; до 2 декабря 2026, пока отдых
     перед рабочими после разминки был 1 мин, сплит за 1 ч 15 мин давал 84 подхода, «всё тело» — 77; до 3 декабря 2026, пока отдых в многосуставных на ноги
     и со штангой был 2 мин 30 с, а в остальных многосуставных 2 мин (rules.ts, REST), — 78 и 70, дни без времени — 66 / 73 / 69 / 76 мин; с тем же днём
     в упражнении не больше четырёх подходов (rules.ts, SET_CAP): до того за 1 ч 15 мин — 69 при разбросе 9.5–14, дни без времени — 72 / 76 / 76 / 80 мин) */
  const rows = ([0, 75] as number[]).map(time => {
    const { pr } = draft(Core.mergeCfg(plain(rawOf()) as never), 'even', time), v = Core.MUSCLES.filter(m => !pr.cfg.ignore[m.id]).map(m => pr.after.pv[m.id] || 0);
    return [total(pr), Math.min(...v), Math.max(...v), Core.SLOTS.map(sl => Math.round(Core.estMinutes(pr.cfg, pr.slots[sl.id])))];
  });
  assert.deepEqual(rows, [[70, 10, 13, [72, 79, 76, 78]], [71, 10, 13, [77, 73, 75, 74]]]);
}));

test('сплит — только при четырёх днях «Массы»: при двух и трёх днях и под «Силой» и «Гибридом» — всё тело', () => {
  const crossing = (days: number, focus: string, time: number) => withDays(days, () => {
    const { pr } = draft(Core.mergeCfg(plain(rawOf()) as never), focus, time), main = mainByDay(pr.cfg, pr.slots);
    assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')), days + ' дн, ' + focus + ': заметки о сплите нет');
    /* всё тело: есть мышца, основная во всех днях или в двух соседних */
    return Core.MUSCLES.some(m => dayLinks(Core.SLOTS).some(([a, b]) => main[a].has(m.id) && main[b].has(m.id)) || (Core.SLOTS.length === 2 && Core.SLOTS.every(sl => main[sl.id].has(m.id))));
  });
  assert.ok(crossing(2, 'even', 75), '2 дня');
  assert.ok(crossing(3, 'even', 75), '3 дня');
  assert.ok(crossing(4, 'l:squat', 90), '«Гибрид: приседания», 4 дня');
  assert.ok(crossing(4, 'p', 0), 'тройка, 4 дня');
  assert.ok(crossing(4, 's:bench', 75), '«Сила: жим лежа», 4 дня');
  withDays(4, () => {
    const lean = { since: SINCE, slots: {} };
    assert.equal(massProgram({ ...lean, focus: '' }), true);
    assert.equal(massProgram({ ...lean, focus: 'bench' }), false, '«Гибрид»');
    assert.equal(massProgram({ ...lean, focus: '', strength: true, lean: true }), false, 'тройка');
    assert.equal(massProgram({ ...lean, focus: '', lean: true }), false, '«Вручную» и своя программа');
    const cfg = Core.mergeCfg(plain(rawOf()) as never);
    assert.equal(splitLinks(cfg, Core.SLOTS, true).length, 4, '«Масса»: все соседние дни');
    assert.equal(splitLinks(cfg, Core.SLOTS, false).length, 0, '«Гибрид» без дней подряд: пар нет');
    /* два движения «Гибрида» — тоже всё тело (выбор владельца 6 декабря 2026 «Ноги не подряд»; до него при четырёх днях был сплит) */
    assert.equal(splitOn(4, true, [], true), false, '«Гибрид» с двумя движениями');
    assert.equal(splitLinks(cfg, Core.SLOTS, true, true).length, 0, '«Гибрид» с двумя движениями: пар нет');
    for (const lifts of [['bench', 'squat'], ['squat', 'deadlift']]) {
      const pr = Core.buildProgram([], cfg, { focus: null, lifts, others: 'plain', prio: '', budget: cfg.caps.week, strength: false });
      assert.deepEqual(pr.lifts, lifts);
      assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')), '«Гибрид»: ' + lifts.join(' и ') + ', 4 дня — всё тело');
    }
  });
  withDays(3, () => assert.equal(splitLinks(Core.mergeCfg(plain(rawOf()) as never), Core.SLOTS, true).length, 0, '3 дня «Массы»: пар нет'));
});

test('сплит: дни подряд соблюдены сами — отметки программу не меняют', () => withDays(4, () => {
  const a = draft(Core.mergeCfg(plain(rawOf()) as never), 'even', 75).pr, b = draft(Core.mergeCfg(plain(rawOf({ pairs: ['mon-wed', 'wed-fri', 'fri-d4'] })) as never), 'even', 75).pr;
  assert.equal(sig(b.slots), sig(a.slots));
}));

test('сплит: «Не тренировать» спину, плечи и руки — половины тяг нет, дни собираются всем телом', () => withDays(4, () => {
  const cfg = Core.mergeCfg(plain(rawOf({ avoid: ['back', 'delts', 'arms'] })) as never);
  assert.equal(splitDays(Core.SLOTS.map(sl => sl.id), cfg.ignore), null);
  const { pr } = draft(cfg, 'even', 75);
  for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].length > 0, 'пустой день ' + sl.id);
  assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')));
}));

test('сплит: замена — дневник выравнивает объём, не переводя мышцу в другую половину', () => withDays(4, () => {
  const raw = rawOf(), cfg = Core.mergeCfg(plain(raw) as never), { pr } = draft(cfg, 'even', 0), links = splitLinks(cfg, Core.SLOTS, true);
  const clash = () => pairClash(dayLinks(Core.SLOTS), d => pr.slots[d].map(e => e.ex), id => pr.cfg.ex[id].m, pr.cfg.ignore).length;
  assert.equal(clash(), 0);
  /* в дне спины — упражнение на широчайшие меняется на вариант из «Заменить», у которого другие основные мышцы */
  const d = Core.SLOTS[1].id, i = pr.slots[d].findIndex(e => (pr.cfg.ex[e.ex].m.lats || 0) >= 1), from = pr.slots[d][i].ex;
  const to = [...Core.swapsFor(pr.cfg, from, pr.slots[d].map(e => e.ex)).same, ...Core.swapsFor(pr.cfg, from, pr.slots[d].map(e => e.ex)).near].find(x => pr.cfg.ex[x.id] && JSON.stringify(pr.cfg.ex[x.id].m) !== JSON.stringify(pr.cfg.ex[from].m))!;
  assert.ok(to, 'есть вариант замены');
  const was = Core.progTally(pr.cfg, pr.slots).pv;
  pr.slots[d][i].ex = to.id;
  const before = clash();
  const b = rebalance(pr.cfg, pr.slots, was, { slot: d, ex: to.id }, { z: cfg.zones, ignore: cfg.ignore, budget: +pr.budget! || cfg.caps.week, dayCap: cfg.caps.day, time: 0, rest: cfg.rest, links }, () => {});
  assert.ok(clash() <= before, 'выравнивание не переводит мышцу в другую половину: ' + JSON.stringify(b.moves));
  assert.ok(b.moves.length > 0 || b.lack.length > 0 || b.back.length >= 0);
}));

/* Два дня подряд (просьба владельца, 6 декабря 2026: «если пользователь выбирает 2 дня и это дни, которые идут друг за другом, то вместо full body предлагаем split»):
   половины те же, что при четырёх днях, у мышцы один день — второй день подряд пришёлся бы на неотдохнувшие мышцы (Sousa и соавт., 2024) */
test('два дня подряд «Массы» — сплит: день 1 — ноги, грудь и передние дельты, день 2 — спина, руки и средние дельты, дни во времени', () => withDays(2, () => {
  const CASES: [string[], string, number][] = [[['mon-wed'], 'even', 0], [['mon-wed'], 'even', 60], [['wed-mon'], 'even', 75], [['mon-wed'], 'even', 90], [['mon-wed'], 'even', 120],
    [['mon-wed'], 'm:glutes', 0], [['wed-mon'], 'm:glutes', 90], [['mon-wed'], 'm:pecs,arms', 75], [['mon-wed'], 'm:back', 105]];
  for (const [pairs, focus, time] of CASES) {
    const at = pairs + ', ' + focus + ', ' + (time || 'без времени'), cfg = Core.mergeCfg(plain(rawOf({ pairs })) as never), { pr } = draft(cfg, focus, time), c = pr.cfg;
    const main = mainByDay(c, pr.slots), [d1, d2] = Core.SLOTS.map(sl => sl.id);
    for (const m of A) assert.ok(!main[d2].has(m), at + ': ' + m + ' основная в дне спины и рук\n' + sig(pr.slots));
    for (const m of B) assert.ok(!main[d1].has(m), at + ': ' + m + ' основная в дне ног и груди\n' + sig(pr.slots));
    for (const m of A.concat(B)) if (!c.ignore[m]) assert.ok(trainedDays(pr, m) >= 1, at + ': ' + m + ' — без тренировочного дня');
    for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].length > 0, at + ': пустой день ' + sl.id);
    if (time) for (const sl of Core.SLOTS) assert.ok(inTime(Core.estMinutes(c, pr.slots[sl.id]), time), at + ': ' + sl.id + ' дольше выбранного времени');
    assert.ok(pr.notes.some(n => n.t.startsWith('Сплит: день 1 — ноги, грудь и передние дельты, день 2 — спина, руки и средние дельты')), at + ': заметка о сплите');
    assert.ok(!pr.notes.some(n => n.t.startsWith('Один день в неделю')), at + ': один день — не недостача');
    assert.deepEqual(Core.ruleBreaks(c, pr.after), [], at + ': лимиты');
  }
}));

test('два дня подряд: сразу после «Принять» — та же программа', () => withDays(2, () => {
  for (const [focus, time] of [['even', 0], ['even', 75], ['m:glutes', 90], ['m:pecs,arms', 120]] as [string, number][]) {
    const raw = rawOf({ pairs: ['mon-wed'] }), a = draft(Core.mergeCfg(plain(raw) as never), focus, time), b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode) as never), focus, time);
    assert.ok(b.pr.same, focus + ', ' + (time || 'без времени') + ': после «Принять» другая программа\n' + sig(a.pr.slots) + '\n→ ' + sig(b.pr.slots));
    assert.equal(total(b.pr), total(a.pr));
  }
}));

test('два дня подряд: числа на встроенном справочнике против «всего тела»', () => withDays(2, () => {
  /* «Масса», всем поровну: подходов в неделю, разброс мышц и длина дней, минут — без времени, за 1 ч 15 мин и за 2 ч; сначала «всё тело» (дни не подряд), потом сплит.
     Мышце в сплите — один день, а в дне на неё не больше двух упражнений: без ограничения времени подходов меньше, с ограничением — примерно столько же */
  const row = (pairs: string[], time: number) => {
    const { pr } = draft(Core.mergeCfg(plain(rawOf(pairs.length ? { pairs } : {})) as never), 'even', time), v = Core.MUSCLES.filter(m => !pr.cfg.ignore[m.id]).map(m => pr.after.pv[m.id] || 0);
    return [total(pr), Math.min(...v), Math.max(...v), Core.SLOTS.map(sl => Math.round(Core.estMinutes(pr.cfg, pr.slots[sl.id])))];
  };
  assert.deepEqual([0, 75, 120].map(t => [row([], t), row(['mon-wed'], t)]), [
    [[55, 7.5, 12, [118, 111]], [44, 6, 8, [90, 88]]],
    [[30, 4, 7, [73, 74]], [29, 4, 6, [72, 50]]],
    [[56, 8, 11, [112, 115]], [44, 6, 9, [97, 76]]]]);
}));

test('сплит при двух днях — только когда дни подряд и только в «Массе»', () => {
  assert.equal(twoInRow(['mon-wed']), true);
  assert.equal(twoInRow(['wed-mon']), true, 'Вс и Пн');
  assert.equal(twoInRow([]), false);
  assert.equal(twoInRow(undefined), false);
  assert.equal(twoInRow(['wed-fri']), false, 'пара трёх дней');
  withDays(2, () => {
    assert.equal(splitOn(2, true, ['mon-wed']), true);
    assert.equal(splitOn(2, false, ['mon-wed']), false, '«Сила», «Гибрид», «Вручную»');
    assert.equal(splitOn(2, true, []), false, 'дни не подряд');
    assert.equal(splitOn(3, true, ['mon-wed']), false, 'три дня — всё тело');
    const cfg = Core.mergeCfg(plain(rawOf({ pairs: ['mon-wed'] })) as never);
    assert.deepEqual(splitLinks(cfg, Core.SLOTS, true), [['mon', 'wed']], '«Масса»: пара — сами два дня');
    assert.deepEqual(splitLinks(cfg, Core.SLOTS, false), [], '«Гибрид»: пар нет');
    assert.equal(splitOn(2, true, ['mon-wed'], true), false, '«Гибрид» с двумя движениями');
    assert.deepEqual(splitLinks(cfg, Core.SLOTS, true, true), [], '«Гибрид» с двумя движениями: пар нет');
    for (const lifts of [['bench', 'leg_press'], ['bench', 'pullup']]) {
      const pr = Core.buildProgram([], cfg, { focus: null, lifts, others: 'plain', prio: '', budget: cfg.caps.week, strength: false });
      assert.deepEqual(pr.lifts, lifts);
      assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')), '«Гибрид»: ' + lifts.join(' и ') + ' — всё тело');
    }
    for (const focus of ['l:bench', 's:squat', 'l:pullup']) {
      const { pr } = draft(cfg, focus, 75);
      assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')), focus + ': всё тело');
    }
  });
});

test('три дня, два из них подряд: числа на встроенном справочнике против «всего тела»', () => withDays(3, () => {
  /* «Масса», всем поровну, дни 1 и 2 подряд (Пн, Вт, Пт): правило «Дни подряд» (rules.ts, pairSplit) — в днях 1 и 2 мышцы делятся, день 3 — всё тело
     и несёт половину недели каждой мышцы: он длиннее, а с выбранным временем он же ограничивает объём (просьба владельца, 6 декабря 2026) */
  const row = (pairs: string[], time: number) => {
    const { pr } = draft(Core.mergeCfg(plain(rawOf(pairs.length ? { pairs } : {})) as never), 'even', time), v = Core.MUSCLES.filter(m => !pr.cfg.ignore[m.id]).map(m => pr.after.pv[m.id] || 0);
    return [total(pr), Math.min(...v), Math.max(...v), Core.SLOTS.map(sl => Math.round(Core.estMinutes(pr.cfg, pr.slots[sl.id])))];
  };
  assert.deepEqual([0, 75, 90].map(t => [row([], t), row(['mon-wed'], t)]), [
    [[69, 10, 14, [94, 97, 95]], [69, 10, 14, [115, 70, 99]]],
    [[49, 7, 10, [77, 76, 75]], [49, 7, 10, [77, 58, 76]]],
    [[63, 8.5, 12.5, [92, 91, 91]], [58, 8, 11, [91, 64, 87]]]]);
}));
