/* «Обычная боль в мышцах» перед тренировкой (до 27 декабря 2026 — «Что-то болит?») (решение владельца, 6 декабря 2026; core/rules.ts, soreDrop; docs/03, раздел 35). В эталоне этого нет.
   С 27 декабря 2026 (просьба владельца) вопрос называется «Обычная боль в мышцах»: травма — отдельным вопросом над ним (injury.ts), и её мышцы здесь нет.
   Только с днями «День N». Вопрос стоит наверху окна, которое открывается после «Начать тренировку» (memo.ts), над памяткой: пилюли — мышцы,
   которые в сегодняшнем плане основные. Под пилюлями — какие упражнения уйдут. Окно закрыто («Понятно, начинаем» или Esc) — отмеченные мышцы
   уходят из тренировки вместе с упражнениями, где они основные: упражнение остаётся в записи «не делал» с пометкой sore, в карусели тренировки
   его нет (workout.ts), в «Журнале» — «болело». В следующий раз день идёт по плану от последнего раза, когда упражнение делали.
   Мышца болит долго (core/rules.ts, SORE, soreDue) — после «Завершить» дневник сам снижает ей объём в принятой программе (core/balance.ts, soreCut),
   молча: ни строки над «Обзором», ни «Вернуть» (решения владельца: «пусть программа сама решает», строку — «убери её») */
import { C, h } from './dom.ts';
import { derive, S } from './state.ts';
import { saveCfg, touch } from './storage.ts';
import { D, render } from './render.ts';
import { warmStart } from './timer.ts';
import { appRules, isSore, soreDrop, soreDue, soreList } from '../core/rules.ts';
import { soreCut } from '../core/balance.ts';
import { injPlanned } from './injury.ts';
import type { Workout } from '../core/types.ts';

/** Ушедшие упражнения словами: «присед, жим ногами» */
const names = (d: Workout, ix: number[]) => ix.map(i => C.exName(D.cfg, d.items[i].ex)).join(', ');

/** Вопрос об обычной боли в окне перед тренировкой: el — блок (null — спрашивать нечего), done — применить отмеченное, когда окно закрыто,
    paint — план изменился после ответа о травме (injury.ts), foot — «Кажется, травма» под ним */
export function soreAsk(foot?: HTMLElement | null): { el: HTMLElement | null; done: () => void; paint: () => void } {
  const d = S.draft, none = { el: null, done: () => {}, paint: () => {} };
  if (!appRules() || !d || !d.open || d.sore) return none;
  const { items, hurt } = injPlanned(d), list = soreList(D.cfg, items).filter(m => !hurt.includes(m));
  if (!list.length) return none;
  const on: string[] = [];
  const off = h('p', { class: 'sub', id: 'sore-off' });
  const paint = () => { const ix = soreDrop(D.cfg, d.items, on); off.textContent = ix.length ? 'Сегодня без: ' + names(d, ix) : 'Ноет после прошлой тренировки? Отметь мышцу — её упражнения сегодня уйдут.'; };
  const flip = (m: string, b: HTMLElement) => { const k = on.indexOf(m); if (k < 0) on.push(m); else on.splice(k, 1); b.setAttribute('aria-pressed', String(k < 0)); paint(); };
  const el = h('div', { class: 'sore', id: 'sore' }, h('h2', { id: 'sore-h' }, 'Обычная боль в мышцах'),
    h('div', { class: 'picks', role: 'group', 'aria-labelledby': 'sore-h' }, list.map(m => h('button', { type: 'button', class: 'btn sm', id: 'sore-' + m, 'aria-pressed': 'false', onclick: (e: MouseEvent) => flip(m, e.currentTarget as HTMLElement) }, C.MUSCLE[m].n))),
    off, foot);
  paint();
  return { el, paint, done: () => soreApply(d, C.MUSCLES.map(m => m.id).filter(m => on.includes(m))) };
}
/** Мышцы ms болят: их упражнения уходят из идущей тренировки d */
export function soreApply(d: Workout, ms: string[]) {
  if (!ms.length || S.draft !== d || !d.open) return;
  const ix = soreDrop(D.cfg, d.items, ms);
  if (!ix.length) return;
  for (const i of ix) { const it = d.items[i]; it.skip = true; it.sore = true; it.sets.forEach(s => { s.r = null; s.skip = true; }); }
  d.sore = ms;
  touch(); render(true);
  warmStart(d);                                                      // отсчёт разминки — до первого рабочего подхода упражнения, которое осталось первым
}
/** Метка у тренировки в «Журнале»: «болело: квадрицепс, ягодицы» */
export const soreTag = (w: Workout) => appRules() && w.sore && w.sore.length ? h('span', { class: 'tag' }, 'болело: ' + w.sore.map(m => (C.MUSCLE[m] ? C.MUSCLE[m].n : m).toLowerCase()).join(', ')) : null;
/** После «Завершить»: мышцы, отмеченные в тренировке d, которые болят долго, — объём ниже в принятой программе. Журнал в S.workouts — уже с d.
    Программа, если её не было, появляется под именем «Своя программа»; since — следующий день: день этой тренировки тоже идёт по программе.
    Прежняя программа в «Вернуть прежнюю» не попадает: снижение не отменяется */
export async function soreProgram(d: Workout) {
  if (!appRules() || !S.canWrite || !d.sore || !d.sore.length) return;
  const dd = derive(), due = soreDue(dd.W, dd.cfg, d.date, d.sore);
  if (!due.length) return;
  let slots = C.currentSlots(dd.W, dd.cfg);
  const done: string[] = [];
  for (const x of due) { const r = soreCut(dd.cfg, slots, x.m); if (r) { slots = r.slots; done.push(x.m); } }
  if (!done.length) return;
  await saveCfg(raw => {
    const old = raw.program ? Object.assign({}, raw.program) : null, sore = Object.assign({}, old && old.sore);
    for (const m of done) sore[m] = d.date;
    raw.program = Object.assign({}, old || { name: 'Своя программа', focus: '', others: '', lean: true, made: D.today, prev: { goals: {} } }, { since: C.addDays(d.date, 1), slots: Object.assign({}, old ? old.slots : {}, slots), sore });
  });
}
export { isSore };
