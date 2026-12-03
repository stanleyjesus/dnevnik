/* Сразу после «Принять» — та же программа (задача владельца 29 ноября 2026 «Починить повторную сборку той же программы»; docs/04, раздел 3.8, правило 13).
   Встроенный справочник, профиль без записей, дни «День N». Сборка идёт так, как её делает экран (ui/draft.ts): с выбранным временем лимит недели —
   самый большой, при котором самая длинная тренировка укладывается (fitBudget), а после «Принять» — не выше принятого (program.fit); принимается так,
   как принимает экран (acceptProgram). До доводки поиска повторная сборка с теми же ответами давала другую программу в 49 сочетаниях из 592
   (все цели на 2, 3 и 4 дня, время «не ограничено» и от 1 ч до 2 ч 30 мин); весь перебор идёт около 7 минут, здесь — часть тех 49. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { fitBudget } from '../src/ui/fit.ts';
import type { Cfg, ExDef, ProgramCfg, ProgSlots } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: ProgramCfg };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-20';
const total = (pr: Built) => Core.SLOTS.reduce((a, sl) => a + pr.after.load[sl.id], 0);
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');

/* цель так, как её выбирает экран: «even» — «Масса», всем поровну; «m:<группа>» — мышцы в приоритете; «p» — тройка; «s:<движение>» — «Сила»; «l:<движение>» — «Гибрид» */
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
function twice(days: number, focus: string, time: number) {
  useDays(days, false);
  try {
    const raw = noBack(withStarter(null)) as Raw, a = draft(Core.mergeCfg(plain(raw)), focus, time);
    const b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode)), focus, time);
    /* профиль без программы: всё в первой сборке — новое, переносов нет */
    const fresh = Core.SLOTS.every(sl => a.pr.slots[sl.id].every(e => e.isNew && !e.from));
    return { same: b.pr.same, first: total(a.pr), again: total(b.pr), fresh, was: sig(a.pr.slots), now: sig(b.pr.slots) };
  } finally { useDays(null, true); }
}

test('сразу после «Принять» — та же программа: сочетания, где до доводки поиска повторная сборка давала другую', () => {
  /* [дней, цель, время]: все цели и каждое число дней */
  const CASES: [number, string, number][] = [
    [2, 'm:glutes', 75], [2, 'm:delts', 105], [3, 'even', 75], [3, 'm:delts', 120], [3, 's:barbell_curl', 90], [3, 'l:pullup', 135],
    [4, 'm:legs', 105], [4, 'm:chest', 120], [4, 'm:arms', 90], [4, 'l:squat', 75], [4, 'l:deadlift', 150], [4, 'l:ohp', 90],
    /* (1 декабря 2026) отдельные группы вместо сборных: перебор 60 сочетаний (грудь, бёдра, бёдра и ягодицы, грудь и плечи, ягодицы и спина; 2–4 дня; без времени, 1 ч 15 мин, 1 ч 45 мин, 2 ч 15 мин) — везде та же */
    [3, 'm:thighs,glutes', 105], [4, 'm:pecs,delts', 75],
  ];
  for (const [days, focus, time] of CASES) {
    const r = twice(days, focus, time), at = days + ' дн, ' + focus + ', ' + (time || 'без времени');
    assert.ok(r.same, at + ': после «Принять» другая программа\n' + r.was + '\n→ ' + r.now);
    assert.equal(r.again, r.first, at);
    assert.ok(r.fresh, at + ': пометки не от пустых дней');
  }
});

test('примеры из разбора: первое предложение — то, что раньше давала сборка после «Принять»', () => {
  /* было → стало: «Плечи», 2 дня без времени — 72 → 79; «Ягодицы», 4 дня по 1 ч 30 мин — 86 → 83 (со сплитом четырёх дней «Массы», 1 декабря 2026, — 95); «Гибрид: подтягивания», 3 дня по 2 ч — 100 → 99; с 2 декабря 2026 разминка в оценке времени на минуту длиннее (перед рабочими отдых 2 мин, rules.ts, warmTime) — «Ягодицы» 94, «Гибрид: подтягивания» 91;
     с 3 декабря 2026 отдых в многосуставных на ноги и со штангой 3 мин, в остальных многосуставных 2 мин 30 с (rules.ts, REST) — 87 и 85; с того же дня в упражнении не больше 4 подходов (rules.ts, SET_CAP) — «Плечи» 63, «Ягодицы» 85, «Гибрид: подтягивания» 79 */
  const rows = ([[2, 'm:delts', 0], [4, 'm:glutes', 90], [3, 'l:pullup', 120]] as [number, string, number][]).map(([d, f, t]) => { const r = twice(d, f, t); return [r.first, r.same]; });
  assert.deepEqual(rows, [[63, true], [85, true], [79, true]]);
});
