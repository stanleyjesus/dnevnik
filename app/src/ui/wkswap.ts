/* Замена упражнения во время тренировки (просьба владельца, 29 ноября 2026). В эталоне этого нет.
   Что упражнение не подходит, часто выясняется только в зале: тренажёр занят или его нет, движение неудобно или больно. Поэтому с днями «День N»
   у упражнения в идущей тренировке есть «Заменить» — с теми же вариантами, что «Заменить» при сборке программы (core/program.ts, swapsFor: на те же
   мышцы, без стоп-упражнений, с красными пилюлями больных мест; упражнения по проценту и лёгкие дни не меняются). После выбора — вопрос:
   - «Только сегодня» (тренажёр занят): в следующий раз в этом дне снова прежнее упражнение, его прогрессия идёт от последнего раза, когда его делали,
     пропуском для «Не делал два раза» замена не считается (core/days.ts, planView);
   - «Заменить в программе» (упражнение не подходит совсем): после «Завершить» новое упражнение встаёт в этот день принятой программы на место
     прежнего, а у программы, которую собрал дневник, дневник сам возвращает мышцам недельный объём до замены — как после «Заменить» при сборке
     (core/balance.ts, rebalance). «Вернуть прежнюю» на «Программе» отменяет замену.
   Вес нового упражнения — из его истории или от известного веса и оценки по похожему (core/plan.ts, makeItem); если веса нет — «Подбери вес».
   Если в прежнем упражнении уже записаны подходы, они остаются ему, а новое получает оставшиеся; оставшиеся у прежнего помечаются «не делал».
   Подбор замены — правило сборки программы, новых правил методики здесь нет [Т] */
import { $, C, h } from './dom.ts';
import { S } from './state.ts';
import { saveCfg, touch } from './storage.ts';
import { D, render } from './render.ts';
import { carePills } from './builtday.ts';
import { wkNext } from './workcar.ts';
import { appRules, isInj, massProgram, splitLinks, swappable } from '../core/rules.ts';
import { hitBy, injActive } from '../core/injury.ts';
import { swapWeek } from '../core/balance.ts';
import { needGear } from '../core/starter.ts';
import type { Cfg, ExDef, Item, ProgSlots, Swap, Workout } from '../core/types.ts';

/* открытый список замен: тренировка, место упражнения в ней и выбранный вариант (тогда — вопрос «Только сегодня / в программе») */
let open: { id: string; idx: number; to: Swap | null } | null = null;
const isOpen = (d: Workout, idx: number) => !!open && open.id === d.id && open.idx === idx;
const done = (it: Item) => it.sets.some(s => s.r != null);

/** Варианты замены упражнения idx — как у «Заменить» при сборке программы; упражнения этого дня не предлагаются */
function altsOf(d: Workout, idx: number) {
  const it = d.items[idx];
  if (!appRules() || !d.open || !S.canWrite || it.skip || it.cyc || isInj(it) || !swappable(D.cfg, it.ex) || (it.of && done(it))) return null;   // замену, в которой уже записаны подходы, не меняют: можно добавить упражнение
  const a = C.swapsFor(D.cfg, it.ex, d.items.map(x => x.ex)), hurt = injActive(D.W, D.cfg, d.date);
  if (hurt.length) {                                                   // травма мышцы: вариант, который её задевает, не предлагается (core/injury.ts)
    const ok = (x: Swap) => { const cfg = x.def && !D.cfg.ex[x.id] ? Object.assign({}, D.cfg, { ex: Object.assign({}, D.cfg.ex, { [x.id]: x.def }) }) as Cfg : D.cfg; return !hurt.some(v => hitBy(cfg, x.id, v.m, v.x)); };
    a.same = a.same.filter(ok); a.near = a.near.filter(ok);
  }
  return a.same.length + a.near.length ? a : null;
}

/** Кнопка «Заменить» в шапке карточки упражнения */
export function swapBtn(d: Workout, it: Item, idx: number) {
  if (!altsOf(d, idx)) return null;
  const on = isOpen(d, idx);
  return h('button', { type: 'button', class: 'btn sm' + (on ? ' ghost' : ''), id: 'wsw-' + idx, 'aria-expanded': on ? 'true' : 'false', 'aria-label': (on ? 'Не заменять: ' : 'Заменить упражнение: ') + C.exName(D.cfg, it.ex),
    onclick: () => { open = on ? null : { id: d.id, idx, to: null }; render(true); if (!on) setTimeout(() => { const el = $('wsw-' + idx + '-0'); if (el) el.focus(); }, 0); } }, on ? 'Отмена' : 'Заменить');
}

/** Под шапкой карточки: список замен, вопрос «Только сегодня / в программе» или строка о замене, которая уже сделана */
export function swapPanel(d: Workout, it: Item, idx: number) {
  if (!appRules() || !d.open) return null;
  if (isOpen(d, idx)) { const a = altsOf(d, idx); if (a) return open!.to ? ask(d, idx, open!.to) : pick(d, idx, a); open = null; }
  return note(d, it, idx);
}

/* шаг 1: варианты — те же, что при сборке: сначала на те же мышцы, частично совпадающие — в свёрнутой строке (или сразу, когда других нет) */
function pick(d: Workout, idx: number, a: { same: Swap[]; near: Swap[] }) {
  let k = 0;
  const card = (x: Swap, sub: string) => h('button', { type: 'button', class: 'ex-card', id: 'wsw-' + idx + '-' + (k++), onclick: () => { open = { id: d.id, idx, to: x }; render(true); setTimeout(() => { const el = $('wsw-once'); if (el) el.focus(); }, 0); } },
    h('span', { class: 'nm' }, x.n, carePills(D.cfg, x.id, x.def)), sub ? h('span', { class: 'sub' }, sub) : null);
  const added = (x: Swap) => x.def ? 'добавится в справочник' : '';
  const near = (x: Swap) => card(x, ['мышцы совпадают частично: ' + x.main!.map(m => C.MUSCLE[m].n.toLowerCase()).join(', '), added(x)].filter(Boolean).join(' · '));
  return h('div', { class: 'stack wk-swap', id: 'wsw-list' },
    a.same.map(x => card(x, added(x))),
    !a.near.length ? null : a.same.length
      ? h('details', null, h('summary', { class: 'sub', style: 'cursor:pointer' }, 'Ещё похожие: ' + a.near.length), h('div', { class: 'stack', style: 'gap:6px;margin-top:6px' }, a.near.map(near)))
      : a.near.map(near));
}

/* шаг 2: только сегодня или в программе */
function ask(d: Workout, idx: number, x: Swap) {
  const P = D.cfg.program;
  return h('div', { class: 'stack wk-swap', id: 'wsw-ask' },
    h('p', null, 'Заменить на «', h('b', null, x.n), '»?'),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', id: 'wsw-once', onclick: () => swapTo(d, idx, x, true) }, 'Только сегодня'),
      h('button', { type: 'button', class: 'btn', id: 'wsw-prog', onclick: () => swapTo(d, idx, x, false) }, 'Заменить в программе')),
    h('p', { class: 'sub' }, 'В программе — со следующей тренировки этого дня' + (autoOf(P) ? ', объём мышц дневник выровняет сам.' : '.')),
    h('button', { type: 'button', class: 'btn ghost sm', id: 'wsw-back', onclick: () => { open = { id: d.id, idx, to: null }; render(true); } }, 'Другое упражнение'));
}

/* строка о замене: у нового — что оно заменило и как, с «Вернуть», пока в нём ничего не записано; у прежнего — куда ушли оставшиеся подходы */
function note(d: Workout, it: Item, idx: number) {
  if (it.of) {
    const back = !done(it) && S.canWrite ? h('button', { type: 'button', class: 'btn ghost sm', id: 'wsw-undo-' + idx, onclick: () => undo(d, idx) }, 'Вернуть') : null;
    return h('div', { class: 'row wk-swapped' }, h('span', { class: 'sub grow' }, 'Вместо «' + C.exName(D.cfg, it.of) + '» · ' + (it.once ? 'только сегодня' : 'в программе после «Завершить»')), back);
  }
  const to = d.items.find(x => x.of === it.ex);
  return to ? h('p', { class: 'sub wk-swapped' }, 'Остальные подходы — в «' + C.exName(D.cfg, to.ex) + '»') : null;
}

/** Заменить упражнение idx на x: только сегодня (once) или в программе. Записанные подходы остаются прежнему упражнению, новое получает оставшиеся */
export async function swapTo(d: Workout, idx: number, x: Swap, once: boolean) {
  const it = d.items[idx];
  open = null;
  if (!it || x.id === it.ex) { render(true); return; }
  if (!D.cfg.ex[x.id]) {                                               // упражнение встроенного списка: в справочник, как при сборке
    if (!x.def) return;
    const def = C.clone(x.def), ok = await saveCfg(raw => { if (!raw.ex[x.id]) { if (def.gear) needGear(raw, def.gear); raw.ex[x.id] = def; } });
    if (!ok || !D.cfg.ex[x.id]) { render(true); return; }
  }
  const orig = it.of || it.ex, part = done(it) && !it.of;
  const n = Math.max(1, it.sets.filter(s => !s.warm && (!part || s.r == null)).length);
  const nu = C.makeItem(D.W, D.cfg, x.id, d.slot!, d.date, n);
  if (x.id !== orig) { nu.of = orig; if (once) nu.once = true; }
  if (part) {                                                          // в прежнем уже есть подходы: они остаются ему, оставшиеся — «не делал»
    it.sets.forEach(s => { if (s.r == null && !s.warm) s.skip = true; });
    d.items.splice(idx + 1, 0, nu);
    wkNext(d, idx);
  } else d.items[idx] = nu;
  touch(); render(true);
}

/* «Вернуть»: замена, в которой ничего не записано, уступает место прежнему упражнению */
function undo(d: Workout, idx: number) {
  const it = d.items[idx], orig = it.of!;
  const was = d.items.find(y => y !== it && y.ex === orig);
  if (was) { was.sets.forEach(s => { delete s.skip; }); d.items.splice(idx, 1); }
  else d.items[idx] = C.makeItem(D.W, D.cfg, orig, d.slot!, d.date, Math.max(1, it.sets.filter(s => !s.warm).length));
  open = null;
  touch(); render(true);
}

/** Программу собрал дневник (онбординг и «Программа», кроме «Вручную»): после замены он выравнивает объём мышц. У «Вручную» и своей программы — lean */
const autoOf = (P: Cfg['program']) => !!P && (!P.lean || !!P.strength);

/** После «Завершить»: замены «в программе» — в принятую программу (её нет — появляется «Своя программа», как у «Не делал два раза»).
    Неделя — как она стоит после этой тренировки, в дне тренировки на месте прежнего упражнения — новое с тем же числом подходов; программа начинается
    со следующего дня, прежняя — в «Вернуть прежнюю» (keep — её уже поставила поправка «Не делал два раза» этой же тренировки).
    Возвращает сообщение для атлета или пустую строку */
export async function swapProgram(d: Workout, keep: boolean) {
  const fx = d.items.filter(it => it.of && !it.once && it.of !== it.ex && D.cfg.ex[it.ex]);
  if (!appRules() || !fx.length || !d.slot) return '';
  const slot = d.slot, P = D.cfg.program, cfg: Cfg = Object.assign({}, D.cfg, { ex: Object.assign({}, D.cfg.ex) });
  const W2 = C.sortW(S.workouts.filter(w => !w.old && w.id !== d.id).concat([d])), slots: ProgSlots = C.currentSlots(W2, cfg), create: Record<string, ExDef> = {};   // шаблон дня видит прежнее упражнение (days.ts, planView)
  const o = autoOf(P) ? { z: cfg.zones, ignore: cfg.ignore, budget: +P!.budget! > 0 ? +P!.budget! : cfg.caps.week, dayCap: cfg.caps.day, time: P!.fit ? P!.fit.time : 0, rest: D.cfg.rest, links: splitLinks(cfg, C.SLOTS, massProgram(P), !!(P && P.lifts && P.lifts.length)) } : null;   // (в эталоне нет) сплит четырёх дней «Массы» (rules.ts, splitLinks)
  const r = swapWeek(cfg, slots, slot, fx.map(it => ({ of: it.of!, ex: it.ex })), o, (id, def) => { create[id] = def; cfg.ex[id] = C.placed(cfg, Object.assign({ n: id }, def)); });
  if (!r.done.length) return '';
  const clean: ProgSlots = {};
  for (const sl of C.SLOTS) clean[sl.id] = (slots[sl.id] || []).map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex });
  const last = [d.date].concat(S.workouts.filter(w => !w.open && !w.old).map(w => w.date)).sort().pop()!, since = last >= D.today ? C.addDays(last, 1) : D.today;
  const ok = await saveCfg(raw => {
    for (const [id, def] of Object.entries(create)) if (!raw.ex[id]) { if (def.gear) needGear(raw, def.gear); raw.ex[id] = def; }
    const old = raw.program ? Object.assign({}, raw.program) : null, kept = keep && old ? old.prev : null;
    if (old) delete old.prev;
    raw.program = Object.assign({}, old || { name: 'Своя программа', focus: '', others: '', lean: true }, { since, made: D.today, slots: Object.assign({}, old ? old.slots : {}, clean), prev: kept || (old ? { goals: {}, program: old } : { goals: {} }) });
  });
  if (!ok) return '';
  return 'Программа поправлена: ' + r.done.map(x => C.SLOT[slot].n + ' — ' + C.exName(D.cfg, x.ex) + ' вместо «' + C.exName(D.cfg, x.of) + '»').join(', ') + r.tail;
}
