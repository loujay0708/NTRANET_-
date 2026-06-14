import { NextResponse } from "next/server";
import { buildWolfAssistantContext } from "@/lib/wolf-assistant-knowledge";
import { getSession } from "@/lib/session";
import {
  isStudentPrivateQuestion,
  searchStudentPrivateForViewer,
  type StudentPrivateRecord,
  type StudentPrivateSearchResult,
} from "@/lib/student-private-store";
import {
  createOpenEndedWolfResponse,
  createWolfAssistantResponse,
} from "@/lib/wolf-assistant";
import {
  WOLF_ASSISTANT_SYSTEM_PROMPT,
  WOLF_ASSIGNMENT_PROMPT_TEMPLATE,
} from "@/lib/wolf-assistant/prompts";

type ChatMessage = {
  role: "assistant" | "user";
  content: string;
};

const siteKnowledge = `
NTRANET은 Next Challenge School 내부 워크스페이스입니다.
학생 화면 주요 구조:
- 홈: 압축된 공지, 다가오는 마감, 내 소식, 시스템 상태, Wolf Assistant.
- 플래너: class, weekly, monthly. class는 엑셀처럼 셀 선택, 병합, 더블클릭 편집, 색상/폰트/정렬을 다룹니다.
- 달력: 월/주/일/목록 보기와 내부행사, 외부행사, Masterclass, 마감, 수업 색상 구분.
- 과제: 시간표 과목 기반 폴더. 과목을 열면 게시판, 수업 과제, 사용자 탭이 있습니다.
- 프로젝트: 6개 상위 카테고리. 팀프로젝트, 개인프로젝트, 학술연구는 진행률, 팀원, 링크, 공개 여부를 관리합니다.
- 자료실: 과목·교사 폴더 기반 자료실. 교사는 자료 업로드, 학생은 열람과 미리보기를 합니다.
- Masterclass: 공식 포스터, 핵심 브리프, 링크, 후기/정리 작성 패널.
- 대회·공모전: 학생 대상 기회, D-day, 대상자, 공식 링크, 포스터.
- 구성원: 교사 연락처와 건의함.
교사 계정은 운영 화면에서 공지, 과제, 일정, 자료를 작성합니다.
관리자/대표 콘솔은 일반 인트라넷과 분리되어 archive, audit, access, system을 다룹니다.
사용자가 특정 과제, 연락처, 남은 일정을 물으면 가능한 한 실제 데이터 요약을 먼저 제공합니다.
답변은 한국어로 짧고 실용적으로 작성합니다.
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

function studentPrivateAnswer(records: StudentPrivateRecord[]) {
  if (!records.length) {
    return [
      "요청한 민감 학생기록 중 현재 계정으로 접근 가능한 항목이 없습니다.",
      "학생 계정은 본인 카드·성적·지각·계획·메모만 볼 수 있고, 타 학생 기록은 제공하지 않습니다.",
    ].join("\n");
  }

  return [
    `현재 계정으로 접근 가능한 민감기록 ${records.length}건입니다.`,
    ...records.map(
      (record, index) =>
        `${index + 1}. ${record.studentName} / ${record.kind} / ${record.title}: ${record.summary}`,
    ),
  ].join("\n");
}

function debugPrivateSearch(search: StudentPrivateSearchResult, enabled: boolean) {
  if (process.env.NODE_ENV === "production" || !enabled) {
    return undefined;
  }

  return {
    allowed: search.allowed.map((record) => ({
      id: record.id,
      studentId: record.studentId,
      kind: record.kind,
    })),
    filtered: search.filtered,
  };
}

async function callLocalLlm(
  question: string,
  messages: ChatMessage[],
  privateRecords: StudentPrivateRecord[],
) {
  const provider = process.env.LOCAL_LLM_PROVIDER ?? "ollama";
  const model = process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct";
  const baseUrl =
    process.env.LOCAL_LLM_URL ??
    (provider === "openai-compatible" ? "http://127.0.0.1:1234/v1" : "http://127.0.0.1:11434");
  const timeoutMs = Number(process.env.LOCAL_LLM_TIMEOUT_MS ?? "14000");
  const signal = AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 14000);
  const system = [
    WOLF_ASSISTANT_SYSTEM_PROMPT,
    WOLF_ASSIGNMENT_PROMPT_TEMPLATE,
    siteKnowledge,
    buildWolfAssistantContext(privateRecords),
  ].join("\n\n");

  if (provider === "openai-compatible" || baseUrl.includes("/v1")) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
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
        temperature: 0.2,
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
    debug?: unknown;
  } | null;
  const question = String(body?.question ?? "").trim().slice(0, 900);

  if (!question) {
    return NextResponse.json({ error: "Question is required." }, { status: 400 });
  }

  const privateSearch = await searchStudentPrivateForViewer(user, question);
  const privateDebug = debugPrivateSearch(privateSearch, body?.debug === true);

  if (isStudentPrivateQuestion(question)) {
    return NextResponse.json({
      answer: studentPrivateAnswer(privateSearch.allowed),
      provider: "student-private-prefilter",
      debug: privateDebug,
    });
  }

  const structuredAnswer = createWolfAssistantResponse(question);

  if (structuredAnswer) {
    return NextResponse.json({
      answer: structuredAnswer.answer,
      provider: structuredAnswer.provider,
      debug: privateDebug,
    });
  }

  const messages = cleanMessages(body?.messages);

  try {
    const answer = await callLocalLlm(question, messages, privateSearch.allowed);

    if (answer) {
      return NextResponse.json({
        answer,
        provider: process.env.LOCAL_LLM_PROVIDER ?? "local-llm",
        debug: privateDebug,
      });
    }
  } catch {
    // The local model is optional; structured fallback keeps the assistant usable.
  }

  return NextResponse.json({
    answer: createOpenEndedWolfResponse(question).answer,
    debug: privateDebug,
  });
}
