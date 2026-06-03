"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AccessLevel } from "@/lib/access-policy";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { getSession } from "@/lib/session";
import { updateStudentAccess, updateTeacherAccess } from "@/lib/auth-store";

export async function updateStudentAccessAction(formData: FormData) {
  const session = await getSession();

  if (!(await canUseRepresentativeConsole(session))) {
    redirect("/login?error=admin-required");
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

export async function updateTeacherAccessAction(formData: FormData) {
  const session = await getSession();

  if (!(await canUseRepresentativeConsole(session))) {
    redirect("/login?error=admin-required");
  }

  const teacherId = String(formData.get("teacherId") ?? "");
  const assignedEmail = String(formData.get("assignedEmail") ?? "").trim();
  const status = String(formData.get("status") ?? "active") as
    | "active"
    | "leave"
    | "suspended";

  if (!teacherId) {
    return;
  }

  await updateTeacherAccess(teacherId, {
    assignedEmail: assignedEmail || null,
    status,
  });
  revalidatePath("/admin/access");
}
