import { expect, test } from "@playwright/test";
import {
  buildCanonicalTaskResponse,
  classifyAssistantRequest,
  createWolfAssistantResponse,
  renderCanonicalTaskResponse,
} from "../../src/lib/wolf-assistant";
import { toCanonicalTaskItem } from "../../src/lib/wolf-assistant/normalizer";

const fixedNow = new Date("2026-06-04T09:00:00+09:00");

test.describe("wolf assistant structured response layer", () => {
  test("classifies and renders the required assignment intents", () => {
    const cases = [
      {
        input: "현재 미제출 과제 정리해줘",
        intent: "overview",
        output: "markdown_dashboard",
        contains: "과제 대시보드",
      },
      {
        input: "D-5 이하만",
        intent: "urgent_focus",
        output: "markdown_dashboard",
        contains: "긴급",
      },
      {
        input: "과목별로 정리",
        intent: "by_subject",
        output: "markdown_dashboard",
        contains: "혁신가 스토리",
      },
      {
        input: "필독 과제만",
        intent: "flagged_items",
        output: "markdown_dashboard",
        contains: "필독",
      },
      {
        input: "질문 준비 필요한 것만",
        intent: "action_prep",
        output: "markdown_dashboard",
        contains: "질문",
      },
      {
        input: "JSON으로 줘",
        intent: "strict_json",
        output: "strict_json",
        contains: '"groups"',
      },
      {
        input: "칸반 형식으로",
        intent: "render_kanban",
        output: "kanban_markdown",
        contains: "## 긴급",
      },
      {
        input: "요약만",
        intent: "summary_only",
        output: "compact_summary",
        contains: "과제 요약",
      },
      {
        input: "AI 과제 뭐 남았어?",
        intent: "by_subject",
        output: "markdown_dashboard",
        contains: "AI 기술산업생태계",
      },
      {
        input: "가까운 마감부터 보여줘",
        intent: "by_deadline",
        output: "markdown_dashboard",
        contains: "D-3",
      },
      {
        input: "오늘 할 것 3개",
        intent: "next_actions",
        output: "markdown_dashboard",
        contains: "다음 액션",
      },
      {
        input: "외 22개 포함된 불완전 입력 정리",
        intent: "overview",
        output: "markdown_dashboard",
        contains: "요약",
      },
    ] as const;

    for (const item of cases) {
      const request = classifyAssistantRequest(item.input);
      expect(request.intent, item.input).toBe(item.intent);
      expect(request.outputMode, item.input).toBe(item.output);

      const canonical = buildCanonicalTaskResponse(request, fixedNow);
      expect(canonical.meta.intent, item.input).toBe(item.intent);
      expect(canonical.summary.total_open, item.input).toBeGreaterThanOrEqual(0);

      const rendered = renderCanonicalTaskResponse(canonical);
      expect(rendered, item.input).toContain(item.contains);
    }
  });

  test("preserves incomplete raw items as unknown instead of dropping them", () => {
    const item = toCanonicalTaskItem(
      {
        id: "raw-incomplete",
        title: "",
        subject: "",
        teacher: "",
        date: "2026-06-04",
        due: "",
        summary: "외 22개",
      },
      fixedNow,
    );

    expect(item.title).toBeNull();
    expect(item.course).toBeNull();
    expect(item.owner).toBeNull();
    expect(item.due_date).toBeNull();
    expect(item.raw_text).toContain("외 22개");
    expect(item.parse_warnings).toEqual(
      expect.arrayContaining([
        "title_missing",
        "course_missing",
        "owner_missing",
        "due_date_missing",
      ]),
    );
  });

  test("answers casual inputs without repeating the old site-map fallback", () => {
    const greeting = createWolfAssistantResponse("안녕");
    const attack = createWolfAssistantResponse("진격의 늑대");

    expect(greeting?.answer).toContain("안녕");
    expect(greeting?.answer).not.toContain("site-map fallback");
    expect(attack?.answer).toContain("진격 모드");
    expect(attack?.answer).not.toContain("내가 바로 확인할 수 있는 건");
  });
});
