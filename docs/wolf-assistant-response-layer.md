# Wolf Assistant Response Layer

## 설계 개요

Wolf Assistant는 로컬 LLM이 켜져 있든 꺼져 있든 NTRANET의 실제 과제, 교사 연락처, 화면 구조를 안정적으로 답해야 한다. 그래서 자유 서술을 바로 생성하지 않고, 먼저 intent를 분류한 뒤 과제 데이터는 canonical JSON으로 정규화하고 마지막에 renderer로 출력한다.

## Intent Taxonomy

- `overview`: 전체 과제 정리
- `urgent_focus`: D-day 또는 이번 주 기준 긴급 과제
- `by_subject`: 과목/카테고리별 과제
- `by_deadline`: 마감순 정렬
- `action_prep`: 질문 준비, 리딩 노트, 워크시트, 발제 등 제출물 유형별 보기
- `flagged_items`: 필독/중요 항목
- `summary_only`: 숫자 중심 요약
- `next_actions`: 지금 할 일 우선순위
- `missing_or_unknown`: 담당자, 마감, 과목 등 누락 항목
- `render_kanban`: 칸반형 출력
- `render_markdown_dashboard`: 대시보드형 Markdown
- `strict_json`: 기계 처리용 JSON
- `contact_lookup`: 교사 연락처
- `navigation`: 화면 위치/사용법
- `small_talk`: 인사, 캐릭터 반응
- `unknown`: 데이터로 확정하기 어려운 입력

## Canonical Schema

구현 위치는 `src/lib/wolf-assistant/schema.ts`다. 핵심 구조는 다음과 같다.

```ts
type CanonicalTaskResponse = {
  meta: {
    generated_at: string;
    source_type: "raw_text" | "parsed_lms" | "manual_input";
    language: "ko";
    intent: AssistantIntent;
    output_mode: OutputMode;
    query: string;
  };
  summary: {
    total_open: number;
    urgent_count: number;
    normal_count: number;
    later_count: number;
    unknown_due_count: number;
    required_count: number;
  };
  groups: CanonicalTaskGroup[];
  unknown_items: CanonicalTaskItem[];
  suggested_actions: string[];
  parse_warnings: string[];
};
```

항목에는 `title`, `course`, `owner`, `due_date`, `due_text`, `dday`, `status`, `task_type`, `priority`, `flags`, `notes`, `raw_text`, `confidence`, `parse_warnings`를 보존한다. 모르는 값은 추정하지 않고 `null` 또는 `unknown`으로 둔다.

## Parsing Rules

- `JSON`, `API 응답`이 있으면 `strict_json`.
- `칸반`, `보드처럼`이 있으면 `kanban_markdown`.
- `요약만`, `몇 개`가 있으면 `compact_summary`.
- `D-5`, `급한`, `이번 주`는 `urgent_focus`.
- `필독`, `중요`은 `flagged_items`.
- `질문`, `리딩`, `워크시트`, `발제`, `노트`는 `action_prep`.
- `과목별`, `영어`, `중국어`, `AI`, `TECH`, `startup`은 `by_subject`.
- `가까운 마감`, `마감순`, `날짜순`은 `by_deadline`.
- `오늘 할 것`, `지금 할 것`, `우선순위`는 `next_actions`.

tie-breaker는 출력 모드, small talk, 연락처, navigation, 누락, 플래그, 액션 준비, next action, 긴급, 과목, 마감, overview 순서다.

## Rendering Modes

- `strict_json`: canonical JSON 전체를 반환한다.
- `markdown_dashboard`: 그룹별 체크리스트, 요약, 다음 액션을 출력한다.
- `kanban_markdown`: `## 긴급`, `## 보통` 같은 보드 컬럼으로 출력한다.
- `compact_summary`: 숫자와 우선 확인 항목만 출력한다.

## Prompt Templates

`src/lib/wolf-assistant/prompts.ts`에 로컬 LLM용 시스템 프롬프트를 둔다. 핵심 규칙은 다음과 같다.

- intent를 먼저 식별한다.
- 가능한 데이터는 snapshot에서 답한다.
- 과제는 title, course, owner, due date, D-day, 필독, task type을 보존한다.
- 없는 전화번호나 마감은 만들지 않는다.
- JSON 요청에는 JSON만 출력한다.

## Code Implementation

- `schema.ts`: canonical schema와 타입
- `intents.ts`: intent classifier와 output mode 선택
- `normalizer.ts`: LMS/인트라넷 과제 데이터를 canonical JSON으로 변환
- `renderer.ts`: JSON, Markdown dashboard, Kanban, compact summary 렌더링
- `prompts.ts`: 로컬 LLM용 prompt templates
- `index.ts`: API에서 호출하는 orchestration
- `src/app/api/wolf-chat/route.ts`: structured response layer를 먼저 호출하고, 실패 시 local LLM 또는 open-ended fallback 사용

## Tests

테스트는 `tests/e2e/wolf-assistant-response.spec.ts`에 둔다.

포함 케이스:
- 전체 목록 정리
- 긴급 과제
- 과목별 정리
- 필독만
- 질문 준비
- JSON 출력
- 칸반 출력
- 요약만
- 날짜 누락/담당자 누락 스키마 보존
- 한국어/영어 혼합 과목명
- `외 22개` 같은 불완전 입력 fallback
- small talk 반복 안내문 방지

## 새 Intent 추가

1. `schema.ts`의 `AssistantIntent`에 값을 추가한다.
2. `intents.ts`의 `detectIntent`에 키워드와 tie-breaker 위치를 넣는다.
3. 필요하면 `normalizer.ts`에서 필터 또는 grouping을 추가한다.
4. 테스트 케이스를 추가한다.

## 새 Renderer 추가

1. `schema.ts`의 `OutputMode`에 값을 추가한다.
2. `intents.ts`의 `detectOutputMode`에서 선택 규칙을 넣는다.
3. `renderer.ts`에 렌더 함수를 추가하고 `renderCanonicalTaskResponse`에서 분기한다.

## Ollama 연결

`.env.local` 예시:

```env
LOCAL_LLM_PROVIDER=ollama
LOCAL_LLM_MODEL=qwen2.5:7b-instruct
LOCAL_LLM_URL=http://127.0.0.1:11434
LOCAL_LLM_TIMEOUT_MS=14000
```

로컬 LLM이 꺼져 있으면 structured response layer와 open-ended fallback이 계속 답한다. 모델이 형식을 깨뜨리는 경우에도 API는 과제/연락처 핵심 질문을 LLM보다 먼저 처리하므로 출력 일관성이 유지된다.
