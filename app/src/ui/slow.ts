/* Подсказка «Тренировки идут дольше плана» (решение владельца, 1 декабря 2026; docs/03, раздел 20). В эталоне этого нет.
   До 1 декабря 2026 дневник в этом случае сам принимал программу короче (trim.ts, просьба владельца 25 ноября 2026). Владелец решил: программа сама
   не меняется — в тренировке таймеры разминки и отдыха (timer.ts), а когда тренировки по темпу атлета всё равно не влезают в выбранное время,
   после «Завершить» над «Обзором» одна подсказка: пересобрать программу — тот же мастер, что «Собрать новую программу» (onboard.ts), с той же целью
   и тем же временем; сборка считает время по темпу (core/pace.ts), и дни выходят короче, — или оставить как есть. «Оставить как есть» про эту программу
   больше не спрашивает (поле slowOff программы); у новой программы подсказка снова возможна. Программы «Вручную» и без выбранного времени не трогаются:
   сколько у атлета времени, дневник не знает. Правила — тренерские [Т]. */
import { C, h } from './dom.ts';
import { derive, S } from './state.ts';
import { saveCfg } from './storage.ts';
import { D, go, render } from './render.ts';
import { onbNew } from './onboard.ts';
import { timeOf } from './fit.ts';
import { appRules, shown } from '../core/rules.ts';
import type { Derived } from './types.ts';

/** Сколько тренировок со временем нужно, чтобы считать «систематически»: темп — медиана, одна долгая тренировка его не сдвигает */
export const SLOW = { n: 3 };
/** Пора ли подсказать: темп, выбранное время и самая длинная тренировка недели с темпом; null — не пора */
export function slowNeed(d: Derived = D) {
  if (!appRules() || !d) return null;
  const P = d.cfg.program, time = timeOf(S.cfgRaw);
  if (!P || !P.fit || P.slowOff || !time || P.fit.time !== time || P.fit.days !== C.SLOTS.length) return null;
  if (d.pace.n < SLOW.n || d.pace.k <= 1) return null;
  const cur = C.currentSlots(d.W, d.cfg), longest = Math.max(0, ...C.SLOTS.map(sl => C.estMinutes(d.cfg, cur[sl.id] || [])));
  return shown(longest) > time ? { time, longest, k: d.pace.k } : null;
}
/** После «Завершить»: тренировки по темпу не влезают — над «Обзором» подсказка. Журнал в S.workouts — уже с только что законченной тренировкой */
export function askSlow() { if (appRules() && S.canWrite && slowNeed(derive())) S.ui.slowAsk = true; }
/** Карточка над «Обзором» сразу после тренировки: пересобрать программу или оставить как есть */
export function slowAsk(): HTMLElement | null {
  if (!appRules() || !S.ui.slowAsk || S.view !== 'overview') return null;
  const need = slowNeed();
  if (!need) return null;
  return h('div', { class: 'banner', id: 'slow-ask' },
    h('p', null, 'Тренировки идут дольше плана: ×' + C.fmt(need.k, 2) + ' к расчёту, самая длинная — ≈ ' + C.fmtDur(need.longest) + ' вместо ' + C.fmtDur(need.time) + '. Пересобрать программу под твой темп?'),
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'btn primary sm', id: 'slow-new', onclick: () => { S.ui.slowAsk = false; onbNew(); go('program'); } }, 'Пересобрать'),
      h('button', { class: 'btn ghost sm', id: 'slow-keep', onclick: async () => { S.ui.slowAsk = false; await saveCfg(raw => { if (raw.program) raw.program.slowOff = true; }); render(true); } }, 'Оставить как есть')));
}
