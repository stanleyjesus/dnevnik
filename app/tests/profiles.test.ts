/* Удаление профиля (просьба владельца, 29 ноября 2026): стираются все записи профиля и только они, последний профиль не удаляется,
   удалённый «Мой дневник» не возвращается пустым — ни при чтении списка, ни после выгрузки и загрузки копии.
   Последний профиль удаляется сбросом (просьба владельца, 18 декабря 2026): хранилище пустое, как в первый раз, — один пустой «Мой дневник». */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKENDS, seedBackup } from './helpers.ts';
import { exportBackup, importBackup } from '../src/data/backup.ts';
import { deleteProfile, profilesDoc, profilesFromDoc, readProfiles, resetAll } from '../src/data/profiles.ts';
import { StoreError } from '../src/store/types.ts';
import type { Store } from '../src/store/types.ts';

const ME = { id: 'me', n: 'Мой дневник' }, P2 = { id: 'p2', n: 'Второй профиль' };
/* все пути хранилища, кроме списка профилей */
const keys = async (s: Store) => {
  const out: string[] = [];
  for (const c of ['config', 'workouts', 'body', 'notes', 'workouts_p2', 'body_p2']) for (const d of await s.list(c)) out.push(c + '/' + d.id);
  return out.filter(k => k !== 'config/profiles').sort();
};

test('список профилей: «Мой дневник» есть всегда, кроме списка, из которого его удалили', () => {
  assert.deepEqual(profilesFromDoc(null), [ME]);
  assert.deepEqual(profilesFromDoc({ list: [P2] }), [ME, P2], 'список без «Моего дневника» и без пометки — как у эталона: он добавляется');
  assert.deepEqual(profilesFromDoc({ list: [P2], me: false }), [P2]);
  assert.deepEqual(profilesFromDoc({ list: [], me: false }), [ME], 'пустой список — снова «Мой дневник»');
  assert.deepEqual(profilesDoc([ME, P2]), { list: [ME, P2] }, 'список с «Моим дневником» хранится как у эталона');
  assert.deepEqual(profilesDoc([P2]), { list: [P2], me: false });
});

for (const b of BACKENDS) {
  test(b.name + ': удаление второго профиля стирает его записи и только их', async () => {
    const s = await b.open(), src = seedBackup();
    src.profiles[1].workouts = src.profiles[0].workouts.slice(0, 3).map(w => ({ ...w, open: w === src.profiles[0].workouts[2] || undefined }));
    src.profiles[1].body = [{ id: '2025-11-02', date: '2025-11-02', kg: 80 }];
    src.profiles[1].coach = { text: 'разбор', at: '2025-11-11', q: '' };
    await importBackup(s, src);
    const before = await keys(s);
    assert.deepEqual(await deleteProfile(s, 'p2'), [ME]);
    assert.deepEqual(await readProfiles(s), [ME]);
    assert.deepEqual(await s.get('config/profiles'), { list: [ME] });
    assert.deepEqual(await keys(s), before.filter(k => !/^(config\/p2|workouts_p2\/|body_p2\/|notes\/coach_p2)/.test(k)), 'у первого профиля всё на месте');
    assert.equal((await s.list('workouts')).length, 24);
    assert.deepEqual(await s.list('workouts_p2'), []);
    assert.deepEqual(await s.list('body_p2'), []);
    assert.equal(await s.get('config/p2'), null);
    assert.equal(await s.get('notes/coach_p2'), null);
    s.close();
  });

  test(b.name + ': удалённый «Мой дневник» не возвращается пустым — и после копии туда и обратно', async () => {
    const s = await b.open(), src = seedBackup();
    await importBackup(s, src);
    assert.deepEqual(await deleteProfile(s, 'me'), [P2]);
    assert.deepEqual(await readProfiles(s), [P2]);
    assert.deepEqual(await s.list('workouts'), []);
    assert.equal(await s.get('config/main'), null);
    assert.ok(await s.get('config/p2'), 'настройка второго профиля на месте');
    const copy = await exportBackup(s, new Date(src.exportedAt));
    assert.deepEqual(copy.profiles.map(p => p.id), ['p2']);
    await importBackup(s, src);                                       // другая копия: «Мой дневник» снова есть
    assert.deepEqual(await readProfiles(s), [ME, P2]);
    await importBackup(s, copy);                                      // своя копия без него — без него
    assert.deepEqual(await readProfiles(s), [P2]);
    assert.deepEqual(await s.list('workouts'), []);
    s.close();
  });

  test(b.name + ': последний профиль не удаляется, неизвестный — ничего не меняет', async () => {
    const s = await b.open();
    await importBackup(s, seedBackup());
    await deleteProfile(s, 'me');
    const before = await keys(s);
    await assert.rejects(deleteProfile(s, 'p2'), (e: unknown) => e instanceof StoreError && e.code === 'last_profile');
    assert.deepEqual(await deleteProfile(s, 'p9'), [P2]);
    assert.deepEqual(await readProfiles(s), [P2]);
    assert.deepEqual(await keys(s), before);
    s.close();
  });

  test(b.name + ': сброс — хранилище пустое, как в первый раз, с одним пустым «Моим дневником»', async () => {
    const s = await b.open(), src = seedBackup();
    await importBackup(s, src);
    await deleteProfile(s, 'me');                                     // последний — второй профиль, «Мой дневник» удалён раньше (me: false)
    assert.deepEqual(await resetAll(s), [ME]);
    assert.deepEqual(await readProfiles(s), [ME], 'пометки me: false больше нет: «Мой дневник» снова есть, как в первый раз');
    assert.equal(await s.get('config/profiles'), null, 'списка профилей в хранилище нет');
    assert.deepEqual(await keys(s), [], 'ни тренировок, ни веса тела, ни настройки, ни разбора');
    for (const c of ['workouts', 'workouts_p2', 'body', 'body_p2']) assert.deepEqual(await s.list(c), [], c);
    const copy = await exportBackup(s, new Date(src.exportedAt));
    assert.deepEqual(copy.profiles.map(p => [p.id, p.workouts.length, p.body.length]), [['me', 0, 0]], 'копия после сброса — один пустой профиль');
    await importBackup(s, src);                                       // и копия на пустое хранилище ложится, как в первый раз
    assert.deepEqual(await readProfiles(s), [ME, P2]);
    assert.equal((await s.list('workouts')).length, 24);
    s.close();
  });
}
