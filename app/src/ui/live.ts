/* Вес по ходу тренировки и подбор веса (просьба владельца, 28 ноября 2026; docs/03, раздел 25). В эталоне этого нет.
   Только с днями «День N», только в идущей тренировке и только у упражнения на двойной прогрессии: подход записан, а он вышел на нижней границе
   диапазона или ниже (или легче верха на 2 повтора и больше) — следующим подходам, где повторов ещё нет, дневник ставит вес по этому подходу
   (core/rules.ts, liveSets). Строки причины под подходами нет (просьба владельца, 3 декабря 2026): новый вес виден в полях следующих подходов.
   Вес, который атлет вписал руками, не трогается; подходы ниже без веса в плане берут его — в каком бы порядке атлет ни заполнял поля (6 декабря 2026).
   Что было в подходе до поправки, помнится, пока открыта страница: исправил повторы — веса пересчитываются от прежних. Вес 0 в плане подхода — «веса нет»:
   так пустой вес приходит из записи (core/rules.ts, liveBlank) */
import { $, C } from './dom.ts';
import { D } from './render.ts';
import { S } from './state.ts';
import { backEx, bandAt, barOf, cycleSets, liveSets, onBar, rirOf, topSets } from '../core/rules.ts';
import type { LiveJump } from '../core/rules.ts';
import type { Cfg, Item, SetRec } from '../core/index.ts';

/** Идёт тренировка недели разгрузки: вес тот же, по ходу тренировки он не меняется (решение владельца, 2 декабря 2026; core/rules.ts, DELOAD) */
const dlOn = () => !!S.draft && !!S.draft.dl;
/** Подходы, вес которых атлет вписал сам; вес подхода до поправки дневника */
const own = new WeakSet<SetRec>(), was = new WeakMap<SetRec, number | null>();
/** Атлет сам вписал вес подхода: дневник его больше не меняет */
export const ownWeight = (st: SetRec) => { own.add(st); was.delete(st); };
const calc = (it: Item, step: number, still: boolean, jumps?: LiveJump[]) => liveSets(it.sets, it.sets.map(s => { if (!was.has(s)) was.set(s, s.w == null || s.w === 0 ? null : s.w); return was.get(s)!; }), it.sets.map(s => own.has(s)), it.range!, rirOf(D.cfg, it.ex), step, barOf(D.cfg, it.ex), still, jumps);   // гриф снаряда — вес на «гриф + шаг × n» (core/rules.ts, SMALL_BAR); jumps — подходы при крупном шаге веса (core/rules.ts, jumpBand; 6 декабря 2026)
/** Серая подсказка в поле «Повторы» подхода j при его весе сейчас: при крупном шаге веса — свой диапазон подхода, «5–16» или «8–20»
    (просьба владельца, 6 декабря 2026; core/rules.ts, bandAt). «5–16» — только когда вес для атлета новый: ни один подход прошлого раза в этом дне
    и ни один записанный сегодня не взял на нём или тяжелее нижнюю границу (просьба владельца, 10 декабря 2026; core/rules.ts, seenAt) */
export const repsHint = (it: Item, j: number, step: number, jumps?: LiveJump[]) => { const x = jumps && jumps[j]; return bandAt(x, it.sets[j] ? it.sets[j].w : null, it.range!, rirOf(D.cfg, it.ex), step, x ? (x.all || []).concat(it.sets.filter((s, i) => i !== j && s.r != null)) : undefined).join('–'); };
const repaintHint = (it: Item, idx: number, j: number, step: number, jumps?: LiveJump[]) => { const el = $('r-' + idx + '-' + j) as HTMLInputElement | null; if (el) el.placeholder = repsHint(it, j, step, jumps); };
/** Атлет вписал вес подхода: подсказка повторов — по этому весу */
export const weightHint = (it: Item, idx: number, j: number, step: number, jumps?: LiveJump[]) => { if (jumps) repaintHint(it, idx, j, step, jumps); };
/** Подход записан или исправлен, или атлет вписал вес подхода: веса следующих подходов — без перерисовки страницы, чтобы поле ввода не теряло фокус.
    Подход без веса в плане берёт вес подхода выше — и когда вес вписан после повторов и запаса (ошибка, найдена владельцем 6 декабря 2026: второй подход
    оставался пустым). Гиперэкстензия — вес не меняется (1 декабря 2026): в её плане «без веса», 0; неделя разгрузки — без поправок по запасу,
    подход без веса в плане — вес подхода выше */
export function liveApply(it: Item, idx: number, step: number, jumps?: LiveJump[]) {
  if (!it.range || backEx(D.cfg, it.ex)) return;
  const r = calc(it, step, dlOn(), jumps);
  it.sets.forEach((s, j) => {
    if (s.r != null || own.has(s) || s.w === r.w[j]) return;
    s.w = r.w[j];
    const el = $('w-' + idx + '-' + j);
    if (el) el.value = s.w == null ? '' : C.fmt(s.w, 3);
  });
  if (jumps) it.sets.forEach((s, j) => { if (s.r == null) repaintHint(it, idx, j, step, jumps); });   // подсказка повторов — и по записанным подходам: вес, взятый на нижней границе, уже не новый (10 декабря 2026)
}
/** (18 декабря 2026) Атлет сменил шаг упражнения на тренировке (wkstep.ts): подходы без повторов, вес которых он не вписал сам, — к ближнему весу на сетке
    нового шага step (у снаряда с грифом — «гриф + шаг × n»); вес плана, от которого дневник считает вес по ходу, — тоже. Записанные подходы не меняются */
export function regrid(it: Item, step: number, cfg: Cfg) {
  const bar = barOf(cfg, it.ex), fit = (w: number | null) => w == null || !(w > 0) ? w : onBar(w, step, bar, 0);
  for (const s of it.sets) {
    if (s.r != null || own.has(s)) continue;
    s.w = fit(s.w);
    if (was.has(s)) was.set(s, fit(was.get(s)!));
    if (plan.has(s)) plan.set(s, fit(plan.get(s)!));
  }
}
/** Подсказка подбора веса у упражнения без веса */
export const PICK = 'Подбери вес: начни с лёгкого, делай по 3–5 повторов и каждый раз бери на шаг тяжелее. Когда вес пойдёт заметно медленнее — с него первый подход';

/* (в эталоне нет) День силовой роли: повторы по плану, не больше, запас — замер; от запаса вес следующих подходов идёт вверх или вниз
   (просьба владельца, 2 декабря 2026; core/rules.ts, cycleSets; docs/03, раздел 25.2). Строки под подходами нет (просьба владельца, 3 декабря 2026):
   новый вес виден в полях следующих подходов, вес следующего раза — в плане следующей тренировки. Веса обновляются без перерисовки страницы, чтобы
   поле ввода не теряло фокус; вес плана подхода помнится, пока открыта страница */
const plan = new WeakMap<SetRec, number | null>();
/** Веса дня силовой роли по ходу: aim — расчётный запас, step — шаг веса, down — по ходу только легче (поддержание).
    apply — подход записан или исправлен: веса следующих подходов (без перерисовки, поля `cw-<упражнение>-<подход>`);
    own — атлет вписал вес подхода: этот вес дневник больше не меняет, следующие подходы без повторов и без своего веса идут за ним */
export function cycLive(it: Item, aim: number, step: number, down = false) {
  const apply = () => {
    if (dlOn()) return;                                               // неделя разгрузки: вес по ходу не меняется (core/rules.ts, DELOAD)
    const r = cycleSets(it.sets, it.sets.map(s => { if (!plan.has(s)) plan.set(s, s.w == null ? null : s.w); return plan.get(s)!; }), it.cyc!.reps, aim, step, down, barOf(D.cfg, it.ex));
    it.sets.forEach((s, j) => {
      if (s.r != null || own.has(s) || s.w === r.w[j]) return;
      s.w = r.w[j];
      const f = $('cw-' + it.ex + '-' + j);
      if (f) f.value = s.w == null ? '' : C.fmt(s.w, 3);
    });
  };
  const mine = (i: number, v: number | null) => {
    it.sets.forEach((s, j) => { if (j === i) { own.add(s); plan.set(s, v); } else if (j > i && s.r == null && !own.has(s)) plan.set(s, v); });
    apply();
  };
  apply();
  return { apply, own: mine };
}

/* (в эталоне нет) Top set + backoff (просьба владельца, 2 декабря 2026; core/rules.ts, topSets; docs/03, раздел 25.3): после тяжёлого подхода —
   вес и повторы лёгких от него, между лёгкими — таблица по ходу. Строки под подходами нет (просьба владельца, 3 декабря 2026). Поля обновляются без
   перерисовки, как у cycLive. Вес тяжёлого подхода, вписанный руками, лёгкие пересчитывает; вес лёгкого — его и следующих лёгких дневник не меняет */
const typed = new WeakSet<SetRec>();
/** Веса top set + backoff: step — шаг веса, body — вес тела у подтягиваний (легче него лёгкие не бывают). apply — подход записан или исправлен:
    веса лёгких и серые повторы в их полях (`cw-` и `cr-<упражнение>-<подход>`); own — атлет вписал вес подхода */
export function topRows(it: Item, step: number, body: number | null) {
  const apply = () => {
    if (dlOn()) return;                                               // неделя разгрузки: вес тот же (core/rules.ts, DELOAD)
    const r = topSets(it.sets, it.sets.map(s => { if (!plan.has(s)) plan.set(s, s.w == null ? null : s.w); return plan.get(s)!; }), it.sets.map(s => typed.has(s)), step, body, barOf(D.cfg, it.ex));
    it.sets.forEach((s, j) => {
      const p = j ? $('cr-' + it.ex + '-' + j) : null;
      if (p) p.setAttribute('placeholder', 'до ' + r.reps);   // «до N» — больше плана не делают (просьба владельца, 3 декабря 2026)
      if (s.r != null || own.has(s) || s.w === r.w[j]) return;
      s.w = r.w[j];
      const f = $('cw-' + it.ex + '-' + j);
      if (f) f.value = s.w == null ? '' : C.fmt(s.w, 3);
    });
  };
  const mine = (i: number, v: number | null) => {
    it.sets.forEach((s, j) => { if (j === i) { own.add(s); plan.set(s, v); } else if (i && j > i && s.r == null && !own.has(s)) { plan.set(s, v); typed.add(s); } });
    apply();
  };
  apply();
  return { apply, own: mine };
}
