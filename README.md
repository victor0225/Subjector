# Subjector

회의에서 정한 기준을 할 일로 바꾸고, 진행 상황과 결과를 Slack에서 함께 관리하는 팀 도구입니다.

3인 팀이 온디바이스 AI 경진대회 프로젝트(SAFIRA)를 진행하면서 직접 만들어 약 한 달간 사용했습니다.

![IDEA CRUISE 로드맵 화면](docs/screens/images/idea-cruise-roadmap.png)

## 구성

```text
Subjector
├─ IDEA CRUISE   웹    회의 기준을 로드맵으로 정리하고 할 일 후보를 만듦
├─ 할 일 진행    Slack  수락 → 작업 제출 → 완료 또는 이어서 진행
└─ 기록          Slack  하루 요약과 프로젝트 누적 정리
```

IDEA CRUISE는 별도 제품이 아니라 Subjector의 기능입니다.

## 사용 흐름

1. 회의 중 **IDEA CRUISE**에서 확정한 기준은 고정하고, 정하지 못한 주제는 초안으로 남깁니다.
2. 할 일 후보의 담당자와 완료 기준을 확인하고 Slack으로 보냅니다.
3. 담당자는 봇에게 `출근`을 보내 할 일을 받고, 수락한 뒤 결과를 제출합니다.
4. `#in-process`에서 팀의 진행 상황을, `#finals`에서 프로젝트의 현재 상태를 봅니다.

## 화면

| 개인 보드 | 작업 제출 |
|---|---|
| ![개인 할 일 보드](docs/screens/images/slack-personal-board.png) | ![작업 제출 창](docs/screens/images/slack-submit.png) |

Slack 그림은 안내용 가상 화면입니다. 메시지 형식은 실제 봇 코드로 만들었고, 사람과 내용은 예시입니다.

전체 10개 화면은 [`docs/screens`](docs/screens)에 있습니다. 저장소를 내려받아 `docs/screens/index.html`을 열면 설명과 함께 볼 수 있습니다. 화면 코드가 바뀌면 `node docs/screens/build.mjs`로 HTML을 다시 만듭니다. `images`의 그림은 따로 다시 캡처해야 합니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `src/slack` | Slack 봇과 웹 주소 처리 |
| `src/domain` | 할 일 보드, 요약, IDEA CRUISE 화면 |
| `src/services` | AI, GitHub, Supabase 연결 |
| `supabase` | DB 표 구조 |
| `docs/screens` | 화면 안내 |
| `docs/setup` | Slack, Supabase, Render 설정 방법 |
| `prototypes/idea-cruise` | Subjector와 따로 실행할 수 있는 IDEA CRUISE 시제품의 최종본 |

사용법: [Subjector](subjector%20사용법.md) · [IDEA CRUISE](idea%20cruise%20사용법.md)

## 실행

Node.js 20 이상이 필요합니다. 사용한 기술은 Slack Bolt, Supabase, OpenAI·Gemini API, Render입니다.

```bash
npm install
cp .env.example .env   # 값을 채워 주세요
npm start
npm test
```

IDEA CRUISE 시제품만 볼 때는 설정 없이 실행할 수 있습니다.

```bash
cd prototypes/idea-cruise
npm start              # http://localhost:3000
```

## 써 보고 알게 된 점

무엇을 하면 되는지 분명해진다는 평가를 받았지만, 회의 중에 내용을 따로 입력해야 하는 번거로움 때문에 한 달 뒤 사용을 멈췄습니다. 새로운 과정을 더하는 도구보다 기존에 하던 일을 빠르게 해 주는 도구가 오래 쓰인다는 것을 배웠습니다.
