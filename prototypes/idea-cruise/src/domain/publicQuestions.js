let questionCounter = 0;

function nowIso() {
  return new Date().toISOString();
}

function answerFromRoadmap({ question, entries }) {
  const normalizedQuestion = String(question ?? '').toLowerCase();
  const matchingEntry = (entries ?? []).find((entry) => {
    const haystack = `${entry.title ?? ''} ${entry.text ?? ''}`.toLowerCase();
    return normalizedQuestion
      .split(/\s+/)
      .filter((token) => token.length >= 2)
      .some((token) => haystack.includes(token));
  });

  if (!matchingEntry) {
    return '현재 로드맵에서 바로 연결되는 기준을 찾지 못했습니다. 회의에서 이 질문을 새 topic으로 추가하거나 기존 카드에 맥락을 적어두는 편이 좋습니다.';
  }

  const fixedLabel = matchingEntry.fixed ? '고정된 기준' : '아직 미고정인 기준';
  return `${matchingEntry.title}는 ${fixedLabel}으로 정리되어 있습니다. 현재 내용: ${matchingEntry.text}`;
}

export function addPublicQuestion({ questions = [], question, entries = [] }) {
  const normalizedQuestion = String(question ?? '').trim();
  if (!normalizedQuestion) return questions;

  questionCounter += 1;
  return [
    {
      id: `question_${questionCounter}`,
      question: normalizedQuestion,
      answer: answerFromRoadmap({ question: normalizedQuestion, entries }),
      createdAt: nowIso()
    },
    ...questions
  ];
}

export function clearPublicQuestions() {
  return [];
}
