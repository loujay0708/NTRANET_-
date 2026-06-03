"use server";

import { revalidatePath } from "next/cache";
import { hasScope } from "@/lib/access-policy";
import { isRepresentativeRoot } from "@/lib/admin-policy";
import { sanitizeArchiveHtml } from "@/lib/archive-html-safety";
import {
  hasApprovedArchiveAccess,
  revertArchiveRevision,
  saveArchiveRevision,
} from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

type SaveArchiveRevisionActionInput = {
  documentId: string;
  folderId: string;
  title: string;
  content: string;
};

function assertEditor(
  user: Awaited<ReturnType<typeof getSession>>,
): asserts user is NonNullable<Awaited<ReturnType<typeof getSession>>> {
  if (
    !user ||
    !hasScope(user, "archive:source") ||
    !hasScope(user, "archive:edit")
  ) {
    throw new Error("아카이브 문서 수정 권한이 없습니다.");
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
    throw new Error("대표 승인 전에는 이 문서를 수정할 수 없습니다.");
  }
}

function validateSaveInput(input: SaveArchiveRevisionActionInput) {
  if (!input.documentId || !input.folderId) {
    throw new Error("문서 식별자가 누락되었습니다.");
  }

  if (!input.title.trim()) {
    throw new Error("문서 제목이 필요합니다.");
  }

  if (!input.content.trim()) {
    throw new Error("빈 문서는 저장할 수 없습니다.");
  }
}

export async function saveArchiveRevisionAction(
  input: SaveArchiveRevisionActionInput,
) {
  const user = await getSession();
  assertEditor(user);
  validateSaveInput(input);
  await assertDocumentApproval(user, input.documentId);
  const sanitizedInput = {
    ...input,
    content: sanitizeArchiveHtml(input.content),
  };
  validateSaveInput(sanitizedInput);

  const revision = await saveArchiveRevision(
    sanitizedInput,
    user,
    await getRequestAuditContext(),
  );
  revalidatePath("/archive");
  revalidatePath("/admin/archive-audit");
  return revision;
}

export async function revertArchiveRevisionAction(
  documentId: string,
  revisionId: string,
) {
  const user = await getSession();
  assertEditor(user);
  await assertDocumentApproval(user, documentId);

  const revision = await revertArchiveRevision(
    documentId,
    revisionId,
    user,
    await getRequestAuditContext(),
  );
  revalidatePath("/archive");
  revalidatePath("/admin/archive-audit");
  return revision;
}
