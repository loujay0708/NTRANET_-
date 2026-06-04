import type { CanonicalTaskItem, CanonicalTaskResponse } from "./schema";

function ddayLabel(item: CanonicalTaskItem) {
  if (item.dday === null) return "D-day 미상";
  if (item.dday === 0) return "D-DAY";
  return item.dday > 0 ? `D-${item.dday}` : `D+${Math.abs(item.dday)}`;
}

function itemTitle(item: CanonicalTaskItem) {
  return item.title ?? "제목 미상";
}

function renderSummary(response: CanonicalTaskResponse) {
  return [
    "요약",
    `- 총 미제출: ${response.summary.total_open}개`,
    `- 긴급: ${response.summary.urgent_count}개`,
    `- 보통: ${response.summary.normal_count}개`,
    `- 여유: ${response.summary.later_count}개`,
    `- 필독: ${response.summary.required_count}개`,
    `- 정보 부족: ${response.summary.unknown_due_count}개`,
  ].join("\n");
}

function renderSuggestedActions(response: CanonicalTaskResponse) {
  if (!response.suggested_actions.length) {
    return "다음 액션\n- 조건에 맞는 항목이 없습니다.";
  }

  return ["다음 액션", ...response.suggested_actions.map((item) => `- ${item}`)].join("\n");
}

function renderMarkdownDashboard(response: CanonicalTaskResponse) {
  const sections = ["과제 대시보드"];

  for (const group of response.groups) {
    sections.push("");
    sections.push(`${group.group_label} (${group.items.length}개)`);

    for (const item of group.items) {
      sections.push(`- [ ] ${itemTitle(item)}`);
      sections.push(`  - 과목: ${item.course ?? "unknown"}`);
      sections.push(`  - 담당: ${item.owner ?? "unknown"}`);
      sections.push(`  - 마감: ${item.due_text ?? "unknown"} (${ddayLabel(item)})`);
      sections.push(`  - 유형: ${item.task_type}`);
      if (item.flags.length) sections.push(`  - 플래그: ${item.flags.join(", ")}`);
      if (item.notes.length) sections.push(`  - 메모: ${item.notes.join(" ")}`);
    }
  }

  if (!response.groups.length) {
    sections.push("");
    sections.push("조건에 맞는 과제가 없습니다.");
  }

  if (response.parse_warnings.length) {
    sections.push("");
    sections.push("확인 필요");
    response.parse_warnings.forEach((warning) => sections.push(`- ${warning}`));
  }

  sections.push("");
  sections.push(renderSummary(response));
  sections.push("");
  sections.push(renderSuggestedActions(response));

  return sections.join("\n");
}

function renderKanban(response: CanonicalTaskResponse) {
  const sections = ["과제 보드"];

  for (const group of response.groups) {
    sections.push("");
    sections.push(`## ${group.group_label}`);

    for (const item of group.items) {
      sections.push(`### ${itemTitle(item)}`);
      sections.push(`- due: ${item.due_date ?? "unknown"} (${ddayLabel(item)})`);
      sections.push(`- priority: ${item.priority}`);
      sections.push(`- course: ${item.course ?? "unknown"}`);
      sections.push(`- owner: ${item.owner ?? "unknown"}`);
      sections.push(`- tags: [${[item.task_type, ...item.flags].join(", ")}]`);
    }
  }

  sections.push("");
  sections.push(renderSummary(response));

  return sections.join("\n");
}

function renderCompactSummary(response: CanonicalTaskResponse) {
  const topItems = response.groups.flatMap((group) => group.items).slice(0, 5);

  return [
    "과제 요약",
    `- 총 ${response.summary.total_open}개`,
    `- 긴급 ${response.summary.urgent_count}개, 보통 ${response.summary.normal_count}개, 여유 ${response.summary.later_count}개`,
    `- 필독 ${response.summary.required_count}개, 정보 부족 ${response.summary.unknown_due_count}개`,
    topItems.length
      ? `- 우선 확인: ${topItems.map((item) => `${itemTitle(item)}(${ddayLabel(item)})`).join(", ")}`
      : "- 우선 확인: 없음",
  ].join("\n");
}

export function renderCanonicalTaskResponse(response: CanonicalTaskResponse) {
  if (response.meta.output_mode === "strict_json") {
    return JSON.stringify(response, null, 2);
  }

  if (response.meta.output_mode === "kanban_markdown") {
    return renderKanban(response);
  }

  if (response.meta.output_mode === "compact_summary") {
    return renderCompactSummary(response);
  }

  return renderMarkdownDashboard(response);
}
