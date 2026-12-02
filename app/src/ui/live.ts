/* Вес по ходу тренировки и подбор веса (просьба владельца, 28 ноября 2026; docs/03, раздел 25). В эталоне этого нет.
   Только с днями «День N», только в идущей тренировке и только у упражнения на двойной прогрессии: подход записан, а он вышел на нижней границе
   диапазона или ниже (или легче верха на 2 повтора и больше) — следующим подходам, где повторов ещё нет, дневник ставит вес по этому подходу
   (core/rules.ts, liveSets) и пишет под подходами одну строку причины. Вес, который атлет вписал руками, не трогается.
   Что было в подходе до поправки, помнится, пока открыта страница: исправил повторы — веса пересчитываются от прежних */
import { $, C, h } from './dom.ts';
import { D } from './render.ts';
import { S } from './state.ts';
import { backEx, barOf, cycleLive, cycleSets, liveSets, rirOf, TOP, topLive, topSets } from '../core/rules.ts';
import type { Item, SetRec } from '../core/index.ts';

/** Идёт тренировка недели разгрузки: вес тот же, по ходу тренировки он не меняется (решение владельца, 2 декабря 2026; core/rules.ts, DELOAD) */
const dlOn = () => !!S.draft && !!S.draft.dl;
/** Подходы, вес которых атлет вписал сам; вес подхода до поправки дневника */
const own = new WeakSet<SetRec>(), was = new WeakMap<SetRec, number | null>();
/** Атлет сам вписал вес подхода: дневник его больше не меняет */
export const ownWeight = (st: SetRec) => { own.add(st); was.delete(st); };
const calc = (it: Item, step: number) => liveSets(it.sets, it.sets.map(s => { if (!was.has(s)) was.set(s, s.w == null ? null : s.w); return was.get(s)!; }), it.sets.map(s => own.has(s)), it.range!, rirOf(D.cfg, it.ex), step, barOf(D.cfg, it.ex));   // гриф снаряда — вес на «гриф + шаг × n» (core/rules.ts, SMALL_BAR)
const say = (it: Item, why: { i: number; w: number; dir: number } | null) => {
  if (!why) return '';
  const s = it.sets[why.i];
  return (why.dir < 0 ? 'Дальше легче' : 'Дальше тяжелее') + ', ' + C.fmt(why.w) + ' кг: в подходе ' + (why.i + 1) + ' — ' + s.r + ' ' + C.plural(s.r!, ['повтор', 'повтора', 'повторов']) + (s.q != null ? ' с запасом ' + s.q : '');
};
/** Строка причины под подходами: при отрисовке карточки — по тому, что уже записано */
export function liveLine(it: Item, idx: number, step: number) {
  const t = it.range && !backEx(D.cfg, it.ex) && !dlOn() ? say(it, calc(it, step).why) : '';   // гиперэкстензия для поясницы — вес не меняется (1 декабря 2026); неделя разгрузки — тоже
  return h('p', { class: 'sub live', id: 'live-' + idx, hidden: !t }, t);
}
/** Подход записан или исправлен: веса следующих подходов и строка причины — без перерисовки страницы, чтобы поле ввода не теряло фокус */
export function liveApply(it: Item, idx: number, step: number) {
  if (!it.range || backEx(D.cfg, it.ex) || dlOn()) return;
  const r = calc(it, step);
  it.sets.forEach((s, j) => {
    if (s.r != null || own.has(s) || s.w === r.w[j]) return;
    s.w = r.w[j];
    const el = $('w-' + idx + '-' + j);
    if (el) el.value = s.w == null ? '' : C.fmt(s.w, 3);
  });
  const line = $('live-' + idx);
  if (line) { const t = say(it, r.why); line.textContent = t; line.hidden = !t; }
}
/** В тренировке есть упражнение без веса: его подбирают на месте (карточка «Подбери вес» в памятке) */
export const needPick = (items: Item[]) => items.some(it => !it.skip && it.sets.length > 0 && it.sets.every(s => s.w == null));
/** Подсказка подбора веса у упражнения без веса */
export const PICK = 'Подбери вес: начни с лёгкого, делай по 3–5 повторов и каждый раз бери на шаг тяжелее. Когда вес пойдёт заметно медленнее — с него первый подход';

/* (в эталоне нет) День силовой роли: повторы по плану, не больше, запас — замер; от запаса вес следующих подходов идёт вверх или вниз
   (просьба владельца, 2 декабря 2026; core/rules.ts, cycleLive и cycleSets; docs/03, раздел 25.2). Под подходами одна строка: вес следующих стал
   тяжелее или легче — почему; запас не отмечен — отметить; после последнего подхода тяжёлого и лёгкого дня — каким будет вес в следующий раз.
   Веса и строка обновляются без перерисовки страницы, чтобы поле ввода не теряло фокус; вес плана подхода помнится, пока открыта страница */
type Next = { r0: number | null } | null;
const plan = new WeakMap<SetRec, number | null>();
/** Что вышло в подходе, словами: «запас 4», «отказ», «3 из 4 повторов», «6 повторов» (запас не отмечен) */
const what = (s: SetRec, n: number) => s.r! < n ? s.r + ' из ' + n + ' ' + C.plural(n, ['повтора', 'повторов', 'повторов']) : s.q === 0 ? 'отказ' : s.q != null ? 'запас ' + s.q : s.r + ' ' + C.plural(s.r!, ['повтор', 'повтора', 'повторов']);
function cycSay(it: Item, aim: number, step: number, next: Next, down: boolean) {
  const n = it.cyc!.reps, x = cycleLive(it.sets, n, aim, step, next, down, barOf(D.cfg, it.ex)), ws = it.sets.filter(s => !s.warm && !s.skip);
  if (!x) return '';
  if (x.kind === 'mark') return 'Отметь запас в подходе ' + (x.i + 1) + ': от него вес следующего подхода';
  if (x.kind === 'up' || x.kind === 'down') return (x.kind === 'down' ? 'Дальше легче' : 'Дальше тяжелее') + ', ' + C.fmt(x.w!) + ' кг: в подходе ' + (x.i + 1) + ' — ' + what(ws[x.i], n);
  const H = x.next!, w = C.fmt(H.w) + ' кг', last = 'в последнем подходе ' + what(ws[x.i], n);
  if (H.verdict === 'reps') return 'В следующий раз — ' + w + ' × ' + H.reps + ': шаг веса велик, сначала растут повторы';
  if (H.verdict === 'back') return 'В следующий раз — ' + w + ' × ' + H.reps + ': ' + last;
  if (!H.marked) return 'В следующий раз — ' + w + '. Отметь запас в последнем подходе: по нему дневник выбирает вес';
  if (H.verdict === 'hold') return 'В следующий раз вес тот же, ' + w + ': ' + last;
  if (H.verdict === 'down') return 'В следующий раз — ' + w + ': ' + last;
  return 'В следующий раз — ' + w + (H.steps > 1 ? ', плюс ' + H.steps + ' ' + C.plural(H.steps, ['шаг', 'шага', 'шагов']) : '') + ': ' + last;
}
/** Строка дня силовой роли под подходами: aim — расчётный запас, step — шаг веса, next — считать вес следующего раза (r0 — обычные повторы
    тяжёлого дня, null — лёгкий день) или null (поддержание), down — по ходу только легче (поддержание).
    apply — подход записан или исправлен: веса следующих подходов (без перерисовки, поля `cw-<упражнение>-<подход>`) и строка;
    own — атлет вписал вес подхода: этот вес дневник больше не меняет, следующие подходы без повторов и без своего веса идут за ним */
export function cycLive(it: Item, aim: number, step: number, next: Next, down = false) {
  const el = h('p', { class: 'sub live', id: 'cyc-live-' + it.ex }, '');
  const apply = () => {
    if (dlOn()) { el.hidden = true; return; }                         // неделя разгрузки: вес по ходу и на следующий раз от этих подходов не меняется (core/rules.ts, DELOAD)
    const r = cycleSets(it.sets, it.sets.map(s => { if (!plan.has(s)) plan.set(s, s.w == null ? null : s.w); return plan.get(s)!; }), it.cyc!.reps, aim, step, down, barOf(D.cfg, it.ex));
    it.sets.forEach((s, j) => {
      if (s.r != null || own.has(s) || s.w === r.w[j]) return;
      s.w = r.w[j];
      const f = $('cw-' + it.ex + '-' + j);
      if (f) f.value = s.w == null ? '' : C.fmt(s.w, 3);
    });
    const t = cycSay(it, aim, step, next, down); el.textContent = t; el.hidden = !t;
  };
  const mine = (i: number, v: number | null) => {
    it.sets.forEach((s, j) => { if (j === i) { own.add(s); plan.set(s, v); } else if (j > i && s.r == null && !own.has(s)) plan.set(s, v); });
    apply();
  };
  apply();
  return { el, apply, own: mine };
}

/* (в эталоне нет) Top set + backoff (просьба владельца, 2 декабря 2026; core/rules.ts, topSets и topLive; docs/03, раздел 25.3): после тяжёлого подхода —
   вес и повторы лёгких от него, между лёгкими — таблица по ходу, после последнего подхода — вес тяжёлого подхода на следующий раз. Поля обновляются без
   перерисовки, как у cycLive. Вес тяжёлого подхода, вписанный руками, лёгкие пересчитывает; вес лёгкого — его и следующих лёгких дневник не меняет */
const typed = new WeakSet<SetRec>();
/** Что вышло в тяжёлом подходе, словами */
const heavyWhat = (s: SetRec) => 'в тяжёлом ' + (s.r! < TOP.reps ? s.r + ' из ' + TOP.reps + ' повторов' : s.q === 0 ? 'отказ' : s.q != null ? 'запас ' + s.q : 'запас не отмечен');
function topSay(it: Item, step: number, body: number | null) {
  const x = topLive(it.sets, step, body, barOf(D.cfg, it.ex));
  if (!x) return '';
  const t = it.sets[0];
  if (x.kind === 'back') return 'Лёгкие — ' + C.fmt(x.w!) + ' кг × ' + x.reps + (x.marked ? ': ' + heavyWhat(t) : '. Отметь запас в тяжёлом подходе: от него вес лёгких');
  if (x.kind === 'mark') return 'Отметь запас в подходе ' + (x.i + 1) + ': от него вес следующего подхода';
  if (x.kind === 'up' || x.kind === 'down') return (x.kind === 'down' ? 'Дальше легче' : 'Дальше тяжелее') + ', ' + C.fmt(x.w!) + ' кг: в подходе ' + (x.i + 1) + ' — ' + what(it.sets[x.i], x.reps);
  const H = x.next!, w = C.fmt(H.w) + ' кг';
  if (!H.marked) return 'В следующий раз тяжёлый — ' + w + '. Отметь запас в тяжёлом подходе: по нему дневник выбирает вес';
  if (H.verdict === 'hold') return 'В следующий раз тяжёлый тот же, ' + w + ': ' + heavyWhat(t);
  return 'В следующий раз тяжёлый — ' + w + (H.verdict === 'up' && H.steps > 1 ? ', плюс ' + H.steps + ' ' + C.plural(H.steps, ['шаг', 'шага', 'шагов']) : '') + ': ' + heavyWhat(t);
}
/** Строка и веса top set + backoff: step — шаг веса, body — вес тела у подтягиваний (легче него лёгкие не бывают). apply — подход записан или исправлен:
    веса лёгких и серые повторы в их полях (`cw-` и `cr-<упражнение>-<подход>`), строка; own — атлет вписал вес подхода */
export function topRows(it: Item, step: number, body: number | null) {
  const el = h('p', { class: 'sub live', id: 'cyc-live-' + it.ex }, '');
  const apply = () => {
    if (dlOn()) { el.hidden = true; return; }                         // неделя разгрузки: вес тот же (core/rules.ts, DELOAD)
    const r = topSets(it.sets, it.sets.map(s => { if (!plan.has(s)) plan.set(s, s.w == null ? null : s.w); return plan.get(s)!; }), it.sets.map(s => typed.has(s)), step, body, barOf(D.cfg, it.ex));
    it.sets.forEach((s, j) => {
      const p = j ? $('cr-' + it.ex + '-' + j) : null;
      if (p) p.setAttribute('placeholder', String(r.reps));
      if (s.r != null || own.has(s) || s.w === r.w[j]) return;
      s.w = r.w[j];
      const f = $('cw-' + it.ex + '-' + j);
      if (f) f.value = s.w == null ? '' : C.fmt(s.w, 3);
    });
    const t = topSay(it, step, body); el.textContent = t; el.hidden = !t;
  };
  const mine = (i: number, v: number | null) => {
    it.sets.forEach((s, j) => { if (j === i) { own.add(s); plan.set(s, v); } else if (i && j > i && s.r == null && !own.has(s)) { plan.set(s, v); typed.add(s); } });
    apply();
  };
  apply();
  return { el, apply, own: mine };
}
