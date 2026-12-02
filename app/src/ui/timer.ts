/* Таймеры идущей тренировки (решение владельца, 1 декабря 2026; docs/03, раздел 20). В эталоне этого нет.
   Раньше дневник сам сокращал программу, когда тренировки шли дольше расчёта. Владелец решил лечить причину, а не следствие: тренировка
   расходится с прогнозом в основном из-за отдыха, поэтому вместо автоматики — таймеры. Только с днями «День N» и только в идущей тренировке:
   - после «Начать тренировку» — отсчёт разминки: общая разминка, снаряд и разминочные подходы первого упражнения (core/pace.ts, warmUpSec);
   - после записанного подхода — отсчёт отдыха этого упражнения (restSec); после последнего подхода тренировки отсчёта нет.
     С 2 декабря 2026 (просьба и выбор владельца) — и после разминочного подхода «Р», отмеченного галкой, ячейкой в его строке (warmup.ts, warmRest):
     между разминочными подходами 1 мин, после последнего перед рабочими 2 мин (WARM.rest, WARM.last).
     С 2 декабря 2026 (просьбы владельца) отдых и его отсчёт — ячейкой справа в строке подхода: она появляется, когда в подходе записаны повторы
     и запас (или повторы записаны, а запас оставлен пустым — как по методике — и атлет ушёл из строки). У отдыха нет «+30 с» и «Пропустить»,
     под часами его нет: на карточке другого упражнения отсчёт идёт, но не виден, а «Следующее упражнение» отдых обнуляет. Под часами — только разминка;
   - на нуле — три коротких сигнала и вибрация, где телефон её умеет, полоса меняет цвет и считает, сколько прошло сверх; на другой вкладке — ещё и сообщение.
   Таймер подсказывает, а не запирает: у разминки «+30 с» продлевает, «Пропустить» убирает; подход можно записать и до нуля — тогда отдых считается заново.
   Пока идёт отсчёт, экран не гаснет (Wake Lock, где браузер его даёт): на погасшем экране телефон останавливает страницу, и сигнал не прозвучал бы.
   Звук — Web Audio, без файлов и сети; браузер разрешает его только после нажатия человека, поэтому он включается первым нажатием в тренировке.
   Отсчёт помнится в памяти браузера (как отметка о копии, remind.ts), а не в записи тренировки: в журнал и резервную копию он не попадает,
   но переживает перезагрузку страницы. */
import { $, h } from './dom.ts';
import { S } from './state.ts';
import { D } from './render.ts';
import { toast } from './toast.ts';
import { restSec, TIMER, warmUpSec } from '../core/pace.ts';
import { appRules, WARM } from '../core/rules.ts';
import type { Workout } from '../core/index.ts';

/** Отсчёт: key — чья тренировка (профиль, номер, старт), k — разминка или отдых, end — когда ноль (мс), len — длина (с), done — ноль уже был,
    at — после какого подхода отдых: «упражнение:подход» (его строка показывает отсчёт) */
interface Tm { key: string; k: 'warm' | 'rest'; end: number; len: number; done?: boolean; at?: string }
const KEY = 'td-timer';
let T: Tm | null = null;
let tick: ReturnType<typeof setTimeout> | null = null;
let seen = new Set<string>();                                            // записанные подходы, отдых после которых уже начинался (или которые были записаны до перерисовки)

const keyOf = (d: Workout) => S.profile + '/' + d.id + '@' + (d.began || 0);
const store = () => { try { if (T) localStorage.setItem(KEY, JSON.stringify(T)); else localStorage.removeItem(KEY); } catch { /* память браузера недоступна: отсчёт живёт до перезагрузки */ } };
/* отсчёт идущей тренировки d или null */
function cur(d: Workout | null): Tm | null {
  if (!d || !d.open || !d.began || !appRules()) return null;
  const k = keyOf(d);
  if (!T || T.key !== k) {
    T = null;
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.key === k && +v.end > 0 && (v.k === 'warm' || v.k === 'rest')) T = v; } catch { /* нет — так нет */ }
  }
  return T;
}
/* время отсчёта: 2:30; сверх нуля — +0:12 */
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), p = (v: number) => String(v).padStart(2, '0'); return (hh ? hh + ':' + p(mm) : String(mm)) + ':' + p(s % 60); };
const over = (ms: number) => mmss(Math.floor(-ms / 1000) * 1000);

/* ---------- звук, вибрация, экран ---------- */
let ac: AudioContext | null = null, touched = false;
/* звук браузер разрешает только после нажатия человека: первым же нажатием в идущей тренировке он и включается */
function unlock(e: Event) {
  if (!e.isTrusted || !S.draft || !S.draft.open || !appRules()) return;
  touched = true;
  try {
    const A = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return;
    if (!ac) ac = new A();
    if (ac.state === 'suspended') void ac.resume().catch(() => { /* не разрешили — без звука */ });
  } catch { ac = null; }
  if (T && !T.done) awake(true);
}
['click', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
/* три коротких сигнала */
function beep() {
  if (!ac || ac.state !== 'running') return;
  try {
    const t0 = ac.currentTime + 0.02;
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * 0.28;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.22);
    }
  } catch { /* без звука */ }
}
/* экран не гаснет, пока идёт отсчёт: на погасшем экране страница стоит, и сигнал на нуле не прозвучит */
let lock: WakeLockSentinel | null = null, asking = false;
function awake(on: boolean) {
  const wl = 'wakeLock' in navigator ? navigator.wakeLock : null;
  if (!on) { if (lock) { const l = lock; lock = null; void l.release().catch(() => { /* уже отпущен */ }); } return; }
  if (!touched || !wl || lock || asking || document.visibilityState !== 'visible') return;
  asking = true;
  wl.request('screen').then(l => { asking = false; if (!T || T.done) { void l.release().catch(() => { /* уже отпущен */ }); return; } lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }, () => { asking = false; });
}
/* вернулся на страницу: телефон отпускает экран, когда страница скрыта, — просим снова; ноль, пока страница стояла, отмечается без сигнала */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cur(S.draft)) { paint(); arm(); if (T && !T.done) awake(true); } });

/* ---------- отсчёт ---------- */
/* ноль: сигнал, если он пришёл вовремя, а не когда страница проснулась много позже; на другой вкладке — ещё и сообщение */
function ring(t: Tm) {
  if (t.done) return;
  t.done = true; store(); awake(false);
  if (Date.now() - t.end > 3000) return;
  beep();
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch { /* вибрации нет */ }
  if (!$('wk-tm')) toast(t.k === 'warm' ? 'Разминка закончилась' : 'Отдых закончился');
}
/* следующий шаг — на границе секунды отсчёта; часы идут, пока идёт тренировка с отсчётом, и на других вкладках тоже: иначе ноль прошёл бы без сигнала */
function arm() {
  if (tick) clearTimeout(tick);
  tick = null;
  const t = cur(S.draft);
  if (!t) return;
  const left = t.end - Date.now();
  if (left <= 0 && !t.done) ring(t);
  if (t.done && !$('wk-tm')) return;                                     // ноль прошёл, полосы на экране нет — считать сверх нечего
  tick = setTimeout(() => { tick = null; paint(); arm(); }, (left % 1000 + 1000) % 1000 || 1000);
}
function start(d: Workout, k: Tm['k'], end: number, len: number, at?: string) {
  T = { key: keyOf(d), k, end, len };
  if (at) T.at = at;
  store(); paint(); arm(); awake(true);
}
/** Убрать отсчёт: «Пропустить», «Скрыть», тренировка закончена или отменена */
export function stopTimer() {
  T = null; store(); awake(false);
  if (tick) clearTimeout(tick);
  tick = null;
  paint();
}
/** «Начать тренировку»: отсчёт разминки — до первого рабочего подхода, как в оценке времени */
export function warmStart(d: Workout) {
  if (!appRules() || !d.open || !d.began) return;
  const len = warmUpSec(D.cfg, d.items);
  start(d, 'warm', d.began + len * 1000, len);
}
/* записанные подходы тренировки: «упражнение:подход»; full — и повторы, и запас (left — строка, из которой атлет ушёл: там хватает повторов) */
function doneSets(d: Workout, full = false, left = '') {
  const out = new Set<string>();
  d.items.forEach((it, i) => { if (!it.skip) it.sets.forEach((s, j) => { if (s.r != null && !s.skip && (!full || s.q != null || i + ':' + j === left)) out.add(i + ':' + j); }); });
  return out;
}
/** Экран тренировки перерисован: какие подходы уже записаны (после перезагрузки записанные раньше отдых не запускают) */
export function timerSeen(d: Workout) { seen = doneSets(d); }
/** Ввод в карточке упражнения: в подходе записаны повторы и запас — отсчёт отдыха этого упражнения в строке подхода; left — строка «упражнение:подход»,
    из которой атлет ушёл: там хватает повторов, запас пустой — как по методике. Записан последний подход тренировки — отсчёта нет.
    Стёр повторы — подход снова не записан: записанный заново начнёт отдых снова */
export function timerEdit(d: Workout, left = '') {
  if (!d.open || !d.began || !appRules()) return;
  const any = doneSets(d), now = doneSets(d, true, left), fresh = [...now].filter(k => !seen.has(k));
  seen = new Set([...seen].filter(k => any.has(k)).concat(fresh));
  if (!fresh.length) return;
  const it = d.items[+fresh[fresh.length - 1].split(':')[0]];
  if (!it) return;
  if (!d.items.some(x => !x.skip && x.sets.some(s => s.r == null && !s.skip))) { stopTimer(); return; }
  const len = restSec(D.cfg, it.ex);
  start(d, 'rest', Date.now() + len * 1000, len, fresh[fresh.length - 1]);
}
/** Разминочный подход idx:pct (упражнение и доля рабочего веса строки «Р») отмечен галкой: отсчёт отдыха после него — ячейкой в его строке (warmup.ts):
    1 мин, после последнего разминочного подхода (last) перед рабочими — 2 мин (WARM.rest, WARM.last; просьба и выбор владельца, 2 декабря 2026).
    Он сменяет отсчёт разминки под часами и отдых прошлого подхода: таймер один. Снял галку — отсчёт этой строки убирается */
export function warmRest(d: Workout, idx: number, pct: number, on: boolean, last: boolean) {
  if (!d.open || !d.began || !appRules()) return;
  const at = idx + ':w' + pct, len = last ? WARM.last : WARM.rest;
  if (on) start(d, 'rest', Date.now() + len * 1000, len, at);
  else if (T && T.at === at) stopTimer();
}
/** Вкладки перерисованы, тренировка идёт: отсчёт после перезагрузки страницы продолжается и на других вкладках (clock.ts) */
export function timerWake() { if (!tick && cur(S.draft)) arm(); }

/* ячейка отдыха подхода at («упражнение:подход»; у разминочного — «упражнение:w<доля>») */
const cellOf = (at?: string) => at ? $('rt-' + at.replace(':', '-')) : null;
/* ячейка на виду: её карточка — открытая в карусели (у краёв соседних карточек data-off не 0) */
const onCard = (el: HTMLElement) => { const s = el.closest('.pslot'); return !s || s.getAttribute('data-off') === '0'; };
let shown: HTMLElement | null = null;                                    // ячейка, где сейчас отсчёт
/** Ячейка отдыха в строке подхода j упражнения idx идущей тренировки: пустая и скрытая, пока отдых после этого подхода не начался; нажимать в ней нечего */
export function restCell(idx: number, j: number) {
  return h('span', { class: 'rest-c', id: 'rt-' + idx + '-' + j, hidden: true });
}
/** «Следующее упражнение»: отдых после подхода прежнего упражнения обнуляется (просьба владельца, 2 декабря 2026); разминка идёт дальше */
export function restOff() { if (T && T.k === 'rest') stopTimer(); }
/** Подсказка у заголовка столбца отдыха */
export const REST_TIP = 'Отдых после подхода: его ставит дневник по типу упражнения; отсчёт начинается, когда записаны повторы и запас';
/* отсчёт в ячейке подхода: строится заново, когда меняется её состояние, а каждую секунду — только время и заполнение */
function paintCell(t: Tm | null, cell: HTMLElement | null) {
  if (shown && shown !== cell) { shown.hidden = true; shown.textContent = ''; shown.removeAttribute('data-s'); shown.classList.remove('over'); }
  shown = cell;
  if (!t || !cell) return;
  const left = t.end - Date.now(), end = left <= 0 || !!t.done, sig = (end ? '0' : '1') + t.end;
  if (cell.getAttribute('data-s') !== sig) {
    cell.setAttribute('data-s', sig);
    cell.hidden = false;
    cell.classList.toggle('over', end);
    cell.setAttribute('aria-label', end ? 'Отдых закончился, прошло сверх' : 'Отдых, до конца');
    cell.textContent = '';
    cell.appendChild(h('span', { class: 'rest-t', role: 'timer' }, ''));
    if (!end) cell.appendChild(h('i', { class: 'rest-p', 'aria-hidden': 'true' }));
  }
  const tx = cell.firstChild as HTMLElement, pb = cell.querySelector('.rest-p') as HTMLElement | null, txt = end ? '+' + over(left) : mmss(left);
  if (tx.textContent !== txt) tx.textContent = txt;
  if (pb) pb.style.width = Math.max(0, Math.min(100, left / (t.len * 10))).toFixed(1) + '%';
}
/** Карусель открыла другую карточку: отсчёт отдыха виден только в строке подхода, на карточке его упражнения */
export function timerPaint() { paint(); }
/* отсчёт: отдых — в строке подхода, когда его карточка на виду (на другой карточке он идёт, но не виден); разминка — полоса под часами.
   Полоса строится заново, когда меняется её состояние, а каждую секунду меняются только время и заполнение */
function paint() {
  const el = $('wk-tm');
  const t = cur(S.draft), cell = t && t.k === 'rest' ? cellOf(t.at) : null;
  if (t && t.end - Date.now() <= 0 && !t.done) ring(t);
  paintCell(t, cell && onCard(cell) ? cell : null);
  if (!el) return;
  if (!t || t.k === 'rest') { if (!el.hidden) { el.hidden = true; el.textContent = ''; el.removeAttribute('data-s'); } return; }
  const left = t.end - Date.now(), end = left <= 0 || !!t.done, sig = t.k + (end ? '0' : '1') + t.end;
  if (el.getAttribute('data-s') !== sig) {
    el.setAttribute('data-s', sig);
    el.hidden = false;
    el.classList.toggle('over', end);
    el.textContent = '';
    const warm = t.k === 'warm';
    el.appendChild(h('div', { class: 'wk-tm-h' },
      h('span', { class: 'wk-tm-l' }, end ? (warm ? 'Разминка закончилась' : 'Отдых закончился') : warm ? 'Разминка' : 'Отдых'),
      h('span', { class: 'wk-tm-t', id: 'wk-tm-t', role: 'timer', 'aria-label': end ? 'Прошло сверх' : warm ? 'До конца разминки' : 'До конца отдыха' }, '')));
    if (!end) el.appendChild(h('div', { class: 'wk-tm-bar', 'aria-hidden': 'true' }, h('i', { id: 'wk-tm-p' })));
    el.appendChild(h('div', { class: 'row wk-tm-b' },
      end ? null : h('button', { type: 'button', class: 'btn sm', id: 'wk-tm-add', onclick: () => { if (!T) return; T.end += TIMER.add * 1000; T.len += TIMER.add; store(); paint(); arm(); } }, '+' + TIMER.add + ' с'),
      h('button', { type: 'button', class: 'btn ghost sm', id: 'wk-tm-stop', onclick: stopTimer }, end ? 'Скрыть' : 'Пропустить')));
  }
  const tx = $('wk-tm-t'), pb = $('wk-tm-p'), txt = end ? '+' + over(left) : mmss(left);
  if (tx && tx.textContent !== txt) tx.textContent = txt;
  if (pb) pb.style.width = Math.max(0, Math.min(100, left / (t.len * 10))).toFixed(1) + '%';
}
/** Полоса отсчёта наверху идущей тренировки, под часами (workout.ts): пустая и скрытая, пока отсчёта нет — ввод подхода заполняет её без перерисовки страницы */
export function timerBar(d: Workout) {
  const el = h('div', { class: 'wk-tm', id: 'wk-tm', role: 'status', hidden: true });
  queueMicrotask(() => { if (el.isConnected && S.draft === d) { paint(); arm(); } });
  return el;
}
