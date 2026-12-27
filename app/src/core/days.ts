/* Дни программы без привязки к дням недели и их число в неделе (решения владельца, 19 ноября 2026; в эталоне этого нет).
   В артефакте дней три, и это понедельник, среда и пятница. В приложении день — это просто «День 1…N», а сколько их —
   два, три или четыре — атлет выбирает на «Программе» (настройка профиля days). Записи при этом не меняются:
   прежние идентификаторы mon / wed / fri остаются днями 1–3, четвёртый день — d4.

   Вся логика читает дни из общей таблицы SLOTS / SLOT (catalog.ts). Пока приложение не вызвало useDays, таблица — как в эталоне:
   такой её видят эталонные тесты и сверка экранов с артефактом. useDays(n) переписывает таблицу на месте: в SLOTS — первые n дней,
   в SLOT — все четыре, чтобы прежняя запись «дня 3» читалась и при двух днях. Поле dow в этом режиме — не день недели, а место дня
   в неделе: по нему сборка ставит лёгкий день «подальше от тяжёлого». Кроме таблицы дней здесь два правила, которых в эталоне нет:
   dayStale — какая запись дня шаблоном не служит, и awayDays — что стоит в днях вне недели; оба держит tests/days.test.ts.
   И ещё planView — тренировка, как её видит шаблон дня, когда упражнение в ней заменили на тренировке (tests/wkswap.test.ts),
   и nextDay — какой день дневник предлагает следующим: дни идут по порядку, атлет их не выбирает (tests/order.test.ts). */
import { SLOT, SLOTS } from './catalog.ts';
import { isCycle, isLight } from './config.ts';
import { isInj } from './rules.ts';
import { work } from './sets.ts';
import type { Cfg, Item, ProgEntry, Slot, Workout } from './types.ts';

/** Идентификаторы дней по порядку: день 1, 2, 3 и 4. Первые три — как в записях артефакта */
export const DAY_IDS = ['mon', 'wed', 'fri', 'd4'];
/** Сколько дней в неделе можно выбрать */
export const DAY_COUNTS = [2, 3, 4];
/* таблица эталона, какой она была при загрузке */
const WEEK: Slot[] = SLOTS.map(s => Object.assign({}, s));
/* место дня в неделе при двух, трёх и четырёх днях: дни стоят как можно равномернее */
const POS: Record<number, number[]> = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5] };

/** Как сейчас устроены дни: week — как в эталоне (три дня с именами дней недели); иначе «День N», n — сколько их в неделе */
export const DAYS = { week: true, n: 3 };
/** Число дней из настройки профиля, как она лежит в хранилище: 2, 3 или 4; нет поля или оно негодное — 3 */
export const daysOf = (raw: { days?: number } | null | undefined) => { const v = raw ? Math.round(+raw.days!) : 0; return DAY_COUNTS.includes(v) ? v : 3; };
/** Номер дня по идентификатору: mon — 1, wed — 2, fri — 3, d4 — 4; чужой идентификатор — 0 */
export const dayNo = (id: string) => DAY_IDS.indexOf(id) + 1;

/* Дни недели (просьба владельца, 6 декабря 2026): в мастере атлет отмечает не число дней, а сами дни — Пн, Ср, Пт. День программы остаётся «Днём N»:
   «День 1» — первый отмеченный день от понедельника, «День 2» — второй и так далее; тренировки идут по порядку, как раньше (nextDay).
   Отмеченные дни лежат в настройке профиля (week, числа 1–7 от понедельника); из них — число дней (days) и дни подряд (pairs; просьба владельца тем же днём):
   два дня подряд — «Масса» сплитом, у мышцы один день (core/rules.ts, splitOn, пара «mon-wed» или «wed-mon» — Вс и Пн); при трёх днях — правило
   «Дни подряд» (в двух соседних днях мышца основная только в одном, core/rules.ts, pairsOf); при четырёх днях «Масса» — сплит и так, а в «Силе» и «Гибриде»
   в днях подряд не делятся только ноги (выбор владельца «Ноги не подряд», 6 декабря 2026; core/rules.ts, legsOnly) */
/** Короткие названия дней недели: 1 — понедельник … 7 — воскресенье */
export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
/** Отмеченные дни недели из настройки, как она лежит в хранилище: целые 1–7 без повторов, по порядку недели; негодное — пусто */
export const weekList = (raw: unknown): number[] => Array.isArray(raw) ? [...new Set(raw.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= 7))].sort((a, b) => a - b) : [];
/** Дни подряд по отмеченным дням недели: строки «mon-wed», как в настройке pairs. День программы i — i-й отмеченный день; пара — соседние дни программы по кругу,
    между которыми в календаре сутки (Вс и Пн — тоже). При двух днях — одна пара: «mon-wed» (Сб и Вс) или «wed-mon» (Пн и Вс) */
export function weekPairs(week: number[]): string[] {
  const n = week.length, out: string[] = [];
  if (n < 2) return out;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (i !== j && (week[j] - week[i] + 7) % 7 === 1 && (n > 2 || !out.length)) out.push(DAY_IDS[i] + '-' + DAY_IDS[j]); }
  return out;
}
/** Какие дни недели отмечены при n днях: сохранённые, если их ровно n; иначе (профиль, где дни недели ещё не выбирали, или число дней поменяли
    без них — программой текстом, «Вернуть прежнюю») — первые по календарю дни с теми же днями подряд, что сохранены (pairs), а если таких нет — дни через равные
    промежутки, как стоят дни программы (POS): 2 — Пн, Чт; 3 — Пн, Ср, Пт; 4 — Пн, Вт, Чт, Пт */
export function weekOf(raw: { week?: unknown; pairs?: unknown } | null | undefined, n: number): number[] {
  const k = DAY_COUNTS.includes(n) ? n : 3, saved = weekList(raw && raw.week);
  if (saved.length === k) return saved;
  const links = k < 3 ? ['mon-wed', 'wed-mon'] : DAY_IDS.slice(0, k).map((id, i, a) => id + '-' + a[(i + 1) % k]);
  const want = (Array.isArray(raw && raw.pairs) ? (raw!.pairs as unknown[]) : []).filter((x): x is string => typeof x === 'string' && links.includes(x)).sort().join();
  const fits = (w: number[]) => weekPairs(w).sort().join() === want;
  if (fits(POS[k])) return POS[k].slice();
  const pick = (from: number, left: number, got: number[]): number[] | null => {
    if (!left) return fits(got) ? got : null;
    for (let d = from; d <= 7 - left + 1; d++) { const w = pick(d + 1, left - 1, got.concat(d)); if (w) return w; }
    return null;
  };
  return pick(1, k, []) || POS[k].slice();
}

/** Переписать таблицу дней: n дней «День 1…n» без привязки к дням недели; week — вернуть таблицу эталона */
export function useDays(n?: number | null, week?: boolean) {
  const k = week ? WEEK.length : daysOf({ days: n as number });
  const table: Slot[] = week ? WEEK.map(s => Object.assign({}, s))
    : DAY_IDS.map((id, i) => ({ id, n: 'День ' + (i + 1), s: 'День ' + (i + 1), dow: i < k ? POS[k][i] : POS[4][i] }));
  SLOTS.splice(0, SLOTS.length, ...table.slice(0, k));
  for (const id of Object.keys(SLOT)) delete SLOT[id];
  for (const s of table) SLOT[s.id] = s;
  DAYS.week = !!week; DAYS.n = k;
}

/** Запись дня, которого нет в принятой программе (или он в ней пуст), сделанная до её принятия. Программа этот день заменила, поэтому шаблоном дня
    такая запись не служит: иначе, вернувшись от двух дней к трём, атлет получил бы прежнюю пятницу поверх новой программы —
    и базовое, уже переехавшее в другой день, стояло бы дважды. С таблицей дней эталона такого не бывает: там дней всегда три */
export const dayStale = (cfg: Cfg, slot: string | null | undefined, w?: { date: string } | null) => {
  const P = cfg && cfg.program;
  return !DAYS.week && !!(slot && P && P.slots && !(Array.isArray(P.slots[slot]) && P.slots[slot].length) && w && w.date < P.since);
};
/* упражнение, которое задела травма, — с числом подходов обычного плана: прерванное и сделанное вполовину не урезает день (injury.ts) */
const whole = (it: Item): Item => {
  if (!isInj(it)) return it;
  const sets = it.sets.filter(s => !s.warm).slice(0, it.inj), w = sets.length ? sets[sets.length - 1].w : null;
  while (sets.length < it.inj!) sets.push({ w, r: null, skip: true });
  return Object.assign({}, it, { sets });
};
/** Тренировка, как её видит шаблон дня (просьба владельца, 29 ноября 2026; ui/wkswap.ts). Упражнение, которое заменили на тренировке, в шаблоне —
    снова то, что стояло в плане, на своём месте и с числом подходов замены; если в прежнем успели записать подходы и оно осталось в тренировке,
    в шаблоне стоит оно. Сама запись программу не меняет: замена «в программе» пишется в принятую программу явно, и та начинается со следующего дня,
    поэтому «Вернуть прежнюю» отменяет и её. Тренировку без замен возвращает как есть: в записях первой версии полей of и once нет */
export function planView<T extends { items: Item[] }>(w: T): T {
  if (!w.items.some(it => it.of || isInj(it))) return w;
  const items: Item[] = [];
  for (const x of w.items) {
    const it = whole(x);
    if (!it.of) { items.push(it); continue; }
    if (w.items.some(x => x.ex === it.of) || items.some(x => x.ex === it.of)) continue;
    const o = Object.assign({}, it, { ex: it.of });
    delete o.of; delete o.once;
    items.push(o);
  }
  return Object.assign({}, w, { items });
}
/** Дни, которых в выбранной неделе нет, но в которых сейчас что-то стоит: принятая программа, пока по ней в этом дне не тренировались,
    иначе последняя тренировка дня. В план такие дни не попадают; по ним сборка узнаёт, что переезжает, а «Сейчас» считает нынешнюю неделю целиком */
export function awayDays(workouts: Workout[], cfg: Cfg) {
  const out: { id: string; items: ProgEntry[] }[] = [];
  if (DAYS.week) return out;
  const P = cfg.program;
  for (const id of DAY_IDS) {
    if (SLOTS.some(sl => sl.id === id)) continue;
    let last: Workout | null = null;
    for (const w of workouts) if (!w.open && w.slot === id && w.items.length) last = w;
    const day = P && P.slots && Array.isArray(P.slots[id]) ? P.slots[id] : null;
    const items: ProgEntry[] = day && day.length && (!last || last.date < P!.since) ? day.filter(e => cfg.ex[e.ex]).map(e => e.n ? { ex: e.ex, n: e.n } : { ex: e.ex })
      : last && !dayStale(cfg, id, last) ? planView(last).items.filter(it => cfg.ex[it.ex]).map(it => { const e: ProgEntry = { ex: it.ex }; if (!isCycle(cfg, it.ex) && !isLight(cfg, it.ex)) e.n = it.sets.filter(x => !x.warm).length; return e; })
      : [];
    if (items.length) out.push({ id, items });
  }
  return out;
}
/** День, который дневник предлагает следующим (просьба владельца, 2 декабря 2026). Атлет день не выбирает: дни идут по порядку и по кругу —
    за днём последней пройденной тренировки следующий день недели, после последнего — снова «День 1»; пока ничего не пройдено — «День 1».
    Пройдена — законченная тренировка хотя бы с одним рабочим подходом: тренировка, где всё «не делал», день не продвигает. Последняя — по дате,
    как в журнале. Новая программа (её поле day1 — дата, с которой она идёт) начинается с «Дня 1»: тренировки до этой даты не в счёт; программы,
    принятые раньше, поля не знают — счёт по всем тренировкам. Дни, пустые в принятой программе, пропускаются; без программы — все дни недели.
    Тренировок прежнего дневника (old) здесь нет: их в план не берут (ui/state.ts, derive). Только с днями «День N»: с таблицей дней эталона — nextSlot */
export function nextDay(workouts: Workout[], cfg: Cfg) {
  const P = cfg.program, from = P && P.day1 || '', n = SLOTS.length;
  const full = (id: string) => !P || !P.slots || (Array.isArray(P.slots[id]) && P.slots[id].length > 0);
  const days = SLOTS.some(s => full(s.id)) ? SLOTS.filter(s => full(s.id)) : SLOTS.slice();
  let last: Workout | null = null;
  for (const w of workouts) {
    if (w.open || w.old || !w.slot || w.date < from || !(w.items.some(it => work(it).length) || (w.items.length && w.items.every(isInj)))) continue;
    if (!last || w.date > last.date || (w.date === last.date && w.id > last.id)) last = w;
  }
  if (!last) return days[0].id;
  const i = SLOTS.findIndex(s => s.id === last!.slot);                // день вне недели (−1) — дальше «День 1»
  for (let k = 1; k <= n; k++) { const s = SLOTS[(i + k + n) % n]; if (days.includes(s)) return s.id; }
  return days[0].id;
}
