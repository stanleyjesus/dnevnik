/* Идущая тренировка каруселью (просьба владельца, 28 ноября 2026). В эталоне этого нет.
   С днями «День N» после «Начать тренировку» упражнения идут карточками карусели (carousel.ts): по центру — одно упражнение,
   по бокам — края соседних, сверху — полосы по числу упражнений; сделанные упражнения отмечены на полосах. Сначала открыто первое
   несделанное упражнение. Кнопка «Следующее упражнение» под карточкой листает дальше (до 3 декабря 2026 «не делал» сразу открывал следующее;
   с того дня кнопки «не делал» в идущей тренировке нет, просьба владельца: упражнение без подходов отмечается «не делал» при «Завершить»).
   Сам дневник после ввода повторов не листает: за повторами последнего подхода идёт его запас, и атлет уходит с карточки сам.
   Последняя карточка — последнее упражнение: карточки «Конец тренировки» с 3 декабря 2026 нет (просьба владельца) — тренировку завершают
   кнопки внизу экрана (more.ts), а у последнего упражнения нет и кнопки «К завершению». Шапки с датой, днём программы и неделей нет: день и дата выбраны до старта.
   Открытая карточка помнится, пока идёт та же тренировка; после перезагрузки страницы — снова первое несделанное упражнение.
   Записан подход — отсчёт отдыха (решение владельца, 1 декабря 2026; timer.ts): с 2 декабря 2026 — ячейкой в строке подхода, когда записаны повторы
   и запас или атлет ушёл из строки с повторами; «Следующее упражнение» отдых обнуляет, под часами его нет (просьбы владельца, 2 декабря 2026) */
import { h } from './dom.ts';
import { carousel } from './carousel.ts';
import { restOff, timerEdit, timerPaint, timerSeen } from './timer.ts';
import type { Car } from './carousel.ts';
import type { Item, Workout } from '../core/index.ts';
import type { Kid } from './types.ts';

let at: (Car & { id: string }) | null = null;
let open: ((i: number) => void) | null = null;
let map: number[] = [];                                                 // карточка карусели → номер упражнения тренировки: ушедших по боли и из-за травмы в карусели нет (sore.ts, injury.ts)

/** Упражнение сделано: в каждом подходе записаны повторы, или оно отмечено «не делал»; подходы, которые после записанных ушли в замену (wkswap.ts), не ждут повторов */
export const exDone = (it: Item) => !!it.skip || (it.sets.length > 0 && it.sets.every(s => s.r != null || !!s.skip));
/** Открытая карточка тренировки d: в новой тренировке и после перезагрузки — первое несделанное упражнение, а когда сделано всё — последнее */
function carOf(d: Workout): Car {
  /* тренировка узнаётся по номеру и времени старта: номер — это дата, и отменённая тренировка и новая того же дня его делят —
     новая открывалась на карточке, до которой долистали в отменённой (замечание владельца, 29 ноября 2026) */
  const key = d.id + '@' + (d.began || 0);
  if (!at || at.id !== key) { const i = map.findIndex(k => !!d.items[k] && !exDone(d.items[k])); at = { id: key, day: i < 0 ? Math.max(0, map.length - 1) : i }; }
  return at;
}
/** после перерисовки открыто упражнение за idx (замена «в программе», wkswap.ts) */
export function wkNext(d: Workout, idx: number) { const j = map.indexOf(idx); carOf(d).day = (j < 0 ? idx : j) + 1; }

/** Из тренировки ушли упражнения (травма, injury.ts): открыто первое несделанное */
export function wkFresh() { at = null; }

/* название упражнения на крае карточки — вертикальной строкой: длинное укорачивается */
const short = (t: string) => t.length > 24 ? t.slice(0, 23).trimEnd() + '…' : t;

/** Карусель тренировки: cards — карточки упражнений, names — их названия, ix — номера их упражнений в d.items (без ушедших по боли и из-за травмы),
    foot — что стоит под «Следующее упражнение» («Кажется, травма», injury.ts) */
export function workCar(d: Workout, cards: HTMLElement[], names: string[], ix: number[] = cards.map((_, i) => i), foot?: (idx: number) => HTMLElement | null): Kid[] {
  map = ix;
  const n = cards.length, o = carOf(d);
  cards.forEach((c, i) => { if (i < n - 1) c.appendChild(h('div', { class: 'row wk-next' },
    h('button', { type: 'button', class: 'btn', id: 'wk-next-' + i, onclick: (e: MouseEvent) => { e.stopPropagation(); restOff(); if (open) open(i + 1); } }, 'Следующее упражнение'))); const f = foot ? foot(ix[i]) : null; if (f) c.appendChild(f); });
  const [bar, car] = carousel(cards, o, { id: 'wk-ex', dot: i => 'wk-dot-' + i, lab: i => (i + 1) + '. ' + short(names[i]), aria: 'Упражнения тренировки', ref: f => { open = f; }, go: timerPaint }) as [HTMLElement | null, HTMLElement];
  car.classList.add('wk-car');
  if (bar) bar.classList.add('wk-dots');
  /* сделано ли упражнение — следом за вводом: полоса отмечена, кнопка «дальше» становится главной */
  /* после «Добавить упражнение» нажатие доходит и до прежней карусели, которую перерисовка уже убрала: у неё карточек меньше, чем упражнений */
  const mark = () => { if (car.isConnected || !car.parentNode) cards.forEach((c, i) => {
    const it = d.items[map[i]], ok = !!it && exDone(it), b = c.querySelector('.wk-next .btn');
    if (bar && bar.children[i]) bar.children[i].toggleAttribute('data-done', ok);
    if (b) b.classList.toggle('primary', ok);
  }); };
  car.addEventListener('input', mark);
  car.addEventListener('click', mark);                                    // «Все по N» у подходов по проценту ставит повторы без ввода
  mark();
  /* у подхода появились повторы — отсчёт отдыха (timer.ts); подходы, записанные до этой перерисовки, его не запускают */
  timerSeen(d);
  const rest = () => { if (car.isConnected) timerEdit(d); };
  car.addEventListener('input', rest);
  car.addEventListener('click', rest);
  /* ушёл из строки подхода, где записаны повторы, а запас пустой (как по методике), — отдых тоже начинается (ячейка отдыха — rt-<упражнение>-<подход>) */
  car.addEventListener('focusout', e => {
    const row = (e.target as Element).closest('.set'), to = e.relatedTarget as Node | null, rc = row && row.querySelector('.rest-c');
    if (!car.isConnected || !rc || row!.classList.contains('warm') || (to && row!.contains(to))) return;   // у строки разминки отдых начинает галка (warmup.ts)
    timerEdit(d, rc.id.slice(3).replace('-', ':'));
  });
  return [bar, car];
}
