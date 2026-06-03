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
import { findUserByEmail } from "@/lib/users";

export async function decideArchiveAccessRequestAction(formData: FormData) {
  const user = await getSession();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    redirect("/login?error=admin-required");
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
    redirect("/login?error=admin-required");
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const confirm = String(formData.get("confirm") ?? "").trim();

  if (!name || !email || confirm !== "TRANSFER") {
    redirect("/admin/representative?transfer=invalid-confirmation");
  }

  const context = await getRequestAuditContext();
  const nextRepresentative = await findUserByEmail(email);

  if (!nextRepresentative) {
    await recordArchiveAuditEvent({
      eventType: "representative.authority.transfer_blocked",
      actor: user,
      context,
      metadata: {
        reason: "missing-login-account",
        attemptedRepresentativeName: name,
        attemptedRepresentativeEmail: email,
      },
    });
    redirect("/admin/representative?transfer=missing-account");
  }

  const authority = await transferRepresentativeAuthority({
    name: nextRepresentative.name || name,
    email: nextRepresentative.email,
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
  redirect("/login?error=admin-required");
}
