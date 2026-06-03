"use server";

import { headers } from "next/headers";
import { hashPassword } from "@/lib/crypto";
import { sendVerificationEmail } from "@/lib/email";
import {
  createEmailVerification,
  findStudentAccessByName,
} from "@/lib/auth-store";

export type SignupState = {
  error?: string;
  message?: string;
  verifyUrl?: string;
};

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

async function getBaseUrl() {
  if (process.env.NTRANET_PUBLIC_URL) {
    return process.env.NTRANET_PUBLIC_URL.replace(/\/$/, "");
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";

  return host ? `${protocol}://${host}` : "http://localhost:3456";
}

export async function signupAction(
  _previousState: SignupState,
  formData: FormData,
) {
  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const primaryEmailConfirmed =
    String(formData.get("primaryEmailConfirmed") ?? "") === "yes";
  const student = await findStudentAccessByName(name);

  if (!name || !email || !password || !confirmPassword) {
    return { error: "필수 항목을 모두 입력해 주세요." };
  }

  if (!primaryEmailConfirmed) {
    return {
      error:
        "대표 이메일 확인에 동의해야 가입할 수 있습니다. 한 계정에는 하나의 접근 이메일만 연결됩니다.",
    };
  }

  if (!email.includes("@") || email.length < 6) {
    return { error: "사용 가능한 이메일 형식이 아닙니다." };
  }

  if (password.length < 8) {
    return { error: "접근 키는 8자 이상으로 설정해 주세요." };
  }

  if (password !== confirmPassword) {
    return { error: "접근 키 확인 값이 일치하지 않습니다." };
  }

  if (!student) {
    return { error: "현재 접근 허용 명단에 있는 학생만 가입할 수 있습니다." };
  }

  if (student.status !== "active") {
    return { error: "휴학 또는 비활성 상태 계정은 별도 승인 후 가입할 수 있습니다." };
  }

  try {
    const { token } = await createEmailVerification(
      student,
      email,
      hashPassword(password),
    );
    const verifyUrl = `${await getBaseUrl()}/verify-email?token=${token}`;
    const result = await sendVerificationEmail({
      to: email,
      name: student.name,
      verifyUrl,
    });

    if (!result.delivered) {
      return {
        message:
          "메일 발송 설정이 없어 수동 인증 링크를 생성했습니다. 아래 링크로 계정을 활성화하세요.",
        verifyUrl: result.manualVerifyUrl,
      };
    }

    return { message: "인증 메일을 보냈습니다. 메일의 링크를 눌러 계정을 활성화하세요." };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "회원가입 요청 처리 중 오류가 발생했습니다.",
    };
  }
}
