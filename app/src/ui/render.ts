/* Вкладки и перерисовка страницы.
   Перенесено из reference/src/ui1.js без изменения кода: добавлены только типы.
   Всё, чем экраны отличаются от эталона, перечислено в scripts/tokens.mjs. */
import { $, C, h, put } from './dom.ts';
import { derive, S } from './state.ts';
import { switchProfile } from './storage.ts';
import { drawCharts } from './charts.ts';
import { VIEW_FN } from './views.ts';
import { newOn, onbOn } from './onboard.ts';
import { workoutClock } from './clock.ts';
import { appRules } from '../core/rules.ts';
import { backupAsk } from './remind.ts';
import { slowAsk } from './slow.ts';
import { soreNote } from './sore.ts';
import { saveBackup } from './setup.ts';
import { liveOn, menu, routes, tabOf } from './more.ts';
import { verMark } from './appver.ts';
import type { Derived } from './types.ts';

export let D = null as unknown as Derived;
/* ---------- routing + render loop ---------- */
export function route() { const v = (location.hash || '').replace('#', ''); S.view = routes().includes(v) ? v : 'overview'; }   // (в эталоне нет) с днями «День N» вкладки «Советы» нет (решение владельца, 25 ноября 2026), а вместо «Настройки» — «Упражнения» и «Профили» (просьба владельца, 1 декабря 2026); в меню пять вкладок, остальные открываются из «Прогресса» и «Ещё» (просьба владельца, 3 декабря 2026; more.ts)
export let stale = false, raf = 0;
export function softRender() {
  const a = document.activeElement;
  if (a && $('view')!.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { stale = true; paintTop(); return; }
  if (S.view === 'workout' && S.draft) { stale = true; paintTop(); return; }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render(true));
}
export function render(force?: boolean) {
  stale = false;
  D = derive();
  if (liveOn() && S.view !== 'workout') { S.view = 'workout'; history.replaceState(null, '', '#workout'); }   // (в эталоне нет) пока идёт тренировка, с днями «День N» открыта только она: меню нет (просьба владельца, 3 декабря 2026; more.ts)
  document.body.classList.toggle('onb-on', (S.view === 'overview' && onbOn()) || (S.view === 'program' && newOn()));   // (в эталоне нет) онбординг и мастер новой программы — на весь экран, без вкладок (onboard.ts)
  document.body.classList.toggle('no-sil', (S.view === 'muscles' || S.view === 'program') && appRules());   // (в эталоне нет) на «Мышцах» с днями «День N» нет фонового силуэта: фигура мышц и так на виду (theme.css, просьба владельца 3 декабря 2026); на «Программе» — тоже, под днями та же фигура (progbody.ts, 3 декабря 2026)
  paintTop();
  const v = $('view');
  const y = window.scrollY;
  v!.textContent = '';
  const wrap = h('div', { class: 'wrap stack' });
  if (S.conn === 'none' || S.conn === 'error') wrap.appendChild(h('div', { class: 'banner crit' }, h('b', null, 'Хранилище на этом устройстве недоступно. '), 'Записи не загрузились, и новые сейчас не сохранятся. Закрой режим «инкогнито», если он включён, и обнови страницу.'));
  else if (S.conn !== 'ready') wrap.appendChild(h('div', { class: 'banner' }, S.slow ? 'Записи пока не загрузились. Приложение продолжает попытки.' : 'Загружаю дневник…'));
  else if (!S.canWrite) wrap.appendChild(h('div', { class: 'banner' }, 'Дневник открыт только для чтения: изменять записи может владелец.'));
  const slow = slowAsk();                                              // (в эталоне нет) тренировки идут дольше плана: пересобрать программу? (slow.ts)
  if (slow) wrap.appendChild(slow);
  const sore = soreNote();                                             // (в эталоне нет) мышца болела долго — дневник снизил ей объём (sore.ts)
  if (sore) wrap.appendChild(sore);
  const ask = backupAsk(saveBackup, () => { S.ui.backupAsk = false; render(true); });   // (в эталоне нет) напоминание о резервной копии после тренировки (remind.ts)
  if (ask) wrap.appendChild(ask);
  put(wrap, [VIEW_FN[S.view]()]);
  v!.appendChild(wrap);
  drawCharts();
  for (const el of v!.querySelectorAll('.to-end')) el.scrollLeft = el.scrollWidth;
  if (!force) window.scrollTo(0, 0); else window.scrollTo(0, y);
}
export function paintTop() {
  const d = D || derive();
  const cur = d.wi.weeks.find(w => w.current);
  $('week-badge')!.textContent = cur ? 'Неделя ' + cur.no + ' · ' + C.fmtDate(cur.from) + ' – ' + C.fmtDate(cur.to) : '';
  const s = $('sync');
  s!.className = 'sync ' + (S.conn === 'ready' ? 'ok' : S.conn === 'none' || S.conn === 'error' ? 'bad' : 'busy');
  s!.lastChild!.textContent = S.conn === 'ready' ? 'записи на устройстве' : S.conn === 'none' || S.conn === 'error' ? 'хранилище недоступно' : 'загрузка';
  const ps = $('prof-slot');
  if (ps && document.activeElement !== $('prof')) {
    ps.textContent = '';
    if (S.profiles.length > 1 && S.db) ps.appendChild(h('select', { id: 'prof', class: 'prof', 'aria-label': 'Чей дневник открыт', onchange: e => switchProfile(e.target.value) }, S.profiles.map(p => h('option', { value: p.id, selected: p.id === S.profile, text: p.n }))));
  }
  if (appRules()) verMark();                                            // (в эталоне нет) с днями «День N» справа в шапке — номер версии приложения (просьба владельца, 3 декабря 2026; appver.ts)
  document.body.classList.toggle('wk-live', liveOn());                  // (в эталоне нет) идёт тренировка — меню нет, внизу только «Завершить тренировку» и «Отменить» (просьба владельца, 3 декабря 2026; theme.css)
  const tabs = $('tabs');
  tabs!.textContent = '';
  const crit = d.ins.some(i => i.sev === 'crit');
  for (const [id, name] of menu()) tabs!.appendChild(h('a', { href: '#' + id, 'aria-current': tabOf(S.view) === id ? 'page' : null }, name, id === 'workout' && S.draft && S.draft.open ? (S.draft.began && appRules() ? workoutClock(S.draft.began) : h('span', { class: 'dot', title: 'тренировка идёт' })) : null, id === 'coach' && crit ? h('span', { class: 'dot', title: 'есть важные замечания' }) : null));
}
export function go(v: string) { if (location.hash === '#' + v) { route(); render(); } else location.hash = v; }
