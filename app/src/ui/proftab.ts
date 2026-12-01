/* Вкладка «Профили» (просьба владельца, 1 декабря 2026: «Настройку» — на две вкладки). В эталоне этого нет.
   С днями «День N» в меню вместо «Настройки» две вкладки: «Упражнения» (#setup — новое упражнение, снаряды и известные веса; setup.ts, vSetup)
   и за ней «Профили» (#profiles — профили: открыть, переименовать, добавить, удалить; «Данные»: «Сохранить» и «Загрузить»).
   Свёрнутой строки «Остальные настройки» больше нет: всё, что в ней было, — здесь, на виду.
   С таблицей дней эталона меню и «Настройка» — как в эталоне. */
import { h } from './dom.ts';
import { S, VIEWS } from './state.ts';
import { D } from './render.ts';
import { profilesCard, saveBackup } from './setup.ts';
import { importBox, pickBackup } from './importer.ts';
import { deviceNote } from './device.ts';
import { backupLine } from './remind.ts';
import { weekDays } from './platform.ts';

/** Пункты меню: [адрес, название]. С днями «День N» «Советов» нет (решение владельца, 25 ноября 2026), «Настройка» — это «Упражнения», за ней «Профили».
    Дни читаются у платформы, а не у таблицы дней: адрес разбирается при запуске, до того как загрузился профиль */
export function menu(): string[][] {
  if (weekDays()) return VIEWS;
  return VIEWS.filter(x => x[0] !== 'coach').flatMap(x => x[0] === 'setup' ? [['setup', 'Упражнения'], ['profiles', 'Профили']] : [x]);
}

/** «Данные»: две кнопки, «Сохранить» и «Загрузить» (просьба владельца, 28 ноября 2026), когда сохранялась последняя копия, загрузка копии с экрана */
function dataCard() {
  return h('section', { class: 'card', id: 'data-card' },
    h('div', { class: 'sec-h' }, h('div', null, h('h2', null, 'Данные'), h('p', { class: 'note' }, 'Записей в дневнике: ' + D.WA.length + '. Они хранятся на этом устройстве и никуда не отправляются.'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', id: 'backup-all', onclick: saveBackup }, 'Сохранить'),
      S.canWrite ? h('button', { class: 'btn', id: 'import-backup', onclick: pickBackup }, 'Загрузить') : null),
    h('p', { class: 'note', style: 'margin-top:8px' }, '«Сохранить» — файл со всеми профилями, программами, тренировками и весом тела. «Загрузить» — записи из такого файла: так их переносят на другое устройство и возвращают, если что-то сломается.'),
    h('p', { class: 'note', id: 'device-note', style: 'margin-top:6px' }, deviceNote()),
    backupLine(),
    importBox());
}

/** Вкладка «Профили»: профили и «Данные» */
export function vProfiles() {
  if (S.conn !== 'ready') return [];
  return [profilesCard(), dataCard()];
}
