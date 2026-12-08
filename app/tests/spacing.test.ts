/* Тяжёлый и лёгкий день движения — с ровными промежутками по неделе (выбор владельца «Ровные промежутки», 8 декабря 2026; docs/03, раздел 15.5, правило 6;
   docs/04, разделы 3.3в и 3.3г). Случай владельца: «Гибрид», жим лежа и бицепс со штангой, Вт, Чт и Сб, до 2 ч — тяжёлый жим встал в четверг, лёгкий
   в субботу: 2 суток после тяжёлого и 5 до следующего. При трёх днях через день ровнее всего первый и последний день (4 и 3 суток), средний — день на массу;
   два движения — крест-накрест. Встроенный справочник, профиль без записей — так программу собирает мастер */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays, weekPairs } from '../src/core/days.ts';
import { withStarter, STARTER_GEAR } from '../src/core/starter.ts';
import { dayGap, evenLifts, inTime } from '../src/core/rules.ts';
import { fitBudget } from '../src/ui/fit.ts';
import type { Cfg, ExDef, ProgSlots, ProgramCfg } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; gear?: Record<string, { n: string; step: number }>; program?: ProgramCfg; days?: number; week?: number[]; pairs?: string[] };
type Built = ReturnType<typeof Core.buildProgram>;
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');
const dayOf = (pr: Built, id: string) => Core.SLOTS.findIndex(sl => pr.slots[sl.id].some(e => e.ex === id));
const gapOf = (pr: Built, id: string) => dayGap(pr.cfg, Core.SLOTS, Core.SLOTS[dayOf(pr, id)].id, Core.SLOTS[dayOf(pr, id + '_light')].id);
const longest = (pr: Built) => Math.max(...Core.SLOTS.map(sl => Core.estMinutes(pr.cfg, pr.slots[sl.id])));

/* сборка, как её делает экран: 'l:A,B' — «Гибрид», 's:A,B' — «Сила», 'l:A' — «Гибрид» с одним движением, 'm:<группа>' — «Масса» с группой в приоритете;
   с выбранным временем лимит недели — самый большой, при котором самая длинная тренировка укладывается */
function draft(cfg: Cfg, mode: string, time: number) {
  const ids = mode.slice(2).split(','), strength = mode.startsWith('s:');
  const o = mode.startsWith('m:') ? { focus: null, others: 'plain', prio: mode.slice(2) } : ids.length > 1 ? { focus: null, lifts: ids, others: 'plain', prio: '', strength } : { focus: ids[0], others: 'plain', prio: '', strength };
  const budgets = [40, 50, 60, 70, 80, 90, 100, 110, 120].filter(v => v < cfg.caps.week).concat(cfg.caps.week);
  const build = (budget: number) => Core.buildProgram([], cfg, { ...o, budget, time });
  if (!time) return build(strength ? Math.min(80, cfg.caps.week) : cfg.caps.week);
  const memo: Record<number, Built> = {}, made = (b: number) => (memo[b] = memo[b] || build(b));
  return made(fitBudget(budgets, b => longest(made(b)), time).budget);
}
/* так принимает экран: новые упражнения, роли, дни и движения — в программе */
function accept(raw: Raw, pr: Built): Raw {
  const r = plain(raw);
  for (const [id, def] of Object.entries(plain(pr.create))) if (!r.ex[id]) { const g = def.gear; if (g && STARTER_GEAR[g] && !(r.gear && r.gear[g])) { r.gear = r.gear || {}; r.gear[g] = plain(STARTER_GEAR[g]) as { n: string; step: number }; } r.ex[id] = def; }
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const p: ProgramCfg = { name: pr.name, focus: pr.focus || '', others: pr.others || '', since: '2026-12-01', made: '2026-12-01', slots };
  if (+pr.budget!) p.budget = +pr.budget!;
  if (pr.strength) { p.strength = true; p.lean = true; }
  if (pr.lifts) p.lifts = pr.lifts.slice();
  if (pr.dropped.length) p.drop = pr.dropped.slice();
  r.program = p;
  return r;
}
const profile = (week: number[]) => Object.assign(withStarter(null) as Raw, { days: week.length, week, pairs: weekPairs(week) });

test('раскладка: при трёх днях через день — первый и последний день, два движения крест-накрест; тяжёлый день не переезжает, когда и так ровно', () => {
  const pos = [1, 3, 5], gap = (a: number, b: number) => { const d = Math.abs(pos[a] - pos[b]); return Math.min(d, 7 - d); };
  const all = () => true, none: undefined[] = [], pref = () => [];
  assert.deepEqual(evenLifts(3, 1, gap, all, all, none, none, pref), { H: [0], L: [2] }, 'одно движение: тяжёлый в первый день, лёгкий в последний');
  assert.deepEqual(evenLifts(3, 2, gap, all, all, none, none, pref), { H: [0, 2], L: [2, 0] }, 'два: первое тяжёлым в первый день, второе — в последний');
  assert.deepEqual(evenLifts(3, 2, gap, all, all, [1, 0], none, pref), { H: [0, 2], L: [2, 0] }, 'случай владельца: бицепс в первом дне, жим в среднем — оба переезжают, жим первым');
  assert.deepEqual(evenLifts(3, 2, gap, all, all, [2, 0], [0, 2], pref), { H: [2, 0], L: [0, 2] }, 'уже ровно — остаётся, как стоит');
  assert.deepEqual(evenLifts(3, 1, gap, all, all, [1], none, pref), { H: [0], L: [2] }, 'одно движение в среднем дне — переезжает');
  const p4 = [1, 2, 4, 5], gap4 = (a: number, b: number) => { const d = Math.abs(p4[a] - p4[b]); return Math.min(d, 7 - d); };
  const four = evenLifts(4, 2, gap4, all, all, [0, 1], none, pref)!;
  assert.deepEqual(four.H, [0, 1], 'четыре дня: тяжёлые дни остаются');
  assert.ok(four.H.every((h, i) => gap4(h, four.L[i]) === 3), 'четыре дня: у обоих 3 и 4 суток');
  assert.notEqual(four.L[0], four.L[1], 'два лёгких дня — не в одной тренировке');
  assert.deepEqual(evenLifts(3, 1, gap, d => d !== 0, all, [1], none, pref), { H: [2], L: [0] }, 'в дне с другим тяжёлым базовым тяжёлый не встаёт');
});

test('случай владельца: «Гибрид», жим лежа и бицепс, Вт, Чт, Сб, 2 ч — Вт тяжёлый жим и лёгкий бицепс, Сб тяжёлый бицепс и лёгкий жим, Чт — масса обоих', () => withDays(3, () => {
  const raw = profile([2, 4, 6]);
  /* и с нуля, и после «Массы» с руками в приоритете (так у владельца бицепс стоял во вторнике, а жим — в четверге) */
  for (const before of ['', 'm:arms', 'm:back', 'l:barbell_curl']) {
    const start = before ? accept(raw, draft(Core.mergeCfg(plain(raw)), before, 120)) : raw;
    const pr = draft(Core.mergeCfg(plain(start)), 'l:bench,barbell_curl', 120), at = before || 'с нуля';
    assert.deepEqual([dayOf(pr, 'bench'), dayOf(pr, 'bench_light'), dayOf(pr, 'barbell_curl'), dayOf(pr, 'barbell_curl_light')], [0, 2, 2, 0], at + ': ' + sig(pr.slots));
    assert.deepEqual(['bench', 'barbell_curl'].map(id => gapOf(pr, id)), [3, 3], at + ': по 3 и 4 суток');
    const mid = pr.slots[Core.SLOTS[1].id];
    assert.ok(!mid.some(e => ['base', 'light'].includes(Core.kindOf(pr.cfg, e.ex))), at + ': в четверг силовых дней нет — ' + sig(pr.slots));
    assert.equal(mid.filter(e => e.pin).length, 2, at + ': в четверг — упражнения на массу обоих движений');
    assert.ok(inTime(longest(pr), 120), at + ': дни во времени');
    /* жим стоял в дне 2 — переехал с заметкой; жима не было — встал в программу сразу в день 1, та же заметка «в программу» говорит почему */
    if (before) assert.ok(pr.notes.some(n => /^Жим лежа — (в программу )?в день 1$/.test(n.t) && /ровнее/.test(n.x || '')), at + ': заметка о переезде — ' + pr.notes.map(n => n.t).join(' | '));
    const again = draft(Core.mergeCfg(accept(start, pr)), 'l:bench,barbell_curl', 120);
    assert.equal(sig(again.slots), sig(pr.slots), at + ': сразу после «Принять» — та же');
  }
}));

test('два движения при трёх днях через день: у обоих 3 и 4 суток, «Сила» и «Гибрид», без времени и со временем; после «Принять» — та же', () => withDays(3, () => {
  const raw = profile([1, 3, 5]);
  for (const mode of ['s:bench,squat', 'l:squat,ohp', 's:deadlift,barbell_curl', 'l:pullup,bench']) for (const time of [0, 75]) {
    const pr = draft(Core.mergeCfg(plain(raw)), mode, time), ids = mode.slice(2).split(','), at = mode + ', ' + (time || 'без времени');
    assert.deepEqual(ids.map(id => gapOf(pr, id)), [3, 3], at + ': ' + sig(pr.slots));
    assert.equal(dayOf(pr, ids[0]), 0, at + ': первое движение — тяжёлым в первый день');
    const again = draft(Core.mergeCfg(accept(raw, pr)), mode, time);
    assert.equal(sig(again.slots), sig(pr.slots), at + ': сразу после «Принять» — та же');
  }
}));

test('одно движение «Гибрида», стоявшее в среднем дне, переезжает в первый; с нуля — как было: тяжёлый в первый день, лёгкий в последний', () => withDays(3, () => {
  const raw = profile([2, 4, 6]);
  const fresh = draft(Core.mergeCfg(plain(raw)), 'l:bench', 0);
  assert.deepEqual([dayOf(fresh, 'bench'), dayOf(fresh, 'bench_light')], [0, 2]);
  const start = accept(raw, draft(Core.mergeCfg(plain(raw)), 'm:arms', 0)), pr = draft(Core.mergeCfg(plain(start)), 'l:bench', 0);
  assert.deepEqual([dayOf(pr, 'bench'), dayOf(pr, 'bench_light'), gapOf(pr, 'bench')], [0, 2, 3], sig(pr.slots));
}));

test('четыре дня и дни подряд: тяжёлый и лёгкий день не в соседних днях, а при четырёх — по 3 и 4 суток', () => {
  for (const week of [[1, 2, 4, 5], [1, 3, 5, 6]]) withDays(4, () => {
    const raw = profile(week);
    for (const mode of ['l:bench,barbell_curl', 's:squat,ohp']) {
      const pr = draft(Core.mergeCfg(plain(raw)), mode, 0), ids = mode.slice(2).split(',');
      assert.deepEqual(ids.map(id => gapOf(pr, id)), [3, 3], week.join() + ' ' + mode + ': ' + sig(pr.slots));
    }
  });
  withDays(3, () => {
    const raw = profile([1, 2, 4]);   // Пн, Вт, Чт: Пн и Вт подряд — до правила одно движение шло лёгким в понедельник и тяжёлым во вторник
    for (const mode of ['l:bench,barbell_curl', 's:bench,squat']) {
      const pr = draft(Core.mergeCfg(plain(raw)), mode, 0), ids = mode.slice(2).split(',');
      assert.ok(ids.every(id => gapOf(pr, id) >= 2), mode + ': ' + sig(pr.slots));
    }
  });
});

test('с таблицей дней эталона правила нет', () => {
  assert.equal(Core.SLOTS.length, 3);
  const raw = withStarter(null) as Raw, cfg = Core.mergeCfg(plain(raw));
  const pr = Core.buildProgram([], cfg, { focus: 'bench', others: 'plain', prio: '', budget: 100 });
  assert.ok(!pr.notes.some(n => /ровнее/.test(n.x || '')));
});
