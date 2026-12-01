/* Вес по ходу тренировки и подбор веса (просьба владельца, 28 ноября 2026; docs/03, раздел 25). В эталоне этого нет.
   Только с днями «День N», только в идущей тренировке и только у упражнения на двойной прогрессии: подход записан, а он вышел на нижней границе
   диапазона или ниже (или легче верха на 2 повтора и больше) — следующим подходам, где повторов ещё нет, дневник ставит вес по этому подходу
   (core/rules.ts, liveSets) и пишет под подходами одну строку причины. Вес, который атлет вписал руками, не трогается.
   Что было в подходе до поправки, помнится, пока открыта страница: исправил повторы — веса пересчитываются от прежних */
import { $, C, h } from './dom.ts';
import { D } from './render.ts';
import { backEx, cycleLive, cycleSets, liveSets, rirOf } from '../core/rules.ts';
import type { Item, SetRec } from '../core/index.ts';

/** Подходы, вес которых атлет вписал сам; вес подхода до поправки дневника */
const own = new WeakSet<SetRec>(), was = new WeakMap<SetRec, number | null>();
/** Атлет сам вписал вес подхода: дневник его больше не меняет */
export const ownWeight = (st: SetRec) => { own.add(st); was.delete(st); };
const calc = (it: Item, step: number) => liveSets(it.sets, it.sets.map(s => { if (!was.has(s)) was.set(s, s.w == null ? null : s.w); return was.get(s)!; }), it.sets.map(s => own.has(s)), it.range!, rirOf(D.cfg, it.ex), step);
const say = (it: Item, why: { i: number; w: number; dir: number } | null) => {
  if (!why) return '';
  const s = it.sets[why.i];
  return (why.dir < 0 ? 'Дальше легче' : 'Дальше тяжелее') + ', ' + C.fmt(why.w) + ' кг: в подходе ' + (why.i + 1) + ' — ' + s.r + ' ' + C.plural(s.r!, ['повтор', 'повтора', 'повторов']) + (s.q != null ? ' с запасом ' + s.q : '');
};
/** Строка причины под подходами: при отрисовке карточки — по тому, что уже записано */
export function liveLine(it: Item, idx: number, step: number) {
  const t = it.range && !backEx(D.cfg, it.ex) ? say(it, calc(it, step).why) : '';   // гиперэкстензия для поясницы — вес не меняется (1 декабря 2026)
  return h('p', { class: 'sub live', id: 'live-' + idx, hidden: !t }, t);
}
/** Подход записан или исправлен: веса следующих подходов и строка причины — без перерисовки страницы, чтобы поле ввода не теряло фокус */
export function liveApply(it: Item, idx: number, step: number) {
  if (!it.range || backEx(D.cfg, it.ex)) return;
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

/* (в эталоне нет) День силовой роли — то же правило, что у двойной прогрессии: каждый подход — до запаса, повторов не больше заданных, вниз вес
   по ходу не идёт (вопросы и выбор владельца, 1 декабря 2026; core/rules.ts, cycleLive и cycleSets; docs/03, раздел 25.2). Подход заметно легче
   задуманного делает следующие тяжелее. Под подходами одна строка: подход ушёл ближе к отказу, чем задано, — следующий остановить раньше; вес стал
   тяжелее — почему; после последнего подхода тяжёлого дня — каким будет вес в следующий раз. Веса и строка обновляются без перерисовки страницы,
   чтобы поле ввода не теряло фокус; вес плана подхода помнится, пока открыта страница */
type Heavy = { r0: number } | null;
const plan = new WeakMap<SetRec, number | null>();
function cycSay(it: Item, aim: number, step: number, heavy: Heavy) {
  const n = it.cyc!.reps, x = cycleLive(it.sets, n, aim, step, heavy);
  if (!x) return '';
  if (x.kind === 'low') return (x.q === 0 ? 'В подходе ' + (x.i + 1) + ' отказ' : 'Запас ' + x.q + ' в подходе ' + (x.i + 1)) + ': следующий останови на запасе ' + aim + ', даже если повторов выйдет меньше';
  if (x.kind === 'up') return (x.q != null ? 'Запас ' + x.q : 'Повторов ' + it.sets[x.i].r) + ' в подходе ' + (x.i + 1) + ': вес лёгкий, дальше ' + C.fmt(x.w!) + ' кг';
  /* вес прибавлен по ходу — строка называет, с каким весом были подходы, которые решили */
  const H = x.next!, w = C.fmt(H.w) + ' кг', at = x.raised ? ' с ' + C.fmt(x.top) + ' кг' : '';
  const why = x.hard ? 'был подход до отказа' : (x.raised ? 'с ' + C.fmt(x.top) + ' кг ' : '') + 'уже первый подход короче ' + n;
  const same = x.raised ? 'В следующий раз — ' + w + ': ' : 'В следующий раз вес тот же: ';
  if (H.verdict === 'hold') return same + (x.closed ? 'в последнем подходе запас ' + x.rz : 'когда все подходы' + at + ' будут по ' + n + ', вес вырастет');
  if (H.verdict === 'down') return 'В следующий раз — ' + w + ': ' + why;
  if (H.verdict === 'back') return 'В следующий раз — ' + w + ' × ' + H.reps + ': ' + why;
  if (H.verdict === 'reps') return 'В следующий раз — ' + w + ' × ' + H.reps + ': шаг веса велик, сначала растут повторы';
  if (x.rz == null) return 'В следующий раз — ' + w + '. Отметь запас в последнем подходе: по нему дневник выбирает вес';
  return 'В следующий раз — ' + w + (H.steps > 1 ? ', плюс ' + H.steps + ' ' + C.plural(H.steps, ['шаг', 'шага', 'шагов']) : '') + ': все подходы' + at + ' по ' + n + ', в последнем запас ' + x.rz;
}
/** Строка дня силовой роли под подходами: aim — запас дня, step — шаг веса (0 — вес по ходу не меняется: поддержание), heavy — тяжёлый день.
    apply — подход записан или исправлен: веса следующих подходов (без перерисовки, поля `cw-<упражнение>-<подход>`) и строка;
    own — атлет вписал вес подхода: этот вес дневник больше не меняет, следующие подходы без повторов и без своего веса идут за ним */
export function cycLive(it: Item, aim: number, step: number, heavy: Heavy) {
  const el = h('p', { class: 'sub live', id: 'cyc-live-' + it.ex }, '');
  const apply = () => {
    const r = cycleSets(it.sets, it.sets.map(s => { if (!plan.has(s)) plan.set(s, s.w == null ? null : s.w); return plan.get(s)!; }), it.cyc!.reps, aim, step);
    it.sets.forEach((s, j) => {
      if (s.r != null || own.has(s) || s.w === r.w[j]) return;
      s.w = r.w[j];
      const f = $('cw-' + it.ex + '-' + j);
      if (f) f.value = s.w == null ? '' : C.fmt(s.w, 3);
    });
    const t = cycSay(it, aim, step, heavy); el.textContent = t; el.hidden = !t;
  };
  const mine = (i: number, v: number | null) => {
    it.sets.forEach((s, j) => { if (j === i) { own.add(s); plan.set(s, v); } else if (j > i && s.r == null && !own.has(s)) plan.set(s, v); });
    apply();
  };
  apply();
  return { el, apply, own: mine };
}
