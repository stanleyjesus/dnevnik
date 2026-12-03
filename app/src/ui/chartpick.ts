/* Графики на телефоне (просьба владельца, 3 декабря 2026: «если нажать на зону точки на графике, он её не выделяет»).
   У эталона подсказка графика шла за указателем мыши (charts.ts): нажатие пальцем без движения указатель не двигает, а поднятый палец
   сразу «уходит» с графика — подсказка пряталась или показывала прежнюю точку. Теперь нажатие выбирает точку или столбец под пальцем,
   ведение пальцем вбок — соседние, а подсказка, открытая пальцем, остаётся, пока не нажали мимо графика. Мышью — как у эталона */
const kept = new WeakSet<HTMLElement>();

/** подсказку графика host, открытую пальцем, убирает нажатие мимо него (off прячет подсказку); перерисованный график ничего не прячет */
export function keepTip(host: HTMLElement, off: () => void) {
  if (kept.has(host)) return;
  kept.add(host);
  const away = (e: Event) => {
    if (host.isConnected && host.contains(e.target as Node)) return;
    document.removeEventListener('pointerdown', away, true);
    kept.delete(host);
    if (host.isConnected) off();
  };
  document.addEventListener('pointerdown', away, true);
}
