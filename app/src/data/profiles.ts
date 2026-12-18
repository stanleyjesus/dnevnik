/* Профили дневника: список лежит в config/profiles → { list: [{ id, n }] }. Без документа есть один профиль — «Мой дневник».
   Первый профиль (me) удалить можно (просьба владельца, 29 ноября 2026): тогда в документе рядом со списком — me: false,
   иначе дневник вернул бы «Мой дневник» пустым, как список, сохранённый без него до удаления.
   Последний профиль удаляется сбросом (просьба владельца, 18 декабря 2026): стирается всё хранилище, и дневник — как в первый раз (resetAll). */
import type { Doc, Store, WriteOp } from '../store/types.ts';
import { StoreError } from '../store/types.ts';
import { ME, PROFILES_DOC, paths, validProfileId } from './paths.ts';

export interface Profile { id: string; n: string }
export const DEFAULT_NAME = 'Мой дневник';

/** Список профилей так, как его читает дневник: неверные записи отбрасываются, имя не длиннее 40 знаков;
    профиль me есть всегда, кроме списка, из которого его удалили (me: false), — пока в нём есть хотя бы один профиль */
export function profilesFromDoc(doc: Doc | null): Profile[] {
  const raw: unknown[] = doc && Array.isArray(doc.list) ? doc.list : [];
  const list = raw.filter((p): p is Doc => !!p && typeof p === 'object' && validProfileId(String((p as Doc).id)))
    .map(p => ({ id: String(p.id), n: String(p.n || p.id).slice(0, 40) }));
  return list.some(p => p.id === ME) || (doc && doc.me === false && list.length) ? list : [{ id: ME, n: DEFAULT_NAME }].concat(list);
}

/** Документ списка профилей: без профиля me в списке — с пометкой me: false, чтобы он не вернулся пустым */
export const profilesDoc = (list: Profile[]): Doc => list.some(p => p.id === ME) ? { list } : { list, me: false };

export const readProfiles = async (store: Store): Promise<Profile[]> => profilesFromDoc(await store.get(PROFILES_DOC));

/** Удаляет профиль вместе со всеми его записями — тренировками (и идущей), весом тела, настройкой с программой и разбором —
    одной записью: либо целиком, либо никак. Последний профиль не удаляется. Возвращает список, который остался */
export async function deleteProfile(store: Store, id: string): Promise<Profile[]> {
  const list = await readProfiles(store), rest = list.filter(p => p.id !== id);
  if (rest.length === list.length) return list;
  if (!rest.length) throw new StoreError('last_profile', 'Последний профиль удалить нельзя');
  const pt = paths(id), [ws, bs] = await Promise.all([store.list(pt.w), store.list(pt.body)]);
  const ops: WriteOp[] = [{ path: PROFILES_DOC, data: profilesDoc(rest) }, { path: pt.cfg, data: null }, { path: pt.coach, data: null }];
  for (const d of ws) ops.push({ path: pt.w + '/' + d.id, data: null });
  for (const d of bs) ops.push({ path: pt.body + '/' + d.id, data: null });
  await store.batch(ops);
  return rest;
}

/** Удаление последнего профиля — сброс (просьба владельца, 18 декабря 2026: «после её нажатия пользователю будет показываться приложение,
    как будто он в первый раз в него заходит»): стирается всё хранилище одной записью — все профили, их тренировки, вес тела, настройка и разбор.
    Остаётся то, что видит первый вход: один пустой «Мой дневник» без документа списка. Возвращает этот список */
export async function resetAll(store: Store): Promise<Profile[]> {
  await store.batch([], { wipe: true });
  return profilesFromDoc(null);
}
