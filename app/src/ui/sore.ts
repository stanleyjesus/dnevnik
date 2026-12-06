/* «Что-то болит?» перед тренировкой (решение владельца, 6 декабря 2026; core/rules.ts, soreDrop; docs/03, раздел 35). В эталоне этого нет.
   Только с днями «День N». Вопрос стоит наверху окна, которое открывается после «Начать тренировку» (memo.ts), над памяткой: пилюли — мышцы,
   которые в сегодняшнем плане основные. Под пилюлями — какие упражнения уйдут. Окно закрыто («Понятно, начинаем» или Esc) — отмеченные мышцы
   уходят из тренировки вместе с упражнениями, где они основные: упражнение остаётся в записи «не делал» с пометкой sore, в карусели тренировки
   его нет (workout.ts), в «Журнале» — «болело». В следующий раз день идёт по плану от последнего раза, когда упражнение делали.
   Мышца болит долго (core/rules.ts, SORE, soreDue) — после «Завершить» дневник сам снижает ей объём в принятой программе (core/balance.ts, soreCut),
   и над «Обзором» одна строка: что и почему. Кнопки «Вернуть» нет (решение владельца: «пусть программа сама решает») */
import { C, h } from './dom.ts';
import { derive, S } from './state.ts';
import { saveCfg, touch } from './storage.ts';
import { D, render } from './render.ts';
import { warmStart } from './timer.ts';
import { appRules, isSore, soreDrop, soreDue, soreList } from '../core/rules.ts';
import { soreCut } from '../core/balance.ts';
import type { Workout } from '../core/types.ts';

/** Ушедшие упражнения словами: «присед, жим ногами» */
const names = (d: Workout, ix: number[]) => ix.map(i => C.exName(D.cfg, d.items[i].ex)).join(', ');

/** Вопрос «Что-то болит?» в окне перед тренировкой: el — блок (null — спрашивать нечего), done — применить отмеченное, когда окно закрыто */
export function soreAsk(): { el: HTMLElement | null; done: () => void } {
  const d = S.draft, none = { el: null, done: () => {} };
  if (!appRules() || !d || !d.open || d.sore) return none;
  const list = soreList(D.cfg, d.items);
  if (!list.length) return none;
  const on: string[] = [];
  const off = h('p', { class: 'sub', id: 'sore-off' });
  const paint = () => { const ix = soreDrop(D.cfg, d.items, on); off.textContent = ix.length ? 'Сегодня без: ' + names(d, ix) : 'Отметь мышцу — её упражнения сегодня уйдут.'; };
  const flip = (m: string, b: HTMLElement) => { const k = on.indexOf(m); if (k < 0) on.push(m); else on.splice(k, 1); b.setAttribute('aria-pressed', String(k < 0)); paint(); };
  const el = h('div', { class: 'sore', id: 'sore' }, h('h2', { id: 'sore-h' }, 'Что-то болит?'),
    h('div', { class: 'picks', role: 'group', 'aria-labelledby': 'sore-h' }, list.map(m => h('button', { type: 'button', class: 'btn sm', id: 'sore-' + m, 'aria-pressed': 'false', onclick: (e: MouseEvent) => flip(m, e.currentTarget as HTMLElement) }, C.MUSCLE[m].n))),
    off);
  paint();
  return { el, done: () => soreApply(d, C.MUSCLES.map(m => m.id).filter(m => on.includes(m))) };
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
  const done: SoreCut[] = [];
  for (const x of due) { const r = soreCut(dd.cfg, slots, x.m); if (r) { slots = r.slots; done.push(Object.assign({ from: r.from, to: r.to }, x)); } }
  if (!done.length) return;
  await saveCfg(raw => {
    const old = raw.program ? Object.assign({}, raw.program) : null, sore = Object.assign({}, old && old.sore);
    for (const x of done) sore[x.m] = d.date;
    raw.program = Object.assign({}, old || { name: 'Своя программа', focus: '', others: '', lean: true, made: D.today, prev: { goals: {} } }, { since: C.addDays(d.date, 1), slots: Object.assign({}, old ? old.slots : {}, slots), sore });
  });
  S.ui.soreCut = done;
}
type SoreCut = { m: string; n: number; of: number; from: number; to: number };
/** Строка над «Обзором» после тренировки: какой мышце и почему дневник снизил объём */
export function soreNote(): HTMLElement | null {
  const L = S.ui.soreCut;
  if (!appRules() || !L || !L.length || S.view !== 'overview') return null;
  return h('div', { class: 'banner', id: 'sore-cut' },
    L.map(x => h('p', null, C.MUSCLE[x.m].n + ' — «болит» на ' + x.n + ' из ' + x.of + ' тренировок за 3 недели. Дневник снизил объём: ' + C.fmt(x.from) + ' → ' + C.fmt(x.to) + ' подходов в неделю.')),
    h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn ghost sm', id: 'sore-ok', onclick: () => { S.ui.soreCut = null; render(true); } }, 'Понятно')));
}
export { isSore };
