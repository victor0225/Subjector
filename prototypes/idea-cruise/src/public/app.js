const state = {
  entries: [],
  tasks: [],
  handoffs: [],
  questions: [],
  roadmapSnapshot: null
};

let activeTopicId = null;
let layoutCache = new Map();
let dragState = null;
let suppressClick = false;

const roadmapEl = document.querySelector('#roadmap');
const rootLinesEl = document.querySelector('#rootLines');
const topicNodesEl = document.querySelector('#topicNodes');
const cardPopoverEl = document.querySelector('#cardPopover');
const layerStateEl = document.querySelector('#layerState');
const tasksEl = document.querySelector('#tasks');
const publicQuestionsEl = document.querySelector('#publicQuestions');
const topicDialog = document.querySelector('#topicDialog');
const parentTopicEl = document.querySelector('#parentTopic');
const saveRoadmapButton = document.querySelector('#saveRoadmapButton');
const questionForm = document.querySelector('#questionForm');
const questionInput = document.querySelector('#questionInput');

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...options
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response.json();
}

function mergeState(nextState) {
  state.entries = nextState.entries ?? [];
  state.tasks = nextState.tasks ?? [];
  state.handoffs = nextState.handoffs ?? [];
  state.questions = nextState.questions ?? [];
  state.roadmapSnapshot = nextState.roadmapSnapshot ?? null;
  if (activeTopicId && !state.entries.some((entry) => entry.id === activeTopicId)) {
    activeTopicId = null;
  }
  render();
}

function render() {
  renderRoadmap();
  renderCardPopover();
  renderQuestions();
  renderTasks();
}

function renderRoadmap() {
  const layout = computeLayout(state.entries);
  layoutCache = layout.positions;
  roadmapEl.style.width = `${layout.width}px`;
  roadmapEl.style.height = `${layout.height}px`;

  rootLinesEl.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
  rootLinesEl.setAttribute('width', layout.width);
  rootLinesEl.setAttribute('height', layout.height);
  rootLinesEl.innerHTML = renderRootLines(layout.positions);

  if (state.entries.length === 0) {
    topicNodesEl.innerHTML = `
      <article class="empty-roadmap">
        <strong>아직 topic이 없습니다.</strong>
        <p>먼저 “전술 헤드셋” 같은 큰 topic을 추가하세요. 회의 중 추가한 카드는 전체 저장으로 다음 AI 반영 기준에 포함됩니다.</p>
      </article>
    `;
    layerStateEl.textContent = '첫 topic을 추가하세요.';
    roadmapEl.classList.remove('card-layer-on');
    return;
  }

  roadmapEl.classList.toggle('card-layer-on', Boolean(activeTopicId));
  layerStateEl.textContent = activeTopicId
    ? `${topicTitle(activeTopicId)}의 2층 상세를 보고 있습니다.`
    : '카드를 클릭하면 2층 상세가 열립니다. 카드는 드래그로 위치를 바꿉니다.';

  topicNodesEl.innerHTML = state.entries.map((entry) => {
    const position = layout.positions.get(entry.id);
    const currentCard = entry.cards?.[0];
    const conflict = currentCard?.type === 'source-conflict';
    return `
      <article
        class="topic-node ${entry.fixed ? 'fixed' : 'unfixed'} ${conflict ? 'conflict' : ''} ${entry.id === activeTopicId ? 'active' : ''}"
        style="left:${position.x}px;top:${position.y}px"
        data-topic="${escapeHtml(entry.id)}"
        data-drag-topic="${escapeHtml(entry.id)}"
      >
        <small>${entry.parentId ? 'Topic' : 'Project Topic'}</small>
        <strong>${escapeHtml(entry.title ?? '새 topic')}</strong>
        <span>${escapeHtml(shorten(entry.summary ?? entry.text, 112))}</span>
        <span class="topic-meta">
          ${entry.fixed ? tag('고정', 'teal') : tag('미고정', 'amber')}
          ${conflict ? tag('충돌 후보', 'rose') : ''}
        </span>
        <span class="topic-actions">
          <button data-toggle-fixed="${escapeHtml(entry.id)}" type="button">${entry.fixed ? '고정 해제' : '고정'}</button>
          <button data-open-detail="${escapeHtml(entry.id)}" type="button">2층</button>
        </span>
      </article>
    `;
  }).join('');
}

function renderRootLines(positions) {
  const lines = [];
  for (const entry of state.entries) {
    if (!entry.parentId || !positions.has(entry.parentId) || !positions.has(entry.id)) continue;
    const from = positions.get(entry.parentId);
    const to = positions.get(entry.id);
    const startX = from.x + 220;
    const startY = from.y + 72;
    const endX = to.x;
    const endY = to.y + 72;
    const midX = (startX + endX) / 2;
    lines.push(`<path class="root-line" d="M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}" />`);
  }

  const active = activeEntry();
  const currentCard = active?.cards?.[0];
  for (const affectedId of currentCard?.affectedTopics ?? []) {
    if (!positions.has(active.id) || !positions.has(affectedId)) continue;
    const from = positions.get(active.id);
    const to = positions.get(affectedId);
    const startX = from.x + 110;
    const startY = from.y + 144;
    const endX = to.x + 110;
    const endY = to.y;
    const midY = (startY + endY) / 2;
    lines.push(`<path class="impact-line" d="M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}" />`);
  }

  return lines.join('');
}

function computeLayout(entries) {
  const childrenByParent = new Map();
  for (const entry of entries) {
    const parent = entry.parentId ?? 'root';
    if (!childrenByParent.has(parent)) childrenByParent.set(parent, []);
    childrenByParent.get(parent).push(entry);
  }

  const positioned = [];
  const roots = childrenByParent.get('root') ?? [];

  function place(entry, depth, rowHint) {
    const children = childrenByParent.get(entry.id) ?? [];
    const row = positioned.length + rowHint;
    positioned.push({ entry, depth, row });
    children.forEach((child, index) => place(child, depth + 1, index));
  }

  roots.forEach((entry, index) => place(entry, 0, index));

  const positions = new Map();
  for (const item of positioned) {
    const fallback = {
      x: 56 + item.depth * 310,
      y: 82 + item.row * 172
    };
    positions.set(item.entry.id, item.entry.position ?? fallback);
  }

  const allPositions = [...positions.values()];
  const maxX = Math.max(0, ...allPositions.map((position) => position.x));
  const maxY = Math.max(0, ...allPositions.map((position) => position.y));
  return {
    positions,
    width: Math.max(980, maxX + 330),
    height: Math.max(560, maxY + 230)
  };
}

function renderCardPopover() {
  const entry = activeEntry();
  if (!entry) {
    cardPopoverEl.classList.remove('open');
    cardPopoverEl.innerHTML = '';
    return;
  }

  const position = layoutCache.get(entry.id) ?? { x: 60, y: 80 };
  const left = Math.min(position.x + 250, Number.parseInt(roadmapEl.style.width, 10) - 500);
  const top = Math.max(64, position.y - 28);
  const sections = detailSections(entry);
  const canEdit = !entry.fixed;

  cardPopoverEl.style.left = `${Math.max(24, left)}px`;
  cardPopoverEl.style.top = `${top}px`;
  cardPopoverEl.classList.add('open');
  cardPopoverEl.innerHTML = `
    <div class="popover-head">
      <div>
        <h2>2층 상세: ${escapeHtml(entry.title)}</h2>
        <p>${entry.fixed ? '고정된 기준 카드입니다. 기준 변경은 고정 해제 후 사람이 직접 저장합니다.' : '아직 회의에서 마무리되지 않은 카드입니다.'}</p>
      </div>
      <button data-close-popover type="button">닫기</button>
    </div>

    <div class="detail-sections">
      ${sections.map((section) => `
        <article>
          <strong>${escapeHtml(section.title)}</strong>
          ${section.items
            ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
            : `<p>${escapeHtml(section.body)}</p>`}
        </article>
      `).join('')}
    </div>

    <form class="topic-editor" id="detailEditor">
      <label>큰 주제
        <input data-topic-title value="${escapeHtml(entry.title ?? '')}" ${canEdit ? '' : 'disabled'} />
      </label>
      <label>브랜치
        <select data-topic-parent ${canEdit ? '' : 'disabled'}>
          <option value="">최상위 topic</option>
          ${state.entries
            .filter((candidate) => candidate.id !== entry.id)
            .map((candidate) => `<option value="${escapeHtml(candidate.id)}" ${entry.parentId === candidate.id ? 'selected' : ''}>${escapeHtml(candidate.title)}</option>`)
            .join('')}
        </select>
      </label>
      <label>1층 요약
        <textarea data-topic-summary ${canEdit ? '' : 'disabled'}>${escapeHtml(entry.summary ?? entry.text ?? '')}</textarea>
      </label>
      <label>2층 맥락
        <textarea data-topic-context ${canEdit ? '' : 'disabled'}>${escapeHtml(entry.context ?? entry.text ?? '')}</textarea>
      </label>
      <label>회의에서 fix된 사항
        <textarea data-topic-fixed-items ${canEdit ? '' : 'disabled'}>${escapeHtml((entry.fixedItems ?? []).join('\n'))}</textarea>
      </label>
      ${entry.fixed ? '' : `
        <label>아직 결정 안 된 부분
          <textarea data-topic-open-items>${escapeHtml((entry.openItems ?? []).join('\n'))}</textarea>
        </label>
      `}
      <label>적용 범위
        <textarea data-topic-scope ${canEdit ? '' : 'disabled'}>${escapeHtml(entry.scope ?? '')}</textarea>
      </label>
      <div class="actions">
        <button class="primary" data-save-topic type="submit" ${canEdit ? '' : 'disabled'}>카드 저장</button>
        <button data-toggle-fixed="${escapeHtml(entry.id)}" type="button">${entry.fixed ? '고정 해제' : '고정'}</button>
        <button data-analyze-topic type="button">AI 분석</button>
      </div>
    </form>
  `;
}

function detailSections(entry) {
  if (entry.fixed) {
    return [
      { title: '기준 내용', body: entry.summary || entry.text || '고정된 기준입니다.' },
      {
        title: '회의에서 확정된 근거',
        items: (entry.fixedItems?.length ? entry.fixedItems : [entry.text || '회의 중 기준으로 고정했습니다.'])
      },
      { title: '적용 범위', body: entry.scope || '이 카드와 연결된 하위 브랜치/task 기준으로 사용합니다.' }
    ];
  }

  return [
    { title: '현재 정리된 내용', body: entry.summary || entry.text || '아직 정리 중인 카드입니다.' },
    {
      title: '아직 결정 안 된 부분',
      items: (entry.openItems?.length ? entry.openItems : ['회의에서 마무리되면 고정 버튼으로 기준화합니다.'])
    }
  ];
}

function renderQuestions() {
  if (state.questions.length === 0) {
    publicQuestionsEl.innerHTML = '<div class="quiet-box">아직 공개 질문이 없습니다.</div>';
    return;
  }

  publicQuestionsEl.innerHTML = state.questions.map((item) => `
    <article class="question-card">
      <strong>${escapeHtml(item.question)}</strong>
      <p>${escapeHtml(item.answer)}</p>
    </article>
  `).join('');
}

function renderTasks() {
  if (state.tasks.length === 0) {
    tasksEl.innerHTML = `
      <div class="quiet-box">
        아직 task 후보가 없습니다. 회의 후 로드맵을 정리한 뒤 갱신하세요.
      </div>
    `;
    return;
  }

  tasksEl.innerHTML = state.tasks.map((task) => `
    <article class="task-card">
      <div class="task-head">
        <strong>${escapeHtml(task.title)}</strong>
        <span class="tag">${escapeHtml(task.importance ?? '중')}</span>
      </div>
      <p>${escapeHtml(task.purpose)}</p>
      <div class="task-reason">${escapeHtml(task.sourceReason ?? `${task.sourceTopicTitle ?? '이 topic'}에서 생긴 task입니다.`)}</div>
      <div class="criteria">
        ${criteriaField(task, 'successCriteria', '완료 기준')}
        ${criteriaField(task, 'mustDo', '필요 정보')}
      </div>
      <div class="selectors">
        <label>담당자
          <select data-task-field="assignee" data-task="${escapeHtml(task.id)}">
            ${['미배정', '조수현', '김조은', '배민성'].map((name) => `<option ${task.assignee === name ? 'selected' : ''}>${name}</option>`).join('')}
          </select>
        </label>
        <label>중요도
          <select data-task-field="importance" data-task="${escapeHtml(task.id)}">
            ${['상', '중', '하'].map((level) => `<option ${task.importance === level ? 'selected' : ''}>${level}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="actions">
        <button class="primary" data-apply-task="${escapeHtml(task.id)}" type="button">${task.applied ? '반영됨' : 'Subjector in-process'}</button>
        <button data-reflect-task="${escapeHtml(task.id)}" type="button">회의 기록으로만</button>
        <button class="danger" data-remove-task="${escapeHtml(task.id)}" type="button">제거</button>
      </div>
    </article>
  `).join('');
}

function criteriaField(task, key, label) {
  return `
    <label>${label}
      <textarea data-criteria="${key}" data-task="${escapeHtml(task.id)}">${escapeHtml(task.criteria?.[key] ?? '')}</textarea>
    </label>
  `;
}

function openTopicDialog() {
  parentTopicEl.innerHTML = `
    <option value="">최상위 topic</option>
    ${state.entries.map((entry) => `
      <option value="${escapeHtml(entry.id)}" ${activeTopicId === entry.id ? 'selected' : ''}>${escapeHtml(entry.title)}</option>
    `).join('')}
  `;
  document.querySelector('#topicTitle').value = '';
  document.querySelector('#topicText').value = '';
  document.querySelector('#topicSummary').value = '';
  document.querySelector('#topicContext').value = '';
  topicDialog.showModal();
}

function activeEntry() {
  return state.entries.find((entry) => entry.id === activeTopicId) ?? null;
}

function topicTitle(entryId) {
  return state.entries.find((entry) => entry.id === entryId)?.title ?? '선택 topic';
}

function tag(text, tone = '') {
  return `<span class="tag ${tone}">${escapeHtml(text)}</span>`;
}

function shorten(value, maxLength) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

function linesFrom(value) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

document.querySelector('#addTopicButton').addEventListener('click', openTopicDialog);

document.querySelector('#closeTopicDialog').addEventListener('click', () => {
  topicDialog.close();
});

document.querySelector('#topicForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = document.querySelector('#topicTitle').value.trim();
  const text = document.querySelector('#topicText').value.trim();
  const summary = document.querySelector('#topicSummary').value.trim();
  const context = document.querySelector('#topicContext').value.trim();
  if (!text && !title && !summary) return;
  topicDialog.close();
  const nextState = await api('/api/entries', {
    method: 'POST',
    body: JSON.stringify({
      title,
      text: text || summary || title,
      summary: summary || text || title,
      context: context || text || summary || title,
      parentId: parentTopicEl.value || null,
      mode: 'live'
    })
  });
  mergeState(nextState);
});

roadmapEl.addEventListener('pointerdown', (event) => {
  const node = event.target.closest('[data-drag-topic]');
  if (!node || event.target.closest('button')) return;
  const entry = state.entries.find((candidate) => candidate.id === node.dataset.dragTopic);
  const position = layoutCache.get(entry.id);
  if (!entry || !position) return;
  dragState = {
    entryId: entry.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originalX: position.x,
    originalY: position.y,
    moved: false
  };
  node.setPointerCapture(event.pointerId);
});

roadmapEl.addEventListener('pointermove', (event) => {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const dx = event.clientX - dragState.startX;
  const dy = event.clientY - dragState.startY;
  if (Math.abs(dx) + Math.abs(dy) > 4) {
    dragState.moved = true;
  }
  const entry = state.entries.find((candidate) => candidate.id === dragState.entryId);
  if (!entry) return;
  entry.position = {
    x: Math.max(20, dragState.originalX + dx),
    y: Math.max(20, dragState.originalY + dy)
  };
  renderRoadmap();
});

roadmapEl.addEventListener('pointerup', async (event) => {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const entry = state.entries.find((candidate) => candidate.id === dragState.entryId);
  suppressClick = dragState.moved;
  dragState = null;
  if (entry?.position && suppressClick) {
    mergeState(await api('/api/update-entry-position', {
      method: 'POST',
      body: JSON.stringify({ entryId: entry.id, position: entry.position })
    }));
    window.setTimeout(() => {
      suppressClick = false;
    }, 0);
  }
});

roadmapEl.addEventListener('click', async (event) => {
  if (suppressClick) return;

  const closeButton = event.target.closest('[data-close-popover]');
  if (closeButton) {
    activeTopicId = null;
    render();
    return;
  }

  const fixedButton = event.target.closest('[data-toggle-fixed]');
  if (fixedButton) {
    activeTopicId = fixedButton.dataset.toggleFixed;
    mergeState(await api('/api/toggle-fixed', {
      method: 'POST',
      body: JSON.stringify({ entryId: activeTopicId })
    }));
    return;
  }

  const saveButton = event.target.closest('[data-save-topic]');
  if (saveButton) {
    event.preventDefault();
    const entry = activeEntry();
    mergeState(await api('/api/update-entry', {
      method: 'POST',
      body: JSON.stringify({
        entryId: entry.id,
        title: document.querySelector('[data-topic-title]').value,
        parentId: document.querySelector('[data-topic-parent]').value || null,
        text: document.querySelector('[data-topic-summary]').value,
        summary: document.querySelector('[data-topic-summary]').value,
        context: document.querySelector('[data-topic-context]').value,
        fixedItems: linesFrom(document.querySelector('[data-topic-fixed-items]').value),
        openItems: linesFrom(document.querySelector('[data-topic-open-items]')?.value),
        scope: document.querySelector('[data-topic-scope]').value
      })
    }));
    return;
  }

  const analyzeButton = event.target.closest('[data-analyze-topic]');
  if (analyzeButton) {
    const entry = activeEntry();
    mergeState(await api('/api/analyze-entry', {
      method: 'POST',
      body: JSON.stringify({ entryId: entry.id })
    }));
    return;
  }

  const detailButton = event.target.closest('[data-open-detail]');
  if (detailButton) {
    activeTopicId = detailButton.dataset.openDetail;
    render();
    return;
  }

  const topicNode = event.target.closest('[data-topic]');
  if (topicNode) {
    const topicId = topicNode.dataset.topic;
    activeTopicId = activeTopicId === topicId ? null : topicId;
    render();
  }
});

saveRoadmapButton.addEventListener('click', async () => {
  mergeState(await api('/api/save-roadmap', { method: 'POST', body: '{}' }));
  const snapshot = state.roadmapSnapshot;
  layerStateEl.textContent = `전체 저장됨: 고정 ${snapshot.fixedCount}개, 미고정 ${snapshot.unfixedCount}개`;
});

questionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;
  questionInput.value = '';
  mergeState(await api('/api/public-question', {
    method: 'POST',
    body: JSON.stringify({ question })
  }));
});

document.querySelector('#clearQuestionsButton').addEventListener('click', async () => {
  mergeState(await api('/api/clear-public-questions', { method: 'POST', body: '{}' }));
});

document.querySelector('#taskButton').addEventListener('click', async () => {
  mergeState(await api('/api/task-candidates', { method: 'POST', body: '{}' }));
});

tasksEl.addEventListener('input', (event) => {
  const target = event.target;
  const task = state.tasks.find((candidate) => candidate.id === target.dataset.task);
  if (!task) return;
  if (target.dataset.criteria) {
    task.criteria[target.dataset.criteria] = target.value;
  }
  if (target.dataset.taskField) {
    task[target.dataset.taskField] = target.value;
  }
});

tasksEl.addEventListener('click', async (event) => {
  const applyButton = event.target.closest('[data-apply-task]');
  if (applyButton) {
    const task = state.tasks.find((candidate) => candidate.id === applyButton.dataset.applyTask);
    mergeState(await api('/api/apply-task', {
      method: 'POST',
      body: JSON.stringify({
        taskId: task.id,
        patch: {
          assignee: task.assignee,
          importance: task.importance,
          criteria: task.criteria
        }
      })
    }));
    return;
  }

  const reflectButton = event.target.closest('[data-reflect-task]');
  if (reflectButton) {
    mergeState(await api('/api/reflect-task', {
      method: 'POST',
      body: JSON.stringify({ taskId: reflectButton.dataset.reflectTask })
    }));
    return;
  }

  const removeButton = event.target.closest('[data-remove-task]');
  if (removeButton) {
    mergeState(await api('/api/remove-task', {
      method: 'POST',
      body: JSON.stringify({ taskId: removeButton.dataset.removeTask })
    }));
  }
});

mergeState(await api('/api/state'));
