import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkRequest } from '../src/domain/requestGuard.js';
import { applyTaskPatch } from '../src/domain/taskPatch.js';

const json = { host: 'localhost:3000', 'content-type': 'application/json' };

test('local page requests are allowed', () => {
  assert.equal(checkRequest({ method: 'GET', headers: { host: '127.0.0.1:3000' } }), null);
  assert.equal(checkRequest({ method: 'POST', headers: json }), null);
  assert.equal(checkRequest({ method: 'POST', headers: { ...json, origin: 'http://localhost:3000' } }), null);
});

test('other hosts, other origins, and non-JSON writes are rejected', () => {
  assert.equal(checkRequest({ method: 'GET', headers: { host: 'evil.example' } }).status, 403);
  assert.equal(checkRequest({ method: 'GET', headers: {} }).status, 403);
  assert.equal(checkRequest({ method: 'POST', headers: { ...json, origin: 'https://evil.example' } }).status, 403);
  assert.equal(checkRequest({ method: 'POST', headers: { ...json, origin: 'null' } }).status, 403);
  assert.equal(checkRequest({ method: 'POST', headers: { ...json, 'content-type': 'text/plain' } }).status, 415);
});

test('task patch changes only editable fields', () => {
  const task = { id: 'task_1', title: '조사', assignee: '미배정', importance: '중', criteria: { mustDo: '전' } };
  const next = applyTaskPatch({
    task,
    patch: { id: '"><img src=x>', title: 'x', assignee: '조수현', importance: '최상', criteria: { mustDo: '후', extra: 'x' } }
  });
  assert.deepEqual(next, { id: 'task_1', title: '조사', assignee: '조수현', importance: '중', criteria: { mustDo: '후' } });
  assert.deepEqual(applyTaskPatch({ task, patch: null }), task);
});

test('ids are escaped in markup and the server listens only on this computer', async () => {
  const app = await readFile(new URL('../src/public/app.js', import.meta.url), 'utf8');
  const server = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /="\$\{(entry|task|candidate)\.id\}"/);
  assert.match(server, /server\.listen\(port, '127\.0\.0\.1'/);
});
