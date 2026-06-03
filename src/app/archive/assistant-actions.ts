"use server";

import { revalidatePath } from "next/cache";
import { hasScope } from "@/lib/access-policy";
import { isRepresentativeRoot } from "@/lib/admin-policy";
import {
  hasApprovedArchiveAccess,
  saveArchiveRevision,
} from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

type AssistantArchiveDocument = {
  id: string;
  folderId: string;
  title: string;
  content: string;
};

type AssistantChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type AssistantOperation = {
  type: "replace_document";
  documentId: string;
  title?: string;
  content: string;
};

type AssistantResponseShape = {
  reply: string;
  operations?: AssistantOperation[];
};

export type ArchiveAssistantActionInput = {
  prompt: string;
  activeDocumentId: string;
  documents: AssistantArchiveDocument[];
  messages: AssistantChatMessage[];
};

function assertEditor(
  user: Awaited<ReturnType<typeof getSession>>,
): asserts user is NonNullable<Awaited<ReturnType<typeof getSession>>> {
  if (
    !user ||
    !hasScope(user, "archive:source") ||
    !hasScope(user, "archive:edit")
  ) {
    throw new Error("아카이브 AI 편집 권한이 없습니다.");
  }
}

async function assertDocumentApproval(
  user: NonNullable<Awaited<ReturnType<typeof getSession>>>,
  documentId: string,
) {
  const requiresApproval = documentId === "source-full";

  if (
    requiresApproval &&
    !(await isRepresentativeRoot(user)) &&
    !(await hasApprovedArchiveAccess(user, documentId))
  ) {
    throw new Error("대표 승인 전에는 이 문서를 AI로 수정할 수 없습니다.");
  }
}

function shouldIncludeWholeArchive(prompt: string) {
  return /전체|전부|모든|일괄|묶어서|통합|archive|bundle/i.test(prompt);
}

function clipText(value: string, limit: number) {
  if (value.length <= limit) {
    return value;
  }

  return `${value.slice(0, limit)}\n\n[TRUNCATED ${value.length - limit} chars]`;
}

function buildArchivePayload(input: ArchiveAssistantActionInput) {
  const includeWhole = shouldIncludeWholeArchive(input.prompt);
  const activeDocument =
    input.documents.find((doc) => doc.id === input.activeDocumentId) ??
    input.documents[0];
  let remainingBudget = includeWhole ? 72_000 : 28_000;

  const documents = input.documents.map((doc) => {
    const includeFull = includeWhole || doc.id === activeDocument?.id;
    const contentLimit = includeFull ? Math.min(remainingBudget, 18_000) : 900;
    const content = clipText(doc.content, Math.max(contentLimit, 0));
    remainingBudget -= content.length;

    return {
      id: doc.id,
      folderId: doc.folderId,
      title: doc.title,
      contentHash: `${doc.content.length}:${doc.content.slice(0, 64)}`,
      content,
      included: includeFull ? "full-or-budgeted" : "excerpt",
    };
  });

  return {
    bundleId: "ntranet-confidential-archive",
    version: 1,
    activeDocumentId: activeDocument?.id ?? "",
    tokenPolicy: includeWhole
      ? "whole-archive-requested-with-hard-character-budget"
      : "active-document-full-rest-excerpts",
    documents,
  };
}

function parseAssistantJson(text: string): AssistantResponseShape {
  try {
    return JSON.parse(text) as AssistantResponseShape;
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1)) as AssistantResponseShape;
    }
  }

  return {
    reply:
      "Claude 응답을 편집 JSON으로 해석하지 못했습니다. 요청을 더 구체적으로 다시 보내주세요.",
    operations: [],
  };
}

function extractTextFromClaudeResponse(payload: unknown) {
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

export async function runArchiveAssistantAction(
  input: ArchiveAssistantActionInput,
) {
  const user = await getSession();
  assertEditor(user);

  if (!input.prompt.trim()) {
    throw new Error("요청 내용을 입력해주세요.");
  }

  if (!input.documents.length) {
    throw new Error("AI가 수정할 아카이브 문서가 없습니다.");
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY 환경변수가 설정되어 있지 않습니다.");
  }

  const archiveBundle = buildArchivePayload(input);
  const recentMessages = input.messages
    .slice(-6)
    .map((message) => ({
      role: message.role,
      content: clipText(message.content, 1600),
    }));
  const requestContext = await getRequestAuditContext();
  const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-20250514";

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: Number(process.env.ANTHROPIC_MAX_TOKENS ?? 2200),
      temperature: 0.2,
      system: [
        "You are the archive editor for NTRANET.",
        "Return only strict JSON with this shape:",
        '{"reply":"short Korean explanation","operations":[{"type":"replace_document","documentId":"id","title":"optional title","content":"full replacement content"}]}',
        "The content field must be TipTap/ProseMirror-compatible rich HTML, not Markdown or plaintext formatting tokens. Use <h1>, <h2>, <h3>, <p>, <strong>, <em>, <u>, <ul>, <ol>, <table>, and <pre class=\"archive-doc-tree\"> for hierarchy diagrams.",
        "Never express formatting as **bold**, _italic_, Markdown tables, or Markdown headings. Return actual HTML nodes so the editor can preserve marks and tables.",
        "When preserving plain-text hierarchy drawings, keep them inside <pre class=\"archive-doc-tree\"> so spacing and tree lines remain visible.",
        "When creating tabular material, use <table class=\"archive-doc-table\"><tbody>...</tbody></table>.",
        "Only edit documents present in archiveBundle.documents.",
        "Use replace_document only when the user clearly asks for a document change.",
        "Do not invent facts. Preserve names, dates, and sensitive claims unless the user explicitly asks to edit them.",
        "For token efficiency, use the active document as the main target unless the user explicitly asks for whole-archive work.",
      ].join("\n"),
      messages: [
        ...recentMessages,
        {
          role: "user",
          content: JSON.stringify({
            userRequest: input.prompt,
            archiveBundle,
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Claude API 호출 실패: ${response.status} ${detail.slice(0, 240)}`);
  }

  const payload = await response.json();
  const parsed = parseAssistantJson(extractTextFromClaudeResponse(payload));
  const documentMap = new Map(input.documents.map((doc) => [doc.id, doc]));
  const operations = (parsed.operations ?? []).filter(
    (operation) =>
      operation.type === "replace_document" &&
      documentMap.has(operation.documentId) &&
      operation.content.trim(),
  );
  const revisions = [];

  for (const operation of operations) {
    await assertDocumentApproval(user, operation.documentId);
    const previous = documentMap.get(operation.documentId);

    if (!previous) {
      continue;
    }

    revisions.push(
      await saveArchiveRevision(
        {
          documentId: operation.documentId,
          folderId: previous.folderId,
          title: operation.title?.trim() || previous.title,
          content: operation.content,
        },
        user,
        requestContext,
      ),
    );
  }

  if (revisions.length) {
    revalidatePath("/archive");
    revalidatePath("/admin/archive-audit");
  }

  return {
    reply: parsed.reply || "요청을 처리했습니다.",
    revisions,
    usage: (payload as { usage?: unknown }).usage ?? null,
  };
}
