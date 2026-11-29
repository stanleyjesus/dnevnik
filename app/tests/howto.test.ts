/* «Как делать» (src/core/howto.ts, src/ui/howto/): у каждого упражнения встроенного справочника — три строки о технике;
   рисунки, на которые ссылается справочник, лежат в сборке парой (начало и конец), без белого фона и с цветом от темы;
   лишних рисунков нет; упражнение профиля находится и по названию. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { howTo } from '../src/core/howto.ts';
import { STARTER } from '../src/core/starter.ts';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'ui', 'howto');
const ids = Object.keys(STARTER);

test('у каждого упражнения встроенного справочника — три короткие строки о технике', () => {
  for (const id of ids) {
    const h = howTo(id, STARTER[id].n);
    assert.ok(h, id + ': нет текста');
    assert.equal(h!.t.length, 3, id + ': строк не три');
    for (const s of h!.t) {
      assert.ok(s.length >= 8 && s.length <= 110, id + ': строка слишком короткая или длинная — ' + s);
      assert.match(s, /^[А-ЯЁ]/, id + ': строка с заглавной буквы — ' + s);
      assert.match(s, /\.$/, id + ': строка с точкой в конце — ' + s);
    }
  }
});

test('упражнение профиля находится по названию встроенного; незнакомое — нет', () => {
  assert.ok(howTo('my_squat', 'приседания со штангой'));
  assert.equal(howTo('my_ex', 'Моё упражнение'), null);
});

test('рисунки: у каждого — пара файлов, без белого фона, линии цветом темы; лишних файлов нет', () => {
  const used = new Set<string>();
  for (const id of ids) {
    const h = howTo(id, STARTER[id].n)!;
    if (!h.pic) { assert.ok(!h.near, id + ': подпись о похожем рисунке без рисунка'); continue; }
    for (const k of [1, 2]) {
      const f: string = h.pic + '-' + k + '.svg';
      used.add(f);
      assert.ok(fs.existsSync(path.join(dir, f)), id + ': нет файла ' + f);
    }
  }
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.svg'));
  assert.deepEqual(files.filter(f => !used.has(f)), [], 'рисунки, на которые никто не ссылается');
  let total = 0;
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    total += s.length;
    assert.match(s, /^<svg [^>]*viewBox="/, f + ': не svg с viewBox');
    assert.ok(!/fill="#(fff|FFF|ffffff|FFFFFF)"/.test(s), f + ': белый фон');
    assert.ok(s.includes('currentColor'), f + ': линии не цветом темы');
    assert.ok(!/<script|on[a-z]+=|href=/i.test(s), f + ': в рисунке скрипт или ссылка');
    assert.ok(s.length <= 24 * 1024, f + ': больше 24 КБ');
  }
  assert.ok(total <= 1.5 * 1024 * 1024, 'все рисунки вместе больше 1.5 МБ: ' + Math.round(total / 1024) + ' КБ');
});
