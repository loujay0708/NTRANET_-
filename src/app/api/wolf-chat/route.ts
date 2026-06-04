import { NextResponse } from "next/server";
import {
  answerFromIntranetKnowledge,
  buildWolfAssistantContext,
} from "@/lib/wolf-assistant-knowledge";
import { getSession } from "@/lib/session";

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

function fallbackAnswer(question: string) {
  const direct = answerFromIntranetKnowledge(question);

  if (direct) {
    return direct;
  }

  const normalized = question.toLowerCase();

  if (/자료|파일|ppt|업로드|뷰어/.test(normalized)) {
    return "자료는 `자료실`에서 과목/교사 폴더 기준으로 찾습니다. 학생 계정은 열람과 미리보기가 중심이고, 자료 업로드는 교사 계정의 `운영` 화면에서 처리합니다.";
  }

  if (/프로젝트|팀|초대|진행/.test(normalized)) {
    return "`프로젝트`에는 6개 상위 카테고리가 있습니다. 팀프로젝트, 개인프로젝트, 학술연구는 카드 안에서 진행률, 공개 여부, 팀원 초대, GitHub/Prototype 링크를 관리합니다.";
  }

  if (/마스터|masterclass|후기|연사/.test(normalized)) {
    return "`Masterclass`에서 왼쪽 목록으로 세션을 고르고, 중앙에서 공식 포스터와 브리프를 확인한 뒤 오른쪽 `후기·정리 작성`에 기록하면 됩니다.";
  }

  if (/달력|일정|캘린더|calendar/.test(normalized)) {
    return "`달력`은 월/주/일/목록 보기로 전환할 수 있고, 내부행사·외부행사·Masterclass·마감·수업이 서로 다른 색으로 표시됩니다.";
  }

  if (/플래너|시간표|class|weekly|monthly/.test(normalized)) {
    return "`플래너`에서 class, weekly, monthly를 전환합니다. class 표는 기본 클릭으로 셀 선택, 더블클릭으로 편집, 여러 셀 선택 후 병합하는 방식입니다.";
  }

  return "내가 바로 확인할 수 있는 건 과제 마감, 교사 연락처, 자료실/프로젝트/Masterclass/달력/플래너 위치입니다. 예: `남은 과제 알려줘`, `김영록 이사장님 연락처`, `AI 과제 뭐 남았어?`처럼 물어보면 실제 목록 기준으로 정리합니다.";
}

async function callLocalLlm(question: string, messages: ChatMessage[]) {
  const provider = process.env.LOCAL_LLM_PROVIDER ?? "ollama";
  const model = process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct";
  const baseUrl =
    process.env.LOCAL_LLM_URL ??
    (provider === "openai-compatible" ? "http://127.0.0.1:1234/v1" : "http://127.0.0.1:11434");
  const timeoutMs = Number(process.env.LOCAL_LLM_TIMEOUT_MS ?? "14000");
  const signal = AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 14000);
  const system = [
    "You are NCS Wolf Assistant inside NTRANET.",
    siteKnowledge,
    buildWolfAssistantContext(),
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
  } | null;
  const question = String(body?.question ?? "").trim().slice(0, 900);

  if (!question) {
    return NextResponse.json({ error: "Question is required." }, { status: 400 });
  }

  const directAnswer = answerFromIntranetKnowledge(question);

  if (directAnswer) {
    return NextResponse.json({
      answer: directAnswer,
      provider: "intranet data",
    });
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
