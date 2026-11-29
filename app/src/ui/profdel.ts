/* Удалить профиль на «Настройке» → «Профили» (просьба владельца, 29 ноября 2026: «создал новый профиль и хочу удалить предыдущий»). В эталоне этого нет.
   Только с днями «День N» и только профиль, который сейчас не открыт: открытый удалить нельзя, значит, и единственный.
   Удаление стирает с устройства тренировки, вес тела, программу и настройку профиля одной записью (data/profiles.ts, deleteProfile),
   поэтому сначала подтверждение прямо в строке профиля. Вернуть их можно только из резервной копии. */
import { h } from './dom.ts';
import { paths, S } from './state.ts';
import { dbErr, toast } from './toast.ts';
import { render } from './render.ts';
import { platform } from './platform.ts';
import type { Profile } from './types.ts';

const asked = (p: Profile) => S.ui.confirm === 'delprof:' + p.id;

async function drop(p: Profile) {
  try { S.profiles = await platform.deleteProfile(p.id); } catch (e) { dbErr(e); return; }
  try { localStorage.removeItem(paths(p.id).draft); } catch { /* хранилище браузера недоступно */ }    // черновик его идущей тренировки на устройстве
  S.ui.confirm = null;
  toast('Профиль удалён: ' + p.n);
  render(true);
}

/** Кнопка «Удалить» в строке профиля; пока спрашиваем подтверждение — её нет */
export const delButton = (p: Profile) => asked(p) ? null
  : h('button', { class: 'btn ghost sm danger', id: 'pr-del-' + p.id, 'aria-label': 'Удалить профиль: ' + p.n, onclick: () => { S.ui.confirm = 'delprof:' + p.id; render(true); } }, 'Удалить');

/** Подтверждение под строкой профиля */
export const delAsk = (p: Profile) => !asked(p) ? null
  : h('div', { class: 'confirm', id: 'pr-ask' },
    h('p', null, 'Удалить профиль «' + p.n + '»? Его тренировки, программа и настройка сотрутся с этого устройства. Вернуть их можно только из резервной копии.'),
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'btn danger', id: 'pr-del-go', onclick: () => drop(p) }, 'Удалить профиль'),
      h('button', { class: 'btn', id: 'pr-del-no', onclick: () => { S.ui.confirm = null; render(true); } }, 'Отмена')));
