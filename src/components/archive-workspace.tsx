"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bold,
  ChevronDown,
  Download,
  FileText,
  FolderClosed,
  FolderOpen,
  Heading1,
  Italic,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { ArchivePolicyItem, SessionUser } from "@/lib/access-policy";
import { accessLevels } from "@/lib/access-policy";
import { BrandMark } from "./brand-mark";

type PolicyWithGrant = ArchivePolicyItem & {
  granted: boolean;
};

type ArchiveWorkspaceProps = {
  user: SessionUser;
  policies: PolicyWithGrant[];
  documentText: string | null;
};

type ArchiveFolderId =
  | "governance"
  | "people"
  | "election"
  | "operations"
  | "source";

type ArchiveFolder = {
  id: ArchiveFolderId;
  title: string;
  description: string;
};

type ArchiveDoc = {
  id: string;
  folderId: ArchiveFolderId;
  title: string;
  content: string;
  updatedAt: string;
};

const storageKey = "ntranet-archive-docs-v2";

const folders = [
  {
    id: "governance",
    title: "01. 권력 구조",
    description: "행정 구조, 의사결정, 정보 통제",
  },
  {
    id: "people",
    title: "02. 인물 및 경계",
    description: "인사, 교사-학생 경계, 학부모 구조",
  },
  {
    id: "election",
    title: "03. 학생회 선거",
    description: "보궐선거 절차, 투표 결과, 쟁점",
  },
  {
    id: "operations",
    title: "04. 운영 분석",
    description: "재정, 커리큘럼, 종합 평가",
  },
  {
    id: "source",
    title: "05. 원문 보관",
    description: "원문 전체와 추가 메모",
  },
] satisfies ArchiveFolder[];

function folderFor(content: string): ArchiveFolderId {
  if (content.includes("선거") || content.includes("투표")) {
    return "election";
  }

  if (
    content.includes("해고") ||
    content.includes("교사-학생") ||
    content.includes("학부모") ||
    content.includes("인사")
  ) {
    return "people";
  }

  if (
    content.includes("재정") ||
    content.includes("운영") ||
    content.includes("종합 평가") ||
    content.includes("커리큘럼")
  ) {
    return "operations";
  }

  if (
    content.includes("행정") ||
    content.includes("권력") ||
    content.includes("이사장") ||
    content.includes("통제")
  ) {
    return "governance";
  }

  return "source";
}

function titleFor(content: string, index: number) {
  return (
    content
      .split("\n")
      .map((line) => line.trim())
      .find(
        (line) =>
          line &&
          !line.includes("문서개요") &&
          !line.includes("________________"),
      )
      ?.replace(/^\d+\.\s*/, "")
      .slice(0, 64) || `Archive Note ${index + 1}`
  );
}

function splitSourceDocument(documentText: string): ArchiveDoc[] {
  const normalized = documentText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .trim();
  const now = new Date().toISOString();
  const parts = normalized
    .split(/\n_{8,}\n+/g)
    .map((part) => part.trim())
    .filter(Boolean);

  const docs = parts.map((content, index) => ({
    id: `source-${index + 1}`,
    folderId: folderFor(content),
    title: titleFor(content, index),
    content,
    updatedAt: now,
  }));

  return [
    ...docs,
    {
      id: "source-full",
      folderId: "source",
      title: "원문 전체",
      content: normalized,
      updatedAt: now,
    },
  ];
}

function readStoredDocs(fallback: ArchiveDoc[]) {
  const stored = window.localStorage.getItem(storageKey);

  if (!stored) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(stored) as ArchiveDoc[];
    return parsed.length ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function formatSavedAt(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

export function ArchiveWorkspace({
  user,
  policies,
  documentText,
}: ArchiveWorkspaceProps) {
  const baseDocs = useMemo(
    () => (documentText ? splitSourceDocument(documentText) : []),
    [documentText],
  );
  const [docs, setDocs] = useState<ArchiveDoc[]>(baseDocs);
  const [activeDocId, setActiveDocId] = useState(baseDocs[0]?.id ?? "");
  const [openFolderIds, setOpenFolderIds] = useState<ArchiveFolderId[]>([
    "governance",
    "people",
    "election",
    "operations",
    "source",
  ]);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const activeDoc = docs.find((doc) => doc.id === activeDocId) ?? docs[0];
  const level = accessLevels.find((item) => item.level === user.level);
  const canEdit = Boolean(documentText && user.level >= 5);
  const openTabs = docs.slice(0, 8);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!baseDocs.length) {
        return;
      }

      const storedDocs = readStoredDocs(baseDocs);
      setDocs(storedDocs);
      setActiveDocId(storedDocs[0]?.id ?? "");
      setLastSavedAt(window.localStorage.getItem(`${storageKey}:saved-at`));
    });

    return () => window.cancelAnimationFrame(frame);
  }, [baseDocs]);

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

  function saveDocs(nextDocs = docs) {
    const savedAt = new Date().toISOString();
    window.localStorage.setItem(storageKey, JSON.stringify(nextDocs));
    window.localStorage.setItem(`${storageKey}:saved-at`, savedAt);
    setLastSavedAt(savedAt);
    setDirty(false);
  }

  function resetDocs() {
    if (!baseDocs.length || !canEdit) {
      return;
    }

    window.localStorage.removeItem(storageKey);
    window.localStorage.removeItem(`${storageKey}:saved-at`);
    setDocs(baseDocs);
    setActiveDocId(baseDocs[0]?.id ?? "");
    setLastSavedAt(null);
    setDirty(false);
  }

  function createDoc(folderId: ArchiveFolderId) {
    if (!canEdit) {
      return;
    }

    const now = new Date().toISOString();
    const draftCount = docs.filter((doc) => doc.id.startsWith("draft-")).length;
    const newDoc = {
      id: `draft-${draftCount + 1}`,
      folderId,
      title: "새 기록",
      content: "새 기록\n\n- 작성일:\n- 관련 인물:\n- 확인 상태:\n\n본문을 입력하세요.",
      updatedAt: now,
    } satisfies ArchiveDoc;
    const nextDocs = [newDoc, ...docs];
    setDocs(nextDocs);
    setActiveDocId(newDoc.id);
    setDirty(true);
  }

  function insertSnippet(snippet: string) {
    if (!activeDoc || !canEdit) {
      return;
    }

    const editor = editorRef.current;
    const start = editor?.selectionStart ?? activeDoc.content.length;
    const end = editor?.selectionEnd ?? start;
    const nextContent =
      activeDoc.content.slice(0, start) +
      snippet +
      activeDoc.content.slice(end);
    updateActiveDoc({ content: nextContent });
    window.requestAnimationFrame(() => {
      editor?.focus();
      editor?.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  }

  function downloadActiveDoc() {
    if (!activeDoc) {
      return;
    }

    const blob = new Blob([activeDoc.content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeDoc.title.replace(/[\\/:*?"<>|]/g, "_")}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!documentText) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white">
        <ArchiveHeader levelLabel={level?.label ?? `L${user.level}`} />
        <section className="px-4 py-8 md:px-8">
          <div className="max-w-3xl border border-white/10 bg-white/[0.04] p-8">
            <div className="flex h-12 w-12 items-center justify-center bg-white/10">
              <Lock size={22} />
            </div>
            <h1 className="mt-5 text-3xl font-black">원문 편집 권한 없음</h1>
            <p className="mt-4 text-sm leading-7 text-white/65">
              현재 계정은 아카이브 구조 일부만 확인할 수 있습니다. 문서 편집
              워크스페이스는 L5 Root Archivist와 `archive:source` 스코프가
              동시에 있어야 열립니다.
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="grid-field-light min-h-screen bg-[#f3f5f8] text-zinc-950">
      <ArchiveHeader levelLabel={level?.label ?? `L${user.level}`} />

      <div className="grid min-h-[calc(100vh-64px)] lg:grid-cols-[310px_1fr]">
        <aside className="border-r border-zinc-200 bg-white/96 backdrop-blur">
          <div className="border-b border-zinc-200 p-4">
            <div className="brand-display flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.22em] text-zinc-500">
              <KeyRound size={15} />
              Confidential tree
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
          </div>

          <div className="max-h-[calc(100vh-165px)] overflow-auto p-3 thin-scrollbar">
            {folders.map((folder) => {
              const isOpen = openFolderIds.includes(folder.id);
              const folderDocs = filteredDocs.filter(
                (doc) => doc.folderId === folder.id,
              );

              return (
                <div key={folder.id} className="mb-2">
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
                            onClick={() => setActiveDocId(doc.id)}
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
                <div
                  key={policy.id}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="truncate text-zinc-600">{policy.label}</span>
                  <span
                    className={`ml-2 shrink-0 px-1.5 py-0.5 font-black ${
                      policy.granted
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-zinc-100 text-zinc-400"
                    }`}
                  >
                    L{policy.minLevel}
                  </span>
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
                  onClick={() => insertSnippet("\n# 새 제목\n")}
                  disabled={!canEdit}
                  className="tool-button"
                  title="제목 삽입"
                >
                  <Heading1 size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("**굵게**")}
                  disabled={!canEdit}
                  className="tool-button"
                  title="굵게 표시 마크다운 삽입"
                >
                  <Bold size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("*기울임*")}
                  disabled={!canEdit}
                  className="tool-button"
                  title="기울임 표시 마크다운 삽입"
                >
                  <Italic size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet("\n- 확인 필요: ")}
                  disabled={!canEdit}
                  className="tool-button"
                  title="체크 항목 삽입"
                >
                  <Plus size={16} />
                </button>
                <div className="mx-1 h-6 w-px bg-zinc-200" />
                <button
                  type="button"
                  onClick={() => saveDocs()}
                  disabled={!canEdit}
                  className="tool-button"
                  title="로컬 저장"
                >
                  <Save size={16} />
                </button>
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
                <span>{dirty ? "저장되지 않은 변경 있음" : "변경 없음"}</span>
                {lastSavedAt ? <span>저장 {formatSavedAt(lastSavedAt)}</span> : null}
              </div>
            </div>
          </div>

          <div className="px-4 py-6 md:px-8">
            {activeDoc ? (
              <div className="mx-auto max-w-5xl">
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
                  <div className="text-sm text-zinc-500">
                    {activeDoc.content.length.toLocaleString("ko-KR")}자
                  </div>
                </div>

                <div className="min-h-[820px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
                  <textarea
                    ref={editorRef}
                    value={activeDoc.content}
                    onChange={(event) =>
                      updateActiveDoc({ content: event.target.value })
                    }
                    readOnly={!canEdit}
                    spellCheck={false}
                    className="min-h-[820px] w-full resize-none bg-white px-8 py-10 font-mono text-[15px] leading-8 text-zinc-900 outline-none md:px-14"
                  />
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl border border-zinc-200 bg-white p-8">
                <h2 className="text-2xl font-black">문서 없음</h2>
                <p className="mt-3 text-sm text-zinc-500">
                  선택 가능한 문서가 없습니다.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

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
      `}</style>
    </main>
  );
}

function ArchiveHeader({ levelLabel }: { levelLabel: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-zinc-950 text-white">
      <div className="brand-gradient h-1 w-full" />
      <div className="flex h-16 items-center justify-between px-4 md:px-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/70 transition hover:bg-white hover:text-zinc-950"
            aria-label="인트라넷으로 돌아가기"
          >
            <ArrowLeft size={18} />
          </Link>
          <BrandMark compact dark className="hidden sm:flex" />
          <div>
            <div className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
              Archive Workspace
            </div>
            <div className="text-sm font-semibold text-white/65">
              Docs-like confidential editor
            </div>
          </div>
        </div>
        <div className="brand-display hidden items-center gap-2 border border-white/15 px-3 py-2 text-[11px] font-black uppercase tracking-[0.16em] text-white/70 md:flex">
          <ShieldCheck size={15} />
          {levelLabel}
        </div>
      </div>
    </header>
  );
}
