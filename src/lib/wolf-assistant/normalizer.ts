import {
  assistantAssignments,
  type AssistantAssignment,
} from "../wolf-assistant-knowledge";
import { normalizeAssistantText } from "./intents";
import type {
  AssistantRequest,
  CanonicalTaskGroup,
  CanonicalTaskItem,
  CanonicalTaskResponse,
  TaskPriority,
  TaskType,
} from "./schema";

const priorityLabels: Record<TaskPriority, string> = {
  urgent: "긴급",
  normal: "보통",
  later: "여유",
  unknown: "정보 부족",
};
const subjectStopTokens = new Set([
  "과제",
  "마감",
  "질문",
  "정리",
  "작성",
  "준비",
  "노트",
  "메모",
  "제출",
  "조사",
  "분석",
  "필독",
]);

function todayInKst(now: Date) {
  return new Date(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now),
  );
}

export function daysUntilKst(date: string | null, now = new Date()) {
  if (!date) return null;

  const today = todayInKst(now);
  const target = new Date(`${date}T00:00:00+09:00`);
  const diff = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);

  return Number.isFinite(diff) ? diff : null;
}

export function formatKoreanDate(date: string | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${date}T00:00:00+09:00`));
}

function classifyTaskType(item: AssistantAssignment): TaskType {
  const source = normalizeAssistantText(`${item.title} ${item.summary} ${item.subject}`);

  if (/질문|사전질문/.test(source)) return "question_prep";
  if (/리딩|읽기|독서|노트/.test(source)) return "reading_note";
  if (/워크시트/.test(source)) return "worksheet";
  if (/토론|발제/.test(source)) return "discussion";
  if (/퀴즈|시험/.test(source)) return "quiz";
  if (/메모|로그/.test(source)) return "memo";
  if (/조사|리서치|분석/.test(source)) return "research";
  if (/작성|정리|제출/.test(source)) return "write";

  return "unknown";
}

function priorityFromDday(dday: number | null): TaskPriority {
  if (dday === null) return "unknown";
  if (dday <= 4) return "urgent";
  if (dday <= 7) return "normal";
  return "later";
}

function assignmentRawText(item: AssistantAssignment) {
  return `${item.title} / ${item.subject} / ${item.teacher} / ${item.due} / ${item.summary}`;
}

export function toCanonicalTaskItem(item: AssistantAssignment, now = new Date()): CanonicalTaskItem {
  const dday = daysUntilKst(item.due, now);
  const warnings: string[] = [];

  if (!item.title) warnings.push("title_missing");
  if (!item.subject) warnings.push("course_missing");
  if (!item.teacher) warnings.push("owner_missing");
  if (!item.due) warnings.push("due_date_missing");

  return {
    id: item.id,
    title: item.title || null,
    course: item.subject || null,
    owner: item.teacher || null,
    due_date: item.due || null,
    due_text: formatKoreanDate(item.due),
    dday,
    status: item.submitted ? "submitted" : "open",
    task_type: classifyTaskType(item),
    priority: priorityFromDday(dday),
    flags: item.required ? ["필독"] : [],
    notes: [item.summary].filter(Boolean),
    raw_text: assignmentRawText(item),
    confidence: warnings.length ? 0.68 : 0.96,
    parse_warnings: warnings,
  };
}

function subjectTokens(item: CanonicalTaskItem) {
  const raw = `${item.course ?? ""} ${item.owner ?? ""} ${item.title ?? ""}`;
  const tokens = raw
    .split(/[\s/,·]+/)
    .map((token) => normalizeAssistantText(token))
      .filter((token) => token.length >= 2)
      .filter((token) => !subjectStopTokens.has(token));

  if (raw.toLowerCase().includes("ai")) tokens.push("ai");
  if (raw.toLowerCase().includes("tech")) tokens.push("tech");
  if (raw.toLowerCase().includes("startup") || raw.includes("스타트업")) tokens.push("startup", "스타트업");

  return [...new Set(tokens)];
}

function hasSubjectFilter(request: AssistantRequest, items: CanonicalTaskItem[]) {
  if (request.intent === "by_subject") return true;

  return items.some((item) =>
    subjectTokens(item).some(
      (token) =>
        token.length >= 2 &&
        request.normalized.includes(token) &&
        !subjectStopTokens.has(token),
    ),
  );
}

function filterItems(request: AssistantRequest, items: CanonicalTaskItem[]) {
  let filtered = items.filter((item) => item.status !== "submitted");

  if (hasSubjectFilter(request, items)) {
    const subjectMatches = filtered.filter((item) =>
      subjectTokens(item).some((token) => request.normalized.includes(token)),
    );

    if (subjectMatches.length) {
      filtered = subjectMatches;
    }
  }

  if (request.filters.maxDday !== null) {
    filtered = filtered.filter(
      (item) => item.dday !== null && item.dday <= request.filters.maxDday!,
    );
  }

  if (request.filters.flags.length) {
    filtered = filtered.filter((item) =>
      request.filters.flags.some((flag) => item.flags.includes(flag)),
    );
  }

  if (request.filters.taskTypes.length) {
    filtered = filtered.filter((item) => request.filters.taskTypes.includes(item.task_type));
  }

  if (request.filters.missingOnly) {
    filtered = filtered.filter(
      (item) =>
        !item.title ||
        !item.course ||
        !item.owner ||
        !item.due_date ||
        item.parse_warnings.length > 0,
    );
  }

  return filtered.sort((a, b) => {
    if (a.dday === null && b.dday === null) return a.id.localeCompare(b.id);
    if (a.dday === null) return 1;
    if (b.dday === null) return -1;
    return a.dday - b.dday;
  });
}

function groupBySubject(items: CanonicalTaskItem[]): CanonicalTaskGroup[] {
  const map = new Map<string, CanonicalTaskItem[]>();

  for (const item of items) {
    const key = item.course ?? "unknown";
    map.set(key, [...(map.get(key) ?? []), item]);
  }

  return [...map.entries()].map(([key, groupItems]) => ({
    group_key: key,
    group_label: key === "unknown" ? "정보 부족" : key,
    items: groupItems,
  }));
}

function groupByPriority(items: CanonicalTaskItem[]): CanonicalTaskGroup[] {
  return (["urgent", "normal", "later", "unknown"] as TaskPriority[])
    .map((priority) => ({
      group_key: priority,
      group_label: priorityLabels[priority],
      items: items.filter((item) => item.priority === priority),
    }))
    .filter((group) => group.items.length > 0);
}

function suggestedActions(items: CanonicalTaskItem[]) {
  return items.slice(0, 3).map((item, index) => {
    const due = item.dday === null ? "마감 미상" : item.dday === 0 ? "D-DAY" : `D-${item.dday}`;
    return `${index + 1}. ${item.title ?? "제목 미상"}부터 처리 (${due}, ${item.course ?? "과목 미상"})`;
  });
}

export function buildCanonicalTaskResponse(
  request: AssistantRequest,
  now = new Date(),
): CanonicalTaskResponse {
  const allItems = assistantAssignments.map((item) => toCanonicalTaskItem(item, now));
  const filtered = filterItems(request, allItems);
  const groups = request.intent === "by_subject" ? groupBySubject(filtered) : groupByPriority(filtered);
  const unknownItems = filtered.filter(
    (item) => item.priority === "unknown" || item.parse_warnings.length > 0,
  );

  return {
    meta: {
      generated_at: now.toISOString(),
      source_type: "parsed_lms",
      language: "ko",
      intent: request.intent,
      output_mode: request.outputMode,
      query: request.question,
    },
    summary: {
      total_open: filtered.length,
      urgent_count: filtered.filter((item) => item.priority === "urgent").length,
      normal_count: filtered.filter((item) => item.priority === "normal").length,
      later_count: filtered.filter((item) => item.priority === "later").length,
      unknown_due_count: filtered.filter((item) => item.dday === null).length,
      required_count: filtered.filter((item) => item.flags.includes("필독")).length,
    },
    groups,
    unknown_items: unknownItems,
    suggested_actions: suggestedActions(filtered),
    parse_warnings: filtered.length
      ? []
      : ["현재 조건에 맞는 과제가 없습니다. 필터를 빼고 전체 과제를 다시 확인할 수 있습니다."],
  };
}
