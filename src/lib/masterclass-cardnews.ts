import "server-only";

import fs from "fs/promises";
import path from "path";

export type MasterclassCardNewsInput = {
  id: string;
  title: string;
  speaker: string;
  role: string;
  date: string;
  location: string;
  posterUrl: string;
  summary: string;
  sourceUrl: string;
};

export type MasterclassCardNewsSlide = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  footer: string;
  accent: string;
  backgroundPrompt: string;
  backgroundImageUrl?: string;
};

export type MasterclassCardNewsSpec = {
  id: string;
  sessionId: string;
  provider: "local-llm" | "fallback";
  providerLabel: string;
  generatedAt: string;
  slides: MasterclassCardNewsSlide[];
  notes: string[];
  comfy: {
    enabled: boolean;
    endpoint: string;
    workflowQueued: boolean;
    promptIds: string[];
    message: string;
  };
};

type LocalLlmSlide = Omit<MasterclassCardNewsSlide, "id" | "accent" | "backgroundPrompt"> & {
  backgroundPrompt?: string;
};

type LocalLlmResponse = {
  slides?: LocalLlmSlide[];
  notes?: string[];
};

const accents = ["#85E4FF", "#D6589F", "#111827", "#0f766e", "#7c3aed"];
const cacheRoot = path.join(process.cwd(), ".ntranet-vault", "masterclass-cardnews");

function cachePath(sessionId: string) {
  return path.join(cacheRoot, `${sessionId}.json`);
}

function compact(value: string, maxLength: number) {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function buildFallbackSlides(input: MasterclassCardNewsInput): MasterclassCardNewsSlide[] {
  const date = formatDate(input.date);
  return [
    {
      id: "cover",
      eyebrow: "NCS MASTERCLASS",
      title: input.title,
      body: `${input.speaker} ${input.role}`,
      bullets: [date, input.location],
      footer: "NEXT CHALLENGE SCHOOL",
      accent: accents[0],
      backgroundPrompt: `Clean modern NCS masterclass card background, cyan magenta gradient accent, speaker poster inspired, no text, no letters, premium school intranet style. Topic: ${input.title}`,
    },
    {
      id: "speaker",
      eyebrow: "SPEAKER",
      title: input.speaker,
      body: input.role,
      bullets: [
        "공식 포스터와 공지 기준으로 정리한 연사 정보",
        "학생들이 강연 전 핵심 맥락을 빠르게 파악할 수 있는 카드",
      ],
      footer: "연사 소개",
      accent: accents[1],
      backgroundPrompt: "Minimal editorial speaker profile background, abstract stage light, no text, no letters, refined Korean school card news layout.",
    },
    {
      id: "topic",
      eyebrow: "THEME",
      title: "강연에서 볼 질문",
      body: compact(input.summary, 110),
      bullets: ["왜 지금 이 주제가 중요한가?", "학생 프로젝트와 어떻게 연결되는가?", "강연 후 어떤 질문을 남길 것인가?"],
      footer: "핵심 질문",
      accent: accents[2],
      backgroundPrompt: "Futuristic learning dashboard background, subtle grid, cyan and magenta accent, no text, no letters.",
    },
    {
      id: "ncs-link",
      eyebrow: "NCS CONNECTION",
      title: "수업과 프로젝트 연결",
      body: "강연 내용을 창업, 기술, 글로벌 관점의 프로젝트 언어로 다시 정리합니다.",
      bullets: ["프로젝트 아이디어", "팀 토론 질문", "포트폴리오 기록"],
      footer: "NCS 학습 연결",
      accent: accents[3],
      backgroundPrompt: "Modern school workspace background, project boards and soft light, no readable text, no logos.",
    },
    {
      id: "info",
      eyebrow: "INFO",
      title: "일정 안내",
      body: `${date} · ${input.location}`,
      bullets: ["공식 공지 링크에서 세부 내용 확인", "참석 전 질문을 1개 이상 준비"],
      footer: "공식 출처 기반",
      accent: accents[4],
      backgroundPrompt: "Clean event information card background, calendar inspired abstract composition, no text, no letters.",
    },
  ];
}

function normalizeSlides(input: MasterclassCardNewsInput, response: LocalLlmResponse) {
  const fallback = buildFallbackSlides(input);
  const slides = response.slides?.length ? response.slides.slice(0, 5) : [];

  return fallback.map((base, index) => {
    const slide = slides[index];
    if (!slide) return base;

    return {
      ...base,
      eyebrow: compact(slide.eyebrow || base.eyebrow, 24),
      title: compact(slide.title || base.title, 48),
      body: compact(slide.body || base.body, 130),
      bullets: (slide.bullets?.length ? slide.bullets : base.bullets)
        .slice(0, 3)
        .map((item) => compact(item, 42)),
      footer: compact(slide.footer || base.footer, 32),
      backgroundPrompt: compact(slide.backgroundPrompt || base.backgroundPrompt, 420),
    };
  });
}

function buildPrompt(input: MasterclassCardNewsInput) {
  return `
너는 넥스트챌린지스쿨 공식 인트라넷의 카드뉴스 편집자다.
아래 공식 포스터/공지 정보를 기반으로 카드뉴스 5장을 설계한다.

중요 규칙:
- 한국어만 사용한다.
- 실제 텍스트는 이미지 모델이 아니라 웹앱이 오버레이한다. 따라서 텍스트는 짧고 정확해야 한다.
- 모르는 이력이나 수상 경력은 절대 만들지 않는다.
- 각 슬라이드는 제목 48자 이하, 본문 130자 이하, bullet 3개 이하로 작성한다.
- backgroundPrompt에는 이미지 배경 생성용 영어 프롬프트를 넣되, "no text, no letters"를 포함한다.
- 오직 JSON만 반환한다. 마크다운 금지.

공식 정보:
title: ${input.title}
speaker: ${input.speaker}
role: ${input.role}
date: ${input.date}
location: ${input.location}
summary: ${input.summary}
source: ${input.sourceUrl}

반환 형식:
{
  "slides": [
    {
      "eyebrow": "NCS MASTERCLASS",
      "title": "...",
      "body": "...",
      "bullets": ["...", "..."],
      "footer": "...",
      "backgroundPrompt": "..."
    }
  ],
  "notes": ["..."]
}
`.trim();
}

function parseJsonText(text: string): LocalLlmResponse {
  const direct = text.trim();
  try {
    return JSON.parse(direct) as LocalLlmResponse;
  } catch {
    const match = direct.match(/\{[\s\S]*\}/);
    if (!match) return {};
    try {
      return JSON.parse(match[0]) as LocalLlmResponse;
    } catch {
      return {};
    }
  }
}

async function callLocalLlm(input: MasterclassCardNewsInput) {
  const provider = process.env.LOCAL_LLM_PROVIDER ?? "ollama";
  const model = process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct";
  const baseUrl =
    process.env.LOCAL_LLM_URL ??
    (provider === "openai-compatible" ? "http://127.0.0.1:1234/v1" : "http://127.0.0.1:11434");
  const timeoutMs = Number(process.env.LOCAL_LLM_TIMEOUT_MS ?? "12000");
  const signal = AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 12000);
  const prompt = buildPrompt(input);

  if (provider === "openai-compatible" || baseUrl.includes("/v1")) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Return compact valid JSON only." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Local LLM HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return parseJsonText(data.choices?.[0]?.message?.content ?? "");
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      messages: [{ role: "user", content: prompt }],
      options: {
        temperature: 0.2,
        num_predict: 1400,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Local LLM HTTP ${response.status}`);
  }

  const data = (await response.json()) as { message?: { content?: string }; response?: string };
  return parseJsonText(data.message?.content ?? data.response ?? "");
}

async function tryQueueComfyPrompts(slides: MasterclassCardNewsSlide[]) {
  const endpoint = process.env.COMFYUI_API_URL ?? "http://127.0.0.1:8188";
  const enabled = process.env.COMFYUI_ENABLE === "1";
  const workflowPath = process.env.COMFYUI_WORKFLOW_PATH;

  if (!enabled) {
    return {
      enabled: false,
      endpoint,
      workflowQueued: false,
      promptIds: [],
      message: "COMFYUI_ENABLE=1 이 아니어서 배경 생성은 건너뛰었습니다.",
    };
  }

  try {
    await fetch(`${endpoint.replace(/\/$/, "")}/system_stats`, {
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    return {
      enabled: true,
      endpoint,
      workflowQueued: false,
      promptIds: [],
      message: "ComfyUI 서버에 연결하지 못했습니다.",
    };
  }

  if (!workflowPath) {
    return {
      enabled: true,
      endpoint,
      workflowQueued: false,
      promptIds: [],
      message: "COMFYUI_WORKFLOW_PATH가 없어 프롬프트 큐잉은 하지 않았습니다.",
    };
  }

  const promptIds: string[] = [];
  const rawWorkflow = await fs.readFile(workflowPath, "utf8");

  for (const slide of slides) {
    const workflowText = rawWorkflow
      .replaceAll("{{PROMPT}}", slide.backgroundPrompt)
      .replaceAll("{{NEGATIVE_PROMPT}}", "text, letters, watermark, blurry, low quality")
      .replaceAll("{{SLIDE_ID}}", slide.id);
    const workflow = JSON.parse(workflowText) as unknown;
    const response = await fetch(`${endpoint.replace(/\/$/, "")}/prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ prompt: workflow }),
    });

    if (response.ok) {
      const data = (await response.json()) as { prompt_id?: string };
      if (data.prompt_id) promptIds.push(data.prompt_id);
    }
  }

  return {
    enabled: true,
    endpoint,
    workflowQueued: promptIds.length > 0,
    promptIds,
    message: promptIds.length ? "ComfyUI 배경 생성 큐에 등록했습니다." : "ComfyUI 큐 등록 결과가 없습니다.",
  };
}

async function readCached(sessionId: string) {
  try {
    return JSON.parse(await fs.readFile(cachePath(sessionId), "utf8")) as MasterclassCardNewsSpec;
  } catch {
    return null;
  }
}

async function writeCached(spec: MasterclassCardNewsSpec) {
  await fs.mkdir(cacheRoot, { recursive: true });
  await fs.writeFile(cachePath(spec.sessionId), JSON.stringify(spec, null, 2));
}

export async function generateMasterclassCardNews(
  input: MasterclassCardNewsInput,
  options: { force?: boolean } = {},
) {
  if (!options.force) {
    const cached = await readCached(input.id);
    if (cached) return cached;
  }

  let provider: MasterclassCardNewsSpec["provider"] = "local-llm";
  let providerLabel = `${process.env.LOCAL_LLM_PROVIDER ?? "ollama"}:${process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct"}`;
  let localResponse: LocalLlmResponse = {};
  const notes: string[] = [];

  try {
    localResponse = await callLocalLlm(input);
  } catch (error) {
    provider = "fallback";
    providerLabel = "local-fallback";
    notes.push(error instanceof Error ? error.message : "Local LLM call failed");
  }

  const slides = normalizeSlides(input, localResponse);
  const comfy = await tryQueueComfyPrompts(slides);
  const spec = {
    id: `cardnews-${input.id}-${Date.now()}`,
    sessionId: input.id,
    provider,
    providerLabel,
    generatedAt: new Date().toISOString(),
    slides,
    notes: [...notes, ...(localResponse.notes ?? [])].slice(0, 4),
    comfy,
  } satisfies MasterclassCardNewsSpec;

  await writeCached(spec);
  return spec;
}
