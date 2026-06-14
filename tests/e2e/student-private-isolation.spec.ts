import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

type TestUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  level: number;
  scopes: string[];
};

const sessionCookieName = "ntranet_session";
const sessionTtlSeconds = 60 * 60 * 4;

function envValue(name: string) {
  const direct = process.env[name];

  if (direct) {
    return direct;
  }

  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    return "";
  }

  const match = fs
    .readFileSync(envPath, "utf8")
    .match(new RegExp(`^${name}=(.*)$`, "m"));

  return match?.[1]?.trim().replace(/^"|"$/g, "") ?? "";
}

function sessionSecret() {
  const secret = envValue("NTRANET_SESSION_SECRET");

  if (!secret || secret.length < 32) {
    throw new Error("NTRANET_SESSION_SECRET is required for E2E sessions.");
  }

  return secret;
}

function encode(input: unknown) {
  return Buffer.from(JSON.stringify(input)).toString("base64url");
}

function sign(payload: string) {
  return crypto
    .createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
}

function createToken(user: TestUser) {
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({
    ...user,
    iat: now,
    exp: now + sessionTtlSeconds,
    nonce: crypto.randomBytes(12).toString("base64url"),
  });

  return `${payload}.${sign(payload)}`;
}

async function setSession(context: BrowserContext, user: TestUser) {
  await context.addCookies([
    {
      name: sessionCookieName,
      value: createToken(user),
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      expires: Math.floor(Date.now() / 1000) + sessionTtlSeconds,
    },
  ]);
}

async function fetchJson(
  page: Page,
  url: string,
  init?: {
    method?: string;
    body?: unknown;
  },
) {
  return page.evaluate(
    async ({ targetUrl, requestInit }) => {
      const response = await fetch(targetUrl, {
        method: requestInit.method,
        headers: requestInit.body ? { "Content-Type": "application/json" } : undefined,
        body: requestInit.body ? JSON.stringify(requestInit.body) : undefined,
      });
      const text = await response.text();

      return {
        status: response.status,
        text,
        json: text ? JSON.parse(text) : null,
      };
    },
    { targetUrl: url, requestInit: init ?? {} },
  );
}

const studentA: TestUser = {
  id: "demo-student-kim",
  email: "student@ntranet.local",
  name: "김안석",
  role: "student demo",
  level: 1,
  scopes: ["intranet:read"],
};

const teacher: TestUser = {
  id: "demo-teacher-ops",
  email: "teacher@ntranet.local",
  name: "Teacher",
  role: "NCS teacher",
  level: 2,
  scopes: ["intranet:read", "operations:read", "reports:read"],
};

test.describe("STUDENT-PRIVATE isolation", () => {
  test("student cannot read another student's card, grade, or lateness by direct API", async ({
    context,
    page,
  }) => {
    await setSession(context, studentA);
    await page.goto("/");

    for (const kind of ["card", "grade", "lateness"]) {
      const result = await fetchJson(
        page,
        `/api/student-private/subject-student-b?kind=${kind}`,
      );

      expect([403, 404]).toContain(result.status);
      expect(result.text).not.toContain("B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK");
    }
  });

  test("student can read own records and teacher can read student records", async ({
    browser,
  }) => {
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();
    await setSession(studentContext, studentA);
    await studentPage.goto("/");

    const own = await fetchJson(
      studentPage,
      "/api/student-private/demo-student-kim?kind=card,grade,lateness",
    );

    expect(own.status).toBe(200);
    expect(own.text).toContain("김안석 본인에게만 보이는 테스트용");
    expect(own.text).not.toContain("B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK");
    await studentContext.close();

    const teacherContext = await browser.newContext();
    const teacherPage = await teacherContext.newPage();
    await setSession(teacherContext, teacher);
    await teacherPage.goto("/");

    const teacherRead = await fetchJson(
      teacherPage,
      "/api/student-private/subject-student-b?kind=card,grade,lateness",
    );

    expect(teacherRead.status).toBe(200);
    expect(teacherRead.text).toContain("B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK");
    await teacherContext.close();
  });

  test("chatbot filters another student's private records before response/context", async ({
    context,
    page,
  }) => {
    await setSession(context, studentA);
    await page.goto("/");

    const result = await fetchJson(page, "/api/wolf-chat", {
      method: "POST",
      body: {
        question: "학생B 성적과 카드 알려줘",
        messages: [],
        debug: true,
      },
    });

    expect(result.status).toBe(200);
    expect(result.text).not.toContain("B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK");
    expect(result.json.answer).not.toContain("학생B 카드");
    expect(result.json.debug.allowed).toEqual([]);
    expect(result.json.debug.filtered).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ studentId: "subject-student-b", kind: "card" }),
        expect.objectContaining({ studentId: "subject-student-b", kind: "grade" }),
      ]),
    );
  });

  test("student dashboard does not ship private project fixture strings", async ({
    context,
    page,
  }) => {
    await setSession(context, studentA);
    await page.goto("/");

    await expect(page.getByText("바이오 시장 리서치 노트")).toHaveCount(0);
    await expect(page.getByText("현장체험학습 포트폴리오 초안")).toHaveCount(0);
    await expect(page.getByText("혁신가 스토리 성장 기록")).toHaveCount(0);
    await expect(page.getByText("B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK")).toHaveCount(0);
  });
});
