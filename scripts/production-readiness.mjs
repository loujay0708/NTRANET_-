import { readEnvFile, safeJsonFetch } from "./ops-common.mjs";

const env = {
  ...process.env,
  ...(await readEnvFile()),
};
const publicUrl = String(
  env.NTRANET_PUBLIC_URL || env.SMOKE_BASE_URL || "https://ntranet.vercel.app",
).replace(/\/$/, "");
const token = String(env.NTRANET_HEALTHCHECK_TOKEN ?? "").trim();

function fail(message) {
  console.error(`[FAIL] ${message}`);
  process.exitCode = 1;
}

function ok(message) {
  console.log(`[OK] ${message}`);
}

if (!token) {
  fail("NTRANET_HEALTHCHECK_TOKEN is required for production readiness details.");
} else {
  const response = await safeJsonFetch(
    `${publicUrl}/api/system/health`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    8000,
  );

  if (!response.ok || !response.body) {
    fail(`${publicUrl}/api/system/health is not reachable (${response.status}).`);
  } else {
    const health = response.body;
    const details = Array.isArray(health.details) ? health.details : [];
    const byId = new Map(details.map((item) => [item.id, item]));
    const requiredReady = [
      "core-auth",
      "google-login",
      "archive-gate",
      "archive-vault",
      "persistent-store",
      "cron",
      "healthcheck",
    ];
    const requiredAvailable = ["archive-source"];

    console.log(`NTRANET production readiness: ${publicUrl}`);
    console.log(
      `state=${health.state} critical=${health.summary?.criticalIssues ?? "?"} recommended=${health.summary?.recommendedIssues ?? "?"}`,
    );

    if (health.ok !== true || Number(health.summary?.criticalIssues ?? 1) !== 0) {
      fail("production health reports critical issues.");
    } else {
      ok("production health has no critical issues.");
    }

    for (const id of requiredReady) {
      const item = byId.get(id);
      if (item?.state === "ready") {
        ok(`${id} is ready.`);
      } else {
        fail(`${id} must be ready, got ${item?.state ?? "missing detail"}.`);
      }
    }

    for (const id of requiredAvailable) {
      const item = byId.get(id);
      if (item?.state === "ready" || item?.state === "partial") {
        ok(`${id} is available via ${item.state}.`);
      } else {
        fail(`${id} must be ready or partial, got ${item?.state ?? "missing detail"}.`);
      }
    }
  }
}
