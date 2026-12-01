/* «Капля» в меню (новый дизайн, решение владельца 26 ноября 2026; стили — theme.css): подсветка раздела в нижней панели перетекает
   к нажатому разделу — передний край быстрее, задний догоняет, капля чуть сплющивается. Вкладки перерисовываются целиком при каждом
   нажатии, поэтому капля живёт рядом с ними, в самой панели, а не в #tabs. «Уменьшить движение» в системе — без перетекания */
const LEAD = 'cubic-bezier(.3,1.45,.45,1)', TRAIL = 'cubic-bezier(.55,0,.25,1)';

export function tabDrop() {
  const nav = document.querySelector<HTMLElement>('nav.tabs'), wrap = document.getElementById('tabs');
  if (!nav || !wrap || nav.querySelector('.tblob')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const blob = document.createElement('i');
  blob.className = 'tblob'; blob.setAttribute('aria-hidden', 'true');
  nav.prepend(blob); nav.classList.add('has-drop');
  let cur = -1, live = false;
  const place = (animate: boolean) => {
    const links = [...wrap.querySelectorAll('a')], i = links.findIndex(a => a.getAttribute('aria-current') === 'page');
    if (i < 0) { blob.style.opacity = '0'; cur = -1; return; }
    const n = nav.getBoundingClientRect(), r = links[i]!.getBoundingClientRect(), b = nav.clientLeft;
    const dir = cur < 0 ? 0 : Math.sign(i - cur), still = !animate || reduce.matches || !dir;
    blob.style.transition = still ? 'none'
      : dir > 0 ? 'right .34s ' + LEAD + ', left .46s ' + TRAIL + ' .07s'
        : 'left .34s ' + LEAD + ', right .46s ' + TRAIL + ' .07s';
    blob.style.left = (r.left - n.left - b) + 'px'; blob.style.right = (n.right - r.right - b) + 'px'; blob.style.opacity = '1';
    if (!still && blob.animate) blob.animate([{ top: '5px', bottom: '5px' }, { top: '8px', bottom: '8px', offset: .4 }, { top: '4px', bottom: '4px', offset: .75 }, { top: '5px', bottom: '5px' }], { duration: 560, easing: 'ease-out' });
    cur = i;
  };
  /* Вкладок больше, чем помещается на телефоне (с 1 декабря 2026 их восемь: «Настройка» — это «Упражнения» и «Профили»), панель листается вбок.
     Вкладки рисуются заново при каждой перерисовке, и панель при этом уезжает в начало: она возвращается туда, где была, а открытая вкладка,
     если она за краем или под гаснущим краем, выезжает целиком. Край панели гаснет только с той стороны, где есть ещё вкладки (theme.css) */
  const FADE = 30;
  let keep = 0, shown = '', mine = false;
  const edges = () => { const max = wrap.scrollWidth - wrap.clientWidth; wrap.classList.toggle('more-l', wrap.scrollLeft > 1); wrap.classList.toggle('more-r', wrap.scrollLeft < max - 1); };
  const scrollTo = (x: number) => { const max = Math.max(0, wrap.scrollWidth - wrap.clientWidth), v = Math.max(0, Math.min(max, Math.round(x))); if (v !== wrap.scrollLeft) { mine = true; wrap.scrollLeft = v; } };
  const reveal = () => {
    scrollTo(keep);
    const a = wrap.querySelector('a[aria-current="page"]'), id = a ? a.getAttribute('href') || '' : '';
    if (a && id !== shown) {
      const w = wrap.getBoundingClientRect(), r = a.getBoundingClientRect();
      if (r.right > w.right - FADE) scrollTo(wrap.scrollLeft + r.right - w.right + FADE);
      else if (r.left < w.left + FADE) scrollTo(wrap.scrollLeft - (w.left + FADE - r.left));
    }
    shown = id; keep = wrap.scrollLeft; edges();
  };
  new MutationObserver(() => { reveal(); place(live); }).observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  wrap.addEventListener('scroll', () => { edges(); if (mine) { mine = false; return; } keep = wrap.scrollLeft; place(false); }, { passive: true });
  addEventListener('resize', () => { edges(); place(false); });
  /* шрифт догружается позже первой отрисовки — ширина вкладок меняется */
  if (document.fonts) void document.fonts.ready.then(() => { shown = ''; reveal(); place(false); });
  reveal(); place(false); live = true;
}
