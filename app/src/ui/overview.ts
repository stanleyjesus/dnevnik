/* Экран «Обзор» и общие части плана тренировки.
   Перенесено из reference/src/ui2.js без изменения кода: добавлены только типы.
   Всё, чем экраны отличаются от эталона, перечислено в scripts/tokens.mjs. */
import { $, C, h, icon } from './dom.ts';
import { S } from './state.ts';
import { backupDraft, filled, saveCfg, saveDraft, uniqueId } from './storage.ts';
import { D, go, render } from './render.ts';
import { meter, spark, zonePill } from './charts.ts';

import { importBox, pickBackup } from './importer.ts';
import { onbAgain, onbOn, vOnboard } from './onboard.ts';
import { weekDays } from './platform.ts';
import { appRules, backEx, backOf, barOf, bodyFloor, byPct, isTop } from '../core/rules.ts';
import { zoneMark } from './marks.ts';
import { showMemo } from './memo.ts';
import { warmStart } from './timer.ts';
import { blank, injChip, injStart } from './injury.ts';   // (в эталоне нет) травма мышцы (решение владельца, 27 декабря 2026)
import { SOON, soonMuscles, soonTiles } from './later.ts';   // (в эталоне нет) блоки статистики без тренировок (просьба владельца, 28 ноября 2026)
import { vFav } from './favbox.ts';   // (в эталоне нет) «Топ упражнения» вместо «Базовых» (просьба владельца, 2 декабря 2026)
import { bySeg, weekNote, weekVals } from './bodyweek.ts';
import { planEta } from './pace.ts';   // (в эталоне нет) примерное время в шапке карточки дня плана (просьба владельца, 2 декабря 2026)   // (в эталоне нет) «Среднее» и «Эта неделя» в «Нагрузке по мышцам» (просьба владельца, 2 декабря 2026)
import type { Adapted, Cfg, Insight, Item } from '../core/index.ts';
import type { Kid } from './types.ts';

/* ---------- UI part 2: overview, workout editor, journal ---------- */
export const DOWF = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
export const dayTitle = (d: string) => DOWF[C.dow(d)] + ', ' + C.fmtDate(d, true);
export const SEV: Record<string, string> = { crit: 'Критично', warn: 'Внимание', info: 'Заметка', good: 'Хорошо' };
export const STATUS: Record<string, string[]> = { up: ['good', 'растёт'], flat: ['warn', 'застой'], down: ['serious', 'откат'], new: ['info', 'мало данных'], light: ['info', 'лёгкий день'] };
/* the mark of an exercise as a short label: the mode of a percentage lift, the goal of an accessory */
export const goalTag = (cfg: Cfg, id: string) => { const n = C.goalName(cfg, id); return !n ? '' : C.kindOf(cfg, id) === 'base' ? n : 'цель: ' + n; };
export function insightEl(i: Insight, withLink?: boolean) {
  return h('div', { class: 'ins ' + i.sev }, icon(i.sev === 'warn' ? 'warn' : i.sev), h('div', { class: 'grow' },
    h('div', { class: 'k' }, SEV[i.sev] + ' · ' + i.cat), h('div', { class: 't', text: i.title }), h('div', { class: 'x', text: i.text }),
    withLink && i.link ? h('a', { class: 'btn ghost sm', href: '#' + i.link, style: 'margin-left:-8px' }, 'Открыть раздел') : null));
}
/* a plan as rows. A = the diary's proposals for that day, used = keys of the ones applied to `items` */
export function planRows(items: Item[], slot: string, date: string, A: Adapted | null, used: string[] | null) {
  const rows: HTMLElement[] = [], on = (k: string) => !!used && used.includes(k), two = appRules();
  const gone = A ? A.props.filter(p => p.drop && on(p.key)) : [];   // (в эталоне нет) убранные поправкой «Не делал два раза» (core/skips.ts)
  items.forEach((it, idx) => {
    const prop = A && on(it.ex) ? A.props.find(p => p.ex === it.ex) : A ? A.props.find(p => p.swap === it.ex && on(p.key)) || null : null;   // (в эталоне нет) замена при долгом плато — строка нового упражнения со своей поправкой
    const add = A && idx >= A.base.items.length - gone.length ? A.adds.find(a => a.exId === it.ex && on(a.key)) : null;
    const baseIt = prop ? A!.base.items[prop.idx] : null;
    let right;
    /* (в эталоне нет) с днями «День N» в плане — название и веса: без пометок у названия (роль базового, поправка, «новое»), без процента и пометок «оценка» и «известный вес»;
       веса ещё нет (пусто или нули прошлой записи) — одна таблетка «Вес подберём», у гиперэкстензии для поясницы — «Без веса» (просьба владельца, 2 декабря 2026) */
    const named = !prop && !two && C.startOf(D.W, D.cfg, it.ex) ? h('span', { class: 'tag', title: 'Рабочий вес или разовый максимум из «Настройки»: в журнале этого упражнения ещё нет' }, 'вес из настроек') : null;
    const has = (w: number | null | undefined) => two ? !!w : w != null, soon = () => h('span', { class: 'chip soon' }, backEx(D.cfg, it.ex) ? 'Без веса' : 'Вес подберём');
    if (add) right = h('div', { class: 'chips' }, h('span', { class: 'chip adj' }, (two && !it.range ? setWord(it.sets.length) : it.sets.length + ' × ' + it.range![0] + '–' + it.range![1]) + (it.sets[0] && has(it.sets[0].w) ? ' по ' + C.fmt(it.sets[0].w) + ' кг' : '')), two && !(it.sets[0] && it.sets[0].w) ? soon() : null);
    else if (it.cyc) {
      const w = it.sets[0] ? it.sets[0].w : null;
      /* (в эталоне нет) top set + backoff: тяжёлый подход и лёгкие — двумя чипами (core/rules.ts, TOP; 2 декабря 2026) */
      const tb = isTop(it) && it.sets.length > 1 ? backOf(it.sets[0], +(D.cfg.ex[it.ex] || {}).round! || 2.5, bodyFloor(D.W, D.cfg, it.ex), barOf(D.cfg, it.ex)) : null, bw = tb ? it.sets[1].w : null;
      right = tb ? h('div', { class: 'chips' }, h('span', { class: 'chip' + (prop ? ' adj' : '') }, '1 × ' + it.cyc.reps + (has(w) ? ' по ' + C.fmt(w) + ' кг' : '')), h('span', { class: 'chip' + (prop ? ' adj' : '') }, (it.sets.length - 1) + ' × ' + tb.reps + (has(bw) ? ' по ' + C.fmt(bw) + ' кг' : '')), has(w) ? named : two ? soon() : null)
        : h('div', { class: 'chips' }, h('span', { class: 'chip' + (prop ? ' adj' : '') }, it.sets.length + ' × ' + it.cyc.reps + (has(w) ? ' по ' + C.fmt(w) + ' кг' : '')), two ? null : h('span', { class: 'tag' }, it.cyc.pct + '%'), has(w) ? named : two ? soon() : null);
    } else if ((two || !prop) && it.sets.length && it.sets.every(s => !has(s.w))) {
      right = two ? h('div', { class: 'chips' }, soon()) : h('div', { class: 'chips' }, h('span', { class: 'chip' }, it.sets.length + ' × ' + it.range![0] + '–' + it.range![1]), h('span', { class: 'tag' }, 'вес подбирается'));
    } else if (named && it.sets.length && it.sets.every(s => s.w === it.sets[0].w)) {
      right = h('div', { class: 'chips' }, h('span', { class: 'chip' }, it.sets.length + ' × ' + it.range![0] + '–' + it.range![1] + ' по ' + C.fmt(it.sets[0].w) + ' кг'), named);
    } else {
      const hh = C.hints(D.W, D.cfg, it.ex, slot, date);
      right = h('div', { class: 'chips' }, it.sets.map((s, i) => {
        /* (в эталоне нет) с днями «День N» у веса нет цели по повторам («8+»): каждая тренировка сама по себе (просьба владельца, 26 ноября 2026) */
        if (prop && (!baseIt!.sets[i] || baseIt!.sets[i].w !== s.w)) return h('span', { class: 'chip adj' }, C.fmt(s.w), two ? null : h('small', null, prop.sets[i].tg[0] + '+'));
        const g = hh.sets[i] || { rule: 'new', target: it.range };
        return h('span', { class: 'chip ' + (g.rule === 'up' ? 'up' : g.rule === 'down' ? 'down' : '') }, C.fmt(s.w), g.rule === 'up' ? ' ↑' : g.rule === 'down' ? ' ↓' : g.rule === 'hold' && !two ? h('small', null, g.target[0] + '+') : null);
      }));
    }
    /* (в эталоне нет) с днями «День N» план — карточкой дня, как на «Программе» (просьба владельца, 2 декабря 2026): название, под ним схема «4 × 8–12» и веса подходов;
       у силового дня схема — в самих чипах («1 × 4 по 87.5 кг»), у добавленного дневником — в пунктирном чипе */
    if (two) {
      const hurt = injChip(it.ex, date);                              // (в эталоне нет) травма: вес решит вопрос перед стартом (решение владельца, 27 декабря 2026; injury.ts)
      if (hurt) right = h('div', { class: 'chips' }, hurt);
      const sch = !hurt && !add && !it.cyc && it.range ? h('span', { class: 'psch' }, it.sets.length + ' × ' + it.range[0] + '–' + it.range[1]) : null;
      rows.push(h('div', { class: 'plan-row' }, h('span', { class: 'n' }, add ? add.name : C.exName(D.cfg, it.ex)), h('div', { class: 'psub' }, sch, right)));
      return;
    }
    rows.push(h('div', { class: 'plan-row' }, h('span', { class: 'n' }, add ? add.name : C.exName(D.cfg, it.ex), !two && !prop && goalTag(D.cfg, it.ex) ? h('span', { class: 'tag', style: 'margin-left:6px' }, goalTag(D.cfg, it.ex)) : null, two ? null : prop ? h('span', { class: 'tag accent', style: 'margin-left:6px' }, prop.tag) : add ? h('span', { class: 'tag accent', style: 'margin-left:6px' }, 'новое') : null), right));
  });
  /* (в эталоне нет) убранное поправкой «Не делал два раза» — строкой: куда ушли подходы; почему — в идущей тренировке, «Дневник убрал из плана» */
  for (const p of gone) {
    const tag = h('span', { class: 'tag' }, p.fix && p.fix.kind === 'move' ? 'в ' + C.SLOT[p.fix.to!].n : p.fix && p.fix.kind === 'spread' ? 'подходы — другим' : 'убрано');
    rows.splice(Math.min(p.idx, rows.length), 0, h('div', { class: 'plan-row' }, h('span', { class: 'n muted' }, C.exName(D.cfg, p.ex)), two ? h('div', { class: 'psub' }, h('div', { class: 'chips' }, tag)) : h('div', { class: 'chips' }, tag)));
  }
  if (!rows.length) rows.push(h('div', { class: 'empty', text: two ? 'Для этого дня ещё нет плана. Начни тренировку и добавь упражнения.' : 'Для этого дня ещё нет прошлой тренировки. Начни с пустого листа и добавь упражнения.' }));   // (в эталоне нет) с днями «День N» кнопки «Начать с пустого листа» нет
  /* (в эталоне нет) с днями «День N» — шапка дня, как у карточки дня на «Программе»: «День N», подходы и примерное время (просьба владельца, 2 декабря 2026);
     время на «Тренировке» стояло чипом над датой (1 декабря 2026) — теперь оно здесь, на обоих экранах */
  if (two) {
    const n = Math.round(planSets(items) * 2) / 2;
    return h('div', { class: 'pday plan-day' }, h('div', { class: 'pday-h' }, h('b', null, C.SLOT[slot] ? C.SLOT[slot].n : ''),
      items.length ? h('span', { class: 'sub' }, C.fmt(n, 1) + ' ' + (Number.isInteger(n) ? C.plural(n, ['подход', 'подхода', 'подходов']) : 'подхода') + ' · ', planEta(durText(items))) : null), rows);
  }
  return h('div', { class: 'plan-list' }, rows);
}
export const planLegend = (withAdj: boolean) => h('div', { class: 'legend-line' }, h('span', null, h('span', { class: 'chip up' }, '40 ↑'), ' прошлый раз взят верх диапазона, вес повышен'), appRules() ? null : h('span', null, h('span', { class: 'chip' }, '40', h('small', null, '11+')), ' тот же вес, цель по повторам'), h('span', null, h('span', { class: 'chip down' }, '40 ↓'), ' было ниже диапазона'), withAdj ? h('span', null, h('span', { class: 'chip adj' }, '40', appRules() ? null : h('small', null, '11+')), ' поправка дневника') : null);   // (в эталоне нет) с днями «День N» цели по повторам у веса нет
export const setWord = (n: number) => n + ' ' + C.plural(n, ['подход', 'подхода', 'подходов']);
export const planSets = (items: Item[]) => items.reduce((n, it) => n + it.sets.length * ((D.cfg.ex[it.ex] || {}).uni ? 0.5 : 1), 0);
/* the diary's proposals for one day, each with a tick box */
export function propList(A: Adapted, off: Record<string, boolean>, toggle: (key: string, off: boolean) => void) {
  const row = (key: string, name: string, tag: string, lines: string[]) => h('label', { class: 'prop' }, h('input', { type: 'checkbox', id: 'pp-' + key.replace(/[^a-z0-9_]/gi, '-'), checked: !off[key], onchange: e => toggle(key, !e.target.checked) }),
    h('div', { class: 'grow' }, h('div', null, h('b', { text: name }), h('span', { class: 'tag accent', style: 'margin-left:6px' }, tag)), lines.map(t => h('div', { class: 'sub', text: t }))));
  return h('div', { class: 'props' }, A.props.map(p => row(p.key, C.exName(D.cfg, p.ex), p.tag, p.notes)), A.adds.map(a => row(a.key, a.name, 'Добавить в программу', [setWord(a.sets) + ' по ' + a.range[0] + '–' + a.range[1] + ': ' + a.why])));
}
/* rest between sets: one of a few values, kept in the profile and used for every time estimate */
export function restSelect(id: string) {
  if (appRules()) return null;   // (в эталоне нет) с днями «День N» отдых ставит дневник по упражнению (rules.ts, restOf; просьба владельца, 25 ноября 2026)
  const opts = C.REST_OPTS.includes(D.cfg.rest) ? C.REST_OPTS : C.REST_OPTS.concat(D.cfg.rest).sort((a, b) => a - b);
  return h('label', { class: 'f' }, h('span', null, 'Отдых между подходами'), h('select', { id, onchange: async e => { const v = +e.target.value; await saveCfg(raw => { raw.rest = v; }); render(true); } }, opts.map(v => h('option', { value: v, selected: v === D.cfg.rest, text: C.fmtRest(v) + ' мин' }))));
}
export const durText = (items: Item[]) => '≈ ' + C.fmtDur(C.estMinutes(D.cfg, items));
/* time left in the workout that is going on */
export function paintEta() {
  const el = $('eta'), d = S.draft;
  if (!el || !d) return;
  const left = C.estMinutes(S.cfg, d.items, null, true);
  el.textContent = 'по плану ' + durText(d.items) + (d.open ? left > 0 ? ' · осталось ≈ ' + C.fmtDur(left) : ' · все подходы записаны' : '');
}
export function startWorkout(p: { slot: string, date: string, items: Item[], dl?: boolean }) {
  S.draft = { id: uniqueId(p.date), date: p.date, slot: p.slot, note: '', open: true, items: C.clone(p.items) };
  if (p.dl) S.draft.dl = true;                                       // (в эталоне нет) тренировка недели разгрузки (core/rules.ts, DELOAD)
  /* (в эталоне нет) веса ещё нет — в плане «Вес подберём», а не нули прошлой записи: в идущей тренировке поля пустые и подсказка «Подбери вес», как у первой записи (просьба владельца, 2 декабря 2026) */
  blank(S.draft.items);
  injStart(S.draft);                                                 // (в эталоне нет) травма мышцы: до ответа «Травма: как …?» её упражнения сегодня без нагрузки (решение владельца, 27 декабря 2026; injury.ts)
  if (appRules()) S.draft.began = Date.now();                        // (в эталоне нет) время по факту — от этого нажатия до «Завершить» (core/pace.ts)
  S.draftSaved = null; S.dirty = true; S.ui.plan = null; S.ui.confirm = null;
  backupDraft(); saveDraft();
  if (S.view === 'workout') render(); else go('workout');
  /* (в эталоне нет) с днями «День N» — памятка поверх начатой тренировки (просьба владельца, 26 ноября 2026). Часы крупно стоят наверху экрана тренировки (clock.ts);
     всплывающего сообщения после памятки нет (просьба владельца, 29 ноября 2026), карточки «Время пошло» в памятке тоже (просьба владельца, 2 декабря 2026) */
  if (appRules()) { showMemo(); warmStart(S.draft); }               // (в эталоне нет) под часами — отсчёт разминки (решение владельца, 1 декабря 2026; timer.ts)
}
export function vOverview() {
  const out: Kid[] = [];
  if (S.conn !== 'ready' && !D.W.length) return out;
  if (onbOn()) return vOnboard('first');                                    // (в эталоне нет) пустой профиль с днями «День N» начинается с онбординга (onboard.ts)
  const done = D.W.filter(w => w.items.some(it => C.work(it).length));
  if (!done.length && !(S.draft && S.draft.open)) {
    if (!D.cfg.program) {
      const onb = appRules() && !weekDays();                           // (в эталоне нет) с днями «День N» две кнопки: «Собрать программу» открывает онбординг, и резервная копия
      out.push(h('div', { class: 'card empty' }, h('h2', null, 'В дневнике пока пусто'), h('p', { style: 'margin:8px 0 14px' }, onb ? 'Собери программу по шагам или перенеси записи из резервной копии.' : 'Собери программу во вкладке «Программа» или сразу запиши первую тренировку — после неё появятся план, графики и расчёт нагрузки.'),
        S.canWrite ? h('div', { class: 'row', style: 'justify-content:center' }, onb ? h('button', { class: 'btn primary', id: 'onb-again', onclick: onbAgain }, 'Собрать программу') : h('a', { class: 'btn primary', href: '#program' }, 'Собрать программу'), onb ? null : h('a', { class: 'btn', href: '#workout' }, 'Записать тренировку'),
          h('button', { class: 'btn', id: 'import-first', onclick: pickBackup }, 'Загрузить резервную копию')) : null,
        importBox()));
      if (onb) out.push(soonTiles(), soonMuscles());                 // (в эталоне нет) с днями «День N» блоки статистики видны и без тренировок (просьба владельца, 28 ноября 2026; later.ts)
      return out;
    }
    const A = C.adapt(D.W, D.cfg, D.slot, D.date), sel = C.applyAdapt(A, A.off0), q = D.cfg.rir, soon = appRules() && !weekDays();
    if (soon) out.push(soonTiles(), vFav());                          // (в эталоне нет) с днями «День N» плитки — и до первой тренировки (later.ts); «Топ упражнения» — над первой тренировкой (favbox.ts)
    out.push(h('div', { class: 'grid2' },
      h('div', { class: 'card' }, h('div', { class: 'sec-h' }, h('div', null, h('div', { class: 'eyebrow' }, 'Первая тренировка'), h('h2', null, dayTitle(D.date))), S.canWrite ? h('a', { class: 'btn primary', href: '#workout' }, 'Открыть план') : null),
        h('p', { class: 'sub', style: 'margin-bottom:6px' }, 'По программе «' + D.cfg.program.name + '»: ' + setWord(planSets(sel.items)) + ', ' + durText(sel.items) + (appRules() ? ' с отдыхом по упражнению' : ' при отдыхе ' + C.fmtRest(D.cfg.rest)) + '. День и дату можно сменить в плане.'),
        planRows(sel.items, D.slot, D.date, A, sel.used)),
      h('div', { class: 'card' }, h('div', { class: 'sec-h' }, h('h2', null, 'С чего начать')),
        h('div', { class: 'why' }, h('b', null, 'Вес подбирается на первой тренировке'), h('div', { class: 'sub' }, 'В каждом упражнении возьми вес, с которым повторы попадают в диапазон, а в запасе остаётся ' + (q >= 2 ? q + '–' + (q + 1) : 'один-два') + ' ' + (q >= 2 ? 'повтора' : 'повтора') + '. Лучше начать легче: дневник сам поднимет вес, когда возьмёшь верх диапазона.')),
        h('div', { class: 'why' }, h('b', null, 'Записывай вес и повторы каждого подхода'), h('div', { class: 'sub' }, 'Со второй тренировки дневник подставляет веса сам и показывает цель по повторам. Графики и нагрузка по мышцам появятся после первой недели.')),
        h('div', { class: 'why' }, h('b', null, 'Программу можно править'), h('div', { class: 'sub' }, soon ? 'Новую программу собери по шагам или поправь свою во вкладке «Программа», упражнения и шаг веса — во вкладке «Упражнения».' : 'Состав дней, порядок и число подходов меняются во вкладке «Программа», упражнения и шаг веса — в «Настройке».')))));   // (в эталоне нет) с днями «День N» новая программа — в мастере
    if (soon) out.push(soonMuscles());                                // (в эталоне нет) нагрузка по мышцам — с подписью, когда появится
    return out;
  }
  const last = D.idx[D.idx.length - 1];
  const refSets = D.wi.ref.length ? D.wi.ref.reduce((s, w) => s + D.vol[w.no].sets, 0) / D.wi.ref.length : 0;
  const zc = { none: 0, low: 0, base: 0, opt: 0, high: 0 }, tracked = C.MUSCLES.filter(m => !D.cfg.ignore[m.id]);
  for (const m of tracked) zc[C.zone(D.avg[m.id], D.cfg.zones)]++;
  const refTxt = D.wi.ref.length ? 'среднее за недели ' + D.wi.ref[0].no + '–' + D.wi.ref[D.wi.ref.length - 1].no : 'нет полных недель';
  const gaps = D.wi.weeks.filter(w => !w.count && !w.current).length;
  out.push(h('div', { class: appRules() ? 'tiles two' : 'tiles' },
    h('div', { class: 'tile' }, h('span', { class: 'l' }, 'Тренировок записано'), h('span', { class: 'v' }, done.length), h('span', { class: 'd' }, (done.length ? 'с ' + C.fmtDate(done[0].date, true) : appRules() ? 'пока ни одной' : '') + (gaps ? ' · пропущено недель: ' + gaps : ''))),   // (в эталоне нет) с днями «День N» — подпись и до первой тренировки (later.ts)
    h('div', { class: 'tile' }, h('span', { class: 'l' }, 'Индекс силы'), h('div', { class: 'tile-top' }, h('span', { class: 'v' }, last ? C.fmt(last.idx, 0) : '–'), spark(D.idx.map(x => x.idx))), h('span', { class: 'd' }, last ? C.signed(last.idx - 100) + '% к первой неделе' : appRules() ? SOON : '')),
    appRules() ? null : h('div', { class: 'tile' }, h('span', { class: 'l' }, 'Рабочих подходов в неделю'), h('span', { class: 'v' }, C.fmt(refSets, 0)), h('span', { class: 'd' }, refTxt)),   // (в эталоне нет) с днями «День N» сверху только две плитки (решение владельца, 25 ноября 2026)
    appRules() ? null : h('div', { class: 'tile' }, h('span', { class: 'l' }, 'Мышц в рабочей зоне'), h('span', { class: 'v' }, D.wi.ref.length ? zc.opt : '–', h('small', null, 'из ' + tracked.length)), h('span', { class: 'd' }, D.wi.ref.length ? 'без нагрузки: ' + zc.none + ' · мало: ' + (zc.low + zc.base) : 'считается после первой полной недели'))
  ));

  /* next workout + attention */
  let nextCard;
  if (S.draft && S.draft.open) {
    const total = S.draft.items.reduce((n, it) => n + it.sets.length, 0);
    nextCard = h('div', { class: 'card' }, h('div', { class: 'sec-h' }, h('div', null, h('div', { class: 'eyebrow' }, 'Тренировка идёт'), h('h2', null, dayTitle(S.draft.date))), h('a', { class: 'btn primary', href: '#workout' }, 'Продолжить')),
      h('p', { class: 'sub' }, 'Заполнено ' + filled(S.draft) + ' из ' + total + ' ' + C.plural(total, ['подхода', 'подходов', 'подходов']) + '.'));
  } else {
    const A = C.adapt(D.W, D.cfg, D.slot, D.date), sel = C.applyAdapt(A, A.off0), n = sel.used.length, more = A.props.length + A.adds.length - n;
    nextCard = h('div', { class: 'card' }, h('div', { class: 'sec-h' }, h('div', null, h('div', { class: 'eyebrow' }, 'Следующая тренировка'), h('h2', null, dayTitle(D.date))),
      S.canWrite ? h('a', { class: 'btn primary', href: '#workout' }, 'Открыть план') : null),
      appRules() ? null : h('p', { class: 'sub', style: 'margin-bottom:6px' }, sel.items.length ? setWord(planSets(sel.items)) + ', ' + durText(sel.items) + (appRules() ? ' с отдыхом по упражнению' : ' при отдыхе ' + C.fmtRest(D.cfg.rest)) + '. ' : '', A.base.prog ? 'Первый раз по программе «' + D.cfg.program!.name + '»: веса взяты из последних тренировок каждого упражнения. ' : '', n ? (A.base.prog ? 'В план' : 'План по твоим правилам, в него') + ' уже внесены поправки дневника: ' + n + '.' + (appRules() ? '' : more ? ' Ещё ' + more + ' можно включить перед стартом.' : ' Перед стартом можно снять любую.') : (A.base.prog ? '' : 'План по твоим правилам от прошлой тренировки этого дня.') + (more ? ' Дневник предлагает поправки: ' + more + ', включить их можно перед стартом.' : ' Поправок дневник не предлагает.')),
      planRows(sel.items, D.slot, D.date, A, sel.used), planLegend(n > 0));   // (в эталоне нет) с днями «День N» над планом нет строки «N подходов, ≈ … поправки дневника: N» (просьба владельца, 2 декабря 2026)
  }
  const top = D.ins.filter(i => i.sev === 'crit' || i.sev === 'warn').slice(0, 4);
  const att = h('div', { class: 'card' }, h('div', { class: 'sec-h' }, h('h2', null, 'Требует внимания'), h('a', { class: 'btn ghost sm', href: '#coach' }, 'Все советы: ' + D.ins.length)),
    top.length ? top.map(i => insightEl(i)) : h('p', { class: 'sub' }, 'Критичных замечаний нет.'));
  if (appRules()) out.push(vFav());                                  // (в эталоне нет) с днями «День N» «Топ упражнения» — над следующей тренировкой, вместо «Базовых» под ней (просьба владельца, 2 декабря 2026; favbox.ts)
  out.push(appRules() ? nextCard : h('div', { class: 'grid2' }, nextCard, att));   // (в эталоне нет) с днями «День N» блока «Требует внимания» нет: вкладки «Советы» нет, поправки — в плане тренировки

  /* wave lifts. (в эталоне нет) с днями «День N» их место заняли «Топ упражнения» над следующей тренировкой (просьба владельца, 2 декабря 2026; favbox.ts):
     там же и базовые в силовой роли — карточкой с лучшим подходом и расчётным максимумом (что дальше — в плане тренировки) */
  const cyc = D.stats.filter(s => byPct(D.cfg, s.id) && s.active);
  if (cyc.length && !appRules()) {
    out.push(h('section', null, h('div', { class: 'sec-h' }, h('h2', null, 'Базовые'), h('span', { class: 'sub' }, 'волна ' + Object.entries(D.cfg.cycle.pct).sort((a: any, b: any) => b[0] - a[0]).map(e => e[1] + '% × ' + e[0]).join(' → ') + ', максимум +' + C.fmt(D.cfg.cycle.inc, 1) + '% в неделю' + (cyc.some(s => C.goalOf(D.cfg, s.id) === 'auto') ? ' · сила по запасу: 4 × 4, вес по запасу' : ''))),
      h('div', { class: 'grid3' }, cyc.map(s => {
        const p = C.planCycle(D.W, D.cfg, s.id, null);
        return h('button', { class: 'ex-card', onclick: () => { S.ui.exSel = s.id; go('progress'); } },
          h('span', { class: 'nm' }, C.exName(D.cfg, s.id), goalTag(D.cfg, s.id) ? h('span', { class: 'tag accent', style: 'margin-left:6px' }, goalTag(D.cfg, s.id)) : null),
          h('div', { class: 'ln' }, h('div', null, h('div', { class: 'big' }, C.fmt(s.last.top.w) + ' × ' + s.last.top.r), h('div', { class: 'sub' }, C.fmtDate(s.last.date) + ' · ' + s.last.item.cyc!.pct + '%')), spark(s.ss.map(x => x.metric))),
          h('div', { class: 'sub' }, 'Расчётный максимум ' + C.fmt(s.last.metric, 1) + ' кг · дальше ', h('b', null, C.fmt(p.w) + ' × ' + p.reps), p.repeat ? ' (повтор недели)' : ''));
      }))));
  }

  /* muscles */
  if (D.wi.ref.length) {
    const z = D.cfg.zones, rows = [];
    /* (в эталоне нет) с днями «День N» — «Среднее» и «Эта неделя», как у фигуры на «Мышцах» (просьба владельца, 2 декабря 2026; bodyweek.ts):
       «Эта неделя» — подходы законченных тренировок текущей недели, те же числа, что в столбце этой недели таблицы по неделям, на той же шкале зон */
    const by = appRules() && S.ui.loadBy === 'week' ? 'week' : 'fact', vals = by === 'week' ? weekVals() : D.avg;
    /* (в эталоне нет) с днями «День N» мышцы вне расчёта без нагрузки (икры, пресс, разгибатели спины, «Не тренировать») не показываются: программа их не тренирует (просьба владельца, 1 декабря 2026);
       с подходами — от упражнения, где мышца помогает, или своего — строка остаётся со значком «вне расчёта» */
    const shown = C.MUSCLES.filter(m => !(appRules() && D.cfg.ignore[m.id] && !(vals[m.id] > 0)));
    let g = null;
    for (const m of shown) {
      if (m.g !== g) { g = m.g; rows.push(h('div', { class: 'grp eyebrow' }, g)); }
      const off = !!D.cfg.ignore[m.id] && vals[m.id] < z.opt;
      rows.push(h('span', { class: 'mn' }, m.n), meter(vals[m.id], z), h('span', { class: 'mv' }, C.fmt(vals[m.id], 1)), appRules() ? zoneMark(vals[m.id], z, off) : off ? h('span', { class: 'pill' }, 'вне расчёта') : zonePill(vals[m.id], z));   // (в эталоне нет) с днями «День N» — значок зоны без подписи, легенды нет (marks.ts)
    }
    const weeks = h('a', { class: 'btn ghost sm', href: '#muscles' }, 'По неделям');   // (в эталоне нет) с днями «День N» — в одной строке с «Среднее / Эта неделя»
    out.push(h('section', { class: 'card' }, h('div', { class: 'sec-h' }, h('div', null, h('h2', null, 'Нагрузка по мышцам'), h('p', { class: 'sub' }, (by === 'week' ? weekNote(true) + ' ' : 'Подходов в неделю, ' + refTxt + '. ') + 'Подсвеченный участок шкалы — рабочая зона ' + z.opt + '–' + z.high + ', риска — минимум ' + z.min + '.')), appRules() ? null : weeks),
      appRules() ? h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:8px' }, bySeg('ov', 'Что показать в нагрузке по мышцам', by, v => { S.ui.loadBy = v; }), weeks) : null,
      h('div', { class: appRules() ? 'meters marks' : 'meters' }, rows)));   // (в эталоне нет) с днями «День N» легенды значков под списком нет (просьба владельца, 2 декабря 2026)
  } else if (appRules() && !weekDays()) out.push(soonMuscles());     // (в эталоне нет) первой полной недели ещё нет: блок на месте, числа — после неё (later.ts)
  return out;
}
