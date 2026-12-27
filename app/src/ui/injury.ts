/* «Кажется, травма» (решение владельца, 27 декабря 2026; core/injury.ts; docs/03, раздел 39). В эталоне этого нет, только с днями «День N».
   Экраны:
   - в идущей тренировке под «Следующее упражнение» — «Кажется, травма» (у упражнения, которое идёт лёгким весом после травмы, — «Заболело»): окно,
     где болит, когда болит и не было ли опасных признаков. От каких упражнений отказаться, решает дневник, списка в окне нет (решение владельца);
   - перед каждой тренировкой, которую травма задевает, наверху окна памятки — «Травма: как <мышца>?» с ответами «Болит», «Тянет», «Не болит».
     План меняется сразу за ответом; без ответа — без нагрузки, как «Болит», но ступень и счёт боли от этого не меняются;
   - там же, под «Обычной болью в мышцах» (sore.ts), — «Кажется, травма» для травмы, которую получил раньше: «Когда случилось?». Тренировки с того дня
     помечаются, и веса плана идут от тренировок до них;
   - карточка упражнения на ступени: «После травмы, ступень 1 из 5. Цель: 2 × 10 повторов, легко и без боли»; веса по ходу тренировки не меняются.
   Окна — вне #view, поверх тренировки, как памятка (memo.ts) */
import { C, h, toInt, toNum } from './dom.ts';
import { S, PT } from './state.ts';
import { flushSave, saveCfg, touch } from './storage.ts';
import { dbErr, toast } from './toast.ts';
import { D, render } from './render.ts';
import { restCell, restOff, REST_TIP, warmStart } from './timer.ts';
import { warmRows } from './warmup.ts';
import { wkFresh } from './workcar.ts';
import { appRules, backEx, isInj, isTop } from '../core/rules.ts';
import { hitBy, INJ, injActive, injAsk, injDates, injDoctor, injForget, injPast, injPlan, injReps, injRir, injStop, injWord, nextStep, stepFor, stretches, weightBefore } from '../core/injury.ts';
import type { InjAns } from '../core/injury.ts';
import type { Cfg, Injury, Item, Workout } from '../core/types.ts';
import type { Kid } from './types.ts';

/* ответ о травме и остановка — в хранилище сразу, а не через пару секунд: закрыл приложение — план после травмы не вернулся к обычному */
const keep = () => { touch(); void flushSave(); };
const name = (m: string) => C.MUSCLE[m] ? C.MUSCLE[m].n : m;
/* мышца словом; у двух травм с одним словом (плечо, спина) — с названием мышцы */
const word = (m: string, all: string[]) => { const w = injWord(m).nom; return all.some(x => x !== m && injWord(x).nom === w) ? w + ' (' + name(m).toLowerCase() + ')' : w; };
const listOf = (ms: string[], f: 'nom' | 'acc') => [...new Set(ms.map(m => injWord(m)[f]))].join(', ');
/** Травмы, которые ещё не позади, на дату тренировки */
const active = (date: string) => injActive(D.W, D.cfg, date);

/* ---------- начало тренировки ---------- */
/* план начатой тренировки до вопроса о травме: от него считается каждый ответ. full — подходов в обычном плане; его нет в плане — 0 */
let P: { d: Workout; items: Item[]; full: (it: Item) => number; ans: Record<string, InjAns> } | null = null;
/** «Начать тренировку»: упражнения, которые травма задевает, до ответа — без нагрузки. План дня — d.items */
export function injStart(d: Workout) {
  P = null;
  if (!appRules() || !D.cfg.inj) return;
  const asks = d.items.length ? injAsk(D.W, D.cfg, d.items, d.date) : active(d.date);
  if (!asks.length) return;
  const n = new Map(C.plan(D.W, D.cfg, d.slot!, d.date).items.map(it => [it.ex, it.sets.length]));
  P = { d, items: C.clone(d.items), full: it => n.get(it.ex) || 0, ans: {} };
  answer();
}
/* план по ответам: без ответа — как «Болит» */
function answer() {
  const p = P!, ks: Record<string, number> = {}, own: Record<string, number> = {};
  for (const a of active(p.d.date)) { const k = nextStep(a.st, a.x, p.ans[a.m] || null); ks[a.m] = k; if (p.ans[a.m]) own[a.m] = k; }
  p.d.items = injPlan(D.W, D.cfg, C.clone(p.items), ks, p.full, p.d.slot!, p.d.date);
  if (Object.keys(own).length) p.d.inj = own; else delete p.d.inj;
}
/** Мышцы и упражнения для вопроса об обычной боли (sore.ts): план дня до вопроса о травме, без травмированных мышц */
export const injPlanned = (d: Workout): { items: Item[]; hurt: string[] } => ({ items: P && P.d === d ? P.items : d.items, hurt: appRules() ? active(d.date).map(a => a.m) : [] });
/** Есть травма, которая ещё не позади: карточки «Растягивай мышцу» в памятке нет */
export const injOn = () => !!S.draft && appRules() && active(S.draft.date).length > 0;

const NUM = ['', 'один подход', 'два подхода', 'три подхода', 'четыре подхода'];
/* что будет сегодня — одной строкой на примере первого упражнения мышцы */
function todayLine(m: string): string {
  const p = P!, d = p.d, k = d.inj && d.inj[m] != null ? d.inj[m] : 0, w = injWord(m);
  if (k <= 0) return 'Сегодня без нагрузки на ' + w.acc + '.';
  if (k >= INJ.over) return 'Травма позади: сегодня обычный план, веса — как до неё.';
  const x = D.cfg.inj![m], it = d.items.find(i => isInj(i) && !i.skip && i.sets[0] && i.sets[0].w! > 0 && hitBy(D.cfg, i.ex, m, x));
  if (!it) return 'Такого лёгкого веса на снарядах нет: сегодня без нагрузки на ' + w.acc + ', в следующий раз — тяжелее.';
  const was = Math.max(...weightBefore(D.W, D.cfg, p.items.find(i => i.ex === it.ex)!, d.slot!, d.date).map(v => v || 0)), now = Math.max(...it.sets.map(s => s.w || 0));
  return C.exName(D.cfg, it.ex) + ': сегодня ' + C.fmt(now) + ' кг' + (was > now ? ' вместо ' + C.fmt(was) : '') + ', ' + (NUM[it.sets.length] || it.sets.length + ' подходов') + '.';
}
const red = (b: string, t: string, id?: string) => h('div', { class: 'inj-red', id, role: 'status' }, h('b', null, b), ' ' + t);
/** Вопросы «Травма: как <мышца>?» над памяткой: el — блоки (null — спрашивать не о чем); changed — ответ изменил план (список обычной боли считается заново) */
export function injQuestions(changed: () => void, again: () => void): HTMLElement | null {
  const d = S.draft;
  if (!d || !d.open || !P || P.d !== d) return null;
  const asks = P.items.length ? injAsk(D.W, D.cfg, P.items, d.date) : active(d.date), all = asks.map(a => a.m);
  if (!asks.length) return null;
  const block = (m: string) => {
    const box = h('div', { class: 'inj-q', id: 'inj-' + m });
    const paint = () => {
      const a = active(d.date).find(v => v.m === m)!, w = injWord(m), ans = P!.ans[m], hid = 'inj-h-' + m, doc = ans === 'bad' ? injDoctor(a.st, d.date) : null;
      const pill = (v: InjAns, t: string) => h('button', { type: 'button', class: 'btn sm', id: 'inj-' + m + '-' + v, 'aria-pressed': String(ans === v), onclick: () => { P!.ans[m] = v; answer(); keep(); paint(); changed(); const b = document.getElementById('inj-' + m + '-' + v); if (b) b.focus({ preventScroll: true }); } }, t);
      const kids: Kid[] = [h('h2', { id: hid }, 'Травма: как ' + word(m, all) + '?')];
      if (a.x.doc) kids.push(red('Сначала к врачу.', 'До осмотра дневник не нагружает эту мышцу.'),
        h('button', { type: 'button', class: 'btn sm', id: 'inj-' + m + '-doc', onclick: async () => { if (await saveCfg(raw => { const x = raw.inj && raw.inj[m]; if (x) delete x.doc; })) { D.cfg.inj = S.cfg.inj; paint(); } } }, 'Врач разрешил нагрузку'));
      else kids.push(h('p', { class: 'sub' }, 'Напряги ' + w.pron + ', потом медленно потяни.'),
        h('div', { class: 'picks inj-a', role: 'group', 'aria-labelledby': hid }, pill('bad', 'Болит'), pill('pull', 'Тянет'), pill('ok', 'Не болит')),
        h('p', { class: 'sub', id: 'inj-' + m + '-t', role: 'status' }, ans ? todayLine(m) : 'Пока без ответа — сегодня без нагрузки на ' + w.acc + '.'),
        doc ? red('Покажись врачу:', doc === 'long' ? 'болит дольше недели.' : 'боль вернулась второй раз.') : null);
      if (!a.st.loaded) kids.push(h('button', { type: 'button', class: 'btn ghost sm inj-no', id: 'inj-' + m + '-no', onclick: () => forget(d, m, again) }, 'Это не травма'));
      box.textContent = '';
      for (const c of kids) if (c) box.appendChild(c as HTMLElement);
    };
    paint();
    return box;
  };
  return h('div', { class: 'inj', id: 'inj' }, asks.map(a => block(a.m)));
}
/* «Это не травма»: отметил по ошибке. Травма забыта, сегодняшний план — обычный; прерванные подходы прошлым разом по-прежнему не служат */
async function forget(d: Workout, m: string, again: () => void) {
  const x = D.cfg.inj && D.cfg.inj[m];
  if (!P || !x || !(await saveCfg(raw => { if (raw.inj) { delete raw.inj[m]; if (!Object.keys(raw.inj).length) delete raw.inj; } }))) return;
  if (!(await store(injForget(S.workouts, D.cfg, m, x)))) return;
  await replan(d);
  again();
}
/* исправленные записи — в хранилище и в журнал */
async function store(ws: Workout[]) {
  for (const w of ws) {
    try { await S.db!.doc(PT().w + '/' + w.id).set(C.toDoc(w)); S.workouts = S.workouts.map(v => v.id === w.id ? w : v); } catch (e) { dbErr(e); return false; }
  }
  return true;
}
/* травма отмечена или снята перед тренировкой: план начатой тренировки — заново, ответы про другие мышцы остаются */
async function replan(d: Workout) {
  const was = P && P.d === d ? P.ans : {};
  delete d.inj;
  render(true);                                                        // D — по исправленным записям и настройке
  if (d.items.length) { const A = C.adapt(D.W, D.cfg, d.slot!, d.date); d.items = blank(C.clone(C.applyAdapt(A, A.off0).items).filter((i: Item) => D.cfg.ex[i.ex])); }
  injStart(d);
  if (P) { (P as { ans: Record<string, InjAns> }).ans = Object.assign({}, was); answer(); }
  keep(); render(true); warmStart(d);
}

/* ---------- окно «Кажется, травма» ---------- */
const SX: [string, string][] = [['load', 'Под нагрузкой'], ['stretch', 'Когда тянется'], ['rest', 'В покое']];
const FLAGS: [string, string][] = [['pop', 'Щелчок или хруст'], ['bruise', 'Синяк'], ['shape', 'Мышца изменила форму'], ['weak', 'Резкая слабость']];
/* мышцы упражнения: основные, потом помогающие; и травмированные, которые в нём тянутся */
function musclesOf(cfg: Cfg, id: string, date: string) {
  const mm = (cfg.ex[id] || { m: {} }).m || {}, own = C.MUSCLES.map(m => m.id).filter(m => mm[m] > 0).sort((a, b) => mm[b] - mm[a]);
  return own.concat(active(date).map(a => a.m).filter(m => !own.includes(m) && stretches(cfg, id, m)));
}
/* все мышцы, которые работают в программе и в последних тренировках */
const musclesAll = () => { const ids = new Set([...D.prog, ...D.W.slice(-8).flatMap(w => w.items.map(it => it.ex))]); return C.MUSCLES.map(m => m.id).filter(m => [...ids].some(id => ((D.cfg.ex[id] || { m: {} }).m || {})[m] > 0)); };

/** Окно: idx — упражнение идущей тренировки, на котором заболело; null — травма была раньше (из окна перед тренировкой), again — открыть его заново */
export function showInjury(idx: number | null, again?: () => void) {
  const d = S.draft;
  if (!d || !d.open || document.getElementById('inj-sheet')) return;
  const it = idx == null ? null : d.items[idx], hurt = active(d.date), past = !it;
  const list = it ? musclesOf(D.cfg, it.ex, d.date) : musclesAll().filter(m => !hurt.some(a => a.m === m));
  const mine = it ? hurt.filter(a => list.includes(a.m) && ((d.inj || {})[a.m] || 0) > 0).map(a => a.m) : [];
  const q = { m: past ? '' : mine[0] || list[0] || '', on: '', sx: ['load'], red: [] as string[] };
  const was = document.activeElement as HTMLElement | null;
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
  const close = () => { sheet.remove(); document.removeEventListener('keydown', esc, true); if (was && was.isConnected) was.focus({ preventScroll: true }); };
  const body = h('div', { class: 'memo-in' });
  const group = (id: string, t: string, rows: [string, string][], on: (v: string) => boolean, pick: (v: string) => void) => rows.length ? h('div', { class: 'inj-g' }, h('h3', { id: 'inj-g-' + id }, t),
    h('div', { class: 'picks', role: 'group', 'aria-labelledby': 'inj-g-' + id }, rows.map(([v, n]) => h('button', { type: 'button', class: 'btn sm', id: 'inj-' + id + '-' + v, 'aria-pressed': String(on(v)), onclick: () => { pick(v); paint(); const b = document.getElementById('inj-' + id + '-' + v); if (b) b.focus({ preventScroll: true }); } }, n)))) : null;
  const flip = (a: string[], v: string) => { const k = a.indexOf(v); if (k < 0) a.push(v); else a.splice(k, 1); };
  const paint = () => {
    const back = hurt.find(a => a.m === q.m), k = (d.inj || {})[q.m] || 0, w = q.m ? injWord(q.m) : null, dates = past && q.m ? injDates(D.W, D.cfg, q.m) : [];
    if (past && q.m && !q.on) q.on = dates[0] || d.date;
    const set = it ? Math.max(0, it.sets.findIndex(s => s.r == null && !s.skip)) : 0, all = it && it.sets.every(s => s.r != null || s.skip);
    body.textContent = '';
    for (const c of [
      h('div', { class: 'eyebrow' }, it ? C.exName(D.cfg, it.ex) + ', подход ' + (all ? it.sets.length : set + 1) : 'Перед тренировкой'),
      h('h2', { id: 'inj-sh' }, back ? 'Заболело' : 'Кажется, травма'),
      group('m', 'Где болит?', list.map(m => [m, name(m)]), v => v === q.m, v => { q.m = v; q.on = ''; }),
      past && q.m ? group('on', 'Когда случилось?', dates.map((v): [string, string] => [v, C.fmtDate(v, true)]).concat([[d.date, 'Не на тренировке']]), v => v === q.on, v => { q.on = v; }) : null,
      !back && (!past || q.m) ? group('sx', 'Когда болит?', SX, v => q.sx.includes(v), v => flip(q.sx, v)) : null,
      !past || q.m ? group('red', 'Было что-то из этого?', FLAGS, v => q.red.includes(v), v => flip(q.red, v)) : null,
      q.red.length ? red('Сначала к врачу.', 'До осмотра дневник не нагружает эту мышцу.', 'inj-doc')
        : back && back.st.back + (k < 0 ? 0 : 1) >= INJ.back ? red('Покажись врачу:', 'боль вернулась второй раз.', 'inj-doc') : null,
      back && !q.red.length ? h('p', { class: 'sub inj-n' }, k > 1 || back.st.step > 0 ? 'В следующий раз вес будет на ступень ниже.' : 'В следующий раз — снова с первой ступени.') : null,
      h('button', { type: 'button', class: 'btn primary', id: 'inj-ok', disabled: !q.m, onclick: ok }, past ? 'Дальше' : 'Продолжить без нагрузки' + (w ? ' на ' + w.acc : '')),
      h('button', { type: 'button', class: 'btn', id: 'inj-cancel', onclick: close }, 'Отмена')
    ]) if (c) body.appendChild(c);
  };
  const ok = async () => {
    const m = q.m, back = hurt.find(a => a.m === m), only = !!it && !!back && stretches(D.cfg, it.ex, m);
    if (!m) return;
    const x: Injury = { on: back ? back.x.on : past ? q.on : d.date, sx: back ? [...new Set(back.x.sx.concat(only ? ['stretch'] : []))] : SX.map(v => v[0]).filter(v => q.sx.includes(v)) };
    if (!x.sx.length) x.sx = ['load'];
    if (q.red.length || (back && back.x.doc)) x.doc = true;
    if (!(await saveCfg(raw => { raw.inj = Object.assign({}, raw.inj, { [m]: x }); }))) return;
    close();
    if (past) { if (await store(injPast(S.workouts, S.cfg, m, x))) await replan(d); if (again) again(); return; }
    D.cfg.inj = S.cfg.inj;
    injStop(d, D.cfg, m, x, idx!);
    const k = (d.inj || {})[m];
    d.inj = Object.assign({}, d.inj, { [m]: k > 0 ? -k : k || 0 });
    restOff(); wkFresh();
    keep(); render(true);
    toast('Сегодня без нагрузки на ' + injWord(m).acc);
  };
  const sheet = h('div', { class: 'memo-sheet inj-sheet', id: 'inj-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'inj-sh' }, body);
  paint();
  document.body.appendChild(sheet);
  document.addEventListener('keydown', esc, true);                      // раньше Esc памятки под ним: закрывается только верхнее окно
  const f = body.querySelector('button');
  if (f) f.focus({ preventScroll: true });
}
/** Веса ещё нет — в плане «Вес подберём», а не нули прошлой записи: в идущей тренировке поля пустые (просьба владельца, 2 декабря 2026) */
export function blank(items: Item[]): Item[] {
  if (appRules()) for (const it of items) if (!it.cyc && !backEx(D.cfg, it.ex) && it.sets.length && it.sets.every(s => !s.w)) it.sets.forEach(s => { s.w = null; });
  return items;
}

/* ---------- карточка упражнения ---------- */
/** «Кажется, травма» под «Следующее упражнение»; у упражнения, которое идёт лёгким весом после травмы или в первый раз обычным, — «Заболело». Прервано — кнопки нет */
export function injBtn(d: Workout, idx: number): HTMLElement | null {
  const it = d.items[idx];
  if (!appRules() || !d.open || !S.canWrite || !it || (isInj(it) && it.sets.some(s => s.skip)) || !musclesOf(D.cfg, it.ex, d.date).length) return null;
  const back = active(d.date).some(a => ((d.inj || {})[a.m] || 0) > 0 && hitBy(D.cfg, it.ex, a.m, a.x));
  return h('div', { class: 'row wk-inj' }, h('button', { type: 'button', class: 'btn ghost sm', id: 'inj-btn-' + idx, 'aria-haspopup': 'dialog', onclick: (e: MouseEvent) => { e.stopPropagation(); showInjury(idx); } }, back ? 'Заболело' : 'Кажется, травма'));
}
/** Подходы упражнения, которое задела травма: цель ступени, вес, повторы и запас; прерванное — только записанные подходы */
export function injBlock(card: HTMLElement, d: Workout, it: Item, idx: number) {
  const k = Math.abs(stepFor(D.cfg, it.ex, d.inj) || 0), cut = it.sets.some(s => s.skip), L = INJ.pct.length;
  const reps = it.sets.map((_, i) => injReps(D.cfg, it, k, i)), n = it.sets.length, top = isTop(it) && n > 1;
  const goal = top ? '1 × ' + reps[0] + ', потом ' + (n - 1) + ' × ' + reps[1] + ' легче' : n + ' × ' + reps[0] + ' ' + C.plural(reps[0], ['повтор', 'повтора', 'повторов']);
  card.appendChild(h('div', { class: 'ex-meta' }, h('span', { class: 'goal' }, cut ? 'На сегодня всё: болит ' + (hurtOf(d, it) || 'мышца') + '.' : 'После травмы, ступень ' + k + ' из ' + L + '. Цель: ' + goal + ', легко и без боли')));
  const sets = h('div', { class: 'sets timed' }), rir = injRir(k);
  sets.appendChild(h('div', { class: 'set head bare' }, h('span'), h('span', null, 'Вес, кг'), h('span'), h('span', null, 'Повторы'), h('span', { title: 'Сколько повторов оставалось до отказа. После травмы — не меньше ' + rir }, 'Запас'), h('span', { title: REST_TIP }, 'Отдых')));
  if (!cut && k > INJ.free) warmRows(d, it, idx).forEach(r => sets.appendChild(r));   // до четвёртой ступени вес и сам разминочный
  it.sets.forEach((st, i) => {
    if (st.skip) return;
    sets.appendChild(h('div', { class: 'set bare' }, h('span', { class: 'i' }, i + 1),
      h('input', { class: 'num', type: 'text', inputmode: 'decimal', id: 'w-' + idx + '-' + i, 'aria-label': 'Вес, подход ' + (i + 1), value: st.w == null ? '' : C.fmt(st.w, 3), oninput: e => { st.w = toNum(e.target.value); touch(); } }),
      h('span', { class: 'x' }, '×'),
      h('input', { class: 'num', type: 'text', inputmode: 'numeric', id: 'r-' + idx + '-' + i, 'aria-label': 'Повторы, подход ' + (i + 1), placeholder: cut ? '' : String(reps[i]), value: st.r == null ? '' : st.r, oninput: e => { st.r = toInt(e.target.value); touch(); } }),
      h('input', { class: 'num rir', type: 'text', inputmode: 'numeric', id: 'q-' + idx + '-' + i, 'aria-label': 'Запас повторов до отказа (RIR), подход ' + (i + 1), placeholder: cut ? '' : rir + '+', value: st.q == null ? '' : st.q, oninput: e => { const v = toInt(e.target.value); if (v == null) delete st.q; else st.q = Math.max(0, Math.min(5, v)); touch(); } }),
      restCell(idx, i)));
  });
  card.appendChild(sets);
}
/** Упражнение, которое атлет добавил в тренировку сам: травма его задевает — со ступенью этой тренировки, а без нагрузки — не добавляется (null) */
export function injAdd(d: Workout, it: Item): Item | null {
  const act = appRules() && d.open ? active(d.date).filter(a => hitBy(D.cfg, it.ex, a.m, a.x)) : [];
  if (!act.length) return it;
  const o = injPlan(D.W, D.cfg, [it], Object.fromEntries(act.map(a => [a.m, (d.inj || {})[a.m] || 0])), x => x.sets.length, d.slot!, d.date)[0];
  if (!o.skip) return o;
  toast('Не добавил: сегодня без нагрузки на ' + listOf(act.map(a => a.m), 'acc'));
  return null;
}
/* какая мышца остановила упражнение */
const hurtOf = (d: Workout, it: Item) => listOf(Object.keys(d.inj || {}).filter(m => d.inj![m] <= 0 && D.cfg.inj && D.cfg.inj[m] && hitBy(D.cfg, it.ex, m, D.cfg.inj[m])), 'nom');
/** Травмированные мышцы тренировки словами, когда из неё ушло всё */
export const injWords = (d: Workout) => listOf(active(d.date).filter(a => d.items.some(it => isInj(it) && hitBy(D.cfg, it.ex, a.m, a.x))).map(a => a.m), 'nom');

/* ---------- план и журнал ---------- */
/** Таблетка вместо весов у упражнения плана, которое задевает травма: вес решит вопрос перед стартом */
export function injChip(id: string, date: string): HTMLElement | null {
  const a = active(date).filter(v => hitBy(D.cfg, id, v.m, v.x));
  return a.length ? h('span', { class: 'chip soon' }, a.some(v => v.x.doc) ? 'Травма: сначала к врачу' : 'Травма: вес — перед стартом') : null;
}
/** Метка тренировки в «Журнале»: «травма: грудь», «после травмы: грудь, ступень 2» */
export function injTag(w: Workout): Kid {
  if (!appRules() || !w.inj) return null;
  const ms = C.MUSCLES.map(m => m.id).filter(m => w.inj![m] != null && w.inj![m] < INJ.over);
  return ms.map(m => { const k = w.inj![m], n = name(m).toLowerCase(); return h('span', { class: 'tag' }, k > 0 ? 'после травмы: ' + n + ', ступень ' + k : 'травма: ' + n); });
}
