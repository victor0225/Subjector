import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('main page keeps roadmap with public questions and task candidates', async () => {
  const html = await readFile(new URL('../src/public/index.html', import.meta.url), 'utf8');

  assert.match(html, /id="saveRoadmapButton"/);
  assert.match(html, /id="publicQuestions"/);
  assert.match(html, /id="questionForm"/);
  assert.match(html, /id="tasks"/);
  assert.doesNotMatch(html, /id="recordButton"/);
  assert.doesNotMatch(html, /meeting-panel/);
});

test('client script wires roadmap save, public questions, and drag persistence', async () => {
  const script = await readFile(new URL('../src/public/app.js', import.meta.url), 'utf8');

  assert.match(script, /\/api\/save-roadmap/);
  assert.match(script, /\/api\/public-question/);
  assert.match(script, /\/api\/clear-public-questions/);
  assert.match(script, /\/api\/update-entry-position/);
  assert.match(script, /pointerdown/);
});
