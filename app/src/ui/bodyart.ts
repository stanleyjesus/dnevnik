/* Фигура мышц по рисунку владельца (просьба владельца, 3 декабря 2026: «поменяем силуэт на этот, а подпись мышц — как есть сейчас»).
   С днями «День N» вместо схемы bodymap.ts — рисунок атлета (bodyart-data.ts): мышцы — контуры поверх картинки, крашенные зоной нагрузки;
   подписи с числами — сбоку с линиями к мышцам, как у схемы: у вида спереди слева, у вида сзади справа, те же мышцы с подписью.
   Цвет зоны смешан со светом и тенью рисунка (theme.css), порядок строк подписей посчитан заранее так, чтобы линии не пересекались.
   Мышца вне расчёта без подходов не красится — видна сама картинка, у подписи пунктирный значок. Нажатие на мышцу или подпись выбирает её,
   карточка переворачивается на вид сзади (flipmap.ts). С bare (нагрузка программы на «Программе», progbody.ts) мышцы вне расчёта без подходов нет вовсе:
   ни контура, ни подписи — как на «Обзоре» (1 декабря 2026). */
import { C, sv, h } from './dom.ts';
import type { BodyOpts, SvgEl } from './types.ts';
import { ART } from './bodyart-data.ts';
import { flipCard } from './flipmap.ts';

const W = Math.max(ART.front.w, ART.back.w) + 220;   // ширина вида: фигура и столбец подписей с запасом на «Разгибатели спины 12.5»; у обоих видов одна, чтобы масштаб был один
export function artMap(vals: Record<string, number>, o: BodyOpts): HTMLElement {
  const off = (m: string) => !!o.ignore[m] && (vals[m] || 0) < o.z.opt;
  const zc = (m: string) => off(m) ? 'off' : C.zone(vals[m] || 0, o.z);
  const word = (m: string) => off(m) ? 'вне расчёта' : C.ZONE[C.zone(vals[m] || 0, o.z)].n;
  const gone = (m: string) => !!o.bare && off(m) && !(vals[m] > 0);
  const tip = (m: string) => C.MUSCLE[m].n + ': ' + C.fmt(vals[m] || 0, 1) + (o.week ? ' за эту неделю' : ' в неделю') + ' — ' + word(m);
  const pickOn = (el: SvgEl, m: string) => {
    if (!o.pick) return;
    el.addEventListener('click', () => o.pick!(m));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.pick!(m); } });
  };
  const figure = (side: 'front' | 'back', caption: string) => {
    const a = ART[side], left = side === 'front', fx = left ? W - a.w : 0, col = left ? fx : a.w;   // col — край фигуры со стороны подписей
    const shapes: SvgEl[] = [], labels: SvgEl[] = [];
    for (const [m, d] of a.m) {
      if (gone(m)) continue;
      const p = sv('path', { class: 'bm art z-' + zc(m) + (o.sel === m ? ' sel' : ''), d, role: 'button', tabindex: 0, 'aria-label': tip(m) }, sv('title', null, tip(m)));
      pickOn(p, m);
      shapes.push(p);
    }
    for (const [m, , at] of a.m) {
      if (!at || gone(m)) continue;
      const ax = fx + (left ? at[0] : 2 * a.axis - at[0]), ay = at[1], ly = at[2], lx = left ? col - 4 : col + 4;
      const knee = left ? Math.min(ax, lx + 16) : Math.max(ax, lx - 16);
      const t = sv('text', { class: 'bm-t' + (o.sel === m ? ' sel' : ''), x: left ? lx - 22 : lx + 22, y: ly + 5.5, 'text-anchor': left ? 'end' : 'start' }, C.MUSCLE[m].n + ' ', sv('tspan', { class: 'bm-v' }, C.fmt(vals[m] || 0, 1)));
      pickOn(t, m);
      labels.push(sv('path', { class: 'bm-lead', d: 'M' + lx + ' ' + ly + 'L' + knee + ' ' + ly + 'L' + ax + ' ' + ay }), sv('circle', { class: 'bm-dot', cx: ax, cy: ay, r: 2.6 }),
        sv('rect', { class: 'bm-key z-' + zc(m), x: left ? lx - 17 : lx + 5, y: ly - 6, width: 12, height: 12, rx: 3 }), t);
    }
    return h('figure', { class: 'bm-fig' }, sv('svg', { class: 'bm-art', viewBox: '0 0 ' + W + ' ' + a.h, role: 'group', 'aria-label': 'Нагрузка по мышцам, вид ' + caption },
      sv('image', { href: a.img, x: fx, y: 0, width: a.w, height: a.h }), sv('g', { class: 'art-z', transform: 'translate(' + fx + ' 0)' }, shapes), labels), h('figcaption', null, 'Вид ' + caption));
  };
  return flipCard(figure('front', 'спереди'), figure('back', 'сзади'), !!o.pick);
}
