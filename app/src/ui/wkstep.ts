/* Шаг веса упражнения на тренировке (просьба владельца, 18 декабря 2026: «во время тренировки можно было поменять шаг веса у упражнения, если там например
   необычный тренажер или блок и программа запомнила изменения для этого упражнения»). В эталоне этого нет.
   С днями «День N» у упражнения в идущей тренировке, следом за «Как делать», — «Шаг N кг». Нажатие открывает под шапкой поле шага: атлет вписывает шаг
   этого упражнения — тренажёр с плитками по 5 кг, блок с шагом 1 кг, — и дневник запоминает его в справочнике профиля (поле wstep, core/rules.ts, ownStep):
   следующие подходы, план, вес по ходу и разминка дальше идут этим шагом. Шаг, равный шагу снаряда, — снова шаг снаряда; «Как у снаряда» снимает свой шаг.
   Подходы, где ещё нет повторов и вес которых атлет не вписал сам, встают на сетку нового шага — к ближнему весу (live.ts, regrid).
   У лёгкого дня и дня техники шаг — их базового. У «Штанги», «EZ-грифа» и «Без снаряда» шаг всегда 2.5, у гиперэкстензии веса нет — кнопки там нет.
   Шаг меняет только округление веса, правила методики те же [В] */
import { $, C, h, toNum } from './dom.ts';
import { S } from './state.ts';
import { saveCfg, touch } from './storage.ts';
import { D, render } from './render.ts';
import { toast } from './toast.ts';
import { regrid } from './live.ts';
import { lowName } from '../core/starter.ts';
import { ownOf, stepHome } from '../core/rules.ts';
import type { Item, Workout } from '../core/types.ts';

/* открытое поле шага: тренировка и место упражнения в ней */
let open: { id: string; idx: number } | null = null;
const isOpen = (d: Workout, idx: number) => !!open && open.id === d.id && open.idx === idx;

/** Где задаётся шаг упражнения it в этой тренировке; null — кнопки нет */
const homeOf = (d: Workout, it: Item) => d.open && S.canWrite && !it.skip ? stepHome(D.cfg, it.ex) : null;
/** Шаг упражнения id сейчас, кг */
const stepNow = (id: string) => C.stepOf(D.W, D.cfg, id);
/** Шаг снаряда упражнения id, кг */
const gearStep = (id: string) => D.cfg.gear[C.gearOf(D.cfg, id)].step;

/** Кнопка «Шаг N кг» — в строку с названием упражнения, следом за «Как делать» */
export function stepBtn(d: Workout, it: Item, idx: number) {
  const home = homeOf(d, it);
  if (!home) return null;
  const on = isOpen(d, idx), v = stepNow(it.ex);
  return h('button', { type: 'button', class: 'btn ghost sm step-btn', id: 'wst-' + idx, 'aria-expanded': on ? 'true' : 'false', 'aria-label': 'Шаг веса ' + C.fmt(v, 3) + ' кг: ' + (on ? 'закрыть' : 'изменить'),
    onclick: (e: MouseEvent) => { e.stopPropagation(); open = on ? null : { id: d.id, idx }; render(true); if (!on) setTimeout(() => { const el = $('wst-in-' + idx) as HTMLInputElement | null; if (el) { el.focus(); el.select(); } }, 0); } }, 'Шаг ' + C.fmt(v, 3) + ' кг');
}

/** Под шапкой карточки: поле шага, «Сохранить», «Отмена» и «Как у снаряда», когда у упражнения свой шаг */
export function stepPanel(d: Workout, it: Item, idx: number) {
  if (!isOpen(d, idx)) return null;
  const home = homeOf(d, it);
  if (!home) { open = null; return null; }
  const own = ownOf(D.cfg, home) > 0, gs = gearStep(home), gn = D.cfg.gear[C.gearOf(D.cfg, home)].n;
  const inp = h('input', { class: 'num sm', type: 'text', inputmode: 'decimal', id: 'wst-in-' + idx, value: C.fmt(stepNow(it.ex), 3),
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); setStep(d, idx, home, (e.target as HTMLInputElement).value); } } }) as HTMLInputElement;
  return h('div', { class: 'stack wk-step', id: 'wst-box-' + idx },
    h('label', { class: 'sub', for: 'wst-in-' + idx }, 'Шаг веса, кг — только для этого упражнения, дневник запомнит'),
    h('div', { class: 'row', style: 'flex-wrap:nowrap;gap:8px' }, inp,
      h('button', { type: 'button', class: 'btn sm primary', id: 'wst-ok-' + idx, onclick: () => setStep(d, idx, home, inp.value) }, 'Сохранить'),
      h('button', { type: 'button', class: 'btn sm ghost', id: 'wst-no-' + idx, onclick: () => { open = null; render(true); } }, 'Отмена')),
    own ? h('button', { type: 'button', class: 'btn ghost sm', id: 'wst-gear-' + idx, onclick: () => setStep(d, idx, home, String(gs)) }, 'Как у снаряда «' + gn + '»: ' + C.fmt(gs, 3) + ' кг') : null);
}

/** Шаг упражнения home — значение поля val: свой шаг в справочник, шаг снаряда — свой шаг снимается; подходы без повторов — на сетку нового шага */
async function setStep(d: Workout, idx: number, home: string, val: string) {
  const v = toNum(val);
  if (!(v! > 0) || v! > 50) { toast('Шаг — число больше нуля, до 50 кг'); return; }
  const w = +v!.toFixed(3), mine = w !== gearStep(home);
  open = null;
  if (w === stepNow(home) && mine === ownOf(D.cfg, home) > 0) { render(true); return; }   // шаг тот же: ничего не меняется
  const ok = await saveCfg(raw => { const e = raw.ex[home]; if (!e) return; if (mine) e.wstep = w; else delete e.wstep; });
  if (!ok) { render(true); return; }
  for (const it of d.items) if (stepHome(S.cfg, it.ex) === home) regrid(it, C.stepOf(D.W, S.cfg, it.ex), S.cfg);   // D считается заново при перерисовке: новый шаг — уже в S.cfg
  touch();
  toast('Шаг сохранён: ' + lowName(C.exName(D.cfg, home)) + ' — ' + C.fmt(w, 3) + ' кг' + (mine ? '' : ', как у снаряда'));
  render(true);
  setTimeout(() => { const el = $('wst-' + idx); if (el) el.focus(); }, 0);
}
