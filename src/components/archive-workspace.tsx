"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Extension } from "@tiptap/core";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import ImageExtension from "@tiptap/extension-image";
import LinkExtension from "@tiptap/extension-link";
import { Table as TiptapTable } from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import UnderlineExtension from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Bot,
  ChevronDown,
  Download,
  FileText,
  FolderClosed,
  FolderOpen,
  Heading1,
  Italic,
  KeyRound,
  List,
  ListOrdered,
  Loader2,
  Menu,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Table,
  Trash2,
  Underline,
  UserCircle,
  UsersRound,
  X,
} from "lucide-react";
import {
  hasScope,
  type ArchivePolicyItem,
  type SessionUser,
} from "@/lib/access-policy";
import {
  archiveLevelForDoc,
  archiveLevelForFolder,
  approvalRequiredForLevel,
  filterArchiveDocsForPoliciesAndUser,
  splitSourceDocument,
  visibleFoldersForDocs,
  type ArchiveDoc,
  type ArchiveFolderId,
} from "@/lib/archive-documents";
import { sanitizeArchiveHtml } from "@/lib/archive-html-safety";
import type { ArchiveRevisionRecord } from "@/lib/archive-store";
import {
  revertArchiveRevisionAction,
  saveArchiveRevisionAction,
} from "@/app/archive/actions";
import { runArchiveAssistantAction } from "@/app/archive/assistant-actions";
import { ActivityHeartbeat } from "./activity-heartbeat";
import { BrandMark } from "./brand-mark";

type PolicyWithGrant = ArchivePolicyItem & {
  granted: boolean;
};

type ArchiveWorkspaceProps = {
  user: SessionUser;
  policies: PolicyWithGrant[];
  documentText: string | null;
  initialDocuments: ArchiveDoc[];
  revisions: ArchiveRevisionRecord[];
  activeUsers: ArchiveActiveUser[];
  sourceApprovalPending: boolean;
  assistantAvailable: boolean;
  assistantProviderLabel: string;
  assistantUnavailableReason?: string;
  sourceDocumentId?: string | null;
  returnHref?: string;
  returnLabel?: string;
};

type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type ArchiveActiveUser = {
  userId: string;
  name: string;
  email: string;
  role: string;
  page: string;
  lastSeenAt: string;
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (fontSize: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
  }
}

const FontSize = Extension.create({
  name: "fontSize",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize.replace(/['"]+/g, ""),
            renderHTML: (attributes) => {
              if (!attributes.fontSize) {
                return {};
              }

              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

function mergeDocsWithRevisions(
  baseDocs: ArchiveDoc[],
  revisions: ArchiveRevisionRecord[],
) {
  const latestByDocument = new Map<string, ArchiveRevisionRecord>();

  for (const revision of revisions) {
    const current = latestByDocument.get(revision.documentId);

    if (!current || revision.version > current.version) {
      latestByDocument.set(revision.documentId, revision);
    }
  }

  const seenIds = new Set(baseDocs.map((doc) => doc.id));
  const merged = baseDocs.map((doc) => {
    const revision = latestByDocument.get(doc.id);

    return revision
      ? {
          id: revision.documentId,
          folderId: revision.folderId as ArchiveFolderId,
          title: revision.title,
          content: revision.content,
          updatedAt: revision.createdAt,
          archiveLevel: archiveLevelForDoc(
            revision.documentId,
            revision.folderId as ArchiveFolderId,
          ),
          approvalRequired: approvalRequiredForLevel(
            archiveLevelForDoc(
              revision.documentId,
              revision.folderId as ArchiveFolderId,
            ),
          ),
        }
      : doc;
  });
  const revisionOnlyDocs = [...latestByDocument.values()]
    .filter((revision) => !seenIds.has(revision.documentId))
    .map((revision) => ({
      id: revision.documentId,
      folderId: revision.folderId as ArchiveFolderId,
      title: revision.title,
      content: revision.content,
      updatedAt: revision.createdAt,
      archiveLevel: archiveLevelForDoc(
        revision.documentId,
        revision.folderId as ArchiveFolderId,
      ),
      approvalRequired: approvalRequiredForLevel(
        archiveLevelForDoc(
          revision.documentId,
          revision.folderId as ArchiveFolderId,
        ),
      ),
    }));

  return [...revisionOnlyDocs, ...merged];
}

function revisionsForDocument(
  revisions: ArchiveRevisionRecord[],
  documentId: string | undefined,
) {
  if (!documentId) {
    return [];
  }

  return revisions
    .filter((revision) => revision.documentId === documentId)
    .sort((a, b) => b.version - a.version);
}

function formatSavedAt(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function highestGrantedArchiveLevel(policies: PolicyWithGrant[]) {
  return policies
    .filter((policy) => policy.granted)
    .reduce((highest, policy) => Math.max(highest, policy.archiveLevel), 0);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function looksLikeHtml(value: string) {
  return /<\/?(p|h1|h2|h3|strong|b|table|ul|ol|li|div|pre|span)\b/i.test(value);
}

function plainTextToRichHtml(value: string) {
  if (looksLikeHtml(value)) {
    return sanitizeArchiveHtml(value);
  }

  const lines = value.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let listOpen = false;
  let preOpen = false;

  const closeList = () => {
    if (listOpen) {
      html.push("</ul>");
      listOpen = false;
    }
  };
  const closePre = () => {
    if (preOpen) {
      html.push("</pre>");
      preOpen = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      closeList();
      closePre();
      html.push("<p><br></p>");
      continue;
    }

    if (/^[\s│├└─┌┐┘┴┬┼]+/.test(line) && /[│├└─]/.test(line)) {
      closeList();
      if (!preOpen) {
        html.push('<pre class="archive-doc-tree">');
        preOpen = true;
      }
      html.push(`${escapeHtml(line)}\n`);
      continue;
    }

    closePre();

    if (/^\d+\.\s/.test(trimmed)) {
      closeList();
      html.push(`<h2>${escapeHtml(trimmed)}</h2>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      if (!listOpen) {
        html.push("<ul>");
        listOpen = true;
      }
      html.push(`<li>${escapeHtml(trimmed.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }

    closeList();

    if (trimmed.length <= 28 && !/[.?!]$/.test(trimmed)) {
      html.push(`<h3>${escapeHtml(trimmed)}</h3>`);
    } else {
      html.push(`<p>${escapeHtml(trimmed)}</p>`);
    }
  }

  closeList();
  closePre();
  return sanitizeArchiveHtml(html.join("\n"));
}

export function ArchiveWorkspace({
  user,
  policies,
  documentText,
  initialDocuments,
  revisions,
  activeUsers,
  sourceApprovalPending,
  assistantAvailable,
  assistantProviderLabel,
  assistantUnavailableReason,
  sourceDocumentId,
  returnHref = "/",
  returnLabel = "인트라넷으로 돌아가기",
}: ArchiveWorkspaceProps) {
  const baseDocs = useMemo(
    () => (documentText ? splitSourceDocument(documentText) : initialDocuments),
    [documentText, initialDocuments],
  );
  const initialDocs = useMemo(
    () =>
      filterArchiveDocsForPoliciesAndUser(
        mergeDocsWithRevisions(baseDocs, revisions),
        policies,
        user,
      ),
    [baseDocs, policies, revisions, user],
  );
  const [docs, setDocs] = useState<ArchiveDoc[]>(initialDocs);
  const [activeDocId, setActiveDocId] = useState(initialDocs[0]?.id ?? "");
  const [openFolderIds, setOpenFolderIds] = useState<ArchiveFolderId[]>([
    "governance",
    "people",
    "election",
    "operations",
    "source",
  ]);
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [revisionItems, setRevisionItems] = useState(revisions);
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([
    {
      id: "assistant-intro",
      role: "assistant",
      content:
        assistantAvailable
          ? `${assistantProviderLabel}가 아카이브 전체를 하나의 번들로 보고 있습니다. 현재 문서를 중심으로 수정하고, 전체 작업이 필요할 때만 전체 번들을 사용합니다.`
          : (assistantUnavailableReason ??
              "Archive AI provider가 아직 설정되지 않았습니다. Anthropic 또는 로컬 LLM env를 설정하면 문서 수정 지시를 사용할 수 있습니다."),
    },
  ]);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(true);
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0];
  const activeDocRevisions = revisionsForDocument(revisionItems, activeDoc?.id);
  const hasVisibleArchiveMaterial = policies.length > 0 || initialDocs.length > 0;
  const archiveClearance = highestGrantedArchiveLevel(policies);
  const archiveLevelLabel = archiveClearance
    ? `Archive A${archiveClearance}`
    : "Workspace";
  const archiveProfileLevel = archiveClearance ? `A${archiveClearance}` : "A0";
  const archiveProfileStatus = archiveClearance
    ? "허용된 최고 접근단계"
    : "아카이브 접근 대기";
  const canEdit = Boolean(
    documentText && hasScope(user, "archive:source") && hasScope(user, "archive:edit"),
  );
  const canUseAssistant = canEdit && assistantAvailable;
  const sourceFrameUrl = useMemo(() => {
    if (!sourceDocumentId || !canEdit) {
      return null;
    }

    const url = new URL(
      `https://docs.google.com/document/d/${sourceDocumentId}/edit`,
    );
    url.searchParams.set("usp", "sharing");
    url.searchParams.set("rm", "minimal");

    return url.toString();
  }, [canEdit, sourceDocumentId]);
  const shouldAutoOpenSourceFrame = Boolean(sourceFrameUrl && user.level >= 5);
  const [sourceFrameOpen, setSourceFrameOpen] = useState(
    () => shouldAutoOpenSourceFrame,
  );
  const activeDocIdRef = useRef(activeDoc?.id ?? "");
  const canEditRef = useRef(canEdit);
  const activeDocIsDraft = Boolean(activeDoc?.id.startsWith("draft-"));
  const visibleFolders = useMemo(
    () => visibleFoldersForDocs(docs, policies, canEdit),
    [canEdit, docs, policies],
  );
  const openTabs = docs.slice(0, 8);
  const archiveBundle = useMemo(() => {
    const totalCharacters = docs.reduce((sum, doc) => sum + doc.content.length, 0);

    return {
      id: "ntranet-confidential-archive",
      version: 1,
      activeDocumentId: activeDoc?.id ?? "",
      documentCount: docs.length,
      totalCharacters,
      documents: docs.map((doc) => ({
        id: doc.id,
        folderId: doc.folderId,
        title: doc.title,
        characters: doc.content.length,
        archiveLevel: doc.archiveLevel,
        updatedAt: doc.updatedAt,
      })),
    };
  }, [activeDoc?.id, docs]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
        codeBlock: {
          HTMLAttributes: {
            class: "archive-doc-tree",
          },
        },
      }),
      TextStyle,
      Color,
      FontSize,
      UnderlineExtension,
      Highlight.configure({ multicolor: true }),
      ImageExtension.configure({
        HTMLAttributes: {
          class: "archive-inline-image",
        },
      }),
      LinkExtension.configure({ openOnClick: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TiptapTable.configure({
        resizable: true,
        HTMLAttributes: {
          class: "archive-doc-table",
        },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: activeDoc ? plainTextToRichHtml(activeDoc.content) : "",
    editable: canEdit,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "archive-rich-editor min-h-[820px] w-full bg-white px-8 py-10 text-[15px] leading-8 text-zinc-900 outline-none md:px-14",
        spellcheck: "false",
      },
    },
    onUpdate: ({ editor: nextEditor }) => {
      const documentId = activeDocIdRef.current;

      if (!documentId || !canEditRef.current) {
        return;
      }

      const html = nextEditor.getHTML();
      setDocs((items) =>
        items.map((doc) =>
          doc.id === documentId
            ? { ...doc, content: html, updatedAt: new Date().toISOString() }
            : doc,
        ),
      );
      setDirty(true);
    },
  });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!initialDocs.length) {
        return;
      }

      setDocs(initialDocs);
      setActiveDocId(initialDocs[0]?.id ?? "");
      setRevisionItems(revisions);
      setLastSavedAt(revisions[0]?.createdAt ?? null);
      setDirty(false);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [initialDocs, revisions]);

  useEffect(() => {
    activeDocIdRef.current = activeDoc?.id ?? "";
    canEditRef.current = canEdit;
    editor?.setEditable(canEdit);
  }, [activeDoc?.id, canEdit, editor]);

  useEffect(() => {
    if (!sourceFrameUrl) {
      setSourceFrameOpen(false);
      return;
    }

    if (shouldAutoOpenSourceFrame) {
      setSourceFrameOpen(true);
    }
  }, [shouldAutoOpenSourceFrame, sourceFrameUrl]);

  useEffect(() => {
    if (!editor || !activeDoc) {
      return;
    }

    editor.commands.setContent(plainTextToRichHtml(activeDoc.content), { emitUpdate: false });
    // Re-load editor content only when switching documents; including content would reset the caret on each keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDoc?.id, editor]);

  const filteredDocs = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return docs;
    }

    return docs.filter((doc) =>
      `${doc.title}\n${doc.content}`.toLowerCase().includes(normalizedQuery),
    );
  }, [docs, query]);

  function updateActiveDoc(patch: Partial<ArchiveDoc>) {
    if (!activeDoc || !canEdit) {
      return;
    }

    setDocs((items) =>
      items.map((doc) =>
        doc.id === activeDoc.id
          ? { ...doc, ...patch, updatedAt: new Date().toISOString() }
          : doc,
      ),
    );
    setDirty(true);
  }

  async function saveActiveDoc() {
    if (!activeDoc || !canEdit || saving) {
      return;
    }

    setSaving(true);

    try {
      const revision = await saveArchiveRevisionAction({
        documentId: activeDoc.id,
        folderId: activeDoc.folderId,
        title: activeDoc.title,
        content: activeDoc.content,
      });
      setRevisionItems((items) => [revision, ...items]);
      setLastSavedAt(revision.createdAt);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  function resetDocs() {
    if (!baseDocs.length || !canEdit) {
      return;
    }

    setDocs(initialDocs);
    setActiveDocId(initialDocs[0]?.id ?? "");
    editor?.commands.setContent(plainTextToRichHtml(initialDocs[0]?.content ?? ""), { emitUpdate: false });
    setLastSavedAt(revisionItems[0]?.createdAt ?? null);
    setDirty(false);
  }

  async function restoreRevision(revision: ArchiveRevisionRecord) {
    if (!activeDoc || !canEdit || saving) {
      return;
    }

    setSaving(true);

    try {
      const restored = await revertArchiveRevisionAction(
        activeDoc.id,
        revision.id,
      );
      setRevisionItems((items) => [restored, ...items]);
      setDocs((items) =>
        items.map((doc) =>
          doc.id === activeDoc.id
            ? {
                ...doc,
                folderId: restored.folderId as ArchiveFolderId,
                title: restored.title,
                content: restored.content,
                updatedAt: restored.createdAt,
                archiveLevel: archiveLevelForDoc(
                  restored.documentId,
                  restored.folderId as ArchiveFolderId,
                ),
                approvalRequired: approvalRequiredForLevel(
                  archiveLevelForDoc(
                    restored.documentId,
                    restored.folderId as ArchiveFolderId,
                  ),
                ),
              }
            : doc,
        ),
      );
      editor?.commands.setContent(plainTextToRichHtml(restored.content), { emitUpdate: false });
      setLastSavedAt(restored.createdAt);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  function createDoc(folderId: ArchiveFolderId) {
    if (!canEdit) {
      return;
    }

    const now = new Date().toISOString();
    const draftId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `draft-${crypto.randomUUID()}`
        : `draft-${Date.now()}`;
    const newDoc = {
      id: draftId,
      folderId,
      title: "새 기록",
      content: "새 기록\n\n- 작성일:\n- 관련 인물:\n- 확인 상태:\n\n본문을 입력하세요.",
      updatedAt: now,
      archiveLevel: archiveLevelForFolder(folderId),
      approvalRequired: approvalRequiredForLevel(archiveLevelForFolder(folderId)),
    } satisfies ArchiveDoc;
    const nextDocs = [newDoc, ...docs];
    setDocs(nextDocs);
    setActiveDocId(newDoc.id);
    setDirty(true);
  }

  function deleteActiveDraftDoc() {
    if (!activeDoc || !canEdit || !activeDoc.id.startsWith("draft-")) {
      return;
    }

    const confirmed = window.confirm(
      "새로 만든 문서를 삭제할까요? 서버에 저장된 기존 문서는 삭제하지 않습니다.",
    );

    if (!confirmed) {
      return;
    }

    const nextDocs = docs.filter((doc) => doc.id !== activeDoc.id);
    const nextActiveDoc =
      nextDocs.find((doc) => doc.folderId === activeDoc.folderId) ?? nextDocs[0];

    setDocs(nextDocs);
    setActiveDocId(nextActiveDoc?.id ?? "");
    editor?.commands.setContent(
      plainTextToRichHtml(nextActiveDoc?.content ?? ""),
      { emitUpdate: false },
    );
    setDirty(false);
    setLastSavedAt(null);
  }

  function runEditorCommand(command: () => void) {
    if (!editor || !activeDoc || !canEdit) {
      return;
    }

    command();
  }

  function insertArchiveTree() {
    runEditorCommand(() => {
      editor
        ?.chain()
        .focus()
        .insertContent(
          '<pre class="archive-doc-tree">이사회\n├─ 교장\n│  ├─ 교감\n│  └─ 교무부장\n└─ 교수부장</pre><p></p>',
        )
        .run();
    });
  }

  function insertArchiveTable() {
    runEditorCommand(() => {
      editor
        ?.chain()
        .focus()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run();
    });
  }

  function downloadActiveDoc() {
    if (!activeDoc) {
      return;
    }

    const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>${escapeHtml(
      activeDoc.title,
    )}</title><body>${plainTextToRichHtml(activeDoc.content)}</body></html>`;
    const blob = new Blob([html], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeDoc.title.replace(/[\\/:*?"<>|]/g, "_")}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function submitAssistantPrompt() {
    const prompt = assistantInput.trim();

    if (!prompt || assistantBusy || !canUseAssistant || !activeDoc) {
      return;
    }

    const userMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: prompt,
    } satisfies AssistantMessage;
    const nextMessages = [...assistantMessages, userMessage];

    setAssistantMessages(nextMessages);
    setAssistantInput("");
    setAssistantBusy(true);

    try {
      const result = await runArchiveAssistantAction({
        prompt,
        activeDocumentId: activeDoc.id,
        documents: docs.map((doc) => ({
          id: doc.id,
          folderId: doc.folderId,
          title: doc.title,
          content: doc.content,
        })),
        messages: assistantMessages.slice(-6).map((message) => ({
          role: message.role,
          content: message.content,
        })),
      });

      if (result.revisions.length) {
        setRevisionItems((items) => [...result.revisions, ...items]);
        setDocs((items) =>
          items.map((doc) => {
            const revision = result.revisions.find(
              (item) => item.documentId === doc.id,
            );

            return revision
              ? {
                  ...doc,
                  title: revision.title,
                  content: revision.content,
                  updatedAt: revision.createdAt,
                }
              : doc;
          }),
        );
        setLastSavedAt(result.revisions[0]?.createdAt ?? null);
        setDirty(false);
      }

      setAssistantMessages((items) => [
        ...items,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: result.reply,
        },
      ]);
    } catch (error) {
      setAssistantMessages((items) => [
        ...items,
        {
          id: `assistant-error-${Date.now()}`,
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Archive AI 연결 중 알 수 없는 오류가 발생했습니다.",
        },
      ]);
    } finally {
      setAssistantBusy(false);
    }
  }

  return (
    <main
      className={`grid-field-light min-h-screen bg-[#f3f5f8] text-zinc-950 ${
        sourceFrameOpen ? "pb-0" : "pb-28 md:pb-40"
      }`}
    >
      <ActivityHeartbeat page="/archive" />
      <ArchiveHeader
        levelLabel={archiveLevelLabel}
        returnHref={returnHref}
        returnLabel={returnLabel}
        adminNav={returnHref === "/admin/representative"}
        subtle={!hasVisibleArchiveMaterial}
        sourceFrameAvailable={Boolean(sourceFrameUrl)}
        sourceFrameOpen={sourceFrameOpen}
        onSourceFrameToggle={() => setSourceFrameOpen((value) => !value)}
      />

      {sourceFrameOpen && sourceFrameUrl ? (
        <GoogleDocsSourceFrame src={sourceFrameUrl} />
      ) : (
        <>
          <div className="border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => setMobileTreeOpen(true)}
          className="inline-flex h-10 items-center gap-2 border border-zinc-300 px-3 text-sm font-black"
        >
          <Menu size={17} />
          문서 탭 열기
        </button>
      </div>

      <div className="grid min-h-[calc(100vh-64px)] md:grid-cols-[280px_1fr] xl:grid-cols-[330px_1fr]">
        {mobileTreeOpen ? (
          <button
            type="button"
            aria-label="문서 사이드바 닫기"
            onClick={() => setMobileTreeOpen(false)}
            className="fixed inset-0 z-50 bg-zinc-950/55 md:hidden"
          />
        ) : null}
        <aside className={`fixed inset-y-0 left-0 z-[60] w-[min(86vw,340px)] overflow-y-auto border-r border-zinc-200 bg-white/96 backdrop-blur transition-transform duration-200 md:static md:inset-auto md:z-auto md:w-auto md:translate-x-0 md:overflow-visible ${mobileTreeOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-3 md:hidden">
            <div className="text-sm font-black">문서 탭</div>
            <button
              type="button"
              aria-label="문서 사이드바 닫기"
              onClick={() => setMobileTreeOpen(false)}
              className="flex h-9 w-9 items-center justify-center border border-zinc-200"
            >
              <X size={16} />
            </button>
          </div>
          <div className="border-b border-zinc-200 p-3 xl:p-4">
            <div className="brand-display flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
              <KeyRound size={15} />
              {hasVisibleArchiveMaterial ? "Confidential tree" : "Document tree"}
            </div>
            <label className="mt-4 flex h-10 items-center gap-2 border border-zinc-300 px-3">
              <Search size={16} className="text-zinc-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="문서 검색"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <ArchiveProfileCard
              user={user}
              level={archiveProfileLevel}
              status={archiveProfileStatus}
            />
            <ArchivePresenceCard users={activeUsers} />
            {sourceApprovalPending ? <ArchiveApprovalNotice /> : null}
          </div>

          <div className="max-h-[42vh] overflow-auto p-3 thin-scrollbar md:max-h-[calc(100vh-165px)]">
            {visibleFolders.map((folder) => {
              const isOpen = openFolderIds.includes(folder.id);
              const folderDocs = filteredDocs.filter(
                (doc) => doc.folderId === folder.id,
              );

              return (
                <div
                  key={folder.id}
                  className="mb-2"
                  data-testid={`archive-folder-${folder.id}`}
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenFolderIds((ids) =>
                          ids.includes(folder.id)
                            ? ids.filter((id) => id !== folder.id)
                            : [...ids, folder.id],
                        )
                      }
                      className="flex h-10 min-w-0 flex-1 items-center gap-2 px-2 text-left text-sm font-black hover:bg-zinc-100"
                    >
                      <ChevronDown
                        size={15}
                        className={`shrink-0 transition ${
                          isOpen ? "" : "-rotate-90"
                        }`}
                      />
                      {isOpen ? (
                        <FolderOpen size={17} className="shrink-0" />
                      ) : (
                        <FolderClosed size={17} className="shrink-0" />
                      )}
                      <span className="truncate">{folder.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => createDoc(folder.id)}
                      disabled={!canEdit}
                      className="flex h-8 w-8 items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`${folder.title}에 새 문서 만들기`}
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  {isOpen ? (
                    <div className="ml-6 mt-1 space-y-1 border-l border-zinc-200 pl-2">
                      {folderDocs.length ? (
                        folderDocs.map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            data-testid={`archive-doc-${doc.id}`}
                            onClick={() => {
                              setActiveDocId(doc.id);
                              setMobileTreeOpen(false);
                            }}
                            className={`flex w-full items-start gap-2 px-2 py-2 text-left text-sm transition ${
                              doc.id === activeDoc?.id
                                ? "bg-zinc-950 text-white"
                                : "hover:bg-zinc-100"
                            }`}
                          >
                            <FileText size={15} className="mt-0.5 shrink-0" />
                            <span className="line-clamp-2">{doc.title}</span>
                          </button>
                        ))
                      ) : (
                        <div className="px-2 py-3 text-xs text-zinc-500">
                          검색 결과 없음
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="border-t border-zinc-200 p-4">
            <div className="space-y-2">
              {policies.map((policy) => (
                <div key={policy.id} className="border border-zinc-100 p-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-zinc-700">
                      {policy.label}
                    </span>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 font-black ${
                        policy.granted
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-100 text-zinc-400"
                      }`}
                    >
                      A{policy.archiveLevel}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-zinc-500">
                    {policy.compartment} · {policy.handling}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="border-b border-zinc-200 bg-white/96 backdrop-blur">
            <div className="flex gap-1 overflow-x-auto px-4 pt-3 thin-scrollbar">
              {openTabs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setActiveDocId(doc.id)}
                  className={`h-10 max-w-56 shrink-0 border-x border-t px-4 text-sm font-semibold ${
                    doc.id === activeDoc?.id
                      ? "border-zinc-300 bg-[#f3f5f8] text-zinc-950"
                      : "border-transparent bg-white text-zinc-500 hover:bg-zinc-50"
                  }`}
                >
                  <span className="block truncate">{doc.title}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleHeading({ level: 1 }).run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="제목 서식"
                >
                  <Heading1 size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleBold().run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="굵게"
                >
                  <Bold size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleItalic().run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="기울임"
                >
                  <Italic size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleUnderline().run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="밑줄"
                >
                  <Underline size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleBulletList().run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="글머리 기호"
                >
                  <List size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().toggleOrderedList().run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="번호 목록"
                >
                  <ListOrdered size={16} />
                </button>
                <select
                  aria-label="폰트 크기"
                  disabled={!canEdit}
                  defaultValue=""
                  onChange={(event) => {
                    const value = event.target.value;
                    runEditorCommand(() => {
                      if (value) {
                        editor?.chain().focus().setFontSize(value).run();
                      } else {
                        editor?.chain().focus().unsetFontSize().run();
                      }
                    });
                  }}
                  className="h-[34px] border border-zinc-300 bg-white px-2 text-xs font-black text-zinc-700 outline-none disabled:opacity-35"
                >
                  <option value="">크기</option>
                  <option value="12px">12</option>
                  <option value="15px">15</option>
                  <option value="18px">18</option>
                  <option value="24px">24</option>
                </select>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().setTextAlign("left").run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="왼쪽 정렬"
                >
                  <AlignLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().setTextAlign("center").run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="가운데 정렬"
                >
                  <AlignCenter size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().setTextAlign("right").run())}
                  disabled={!canEdit}
                  className="tool-button"
                  title="오른쪽 정렬"
                >
                  <AlignRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={insertArchiveTable}
                  disabled={!canEdit}
                  className="tool-button"
                  title="표 삽입"
                >
                  <Table size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().mergeCells().run())}
                  disabled={!canEdit}
                  className="h-[34px] border border-zinc-300 bg-white px-2 text-xs font-black text-zinc-700 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                  title="셀 병합"
                >
                  병합
                </button>
                <button
                  type="button"
                  onClick={() => runEditorCommand(() => editor?.chain().focus().splitCell().run())}
                  disabled={!canEdit}
                  className="h-[34px] border border-zinc-300 bg-white px-2 text-xs font-black text-zinc-700 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                  title="셀 분할"
                >
                  분할
                </button>
                <button
                  type="button"
                  onClick={insertArchiveTree}
                  disabled={!canEdit}
                  className="tool-button"
                  title="계층도 삽입"
                >
                  <Plus size={16} />
                </button>
                <div className="mx-1 h-6 w-px bg-zinc-200" />
                <button
                  type="button"
                  onClick={saveActiveDoc}
                  disabled={!canEdit || saving}
                  className="tool-button"
                  title="서버 버전 기록으로 저장"
                >
                  <Save size={16} />
                </button>
                {activeDocIsDraft ? (
                  <button
                    type="button"
                    onClick={deleteActiveDraftDoc}
                    disabled={!canEdit || saving}
                    className="tool-button text-rose-600"
                    title="새 문서 삭제"
                    aria-label="새 문서 삭제"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={downloadActiveDoc}
                  className="tool-button"
                  title="현재 문서 다운로드"
                >
                  <Download size={16} />
                </button>
                <button
                  type="button"
                  onClick={resetDocs}
                  disabled={!canEdit}
                  className="tool-button"
                  title="암호화 원문에서 다시 불러오기"
                >
                  <RotateCcw size={16} />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                <span>{canEdit ? "편집 가능" : "읽기 전용"}</span>
                <span>
                  {saving
                    ? "기록 저장 중"
                    : dirty
                      ? "저장되지 않은 변경 있음"
                      : "변경 없음"}
                </span>
                {lastSavedAt ? <span>저장 {formatSavedAt(lastSavedAt)}</span> : null}
              </div>
            </div>
          </div>

          <div className="px-4 py-6 md:px-8">
            {activeDoc ? (
              <div className="mx-auto max-w-7xl">
                <div className="mb-5 border border-white/60 bg-white/72 p-4 shadow-[0_20px_60px_rgba(18,22,33,0.08)] backdrop-blur-xl">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center text-zinc-950">
                        <Sparkles size={19} />
                      </div>
                      <div className="min-w-0">
                        <div className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
                          Unified Archive Bundle
                        </div>
                        <h2 className="mt-1 truncate text-lg font-black">
                          {archiveBundle.id}
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-zinc-600">
                          전체 아카이브를 하나의 번들 객체로 묶고, Claude에는
                          활성 문서 중심으로 전송합니다. 전체 수정 요청일 때만
                          하드 예산 안에서 전체 번들을 사용합니다.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center md:min-w-[360px]">
                      <div className="border border-zinc-200 bg-white/76 p-3">
                        <div className="text-[11px] font-black text-zinc-500">
                          문서
                        </div>
                        <div className="mt-1 text-xl font-black">
                          {archiveBundle.documentCount}
                        </div>
                      </div>
                      <div className="border border-zinc-200 bg-white/76 p-3">
                        <div className="text-[11px] font-black text-zinc-500">
                          전체 글자
                        </div>
                        <div className="mt-1 text-xl font-black">
                          {archiveBundle.totalCharacters.toLocaleString("ko-KR")}
                        </div>
                      </div>
                      <div className="border border-zinc-200 bg-white/76 p-3">
                        <div className="text-[11px] font-black text-zinc-500">
                          활성
                        </div>
                        <div className="mt-1 truncate text-sm font-black">
                          {activeDoc.id}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                  <label className="block min-w-0 flex-1">
                    <span className="brand-display mb-2 block text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500">
                      Document title
                    </span>
                    <input
                      value={activeDoc.title}
                      onChange={(event) =>
                        updateActiveDoc({ title: event.target.value })
                      }
                      readOnly={!canEdit}
                      className="w-full bg-transparent text-3xl font-black outline-none md:text-4xl"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
                    <span className="brand-display bg-zinc-950 px-2 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-white">
                      A{activeDoc.archiveLevel}
                    </span>
                    {activeDoc.approvalRequired ? (
                      <span className="bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                        대표 승인 문서
                      </span>
                    ) : null}
                    <span>{activeDoc.content.length.toLocaleString("ko-KR")}자</span>
                  </div>
                </div>

                <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-h-[820px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
                    <EditorContent key={activeDoc.id} editor={editor} />
                  </div>

                  <aside className="border border-zinc-200 bg-white p-4 shadow-sm">
                    <div className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
                      Version History
                    </div>
                    <h2 className="mt-2 text-xl font-black">문서 기록</h2>
                    <p className="mt-2 text-xs leading-5 text-zinc-500">
                      저장과 복원은 새 버전으로 남습니다. 기록은 삭제되지 않습니다.
                    </p>
                    <div className="mt-4 max-h-[700px] space-y-2 overflow-auto thin-scrollbar">
                      {activeDocRevisions.length ? (
                        activeDocRevisions.map((revision) => (
                          <div
                            key={revision.id}
                            className="border border-zinc-100 bg-zinc-50 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-mono text-sm font-black">
                                v{revision.version}
                              </div>
                              <span className="bg-white px-2 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-zinc-500">
                                {revision.action}
                              </span>
                            </div>
                            <div className="mt-2 text-sm font-semibold">
                              {revision.actorName ?? "Unknown user"}
                            </div>
                            <div className="mt-1 text-xs leading-5 text-zinc-500">
                              {new Date(revision.createdAt).toLocaleString("ko-KR")}
                            </div>
                            <button
                              type="button"
                              onClick={() => restoreRevision(revision)}
                              disabled={!canEdit || saving}
                              className="mt-3 h-9 w-full border border-zinc-300 bg-white text-xs font-black uppercase tracking-[0.14em] transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              Restore
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="border border-dashed border-zinc-200 p-4 text-sm leading-6 text-zinc-500">
                          아직 저장된 서버 버전이 없습니다.
                        </div>
                      )}
                    </div>
                  </aside>
                </div>
              </div>
              ) : (
                <div className="mx-auto max-w-3xl border border-zinc-200 bg-white p-8">
                  <h2 className="text-2xl font-black">문서 없음</h2>
                  <p className="mt-3 text-sm text-zinc-500">
                  현재 표시할 문서가 없습니다.
                  </p>
                </div>
              )}
          </div>
        </section>
          </div>

          <ArchiveAssistantDock
            busy={assistantBusy}
            canEdit={canEdit}
            available={assistantAvailable}
            providerLabel={assistantProviderLabel}
            unavailableReason={assistantUnavailableReason}
            input={assistantInput}
            messages={assistantMessages}
            open={assistantOpen}
            onInputChange={setAssistantInput}
            onOpenChange={setAssistantOpen}
            onSubmit={submitAssistantPrompt}
          />
        </>
      )}

      <style jsx global>{`
        .tool-button {
          display: inline-flex;
          height: 34px;
          width: 34px;
          align-items: center;
          justify-content: center;
          border: 1px solid #d4d8df;
          background: #ffffff;
          color: #3f4652;
          transition:
            background-color 150ms ease,
            border-color 150ms ease,
            color 150ms ease;
        }

        .tool-button:hover:not(:disabled) {
          border-color: #18181b;
          background: #18181b;
          color: #ffffff;
        }

        .tool-button:disabled {
          cursor: not-allowed;
          opacity: 0.35;
        }

        .archive-rich-editor {
          font-family:
            var(--font-ncs-sans), "Pretendard", "Apple SD Gothic Neo",
            "Noto Sans KR", Arial, sans-serif;
        }

        .archive-rich-editor h1 {
          margin: 0 0 22px;
          color: #343840;
          font-size: 30px;
          font-weight: 900;
          line-height: 1.3;
          text-align: center;
        }

        .archive-rich-editor h2 {
          margin: 30px 0 14px;
          color: #3f4652;
          font-size: 22px;
          font-weight: 900;
          line-height: 1.35;
        }

        .archive-rich-editor h3 {
          margin: 22px 0 10px;
          color: #3f4652;
          font-size: 16px;
          font-weight: 900;
        }

        .archive-rich-editor p {
          margin: 8px 0;
          min-height: 1.5em;
        }

        .archive-rich-editor ul,
        .archive-rich-editor ol {
          margin: 10px 0 10px 26px;
        }

        .archive-rich-editor li {
          margin: 4px 0;
        }

        .archive-doc-table {
          margin: 18px 0;
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }

        .archive-doc-table th,
        .archive-doc-table td {
          border: 1px solid #d7dce5;
          padding: 10px 12px;
          vertical-align: top;
        }

        .archive-doc-table th {
          background: #f4f6fa;
          font-weight: 900;
        }

        .archive-inline-image {
          display: block;
          max-width: 100%;
          height: auto;
          margin: 12px 0;
          border: 1px solid rgba(212, 212, 216, 0.9);
        }

        .archive-doc-tree {
          margin: 18px 0;
          border-left: 3px solid #d4d8df;
          background: #f8fafc;
          padding: 14px 16px;
          color: #343840;
          font-family:
            var(--font-ncs-mono), "SFMono-Regular", Consolas, monospace;
          font-size: 14px;
          line-height: 1.65;
          white-space: pre-wrap;
        }
      `}</style>
    </main>
  );
}

function ArchiveAssistantDock({
  available,
  providerLabel,
  unavailableReason,
  busy,
  canEdit,
  input,
  messages,
  open,
  onInputChange,
  onOpenChange,
  onSubmit,
}: {
  available: boolean;
  providerLabel: string;
  unavailableReason?: string;
  busy: boolean;
  canEdit: boolean;
  input: string;
  messages: AssistantMessage[];
  open: boolean;
  onInputChange: (value: string) => void;
  onOpenChange: (value: boolean) => void;
  onSubmit: () => void;
}) {
  const visibleMessages = messages.slice(-4);
  const disabled = !available || !canEdit || busy;
  const placeholder = !available
    ? (unavailableReason ?? "AI provider가 설정되면 문서 수정 지시를 사용할 수 있습니다.")
    : canEdit
      ? "AI에게 문서 수정 지시하기..."
      : "아카이브 편집 권한이 있어야 AI 수정 기능을 사용할 수 있습니다.";

  return (
    <section className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-3 md:px-8 md:pb-5">
      <div className="pointer-events-auto mx-auto max-w-4xl">
        {open ? (
          <div className="mb-3 max-h-64 overflow-auto rounded-[22px] border border-white/50 bg-white/68 p-3 shadow-[0_24px_80px_rgba(12,18,30,0.2)] backdrop-blur-2xl thin-scrollbar">
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <div className="brand-gradient flex h-8 w-8 items-center justify-center text-zinc-950">
                  <Bot size={17} />
                </div>
                <div>
                  <div className="text-sm font-black">Archive AI Editor</div>
                  <div className="text-xs text-zinc-500">
                    {available
                      ? `${providerLabel} · 활성 문서 우선 · 수정은 버전 기록으로 저장`
                      : "provider 미설정 · 입력 잠금 · env 설정 후 사용 가능"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-8 border border-zinc-200 bg-white/70 px-3 text-xs font-black text-zinc-600 transition hover:border-zinc-950 hover:text-zinc-950"
              >
                접기
              </button>
            </div>
            <div className="space-y-2">
              {visibleMessages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                    message.role === "user"
                      ? "ml-auto bg-zinc-950 text-white"
                      : "bg-white/82 text-zinc-700"
                  }`}
                >
                  {message.content}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="flex items-end gap-2 rounded-[28px] border border-white/55 bg-white/58 p-2 shadow-[0_22px_80px_rgba(12,18,30,0.26)] backdrop-blur-2xl"
        >
          <button
            type="button"
            onClick={() => onOpenChange(!open)}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/70 bg-white/72 text-zinc-800 shadow-sm transition hover:bg-white"
            aria-label="Archive AI 챗봇 열기"
          >
            <Bot size={20} />
          </button>
          <textarea
            value={input}
            onChange={(event) => onInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                onSubmit();
              }
            }}
            disabled={disabled}
            placeholder={placeholder}
            rows={1}
            className="max-h-32 min-h-12 flex-1 resize-none rounded-[22px] border border-white/70 bg-white/64 px-4 py-3 text-sm leading-6 text-zinc-950 outline-none backdrop-blur-xl placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={disabled || !input.trim()}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
            aria-label="AI에게 보내기"
          >
            {busy ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </form>
      </div>
    </section>
  );
}

function GoogleDocsSourceFrame({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <section
      className="relative min-h-[calc(100vh-68px)] bg-zinc-100"
      data-testid="archive-google-docs-frame"
    >
      {!loaded ? (
        <div className="absolute inset-0 z-10 grid place-items-center bg-[#f3f5f8]">
          <div className="w-[min(420px,82vw)] border border-white/70 bg-white/76 p-6 text-center shadow-[0_24px_80px_rgba(12,18,30,0.16)] backdrop-blur-xl">
            <div className="brand-gradient mx-auto h-1 w-28" />
            <div className="mt-5 text-lg font-black">Google Docs 원문 편집기 연결 중</div>
            <p className="mt-3 text-sm leading-6 text-zinc-500">
              공유 문서 권한이 있는 Google 계정으로 로그인되어 있으면 이 영역에서
              바로 편집할 수 있습니다.
            </p>
            <Loader2 className="mx-auto mt-5 animate-spin text-zinc-500" size={22} />
          </div>
        </div>
      ) : null}
      <iframe
        title="Google Docs 원문 편집기"
        src={src}
        onLoad={() => setLoaded(true)}
        className="h-[calc(100vh-68px)] w-full border-0 bg-white"
        allow="clipboard-read; clipboard-write"
        referrerPolicy="no-referrer"
      />
    </section>
  );
}

function ArchiveApprovalNotice() {
  return (
    <section className="mt-3 border border-amber-200 bg-amber-50 p-3">
      <div className="flex items-center gap-2 text-xs font-black text-amber-800">
        <ShieldCheck size={14} />
        고등급 접근 요청 접수됨
      </div>
      <p className="mt-2 text-[11px] leading-5 text-amber-800/80">
        현재 계정의 고등급 원문 접근 요청이 대표 승인 대기 상태입니다. 승인 전
        해당 문서는 목록에 표시되지 않습니다.
      </p>
    </section>
  );
}

function ArchiveProfileCard({
  user,
  level,
  status,
}: {
  user: SessionUser;
  level: string;
  status: string;
}) {
  return (
    <section className="mt-4 border border-zinc-200 bg-[#fbfcfe] p-3">
      <div className="flex items-center gap-3">
        <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center text-sm font-black text-zinc-950">
          {user.name.slice(0, 1)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-black">{user.name}</div>
          <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-zinc-500">
            <UserCircle size={12} />
            <span className="truncate">{user.role}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-200 pt-3">
        <span className="text-xs font-bold text-zinc-500">현재 보안등급</span>
        <span className="bg-zinc-950 px-2.5 py-1 text-xs font-black text-white">
          {level}
        </span>
      </div>
      <div className="mt-2 text-[11px] font-semibold text-zinc-500">
        {status}
      </div>
    </section>
  );
}

function formatPresenceTime(value: string) {
  const seconds = Math.max(
    0,
    Math.round((Date.now() - new Date(value).getTime()) / 1000),
  );

  if (seconds < 60) {
    return "방금";
  }

  return `${Math.round(seconds / 60)}분 전`;
}

function ArchivePresenceCard({ users }: { users: ArchiveActiveUser[] }) {
  return (
    <section className="mt-3 border border-zinc-200 bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-black text-zinc-700">
          <UsersRound size={14} />
          동시 접속
        </div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
          {users.length} active
        </span>
      </div>
      <div className="mt-3 space-y-2">
        {users.length ? (
          users.slice(0, 5).map((activeUser) => (
            <div
              key={`${activeUser.userId}-${activeUser.lastSeenAt}`}
              className="flex items-center gap-2 text-xs"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.14)]" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-black text-zinc-800">
                  {activeUser.name}
                </div>
                <div className="truncate text-[11px] text-zinc-500">
                  {activeUser.role} · {formatPresenceTime(activeUser.lastSeenAt)}
                </div>
              </div>
            </div>
          ))
        ) : (
          <p className="text-xs leading-5 text-zinc-500">
            지금 이 아카이브를 함께 열어둔 다른 사용자는 없습니다.
          </p>
        )}
      </div>
    </section>
  );
}

function ArchiveHeader({
  levelLabel,
  returnHref,
  returnLabel,
  adminNav = false,
  subtle = false,
  sourceFrameAvailable = false,
  sourceFrameOpen = false,
  onSourceFrameToggle,
}: {
  levelLabel: string;
  returnHref: string;
  returnLabel: string;
  adminNav?: boolean;
  subtle?: boolean;
  sourceFrameAvailable?: boolean;
  sourceFrameOpen?: boolean;
  onSourceFrameToggle?: () => void;
}) {
  const adminNavItems = [
    ["Console", "/admin/representative"],
    ["Archive", "/archive?from=admin"],
    ["Audit", "/admin/archive-audit"],
    ["Access", "/admin/access"],
    ["System", "/admin/system"],
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-zinc-950 text-white">
      <div className="brand-gradient h-1 w-full" />
      <div className="flex h-16 items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-4">
          <Link
            href={returnHref}
            className="inline-flex h-9 items-center justify-center gap-2 border border-white/15 px-3 text-white/70 transition hover:bg-white hover:text-zinc-950"
            aria-label={returnLabel}
            title={returnLabel}
          >
            <ArrowLeft size={18} />
            <span className="text-xs font-black">{returnLabel}</span>
          </Link>
          <BrandMark compact dark className="hidden sm:flex" />
          <div>
            <div className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
              {subtle ? "Document Workspace" : "Archive Workspace"}
            </div>
            <div className="text-sm font-semibold text-white/65">
              {subtle
                ? "Docs-like school file browser"
                : "Docs-like confidential editor"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {adminNav ? (
            <nav
              aria-label="Admin navigation"
              className="hidden items-center gap-2 lg:flex"
            >
              {adminNavItems.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={label === "Archive" ? "page" : undefined}
                  className={`brand-display border px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] transition ${
                    label === "Archive"
                      ? "border-white bg-white text-zinc-950"
                      : "border-white/15 text-white/70 hover:bg-white hover:text-zinc-950"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          ) : null}
          {sourceFrameAvailable ? (
            <button
              type="button"
              onClick={onSourceFrameToggle}
              className={`brand-display inline-flex items-center border px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] transition ${
                sourceFrameOpen
                  ? "border-cyan-200 bg-cyan-200 text-zinc-950"
                  : "border-white/15 text-white/70 hover:bg-white hover:text-zinc-950"
              }`}
              aria-label={
                sourceFrameOpen
                  ? "내부 아카이브 편집기로 돌아가기"
                  : "Google Docs 원문 편집기 열기"
              }
              title={
                sourceFrameOpen
                  ? "내부 아카이브 편집기로 돌아가기"
                  : "Google Docs 원문 편집기 열기"
              }
            >
              <FileText size={14} />
              <span className="ml-2">
                {sourceFrameOpen ? "Internal Editor" : "Google Docs Edit"}
              </span>
            </button>
          ) : null}
          <div className="brand-display hidden items-center gap-2 border border-white/15 px-3 py-2 text-[11px] font-black uppercase tracking-[0.16em] text-white/70 md:flex">
            <ShieldCheck size={15} />
            {levelLabel}
          </div>
        </div>
      </div>
    </header>
  );
}
