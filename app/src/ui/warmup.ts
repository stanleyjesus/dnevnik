/* Разминка перед упражнением в идущей тренировке (просьбы владельца, 25 ноября и 1 декабря 2026; docs/03, раздел 17). В эталоне этого нет.
   Сколько подходов — по типу упражнения и по тому, работала ли уже его основная мышца в этой тренировке (core/rules.ts, warmSets): так же считает оценка
   времени. Раскладка — доли первого рабочего веса (WARM_STEPS), вес вниз до шага снаряда.
   С 1 декабря 2026 разминка — не строка текста, а строки подходов над рабочими (просьба владельца: «встроить как обычный подход»): вместо номера «Р»,
   вес уже стоит, в поле повторов серым — сколько сделать, поля запаса нет. Строки только на экране (выбор владельца «Только на экране»): что вписано
   в них, помнится в памяти браузера, пока идёт эта тренировка (как отсчёт таймера, timer.ts), и переживает перезагрузку, но в запись тренировки,
   журнал, резервную копию и расчёты не попадает; отсчёт отдыха и «упражнение сделано» строки разминки не видят */
import { $, C, h, toInt, toNum } from './dom.ts';
import { S } from './state.ts';
import { D } from './render.ts';
import { freshFor, warmPlan, warmSets, withBody } from '../core/rules.ts';
import type { WarmSet } from '../core/rules.ts';
import type { Item, Workout } from '../core/index.ts';

/** Что вписано в строки разминки: key — чья тренировка (профиль, номер, старт); ex — по упражнению и номеру строки */
interface Warm { key: string; ex: Record<string, Record<number, { w?: number | null; r?: number | null }>> }
const KEY = 'td-warm', TIP = 'Разминочный подход: только на экране, в журнал и расчёты не идёт';
let M: Warm | null = null;

const keyOf = (d: Workout) => S.profile + '/' + d.id + '@' + (d.began || 0);
function mem(d: Workout): Warm {
  const k = keyOf(d);
  if (!M || M.key !== k) {
    M = { key: k, ex: {} };
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.key === k && v.ex && typeof v.ex === 'object') M = v; } catch { /* нет — так нет */ }
  }
  return M!;
}
function put(d: Workout, ex: string, k: number, f: 'w' | 'r', v: number | null) {
  const m = mem(d), row = ((m.ex[ex] ||= {})[k] ||= {});
  row[f] = v;
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* память браузера недоступна: вписанное живёт до перезагрузки */ }
}
/** Тренировка закончена или отменена: вписанное в строки разминки больше не нужно */
export function warmClear() { M = null; try { localStorage.removeItem(KEY); } catch { /* нечего убирать */ } }

/* раскладка разминки упражнения idx: сколько подходов — по порядку упражнений в тренировке, вес — от первого рабочего подхода */
function warmOf(d: Workout, it: Item, idx: number): WarmSet[] {
  const seen = new Set<string>(), mOf = (id: string) => (D.cfg.ex[id] || { m: {} }).m || {};
  for (const x of d.items.slice(0, idx)) if (!x.skip && x.sets.length) for (const [m, c] of Object.entries(mOf(x.ex))) if (c > 0) seen.add(m);
  const n = warmSets(D.cfg, it.ex, freshFor(mOf(it.ex), seen));
  return warmPlan(D.cfg, it.ex, n, it.sets.length ? it.sets[0].w : null, C.stepOf(D.W, D.cfg, it.ex));
}
/* вес строки по раскладке: доля рабочего веса; без рабочего веса — подсказка в поле («50%»), когда в вес входит тело — «легче» */
const planW = (p: WarmSet) => p.w != null ? C.fmt(p.w, 3) : '';
const planHint = (it: Item, p: WarmSet) => p.w != null ? '' : withBody(D.cfg, it.ex) ? 'легче' : p.pct + '%';

/** Строки разминки для таблицы подходов упражнения idx идущей тренировки d: столько, сколько разминочных подходов в раскладке */
export function warmRows(d: Workout, it: Item, idx: number): HTMLElement[] {
  const got = mem(d).ex[it.ex] || {};
  return warmOf(d, it, idx).map((p, k) => {
    const v = got[k] || {}, ownW = 'w' in v;
    return h('div', { class: 'set bare warm' }, h('span', { class: 'i', title: TIP }, 'Р'),
      h('input', { class: 'num', type: 'text', inputmode: 'decimal', id: 'ww-' + idx + '-' + k, 'aria-label': 'Вес, разминочный подход ' + (k + 1), placeholder: ownW ? '' : planHint(it, p),
        value: ownW ? (v.w == null ? '' : C.fmt(v.w, 3)) : planW(p), oninput: e => put(d, it.ex, k, 'w', toNum(e.target.value)) }),
      h('span', { class: 'x' }, '×'),
      h('input', { class: 'num', type: 'text', inputmode: 'numeric', id: 'wr-' + idx + '-' + k, 'aria-label': 'Повторы, разминочный подход ' + (k + 1), placeholder: String(p.r),
        value: v.r == null ? '' : v.r, oninput: e => put(d, it.ex, k, 'r', toInt(e.target.value)) }),
      h('span'));
  });
}
/** Сменился вес первого рабочего подхода: у строк разминки, где вес не вписан руками, — веса по новой раскладке */
export function warmPaint(d: Workout, it: Item, idx: number) {
  const got = mem(d).ex[it.ex] || {};
  warmOf(d, it, idx).forEach((p, k) => {
    const el = $('ww-' + idx + '-' + k) as HTMLInputElement | null;
    if (!el || (got[k] && 'w' in got[k])) return;
    el.value = planW(p); el.placeholder = planHint(it, p);
  });
}
