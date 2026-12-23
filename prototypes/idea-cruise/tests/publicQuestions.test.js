import test from 'node:test';
import assert from 'node:assert/strict';
import { addPublicQuestion, clearPublicQuestions } from '../src/domain/publicQuestions.js';

test('public questions are visible without author names', () => {
  const questions = addPublicQuestion({
    questions: [],
    question: '라즈베리 파이 학습부 기준이 뭐야?',
    entries: [
      {
        title: '라즈베리 파이 학습부',
        text: '라즈베리 파이에서 사용할 데이터와 학습 기준을 정한다.',
        fixed: true
      }
    ]
  });

  assert.equal(questions.length, 1);
  assert.equal(questions[0].question, '라즈베리 파이 학습부 기준이 뭐야?');
  assert.match(questions[0].answer, /라즈베리 파이 학습부/);
  assert.equal('author' in questions[0], false);
});

test('clears all public questions', () => {
  const questions = clearPublicQuestions({
    questions: [
      { id: 'question_1', question: '첫 질문', answer: '답변' }
    ]
  });

  assert.deepEqual(questions, []);
});
