/* Памятка (просьба владельца, 26 ноября 2026): три вещи, на которых держать внимание в подходе, — растягивать мышцу, где упражнение
   это позволяет, опускать вес под контролем и считать запас. Только с днями «День N»: последний шаг онбординга и экран поверх
   тренировки, когда она начинается («Понятно, начинаем» его закрывает, Esc — тоже). Картинки — свои анимации на SVG и CSS, без файлов
   и сети; при «уменьшить движение» они стоят (style.css). Серых подписей под карточками (откуда правило — исследование или тренерское — и зачем оно)
   с 2 декабря 2026 нет (просьба владельца): откуда каждое правило, записано в docs/01, раздел 3.
   Карточек «Время пошло» (29 ноября 2026) и «Подбери вес» (28 ноября 2026) с 2 декабря 2026 нет (просьба владельца): памятка перед тренировкой —
   те же три карточки, что в онбординге. Часы «Тренировка идёт» наверху тренировки (clock.ts) и строка «Подбери вес» у упражнения без веса (live.ts) остались.
   С 6 декабря 2026 (решение владельца) над памяткой в окне перед тренировкой — вопрос об обычной боли в мышцах (sore.ts); с 27 декабря 2026 (решение владельца) он называется «Обычная боль в мышцах»,
   над ним — «Травма: как <мышца>?», под ним — «Кажется, травма» (injury.ts); пока травма не позади, карточки «Растягивай мышцу» нет */
import { h, sv } from './dom.ts';
import { soreAsk } from './sore.ts';
import { injOn, injQuestions, showInjury } from './injury.ts';
import { render } from './render.ts';
import { S } from './state.ts';
import { warmStart } from './timer.ts';
import type { SvgEl } from './types.ts';

const A = { viewBox: '0 0 200 84', 'aria-hidden': 'true' };
/* сгибание на бицепс сбоку: внизу рука прямая, мышца вытянута — «растяжение»; вверх быстрее, вниз медленно */
const stretch = () => sv('svg', A,
  sv('circle', { cx: 74, cy: 11, r: 7, class: 'm-iron' }),
  sv('line', { x1: 74, y1: 20, x2: 74, y2: 54, class: 'm-bone' }),
  sv('line', { x1: 74, y1: 54, x2: 67, y2: 80, class: 'm-bone' }), sv('line', { x1: 74, y1: 54, x2: 81, y2: 80, class: 'm-bone' }),
  sv('line', { x1: 80, y1: 23, x2: 80, y2: 45, class: 'm-bone' }),
  sv('ellipse', { cx: 85, cy: 34, rx: 3.5, ry: 9, class: 'm-muscle' }),
  sv('g', { class: 'm-fore' }, sv('line', { x1: 80, y1: 45, x2: 80, y2: 66, class: 'm-bone' }), sv('rect', { x: 72, y: 65, width: 16, height: 7, rx: 2, class: 'm-iron' })),
  sv('circle', { cx: 80, cy: 45, r: 3, class: 'm-joint' }),
  sv('text', { x: 104, y: 38, class: 'm-cap m-blink' }, 'растяжение'),
  sv('text', { x: 104, y: 52, class: 'm-cap m-sub m-blink' }, 'внизу рука прямая'));
/* штанга: вниз три секунды — счёт 1, 2, 3, — вверх за одну */
const tempo = () => sv('svg', A,
  sv('g', { class: 'm-bar' }, sv('line', { x1: 30, y1: 14, x2: 120, y2: 14, class: 'm-bone' }), sv('rect', { x: 26, y: 3, width: 8, height: 22, rx: 2, class: 'm-iron' }), sv('rect', { x: 116, y: 3, width: 8, height: 22, rx: 2, class: 'm-iron' })),
  [1, 2, 3].map(i => sv('text', { x: 160, y: 46, class: 'm-num m-n' + i }, String(i))),
  sv('text', { x: 160, y: 44, class: 'm-num m-up' }, 'вверх'),
  sv('text', { x: 160, y: 70, class: 'm-cap m-mid' }, 'секунды вниз'));
/* подход: четыре повтора сделаны, ещё два мог бы — это запас */
const rir = () => sv('svg', A,
  [0, 1, 2, 3, 4, 5].map(i => sv('rect', { x: 26 + i * 25, y: 14, width: 19, height: 32, rx: 5, class: i < 4 ? 'm-rep m-r' + (i + 1) : 'm-rep m-left' })),
  sv('path', { d: 'M126 54v5h44v-5', class: 'm-brace' }),
  sv('text', { x: 148, y: 74, class: 'm-cap m-mid m-acc' }, 'запас 2'),
  sv('text', { x: 72, y: 74, class: 'm-cap m-mid' }, 'сделал 4'));
const ITEMS: [() => SvgEl, string, string][] = [
  [stretch, 'Растягивай мышцу', 'Опускай вес до полного растяжения, где упражнение это позволяет: низ жима, сгибания, тяги.'],
  [tempo, 'Опускай под контролем', 'Вниз — 2–3 секунды, без броска, вверх — уверенно.'],
  [rir, 'Считай запас', 'В конце подхода спроси себя, сколько ещё повторов сделал бы чисто, и запиши это в «Запас». Обычный подход — до запаса из цели. В силовом дне — повторы по плану, не больше, запас какой вышел.']
];
/** Карточки памятки: одни и те же в онбординге и в начале тренировки; hurt — есть травма: без «Растягивай мышцу» */
export const memoCards = (hurt = false) => h('div', { class: 'memo' }, ITEMS.slice(hurt ? 1 : 0).map(([art, t, p]) => h('div', { class: 'memo-i' }, art(), h('div', null, h('b', null, t), h('p', null, p)))));

/* экран поверх тренировки: он вне #view, поэтому перерисовка страницы его не трогает */
export function showMemo() {
  if (document.getElementById('memo-sheet')) return;
  const was = document.activeElement as HTMLElement | null;
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const shut = () => { sheet.remove(); document.removeEventListener('keydown', esc); };
  const again = () => { shut(); showMemo(); };                        // травма отмечена или снята: окно строится заново
  const link = h('button', { type: 'button', class: 'btn ghost sm inj-link', id: 'inj-past', 'aria-haspopup': 'dialog', onclick: () => showInjury(null, again) }, 'Кажется, травма');
  const sore = soreAsk(link);                                         // вопрос об обычной боли над памяткой (решение владельца, 6 декабря 2026; sore.ts)
  const inj = injQuestions(sore.paint, again);                        // вопрос о травме — над ним (решение владельца, 27 декабря 2026; injury.ts)
  const close = () => { shut(); if (was && was.isConnected) was.focus(); if (inj) { render(true); if (S.draft) warmStart(S.draft); } sore.done(); };
  const ok = h('button', { type: 'button', class: 'btn primary', id: 'memo-ok', onclick: close }, 'Понятно, начинаем');
  const sheet = h('div', { class: 'memo-sheet', id: 'memo-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': sore.el && !inj ? 'sore-h' : 'memo-h' },
    h('div', { class: 'memo-in' }, h('div', { class: 'eyebrow' }, 'Перед тренировкой'), inj, sore.el || link, h('h2', { id: 'memo-h' }, 'Памятка'), memoCards(injOn()), ok));
  document.body.appendChild(sheet);
  document.addEventListener('keydown', esc);
  ok.focus({ preventScroll: true });   // экран открывается сверху, Enter сразу закрывает
}
