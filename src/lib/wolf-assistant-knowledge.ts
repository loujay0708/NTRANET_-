export type TeacherContact = {
  name: string;
  role: string;
  email: string;
  phone?: string;
  location: string;
};

export type AssistantAssignment = {
  id: string;
  title: string;
  subject: string;
  teacher: string;
  date: string;
  due: string;
  summary: string;
  required?: boolean;
  submitted?: boolean;
};

export type WolfAssistantPrivateContextRecord = {
  studentName: string;
  kind: "card" | "grade" | "lateness" | "plan" | "memo";
  title: string;
  summary: string;
  updatedAt: string;
};

export const teacherContacts: TeacherContact[] = [
  { name: "김영록", role: "이사장", email: "youngrok.kim@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "최진교", role: "교장", email: "jingyo.choi@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "변문주", role: "교감", email: "moonju.byeon@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "최정인", role: "교사", email: "jungin.choi@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "이성우", role: "부장", email: "sungwoo.lee@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "임소연", role: "교사", email: "soyeon.lim@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "정효진", role: "교사", email: "hyojin.jeong@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "강린아", role: "교사", email: "rina.kang@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "최혜인", role: "교사", email: "hyein.choi@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "문성준", role: "교사", email: "sungjun.moon@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "남지수", role: "교사", email: "jisu.nam@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "김민지", role: "교사", email: "minji.kim@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "Jannat Shrey", role: "교사", email: "jannat.shrey@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "Mohammed Iqbal Khazi", role: "교사", email: "mohammed.khazi@ntranet.local", location: "구성원 > 교사 연락처" },
  { name: "Ahmadova Rahil", role: "교사", email: "rahil.ahmadova@ntranet.local", location: "구성원 > 교사 연락처" },
];

export const assistantAssignments: AssistantAssignment[] = [
  { id: "assignment-innovator-story", subject: "혁신가 스토리", teacher: "김영록", title: "혁신가 스토리 기록 작성", date: "2026-06-03", due: "2026-06-07", summary: "Go Getter 시간에 다룬 혁신가 사례를 한 문단으로 정리합니다." },
  { id: "assignment-energy-resilience", subject: "Energy Resilience", teacher: "최진교", title: "Energy Resilience 리딩 노트", date: "2026-06-03", due: "2026-06-09", summary: "회복탄력성과 독서토론 핵심 질문을 함께 정리합니다." },
  { id: "assignment-deep-tech-project", subject: "Deep-Tech Project", teacher: "연사", title: "Deep-Tech Project 아이디어 메모", date: "2026-06-03", due: "2026-06-10", summary: "딥테크 프로젝트 주제와 적용 산업을 간단히 정리합니다." },
  { id: "assignment-startup-ecosystem-1", subject: "스타트업 생태계의 이해 1", teacher: "최진교", title: "스타트업 생태계 구조 요약", date: "2026-06-03", due: "2026-06-10", summary: "주요 이해관계자와 생태계 흐름을 도식화해 제출합니다.", required: true },
  { id: "assignment-startup-ecosystem-2", subject: "스타트업 생태계의 이해 2", teacher: "이성우", title: "사례 리서치 메모", date: "2026-06-03", due: "2026-06-11", summary: "관심 스타트업 한 곳을 골라 생태계 관점으로 분석합니다." },
  { id: "assignment-ai-ecosystem-1", subject: "AI 기술산업생태계 1", teacher: "최정인", title: "AI 산업 플레이어 정리", date: "2026-06-03", due: "2026-06-12", summary: "모델, 인프라, 응용 서비스의 관계를 표로 정리합니다.", required: true },
  { id: "assignment-ai-ecosystem-2", subject: "AI 기술산업생태계 2", teacher: "최정인", title: "AI 사례 토론 질문", date: "2026-06-03", due: "2026-06-13", summary: "수업 전 읽기자료에서 토론 질문 3개를 준비합니다." },
  { id: "assignment-startup-portfolio-1", subject: "스타트업 포트폴리오 1", teacher: "이성우", title: "포트폴리오 가설 검증계획", date: "2026-06-03", due: "2026-06-14", summary: "문제, 고객, 검증 지표를 한 장 캔버스로 정리합니다." },
  { id: "assignment-startup-portfolio-2", subject: "스타트업 포트폴리오 2", teacher: "이성우, 문성준", title: "포트폴리오 개선 로그", date: "2026-06-03", due: "2026-06-15", summary: "지난 피드백 이후 바뀐 가설과 자료를 업데이트합니다." },
  { id: "assignment-chinese", subject: "중국어 기초", teacher: "남지수", title: "단어시험 및 워크시트 제출", date: "2026-06-03", due: "2026-06-09", summary: "단어시험 범위를 확인하고 워크시트를 정리해 제출합니다." },
  { id: "assignment-reading-discussion", subject: "독서토론", teacher: "정효진", title: "발제문 초안", date: "2026-06-03", due: "2026-06-10", summary: "지정 범위에서 핵심 문장과 토론 질문을 정리합니다." },
  { id: "assignment-business-model-1", subject: "스타트업 비즈니스모델의 이해 1", teacher: "위현정", title: "비즈니스모델 캔버스 1차", date: "2026-06-03", due: "2026-06-12", summary: "문제, 고객군, 가치제안을 캔버스 형태로 작성합니다." },
  { id: "assignment-business-model-2", subject: "스타트업 비즈니스모델의 이해 2", teacher: "김정수", title: "수익 구조 개선안", date: "2026-06-03", due: "2026-06-13", summary: "기존 모델의 수익 흐름과 비용 구조를 보완합니다." },
  { id: "assignment-overseas-expansion", subject: "스타트업 해외진출방법", teacher: "Ahmadova Rahil", title: "해외진출 시장 조사", date: "2026-06-03", due: "2026-06-16", summary: "타깃 국가, 진입 장벽, 현지 파트너 후보를 정리합니다." },
  { id: "assignment-sdgs", subject: "SDGs", teacher: "김민지", title: "SDGs 문제정의 카드", date: "2026-06-03", due: "2026-06-16", summary: "관심 있는 지속가능발전목표 하나를 골라 문제정의와 해결 아이디어를 작성합니다." },
  { id: "assignment-global-tech-trend", subject: "글로벌 TECH 트렌드", teacher: "외부연사", title: "글로벌 TECH 트렌드 브리프", date: "2026-06-03", due: "2026-06-17", summary: "외부연사 세션에서 다룰 기술 트렌드와 질문을 사전 정리합니다." },
  { id: "assignment-bio", subject: "바이오", teacher: "Mohammed Iqbal Khazi", title: "바이오 산업 읽기자료 노트", date: "2026-06-03", due: "2026-06-11", summary: "수업 읽기자료에서 핵심 용어와 질문을 정리합니다." },
  { id: "assignment-political-entrepreneurship", subject: "정치학과 기업가정신", teacher: "최혜인", title: "정치기업가 사례 분석", date: "2026-06-03", due: "2026-06-12", summary: "정치학 관점에서 기업가정신 사례를 분석합니다." },
  { id: "assignment-economic-entrepreneurship", subject: "경제기업가", teacher: "강린아", title: "경제기업가 읽기노트", date: "2026-06-03", due: "2026-06-13", summary: "시장 구조와 인센티브 관점으로 사례를 정리합니다." },
  { id: "assignment-tech", subject: "TECH", teacher: "연사", title: "TECH 세션 질문 준비", date: "2026-06-03", due: "2026-06-09", summary: "초청 연사에게 질문할 기술, 시장, 진로 질문을 준비합니다." },
  { id: "assignment-english-1", subject: "영어 1", teacher: "임소연", title: "영어 발표 스크립트", date: "2026-06-03", due: "2026-06-10", summary: "개인 프로젝트를 1분 영어 발표문으로 정리합니다." },
  { id: "assignment-english-2", subject: "영어 2", teacher: "Jannat Shrey", title: "Reading response", date: "2026-06-03", due: "2026-06-10", summary: "수업 리딩 자료에 대한 개인 답변과 질문을 작성합니다." },
  { id: "assignment-english-common", subject: "영어공통", teacher: "임소연", title: "공통 영어 퀴즈 준비", date: "2026-06-03", due: "2026-06-08", summary: "공통반 퀴즈 범위를 복습하고 오답 노트를 작성합니다." },
  { id: "assignment-ai-ethics", subject: "AI윤리", teacher: "변문주", title: "AI윤리 쟁점 토론문", date: "2026-06-03", due: "2026-06-17", summary: "책임, 편향, 투명성 중 하나를 골라 논지를 작성합니다." },
  { id: "assignment-global-venture", subject: "Global Venture Ecosystem", teacher: "Thanh", title: "글로벌 벤처 생태계 맵", date: "2026-06-03", due: "2026-06-18", summary: "한 국가의 벤처 생태계를 투자, 창업, 규제 기준으로 정리합니다." },
  { id: "assignment-ceo-masterclass", subject: "CEO/Masterclass", teacher: "CEO/Masterclass", title: "CEO/Masterclass 사전 질문", date: "2026-06-03", due: "2026-06-18", summary: "초청 세션 전 연사에게 묻고 싶은 질문을 제출합니다." },
  { id: "assignment-field-trip", subject: "현장체험학습", teacher: "현장체험학습", title: "현장체험학습 사전 조사", date: "2026-06-03", due: "2026-06-19", summary: "방문지와 관련 산업을 조사하고 관찰 포인트를 정리합니다." },
  { id: "assignment-golf-class", subject: "골프 클래스", teacher: "외부", title: "골프 클래스 준비 체크", date: "2026-06-03", due: "2026-06-19", summary: "장비, 복장, 이동 동선을 확인하고 개인 목표를 기록합니다." },
  { id: "assignment-mentoring-office", subject: "멘토링 / 오피스", teacher: "멘토링", title: "멘토링 / 오피스 상담 메모", date: "2026-06-03", due: "2026-06-20", summary: "상담하고 싶은 주제와 현재 진행 상황을 간단히 정리합니다." },
  { id: "assignment-thinking-bowl", subject: "생각의그릇", teacher: "캠프", title: "생각의그릇 캠프 저널", date: "2026-06-03", due: "2026-06-21", summary: "캠프 활동 후 배운 점과 다음 행동을 기록합니다." },
];

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[\s.`'"!?()[\]{}·:;,/\\|_-]/g, "");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T00:00:00+09:00`));
}

function dDay(value: string, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${value}T00:00:00+09:00`);
  const diff = Math.ceil((target.getTime() - today.getTime()) / 86400000);

  if (diff === 0) return "D-DAY";
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
}

function compactAssignment(item: AssistantAssignment, now = new Date()) {
  return `${item.title} - ${item.subject} / ${item.teacher} / ${formatDate(item.due)} ${dDay(item.due, now)}${item.required ? " / 필독" : ""}`;
}

function matchingAssignments(question: string) {
  const normalized = normalizeText(question);
  const explicit = assistantAssignments.filter((item) => {
    const haystack = normalizeText(`${item.title} ${item.subject} ${item.teacher} ${item.summary}`);
    return haystack && normalized && (haystack.includes(normalized) || normalized.includes(haystack));
  });

  if (explicit.length) {
    return explicit;
  }

  return assistantAssignments.filter((item) => {
    const keys = [item.subject, item.teacher, item.title]
      .flatMap((value) => value.split(/[\/,]/))
      .map((value) => normalizeText(value))
      .filter((value) => value.length >= 2);

    return keys.some((key) => normalized.includes(key));
  });
}

function answerAssignments(question: string) {
  const normalized = normalizeText(question);
  const asksAssignments = /과제|마감|미제출|남은|해야|할일|숙제|디데이|dday/.test(normalized);

  if (!asksAssignments) {
    return null;
  }

  const now = new Date();
  const matches = matchingAssignments(question);
  const pool = (matches.length ? matches : assistantAssignments)
    .filter((item) => !item.submitted)
    .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime());
  const visible = pool.slice(0, 8);
  const lines = visible.map((item, index) => `${index + 1}. ${compactAssignment(item, now)}`);

  return [
    `현재 미제출로 잡힌 과제는 ${pool.length}개입니다. 가까운 마감부터 정리하면:`,
    ...lines,
    pool.length > visible.length ? `외 ${pool.length - visible.length}개는 과제 탭에서 과목별로 더 볼 수 있습니다.` : "",
    "위치: 왼쪽 메뉴 `과제` > 과목 폴더 > `수업 과제` 탭",
  ]
    .filter(Boolean)
    .join("\n");
}

function answerContact(question: string) {
  const normalized = normalizeText(question);
  const asksContact = /연락|전화|번호|메일|이메일|email|구성원|선생|교사|이사장|교장|교감|부장/.test(normalized);
  const contact = teacherContacts.find((item) => {
    const name = normalizeText(item.name);
    const role = normalizeText(item.role);
    return normalized.includes(name) || normalized.includes(role);
  });

  if (!asksContact && !contact) {
    return null;
  }

  if (contact) {
    const wantsPhone = /전화|번호|phone|tel/.test(normalized);
    const phoneLine = contact.phone
      ? `전화번호: ${contact.phone}`
      : wantsPhone
        ? "전화번호: 아직 구성원 데이터에 등록되어 있지 않습니다."
        : "전화번호: 미등록";

    return [
      `${contact.name} ${contact.role} 연락처입니다.`,
      phoneLine,
      `이메일: ${contact.email}`,
      `위치: ${contact.location}`,
    ].join("\n");
  }

  return [
    "교사 연락처는 `구성원` 안의 `교사 연락처` 영역에서 확인합니다.",
    teacherContacts
      .slice(0, 6)
      .map((item) => `- ${item.name} ${item.role}: ${item.email}${item.phone ? ` / ${item.phone}` : ""}`)
      .join("\n"),
    `전체 ${teacherContacts.length}명은 구성원 탭에서 볼 수 있습니다.`,
  ].join("\n");
}

export function answerFromIntranetKnowledge(question: string) {
  return answerContact(question) ?? answerAssignments(question);
}

function formatPrivateKind(kind: WolfAssistantPrivateContextRecord["kind"]) {
  switch (kind) {
    case "card":
      return "카드";
    case "grade":
      return "성적";
    case "lateness":
      return "지각";
    case "plan":
      return "계획";
    case "memo":
      return "메모";
  }
}

export function buildWolfAssistantContext(
  privateRecords: WolfAssistantPrivateContextRecord[] = [],
) {
  const assignmentLines = assistantAssignments.slice(0, 14).map((item) => `- ${compactAssignment(item)}`);
  const contactLines = teacherContacts.map((item) => `- ${item.name} ${item.role}: ${item.email}${item.phone ? ` / ${item.phone}` : " / 전화번호 미등록"}`);
  const privateLines = privateRecords.map(
    (record) =>
      `- ${record.studentName} / ${formatPrivateKind(record.kind)} / ${record.title}: ${record.summary} (${record.updatedAt})`,
  );

  return [
    "Live NTRANET data snapshot:",
    "Teacher contacts:",
    ...contactLines,
    "Open assignments, nearest first:",
    ...assignmentLines,
    "Viewer-scoped STUDENT-PRIVATE records:",
    ...(privateLines.length ? privateLines : ["- No STUDENT-PRIVATE records are accessible for this request."]),
    "If the user asks for a phone number that is not registered, say it is not registered and provide the registered email plus UI location.",
    "If the user asks for remaining assignments, summarize the actual assignment list with due dates and D-day.",
    "Never mention or infer STUDENT-PRIVATE records that are not present in the viewer-scoped records above.",
  ].join("\n");
}
