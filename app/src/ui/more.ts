/* Меню из пяти вкладок и «Ещё» (просьба владельца, 3 декабря 2026). В эталоне этого нет.
   С днями «День N» внизу пять вкладок: «Обзор», «Тренировка», «Журнал», «Прогресс» и «Ещё». Восьми вкладок телефон не вмещал: панель листалась вбок,
   крайние подписи обрезались (Apple HIG, панели вкладок: не прятать вкладки за край и держать их немного).
   «Мышцы» — вторая половина «Прогресса»: вверху обеих вкладок переключатель «Упражнения | Мышцы», в меню горит «Прогресс».
   «Ещё» (#more) — список «Программа», «Упражнения», «Профили»; на открытой из него вкладке в меню горит «Ещё». Адреса вкладок прежние.
   Пока идёт тренировка, меню нет: открыта только тренировка, внизу — панель «Завершить тренировку» и «Отменить» (просьба владельца тем же днём).
   С таблицей дней эталона меню — как в эталоне. */
import { h } from './dom.ts';
import { S, VIEWS } from './state.ts';
import { weekDays } from './platform.ts';
import { appRules } from '../core/rules.ts';
import type { View } from './types.ts';

const MAIN = [['overview', 'Обзор'], ['workout', 'Тренировка'], ['journal', 'Журнал'], ['progress', 'Прогресс'], ['more', 'Ещё']];
/** вкладки, которых в меню нет, и пункт меню, который на них горит */
const UNDER: Record<string, string> = { muscles: 'progress', program: 'more', setup: 'more', profiles: 'more' };
/** «Ещё»: адрес, название, строка под ним */
const MORE = [['program', 'Программа', 'Дни и упражнения, новая программа'], ['setup', 'Упражнения', 'Снаряды, шаг веса, известные веса'], ['profiles', 'Профили', 'Профили, сохранить и загрузить копию']];
/** половины «Прогресса» */
const HALVES = [['progress', 'Упражнения'], ['muscles', 'Мышцы']];

/** Пункты меню: [адрес, название]. С таблицей дней эталона — как в эталоне. Дни читаются у платформы, а не у таблицы дней:
    адрес разбирается при запуске, до того как загрузился профиль */
export function menu(): string[][] { return weekDays() ? VIEWS : MAIN; }
/** Адреса, которые открываются: пункты меню и вкладки под ними. С днями «День N» «Советов» нет (решение владельца, 25 ноября 2026) */
export function routes(): string[] { return weekDays() ? VIEWS.map(x => x[0]) : MAIN.map(x => x[0]).concat(Object.keys(UNDER)); }
/** Пункт меню, который горит на вкладке v */
export const tabOf = (v: string) => weekDays() ? v : UNDER[v] || v;
/** Идёт тренировка: с днями «День N» меню нет и открыта только тренировка */
export const liveOn = () => appRules() && !!S.draft && !!S.draft.open;

/** Вкладка «Ещё»: список вкладок, которых нет в меню */
export function vMore(): View {
  return [h('section', { class: 'card more-list', 'aria-label': 'Ещё' }, MORE.map(([id, n, sub]) => h('a', { class: 'more-row', href: '#' + id, id: 'more-' + id },
    h('span', { class: 'more-t' }, h('b', null, n), h('span', { class: 'sub' }, sub)))))];
}
/** Переключатель «Упражнения | Мышцы» над вкладками «Прогресс» и «Мышцы» */
export function halves(v: string, kids: View): View {
  if (weekDays() || !HALVES.some(x => x[0] === v)) return kids;
  return [h('div', { class: 'seg halves', role: 'group', 'aria-label': 'Прогресс' }, HALVES.map(([id, n]) => h('button', { type: 'button', id: 'half-' + id, 'aria-pressed': String(v === id), onclick: () => { if (v !== id) location.hash = id; } }, n))), ...kids];
}
