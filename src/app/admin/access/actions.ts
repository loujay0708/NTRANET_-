"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AccessLevel } from "@/lib/access-policy";
import { hasScope } from "@/lib/access-policy";
import { getSession } from "@/lib/session";
import { updateStudentAccess } from "@/lib/auth-store";

export async function updateStudentAccessAction(formData: FormData) {
  const session = await getSession();

  if (!hasScope(session, "admin:manage")) {
    redirect("/login");
  }

  const subjectId = String(formData.get("subjectId") ?? "");
  const assignedEmail = String(formData.get("assignedEmail") ?? "").trim();
  const level = Number(formData.get("level") ?? 1) as AccessLevel;
  const status = String(formData.get("status") ?? "active") as
    | "active"
    | "leave"
    | "suspended";

  if (!subjectId || ![0, 1, 2, 3, 4, 5].includes(level)) {
    return;
  }

  await updateStudentAccess(subjectId, {
    assignedEmail: assignedEmail || null,
    level,
    status,
  });
  revalidatePath("/admin/access");
}
