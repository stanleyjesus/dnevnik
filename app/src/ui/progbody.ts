/* Нагрузка мышц действующей программы на «Программе» с днями «День N» (просьба владельца, 3 декабря 2026: «добавь снизу или сверху карточки дней
   силуэт, который бы показывал, сколько подходов и на какие мышцы текущая программа»).
   Под днями «Действует сейчас» — та же фигура, что на «Мышцах» и на шаге «Программа готова» мастера (bodyart.ts): подходы в неделю,
   которые дают дни программы, — те же, что в шапках дней (core/program.ts, progTally). Мышца вне расчёта без подходов не закрашена и не подписана,
   как на «Обзоре» (1 декабря 2026). Нажатие на мышцу — её число, сколько из него силовые («сила N», 26 ноября 2026), и из каких упражнений
   каких дней оно сложилось. Расчёта здесь нет — только что показать. */
import { C, h } from './dom.ts';
import { render } from './render.ts';
import { zonePill } from './charts.ts';
import { bodyMap } from './bodymap.ts';
import type { Cfg, ProgSlots } from '../core/index.ts';
import type { ProgTally } from './types.ts';

/** выбранная мышца — пока открыта та же вкладка, как сторона карточки фигуры (flipmap.ts) */
const pick: { at: string; m: string | null } = { at: '', m: null };

/** из каких упражнений программы сложилась цифра мышцы: по дням, вклад каждого — тем же счётом, что у недели (progTally одного упражнения) */
function whereFrom(cfg: Cfg, cur: ProgSlots, m: string) {
  const rows: HTMLElement[] = [];
  for (const sl of C.SLOTS) for (const e of cur[sl.id] || []) {
    const c = ((cfg.ex[e.ex] || {}).m || {})[m] || 0;
    if (!c) continue;
    const v = C.progTally(cfg, { [sl.id]: [e] }).pv[m] || 0;
    if (v < 0.05) continue;
    rows.push(h('div', { class: 'plan-row' }, h('span', { class: 'n', text: C.exName(cfg, e.ex) }), h('span', { class: 'sub' }, sl.n + (c >= 1 ? '' : ', помогает')), h('b', null, C.fmt(v, 1))));
  }
  return rows.length ? h('div', { class: 'plan-list', id: 'prog-body-from', style: 'margin-top:6px' }, rows) : h('p', { class: 'sub', style: 'margin-top:4px' }, 'В программе на эту мышцу ничего нет.');
}

export function progBody(cfg: Cfg, cur: ProgSlots, t: ProgTally) {
  if (pick.at !== location.hash) { pick.at = location.hash; pick.m = null; }
  const z = cfg.zones, vals = t.pv, sel = pick.m && C.MUSCLE[pick.m] && (vals[pick.m] > 0 || !cfg.ignore[pick.m]) ? pick.m : null;
  let info = h('p', { class: 'sub' }, 'Нажми на мышцу, чтобы увидеть, из каких упражнений сложилась цифра.');
  if (sel) {
    const v = vals[sel] || 0, off = cfg.ignore[sel] && v < z.opt, split = C.splitText(v, (t.ps || {})[sel] || 0);
    info = h('div', { class: 'why' }, h('div', { class: 'row' }, h('b', { id: 'prog-body-sel' }, C.MUSCLE[sel].n + ': ' + C.nSets(+v.toFixed(1)) + ' в неделю' + (split ? ' (' + split + ')' : '')), off ? h('span', { class: 'pill' }, 'вне расчёта') : zonePill(v, z)),
      whereFrom(cfg, cur, sel));
  }
  return h('div', { id: 'prog-body', style: 'margin-top:14px' }, h('div', { class: 'eyebrow', style: 'margin-bottom:4px' }, 'Нагрузка мышц за неделю'),
    bodyMap(vals, { z, ignore: cfg.ignore, sel, pick: m => { pick.m = pick.m === m ? null : m; render(true); }, bare: true }),
    info);
}
