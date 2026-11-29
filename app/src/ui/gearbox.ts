/* Снаряд на «Настройке» — раскрывающаяся группа (просьба владельца, 29 ноября 2026). В эталоне этого нет.
   С днями «День N» на вкладке не длинный список упражнений, а строка на снаряд: название и число упражнений. Внутри — шаг веса,
   упражнения и «Добавить», как раньше (setup.ts, gearBlock). На входе во вкладку все группы свёрнуты; раскрытая остаётся раскрытой,
   пока работаешь на вкладке: экран после каждого сохранения рисуется заново. С таблицей дней эталона снаряды — как в эталоне. */
import { C, h } from './dom.ts';
import type { Kid } from './types.ts';

const open = new Set<string>();
/* ушёл с вкладки — при возвращении всё снова свёрнуто */
if (typeof addEventListener === 'function') addEventListener('hashchange', () => open.clear());

/** Группа снаряда g: в строке title и n упражнений; body — что внутри. Группа «без снаряда» — на всю ширину, её число — #gear-loose-n */
export function foldBox(g: string, title: string, n: number, ...body: Kid[]) {
  const none = g === C.NO_GEAR;
  return h('details', { class: 'pday gear-box' + (none ? ' gear-loose' : ''), id: 'gear-' + g, open: open.has(g), ontoggle: e => { if (e.target.open) open.add(g); else open.delete(g); } },
    h('summary', null, h('b', null, title), h('span', { class: 'cnt', id: none ? 'gear-loose-n' : null }, ' ' + n)), ...body);
}
