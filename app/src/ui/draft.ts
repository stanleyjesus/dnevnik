/* Черновик новой программы: выбор сценария, лимит недели по времени, сборка и правки вручную.
   Этот код стоял в vProgram (program.ts) и перенесён сюда без изменений: тот же черновик собирает онбординг (onboard.ts),
   и у вкладки «Программа» и у онбординга он один — S.ui.prog. В эталоне этого файла нет: в артефакте код живёт внутри vProgram. */
import { $, C } from './dom.ts';
import { S } from './state.ts';
import { toast } from './toast.ts';
import { D, render } from './render.ts';
import { progSig } from './program.ts';
import { lostMode, modeAfter, modeBudget, modeKey, othersOf, pairOf, setMode } from './goal.ts';
import { needGear } from './starter.ts';
import { fitBudget, timeOf } from './fit.ts';
import { appRules, BASE_SETS, PACE, prioPick, splitLinks, targetIds } from '../core/rules.ts';
import { balanceText, rebalance, shiftText } from '../core/balance.ts';
import type { Cfg, ProgSlots } from '../core/index.ts';
import type { Built, ProgEdit, RawCfg } from './types.ts';

/** Базовые, вокруг которых строятся «Сила» и «Гибрид»: с таблицей дней эталона — упражнения по волне из справочника,
    с днями «День N» — список целей (решение владельца, 24 ноября 2026, пункт 8) */
export function progLifts(cfg: Cfg) {
  const lifts = Object.keys(cfg.ex).filter(id => C.isCycle(cfg, id));   // пауэрбилдинг предлагается для любого базового справочника: если его нет в программе, сборка поставит его сама
  /* (в эталоне нет) с днями «День N» цель «Силы» и «Гибрида» — из своего списка (решение владельца, 24 ноября 2026, пункт 8): базовым её делает роль, а не справочник */
  if (appRules()) lifts.splice(0, lifts.length, ...targetIds(cfg));
  return lifts;
}

/** Режим сборки, с которого начинается черновик: тот, по которому собрана действующая программа; без программы — «Вручную», если дни пусты, иначе «Равномерно».
    Тот же начальный режим берёт мастер новой программы (onboard.ts) */
export function progFocus(P: Cfg['program'], lifts: string[], empty: boolean) {
  return P && P.strength && P.triad && P.triad.length && appRules() ? 'p' : P && P.lifts && P.lifts.length === 2 && appRules() && P.lifts.every(id => lifts.includes(id)) ? (P.strength ? 's:' : 'l:') + P.lifts.join(',') : P && P.strength && P.focus && lifts.includes(P.focus) ? 's:' + P.focus : P && P.strength && lifts.length ? 's' : P && P.focus && lifts.includes(P.focus) ? 'l:' + P.focus : P && P.prio && prioPick(C.PRIOS, P.prio) ? 'm:' + prioPick(C.PRIOS, P.prio) : empty ? 'manual' : 'even';   // (в эталоне нет) с днями «День N» — до двух отдельных групп: сборная группа принятой программы раскладывается (core/rules.ts, prioPick)
}

/** Черновик новой программы для того, что действует сейчас (cur; empty — в днях пусто), и обработчики правок в днях.
    awaySig — что стоит в днях вне недели: от него зависит, пересобирать ли черновик */
export function progDraft(cfg: Cfg, cur: ProgSlots, empty: boolean, lifts: string[], awaySig: string) {
  const P = cfg.program;
  const ui = S.ui;
  const budgets = [40, 50, 60, 70, 80, 90, 100, 110, 120].filter(v => v < cfg.caps.week).concat(cfg.caps.week);
  if (!ui.prog) ui.prog = { focus: progFocus(P, lifts, empty),
    others: othersOf(P), budget: P && +P.budget! > 0 && +P.budget! <= cfg.caps.week ? +P.budget! : cfg.caps.week, draft: null, key: '' };
  if (lostMode(ui.prog.focus, lifts)) setMode(ui.prog, modeAfter(ui.prog.focus, lifts), cfg.caps.week);   // выбранного базового больше нет в справочнике: в эталоне экран оставался в режиме, которого уже не собрать
  /* (в эталоне нет) группа в приоритете, все мышцы которой атлет отметил «Не тренировать», из выбора уходит; сборная группа — отдельными (core/rules.ts, prioPick) */
  if (appRules() && ui.prog.focus.startsWith('m:')) { const g = prioPick(C.PRIOS, ui.prog.focus.slice(2), cfg.ignore), f = g ? 'm:' + g : 'even'; if (f !== ui.prog.focus) ui.prog.focus = f; }
  const pair = pairOf(ui.prog.focus);                                  // (в эталоне нет) два движения «Силы» или «Гибрида» (выбор владельца, 1 декабря 2026)
  const st = ui.prog, manual = st.focus === 'manual', lift = st.focus.startsWith('l:') && !pair ? st.focus.slice(2) : null, prio = st.focus.startsWith('m:') ? st.focus.slice(2) : '';
  const strong = st.focus === 's';                                    // силовой режим: в эталоне его нет (решение владельца, 19 ноября 2026)
  const solo = st.focus.startsWith('s:') && !pair ? st.focus.slice(2) : null;  // сила в одном базовом: в эталоне нет (решение владельца, 19 ноября 2026)
  const triad = st.focus === 'p';                                      // «Сила: пауэрлифтерская тройка»: в эталоне нет (решение владельца, 24 ноября 2026)
  if (!budgets.includes(st.budget)) st.budget = cfg.caps.week;
  /* время на тренировку (в эталоне нет: решение владельца, 19 ноября 2026): лимит недели — самый большой из списка, при котором самая длинная
     тренировка укладывается в названное время. Сборки-примерки считаются по одной на лимит и помнятся, пока не изменилось то, от чего они зависят,
     в том числе темп атлета (core/pace.ts): с ним оценка времени другая */
  const time = manual ? 0 : timeOf(S.cfgRaw);
  /* (в эталоне нет) от времени зависит и число упражнений в дне (решение владельца, 23 ноября 2026): сборка получает его вместе с лимитом */
  const build = (budget: number) => C.buildProgram(D.W, cfg, { manual, focus: lift || solo, others: st.others, prio, budget, strength: strong || !!solo || triad || (!!pair && st.focus.startsWith('s:')), triad, time, drop: st.drop, lifts: pair || undefined });
  let fit = null as ReturnType<typeof fitBudget> | null;
  if (time) {
    const fkey = st.focus + '|' + st.others + '|' + progSig(cur) + '|' + PACE.k + '|' + lifts.map(id => C.goalOf(cfg, id) || '').join(',') + '|' + (P ? P.since : '') + '|' + JSON.stringify(cfg.ex) + '|' + cfg.caps.day + '/' + cfg.caps.week + '|' + Object.keys(cfg.ignore).sort().join(',') + '|' + cfg.rest + '|' + time + '|' + C.SLOTS.length + '|' + awaySig + (st.drop ? '|' + st.drop.join(',') : '');
    if (!st.fit || st.fit.key !== fkey) st.fit = { key: fkey, max: {} };
    const max = st.fit.max, longest = (b: number) => { if (max[b] == null) { const t = build(b); st.fit!.made = { b, t }; max[b] = Math.max(...C.SLOTS.map(sl => C.estMinutes(t.cfg, t.slots[sl.id], cfg.rest))); } return max[b]; };
    const F = P && P.fit, held = F && F.time === time && F.rest === cfg.rest && F.mode === modeKey(st) && F.days === C.SLOTS.length ? budgets.filter(b => b <= +P.budget!) : [];
    fit = fitBudget(held.length ? held : budgets, longest, time);
    st.budget = fit.budget;
  }
  /* (в эталоне нет) с днями «День N» списка «Подходов в неделю» нет (просьба владельца, 25 ноября 2026): без выбранного времени лимит — потолок методики,
     лимит профиля (100), а под «Силой» — 80, как с первого дня силового режима; с выбранным временем — по времени, как выше */
  else if (appRules()) st.budget = modeBudget(st.focus, cfg.caps.week);
  const key = st.focus + '|' + st.others + '|' + st.budget + '|' + progSig(cur) + '|' + PACE.k + '|' + lifts.map(id => C.goalOf(cfg, id) || '').join(',') + '|' + (P ? P.since : '') + '|' + Object.keys(cfg.ex).length + '|' + cfg.caps.day + '/' + cfg.caps.week + '|' + Object.keys(cfg.ignore).sort().join(',') + '|' + C.SLOTS.length + '|' + awaySig + (time ? '|' + time + '/' + cfg.rest : '') + (st.drop ? '|' + st.drop.join(',') : '');
  /* (в эталоне нет) черновик — та же сборка, что примерка по времени в этом показе, если лимит тот же: сборка с выбранным временем дольше (время заполняется подходами), и дважды её не считаем */
  const made = st.fit && st.fit.made; if (st.fit) delete st.fit.made;
  if (!st.draft || st.key !== key) { st.draft = made && made.b === st.budget ? made.t : build(st.budget); st.key = key; st.edited = false; st.name = null; st.swapAt = null; }
  const pr = st.draft, changed = !pr.same || progSig(pr.slots) !== progSig(pr.cur);
  const keepBalance = appRules() && !manual;                          // (в эталоне нет) замена у программы, которую собрал дневник, не меняет баланс мышц (balance.ts)
  const recount = () => { pr.after = C.progTally(pr.cfg, pr.slots); st.edited = true; render(true); };
  const edit: ProgEdit = {
    manual,
    sets: (slot, i, k) => { const e = pr.slots[slot][i]; e.n = Math.max(1, Math.min(6, e.n! + k)); e.chg = (e.chg || 0) + k; recount(); },
    drop: (slot, i) => { st.swapAt = null; pr.slots[slot].splice(i, 1); recount(); },
    up: (slot, i) => { st.swapAt = null; const L = pr.slots[slot]; L.splice(i - 1, 0, L.splice(i, 1)[0]); recount(); },
    add: (slot, id) => { if (!id || !pr.cfg.ex[id]) return; pr.slots[slot].push(C.isCycle(pr.cfg, id) ? { ex: id, isNew: true } : { ex: id, n: 3, isNew: true }); recount(); },
    /* the exercise in this place changes, its sets stay; going back to the first one clears the mark */
    swapAt: st.swapAt || null,
    swapOpen: (slot, i) => { st.swapAt = slot == null ? null : slot + ':' + i; render(true); if (slot != null) setTimeout(() => { const el = $('sw-' + slot + '-' + i + '-to'); if (el) el.focus(); }, 0); },
    swap: (slot, i, x) => {
      const e = pr.slots[slot][i], old = e.ex, first = e.was || old;
      if (!x || x.id === old) return;
      if (!pr.cfg.ex[x.id]) { if (!x.def) return; pr.create[x.id] = C.clone(x.def); pr.cfg.ex[x.id] = C.placed(pr.cfg, Object.assign({ n: x.id }, x.def)); }
      const was = keepBalance ? C.progTally(pr.cfg, pr.slots).pv : null;   // (в эталоне нет) объём мышц до замены: его дневник вернёт (balance.ts)
      e.ex = x.id; if (x.id === first) delete e.was; else e.was = first;
      /* (в эталоне нет) базовое на двойной прогрессии — без числа подходов: у него их BASE_SETS (rules.ts); вместо базового — столько же подходов */
      if (C.isCycle(pr.cfg, x.id)) delete e.n; else if (!(e.n! > 0)) e.n = BASE_SETS;
      st.swapAt = null;
      (pr.hand = pr.hand || []).push({ m: C.SLOT[slot].s, t: 'замена: ' + C.exName(pr.cfg, old) + ' → ' + C.exName(pr.cfg, x.id) });
      /* (в эталоне нет) замена не меняет баланс мышц (пункт 1 вопросов владельца, 28 ноября 2026): дневник возвращает мышцам объём до замены
         ходами кнопок «−» и «+» у мышцы; что вернуть не вышло — в сообщении и под заменой */
      let tail = '';
      if (was) {
        for (const sl of C.SLOTS) for (const x2 of pr.slots[sl.id]) delete x2.lack;
        const b = rebalance(pr.cfg, pr.slots, was, { slot, ex: x.id }, { z: cfg.zones, ignore: cfg.ignore, budget: st.budget, dayCap: cfg.caps.day, time, rest: D.cfg.rest, links: splitLinks(cfg, C.SLOTS, !lift && !solo && !triad && !strong, !!pair) }, (id, def) => { pr.create[id] = def; pr.cfg.ex[id] = C.placed(pr.cfg, Object.assign({ n: id }, def)); });
        for (const mv of b.moves) pr.hand.push(mv);
        tail = balanceText(b);
        const me = pr.slots[slot].find(y => y.ex === x.id);
        if (me && b.lack.length) me.lack = shiftText(b.lack.map(l => [l.m, l.d] as [string, number])) + ' — ' + b.lack[0].why;
      }
      toast(C.SLOT[slot].s + ': ' + C.exName(pr.cfg, old) + ' → ' + C.exName(pr.cfg, x.id) + tail);
      recount();
    }
  };
  /* силовой режим предлагается со своим лимитом недели: он меньше обычного, потому что подсобке в нём отведено меньше (setMode) */
  const pick = (f: string, o?: 'hold' | 'grow' | 'plain') => { setMode(st, f, cfg.caps.week); if (o) st.others = o; st.draft = null; render(true); };
  return { st, pr, edit, fit, time, budgets, manual, lift, prio, strong, solo, triad, pair, changed, recount, pick };
}

/** Что «Принять программу» пишет в настройку профиля (raw): упражнения из справочника, отметки целей, дни, режим и лимит программы.
    Код стоял в acceptProgram (program.ts) и вынесен без изменений: мастер (onboard.ts) принимает программу только на шаге «Программа готова»
    (просьба владельца, 1 декабря 2026), а шаги «Веса» и «Программа готова» до этого считают по копии настройки с этим черновиком */
export function putProgram(raw: RawCfg, pr: Built, name: string | null) {
  const lastDone = D.W.filter(w => !w.open).slice(-1)[0];
  const since = lastDone && lastDone.date >= D.today ? C.addDays(lastDone.date, 1) : D.today;
  const was = S.ui.prog ? S.ui.prog.daysWas : 0, mode = S.ui.prog ? modeKey(S.ui.prog) : '';
  for (const [id, def] of Object.entries(pr.create)) if (!raw.ex[id]) { if (def.gear) needGear(raw, def.gear); raw.ex[id] = def; }   // (в эталоне нет) цель из встроенного справочника приходит со своим снарядом: подтягивания
  const prev: Record<string, string> = {};
  for (const [id, g] of Object.entries(pr.goals)) { if (!raw.ex[id]) continue; prev[id] = raw.ex[id].goal || ''; if (g) raw.ex[id].goal = g; else delete raw.ex[id].goal; }
  const slots: ProgSlots = {};
  for (const sl of C.SLOTS) slots[sl.id] = pr.slots[sl.id].map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const old = raw.program ? Object.assign({}, raw.program) : null;
  if (old) delete old.prev;
  const keep = pr.manual && old;                                   // edited by hand: the priority and the defaults of the programme stay
  raw.program = { name: (name || pr.name).slice(0, 60), focus: keep ? old.focus || '' : pr.focus || '', others: keep ? old.others || '' : pr.others || '', since, made: D.today, slots, prev: old ? { goals: prev, program: old } : { goals: prev } };
  if (appRules()) raw.program.day1 = since;                       // (в эталоне нет) новая программа начинается с «Дня 1»: дни идут по порядку, атлет их не выбирает (просьба владельца, 2 декабря 2026; core/days.ts, nextDay)
  const prio = keep ? old.prio || '' : pr.prio || '', budget = keep ? +old.budget! || 0 : +pr.budget! || 0;
  if (prio) raw.program.prio = prio;
  if (budget) raw.program.budget = budget;
  if (pr.manual || (keep && old.lean)) raw.program.lean = true;   // built by hand: extra sets and new exercises are offered, not switched on
  if (keep ? old.strength : pr.strength) { raw.program.strength = true; raw.program.lean = true; }   // силовой режим: подсобка ниже рабочей зоны намеренно, поэтому добавки плана только предлагаются
  /* (в эталоне нет) «Сила: пауэрлифтерская тройка» (решение владельца, 24 ноября 2026, пункт 8): по проценту идут три движения, правка вручную их не меняет */
  const triad = keep ? old.triad : pr.triad;
  if (triad && triad.length) raw.program.triad = triad.slice();
  /* (в эталоне нет) два движения цели «Силы» или «Гибрида» (выбор владельца, 1 декабря 2026): по проценту идут оба */
  const two = keep ? old.lifts : pr.lifts;
  if (two && two.length) raw.program.lifts = two.slice();
  /* (в эталоне нет) число дней меняли перед принятием — «Вернуть прежнюю» вернёт и его; лимит недели, найденный по времени, программа держит,
     пока не изменилось то, по чему он найден: иначе сразу после «Принять» дневник предлагал бы уже другую программу с лимитом побольше */
  if (was && was !== C.SLOTS.length) raw.program.prev!.days = was;
  const time = timeOf(raw), fit = keep ? old.fit : time && !pr.manual ? { time, rest: D.cfg.rest, mode, days: C.SLOTS.length } : null;
  if (fit) raw.program.fit = fit;
  /* (в эталоне нет) базовые, которыми программа пожертвовала из-за числа дней: когда дней станет больше, сборка их вернёт. Правка вручную
     оставляет прежний список, кроме того, что атлет сам поставил в дни */
  const drop = keep ? (old.drop || []).filter(id => !C.SLOTS.some(sl => slots[sl.id].some(e => e.ex === id))) : pr.dropped;
  if (drop.length) raw.program.drop = drop.slice();
}
