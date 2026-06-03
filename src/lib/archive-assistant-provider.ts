import "server-only";

type ArchiveAssistantProviderKind = "anthropic" | "local-llm";

export type ArchiveAssistantProvider = {
  available: boolean;
  kind: ArchiveAssistantProviderKind | "unavailable";
  label: string;
  unavailableReason?: string;
};

type ArchiveAssistantMessage = {
  role: "user" | "assistant";
  content: string;
};

type ArchiveAssistantProviderRequest = {
  system: string;
  messages: ArchiveAssistantMessage[];
};

function isProductionLike() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
}

export function getArchiveAssistantProvider(): ArchiveAssistantProvider {
  if (process.env.ANTHROPIC_API_KEY?.trim()) {
    return {
      available: true,
      kind: "anthropic",
      label: `Claude · ${process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-20250514"}`,
    };
  }

  const hasLocalEnv =
    Boolean(process.env.LOCAL_LLM_URL?.trim()) &&
    Boolean(process.env.LOCAL_LLM_MODEL?.trim());
  const canUseLocalDefault = !isProductionLike();

  if (hasLocalEnv || canUseLocalDefault) {
    return {
      available: true,
      kind: "local-llm",
      label: `Local LLM · ${process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct"}`,
    };
  }

  return {
    available: false,
    kind: "unavailable",
    label: "Archive AI",
    unavailableReason:
      "ANTHROPIC_API_KEY를 설정하거나 LOCAL_LLM_URL/LOCAL_LLM_MODEL을 설정하면 문서 수정 지시를 사용할 수 있습니다.",
  };
}

function parseJsonText(text: string) {
  const direct = text.trim();

  try {
    return JSON.parse(direct) as unknown;
  } catch {
    const match = direct.match(/\{[\s\S]*\}/);
    if (!match) return null;

    try {
      return JSON.parse(match[0]) as unknown;
    } catch {
      return null;
    }
  }
}

function extractTextFromAnthropicResponse(payload: unknown) {
  const content = (payload as { content?: unknown }).content;

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((item) =>
      typeof item === "object" &&
      item &&
      "type" in item &&
      (item as { type: string }).type === "text" &&
      "text" in item
        ? String((item as { text: unknown }).text)
        : "",
    )
    .join("\n")
    .trim();
}

async function callAnthropic(
  request: ArchiveAssistantProviderRequest,
  provider: ArchiveAssistantProvider,
) {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY가 설정되어 있지 않습니다.");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-20250514",
      max_tokens: Number(process.env.ANTHROPIC_MAX_TOKENS ?? 2200),
      temperature: 0.2,
      system: request.system,
      messages: request.messages,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      `Claude API 호출 실패: ${response.status} ${detail.slice(0, 240)}`,
    );
  }

  const payload = await response.json();

  return {
    text: extractTextFromAnthropicResponse(payload),
    usage: (payload as { usage?: unknown }).usage ?? null,
    providerLabel: provider.label,
  };
}

async function callLocalLlm(
  request: ArchiveAssistantProviderRequest,
  provider: ArchiveAssistantProvider,
) {
  const localProvider = process.env.LOCAL_LLM_PROVIDER ?? "ollama";
  const model = process.env.LOCAL_LLM_MODEL ?? "qwen2.5:7b-instruct";
  const baseUrl =
    process.env.LOCAL_LLM_URL ??
    (localProvider === "openai-compatible"
      ? "http://127.0.0.1:1234/v1"
      : "http://127.0.0.1:11434");
  const timeoutMs = Number(process.env.LOCAL_LLM_TIMEOUT_MS ?? "18000");
  const signal = AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 18000);
  const finalUserMessage = request.messages.at(-1)?.content ?? "";
  const priorMessages = request.messages.slice(0, -1);

  if (localProvider === "openai-compatible" || baseUrl.includes("/v1")) {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: request.system },
          ...priorMessages,
          { role: "user", content: finalUserMessage },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Local LLM 호출 실패: ${response.status}`);
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: unknown;
    };

    return {
      text: data.choices?.[0]?.message?.content ?? "",
      usage: data.usage ?? null,
      providerLabel: provider.label,
    };
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: "json",
      messages: [
        { role: "system", content: request.system },
        ...priorMessages,
        { role: "user", content: finalUserMessage },
      ],
      options: {
        temperature: 0.2,
        num_predict: Number(process.env.ANTHROPIC_MAX_TOKENS ?? 2200),
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Local LLM 호출 실패: ${response.status}`);
  }

  const data = (await response.json()) as {
    message?: { content?: string };
    response?: string;
    total_duration?: number;
    eval_count?: number;
  };
  const text = data.message?.content ?? data.response ?? "";

  return {
    text: parseJsonText(text) ? text : text.trim(),
    usage: {
      totalDuration: data.total_duration ?? null,
      evalCount: data.eval_count ?? null,
    },
    providerLabel: provider.label,
  };
}

export async function callArchiveAssistantProvider(
  request: ArchiveAssistantProviderRequest,
) {
  const provider = getArchiveAssistantProvider();

  if (!provider.available) {
    throw new Error(provider.unavailableReason ?? "Archive AI provider is not configured.");
  }

  if (provider.kind === "anthropic") {
    return callAnthropic(request, provider);
  }

  return callLocalLlm(request, provider);
}
