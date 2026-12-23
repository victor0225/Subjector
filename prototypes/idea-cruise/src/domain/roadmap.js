function nowIso() {
  return new Date().toISOString();
}

function asList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(value ?? '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function summaryFromText(text) {
  const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '회의 중 정리된 큰 주제입니다.';
  return normalized.length > 112 ? `${normalized.slice(0, 112)}...` : normalized;
}

export function normalizeRoadmapEntry(entry) {
  const text = String(entry?.text ?? '').trim();
  return {
    ...entry,
    title: String(entry?.title ?? '새 topic').trim(),
    text,
    summary: String(entry?.summary ?? summaryFromText(text)).trim(),
    context: String(entry?.context ?? text ?? '').trim(),
    fixedItems: asList(entry?.fixedItems),
    openItems: asList(entry?.openItems),
    scope: String(entry?.scope ?? '이 카드와 하위 브랜치에서 만들어지는 task 기준으로 사용합니다.').trim(),
    position: entry?.position && Number.isFinite(entry.position.x) && Number.isFinite(entry.position.y)
      ? { x: entry.position.x, y: entry.position.y }
      : null,
    fixed: Boolean(entry?.fixed)
  };
}

export function roadmapDetailSections(entry) {
  const normalized = normalizeRoadmapEntry(entry);
  if (normalized.fixed) {
    return [
      {
        title: '기준 내용',
        body: normalized.summary || normalized.text
      },
      {
        title: '회의에서 확정된 근거',
        items: normalized.fixedItems.length ? normalized.fixedItems : [normalized.text || '회의에서 기준으로 고정했습니다.']
      },
      {
        title: '적용 범위',
        body: normalized.scope
      }
    ];
  }

  return [
    {
      title: '현재 정리된 내용',
      body: normalized.summary || normalized.text
    },
    {
      title: '아직 결정 안 된 부분',
      items: normalized.openItems.length ? normalized.openItems : ['회의에서 마무리되면 고정 버튼으로 기준화합니다.']
    }
  ];
}

export function createRoadmapSnapshot({ entries = [], tasks = [], questions = [] }) {
  const normalizedEntries = entries.map(normalizeRoadmapEntry);
  const fixedCount = normalizedEntries.filter((entry) => entry.fixed).length;
  return {
    savedAt: nowIso(),
    entries: normalizedEntries,
    fixedCount,
    unfixedCount: normalizedEntries.length - fixedCount,
    taskCount: tasks.length,
    questionCount: questions.length
  };
}

export function defaultRoadmapEntries() {
  return [
    normalizeRoadmapEntry({
      id: 'roadmap_goal',
      title: '전술 헤드셋 MVP 기준',
      text: '전술 헤드셋 MVP를 만드는 프로젝트의 최상위 기준이다.',
      summary: '전술 헤드셋 MVP의 최상위 목표. 세부 구현은 장치, 학습, 통신 브랜치로 나눈다.',
      context: '현재 대화에서 반복적으로 확인된 프로젝트 중심 목표입니다. 하위 카드는 회의에서 나뉜 큰 역할 단위입니다.',
      fixedItems: ['전술 헤드셋을 만드는 프로젝트라는 방향', '로드맵은 회의에서 결정된 기준을 중심으로 유지'],
      scope: '모든 하위 브랜치와 task 후보의 상위 기준으로 사용합니다.',
      fixed: true,
      parentId: null,
      position: { x: 56, y: 280 }
    }),
    normalizeRoadmapEntry({
      id: 'roadmap_sound',
      title: '소리 수집 장치부',
      text: '헤드셋과 ESP32 연결을 통해 소리 입력을 받는 흐름이다.',
      summary: '헤드셋/ESP32 연결을 소리 입력 장치 쪽으로 다룬다.',
      context: '헤드셋, ESP32 연결부는 소리를 듣는 것과 관련된 카드라고 사용자가 정리했습니다.',
      fixedItems: ['헤드셋/ESP32 연결은 소리 입력 쪽으로 분류', '라즈베리 파이끼리 통신하는 문제와 분리'],
      scope: '마이크, 오디오 입력, 소음 필터링 기준을 잡는 task에 적용합니다.',
      fixed: true,
      parentId: 'roadmap_goal',
      position: { x: 366, y: 96 }
    }),
    normalizeRoadmapEntry({
      id: 'roadmap_learning',
      title: '라즈베리 파이 학습부',
      text: '라즈베리 파이에서 사용할 데이터와 학습 기준을 정하는 흐름이다.',
      summary: '데이터 선정과 학습/분류 기준을 잡는 브랜치.',
      context: '라즈베리 파이를 사용해 학습을 진행하는 방향에서 나온 큰 주제입니다.',
      fixedItems: ['라즈베리 파이 학습부를 독립 브랜치로 유지', '드론 소리/말소리 데이터 기준이 이 브랜치 아래로 연결됨'],
      scope: '데이터셋, 라벨, 학습/추론 기준 task에 적용합니다.',
      fixed: true,
      parentId: 'roadmap_goal',
      position: { x: 366, y: 280 }
    }),
    normalizeRoadmapEntry({
      id: 'roadmap_comm',
      title: '라즈베리 파이 통신부',
      text: '라즈베리 파이끼리 데이터를 주고받는 방식을 정한다.',
      summary: '라즈베리 파이끼리 통신하는 방법을 정리하는 브랜치.',
      context: '사용자가 통신부는 라즈베리 파이끼리 통신하는 방법에 관한 것이라고 정리했습니다. 구현 방식은 아직 기준화되지 않았습니다.',
      fixedItems: ['소리 입력 브랜치와 통신 브랜치는 같은 것이 아님'],
      openItems: ['Wi-Fi, BLE, 로컬 네트워크 등 통신 방식', '통신 지연/안정성 기준'],
      scope: '장치 간 통신 방식과 통합 연결 task에 적용합니다.',
      fixed: false,
      parentId: 'roadmap_goal',
      position: { x: 366, y: 464 }
    }),
    normalizeRoadmapEntry({
      id: 'roadmap_data',
      title: '데이터 기준',
      text: '드론 소리, 말소리 등 학습 데이터의 범위와 기준을 정한다.',
      summary: '드론 소리/말소리 데이터를 어떤 기준으로 쓸지 정하는 카드.',
      context: '이전 그림에서 라즈베리 파이 학습부 오른쪽으로 데이터 카드가 이어졌습니다.',
      fixedItems: ['드론 소리와 말소리 데이터가 후보로 언급됨'],
      openItems: ['어떤 환경의 소리를 포함할지', '데이터 수집/라벨링 담당'],
      scope: '학습 데이터 조사와 전처리 task의 기준으로 사용합니다.',
      fixed: false,
      parentId: 'roadmap_learning',
      position: { x: 676, y: 238 }
    })
  ];
}
