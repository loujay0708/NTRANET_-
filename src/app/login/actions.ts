"use server";

import { redirect } from "next/navigation";
import { authenticateUser } from "@/lib/users";
import { clearSession, setSession } from "@/lib/session";

export type LoginState = {
  error?: string;
};

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const user = await authenticateUser(email, password);

  if (!user) {
    return { error: "계정 또는 접근 키가 올바르지 않습니다." };
  }

  await setSession(user);
  redirect("/");
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}
