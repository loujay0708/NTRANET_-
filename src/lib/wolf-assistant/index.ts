import { teacherContacts } from "../wolf-assistant-knowledge";
import { classifyAssistantRequest } from "./intents";
import { buildCanonicalTaskResponse } from "./normalizer";
import { renderCanonicalTaskResponse } from "./renderer";
import type { WolfAssistantStructuredResponse } from "./schema";

export {
  classifyAssistantRequest,
  buildCanonicalTaskResponse,
  renderCanonicalTaskResponse,
};
export type * from "./schema";

function normalizeContactText(value: string) {
  return value.toLowerCase().replace(/[\s.`'"!?()[\]{}·:;,/\\|_-]/g, "");
}

function answerContact(question: string): string | null {
  const normalized = normalizeContactText(question);
  const contact = teacherContacts.find((item) => {
    const name = normalizeContactText(item.name);
    const role = normalizeContactText(item.role);

    return normalized.includes(name) || normalized.includes(role);
  });

  if (contact) {
    const wantsPhone = /전화|번호|phone|tel/.test(normalized);
    const phoneLine = contact.phone
      ? contact.phone
      : wantsPhone
        ? "등록된 전화번호 없음"
        : "미등록";

    return [
      `${contact.name} ${contact.role}`,
      `- 이메일: ${contact.email}`,
      `- 전화번호: ${phoneLine}`,
      `- 위치: ${contact.location}`,
    ].join("\n");
  }

  if (!/연락|전화|번호|메일|이메일|email|교사|선생|구성원/.test(normalized)) {
    return null;
  }

  return [
    "교사 연락처",
    ...teacherContacts.map((item) => `- ${item.name} ${item.role}: ${item.email}${item.phone ? ` / ${item.phone}` : ""}`),
    "전화번호가 비어 있는 항목은 현재 구성원 데이터에 미등록 상태입니다.",
  ].join("\n");
}

function answerNavigation(question: string): string | null {
  const normalized = normalizeContactText(question);
  const entries = [
    {
      keys: ["자료", "파일", "ppt", "뷰어", "자료실"],
      answer:
        "자료실은 과목/교사 폴더 기준입니다.\n- 위치: 왼쪽 메뉴 `자료실`\n- 학생: 열람, 미리보기\n- 교사: 운영 화면에서 업로드와 폴더 관리",
    },
    {
      keys: ["프로젝트", "팀", "초대", "진행"],
      answer:
        "프로젝트는 6개 상위 카테고리로 들어갑니다.\n- 팀프로젝트, 개인프로젝트, 학술연구: 진행률, 공개 여부, 팀원, 링크 관리\n- Masterclass 저장소, 현장체험학습, 개인 성장 기록: 투고형 글쓰기 저장소",
    },
    {
      keys: ["마스터", "masterclass", "후기", "연사"],
      answer:
        "Masterclass는 왼쪽 세션 목록, 중앙 포스터/브리프, 오른쪽 후기 작성 흐름입니다.\n- 안가범 계정은 검증 정보 보강 UI를 볼 수 있습니다.\n- 불명확한 연사 정보는 자동화 결과와 분리해 검증 메모로 관리합니다.",
    },
    {
      keys: ["달력", "캘린더", "일정"],
      answer:
        "달력은 월/주/일/목록 보기로 전환합니다.\n- 내부행사, 외부행사, Masterclass, 마감, 수업이 색상으로 구분됩니다.\n- 교사는 일정 추가 흐름을 사용할 수 있습니다.",
    },
    {
      keys: ["플래너", "시간표", "class", "weekly", "monthly"],
      answer:
        "플래너는 class, weekly, monthly로 나뉩니다.\n- class: 셀 선택, 다중 선택, 병합, 더블클릭 편집\n- weekly: 1x7 주간 계획\n- monthly: 달력 기반 월간 계획",
    },
  ];

  const entry = entries.find((item) => item.keys.some((key) => normalized.includes(normalizeContactText(key))));

  return entry?.answer ?? null;
}

function answerSmallTalk(question: string): string | null {
  const normalized = normalizeContactText(question);

  if (/진격의늑대|공격|돌격/.test(normalized)) {
    const request = classifyAssistantRequest("D-4 이하 급한 과제 요약만");
    const canonical = buildCanonicalTaskResponse(request);
    const urgent = canonical.groups.flatMap((group) => group.items).slice(0, 3);

    return [
      "진격 모드 켰어. 무작정 달리기보다 가까운 마감부터 치는 게 이득이야.",
      urgent.length
        ? `지금 먼저 볼 것: ${urgent.map((item) => item.title ?? "제목 미상").join(", ")}`
        : "지금 D-4 이하로 잡힌 과제는 없어.",
      "바로 이어서 `오늘 할 것 3개` 또는 `D-5 이하만`이라고 물어보면 행동 순서로 정리해줄게.",
    ].join("\n");
  }

  if (/안녕|하이|hello|hi|늑대야/.test(normalized)) {
    return [
      "안녕. 지금은 인트라넷 데이터 기준으로 바로 정리해줄 수 있어.",
      "- `남은 과제 알려줘`",
      "- `D-3 이하만`",
      "- `김영록 이사장님 연락처`",
      "- `AI 과제 뭐 남았어?`",
    ].join("\n");
  }

  return null;
}

export function createOpenEndedWolfResponse(question: string): WolfAssistantStructuredResponse {
  const navigation = answerNavigation(question);

  if (navigation) {
    return { answer: navigation };
  }

  return {
    answer: [
      "그 질문은 아직 연결된 인트라넷 데이터만으로는 확정 답변이 어려워.",
      "대신 지금 바로 확인 가능한 범위는 과제 마감, 교사 연락처, 일정, 자료실, 프로젝트, Masterclass야.",
      "`남은 과제`, `필독만`, `교사 연락처`, `오늘 일정`처럼 물어보면 실제 목록 기준으로 정리할게.",
    ].join("\n"),
  };
}

export function createWolfAssistantResponse(
  question: string,
): WolfAssistantStructuredResponse | null {
  const request = classifyAssistantRequest(question);

  if (request.intent === "small_talk") {
    return { answer: answerSmallTalk(question) ?? createOpenEndedWolfResponse(question).answer };
  }

  if (request.intent === "contact_lookup") {
    return { answer: answerContact(question) ?? createOpenEndedWolfResponse(question).answer };
  }

  if (request.intent === "navigation") {
    return { answer: answerNavigation(question) ?? createOpenEndedWolfResponse(question).answer };
  }

  if (request.intent === "unknown") {
    return null;
  }

  const canonical = buildCanonicalTaskResponse(request);

  return {
    answer: renderCanonicalTaskResponse(canonical),
  };
}
