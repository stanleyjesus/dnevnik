/* Тур первого входа (просьбы владельца, 18 декабря 2026, разбор «Показать пользу приложения в онбординге»): пользователи бросали мастер,
   не видя, зачем им дневник. С днями «День N» пустой профиль открывается не выбором «С чего начнём?», а пятью карточками о пользе:
   программу составит дневник (подходы, повторы, отдых), вес на каждый подход и прибавка, когда готов, все тренировки записаны, рост на графике,
   какие мышцы отстают. Под заголовком — рисунок экрана дневника на примерных числах (у записей и графика — пометка «пример»): только вид,
   расчётов нет. «Пропустить» на первых четырёх карточках ведёт к последней, на последней — две кнопки: «Собрать программу» (дальше шаги мастера)
   и «Загрузить резервную копию». Карточки листаются кнопкой «Дальше» и пальцем вбок. Мастер новой программы на «Программе» начинается, как раньше,
   с выбора (onboard.ts, vStart) */
import { h, sv } from './dom.ts';
import type { Kid } from './types.ts';

/* мини-карточка экрана: заголовок, серая строка под ним, пометка «пример» у записей и графика */
const ex = (title: string, sub: string, sample: boolean, ...body: Kid[]) => h('div', { class: 'tour-ex' },
  sample ? h('span', { class: 'tour-tag' }, 'пример') : null, h('b', null, title), h('span', { class: 'tour-sub' }, sub), body);
/* день программы: упражнение, под ним подходы, повторы и отдых — их ставит дневник (тот же отдых, что в методике: штанга 3 мин, остальные многосуставные 2:30, изоляция 2) */
const plan = () => ex('День 1', 'Масса · 3 дня в неделю', false,
  h('div', { class: 'tour-rows' }, ([['Жим лежа', '4 × 6–10', '3 мин'], ['Тяга верхнего блока', '3 × 6–10', '2 мин 30 с'], ['Разгибания ног в тренажере', '3 × 8–12', '2 мин']] as const)
    .map(r => h('div', { class: 'tour-row col' }, h('span', null, r[0]), h('span', { class: 'tour-sub' }, r[1] + ' повторов · отдых ' + r[2])))));
/* вес на подход: стрелка — тяжелее, чем в прошлый раз (как в плане тренировки) */
const weights = () => ex('Жим гантелей сидя', 'Сегодня · 4 × 6–10', false,
  h('div', { class: 'tour-chips' }, [22, 22, 20, 20].map((w, i) => h('span', { class: 'tour-chip' + (i < 2 ? ' up' : '') }, i < 2 ? w + ' ↑' : String(w)))),
  h('span', { class: 'tour-sub' }, '↑ — в прошлый раз взял 10 повторов, сегодня тяжелее'));
/* неделя журнала: примерные данные неделей позже (data/later.json, 10–16 ноября) */
const journal = () => ex('10–16 ноября', '3 тренировки · 73 подхода', true,
  h('div', { class: 'tour-rows' }, ([['Пн · День 1', 6, 22], ['Ср · День 2', 7, 24], ['Сб · День 3', 8, 27]] as const)
    .map(r => h('div', { class: 'tour-row' }, h('span', null, r[0]), h('span', { class: 'tour-sub' }, r[1] + ' упр. · ' + r[2] + ' подх.')))));
/* максимум жима лежа по неделям: растёт не ровно, но растёт */
const chart = () => {
  const v = [82, 85, 88, 85, 91, 96, 93, 99, 105, 102], w = 270, ht = 104, lo = 78, hi = 108;
  const pts = v.map((x, i) => [Math.round((4 + i * (w - 8) / (v.length - 1)) * 10) / 10, Math.round((ht - 6 - (x - lo) * (ht - 16) / (hi - lo)) * 10) / 10]);
  const line = 'M' + pts.map(p => p[0] + ' ' + p[1]).join(' L'), last = pts[pts.length - 1];
  return ex('Жим лежа', 'максимум 82 → 102 кг за 10 недель', true,
    sv('svg', { class: 'tour-chart', viewBox: '0 0 ' + w + ' ' + (ht + 18), role: 'img', 'aria-label': 'Максимум в жиме лежа за 10 недель: от 82 до 102 кг' },
      sv('defs', null, sv('linearGradient', { id: 'tour-fade', x1: 0, y1: 0, x2: 0, y2: 1 }, sv('stop', { offset: 0, class: 'tour-g0' }), sv('stop', { offset: 1, class: 'tour-g1' }))),
      sv('path', { d: line + ' L' + last[0] + ' ' + ht + ' L' + pts[0][0] + ' ' + ht + ' Z', class: 'tour-area', fill: 'url(#tour-fade)' }),
      sv('path', { d: line, class: 'tour-line' }),
      sv('circle', { cx: pts[0][0], cy: pts[0][1], r: 4, class: 'tour-dot' }), sv('circle', { cx: last[0], cy: last[1], r: 5, class: 'tour-dot end' }),
      sv('text', { x: 4, y: ht + 15 }, 'сентябрь'), sv('text', { x: w - 4, y: ht + 15, 'text-anchor': 'end' }, 'ноябрь')));
};
/* подходы на мышцу за неделю цветом зоны: рабочая 10–20 и ниже рабочей (те же цвета, что у нагрузки по мышцам) */
const muscles = () => ex('Нагрузка за неделю', 'подходов на мышцу', false,
  h('div', { class: 'tour-bars' }, ([['Грудь', 13, 'в зоне'], ['Спина', 15, 'в зоне'], ['Плечи', 11, 'в зоне'], ['Бицепс бедра', 6, 'ниже зоны']] as const)
    .map(r => h('div', { class: 'tour-bar' }, h('div', { class: 'tour-row' }, h('span', null, r[0]), h('span', { class: 'tour-sub' }, r[1] + ' · ' + r[2])),
      h('i', null, h('i', { class: r[1] < 10 ? 'z-base' : 'z-opt', style: 'width:' + r[1] * 5 + '%' }))))));

const CARDS: [() => Kid, string, string][] = [
  [plan, 'Программу составит дневник', 'Подходы, повторы и отдых дневник ставит сам — под твою цель и время. Придумывать объём не нужно.'],
  [weights, 'Прогрессируй без догадок', 'Дневник ставит вес на каждый подход и поднимает его, когда ты готов. Помнить прошлый раз не нужно.'],
  [journal, 'Все тренировки записаны', 'Каждый подход: вес, повторы, запас. Видно, сколько сделал за неделю и за месяц.'],
  [chart, 'Рост виден на графике', 'Максимум и рекорды по каждому упражнению. Встал рост — дневник заметит и подскажет, что поменять.'],
  [muscles, 'Видно, какие мышцы отстают', 'Подходы на каждую мышцу за неделю. Программа держит их в зоне роста — 10–\u206020 в неделю.'   /* \u2060 — без переноса строки после тире */]
];
export const TOUR_N = CARDS.length;

/** Карточка тура i: card — открыть карточку, build — к шагам мастера, upload — выбрать файл копии; box — окно загрузки копии;
    enter — карточка только что открылась: 'next' — справа, 'back' — слева (палец или «Назад» с шага мастера) */
export function tourView(i: number, act: { card: (n: number) => void; build: () => void; upload: () => void }, box: Kid, enter: 'next' | 'back' | null): HTMLElement {
  const c = CARDS[i], last = i === TOUR_N - 1;
  /* палец вбок листает карточки: влево — следующая, вправо — прежняя; вертикальная прокрутка страницы остаётся (touch-action: pan-y) */
  let x0 = 0, y0 = 0, down = false;
  const swipe = (e: PointerEvent) => {
    if (!down) return;
    down = false;
    const dx = e.clientX - x0, dy = e.clientY - y0, n = i + (dx < 0 ? 1 : -1);
    if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && n >= 0 && n < TOUR_N) act.card(n);
  };
  return h('section', { class: 'card', id: 'onb', 'data-step': 'tour', 'data-card': String(i), 'data-go': enter, style: 'max-width:760px;margin:0 auto;width:100%',
    onpointerdown: (e: PointerEvent) => { x0 = e.clientX; y0 = e.clientY; down = true; }, onpointerup: swipe, onpointercancel: () => { down = false; } },
    h('div', { class: 'tour-top' }, last ? null : h('button', { type: 'button', class: 'btn ghost sm', id: 'onb-tour-skip', onclick: () => act.card(TOUR_N - 1) }, 'Пропустить')),
    h('div', { class: 'tour-vis' }, c[0]()),
    h('div', { class: 'tour-dots', 'aria-hidden': 'true' }, CARDS.map((_, k) => h('i', { class: k === i ? 'on' : null }))),
    h('div', { class: 'tour-txt' }, h('h2', null, c[1]), h('p', { class: 'note' }, c[2])),
    h('div', { class: 'tour-foot' }, last
      ? [h('button', { type: 'button', class: 'btn primary', id: 'onb-build', onclick: act.build }, 'Собрать программу'),
        h('button', { type: 'button', class: 'btn', id: 'onb-import', onclick: act.upload }, 'Загрузить резервную копию')]
      : h('button', { type: 'button', class: 'btn primary', id: 'onb-tour-next', onclick: () => act.card(i + 1) }, 'Дальше')),
    box);
}
