/* Номер версии наверху приложения (просьба владельца, 3 декабря 2026; docs/01, раздел 14). В эталоне этого нет.
   «версия 1.0», «версия 1.0.1» … — мелкой серой подписью справа в шапке, на всех вкладках с днями «День N»: по ней на телефоне
   видно, дошло ли обновление сайта. Номер ставит сборка (scripts/build.mjs, appVersion): каждое слияние в main — +1 к третьей цифре,
   первые две — по слову владельца (deploy/version.json; выбор владельца «1.0.1, 1.0.2…», 3 декабря 2026).
   В шапке он — код этой сборки, а не запас браузера: открылась новая версия — виден новый номер. */
import { h } from './dom.ts';

declare const __APP_VER__: string;

/** Номер версии этой сборки: «1.0»; '' — код запущен не из сборки (тесты) */
export const APP_VER: string = typeof __APP_VER__ === 'string' ? __APP_VER__ : '';

/** Подпись справа в шапке: ставится один раз, дальше шапка её не трогает (paintTop в render.ts) */
export function verMark(): void {
  const top = document.querySelector('.top .wrap');
  if (!top || !APP_VER || document.getElementById('app-ver')) return;
  top.appendChild(h('span', { id: 'app-ver', class: 'app-ver', title: 'Версия приложения' }, 'версия ' + APP_VER));
}
