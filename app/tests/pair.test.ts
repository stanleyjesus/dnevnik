/* Два движения цели «Силы» и «Гибрида» (просьба и выбор владельца 1 декабря 2026 «Второе движение»; docs/03, раздел 29; docs/04, раздел 3.3г).
   С днями «День N» под «Силой» и «Гибридом» вторым выбирается ещё одно движение из того же списка: у каждого свой тяжёлый и лёгкий день, как у тройки;
   в «Гибриде» у каждого ещё упражнение на массу. Под «Силой» мышцам обоих движений — в полтора раза больше, подсобка — ниже рабочей зоны.
   Встроенный справочник, профиль без записей — так программу собирает новичок в мастере; один случай — на примерных данных с планом после «Принять». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plain, readJson, noBack } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { withStarter, STARTER_GEAR } from '../src/core/starter.ts';
import { inTime, programRoles, targetIds } from '../src/core/rules.ts';
import { fitBudget } from '../src/ui/fit.ts';
import { fmtDur } from '../src/core/time.ts';
import { goalOf, liftOf, liftsOf, lostMode, modeBudget, pairOf } from '../src/ui/goal.ts';
import type { Cfg, ExDef, ProgramCfg, ProgSlots, Workout } from '../src/core/types.ts';

type Raw = { ex: Record<string, ExDef>; gear?: Record<string, { n: string; step: number }>; program?: ProgramCfg };
type Built = ReturnType<typeof Core.buildProgram>;
const SINCE = '2025-11-20';
function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const total = (pr: Built) => Core.SLOTS.reduce((a, sl) => a + pr.after.load[sl.id], 0);
const daysWith = (pr: Built, id: string) => Core.SLOTS.filter(sl => pr.slots[sl.id].some(e => e.ex === id)).map(sl => sl.id);
const titles = (pr: Built) => pr.notes.map(n => n.t);
const longest = (pr: Built) => Math.max(...Core.SLOTS.map(sl => Core.estMinutes(pr.cfg, pr.slots[sl.id])));
const sig = (S: ProgSlots) => Core.SLOTS.map(sl => S[sl.id].map(e => e.ex + (e.n ? '×' + e.n : '')).join(', ')).join(' | ');

/* сборка так, как её делает экран (ui/draft.ts): 's:A,B' — «Сила», 'l:A,B' — «Гибрид» с остальными базовыми «как подсобка»; с выбранным временем лимит
   недели — самый большой, при котором самая длинная тренировка укладывается, а после «Принять» — не выше принятого */
function draft(cfg: Cfg, focus: string, time: number) {
  const lifts = focus.slice(2).split(','), strength = focus.startsWith('s:'), mode = focus + (strength ? '' : '|plain');
  const budgets = [40, 50, 60, 70, 80, 90, 100, 110, 120].filter(v => v < cfg.caps.week).concat(cfg.caps.week);
  const build = (budget: number) => Core.buildProgram([], cfg, { focus: null, lifts, others: 'plain', prio: '', budget, strength, time });
  if (!time) return { pr: build(strength ? Math.min(80, cfg.caps.week) : cfg.caps.week), mode };
  const P = cfg.program, F = P && P.fit, held = F && F.time === time && F.mode === mode && F.days === Core.SLOTS.length ? budgets.filter(b => b <= +P!.budget!) : [];
  const memo: Record<number, Built> = {}, made = (b: number) => (memo[b] = memo[b] || build(b));
  const fit = fitBudget(held.length ? held : budgets, b => longest(made(b)), time);
  return { pr: made(fit.budget), mode };
}
/* так принимает экран (acceptProgram): новые упражнения со своим снарядом, отметки, дни, сила и два движения — в программе */
function accept(raw: Raw, pr: Built, time = 0, mode = ''): Raw {
  const r = plain(raw);
  for (const [id, def] of Object.entries(plain(pr.create))) if (!r.ex[id]) { const g = def.gear; if (g && STARTER_GEAR[g] && !(r.gear && r.gear[g])) { r.gear = r.gear || {}; r.gear[g] = plain(STARTER_GEAR[g]) as { n: string; step: number }; } r.ex[id] = def; }
  for (const [id, g] of Object.entries(pr.goals)) { if (!r.ex[id]) continue; if (g) r.ex[id].goal = g; else delete r.ex[id].goal; }
  const slots: ProgSlots = {}; for (const sl of Core.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const p: ProgramCfg = { name: pr.name, focus: pr.focus || '', others: pr.others || '', since: SINCE, made: SINCE, slots };
  if (+pr.budget!) p.budget = +pr.budget!;
  if (pr.strength) { p.strength = true; p.lean = true; }
  if (pr.lifts) p.lifts = pr.lifts.slice();
  if (time) p.fit = { time, rest: Core.mergeCfg(r).rest, mode, days: Core.SLOTS.length };
  if (pr.dropped.length) p.drop = pr.dropped.slice();
  r.program = p;
  return r;
}
/* общее: лимиты атлета, у каждого движения — тяжёлый день в одном дне и лёгкий в другом, по проценту идут только они, в тренировке одно тяжёлое базовое */
function pairShape(pr: Built, ids: string[], budget: number) {
  assert.ok(total(pr) <= budget + 0.01, 'подходов больше лимита недели: ' + total(pr));
  assert.deepEqual(Core.ruleBreaks(pr.cfg, pr.after), [], 'лимиты атлета нарушены');
  assert.deepEqual(pr.lifts, ids);
  for (const id of ids) {
    const h = daysWith(pr, id), l = daysWith(pr, id + '_light');
    assert.equal(h.length, 1, id + ': тяжёлый день не один — ' + h);
    assert.equal(l.length, 1, id + ': лёгкий день не один — ' + l);
    assert.notEqual(h[0], l[0], id + ': тяжёлый и лёгкий день в одной тренировке');
    assert.equal(pr.goals[id], 'auto', id + ': не по запасу');
  }
  for (const sl of Core.SLOTS) assert.ok(pr.slots[sl.id].filter(e => Core.kindOf(pr.cfg, e.ex) === 'base').length <= 1, sl.s + ': два тяжёлых базовых');
  const pct = Object.keys(pr.cfg.ex).filter(id => pr.cfg.ex[id].mode === 'cycle' && daysWith(pr, id).length);
  assert.deepEqual(pct.sort(), ids.slice().sort(), 'по проценту идёт не только цель');
}

test('«Сила» с двумя движениями: у каждого тяжёлый и лёгкий день, мышцам обоих — больше остальных, подсобка ниже рабочей зоны; 2, 3 и 4 дня', () => {
  const raw = noBack(withStarter(null)) as Raw;
  for (const days of [2, 3, 4]) withDays(days, () => {
    const cfg = Core.mergeCfg(plain(raw)), pr = Core.buildProgram([], cfg, { lifts: ['bench', 'squat'], strength: true, budget: 80 });
    pairShape(pr, ['bench', 'squat'], 80);
    assert.deepEqual([pr.name, pr.strength, pr.focus, pr.others], ['Сила: жим лежа и приседания со штангой', true, null, null]);
    assert.ok(titles(pr).includes('Сила: Жим лежа и Приседания со штангой — каждое два раза в неделю'), titles(pr).join(' | '));
    assert.ok(titles(pr).some(t => t.startsWith('Мышцы цели')), days + ' дн: мышцы цели не в приоритете — ' + titles(pr).join(' | '));
    /* упражнений на массу под «Силой» нет */
    assert.equal(Core.SLOTS.flatMap(sl => pr.slots[sl.id].filter(e => e.pin)).length, 0);
    /* основные мышцы движений получают примерно в полтора раза больше остальных; остальные — ниже рабочей зоны (кроме тех, что работают попутно) */
    const aim = ['chest', 'quads', 'glutes'], rest = Core.MUSCLES.map(m => m.id).filter(m => !cfg.ignore[m] && !aim.includes(m)).map(m => pr.after.pv[m]).sort((a, b) => a - b), mid = rest[rest.length >> 1];
    assert.ok(Math.min(...aim.map(m => pr.after.pv[m])) >= 1.4 * rest[0], days + ' дн: ' + JSON.stringify(pr.after.pv));
    assert.ok(mid < cfg.zones.opt, days + ' дн: подсобка в рабочей зоне — ' + JSON.stringify(pr.after.pv));
  });
});

test('«Гибрид» с двумя движениями: тяжёлый и лёгкий день каждого и упражнение на массу у каждого — в другой день, при двух днях — в лёгкий; порядок в дне — тяжёлый, потом лёгкий', () => {
  const raw = noBack(withStarter(null)) as Raw;
  for (const days of [2, 3, 4]) withDays(days, () => {
    const cfg = Core.mergeCfg(plain(raw)), pr = Core.buildProgram([], cfg, { lifts: ['ohp', 'pullup'], others: 'plain', budget: 100 });
    pairShape(pr, ['ohp', 'pullup'], 100);
    assert.deepEqual([pr.name, pr.strength, pr.others], ['Пауэрбилдинг: жим штанги стоя и подтягивания', false, 'plain']);
    assert.ok(titles(pr).includes('Гибрид: Жим штанги стоя и Подтягивания — каждое два раза в неделю'), titles(pr).join(' | '));
    const pins = Core.SLOTS.flatMap(sl => pr.slots[sl.id].filter(e => e.pin).map(e => ({ sl: sl.id, ex: e.ex })));
    assert.equal(pins.length, 2, days + ' дн: упражнений на массу не два — ' + JSON.stringify(pins));
    assert.notEqual(pins[0].ex, pins[1].ex, 'одно упражнение на массу обоим движениям');
    for (const id of ['ohp', 'pullup']) {
      const mains = Object.keys(cfg.ex[id].m).filter(m => cfg.ex[id].m[m] >= 1), mine = pins.find(p => mains.some(m => (pr.cfg.ex[p.ex].m[m] || 0) >= 1));
      assert.ok(mine, id + ': нет упражнения на массу на его мышцы');
      if (days === 2) assert.deepEqual([mine!.sl], daysWith(pr, id + '_light'), id + ': при двух днях масса — в лёгкий день');
      else assert.ok(!daysWith(pr, id).includes(mine!.sl) && !daysWith(pr, id + '_light').includes(mine!.sl), id + ': масса в день движения');
    }
    /* в дне с тяжёлым днём одного движения и лёгким другого первым — тяжёлый */
    for (const sl of Core.SLOTS) {
      const L = pr.slots[sl.id].map(e => e.ex), h = L.findIndex(x => x === 'ohp' || x === 'pullup'), l = L.findIndex(x => x === 'ohp_light' || x === 'pullup_light');
      if (h >= 0 && l >= 0) assert.deepEqual([h, l], [0, 1], sl.s + ': ' + L.join(', '));
    }
  });
});

test('числа дней у каждого движения свои: у изоляции — 3 × 6 и 3 × 8, у становой лёгкий 3 × 6 на 79%; так пишет заметка и так ставит план после «Принять»', () => {
  const raw = noBack(withStarter(null)) as Raw;
  withDays(3, () => {
    const pr = Core.buildProgram([], Core.mergeCfg(plain(raw)), { lifts: ['deadlift', 'barbell_curl'], strength: true, budget: 80 });
    pairShape(pr, ['deadlift', 'barbell_curl'], 80);
    const n = pr.notes.find(x => x.t.startsWith('Сила: Становая тяга и Бицепс с EZ-штангой стоя'))!;
    assert.ok(n.x!.startsWith('Становая тяга — тяжёлый день 3 × 4 на 83%, лёгкий 3 × 6 на 79%; Бицепс с EZ-штангой стоя — тяжёлый день 3 × 6 на 79%, лёгкий 3 × 8 на 75%.'), n.x!);   // лёгкий изоляции — 3 × 8 на 75% с 4 декабря 2026 (до него — 3 × 10 на 71%)
    assert.ok(n.x!.includes('прямых исследований «одно или два движения в приоритете» нет'), 'заметка не говорит, что данных мало');
    const acc = Core.mergeCfg(accept(raw, pr)), on = (id: string) => daysWith(pr, id)[0];
    const item = (id: string) => Core.plan([], acc, on(id), '2025-11-24').items.find(it => it.ex === id)!;
    assert.deepEqual(['deadlift', 'deadlift_light', 'barbell_curl', 'barbell_curl_light'].map(id => plain(item(id).cyc)), [{ pct: 83, reps: 4 }, { pct: 79, reps: 6 }, { pct: 79, reps: 6 }, { pct: 75, reps: 8 }]);
  });
});

test('после «Принять» план читает оба движения по запасу, остальные базовые — обычные упражнения; на примерных данных «Гибрид: жим лежа и подтягивания»', () => {
  const raw: Raw = noBack(readJson('data/config.json')), W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
  withDays(3, () => {
    const pr = Core.buildProgram(W, Core.mergeCfg(plain(raw)), { lifts: ['bench', 'pullup'], others: 'plain', budget: 100 });
    pairShape(pr, ['bench', 'pullup'], 100);
    const accRaw = accept(raw, pr), acc = Core.mergeCfg(accRaw);
    assert.deepEqual(programRoles(accRaw.program), { on: ['bench', 'pullup'], plain: true });
    assert.deepEqual(['bench', 'pullup', 'leg_press'].map(id => [acc.ex[id].mode === 'cycle', Core.goalOf(acc, id) || null]), [[true, 'auto'], [true, 'auto'], [false, null]]);
    /* тяжёлый день — top set + backoff, 1 × 4 на 86% и два легче (у жима шаг меньше 2.5% максимума, у подтягиваний — всегда; docs/03, раздел 25.3), лёгкий 3 × 6 на 79% (с 4 декабря 2026; до него — 3 × 8 на 75%) */
    const item = (id: string) => Core.plan(W, acc, daysWith(pr, id)[0], '2025-11-19').items.find(it => it.ex === id)!;
    assert.deepEqual(['bench', 'bench_light', 'pullup', 'pullup_light'].map(id => [item(id).sets.length, plain(item(id).cyc)]), [[3, { pct: 86, reps: 4 }], [3, { pct: 79, reps: 6 }], [3, { pct: 86, reps: 4 }], [3, { pct: 79, reps: 6 }]]);
    /* сразу после «Принять» — та же программа */
    assert.ok(Core.buildProgram(W, acc, { lifts: ['bench', 'pullup'], others: 'plain', budget: 100 }).same);
  });
});

test('числа на примерных данных, три дня: подходы по дням, мышцы движений и остальные, самая длинная тренировка — как в docs/04, раздел 3.3г', () => {
  const raw: Raw = noBack(readJson('data/config.json')), W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
  withDays(3, () => {
    const cfg = Core.mergeCfg(plain(raw)), tracked = Core.MUSCLES.filter(m => !cfg.ignore[m.id]).map(m => m.id);
    const rows = ([[['bench', 'squat'], true], [['deadlift', 'barbell_curl'], true], [['bench', 'pullup'], false], [['squat', 'deadlift'], false]] as [string[], boolean][]).map(([lifts, strength]) => {
      const pr = Core.buildProgram(W, cfg, { lifts, strength, others: 'plain', budget: strength ? 80 : 100 });
      pairShape(pr, lifts, strength ? 80 : 100);
      const aim = [...new Set(lifts.flatMap(id => Object.keys(pr.cfg.ex[id].m).filter(m => pr.cfg.ex[id].m[m] >= 1 && !cfg.ignore[m])))];
      const span = (ms: string[]) => { const v = ms.map(m => pr.after.pv[m] || 0); return Core.fmt(Math.min(...v), 1) + '–' + Core.fmt(Math.max(...v), 1); };
      return [pr.name, Core.SLOTS.map(sl => pr.after.load[sl.id]).join(' / '), span(aim), span(tracked.filter(m => !aim.includes(m))), fmtDur(longest(pr))];
    });
    /* с 3 декабря 2026 отдых в многосуставных на ноги и со штангой — 3 мин (выбор владельца; rules.ts, REST): без выбранного времени подходов в неделю
       столько же, тренировки на 5–10 минут длиннее (до того — 1 ч 45, 1 ч 45, 1 ч 50 и 1 ч 50 мин, у «Силы: становая и бицепс» — 22 / 27 / 26);
       с 8 декабря 2026 тяжёлый и лёгкий день — с ровными промежутками (rules.ts, evenLifts): до того 25 / 23 / 25, 24 / 24 / 27, 25 / 29 / 26
       и 26 / 25 / 26, у мышц «приседаний и становой» — 11–13 */
    assert.deepEqual(rows, [
      ['Сила: жим лежа и приседания со штангой', '23 / 25 / 25', '12–14', '8–10', '1 ч 50 мин'],
      ['Сила: становая тяга и бицепс с EZ-штангой стоя', '22 / 27 / 26', '12–14', '8–10', '1 ч 50 мин'],
      ['Пауэрбилдинг: жим лежа и подтягивания', '25 / 30 / 25', '10–12', '10–12', '2 ч'],
      ['Пауэрбилдинг: приседания со штангой и становая тяга', '25 / 29 / 26', '12–12', '10–12', '1 ч 55 мин']
    ]);
  });
});

test('сразу после «Принять» — та же программа с двумя движениями, с выбранным временем дни не длиннее его; перебор 672 сочетаний — везде та же', () => {
  /* [дней, цель, время]: перебор всех 28 пар восьми движений, «Сила» и «Гибрид», 2–4 дня, без времени, 1 ч 15 мин, 1 ч 45 мин и 2 ч 15 мин (1 декабря 2026) — здесь часть */
  const CASES: [number, string, number][] = [
    [2, 's:bench,squat', 0], [2, 'l:ohp,pullup', 75], [2, 's:deadlift,barbell_curl', 105], [3, 'l:bench,deadlift', 0], [3, 's:squat,ohp', 135],
    [3, 'l:leg_press,hip_thrust', 105], [4, 's:pullup,hip_thrust', 75], [4, 'l:bench,squat', 135], [4, 'l:barbell_curl,deadlift', 105]
  ];
  for (const [days, focus, time] of CASES) withDays(days, () => {
    const raw = noBack(withStarter(null)) as Raw, at = days + ' дн, ' + focus + ', ' + (time || 'без времени');
    const a = draft(Core.mergeCfg(plain(raw)), focus, time), b = draft(Core.mergeCfg(accept(raw, a.pr, time, a.mode)), focus, time);
    pairShape(a.pr, focus.slice(2).split(','), focus.startsWith('s:') ? 80 : 100);
    assert.ok(b.pr.same, at + ': после «Принять» другая программа\n' + sig(a.pr.slots) + '\n→ ' + sig(b.pr.slots));
    assert.equal(total(b.pr), total(a.pr), at);
    if (time) assert.ok(inTime(longest(a.pr), time), at + ': самая длинная тренировка ' + longest(a.pr).toFixed(1) + ' мин');
  });
});

test('выбор на экране: «s:A,B» и «l:A,B» — два движения только с днями «День N»; первое — то же, что раньше; убранное второе возвращает выбор к «Силе»', () => {
  withDays(3, () => {
    assert.deepEqual([pairOf('s:bench,squat'), pairOf('l:ohp,pullup'), pairOf('s:bench'), pairOf('p'), pairOf('m:pecs,delts')], [['bench', 'squat'], ['ohp', 'pullup'], null, null, null]);
    assert.deepEqual([liftOf('s:bench,squat'), liftsOf('l:ohp,pullup'), goalOf('s:bench,squat'), goalOf('l:ohp,pullup')], ['bench', ['ohp', 'pullup'], 'force', 'mix']);
    assert.equal(modeBudget('s:bench,squat', 100), 80, 'под «Силой» лимит 80, как у одного движения');
    const T = targetIds(Core.mergeCfg(noBack(withStarter(null)) as Raw));
    assert.deepEqual([lostMode('s:bench,squat', T), lostMode('s:bench,squat', T.filter(id => id !== 'squat'))], [false, true]);
  });
  /* с таблицей дней эталона второго движения нет: сборка его не читает */
  assert.equal(pairOf('s:bench,squat'), null);
  const cfg = Core.mergeCfg(noBack(readJson('data/config.json'))), W: Workout[] = Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
  const one = Core.buildProgram(W, cfg, { focus: 'bench', budget: 100 }), two = Core.buildProgram(W, cfg, { focus: 'bench', lifts: ['bench', 'pullup'], budget: 100 });
  assert.deepEqual([sig(two.slots), two.name, two.lifts], [sig(one.slots), one.name, null]);
});

test('движения, которые уже стояли в одном дне, расходятся: тяжёлые дни — в разных тренировках и тогда, когда ни одно базовое не убрано; тройка — так же', () => {
  /* ошибка, найденная владельцем 1 декабря 2026: после «Гибрида: бицепс со штангой стоя», где жим лежа шёл подсобкой в том же дне, «Гибрид: жим лежа
     и бицепс со штангой стоя» ставил оба тяжёлых дня в день 1 — бицепс первым, жим вторым. Разводила сборка их, только когда какое-то базовое уходило из программы */
  const raw = noBack(withStarter(null)) as Raw, heavy = (pr: Built) => Core.SLOTS.map(sl => pr.slots[sl.id].filter(e => Core.kindOf(pr.cfg, e.ex) === 'base').length);
  const FIRST: [string, Parameters<typeof Core.buildProgram>[2]][] = [['Гибрид: бицепс', { focus: 'barbell_curl', others: 'plain', budget: 100 }], ['Сила: бицепс', { focus: 'barbell_curl', strength: true, budget: 80 }], ['Гибрид: жим', { focus: 'bench', others: 'plain', budget: 100 }]];
  for (const days of [2, 3, 4]) withDays(days, () => {
    for (const [was, opts] of FIRST) {
      const r1 = accept(raw, Core.buildProgram([], Core.mergeCfg(plain(raw)), opts));
      if (days === 3 && was === 'Гибрид: бицепс') assert.deepEqual(['barbell_curl', 'bench'].map(id => Core.SLOTS.findIndex(sl => r1.program!.slots[sl.id].some(e => e.ex === id))), [0, 0], 'случай владельца: жим и бицепс — в дне 1');
      for (const focus of ['l:bench,barbell_curl', 's:bench,barbell_curl']) for (const time of [0, 105]) {
        const at = days + ' дн, после «' + was + '», ' + focus + ', ' + (time || 'без времени'), a = draft(Core.mergeCfg(plain(r1)), focus, time);
        pairShape(a.pr, ['bench', 'barbell_curl'], focus.startsWith('s:') ? 80 : 100);
        const b = draft(Core.mergeCfg(accept(r1, a.pr, time, a.mode)), focus, time);
        assert.ok(b.pr.same, at + ': после «Принять» другая программа\n' + sig(a.pr.slots) + '\n→ ' + sig(b.pr.slots));
        if (days === 3 && was === 'Гибрид: бицепс' && !time) assert.ok(a.pr.notes.some(n => /^Жим лежа — в день \d$/.test(n.t) && /в разных тренировках, а в дне 1 тяжёлым уже идёт Бицепс с EZ-штангой стоя/.test(n.x || '')), at + ': ' + titles(a.pr).join(' | '));
      }
      /* «Сила: пауэрлифтерская тройка» (от трёх дней): в каждом дне — одно тяжёлое */
      if (days < 3) continue;
      const t = Core.buildProgram([], Core.mergeCfg(plain(r1)), { triad: true, strength: true, budget: 80 });
      assert.deepEqual(t.triad, ['squat', 'bench', 'deadlift']);
      assert.ok(heavy(t).every(n => n <= 1), days + ' дн, после «' + was + '», тройка: тяжёлых по дням — ' + heavy(t).join(' / '));
      for (const id of t.triad!) assert.equal(daysWith(t, id).length, 1, id);
      const r2 = accept(r1, t); r2.program!.triad = t.triad!.slice();
      assert.ok(Core.buildProgram([], Core.mergeCfg(plain(r2)), { triad: true, strength: true, budget: 80 }).same, days + ' дн, после «' + was + '», тройка: после «Принять» другая программа');
    }
  });
});
