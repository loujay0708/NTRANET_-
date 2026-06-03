"use server";

import { redirect } from "next/navigation";
import { authenticateUser } from "@/lib/users";
import { clearSession, setSession } from "@/lib/session";

export type LoginState = {
  error?: string;
};

function isTeacherLike(user: NonNullable<Awaited<ReturnType<typeof authenticateUser>>>) {
  return (
    user.level >= 2 ||
    /teacher|faculty|admin|ops|교사|선생/i.test(user.role)
  );
}

function isRootLike(user: NonNullable<Awaited<ReturnType<typeof authenticateUser>>>) {
  return user.role === "Representative root admin" && user.scopes.includes("admin:manage");
}

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const loginAudience = String(formData.get("loginAudience") ?? "student");
  const user = await authenticateUser(email, password);

  if (!user) {
    return { error: "계정 또는 접근 키가 올바르지 않습니다." };
  }

  const teacherAccount = isTeacherLike(user);
  const rootAccount = isRootLike(user);

  if (loginAudience === "teacher" && !teacherAccount && !rootAccount) {
    return { error: "교사 로그인은 운영 권한이 있는 계정만 사용할 수 있습니다." };
  }

  if (loginAudience === "student" && teacherAccount && !rootAccount) {
    return { error: "이 계정은 교사용 계정입니다. 교사 로그인을 선택해주세요." };
  }

  await setSession(user);
  if (rootAccount) {
    redirect("/admin/representative");
  }
  redirect("/");
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}
