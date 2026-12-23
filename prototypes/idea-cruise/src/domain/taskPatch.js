const IMPORTANCE_LEVELS = new Set(['상', '중', '하']);

// 화면에서 고칠 수 있는 값만 반영한다. id나 상태 같은 나머지 값은 무시한다.
export function applyTaskPatch({ task, patch }) {
  const input = patch && typeof patch === 'object' ? patch : {};
  const next = { ...task, criteria: { ...task.criteria } };
  if (typeof input.assignee === 'string') next.assignee = input.assignee;
  if (IMPORTANCE_LEVELS.has(input.importance)) next.importance = input.importance;
  for (const key of Object.keys(next.criteria)) {
    if (typeof input.criteria?.[key] === 'string') next.criteria[key] = input.criteria[key];
  }
  return next;
}
