/* (в эталоне нет) Что беречь и дни подряд (решения владельца, 25 ноября 2026, пункты 2 и 6 разбора «Чего не хватает сборке программы»).
   careBox — больные места и стоп-упражнения: в онбординге — свёрнутое «Есть ограничения?» под днями шага «Программа» (с 18 декабря 2026; до того — свой шаг
   «Что беречь» после «Цели и времени»), в «Настройке» — карточка в свёрнутой части.
   Больное место ничего не убирает: у упражнений, которые его нагружают, в собранной программе и в списке замен красная пилюля (builtday.ts).
   Стоп-упражнение сборка не ставит и в заменах не предлагает (core/rules.ts, stopOf). pairsRow — какие дни программы идут подряд:
   в двух днях подряд мышца основная только в одном (core/rules.ts, pairsOf). Только с днями «День N».
   (28 ноября 2026, пункт 11 вопросов владельца, вариант «Поддерживать») группы мышц на поддержании: сборка даёт им треть уровня,
   не меньше четырёх подходов в неделю (core/rules.ts, maintOf). muscleRows — они и «Не тренировать» (просьба владельца, 29 ноября 2026;
   core/rules.ts, avoidOf) с 18 декабря 2026 — там же, в «Есть ограничения?» (примерка владельца); с 29 ноября 2026 они стояли на шаге «Цель и время»
   мастера, рядом с мышцами в приоритете (выбор владельца), а до того «Поддерживать» стояло здесь, в «Что беречь».
   Гиперэкстензия (с 1 декабря 2026 — кнопка «Гиперэкстензия для поясницы» при отмеченной пояснице, выключена; с 3 декабря 2026, владелец: «сделай как предлагаешь», —
   всем по умолчанию): у программы, которую собирает дневник, под местами — кнопка «Гиперэкстензия», включена; выключил (противопоказано, нет станка) — сборка её
   не ставит (core/rules.ts, BACK_EX, backOn; в настройке backEx: false). При больной пояснице под кнопкой — «сначала к врачу». Свою программу атлет раскладывает сам */
import { C, h } from './dom.ts';
import { S } from './state.ts';
import { saveCfg } from './storage.ts';
import { toast } from './toast.ts';
import { D, render } from './render.ts';
import { dayNo } from '../core/days.ts';
import { BACK_EX, MAINT_GROUPS, ZONES, dayLinks, pairsOf, prioRows, splitDays, splitOn } from '../core/rules.ts';

/* стоп-упражнения и дни подряд меняют сборку: черновик и план считаются заново. Программу «Вручную» (и свою программу в онбординге)
   атлет раскладывает сам — её черновик с правками остаётся. Больное место сборку не меняет: пилюли считаются при показе (builtday.ts, carePills) */
const fresh = () => { S.ui.plan = null; if (S.ui.prog && S.ui.prog.focus !== 'manual') S.ui.prog.draft = null; render(true); };

/** Больные места, гиперэкстензия и стоп-упражнения; built — программу собирает дневник: только тогда есть кнопка гиперэкстензии */
export function careBox(ro?: boolean, built?: boolean) {
  const cfg = D.cfg, care = cfg.care || [];
  const zone = async (id: string) => {
    const off = care.includes(id);
    if (!(await saveCfg(raw => { const L = Array.isArray(raw.care) ? raw.care.filter((x: string) => x !== id) : []; if (!off) L.push(id); if (L.length) raw.care = L; else delete raw.care; }))) return;
    render(true);   // больное место сборку не меняет — только пилюли
  };
  const back = cfg.backEx !== false;
  const backFlip = async () => {
    if (!(await saveCfg(raw => { if (back) raw.backEx = false; else delete raw.backEx; }))) return;
    fresh();
  };
  const stop = async (id: string, on: boolean) => {
    if (!(await saveCfg(raw => { const e = raw.ex[id]; if (!e) return; if (on) e.stop = true; else delete e.stop; }))) return;
    fresh();
  };
  const stops = Object.keys(cfg.ex).filter(id => cfg.ex[id].stop).sort((a, b) => C.exName(cfg, a).localeCompare(C.exName(cfg, b), 'ru'));
  const can = Object.keys(cfg.ex).filter(id => !cfg.ex[id].stop && cfg.ex[id].mode !== 'light').sort((a, b) => C.exName(cfg, a).localeCompare(C.exName(cfg, b), 'ru'));
  return h('div', { id: 'care' },
    h('div', { class: 'eyebrow', style: 'margin-bottom:4px' }, 'Что болит'),
    h('p', { class: 'note', style: 'margin-bottom:8px' }, 'Упражнения на это место останутся с красной пометкой — заменишь сам.'),
    h('div', { class: 'picks', role: 'group', 'aria-label': 'Что болит' }, ZONES.map(z => h('button', { type: 'button', class: 'btn sm', id: 'care-' + z.id, disabled: !!ro, 'aria-pressed': String(care.includes(z.id)), onclick: () => zone(z.id) }, z.n))),
    built ? h('div', { id: 'care-back' },
      h('div', { class: 'eyebrow', style: 'margin:14px 0 4px' }, 'Разгибатели спины'),
      h('p', { class: 'note', style: 'margin-bottom:8px' }, 'Без веса в конце двух тренировок: по ' + BACK_EX.sets + ' подхода, без становой и румынской тяги — по ' + BACK_EX.solo + '. Нет станка или нельзя — выключи.'),
      h('div', { class: 'picks' }, h('button', { type: 'button', class: 'btn sm', id: 'care-backex', disabled: !!ro, 'aria-pressed': String(back), onclick: backFlip }, 'Гиперэкстензия')),
      care.includes('lowback') ? h('p', { class: 'note', style: 'margin-top:6px' }, 'Острая боль, отдаёт в ногу, немеет — сначала к врачу.') : null) : null,
    h('div', { class: 'eyebrow', style: 'margin:14px 0 4px' }, 'Стоп-упражнения'),
    h('p', { class: 'note', style: 'margin-bottom:8px' }, 'Их не будет в программе и в заменах.'),
    stops.length ? h('div', { class: 'picks', id: 'stop-list', style: 'margin-bottom:8px' }, stops.map(id => h('span', { class: 'tag crit stop' }, C.exName(cfg, id),
      ro ? null : h('button', { type: 'button', class: 'x', id: 'stop-off-' + id, 'aria-label': 'Убрать из стоп-упражнений: ' + C.exName(cfg, id), onclick: () => stop(id, false) }, '×')))) : null,
    ro ? null : h('select', { id: 'stop-add', 'aria-label': 'Добавить стоп-упражнение', onchange: e => { if (e.target.value) stop(e.target.value, true); } },
      h('option', { value: '', selected: true, text: 'Добавить стоп-упражнение…' }),
      can.map(id => h('option', { value: id, text: C.exName(cfg, id) }))));
}

/** Мышцы на поддержании («Минимальный объём») и мышцы, которые атлет не тренирует: строки в «Есть ограничения?» на шаге «Программа» мастера
    (с 18 декабря 2026; до того — на шаге «Цель и время»). Группа — в одной из двух строк
    (нажатие в другой переносит её); хотя бы одна группа растёт: всё на минимальном объёме и всё «не тренировать» не бывает.
    (просьба владельца, 1 декабря 2026) Группы, выбранной в приоритете, в строках нет: она растёт (core/rules.ts, prioRows). Если она уже была отмечена,
    отметка остаётся в настройке и снова видна, когда группа уходит из приоритета; пока группа в приоритете, сборка и план её не урезают (maintOf, prioOf) */
export function muscleRows() {
  const cfg = D.cfg, now = { maint: cfg.maint || [], avoid: cfg.avoid || [] }, st = S.ui.prog;
  const up = st && st.focus.startsWith('m:') ? prioRows(st.focus.slice(2)) : [], shown = MAINT_GROUPS.filter(g => !up.includes(g.id));
  const flip = async (key: 'maint' | 'avoid', id: string) => {
    const on = !now[key].includes(id), grow = MAINT_GROUPS.filter(g => g.id !== id && (up.includes(g.id) || (!now.maint.includes(g.id) && !now.avoid.includes(g.id)))).length;
    if (on && !grow) { toast(key === 'maint' ? 'Минимальный объём всем не бывает: тогда расти нечему' : 'Не тренировать всё нельзя: хотя бы одна группа должна расти'); return; }
    if (!(await saveCfg(raw => { for (const k of ['maint', 'avoid'] as const) { const L = Array.isArray(raw[k]) ? raw[k]!.filter((x: string) => x !== id) : []; if (k === key && on) L.push(id); if (L.length) raw[k] = L; else delete raw[k]; } }))) return;
    fresh();
  };
  const row = (key: 'maint' | 'avoid', label: string) => h('div', { class: 'pf', id: 'pv-' + key, style: 'margin-bottom:10px' }, h('span', null, label),
    h('div', { class: 'picks', role: 'group', 'aria-label': label }, shown.map(g => h('button', { type: 'button', class: 'btn sm', id: key + '-' + g.id, 'aria-pressed': String(now[key].includes(g.id)), onclick: () => flip(key, g.id) }, g.n))));
  return h('div', { id: 'pv' }, row('maint', 'Минимальный объём'), row('avoid', 'Не тренировать'));   // «Минимальный объём» — до 1 декабря 2026 «Поддерживать» (просьба владельца: непонятно)
}

/** Какие дни программы идут подряд: соседние дни по кругу, при двух днях — ничего. mass — программа «Массы»: при четырёх днях это сплит,
    в нём соседние дни — всегда разные половины, и отмечать нечего (core/rules.ts, splitDays; решение владельца, 1 декабря 2026) */
export function pairsRow(mass = false) {
  const cfg = D.cfg, links = dayLinks(C.SLOTS);
  if (!links.length || (splitOn(C.SLOTS.length, mass) && splitDays(C.SLOTS.map(sl => sl.id), cfg.ignore))) return null;
  const on = (k: string) => (cfg.pairs || []).includes(k), live = pairsOf(cfg, C.SLOTS).length;
  const flip = async (k: string) => {
    if (!on(k) && live + 1 >= links.length) { toast('Все дни подряд не бывают: между последним и первым днём недели есть отдых'); return; }
    if (!(await saveCfg(raw => { const L = Array.isArray(raw.pairs) ? raw.pairs.filter((x: string) => x !== k) : []; if (!on(k)) L.push(k); if (L.length) raw.pairs = L; else delete raw.pairs; }))) return;
    fresh();
  };
  return h('div', { class: 'pf', id: 'pp' }, h('span', null, 'Дни подряд'), h('div', { class: 'picks', role: 'group', 'aria-label': 'Какие дни программы идут подряд' },
    links.map(([a, b]) => { const k = a + '-' + b; return h('button', { type: 'button', class: 'btn sm', id: 'pp-' + k, 'aria-pressed': String(on(k)), onclick: () => flip(k) }, dayNo(a) + '–' + dayNo(b)); })));
}
