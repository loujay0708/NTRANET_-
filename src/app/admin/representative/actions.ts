"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import {
  decideArchiveAccessRequest,
  recordArchiveAuditEvent,
} from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { transferRepresentativeAuthority } from "@/lib/representative-store";
import { clearSession, getSession } from "@/lib/session";

export async function decideArchiveAccessRequestAction(formData: FormData) {
  const user = await getSession();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    redirect("/login");
  }

  const requestId = String(formData.get("requestId") ?? "");
  const decision = String(formData.get("decision") ?? "");

  if (!requestId || (decision !== "approved" && decision !== "denied")) {
    return;
  }

  await decideArchiveAccessRequest(
    requestId,
    decision,
    user,
    await getRequestAuditContext(),
  );
  revalidatePath("/admin/representative");
  revalidatePath("/admin/archive-audit");
  revalidatePath("/archive");
}

export async function transferRepresentativeAuthorityAction(formData: FormData) {
  const user = await getSession();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    redirect("/login");
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const confirm = String(formData.get("confirm") ?? "").trim();

  if (!name || !email || confirm !== "TRANSFER") {
    return;
  }

  const context = await getRequestAuditContext();
  const authority = await transferRepresentativeAuthority({
    name,
    email,
    actor: user,
    context,
  });

  await recordArchiveAuditEvent({
    eventType: "representative.authority.transferred",
    actor: user,
    context,
    metadata: {
      nextRepresentativeName: authority.name,
      nextRepresentativeEmail: authority.email,
    },
  });
  revalidatePath("/admin/representative");
  revalidatePath("/admin/archive-audit");
  revalidatePath("/");
  await clearSession();
  redirect("/login");
}
