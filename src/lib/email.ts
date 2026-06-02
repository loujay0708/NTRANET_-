import "server-only";

import fs from "fs/promises";
import os from "os";
import path from "path";

type SendVerificationEmailInput = {
  to: string;
  name: string;
  verifyUrl: string;
};

type SendVerificationEmailResult =
  | { delivered: true }
  | {
      delivered: false;
      manualVerifyUrl: string;
      localFallbackPath?: string;
      reason: "missing-resend-config";
    };

export async function sendVerificationEmail({
  to,
  name,
  verifyUrl,
}: SendVerificationEmailInput): Promise<SendVerificationEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NTRANET_MAIL_FROM;

  if (!apiKey || !from) {
    let localFallbackPath: string | undefined;

    if (
      process.env.NODE_ENV !== "production" ||
      process.env.NTRANET_EPHEMERAL_STORE === "1"
    ) {
      localFallbackPath = path.join(
        process.env.NODE_ENV === "production"
          ? path.join(os.tmpdir(), "ntranet-vault")
          : path.join(process.cwd(), ".ntranet-vault"),
        "last-verification-link.txt",
      );
      await fs.mkdir(path.dirname(localFallbackPath), { recursive: true });
      await fs.writeFile(
        localFallbackPath,
        [`to=${to}`, `name=${name}`, `verifyUrl=${verifyUrl}`].join("\n"),
      );
    }

    return {
      delivered: false,
      manualVerifyUrl: verifyUrl,
      localFallbackPath,
      reason: "missing-resend-config",
    };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: "NTRANET 이메일 인증",
      html: `
        <div style="font-family:Arial,sans-serif;background:#f4f6fa;padding:32px">
          <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #dfe5ef;padding:28px">
            <div style="height:4px;width:96px;background:linear-gradient(90deg,#85E4FF,#D6589F);margin-bottom:24px"></div>
            <h1 style="margin:0 0 16px;font-size:24px;color:#111217">NTRANET 이메일 인증</h1>
            <p style="color:#495060;line-height:1.7">${name}님의 접근 이메일을 인증합니다.</p>
            <p style="color:#495060;line-height:1.7">아래 버튼을 눌러 계정을 활성화하세요. 이 링크는 30분 동안 유효합니다.</p>
            <p style="margin:28px 0">
              <a href="${verifyUrl}" style="display:inline-block;background:#08090d;color:#fff;text-decoration:none;padding:14px 20px;font-weight:700">이메일 인증</a>
            </p>
            <p style="font-size:12px;color:#667085;word-break:break-all">${verifyUrl}</p>
          </div>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    throw new Error(`Verification email failed: ${response.status}`);
  }

  return { delivered: true };
}
