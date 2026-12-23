import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRoadmapSnapshot,
  defaultRoadmapEntries,
  roadmapDetailSections,
  normalizeRoadmapEntry
} from '../src/domain/roadmap.js';

test('fixed roadmap entries show standard detail without unresolved section', () => {
  const entry = normalizeRoadmapEntry({
    id: 'entry_fixed',
    title: '소리 수집 장치부',
    text: '헤드셋과 ESP32 연결을 통해 소리 입력을 받는다.',
    fixed: true,
    fixedItems: ['헤드셋/ESP32 연결은 소리 입력 쪽으로 분류한다.'],
    openItems: ['ESP32가 오디오 처리까지 맡는지는 아직 애매하다.']
  });

  const sections = roadmapDetailSections(entry);

  assert.deepEqual(sections.map((section) => section.title), [
    '기준 내용',
    '회의에서 확정된 근거',
    '적용 범위'
  ]);
  assert.doesNotMatch(JSON.stringify(sections), /아직 애매|결정 안 된/);
});

test('unfixed roadmap entries keep unresolved detail visible', () => {
  const entry = normalizeRoadmapEntry({
    id: 'entry_loose',
    title: '라즈베리 파이 통신부',
    text: '라즈베리 파이끼리 통신하는 방법을 정한다.',
    fixed: false,
    openItems: ['Wi-Fi, BLE, 로컬 네트워크 중 무엇을 쓸지 정해야 한다.']
  });

  const sections = roadmapDetailSections(entry);

  assert.ok(sections.some((section) => section.title === '아직 결정 안 된 부분'));
});

test('roadmap save snapshots fixed and unfixed cards together', () => {
  const snapshot = createRoadmapSnapshot({
    entries: [
      { id: 'fixed', title: '전술 헤드셋 MVP 기준', text: '최상위 기준', fixed: true },
      { id: 'loose', title: '통합 시연 기준', text: '아직 기준 후보', fixed: false }
    ],
    tasks: [{ id: 'task_1', title: '데이터셋 조사' }],
    questions: [{ id: 'question_1', question: '데이터 기준은?' }]
  });

  assert.equal(snapshot.entries.length, 2);
  assert.equal(snapshot.fixedCount, 1);
  assert.equal(snapshot.unfixedCount, 1);
  assert.equal(snapshot.taskCount, 1);
  assert.equal(snapshot.questionCount, 1);
  assert.ok(snapshot.savedAt);
});

test('default roadmap starts from the tactical headset project branches', () => {
  const entries = defaultRoadmapEntries();
  const titles = entries.map((entry) => entry.title);

  assert.deepEqual(titles.slice(0, 4), [
    '전술 헤드셋 MVP 기준',
    '소리 수집 장치부',
    '라즈베리 파이 학습부',
    '라즈베리 파이 통신부'
  ]);
  assert.equal(entries.find((entry) => entry.title === '전술 헤드셋 MVP 기준').fixed, true);
  assert.equal(entries.find((entry) => entry.title === '라즈베리 파이 통신부').fixed, false);
});
