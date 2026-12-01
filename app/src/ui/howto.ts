/* «Как делать» (просьба владельца, 29 ноября 2026). В эталоне этого нет.
   С днями «День N» в идущей тренировке у упражнения, которое знает встроенный справочник, рядом с названием — кнопка «Как делать».
   Она открывает экран поверх тренировки: рисунок начального и конечного положения, если он есть, и три строки о технике.
   Постоянной картинки на карточке нет: она заняла бы место у веса и повторов. Рисунок, который не загрузился (нет сети и его
   ещё нет в запасе браузера), просто не показывается — остаётся текст. Экран вне #view: перерисовка страницы его не трогает */
import { h } from './dom.ts';
import { howTo } from '../core/howto.ts';

/* лицензия рисунков: из репозитория Everkinetic — 4.0, с Викисклада — 3.0 (howto/README.md) */
const LICENSE = (cc3?: boolean) => 'https://creativecommons.org/licenses/by-sa/' + (cc3 ? '3.0' : '4.0') + '/deed.ru';

/** Кнопка «Как делать» для упражнения id с названием name; null — дневник не знает, как его делать */
export function howBtn(id: string, name: string, idx: number | string) {
  const how = howTo(id, name);
  if (!how) return null;
  return h('button', { type: 'button', class: 'btn ghost sm howto-btn', id: 'howto-' + idx, 'aria-haspopup': 'dialog', onclick: (e: MouseEvent) => { e.stopPropagation(); showHow(id, name); } }, 'Как делать');
}

/** Та же кнопка своей строкой под названием: в мастере на шаге «Программа» (просьба владельца, 1 декабря 2026; builtday.ts, progDay в program.ts) */
export function howRow(id: string, name: string, idx: string) {
  const b = howBtn(id, name, idx);
  return b ? h('div', { class: 'howto-row' }, b) : null;
}

/* рисунок положения: не загрузился — пропадает вместе с подписью */
const pic = (src: string, cap: string) => h('figure', { class: 'howto-fig' },
  h('img', { src, alt: cap, loading: 'lazy', decoding: 'async', onerror: (e: Event) => { (e.target as HTMLElement).closest('figure')!.remove(); } }),
  h('figcaption', null, cap));

/** Экран «Как делать» поверх тренировки */
export function showHow(id: string, name: string) {
  const how = howTo(id, name);
  if (!how || document.getElementById('howto-sheet')) return;
  const was = document.activeElement as HTMLElement | null;
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const close = () => { sheet.remove(); document.removeEventListener('keydown', esc); if (was && was.isConnected) was.focus({ preventScroll: true }); };
  const ok = h('button', { type: 'button', class: 'btn primary', id: 'howto-ok', onclick: close }, 'Понятно');
  const sheet = h('div', { class: 'memo-sheet howto-sheet', id: 'howto-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'howto-h' },
    h('div', { class: 'memo-in' }, h('div', { class: 'eyebrow' }, 'Как делать'), h('h2', { id: 'howto-h' }, name),
      how.pic ? h('div', { class: 'howto-pics' }, pic('howto/' + how.pic + '-1.svg', 'Растяжение'), pic('howto/' + how.pic + '-2.svg', 'Сокращение')) : null,
      how.pic && how.near ? h('p', { class: 'sub howto-near' }, how.near) : null,
      h('ol', { class: 'howto-steps' }, how.t.map(s => h('li', null, s))),
      how.pic ? h('p', { class: 'src howto-src' }, 'Рисунки: Everkinetic, ', h('a', { href: LICENSE(how.cc3), target: '_blank', rel: 'noopener' }, 'CC BY-SA ' + (how.cc3 ? '3.0' : '4.0')), '.') : null,
      ok));
  document.body.appendChild(sheet);
  document.addEventListener('keydown', esc);
  ok.focus({ preventScroll: true });
}
