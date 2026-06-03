"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canInspectArchiveAudit } from "@/lib/admin-policy";
import { revertArchiveRevision } from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

export async function revertRevisionFromAuditAction(formData: FormData) {
  const user = await getSession();

  if (!user || !(await canInspectArchiveAudit(user))) {
    redirect("/login?error=admin-required");
  }

  const documentId = String(formData.get("documentId") ?? "");
  const revisionId = String(formData.get("revisionId") ?? "");

  if (!documentId || !revisionId) {
    return;
  }

  await revertArchiveRevision(
    documentId,
    revisionId,
    user,
    await getRequestAuditContext(),
  );
  revalidatePath("/archive");
  revalidatePath("/admin/archive-audit");
}
