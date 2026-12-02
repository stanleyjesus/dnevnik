/* Блок «Топ упражнения» на «Обзоре» (просьба владельца, 2 декабря 2026; что в нём стоит — fav.ts). В эталоне этого нет.
   Карточки показывают то же, что «Прогресс» и прежние «Базовые»: расчёта здесь нет */
import { C, h, icon, pill } from './dom.ts';
import { S } from './state.ts';
import { saveCfg } from './storage.ts';
import { D, go, render } from './render.ts';
import { spark } from './charts.ts';
import { statusPill } from './marks.ts';
import { goalTag } from './overview.ts';
import { SOON } from './later.ts';
import { FAV_MAX, favIds, favPool, progIds } from './fav.ts';
import { byPct } from '../core/rules.ts';
import type { ExStat } from '../core/index.ts';
import type { Kid } from './types.ts';

/** Записать выбор: с этого момента блок показывает его, а не базовые по умолчанию */
async function keep(ids: string[]) {
  await saveCfg(raw => { raw.fav = ids.slice(); });
  render(true);
}

/** Карточка упражнения с записями: у базового в силовой роли — как прежние «Базовые» (что дальше), у остальных — как на «Прогрессе» (статус) */
function body(s: ExStat): Kid[] {
  const name = C.exName(D.cfg, s.id), tag = goalTag(D.cfg, s.id);
  const nm = h('span', { class: 'nm' }, name, tag ? h('span', { class: 'tag accent', style: 'margin-left:6px' }, tag) : null);
  if (byPct(D.cfg, s.id)) {
    const p = C.planCycle(D.W, D.cfg, s.id, null);
    return [nm,
      h('div', { class: 'ln' }, h('div', null, h('div', { class: 'big' }, C.fmt(s.last.top.w) + ' × ' + s.last.top.r), h('div', { class: 'sub' }, C.fmtDate(s.last.date) + (s.last.item.cyc ? ' · ' + s.last.item.cyc.pct + '%' : ''))), spark(s.ss.map(x => x.metric))),
      h('div', { class: 'sub' }, 'Расчётный максимум ' + C.fmt(s.last.metric, 1) + ' кг · дальше ', h('b', null, C.fmt(p.w) + ' × ' + (p.scheme === 'dp' && p.range ? p.range[0] + '–' + p.range[1] : p.reps)), p.scheme === 'top' ? ' тяжёлый, лёгкие ' + C.fmt(p.back) + ' × ' + p.backReps : '', p.repeat ? ' (повтор недели)' : '')];
  }
  const st = s.active ? statusPill(s) : null;
  return [nm,
    h('div', { class: 'ln' }, h('div', null, h('div', { class: 'big' }, C.fmt(s.last.best.w) + ' × ' + s.last.best.r), h('div', { class: 'sub' }, C.fmtDate(s.last.date))), spark(s.ss.map(x => x.metric), s.active ? null : 'var(--deemph)')),
    h('div', { class: 'ln' }, h('span', { class: 'sub' }, 'Расчётный максимум ' + C.fmt(s.last.metric, 1) + ' кг'), st ? pill(st[0], st[1]) : h('span', { class: 'tag' }, 'не в программе'))];
}

/** Блок «Топ упражнения»; null — показывать нечего: ничего не выбрано и выбрать не из чего */
export function vFav() {
  /* тренировки прежнего дневника «Обзор» не видит (просьба владельца, 28 ноября 2026; state.ts, derive): карточки и список — по своему журналу */
  const stats = D.olds.size ? C.allStats(D.W, D.cfg) : D.stats;
  const prog = progIds(D.W, D.cfg), ids = favIds(S.cfgRaw, D.cfg, stats, prog), pool = favPool(D.cfg, stats, prog, ids);
  const canAdd = S.canWrite && pool.prog.length + pool.more.length > 0, free = canAdd ? Math.max(0, FAV_MAX - ids.length) : 0;
  if (!ids.length && !free) return null;
  const edit = !!S.ui.favEdit && ids.length > 0 && S.canWrite;
  const card = (id: string) => {
    const s = stats.find(x => x.id === id), name = C.exName(D.cfg, id);
    const kids: Kid[] = s ? body(s) : [h('span', { class: 'nm' }, name, goalTag(D.cfg, id) ? h('span', { class: 'tag accent', style: 'margin-left:6px' }, goalTag(D.cfg, id)) : null), h('div', { class: 'sub' }, 'Вес, расчётный максимум и график ' + SOON)];
    if (edit) return h('div', { class: 'ex-card fav-on' }, h('button', { type: 'button', class: 'fav-x', id: 'fav-off-' + id, 'aria-label': 'Убрать «' + name + '» из топа', title: 'Убрать', onclick: () => keep(ids.filter(x => x !== id)) }, icon('x')), kids);
    return s ? h('button', { class: 'ex-card', onclick: () => { S.ui.exSel = id; go('progress'); } }, kids) : h('div', { class: 'ex-card soon' }, kids);
  };
  const opt = (id: string) => h('option', { value: id, text: C.exName(D.cfg, id) });
  const add = (i: number) => h('label', { class: 'ex-card fav-add' }, h('span', { class: 'fav-plus', 'aria-hidden': 'true' }, icon('plus')), h('span', { class: 'nm' }, 'Добавь любимое упражнение'),
    h('select', { id: 'fav-add-' + i, 'aria-label': 'Добавь любимое упражнение', onchange: e => { const v = e.target.value; if (v) keep(ids.concat(v)); } },
      h('option', { value: '', selected: true, text: 'Выбери упражнение' }),
      pool.prog.length ? h('optgroup', { label: 'В программе' }, pool.prog.map(opt)) : null,
      pool.more.length ? h('optgroup', { label: pool.prog.length ? 'Ещё в журнале' : 'В журнале' }, pool.more.map(opt)) : null));
  return h('section', { id: 'fav' },
    h('div', { class: 'sec-h' }, h('h2', null, 'Топ упражнения'), ids.length && S.canWrite ? h('button', { type: 'button', class: 'btn ghost sm', id: 'fav-edit', 'aria-pressed': String(edit), onclick: () => { S.ui.favEdit = !edit; render(true); } }, edit ? 'Готово' : 'Изменить') : null),
    h('div', { class: 'grid3' }, ids.map(card), Array.from({ length: free }, (_, i) => add(i))));
}
