/* «Нагрузка на теле» на «Мышцах» с днями «День N»: «Среднее» и «Эта неделя» (просьба владельца, 2 декабря 2026). В эталоне этого нет:
   там второй режим — «По программе», недельный объём, который даёт программа. Здесь вместо него — то, что атлет уже сделал за текущую неделю:
   те же подходы, что в столбце текущей недели таблицы «Подходы на мышцу по неделям» (core/volume.ts, volume). Расчёта здесь нет — только что показать.
   Мышцы и в середине недели закрашены цветами зон, как «Среднее» (выбор владельца тем же днём, «Цветами зон сразу»): зона 10–20 — на всю неделю,
   поэтому в начале недели почти всё «ниже нормы». */
import { C, h } from './dom.ts';
import { S } from './state.ts';
import { D, render } from './render.ts';
import { zonePill } from './charts.ts';
import { bodyMap } from './bodymap.ts';
import type { WeekVol } from '../core/index.ts';

/** из каких упражнений сложилась цифра мышцы за неделю — так же, как под таблицей по неделям */
function whereFrom(v: WeekVol | undefined, m: string) {
  const d = v && v.detail[m] ? Object.values(v.detail[m]) : [];
  if (!d.length) return h('p', { class: 'sub', style: 'margin-top:4px' }, 'На этой неделе мышца ещё не работала.');
  return h('div', { class: 'plan-list', style: 'margin-top:6px' }, d.sort((a, b) => b.v - a.v).map(e => h('div', { class: 'plan-row' }, h('span', { class: 'n', text: C.exName(D.cfg, e.ex) }),
    h('span', { class: 'sub' }, C.nSets(+e.n.toFixed(2)) + (e.eff !== e.n ? ', в зачёт ' + C.fmt(e.eff, 1) + ' (запас от 3 повторов — за половину)' : '') + (e.c >= 1 ? ', основная мышца' : ' × ' + C.fmt(e.c, 2) + ', помогает') + ' = '), h('b', null, C.fmt(e.v, 1)))));
}

/** Текущая неделя: её объём по мышцам (столбец этой недели таблицы по неделям) и законченная ли она */
function thisWeek() {
  const cur = D.wi.weeks.find(w => w.current)!;
  return { cur, vw: D.vol[cur.no] as WeekVol | undefined, done: cur.complete && cur.count > 0 };
}
/** Подходы каждой мышцы за текущую неделю; мышца, которая ещё не работала, — 0 */
export function weekVals(): Record<string, number> {
  const { vw } = thisWeek();
  return Object.fromEntries(C.MUSCLES.map(m => [m.id, (vw && vw.m[m.id]) || 0]));
}
/** Подпись «Подходов за эту неделю: …»: сколько тренировок недели сделано; hasFact — есть ли уже среднее за полные недели */
export function weekNote(hasFact: boolean) {
  const { cur, done } = thisWeek(), n = C.SLOTS.length;
  const workouts = (k: number) => k + ' ' + C.plural(k, ['тренировка', 'тренировки', 'тренировок']);
  return 'Подходов за эту неделю: ' + (!cur.count ? 'тренировок ещё не было.' : done ? (cur.count > n ? workouts(cur.count) : 'все ' + workouts(cur.count)) + '.' : workouts(cur.count) + ' из ' + n + '.')
    + (done || !cur.count || hasFact ? '' : ' Среднее — после всех тренировок недели.');
}
/** Переключатель «Среднее / Эта неделя»: на «Мышцах» у фигуры (id bm-…) и на «Обзоре» у «Нагрузки по мышцам» (id ov-…, просьба владельца, 2 декабря 2026) */
export function bySeg(pre: string, label: string, by: 'fact' | 'week', set: (v: 'fact' | 'week') => void) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    h('button', { id: pre + '-fact', 'aria-pressed': String(by === 'fact'), onclick: () => { set('fact'); render(true); } }, 'Среднее'),
    h('button', { id: pre + '-week', 'aria-pressed': String(by === 'week'), onclick: () => { set('week'); render(true); } }, 'Эта неделя'));
}

export function bodyNow() {
  const ui = S.ui, z = D.cfg.zones, hasFact = D.wi.ref.length > 0, { vw } = thisWeek();
  const by = ui.bodyBy === 'week' || !hasFact ? 'week' : 'fact', vals = by === 'fact' ? D.avg : (vw ? vw.m : {}), sel = ui.bodySel && C.MUSCLE[ui.bodySel] ? ui.bodySel : null;
  const note = by === 'fact' ? 'Подходов в неделю: среднее за недели ' + D.wi.ref.map(w => w.no).join(', ') + '.' : weekNote(hasFact);
  let info = h('p', { class: 'sub' }, by === 'fact' ? 'Нажми на мышцу или подпись, чтобы увидеть оценку и что с ней делать.' : 'Нажми на мышцу или подпись, чтобы увидеть, из каких упражнений сложилась цифра.');
  if (sel && by === 'fact') {
    const v = vals[sel] || 0, k = C.zone(v, z), off = D.cfg.ignore[sel] && v < z.opt, split = C.splitText(v, (D.avgS || {})[sel] || 0);
    info = h('div', { class: 'why' }, h('div', { class: 'row' }, h('b', { id: 'bm-sel' }, C.MUSCLE[sel].n + ': ' + C.nSets(+v.toFixed(1)) + ' в неделю' + (split ? ' (' + split + ')' : '')), off ? h('span', { class: 'pill' }, 'вне расчёта') : zonePill(v, z)),
      h('div', { class: 'sub' }, off ? 'Мышца вне расчёта: дневник сам подходы ей не выделяет и не считает её пробелом.' : k === 'opt' ? 'В рабочей зоне ' + z.opt + '–' + z.high + '. Менять ничего не нужно.' : k === 'high' ? 'Выше ' + z.high + ' подходов отдача от каждого следующего мала. Если веса в этих упражнениях не растут, убери 2–4 подхода.' : 'До рабочей зоны не хватает ' + C.nSets(+(z.opt - v).toFixed(1)) + '. Что добавить: ' + C.FIX[sel] + '.'));
  } else if (sel) {
    const v = vals[sel] || 0, off = D.cfg.ignore[sel] && v < z.opt, split = C.splitText(v, ((vw && vw.s) || {})[sel] || 0);
    info = h('div', { class: 'why' }, h('div', { class: 'row' }, h('b', { id: 'bm-sel' }, C.MUSCLE[sel].n + ': ' + C.nSets(+v.toFixed(1)) + ' за эту неделю' + (split ? ' (' + split + ')' : '')), off ? h('span', { class: 'pill' }, 'вне расчёта') : zonePill(v, z)),
      whereFrom(vw, sel));
  }
  return h('section', { class: 'card' },
    h('div', { class: 'sec-h' }, h('div', null, h('h2', null, 'Нагрузка на теле'), h('p', { class: 'note' }, note)),
      hasFact ? bySeg('bm', 'Что показать на теле', by, v => { ui.bodyBy = v; }) : null),
    bodyMap(vals, { z, ignore: D.cfg.ignore, sel, pick: m => { ui.bodySel = ui.bodySel === m ? null : m; render(true); }, week: by === 'week' }),
    info);
}
