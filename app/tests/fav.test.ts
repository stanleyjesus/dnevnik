/* «Топ упражнения» на «Обзоре» (просьба владельца, 2 декабря 2026; ui/fav.ts, ui/favbox.ts; docs/01, раздел 2). Здесь — что стоит в блоке
   и что можно выбрать, без экрана: пока атлет ничего не выбрал — базовые в силовой роли (у «Силы» и «Гибрида»; в «Массе» их нет — пустой блок),
   выбранное хранится в настройке профиля (поле fav) и проходит резервную копию туда и обратно. Сам экран проверяет сценарий
   «обзор: топ упражнения» (npm run screens -- --дни). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BACKENDS, readJson, seedBackup } from './helpers.ts';
import { Core } from '../src/core/index.ts';
import { useDays } from '../src/core/days.ts';
import { FAV_MAX, favDefault, favIds, favPool, progIds } from '../src/ui/fav.ts';
import { addToHistory, exportBackup, importBackup } from '../src/data/backup.ts';
import type { ExDef, Workout } from '../src/core/types.ts';
import type { RawCfg } from '../src/ui/types.ts';

function withDays<T>(n: number, fn: () => T): T { useDays(n, false); try { return fn(); } finally { useDays(null, true); } }
const seedRaw = (): RawCfg => readJson('data/config.json');
const seedW = (): Workout[] => Core.sortW(readJson('data/workouts.json').map((d: { date: string }) => Core.fromDoc(d.date, d)));
/* то, что видит «Обзор»: настройка, программа по дням и статистика упражнений — как в derive (ui/state.ts) */
const look = (raw: RawCfg) => withDays(3, () => {
  const cfg = Core.mergeCfg(raw), W = seedW(), stats = Core.allStats(W, cfg), prog = progIds(W, cfg);
  return { cfg, stats, prog, ids: favIds(raw, cfg, stats, prog), pool: favPool(cfg, stats, prog, favIds(raw, cfg, stats, prog)) };
});

test('в блоке до трёх упражнений', () => assert.equal(FAV_MAX, 3));

test('«Масса» и примерные данные без программы: базовых в силовой роли нет — блок пустой, выбрать можно из программы и журнала', () => {
  const v = look(seedRaw());
  assert.deepEqual(v.ids, [], 'по умолчанию ничего: три карточки «Добавь любимое упражнение»');
  assert.ok(v.prog.length > 10 && v.prog.includes('bench'), 'упражнения программы — по дням');
  assert.deepEqual(v.pool.prog, v.prog, 'в списке сначала все упражнения программы в порядке дней');
  assert.ok(v.pool.more.length > 0 && v.pool.more.every(id => !v.prog.includes(id) && v.stats.some(s => s.id === id)), 'потом остальные из журнала');
  assert.deepEqual(v.pool.more, v.pool.more.slice().sort((a, b) => Core.exName(v.cfg, a).localeCompare(Core.exName(v.cfg, b), 'ru')), 'остальные — по названию');
  assert.ok(![...v.pool.prog, ...v.pool.more].some(id => Core.isLight(v.cfg, id)), 'лёгких дней в списке нет');
});

test('«Сила» и «Гибрид»: по умолчанию в блоке базовые в силовой роли — с записями и те, что в программе ещё без записей', () => {
  const raw = seedRaw();
  (raw.ex.bench as ExDef).goal = 'auto';                                   // жим лежа — сила по запасу
  (raw.ex.pullup as ExDef).goal = 'hold';                                  // подтягивания — поддержание
  const v = look(raw);
  assert.deepEqual(v.ids, ['bench', 'pullup'], 'в порядке журнала, как прежние «Базовые»');
  assert.ok(!v.pool.prog.includes('bench') && !v.pool.prog.includes('pullup'), 'то, что уже в блоке, второй раз не предлагается');
  /* базовое в силовой роли, которого ещё нет в журнале, — тоже в блоке (раньше — «Базовые» программы без тренировок) */
  const stats = v.stats.filter(s => s.id !== 'pullup');
  assert.deepEqual(withDays(3, () => favDefault(v.cfg, stats, v.prog)), ['bench', 'pullup']);
  /* базовое не в силовой роли (в «Массе» — двойная прогрессия) в блок само не встаёт */
  assert.deepEqual(look(seedRaw()).ids.includes('bench'), false);
});

test('выбор атлета: стоит вместо базовых, без повторов и без того, чего нет ни в справочнике, ни в журнале; пустой выбор — пустой блок', () => {
  const raw = seedRaw();
  (raw.ex.bench as ExDef).goal = 'auto';
  raw.fav = ['tri_overhead', 'nope', 'tri_overhead', 'leg_press'];
  const v = look(raw);
  assert.deepEqual(v.ids, ['tri_overhead', 'leg_press'], 'жим лежа в силовой роли не встаёт сам, когда выбор есть');
  assert.ok(v.pool.prog.includes('bench') && !v.pool.prog.includes('tri_overhead'));
  raw.fav = [];
  assert.deepEqual(look(raw).ids, [], 'убрал всё — блок пустой, базовые сами не возвращаются');
});

for (const b of BACKENDS) {
  test(b.name + ': выбор лежит в настройке профиля и проходит резервную копию туда и обратно; «Добавить в историю» его не трогает', async () => {
    const src = seedBackup();
    src.profiles[0].config = Object.assign({}, src.profiles[0].config, { fav: ['bench', 'tri_overhead'] });
    const s = await b.open();
    await importBackup(s, src);
    const back = await exportBackup(s, new Date(src.exportedAt));
    assert.deepEqual((back.profiles[0].config as unknown as RawCfg).fav, ['bench', 'tri_overhead']);
    const t = await b.open();
    await importBackup(t, back);
    assert.deepEqual(((await t.get('config/main')) as unknown as RawCfg).fav, ['bench', 'tri_overhead'], 'загрузка копии «Заменить всё» возвращает выбор');
    /* копия прежнего дневника поверх своих записей ложится в историю: настройка, а с ней и выбор, не меняется */
    const old = seedBackup();
    old.profiles[0].config = Object.assign({}, old.profiles[0].config, { fav: ['leg_press'] });
    await addToHistory(t, old);
    assert.deepEqual(((await t.get('config/main')) as unknown as RawCfg).fav, ['bench', 'tri_overhead'], '«Добавить в историю» выбор не трогает');
    s.close(); t.close();
  });
}
