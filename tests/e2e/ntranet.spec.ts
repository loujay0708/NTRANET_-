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
const baseURL = "http://127.0.0.1:3456";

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

function readArchiveAuditEvents() {
  const storePath = path.join(process.cwd(), ".ntranet-vault", "archive-store.json");

  if (!fs.existsSync(storePath)) {
    return [] as {
      eventType?: string;
      metadata?: Record<string, unknown>;
    }[];
  }

  const store = JSON.parse(fs.readFileSync(storePath, "utf8")) as {
    events?: {
      eventType?: string;
      metadata?: Record<string, unknown>;
    }[];
  };

  return store.events ?? [];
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

const studentUser: TestUser = {
  id: "demo-student-kim",
  email: "student@ntranet.local",
  name: "김안석",
  role: "student demo",
  level: 1,
  scopes: ["intranet:read"],
};

const teacherUser: TestUser = {
  id: "demo-teacher-ops",
  email: "teacher@ntranet.local",
  name: "Teacher",
  role: "NCS teacher",
  level: 0,
  scopes: ["intranet:read", "operations:read", "reports:read"],
};

const rootAdminUser: TestUser = {
  id: "representative-root-admin",
  email: "anseokkim@gmail.com",
  name: "김안석",
  role: "Representative root admin",
  level: 5,
  scopes: [
    "intranet:read",
    "archive:read",
    "archive:write",
    "admin:manage",
    "audit:read",
    "operations:read",
    "reports:read",
  ],
};

const forgedAdminUser: TestUser = {
  id: "forged-admin-session",
  email: "not-root@ntranet.local",
  name: "Not Root",
  role: "Representative root admin",
  level: 5,
  scopes: [
    "intranet:read",
    "archive:read",
    "archive:source",
    "archive:edit",
    "audit:read",
    "admin:manage",
  ],
};

const gateRateLimitUser: TestUser = {
  id: "gate-rate-limit-user",
  email: "gate-rate-limit@ntranet.local",
  name: "Gate Tester",
  role: "student test",
  level: 1,
  scopes: ["intranet:read"],
};

const masterclassEditorUser: TestUser = {
  id: "student-anga-masterclass-editor",
  email: "angabeom@ntranet.local",
  name: "안가범",
  role: "student masterclass verifier",
  level: 1,
  scopes: ["intranet:read"],
};

function desktopNav(page: Page) {
  return page.getByRole("navigation", { name: "데스크톱 인트라넷 메뉴" });
}

async function waitForIntranetReady(page: Page) {
  await page.waitForFunction(
    () => document.documentElement.dataset.ntranetReady === "true",
    undefined,
    { timeout: 10_000 },
  );
}

async function openIntranetView(page: Page, label: string | RegExp) {
  const nav = desktopNav(page);
  const button = nav.getByRole("button", { name: label });
  await expect(button).toHaveCount(1);
  await button.click();
  await expect(button).toHaveAttribute("aria-current", "page");
}

test.describe("NTRANET access control", () => {
  test("anonymous users are sent to login for protected routes", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);

    for (const route of [
      "/admin/representative",
      "/admin/access",
      "/admin/archive-audit",
      "/admin/system",
    ]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?error=admin-required$/);
    }

    await page.goto("/archive");
    await expect(page).toHaveURL(/\/login\?error=archive-gate$/);

    const nestedArchivePath = `/archive/e2e-${crypto.randomBytes(5).toString("hex")}`;
    await page.goto(nestedArchivePath);
    await expect(page).toHaveURL(/\/login\?error=archive-gate$/);
    await expect
      .poll(() =>
        readArchiveAuditEvents().some(
          (event) =>
            event.eventType === "archive.access.denied.anonymous-unknown-path" &&
            event.metadata?.requestedPath === nestedArchivePath,
        ),
      )
      .toBe(true);
  });

  test("root admin never falls through to the regular intranet", async ({
    context,
    page,
  }) => {
    await setSession(context, rootAdminUser);

    await page.goto("/");
    await expect(page).toHaveURL(/\/admin\/representative$/);

    await page.goto("/admin/access");
    const adminNav = page.getByRole("navigation", { name: "Admin navigation" });
    await expect(adminNav.getByRole("link")).toHaveCount(5);
    await expect(adminNav.getByRole("link", { name: "Console" })).toHaveCount(1);
    await expect(adminNav.getByRole("link", { name: "Archive" })).toHaveCount(1);
    await expect(adminNav.getByRole("link", { name: "Audit" })).toHaveCount(1);
    await expect(adminNav.getByRole("link", { name: "Access" })).toHaveCount(1);
    await expect(adminNav.getByRole("link", { name: "System" })).toHaveCount(1);
    await expect(adminNav.getByRole("button", { name: "Logout" })).toBeVisible();

    await adminNav.getByRole("link", { name: "Archive" }).click();
    await expect(page).toHaveURL(/\/archive/);
    await expect(page).not.toHaveURL(/\/$/);
    await expect(page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link")).toHaveCount(5);
    await expect(page.getByRole("link", { name: /관리자 콘솔로 돌아가기/ })).toBeVisible();
  });

  test("representative activity table keeps one latest row per person", async ({
    browser,
  }) => {
    const studentContext = await browser.newContext();
    await setSession(studentContext, studentUser);
    const studentPage = await studentContext.newPage();
    await studentPage.goto(`${baseURL}/`);
    await studentPage.waitForLoadState("load");
    await studentContext.close();

    const adminContext = await browser.newContext();
    await setSession(adminContext, rootAdminUser);
    const page = await adminContext.newPage();
    await page.goto(`${baseURL}/admin/representative`);
    await page.waitForLoadState("load");

    const activitySection = page.locator(
      'xpath=//h2[normalize-space()="실시간 활성 상태"]/ancestor::section[1]',
    );
    const kimRows = activitySection.locator("tbody tr", { hasText: "김안석" });

    await expect(kimRows).toHaveCount(1);
    await expect(kimRows).toContainText("anseokkim@gmail.com");

    await adminContext.close();
  });

  test("admin scope without representative authority cannot open access control", async ({
    context,
    page,
  }) => {
    await setSession(context, forgedAdminUser);
    await page.goto("/admin/access");
    await expect(page).toHaveURL(/\/login\?error=admin-required$/);
    await expect(page.getByText(/대표 관리자 권한이 필요한 화면/)).toBeVisible();

    const entryTarget = await context.request.get(
      `${baseURL}/api/archive/entry-target`,
    );
    expect(entryTarget.status()).toBe(403);
  });

  test("teacher access list stays separate from student access", async ({
    context,
    page,
  }) => {
    await setSession(context, rootAdminUser);
    await page.goto("/admin/access?mode=teachers");

    await expect(page.getByRole("link", { name: /교사 접근/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByText("김영록")).toBeVisible();
    await expect(page.getByText("Mohammed Iqbal Khazi")).toBeVisible();
    await expect(page.getByText("L0")).not.toHaveCount(0);
  });

  test("masterclass cardnews generation API is not publicly callable", async ({
    context,
  }) => {
    const anonymous = await context.request.post(
      `${baseURL}/api/masterclass/cardnews/generate`,
      { data: {} },
    );
    expect(anonymous.status()).toBe(401);

    await setSession(context, studentUser);
    const student = await context.request.post(
      `${baseURL}/api/masterclass/cardnews/generate`,
      { data: {} },
    );
    expect(student.status()).toBe(403);

    await context.clearCookies();
    await setSession(context, teacherUser);
    const teacher = await context.request.post(
      `${baseURL}/api/masterclass/cardnews/generate`,
      { data: {} },
    );
    expect(teacher.status()).toBe(400);
  });

  test("root admin can sign out from the admin topbar", async ({
    context,
    page,
  }) => {
    await setSession(context, rootAdminUser);

    await page.goto("/admin/access");
    await page
      .getByRole("navigation", { name: "Admin navigation" })
      .getByRole("button", { name: "Logout" })
      .click();

    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("archive gate", () => {
  test("student cannot browse archive by URL until the gate is opened", async ({
    context,
    page,
  }) => {
    await setSession(context, studentUser);
    await page.goto("/archive");
    await expect(page).toHaveURL(/\/login\?error=archive-gate$/);
    await expect(page.getByText(/아카이브 접근은 별도 인증/)).toBeVisible();
  });

  test("Korean and keyboard-layout passphrases are accepted", async ({
    context,
  }) => {
    for (const passphrase of ["혁신하고싶다", " gurTlsgkrhtlvek ", "GURTLSGKRHTLVEK"]) {
      await context.clearCookies();
      await setSession(context, studentUser);
      const response = await context.request.post(`${baseURL}/api/archive/gate`, {
        data: { passphrase },
        headers: {
          Origin: baseURL,
          "Content-Type": "application/json",
        },
      });

      expect(response.status(), passphrase).toBe(200);
      await expect(response).toBeOK();
      await expect(await response.json()).toEqual({ ok: true });
    }
  });

  test("repeated invalid passphrases lock the archive gate", async ({
    context,
  }) => {
    const nonce = crypto.randomBytes(6).toString("hex");
    const rateLimitUser = {
      ...gateRateLimitUser,
      id: `${gateRateLimitUser.id}-${nonce}`,
      email: `gate-rate-limit-${nonce}@ntranet.local`,
    };

    await context.clearCookies();
    await setSession(context, rateLimitUser);

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await context.request.post(`${baseURL}/api/archive/gate`, {
        data: { passphrase: `wrong-${attempt}` },
        headers: {
          Origin: baseURL,
          "Content-Type": "application/json",
        },
      });

      expect(response.status(), `attempt ${attempt}`).toBe(403);
      const body = (await response.json()) as { remainingAttempts?: number };
      expect(body.remainingAttempts).toBe(5 - attempt);
    }

    const locked = await context.request.post(`${baseURL}/api/archive/gate`, {
      data: { passphrase: "wrong-5" },
      headers: {
        Origin: baseURL,
        "Content-Type": "application/json",
      },
    });
    expect(locked.status()).toBe(429);
    expect(Number(locked.headers()["retry-after"])).toBeGreaterThan(0);

    const validWhileLocked = await context.request.post(
      `${baseURL}/api/archive/gate`,
      {
        data: { passphrase: "혁신하고싶다" },
        headers: {
          Origin: baseURL,
          "Content-Type": "application/json",
        },
      },
    );
    expect(validWhileLocked.status()).toBe(429);
  });

  test("source document sections stay in their semantic archive folders", async ({
    context,
    page,
  }) => {
    await setSession(context, rootAdminUser);
    await page.goto("/archive?from=admin");
    await expect(page.getByText("Confidential tree")).toBeVisible();

    const operationsFolder = page.getByTestId("archive-folder-operations");
    const peopleFolder = page.getByTestId("archive-folder-people");
    const electionFolder = page.getByTestId("archive-folder-election");

    await expect(operationsFolder.getByText(/재정·운영 구조 추정/)).toBeVisible();
    await expect(peopleFolder.getByText(/재정·운영 구조 추정/)).toHaveCount(0);
    await expect(operationsFolder.getByText(/사건 및 사안들/)).toBeVisible();
    await expect(peopleFolder.getByText(/사건 및 사안들/)).toHaveCount(0);
    await expect(operationsFolder.getByText(/시나리오 분석/)).toBeVisible();
    await expect(electionFolder.getByText(/시나리오 분석/)).toHaveCount(0);
    await expect(electionFolder.getByText(/재투표 결과/)).toBeVisible();
    await expect(
      page.locator('[data-testid^="archive-doc-"]').filter({
        hasText: /&(?:mdash|ndash|middot|rarr|larr);?/i,
      }),
    ).toHaveCount(0);
    await expect(
      page.locator('[data-testid^="archive-doc-"]').filter({
        hasText: /Archive Note/i,
      }),
    ).toHaveCount(0);
  });

  test("root archive can switch the full workspace area to the Google Docs edit iframe", async ({
    context,
    page,
  }) => {
    await setSession(context, rootAdminUser);
    await page.goto("/archive?from=admin");
    await expect(page.getByText("Confidential tree")).toBeVisible();

    await page
      .getByRole("button", { name: "Google Docs 원문 편집기 열기" })
      .click();

    const frame = page.getByTitle("Google Docs 원문 편집기");
    await expect(page.getByTestId("archive-google-docs-frame")).toBeVisible();
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute(
      "src",
      /https:\/\/docs\.google\.com\/document\/d\/1PP57KtEJQCUatPNGnps-NtGWqwbOoGeL6oTCRzU6cvk\/edit/,
    );
    await expect(page.getByText("Confidential tree")).toHaveCount(0);
    await expect(page.getByTestId("archive-folder-operations")).toHaveCount(0);

    await page
      .getByRole("button", { name: "내부 아카이브 편집기로 돌아가기" })
      .click();

    await expect(page.getByText("Confidential tree")).toBeVisible();
  });
});

test.describe("student intranet workspace", () => {
  test.beforeEach(async ({ context, page }) => {
    await setSession(context, studentUser);
    await page.goto("/");
    await waitForIntranetReady(page);
    await expect(page.getByRole("heading", { name: /홈에서 확인할 공지와 과제/ })).toBeVisible();
  });

  test("student UI hides operations and resource management controls", async ({
    page,
  }) => {
    await expect(desktopNav(page).getByRole("button", { name: "운영" })).toHaveCount(0);

    await openIntranetView(page, "자료실");
    await expect(page.getByRole("button", { name: "자료 업로드" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "폴더 권한" })).toHaveCount(0);
    await expect(page.getByText(/자료 등록과 폴더 권한 관리는 교사 계정/)).toBeVisible();
  });

  test("home right column keeps long deadlines and full wolf panel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(800);

    const metrics = await page.evaluate(() => {
      const root = document.documentElement;
      const deadlinePanel = document.querySelector('[data-testid="home-deadline-panel"]');
      const systemPanel = document.querySelector('[data-testid="home-system-panel"]');
      const wolfBoundary = document.querySelector('[data-testid="wolf-boundary-panel"]');
      const wolf = document.querySelector('[data-testid="wolf-model-scene"]');

      function bottom(node: Element | null | undefined) {
        return node?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY;
      }

      function height(node: Element | null | undefined) {
        return node?.getBoundingClientRect().height ?? 0;
      }

      return {
        clientHeight: root.clientHeight,
        scrollHeight: root.scrollHeight,
        deadlineHeight: height(deadlinePanel),
        deadlineItemCount: deadlinePanel?.querySelectorAll("button").length ?? 0,
        systemBottom: bottom(systemPanel),
        systemHeight: height(systemPanel),
        wolfBoundaryTop: wolfBoundary?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
        wolfBoundaryHeight: height(wolfBoundary),
        wolfHeight: height(wolf),
      };
    });

    expect(metrics.deadlineHeight).toBeGreaterThanOrEqual(330);
    expect(metrics.deadlineItemCount).toBeGreaterThanOrEqual(4);
    expect(metrics.systemHeight).toBeGreaterThanOrEqual(160);
    expect(metrics.wolfBoundaryTop).toBeGreaterThanOrEqual(metrics.systemBottom);
    expect(metrics.wolfBoundaryHeight).toBeGreaterThanOrEqual(240);
    expect(metrics.wolfHeight).toBeGreaterThan(120);
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(400);

    const bottomMetrics = await page.evaluate(() => {
      const footer = document.querySelector("footer");
      const wolfBoundary = document.querySelector('[data-testid="wolf-boundary-panel"]');

      return {
        footerTop: footer?.getBoundingClientRect().top ?? 0,
        wolfBoundaryBottom:
          wolfBoundary?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
      };
    });

    expect(bottomMetrics.wolfBoundaryBottom).toBeLessThanOrEqual(
      bottomMetrics.footerTop - 12,
    );

    await page.setViewportSize({ width: 1365, height: 768 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(800);

    const lowDesktopMetrics = await page.evaluate(() => {
      const root = document.documentElement;
      const deadlinePanel = document.querySelector('[data-testid="home-deadline-panel"]');
      const systemPanel = document.querySelector('[data-testid="home-system-panel"]');
      const wolfBoundary = document.querySelector('[data-testid="wolf-boundary-panel"]');
      const wolf = document.querySelector('[data-testid="wolf-model-scene"]');

      function bottom(node: Element | null | undefined) {
        return node?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY;
      }

      function height(node: Element | null | undefined) {
        return node?.getBoundingClientRect().height ?? 0;
      }

      return {
        clientHeight: root.clientHeight,
        scrollHeight: root.scrollHeight,
        deadlineHeight: height(deadlinePanel),
        systemBottom: bottom(systemPanel),
        systemHeight: height(systemPanel),
        wolfBoundaryTop: wolfBoundary?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
        wolfBoundaryHeight: height(wolfBoundary),
        wolfHeight: height(wolf),
      };
    });

    expect(lowDesktopMetrics.deadlineHeight).toBeGreaterThanOrEqual(330);
    expect(lowDesktopMetrics.systemHeight).toBeGreaterThanOrEqual(160);
    expect(lowDesktopMetrics.wolfBoundaryTop).toBeGreaterThanOrEqual(
      lowDesktopMetrics.systemBottom,
    );
    expect(lowDesktopMetrics.wolfBoundaryHeight).toBeGreaterThanOrEqual(240);
    expect(lowDesktopMetrics.wolfHeight).toBeGreaterThan(120);
    expect(lowDesktopMetrics.scrollHeight).toBeGreaterThan(lowDesktopMetrics.clientHeight);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(400);

    const lowBottomMetrics = await page.evaluate(() => {
      const footer = document.querySelector("footer");
      const wolfBoundary = document.querySelector('[data-testid="wolf-boundary-panel"]');

      return {
        footerTop: footer?.getBoundingClientRect().top ?? 0,
        wolfBoundaryBottom:
          wolfBoundary?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY,
      };
    });

    expect(lowBottomMetrics.wolfBoundaryBottom).toBeLessThanOrEqual(
      lowBottomMetrics.footerTop - 12,
    );

    await page.getByTestId("wolf-model-scene").click();
    await expect(page.getByTestId("wolf-assistant-panel")).toBeVisible();

    const lowDesktopAssistantMetrics = await page.evaluate(() => {
      const wolfBoundary = document.querySelector('[data-testid="wolf-boundary-panel"]');
      const wolf = document.querySelector('[data-testid="wolf-model-scene"]');

      function bottom(node: Element | null | undefined) {
        return node?.getBoundingClientRect().bottom ?? Number.POSITIVE_INFINITY;
      }

      function height(node: Element | null | undefined) {
        return node?.getBoundingClientRect().height ?? 0;
      }

      return {
        wolfBoundaryBottom: bottom(wolfBoundary),
        wolfBottom: bottom(wolf),
        wolfHeight: height(wolf),
      };
    });

    expect(lowDesktopAssistantMetrics.wolfBottom).toBeLessThanOrEqual(
      lowDesktopAssistantMetrics.wolfBoundaryBottom,
    );
    expect(lowDesktopAssistantMetrics.wolfHeight).toBeGreaterThan(120);
  });

  test("system check dot opens the archive gate after repeated clicks", async ({
    page,
  }) => {
    const trigger = page.getByRole("button", {
      name: "시스템 점검 상태 확인",
    });

    await expect(trigger).toBeVisible();
    for (let index = 0; index < 5; index += 1) {
      await trigger.click();
    }

    await expect(
      page.getByRole("heading", { name: "아카이브 접근 암호" }),
    ).toBeVisible({ timeout: 5_000 });
  });

  test("planner supports Excel-like select, merge, and double-click edit flow", async ({
    page,
  }) => {
    await openIntranetView(page, "플래너");

    const first = page.getByTestId("schedule-cell-4-4");
    const second = page.getByTestId("schedule-cell-5-4");
    const nextRow = page.getByTestId("schedule-cell-1-0");

    await first.click();
    await expect(first).toHaveAttribute("data-selected", "true");
    await second.click({ modifiers: ["Shift"] });
    await page.getByTestId("planner-merge").click();
    await expect(page.getByTestId("schedule-cell-5-4")).toHaveCount(0);

    await first.dblclick();
    await expect(first).toHaveAttribute("data-editing", "true");
    await nextRow.click();
    await expect(first).toHaveAttribute("data-editing", "false");
    await expect(nextRow).toHaveAttribute("data-selected", "true");
  });

  test("class planner reflects Kim Anseok elective enrollment", async ({
    page,
  }) => {
    await openIntranetView(page, "플래너");

    await expect(page.getByText("김안석 개인 시간표")).toBeVisible();
    await expect(page.getByTestId("schedule-cell-4-1")).toContainText(
      "스타트업 생태계의 이해 1",
    );
    await expect(page.getByTestId("schedule-cell-4-2")).toContainText(
      "AI 기술산업생태계 1",
    );
    await expect(page.getByTestId("schedule-cell-6-2")).toContainText(
      "스타트업 포트폴리오 1",
    );
    await expect(page.getByTestId("schedule-cell-1-3")).toContainText("영어 2");
  });

  test("home renders a nonblank animated wolf model", async ({ page }) => {
    test.setTimeout(45_000);

    await expect(page.getByTestId("wolf-model-scene")).toBeVisible();
    const canvas = page.getByTestId("wolf-model-canvas");

    async function sampleCanvas() {
      return canvas.evaluate((node) => {
        const target = node as HTMLCanvasElement;

        if (target.width < 10 || target.height < 10) {
          return { active: 0, checksum: 0, litFur: 0 };
        }

        const probe = document.createElement("canvas");
        probe.width = target.width;
        probe.height = target.height;
        const context = probe.getContext("2d");

        if (!context) {
          return { active: 0, checksum: 0, litFur: 0 };
        }

        const width = target.width;
        const height = target.height;
        context.drawImage(target, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;

        let active = 0;
        let checksum = 0;
        let litFur = 0;
        const stride = 64;

        for (let index = 0; index < pixels.length; index += stride) {
          const red = pixels[index];
          const green = pixels[index + 1];
          const blue = pixels[index + 2];
          const alpha = pixels[index + 3];
          const value =
            red + green + blue + alpha;

          if (value > 12) {
            active += 1;
            checksum = (checksum + value * (index + 1)) % 1_000_000_007;
          }

          if (
            alpha > 180 &&
            red + green + blue > 270 &&
            Math.max(red, green, blue) - Math.min(red, green, blue) < 85
          ) {
            litFur += 1;
          }
        }

        return { active, checksum, litFur };
      });
    }

    await expect
      .poll(async () => (await sampleCanvas()).active, {
        timeout: 25_000,
        message: "wolf WebGL canvas should draw visible pixels",
      })
      .toBeGreaterThan(20);

    const first = await sampleCanvas();
    expect(first.active).toBeGreaterThan(20);
    await expect
      .poll(async () => (await sampleCanvas()).litFur, {
        timeout: 25_000,
        message: "wolf texture should render gray fur highlights, not a black silhouette",
      })
      .toBeGreaterThan(30);
    await expect
      .poll(async () => (await sampleCanvas()).checksum, {
        timeout: 8_000,
        intervals: [900, 1_200, 1_500],
        message: "wolf WebGL canvas should animate after the model finishes loading",
      })
      .not.toBe(first.checksum);
  });

  test("wolf assistant opens above the wolf and answers intranet questions", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "NCS Wolf Assistant 열기" })
      .click();

    const assistant = page.getByTestId("wolf-assistant-panel");
    await expect(assistant.getByText("NCS Wolf Assistant")).toBeVisible();
    await page
      .getByPlaceholder("인트라넷에 대해 질문하기")
      .fill("남은 과제 알려줘");
    await page.getByRole("button", { name: "질문 보내기" }).click();
    await expect(assistant.getByText(/과제 대시보드/)).toBeVisible({
      timeout: 18_000,
    });
    await expect(assistant.getByText(/혁신가 스토리 기록 작성/)).toBeVisible({
      timeout: 18_000,
    });

    await page
      .getByPlaceholder("인트라넷에 대해 질문하기")
      .fill("김영록 이사장님 전화번호 알려줘");
    await page.getByRole("button", { name: "질문 보내기" }).click();
    await expect(assistant.getByText(/전화번호: 등록된 전화번호 없음/)).toBeVisible({
      timeout: 18_000,
    });
    await expect(assistant.getByText(/youngrok\.kim@ntranet\.local/)).toBeVisible({
      timeout: 18_000,
    });

    await page.getByTestId("wolf-model-scene").click();
    await expect(assistant).toHaveCount(0);
  });

  test("masterclass speaker research editor is visible only to Angabeom", async ({
    context,
    page,
  }) => {
    await openIntranetView(page, "Masterclass");
    await expect(page.getByTestId("masterclass-research-locked")).toBeVisible();
    await expect(page.getByTestId("masterclass-research-editor")).toHaveCount(0);

    await setSession(context, masterclassEditorUser);
    await page.goto("/");
    await waitForIntranetReady(page);
    await openIntranetView(page, "Masterclass");

    const editor = page.getByTestId("masterclass-research-editor");
    await expect(editor).toBeVisible();
    await editor
      .getByLabel("연사 정보 메모")
      .fill("공식 포스터와 학교 공지, 추가 프로필 확인을 분리해 기록합니다.");
    await editor
      .getByLabel("출처 링크")
      .fill("공식 검증 링크 | https://example.com/profile | profile");
    await editor
      .getByRole("button", { name: "검증 보강 저장" })
      .click();

    await expect(page.getByText("안가범 검증 보강 메모를 저장했습니다.")).toBeVisible();
    await expect(page.getByText("프로필 · 공식 검증 링크")).toBeVisible();
  });

  test("assignment tabs, subject switching, and profile save work", async ({
    page,
  }) => {
    await openIntranetView(page, "과제");

    await page.getByRole("button", { name: /스타트업 생태계의 이해 1/ }).click();
    await expect(page.getByRole("heading", { name: "스타트업 생태계의 이해 1" })).toBeVisible();
    await expect(page.getByTestId("assignment-active-title")).toContainText(
      "스타트업 생태계 구조 요약",
    );

    await page.getByTestId("assignment-tab-수업 과제").click();
    await expect(page.getByRole("heading", { name: "수업 과제" })).toBeVisible();
    await expect(page.getByText(/D-|D-DAY|D\+/)).not.toHaveCount(0);

    await page.getByTestId("assignment-tab-사용자").click();
    await expect(page.getByText("담당 교사")).toBeVisible();

    await page.locator("header").getByRole("button", { name: "내 정보" }).click();
    await page.getByTestId("profile-photo-input").setInputFiles({
      name: "profile.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(page.getByAltText("김안석 프로필 사진")).toBeVisible();
    await page.getByTestId("profile-save").click();
    await expect(page.getByText(/프로필 변경사항을 저장했습니다/)).toBeVisible();
  });

  test("calendar, contests, masterclass, people, and project views render usable content", async ({
    page,
  }) => {
    await openIntranetView(page, "달력");
    await expect(
      page.getByRole("button", { name: "오늘", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "주", exact: true }).click();
    await page.getByRole("button", { name: "일", exact: true }).click();
    await expect(page.getByText("Day View")).toBeVisible();
    await page.getByRole("button", { name: "일정", exact: true }).click();
    await page.getByRole("button", { name: "새 일정" }).click();
    await page.locator('input[name="title"]').fill("학사 일정 QA");
    await page.locator('input[name="date"]').fill("2026-06-06");
    await page.locator('input[name="time"]').fill("10:30");
    await page.locator('select[name="category"]').selectOption("내부행사");
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /학사 일정 QA/ }).first(),
    ).toBeVisible();

    await openIntranetView(page, "프로젝트");
    await expect(page.getByTestId("project-kind-startup-team")).toBeVisible();
    await expect(
      page.locator("h3").filter({ hasText: "AI 캠퍼스 생활 비서" }),
    ).toHaveCount(0);
    await page.getByTestId("project-kind-startup-team").click();
    await expect(
      page.locator("h3").filter({ hasText: "AI 캠퍼스 생활 비서" }).first(),
    ).toBeVisible();
    await expect(page.getByText("팀원 초대", { exact: true })).toBeVisible();
    await expect(page.getByText("프로젝트 상세")).toHaveCount(0);
    await page.getByRole("button", { name: /프로젝트 카테고리/ }).click();
    await page.getByTestId("project-kind-masterclass-repository").click();
    await expect(page.getByText("투고형 글쓰기 저장소")).toBeVisible();
    await expect(page.getByText(/TipTap\/ProseMirror/)).toBeVisible();

    await openIntranetView(page, "Masterclass");
    await expect(page.getByText("후기·정리 작성")).toBeVisible();
    await expect(page.getByAltText(/Masterclass poster/)).toBeVisible();
    await expect(page.getByText("Masterclass Brief")).toBeVisible();
    await expect(page.getByText("공식 포스터와 핵심 정보")).toBeVisible();

    await openIntranetView(page, "대회·공모전");
    await expect(page.getByText("Vercel Cron")).toHaveCount(0);
    await expect(page.getByText("대학생 전용 항목은 제외")).toBeVisible();
    await expect(page.getByText("2026 전국 대학생 공공데이터 활용 창업 경진대회")).toHaveCount(0);
    await expect(page.getByText("제10회 전국 대학생 가치투자대회")).toHaveCount(0);
    await expect(page.getByAltText(/포스터/)).not.toHaveCount(0);
    await page.getByRole("button", { name: /2026 학생 창업유망팀 300/ }).click();
    await expect(
      page.getByRole("dialog", { name: /2026 학생 창업유망팀 300/ }),
    ).toBeVisible();
    await expect(page.getByAltText("2026 학생 창업유망팀 300+ 전체 포스터")).toBeVisible();
    await page.getByRole("button", { name: "대회 상세 닫기" }).click();

    await openIntranetView(page, "구성원");
    await expect(
      page.getByRole("heading", { name: "교사 연락처" }),
    ).toBeVisible();
    await expect(page.getByText("김영록")).toBeVisible();
    await expect(page.getByText("jannat.shrey@ntranet.local")).toBeVisible();
  });
});

test.describe("responsive shell", () => {
  test("mobile viewport uses compact bottom navigation without exposing operations", async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await setSession(context, studentUser);
    await page.goto("/");
    await waitForIntranetReady(page);

    const mobileNav = page.getByRole("navigation", { name: "모바일 하단 메뉴" });
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole("button", { name: /자료실/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "운영" })).toHaveCount(0);

    await mobileNav.getByRole("button", { name: /자료실/ }).click();
    await expect(
      page.locator("section").getByRole("heading", { name: "자료실" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "자료 업로드" })).toHaveCount(0);
  });
});

test.describe("teacher intranet workspace", () => {
  test.beforeEach(async ({ context, page }) => {
    await setSession(context, teacherUser);
    await page.goto("/");
    await waitForIntranetReady(page);
  });

  test("teacher sees operations and upload workflows, but not admin routes", async ({
    context,
    page,
  }) => {
    await expect(desktopNav(page).getByRole("button", { name: "운영" })).toBeVisible();

    await openIntranetView(page, "자료실");
    await expect(page.getByRole("button", { name: "자료 업로드" })).toBeVisible();
    await expect(page.getByRole("button", { name: "폴더 권한" })).toBeVisible();

    const response = await context.request.get(`${baseURL}/admin/representative`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toBe("/login?error=admin-required");
  });

  test("teacher project view aggregates public student projects only", async ({
    page,
  }) => {
    await openIntranetView(page, "프로젝트");

    await page.getByTestId("project-kind-startup-team").click();
    await expect(
      page.locator("h3").filter({ hasText: "AI 캠퍼스 생활 비서" }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: /프로젝트 카테고리/ }).click();
    await page.getByTestId("project-kind-academic-research").click();
    await expect(
      page.locator("h3").filter({ hasText: "생성형 AI 윤리 쟁점 분석" }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: /프로젝트 카테고리/ }).click();
    await page.getByTestId("project-kind-startup-personal").click();
    await expect(page.getByText("바이오 시장 리서치 노트")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "초대", exact: true }),
    ).toBeHidden();
  });
});
