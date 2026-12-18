/* Удалить профиль на «Настройке» → «Профили» (просьба владельца, 29 ноября 2026: «создал новый профиль и хочу удалить предыдущий»). В эталоне этого нет.
   Только с днями «День N». Удаление стирает с устройства тренировки, вес тела, программу и настройку профиля одной записью (data/profiles.ts, deleteProfile),
   поэтому сначала подтверждение прямо в строке профиля. Вернуть их можно только из резервной копии.
   С 18 декабря 2026 (просьба владельца: «кнопку сброса всего … после её нажатия пользователю будет показываться приложение, как будто он в первый раз
   в него заходит») удалить можно и открытый профиль: есть другие — открывается первый из них; он последний — сброс: стирается всё хранилище
   (resetAll), память браузера дневника и состояние мастера, и дневник открывается, как в первый раз, — пустой «Мой дневник» с туром на «Обзоре». */
import { $, h } from './dom.ts';
import { paths, S } from './state.ts';
import { dbErr, toast, toastT } from './toast.ts';
import { render, route } from './render.ts';
import { openProfile, saveT } from './storage.ts';
import { onbForget } from './onboard.ts';
import { platform } from './platform.ts';
import type { Profile } from './types.ts';

const asked = (p: Profile) => S.ui.confirm === 'delprof:' + p.id;
const others = (p: Profile) => S.profiles.filter(x => x.id !== p.id);

/* память браузера дневника — черновики идущих тренировок, отсчёт, разминка, дата последней копии, открытый профиль: в первый раз её нет */
function forgetDevice() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('td-')) localStorage.removeItem(k); } catch { /* хранилище браузера недоступно */ }
}

async function drop(p: Profile) {
  const open = p.id === S.profile, rest = others(p);
  if (open) { clearTimeout(saveT); S.draft = null; S.draftSaved = null; S.dirty = false; }   // черновик открытого профиля не должен записаться после удаления
  if (open && !rest.length) {
    try { S.profiles = await platform.resetAll(); } catch (e) { dbErr(e); return; }
    forgetDevice();
    onbForget();
    clearTimeout(toastT);
    const t = $('toast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }          // сообщение прежнего действия не переходит в первый вход
    Object.assign(S.ui, { confirm: null, backupAsk: false, slowAsk: false });
    history.replaceState(null, '', location.pathname + location.search);   // адрес первого входа — без вкладки: открывается «Обзор»
    route();
    openProfile(S.profiles[0].id);                                    // «Мой дневник», пустой: на «Обзоре» — тур первого входа (onboard.ts)
    return;
  }
  try { S.profiles = await platform.deleteProfile(p.id); } catch (e) { dbErr(e); return; }
  try { localStorage.removeItem(paths(p.id).draft); } catch { /* хранилище браузера недоступно */ }    // черновик его идущей тренировки на устройстве
  S.ui.confirm = null;
  if (open) openProfile(S.profiles[0].id);
  toast('Профиль удалён: ' + p.n);
  render(true);
}

/** Кнопка «Удалить» в строке профиля; пока спрашиваем подтверждение — её нет */
export const delButton = (p: Profile) => asked(p) ? null
  : h('button', { class: 'btn ghost sm danger', id: 'pr-del-' + p.id, 'aria-label': 'Удалить профиль: ' + p.n, onclick: () => { S.ui.confirm = 'delprof:' + p.id; render(true); } }, 'Удалить');

/* что будет после удаления: другой профиль откроется, последний — дневник начнётся заново */
const after = (p: Profile) => p.id !== S.profile ? 'Его тренировки, программа и настройка сотрутся с этого устройства.'
  : others(p).length ? 'Его тренировки, программа и настройка сотрутся с этого устройства, откроется профиль «' + others(p)[0].n + '».'
  : 'Все тренировки, программа и настройка сотрутся с этого устройства, и дневник начнётся заново — как в первый раз.';

/** Подтверждение под строкой профиля */
export const delAsk = (p: Profile) => !asked(p) ? null
  : h('div', { class: 'confirm', id: 'pr-ask' },
    h('p', null, 'Удалить профиль «' + p.n + '»? ' + after(p) + ' Вернуть их можно только из резервной копии.'),
    h('div', { class: 'row', style: 'margin-top:8px' },
      h('button', { class: 'btn danger', id: 'pr-del-go', onclick: () => drop(p) }, 'Удалить профиль'),
      h('button', { class: 'btn', id: 'pr-del-no', onclick: () => { S.ui.confirm = null; render(true); } }, 'Отмена')));
