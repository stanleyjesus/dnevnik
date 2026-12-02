/* «Топ упражнения» на «Обзоре» (просьба владельца, 2 декабря 2026). В эталоне этого нет: там блок «Базовые» стоит под следующей тренировкой
   и показывает упражнения по проценту. С днями «День N» блок стоит над следующей тренировкой и называется «Топ упражнения»: в нём до трёх
   упражнений, которые атлет выбрал сам (поле fav настройки профиля), а пока он ничего не выбирал — базовые в силовой роли, как раньше «Базовые»
   (они есть у «Силы» и «Гибрида»; в «Массе» их нет, и блок — три карточки «Добавь любимое упражнение»). Свободное место — карточка с плюсом:
   нажатие открывает список упражнений программы и журнала. «Изменить» — у карточек крестик «Убрать». Выбор хранится в настройке профиля
   и уходит в резервную копию вместе с ней. Здесь — что стоит в блоке и что можно выбрать; сам блок — favbox.ts. Расчёта нет */
import { C } from './dom.ts';
import { byPct } from '../core/rules.ts';
import type { Cfg, ExStat, Workout } from '../core/index.ts';
import type { RawCfg } from './types.ts';

/** Сколько упражнений в блоке: столько карточек с плюсом у пустого блока (просьба владельца) */
export const FAV_MAX = 3;

/** Упражнения программы по дням, без лёгких дней: в порядке дней, каждое один раз */
export function progIds(W: Workout[], cfg: Cfg) {
  const cur = C.currentSlots(W, cfg);
  return [...new Set(C.SLOTS.flatMap(sl => (cur[sl.id] || []).map(e => e.ex)))].filter(id => !C.isLight(cfg, id));
}
/** Что в блоке, пока атлет ничего не выбрал: базовые в силовой роли — с записями (как прежние «Базовые») и те, что в программе, но ещё без записей */
export function favDefault(cfg: Cfg, stats: ExStat[], prog: string[]) {
  const done = stats.filter(s => byPct(cfg, s.id) && s.active).map(s => s.id);
  return done.concat(prog.filter(id => byPct(cfg, id) && !done.includes(id) && !stats.some(s => s.id === id && s.active)));
}
/** Что в блоке: выбор атлета (то, чего уже нет ни в справочнике, ни в журнале, пропускается) или по умолчанию */
export function favIds(raw: RawCfg | null | undefined, cfg: Cfg, stats: ExStat[], prog: string[]) {
  const mine = raw && Array.isArray(raw.fav) ? raw.fav : null;
  if (!mine) return favDefault(cfg, stats, prog);
  return [...new Set(mine.filter(id => typeof id === 'string' && (!!cfg.ex[id] || stats.some(s => s.id === id))))];
}
/** Что можно выбрать в карточке с плюсом: упражнения программы, потом остальные из журнала по названию; без лёгких дней и того, что уже в блоке */
export function favPool(cfg: Cfg, stats: ExStat[], prog: string[], shown: string[]) {
  const inProg = prog.filter(id => !shown.includes(id));
  const more = stats.map(s => s.id).filter(id => !prog.includes(id) && !shown.includes(id) && !C.isLight(cfg, id))
    .sort((a, b) => C.exName(cfg, a).localeCompare(C.exName(cfg, b), 'ru'));
  return { prog: inProg, more };
}
