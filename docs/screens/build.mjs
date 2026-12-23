// 화면 안내용 HTML을 만듭니다: node docs/screens/build.mjs
// Slack 메시지와 입력 창의 내용은 실제 봇 코드가 만든 블록을 그대로 그립니다.
// Slack 창 모양은 가상이고, 사람·task·회의 내용은 모두 예시입니다.
import { writeFile } from 'node:fs/promises';
import { handleDmCommand } from '../../src/domain/dmCommands.js';
import { buildInProcessBoardMessage } from '../../src/domain/inProcessBoard.js';
import { buildTaskActionModalView } from '../../src/domain/taskActions.js';
import { buildDailySummaryMessage } from '../../src/domain/dailySummary.js';
import { buildFinalsChannelMessage, buildFinalsPreviewRecord } from '../../src/domain/finalsSummary.js';
import { renderIdeaCruisePage } from '../../src/domain/ideaCruisePage.js';

const workDate = '2026-08-10';
const lead = { key: 'lead', displayName: '팀장' };
const memberA = { key: 'a', displayName: '팀원A' };
const memberB = { key: 'b', displayName: '팀원B' };
const users = [lead, memberA, memberB];

const task = (id, user, title, status, importance, why, neededInfo, doneCriteria) => ({
  id, assigneeUserKey: user.key, title, status, importance, coordination: '중', context: { why, neededInfo, doneCriteria }
});
const tasks = [
  task('t1', lead, '마이크 3개 입력 확인', '수락', '상', '마이크 3개가 동시에 들어오는지 확인', '연결 핀, 샘플레이트', '10초 녹음에서 세 채널이 모두 들림'),
  task('t2', lead, '케이스 고정 방식 정하기', '미시작', '중', '보드를 헤드셋에 고정할 방법 비교', '보드 크기, 나사 규격', '후보 2개를 비교하고 하나 선택'),
  task('t3', memberA, '드론 소리 데이터 조사', '수락', '상', '학습에 쓸 공개 데이터 찾기', '라이선스, 녹음 환경', '쓸 수 있는 데이터 2개 이상 정리'),
  task('t4', memberB, '장치 간 통신 지연 측정', '완료', '중', '두 장치 사이 음성 지연 확인', '측정 방법', '평균 지연을 표로 정리')
];
const results = [{ taskId: 't4', taskTitle: tasks[3].title, resultType: '완료', rawText: '10회 측정해 표로 정리함' }];
const changeRequests = [{ taskTitle: tasks[2].title, status: '변경 반영' }];

const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mrkdwn = (text) => esc(text)
  .replace(/`([^`\n]+)`/g, '<code>$1</code>')
  .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
  .replace(/^( *)- /gm, '$1• ');

function renderBlock(block) {
  if (block.type === 'section') return `<div class="section">${mrkdwn(block.text.text)}</div>`;
  if (block.type === 'actions') {
    return `<div class="actions">${block.elements.map((b) => `<span class="btn ${b.style ?? ''}">${esc(b.text.text)}</span>`).join('')}</div>`;
  }
  if (block.type === 'input') {
    const { element } = block;
    const field = element.type === 'file_input'
      ? '<div class="field file">파일 추가</div>'
      : `<div class="field ${element.multiline ? 'multi' : ''}">${esc(element.placeholder?.text)}</div>`;
    return `<div class="input"><b>${esc(block.label.text)}${block.optional ? ' <i>(선택)</i>' : ''}</b>${field}${block.hint ? `<small>${esc(block.hint.text)}</small>` : ''}</div>`;
  }
  throw new Error(`그릴 수 없는 블록: ${block.type}`);
}

const message = (who, content, time) => {
  const bot = who === 'Subjector Bot';
  const body = typeof content === 'string' ? `<div class="section">${mrkdwn(content)}</div>` : content.map(renderBlock).join('');
  return `<article class="msg"><span class="avatar ${bot ? 'bot' : ''}">${bot ? 'S' : esc(who[0])}</span><div class="body"><header><b>${esc(who)}</b>${bot ? '<em>앱</em>' : ''}<time>${time}</time></header>${body}</div></article>`;
};

const CHANNELS = ['회의-결과록', 'in-process', 'finals'];
function slackPage(title, active, content, modal = '') {
  const isDm = active === 'dm';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.5 "Apple SD Gothic Neo","Malgun Gothic",Arial,sans-serif;color:#1d1c1d;background:#fff}
.note{padding:7px 16px;background:#fff3cf;color:#6b4a00;font-size:13px;text-align:center}
.app{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:680px;position:relative}
nav{background:#38243b;color:#d9cddb;padding:16px 10px}nav h2{margin:0 8px 18px;font-size:17px;color:#fff}nav h3{margin:16px 8px 4px;font-size:12px;font-weight:600}
nav span{display:block;padding:4px 8px;border-radius:6px}nav .on{background:#fff;color:#38243b;font-weight:700}
main>h1{margin:0;padding:14px 20px;border-bottom:1px solid #ddd;font-size:18px}
.msg{display:flex;gap:10px;padding:14px 20px}.avatar{flex:0 0 36px;height:36px;border-radius:7px;display:grid;place-items:center;background:#7b8a94;color:#fff;font-weight:700}.avatar.bot{background:#0b7769}
.body{min-width:0;flex:1}.body header{display:flex;gap:7px;align-items:baseline}em{font-style:normal;font-size:11px;background:#e8e8e8;padding:0 4px;border-radius:3px}time{font-size:12px;color:#616061}
.section{white-space:pre-wrap;margin:3px 0 8px;overflow-wrap:anywhere}code{color:#b3264a;background:#f6f6f6;border:1px solid #ddd;border-radius:3px;padding:0 3px;font-size:13px}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 16px}.btn{border:1px solid #bbb;border-radius:5px;padding:5px 12px;font-weight:700;font-size:14px}.primary{background:#007a5a;border-color:#007a5a;color:#fff}.danger{color:#c01343;border-color:#c01343}
.overlay{position:absolute;inset:0;background:rgba(0,0,0,.45);display:grid;place-items:center;padding:20px}.modal{width:min(520px,100%);background:#fff;border-radius:9px;padding:20px}.modal h2{margin:0 0 12px;font-size:20px}
.input{margin:14px 0}.input i{font-style:normal;font-weight:400;color:#616061}.field{border:1px solid #999;border-radius:5px;padding:8px 11px;margin-top:5px;color:#6b6b6b;font-size:14px}.multi{min-height:74px}.file{text-align:center;border-style:dashed}.input small{color:#616061}.foot{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
@media(max-width:640px){.app{grid-template-columns:1fr}nav{display:none}}
</style></head><body>
<div class="note">안내용 가상 화면입니다. 메시지 형식은 실제 봇 코드로 만들었고, 사람과 내용은 예시입니다.</div>
<div class="app"><nav><h2>팀 워크스페이스</h2><h3>채널</h3>${CHANNELS.map((c) => `<span class="${c === active ? 'on' : ''}"># ${c}</span>`).join('')}<h3>다이렉트 메시지</h3><span class="${isDm ? 'on' : ''}">Subjector Bot</span></nav>
<main><h1>${isDm ? 'Subjector Bot' : `# ${active}`}</h1>${content}</main>${modal}</div></body></html>\n`;
}

const dm = (text, user) => handleDmCommand({ text, user, config: { leadUserKey: 'lead' } }).text;
const board = (user, personal) => buildInProcessBoardMessage({
  user, workDate, tasks: tasks.filter((t) => t.assigneeUserKey === user.key), ...(personal ? { boardLabel: '개인 task 보드' } : {})
}).blocks;
const personalBoard = message(lead.displayName, '출근', '오전 9:00') + message('Subjector Bot', dm('출근', lead), '오전 9:00') + message('Subjector Bot', board(lead, true), '오전 9:00');
const modal = (actionId) => {
  const view = buildTaskActionModalView({ actionId, taskId: 't1', assigneeUserKey: 'lead', taskTitle: tasks[0].title });
  return `<div class="overlay"><section class="modal"><h2>${esc(view.title.text)}</h2>${view.blocks.map(renderBlock).join('')}<div class="foot"><span class="btn">${esc(view.close.text)}</span><span class="btn primary">${esc(view.submit.text)}</span></div></section></div>`;
};
const finals = buildFinalsChannelMessage(buildFinalsPreviewRecord({ workDate, tasks, results, changeRequests, users }));

// IDEA CRUISE는 실제 페이지를 그대로 쓰고, 서버 응답과 저장된 상태만 예시로 바꿉니다.
function ideaCruisePage(seed, questions = []) {
  const stub = `<script>
Storage.prototype.getItem = function(){ return ${JSON.stringify(JSON.stringify(seed))}; };
Storage.prototype.setItem = function(){};
window.fetch = async function(url, options){
  const ok = String(url).endsWith('/questions') && !(options && options.method);
  return { ok: ok, json: async function(){ return ok ? ${JSON.stringify({ messages: questions })} : { error: '안내용 화면에서는 동작하지 않습니다.' }; } };
};
</script>`.replace(/<(?=\/?(?!script)[a-z])/gi, '\\u003c');
  return renderIdeaCruisePage()
    .replace('</head>', () => `${stub}</head>`)
    .replace('<option>조수현</option><option>김조은</option><option>배민성</option>', '<option>팀장</option><option>팀원A</option><option>팀원B</option>');
}
const candidate = {
  id: 'c1', pageNumber: 1, title: '드론 소리 데이터 조사', neededInfo: '라이선스, 녹음 환경', doneCriteria: '쓸 수 있는 데이터 2개 이상 정리',
  reason: '데이터 기준이 정해지지 않아 학습을 시작할 수 없습니다.', assignee: '팀원A', importance: '높음'
};

const pages = {
  'idea-cruise-roadmap.html': ideaCruisePage({ roadmapScale: 0.8 }),
  'idea-cruise-detail.html': ideaCruisePage({ roadmapScale: 0.8, activeTopicId: 'roadmap-learning' }),
  'idea-cruise-tasks.html': ideaCruisePage({ roadmapScale: 0.8, tasks: [candidate] }),
  'idea-cruise-questions.html': ideaCruisePage({ roadmapScale: 0.8, questionDrawerOpen: true }, [
    { role: 'question', text: '이번 MVP에서 주변음 보존까지 같이 봐야 하나?' },
    { role: 'answer', text: '고정된 기준에 "필요한 음성 정보는 놓치지 않는다"가 있어 함께 확인해야 합니다.' }
  ]),
  'slack-personal-board.html': slackPage('개인 task 보드', 'dm', personalBoard),
  'slack-submit.html': slackPage('작업 제출', 'dm', personalBoard, modal('task_file_submission')),
  'slack-change.html': slackPage('task 변경', 'dm', personalBoard, modal('task_change_request')),
  'slack-team-board.html': slackPage('팀 진행 과정 보드', 'in-process', users.map((u) => message('Subjector Bot', board(u, false), '오전 9:01')).join('')),
  'slack-daily-summary.html': slackPage('오늘 요약', 'dm', message(memberB.displayName, '오늘 요약', '오후 6:00')
    + message('Subjector Bot', dm('오늘 요약', memberB), '오후 6:00')
    + message('Subjector Bot', buildDailySummaryMessage({ user: memberB, workDate, tasks: [tasks[3]], results }), '오후 6:00')),
  'slack-finals.html': slackPage('프로젝트 누적 정리', 'finals', message('Subjector Bot', finals, '오후 6:10'))
};

for (const [name, html] of Object.entries(pages)) await writeFile(new URL(name, import.meta.url), html);
console.log(`${Object.keys(pages).length}개 화면을 만들었습니다.`);
