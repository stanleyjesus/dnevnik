/* Ноги не подряд (выбор владельца 6 декабря 2026 на вопрос «Как ставить 4 дня в «Силе» и «Гибриде»?»; core/rules.ts, legsOnly, pairIgn; docs/03, разделы 19 и 30).
   Встроенный справочник, профиль без записей, дни «День N», четыре отмеченных дня недели. Сборка — как на экране (ui/draft.ts): с выбранным временем лимит недели —
   самый большой, при котором самая длинная тренировка укладывается (fitBudget). При четырёх днях «Сила» и «Гибрид» — всё тело, а правило «Дни подряд» касается
   только ног: квадрицепс, ягодицы и бицепс бедра не основные в двух днях подряд, кроме того, что ставят движение цели и его лёгкий день; верх тела — в любом дне.
   «Масса» при четырёх днях — сплит, отметки дней его не меняют (split.test.ts). При трёх днях — прежнее правило на все группы мышц (care.test.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays, weekPairs } from '../src/core/days.ts';
import { withStarter } from '../src/core/starter.ts';
import { fitBudget } from '../src/ui/fit.ts';
import { EVEN, PAIR_LEGS, inTime, legsOnly, pairClash, pairIgn, pairsOf } from '../src/core/rules.ts';
import type { Cfg, ExDef, ProgramCfg, ProgSlots } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; program?: ProgramCfg; pairs?: string[]; week?: number[]; days?: number; backEx?: boolean };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-20';
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');
const total = (pr: Built) => Core.SLOTS.reduce((a, sl) => a + pr.after.load[sl.id], 0);
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }

/* цель так, как её выбирает экран: «p» — тройка; «s:<движение>» — «Сила»; «l:<движение>» — «Гибрид»; «l:<движение>,<движение>» — «Гибрид» с двумя движениями */
function draft(cfg: Cfg, focus: string, time: number) {
  const lift = focus.startsWith('l:') ? focus.slice(2) : null, solo = focus.startsWith('s:') ? focus.slice(2) : null, triad = focus === 'p';
  const two = lift && lift.includes(',') ? lift.split(',') : null;
  const budgets = [40, 50, 60, 70, 80, 90, 100, 110, 120].filter(v => v < cfg.caps.week).concat(cfg.caps.week);
  const build = (budget: number) => Core.buildProgram([], cfg, { focus: two ? null : lift || solo, lifts: two || undefined, others: 'plain', prio: '', budget, strength: !!solo || triad, triad, time });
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
  if (pr.lifts) p.lifts = pr.lifts.slice();
  if (+pr.budget!) p.budget = +pr.budget!;
  if (pr.strength) { p.strength = true; p.lean = true; }
  if (pr.triad) p.triad = pr.triad.slice();
  if (time) p.fit = { time, rest: Core.mergeCfg(r).rest, mode, days: Core.SLOTS.length };
  if (pr.dropped.length) p.drop = pr.dropped.slice();
  r.program = p;
  return r;
}
/** Профиль с отмеченными днями недели — как их пишет мастер (ui/onboard.ts): дни и дни подряд */
const rawOf = (week: number[], back = false) => { const r = (back ? withStarter(null) : noBack(withStarter(null))) as Raw; r.week = week; r.days = week.length; const p = weekPairs(week); if (p.length) r.pairs = p; return r; };
const LEGS = PAIR_LEGS;
/** Основные мышцы ног (доля 1) по дням и что из них дало то, что сборка не двигает: базовые и лёгкие дни */
const legsIn = (cfg: Cfg, S: ProgSlots, d: string, fixed = false) => new Set(S[d].filter(e => !fixed || !e.n).flatMap(e => Object.entries(cfg.ex[e.ex].m).filter(([m, c]) => c >= 1 && LEGS.includes(m) && !cfg.ignore[m]).map(([m]) => m)));
const trainedDays = (pr: Built, m: string) => Core.SLOTS.filter(sl => (pr.after.day[sl.id][m] || 0) >= 2 - 0.01).length;
const mins = (pr: Built) => Core.SLOTS.map(sl => Math.round(Core.estMinutes(pr.cfg, pr.slots[sl.id])));

test('ноги не подряд: при четырёх днях без сплита правило касается только ног, при трёх — всех групп', () => {
  assert.ok(legsOnly(4) && !legsOnly(3) && !legsOnly(2));
  const ign = pairIgn({ calves: 1 }, 4);
  assert.deepEqual(Core.MUSCLES.filter(m => !ign[m.id]).map(m => m.id).sort(), LEGS.slice().sort());
  assert.deepEqual(pairIgn({ calves: 1 }, 3), { calves: 1 });
  withDays(4, () => {
    for (const [w, want] of [[[1, 2, 4, 5], ['mon-wed', 'fri-d4']], [[1, 2, 3, 5], ['mon-wed', 'wed-fri']], [[1, 3, 5, 7], ['d4-mon']], [[2, 3, 4, 5], ['mon-wed', 'wed-fri', 'fri-d4']]] as [number[], string[]][]) {
      const cfg = Core.mergeCfg(plain(rawOf(w)) as never);
      assert.deepEqual(pairsOf(cfg, Core.SLOTS).map(p => p.join('-')), want, w.join() + ': дни подряд при четырёх днях');
    }
  });
});

/* Сочетания: дни недели (Пн, Вт, Чт, Пт — два раза по два дня подряд; Пн, Вт, Ср, Пт — три дня подряд), цели и время */
const WEEKS = [[1, 2, 4, 5], [1, 2, 3, 5]];
const FOCUS = ['l:bench', 'l:squat', 's:bench', 's:squat', 'p', 'l:bench,squat'];
const TIMES = [0, 60, 75, 90];

test('ноги не подряд: в днях подряд ноги основные только в одном — кроме того, что ставит цель; верх тела в любом дне; дни во времени', () => withDays(4, () => {
  for (const w of WEEKS) for (const focus of FOCUS) for (const time of TIMES) {
    const at = w.join() + ', ' + focus + ', ' + (time || 'без времени'), cfg = Core.mergeCfg(plain(rawOf(w)) as never), { pr } = draft(cfg, focus, time), c = pr.cfg;
    const links = pairsOf(c, Core.SLOTS);
    for (const [a, b] of links) for (const m of LEGS) {
      if (!(legsIn(c, pr.slots, a).has(m) && legsIn(c, pr.slots, b).has(m))) continue;
      assert.ok(legsIn(c, pr.slots, a, true).has(m) || legsIn(c, pr.slots, b, true).has(m), at + ': ' + m + ' основная в ' + a + ' и ' + b + ' без движения цели\n' + sig(pr.slots));
    }
    if (focus.includes('bench') && !focus.includes('squat')) assert.equal(pairClash(links, d => pr.slots[d].map(e => e.ex), id => c.ex[id].m, pairIgn(c.ignore, 4)).length, 0, at + ': ноги в двух днях подряд\n' + sig(pr.slots));
    for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].length > 0, at + ': пустой день ' + sl.id);
    if (time) for (const sl of Core.SLOTS) assert.ok(inTime(Core.estMinutes(c, pr.slots[sl.id]), time), at + ': ' + sl.id + ' дольше выбранного времени');
    else for (const m of Core.MUSCLES) if (!c.ignore[m.id]) assert.ok(trainedDays(pr, m.id) >= 2, at + ': ' + m.id + ' — меньше двух тренировочных дней\n' + sig(pr.slots));
    assert.ok(!pr.notes.some(n => n.t.startsWith('Сплит')), at + ': сплита нет');
    assert.ok(pr.notes.some(n => n.t.startsWith('Дни подряд: ')), at + ': заметка о днях подряд');
    assert.deepEqual(Core.ruleBreaks(c, pr.after), [], at + ': лимиты');
  }
}));

test('ноги не подряд: без выбранного времени дни ровные — разница не больше 10 минут', () => withDays(4, () => {
  for (const w of WEEKS) for (const focus of FOCUS) for (const back of [false, true]) {
    const at = w.join() + ', ' + focus + (back ? ', с гиперэкстензией' : ''), { pr } = draft(Core.mergeCfg(plain(rawOf(w, back)) as never), focus, 0), m = mins(pr);
    assert.ok(Math.max(...m) - Math.min(...m) <= EVEN.min, at + ': дни ' + m.join(' / ') + '\n' + sig(pr.slots));
  }
}));

test('ноги не подряд: сразу после «Принять» — та же программа', () => withDays(4, () => {
  for (const w of WEEKS) for (const focus of FOCUS) for (const time of [0, 75]) {
    const raw = rawOf(w), a = draft(Core.mergeCfg(plain(raw) as never), focus, time), b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode) as never), focus, time);
    assert.ok(b.pr.same, w.join() + ', ' + focus + ', ' + (time || 'без времени') + ': после «Принять» другая программа\n' + sig(a.pr.slots) + '\n→ ' + sig(b.pr.slots));
    assert.equal(total(b.pr), total(a.pr));
  }
}));
