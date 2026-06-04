import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

type ChatMessage = {
  role: "assistant" | "user";
  content: string;
};

const siteKnowledge = `
NTRANET is the official Next Challenge School intranet workspace.
Primary student navigation:
- 홈: compressed notices, upcoming deadlines, personal news, system status, and the wolf assistant.
- 플래너: class planner, weekly planner, monthly planner. Class planner supports Excel-like cell selection, merge, double-click editing, color/font/alignment tools.
- 달력: Google Calendar-style school calendar with month/week/day/agenda views, category colors for internal events, external events, Masterclass, deadlines, and classes.
- 과제: subject folders based on the class schedule. Each course opens into board, class assignments, and people tabs. Assignments show due date and D-day.
- 프로젝트: six top-level categories. Startup team project, startup personal project, and academic research use project cards with progress, members, links, and visibility. Masterclass repository, field-trip portfolio, and personal growth record use writing/submission style workspaces.
- 자료실: subject and teacher folders. Teachers can upload resources; students can browse and preview files.
- Masterclass: official poster list, selected poster, key brief, links, and review/summary writing panel.
- 대회·공모전: student-suitable opportunities with D-day, target audience, official links, and posters when available.
- 구성원: teacher contacts and suggestion box. Suggestions may be anonymous or named.
Teacher users additionally see 운영 for writing notices, assignments, calendar events, and resources.
Admin/representative areas are separate from regular intranet routes and handle archive, audit, access, and system controls.
Archive access is intentionally gated and not exposed as a normal public intranet menu.
Respond in Korean. Be concise, practical, and explain where in the UI the user should go.
`.trim();

function cleanMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const record = item as Partial<ChatMessage>;
      const role = record.role === "assistant" ? "assistant" : "user";
      const content = String(record.content ?? "").trim();

      if (!content) {
        return null;
      }

      return {
        role,
        content: content.slice(0, 900),
      };
    })
    .filter((item): item is ChatMessage => Boolean(item))
    .slice(-8);
}

function fallbackAnswer(question: string) {
  const normalized = question.toLowerCase();

  if (/과제|마감|d-?day|디데이/.test(normalized)) {
    return "과제는 왼쪽 메뉴의 `과제`에서 과목 폴더를 먼저 고른 뒤, 오른쪽 전용 화면의 `수업 과제` 탭에서 확인하면 됩니다. 각 카드에는 마감일과 D-day가 같이 표시됩니다.";
  }

  if (/자료|파일|ppt|업로드|뷰어/.test(normalized)) {
    return "자료는 `자료실`에서 과목/선생님 폴더 기준으로 찾습니다. 학생 계정은 열람과 미리보기가 중심이고, 자료 업로드는 교사 계정의 `운영` 화면에서 처리합니다.";
  }

  if (/프로젝트|팀|초대|진행/.test(normalized)) {
    return "`프로젝트`에는 6개 상위 카테고리가 있습니다. 팀프로젝트, 개인프로젝트, 학술연구는 프로젝트 카드 안에서 진행률, 공개 여부, 팀원, GitHub/Prototype 링크를 관리합니다.";
  }

  if (/마스터|masterclass|후기|연사/.test(normalized)) {
    return "`Masterclass`에서는 왼쪽에서 세션을 고르고, 중앙에서 공식 포스터와 핵심 정보를 확인한 뒤, 오른쪽 `후기·정리 작성`에서 정리 초안을 저장하면 됩니다.";
  }

  if (/달력|일정|캘린더|calendar/.test(normalized)) {
    return "`달력`은 월/주/일/일정 보기로 전환할 수 있습니다. 내부행사, 외부행사, Masterclass, 마감, 수업은 서로 다른 색상으로 구분됩니다.";
  }

  if (/플래너|시간표|class|weekly|monthly/.test(normalized)) {
    return "`플래너`에서 class, weekly, monthly를 전환합니다. class 표는 기본 클릭으로 셀 선택, 더블클릭으로 편집, 여러 셀 선택 후 병합하는 방식으로 동작합니다.";
  }

  return "NTRANET에서는 홈에서 공지·과제·마감 흐름을 보고, 왼쪽 메뉴에서 플래너, 달력, 과제, 프로젝트, 자료실, Masterclass, 대회·공모전, 구성원으로 이동하면 됩니다. 무엇을 찾는지 말해주면 해당 화면 기준으로 안내하겠습니다.";
}

async function callLocalLlm(question: string, messages: ChatMessage[]) {
  const provider = process.env.LOCAL_LLM_PROVIDER ?? "ollama";
  const model = process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct";
  const baseUrl =
    process.env.LOCAL_LLM_URL ??
    (provider === "openai-compatible" ? "http://127.0.0.1:1234/v1" : "http://127.0.0.1:11434");
  const timeoutMs = Number(process.env.LOCAL_LLM_TIMEOUT_MS ?? "14000");
  const signal = AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 14000);
  const system = `You are NCS Wolf Assistant inside NTRANET.\n${siteKnowledge}`;

  if (provider === "openai-compatible" || baseUrl.includes("/v1")) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.25,
        max_tokens: 700,
        messages: [
          { role: "system", content: system },
          ...messages,
          { role: "user", content: question },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Local LLM HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() ?? "";
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: "system", content: system },
        ...messages,
        { role: "user", content: question },
      ],
      options: {
        temperature: 0.25,
        num_predict: 700,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Local LLM HTTP ${response.status}`);
  }

  const data = (await response.json()) as { message?: { content?: string }; response?: string };
  return (data.message?.content ?? data.response ?? "").trim();
}

export async function POST(request: Request) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    question?: unknown;
    messages?: unknown;
  } | null;
  const question = String(body?.question ?? "").trim().slice(0, 900);

  if (!question) {
    return NextResponse.json({ error: "Question is required." }, { status: 400 });
  }

  const messages = cleanMessages(body?.messages);

  try {
    const answer = await callLocalLlm(question, messages);

    if (answer) {
      return NextResponse.json({
        answer,
        provider: process.env.LOCAL_LLM_PROVIDER ?? "ollama",
      });
    }
  } catch {
    // Fallback below keeps the assistant usable when a local model is offline.
  }

  return NextResponse.json({
    answer: fallbackAnswer(question),
    provider: "site-map fallback",
  });
}
