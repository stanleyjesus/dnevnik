/* Номер версии наверху приложения (просьба владельца, 3 декабря 2026, выбор «1.0.1, 1.0.2…»; src/ui/appver.ts): «1.0», «1.0.1» …
   Его ставит сборка (scripts/build.mjs, appVersion): первые две цифры — из deploy/version.json, третья — сколько коммитов главной
   линии легло поверх последней правки этого файла, ноль не пишется. Проверяется на временном репозитории: так номер не зависит
   от истории проекта. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { appVersion } = await import('../scripts/build.mjs' as string) as { appVersion: (dir: string) => string };

const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
const git = (dir: string, ...args: string[]) => {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: ENV, windowsHide: true });
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + r.stderr);
  return r.stdout.trim();
};
const write = (dir: string, file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); };
const commit = (dir: string, file: string, text: string) => { write(dir, file, text); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', file); };
const name = (dir: string, n: string) => commit(dir, 'deploy/version.json', JSON.stringify({ name: n }, null, 2) + '\n');

test('номер растёт сам: каждый коммит главной линии — +1 к третьей цифре, слияние ветки — тоже +1, новые первые цифры — снова без третьей', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appver-'));
  try {
    git(dir, 'init', '-q', '-b', 'main');
    commit(dir, 'a.txt', 'до версии');
    name(dir, '1.0');
    assert.equal(appVersion(dir), '1.0', 'слияние, которое добавило файл версии, — 1.0, а не 1.0.0');
    commit(dir, 'a.txt', 'первое обновление');
    assert.equal(appVersion(dir), '1.0.1');
    git(dir, 'checkout', '-q', '-b', 'task');
    commit(dir, 'b.txt', 'шаг 1');
    commit(dir, 'b.txt', 'шаг 2');
    git(dir, 'checkout', '-q', 'main');
    git(dir, 'merge', '-q', '--no-ff', '-m', 'слияние задачи', 'task');
    assert.equal(appVersion(dir), '1.0.2', 'слияние ветки из двух коммитов — одно обновление');
    for (let i = 3; i <= 10; i++) commit(dir, 'a.txt', 'обновление ' + i);
    assert.equal(appVersion(dir), '1.0.10', 'после 1.0.9 — 1.0.10');
    name(dir, '1.1');
    assert.equal(appVersion(dir), '1.1', 'новые первые цифры по слову владельца начинают счёт заново');
    commit(dir, 'a.txt', 'после 1.1');
    assert.equal(appVersion(dir), '1.1.1');
    name(dir, '2.0');
    assert.equal(appVersion(dir), '2.0');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('посчитать нельзя — «.?» на месте третьей цифры: неполная история, файла версии ещё нет в истории, папка не под git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appver-'));
  try {
    const repo = path.join(dir, 'repo'), shallow = path.join(dir, 'shallow'), bare = path.join(dir, 'bare');
    fs.mkdirSync(repo);
    git(repo, 'init', '-q', '-b', 'main');
    name(repo, '1.0');
    commit(repo, 'a.txt', 'обновление');
    commit(repo, 'a.txt', 'ещё обновление');
    assert.equal(appVersion(repo), '1.0.2');
    git(dir, 'clone', '-q', '--depth', '1', 'file://' + repo.replace(/\\/g, '/'), 'shallow');
    assert.equal(appVersion(shallow), '1.0.?', 'клон с одним коммитом не знает, сколько было слияний');
    fs.mkdirSync(bare);
    write(bare, 'deploy/version.json', JSON.stringify({ name: '1.0' }) + '\n');
    assert.equal(appVersion(bare), '1.0.?');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
