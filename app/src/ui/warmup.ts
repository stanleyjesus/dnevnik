/* Разминка перед упражнением в идущей тренировке (просьбы владельца, 25 ноября, 1 и 2 декабря 2026; docs/03, раздел 17). В эталоне этого нет.
   Сколько подходов — по типу упражнения и по тому, работала ли уже его основная мышца в этой тренировке (core/rules.ts, warmSets): так же считает оценка
   времени. Раскладка — доли первого рабочего веса (WARM_STEPS), вес вниз до шага снаряда.
   С 1 декабря 2026 разминка — не строка текста, а строки подходов над рабочими (просьба владельца: «встроить как обычный подход»): вместо номера «Р»,
   вес уже стоит. Строки только на экране (выбор владельца «Только на экране»): что вписано и отмечено в них, помнится в памяти браузера, пока идёт
   эта тренировка (как отсчёт таймера, timer.ts), и переживает перезагрузку, но в запись тренировки, журнал, резервную копию и расчёты не попадает;
   «упражнение сделано» строки разминки не видят.
   С 2 декабря 2026 (просьба владельца):
   - строки — только у упражнения, рабочий вес которого дневник знает до тренировки: из журнала (у лёгкого дня — и его базового), названный в «Упражнениях»
     или оценка по похожему (core/plan.ts, startOf). Вес нужно найти на этой тренировке — разминочных строк нет вовсе, и вписанный вес их не добавляет:
     подбор веса сам идёт от лёгкого к тяжёлому (live.ts, «Подбери вес»), а со следующей тренировки вес известен и строки есть. Вес первого подхода
     стёрт — строк нет, пока его не впишут;
   - повторы у разминки заданы раскладкой, поэтому вместо поля повторов — число и кружок с галкой: подход сделан;
   - отмеченный подход начинает отдых после него — ячейкой справа в его строке, как у рабочих подходов (timer.ts, warmRest): между разминочными подходами
     1 мин, после последнего перед рабочими 2 мин (выбор владельца; core/rules.ts, WARM) */
import { C, h, sv, toNum } from './dom.ts';
import { S } from './state.ts';
import { D } from './render.ts';
import { timerPaint, warmRest } from './timer.ts';
import { freshFor, warmPlan, warmSets, withBody } from '../core/rules.ts';
import type { WarmSet } from '../core/rules.ts';
import type { Item, Workout } from '../core/index.ts';

/** Что вписано и отмечено в строках разминки: key — чья тренировка (профиль, номер, старт); ex — по упражнению и доле рабочего веса строки
    (доля, а не номер строки: при другом рабочем весе подходы с одинаковым весом сливаются, и номера сдвигаются) */
interface Warm { key: string; ex: Record<string, Record<number, { w?: number | null; ok?: boolean }>> }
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
function put(d: Workout, ex: string, pct: number, f: 'w' | 'ok', v: number | boolean | null) {
  const m = mem(d), row = ((m.ex[ex] ||= {})[pct] ||= {});
  if (f === 'ok') { if (v) row.ok = true; else delete row.ok; } else row.w = v as number | null;
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* память браузера недоступна: вписанное живёт до перезагрузки */ }
}
/** Тренировка закончена или отменена: вписанное в строки разминки больше не нужно */
export function warmClear() { M = null; try { localStorage.removeItem(KEY); } catch { /* нечего убирать */ } }

/* рабочий вес — вес первого подхода; 0 и пусто — веса нет */
const workW = (it: Item) => it.sets.length && it.sets[0].w != null && it.sets[0].w > 0 ? it.sets[0].w : null;
/* рабочий вес упражнения известен до тренировки: есть законченная тренировка с его весом (у лёгкого дня — и с весом его базового), названный вес или оценка */
function knownW(id: string) {
  const e = D.cfg.ex[id], ids = C.isLight(D.cfg, id) && e && e.of ? [id, e.of] : [id];
  return D.W.some(w => !w.open && w.items.some(x => ids.includes(x.ex) && !x.skip && x.sets.some(s => s.w != null && s.w > 0 && s.r != null && !s.warm))) || !!C.startOf(D.W, D.cfg, id);
}
/* раскладка разминки упражнения idx: сколько подходов — по порядку упражнений в тренировке, вес — от первого рабочего подхода;
   вес не известен до тренировки или стёрт — пусто */
function warmOf(d: Workout, it: Item, idx: number): WarmSet[] {
  const w = workW(it);
  if (w == null || !knownW(it.ex)) return [];
  const seen = new Set<string>(), mOf = (id: string) => (D.cfg.ex[id] || { m: {} }).m || {};
  for (const x of d.items.slice(0, idx)) if (!x.skip && x.sets.length) for (const [m, c] of Object.entries(mOf(x.ex))) if (c > 0) seen.add(m);
  const n = warmSets(D.cfg, it.ex, freshFor(mOf(it.ex), seen));
  return warmPlan(D.cfg, it.ex, n, w, C.stepOf(D.W, D.cfg, it.ex));
}
/* вес строки по раскладке; когда в вес входит тело (подтягивания, брусья) — подсказка «легче» в пустом поле */
const planW = (p: WarmSet) => p.w != null ? C.fmt(p.w, 3) : '';
const planHint = (it: Item, p: WarmSet) => p.w != null ? '' : withBody(D.cfg, it.ex) ? 'легче' : p.pct + '%';
/* галка в кружке */
const tick = () => sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M6.5 12.5l3.6 3.6 7.4-7.6', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

/** Строки разминки для таблицы подходов упражнения idx идущей тренировки d: столько, сколько разминочных подходов в раскладке; вес не известен до тренировки — ни одной */
export function warmRows(d: Workout, it: Item, idx: number): HTMLElement[] {
  const got = mem(d).ex[it.ex] || {};
  const plan = warmOf(d, it, idx);
  return plan.map((p, k) => {
    const v = got[p.pct] || {}, ownW = 'w' in v, done = !!v.ok;
    const row = h('div', { class: done ? 'set bare warm done' : 'set bare warm' }, h('span', { class: 'i', title: TIP }, 'Р'),
      h('input', { class: 'num', type: 'text', inputmode: 'decimal', id: 'ww-' + idx + '-' + k, 'aria-label': 'Вес, разминочный подход ' + (k + 1), placeholder: ownW ? '' : planHint(it, p),
        value: ownW ? (v.w == null ? '' : C.fmt(v.w, 3)) : planW(p), oninput: e => put(d, it.ex, p.pct, 'w', toNum(e.target.value)) }),
      h('span', { class: 'x' }, '×'),
      h('span', { class: 'warm-r', id: 'wr-' + idx + '-' + k, title: 'Повторы разминочного подхода заданы' }, String(p.r)));
    const ok = h('button', { type: 'button', class: 'warm-ok', id: 'wo-' + idx + '-' + k, 'aria-pressed': String(done), 'aria-label': 'Разминочный подход ' + (k + 1) + ' сделан', title: 'Сделал — отсчёт отдыха' },
      tick());
    ok.onclick = () => {
      const was = (mem(d).ex[it.ex] || {})[p.pct], on = !(was && was.ok);
      put(d, it.ex, p.pct, 'ok', on);
      ok.setAttribute('aria-pressed', String(on));
      row.classList.toggle('done', on);
      warmRest(d, idx, p.pct, on, k === plan.length - 1);
    };
    row.appendChild(ok);
    row.appendChild(h('span', { class: 'rest-c', id: 'rt-' + idx + '-w' + p.pct, hidden: true }));   // отдых после разминочного подхода (timer.ts)
    return row;
  });
}
/** Сменился вес первого рабочего подхода (el — его поле): строки разминки заново — у строк, где вес не вписан руками, веса по новой раскладке, пропали,
    когда вес стёрт, и вернулись, когда вписан снова; отметки и вписанное — на месте */
export function warmPaint(d: Workout, it: Item, idx: number, el: Element) {
  const box = el.closest('.sets');
  if (!box) return;
  box.querySelectorAll(':scope > .set.warm').forEach(r => r.remove());
  const head = box.querySelector(':scope > .set.head'), at = head ? head.nextSibling : box.firstChild;
  for (const r of warmRows(d, it, idx)) box.insertBefore(r, at);
  timerPaint();
}
