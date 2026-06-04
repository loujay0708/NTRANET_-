import type { AssistantIntent, AssistantRequest, OutputMode, TaskType } from "./schema";

export function normalizeAssistantText(value: string) {
  return value.toLowerCase().replace(/[\s.`'"!?()[\]{}·:;,/\\|_-]/g, "");
}

function hasAny(value: string, patterns: (RegExp | string)[]) {
  return patterns.some((pattern) =>
    typeof pattern === "string" ? value.includes(pattern) : pattern.test(value),
  );
}

function detectOutputMode(raw: string, normalized: string): OutputMode {
  if (hasAny(normalized, ["json", "api응답", "기계처리"])) {
    return "strict_json";
  }

  if (hasAny(normalized, ["칸반", "보드처럼", "todo", "kanban"])) {
    return "kanban_markdown";
  }

  if (hasAny(normalized, ["요약만", "한줄요약", "몇개", "몇개남", "summaryonly"])) {
    return "compact_summary";
  }

  if (hasAny(raw.toLowerCase(), ["dashboard", "대시보드", "추천 구조"])) {
    return "markdown_dashboard";
  }

  return "markdown_dashboard";
}

function detectMaxDday(raw: string, normalized: string) {
  const ddayMatch = raw.match(/d\s*-\s*(\d+)/i) ?? raw.match(/D\s*-\s*(\d+)/);

  if (ddayMatch) {
    return Number(ddayMatch[1]);
  }

  if (hasAny(normalized, ["오늘마감", "오늘까지"])) {
    return 0;
  }

  if (hasAny(normalized, ["당장"])) {
    return 4;
  }

  if (hasAny(normalized, ["급한", "긴급", "임박"])) {
    return 4;
  }

  if (hasAny(normalized, ["이번주", "이번주마감"])) {
    return 7;
  }

  return null;
}

function detectTaskTypes(normalized: string): TaskType[] {
  const types = new Set<TaskType>();

  if (hasAny(normalized, ["질문", "질문준비"])) types.add("question_prep");
  if (hasAny(normalized, ["리딩", "읽기", "독서", "노트"])) types.add("reading_note");
  if (hasAny(normalized, ["워크시트", "worksheet"])) types.add("worksheet");
  if (hasAny(normalized, ["발제", "토론"])) types.add("discussion");
  if (hasAny(normalized, ["퀴즈", "시험", "quiz"])) types.add("quiz");
  if (hasAny(normalized, ["메모", "memo"])) types.add("memo");
  if (hasAny(normalized, ["조사", "리서치", "research"])) types.add("research");

  return [...types];
}

function detectIntent(raw: string, normalized: string, outputMode: OutputMode): AssistantIntent {
  if (outputMode === "strict_json") return "strict_json";
  if (outputMode === "kanban_markdown") return "render_kanban";
  if (outputMode === "compact_summary") return "summary_only";

  if (hasAny(normalized, ["안녕", "하이", "hello", "hi", "진격의늑대", "늑대야"])) {
    return "small_talk";
  }

  if (hasAny(normalized, ["연락", "전화", "번호", "메일", "이메일", "email", "교사", "선생", "이사장", "교장", "교감", "부장"])) {
    return "contact_lookup";
  }

  if (hasAny(normalized, ["어디", "위치", "메뉴", "탭", "들어가", "찾아", "자료실", "프로젝트", "마스터", "masterclass", "달력", "캘린더", "플래너"])) {
    return "navigation";
  }

  const taskLike =
    hasAny(normalized, [
      "과제",
      "마감",
      "미제출",
      "할일",
      "오늘할",
      "지금할",
      "다음액션",
      "우선순위",
      "과목별",
      "카테고리별",
      "폴더기준",
      "급한",
      "긴급",
      "임박",
      "해야",
      "숙제",
      "dday",
      "필독",
      "질문",
      "워크시트",
      "발제",
      "리딩",
      "노트",
    ]) ||
    /d\s*-\s*\d+/i.test(raw) ||
    /외\s*\d+\s*개/.test(raw) ||
    hasAny(normalized, ["불완전", "부분입력", "축약"]);

  if (!taskLike) {
    return "unknown";
  }

  if (hasAny(normalized, ["누락", "정보부족", "미상", "unknown", "담당자없", "마감없"])) {
    return "missing_or_unknown";
  }

  if (hasAny(normalized, ["필독", "중요", "주의"])) {
    return "flagged_items";
  }

  if (hasAny(normalized, ["질문", "워크시트", "발제", "리딩", "노트", "제출물", "유형별"])) {
    return "action_prep";
  }

  if (hasAny(normalized, ["오늘할", "다음액션", "지금할", "우선순위"])) {
    return "next_actions";
  }

  if (detectMaxDday(raw, normalized) !== null) {
    return "urgent_focus";
  }

  if (hasAny(normalized, ["과목별", "카테고리별", "폴더기준", "영어", "중국어", "ai", "tech", "startup"])) {
    return "by_subject";
  }

  if (hasAny(normalized, ["가까운", "마감순", "날짜순", "이번주", "다음주"])) {
    return "by_deadline";
  }

  return "overview";
}

export function classifyAssistantRequest(question: string): AssistantRequest {
  const trimmed = question.trim();
  const normalized = normalizeAssistantText(trimmed);
  const outputMode = detectOutputMode(trimmed, normalized);
  const maxDday = detectMaxDday(trimmed, normalized);
  const intent = detectIntent(trimmed, normalized, outputMode);
  const taskTypes = detectTaskTypes(normalized);
  const effectiveMaxDday = intent === "next_actions" ? null : maxDday;

  return {
    question: trimmed,
    normalized,
    intent,
    outputMode,
    filters: {
      maxDday: effectiveMaxDday,
      thisWeek: hasAny(normalized, ["이번주"]),
      flags: hasAny(normalized, ["필독"]) ? ["필독"] : hasAny(normalized, ["중요", "주의"]) ? ["중요"] : [],
      taskTypes,
      subjectQuery: intent === "by_subject" ? trimmed : null,
      missingOnly: intent === "missing_or_unknown",
    },
    sort: hasAny(normalized, ["가까운", "마감순", "날짜순"]) ? "due_asc" : "default",
  };
}
