import path from "node:path";
import {
  exists,
  readEnvFile,
  root,
  safeFetch,
  safeJsonFetch,
} from "./ops-common.mjs";

const env = {
  ...process.env,
  ...(await readEnvFile()),
};

function present(key) {
  return Boolean(String(env[key] ?? "").trim());
}

function status(ok, label, detail, severity = "info") {
  return { ok, label, detail, severity };
}

const checks = [];
const localVault = path.join(root, ".ntranet-vault");
const hasPersistentStore =
  (present("NTRANET_STORE_API_URL") && present("NTRANET_STORE_TOKEN")) ||
  present("DATABASE_URL");

checks.push(
  status(
    present("NTRANET_SESSION_SECRET") &&
      String(env.NTRANET_SESSION_SECRET ?? "").length >= 32,
    "session secret",
    "NTRANET_SESSION_SECRET must be 32+ chars so login survives restarts.",
    "critical",
  ),
);
checks.push(
  status(
    present("NTRANET_VAULT_KEY"),
    "archive vault key",
    "NTRANET_VAULT_KEY is needed for encrypted archive fallback.",
    "critical",
  ),
);
checks.push(
  status(
    hasPersistentStore,
    "persistent store",
    hasPersistentStore
      ? "Cloudflare/API or DATABASE_URL store is configured."
      : "Only local .ntranet-vault storage is available; production should use Cloudflare or DATABASE_URL.",
    hasPersistentStore ? "info" : "warning",
  ),
);
checks.push(
  status(
    present("GOOGLE_CLIENT_ID") &&
      present("GOOGLE_CLIENT_SECRET") &&
      present("GOOGLE_REDIRECT_URI"),
    "google login",
    "Google OAuth envs are required for real student/teacher Google login.",
    "warning",
  ),
);
checks.push(
  status(
    present("CRON_SECRET"),
    "contest cron secret",
    "CRON_SECRET protects /api/contests/refresh.",
    "warning",
  ),
);
checks.push(
  status(
    await exists(localVault),
    "local vault cache",
    ".ntranet-vault exists locally. Back it up before rebooting or moving machines.",
    "info",
  ),
);

const app = await safeFetch("http://localhost:3456", 2500);
const publicUrl = String(
  env.NTRANET_PUBLIC_URL || env.SMOKE_BASE_URL || "https://ntranet.vercel.app",
).replace(/\/$/, "");
const healthHeaders = {};

if (present("NTRANET_HEALTHCHECK_TOKEN")) {
  healthHeaders.Authorization = `Bearer ${String(env.NTRANET_HEALTHCHECK_TOKEN).trim()}`;
}

const productionHealth = await safeJsonFetch(
  `${publicUrl}/api/system/health`,
  {
    headers: healthHeaders,
  },
  5000,
);
const ollamaUrl = env.LOCAL_LLM_URL || "http://127.0.0.1:11434";
const ollama = await safeFetch(
  `${String(ollamaUrl).replace(/\/$/, "")}/api/tags`,
  2500,
);
const comfyUrl = env.COMFYUI_API_URL || "http://127.0.0.1:8188";
const comfy = await safeFetch(
  `${String(comfyUrl).replace(/\/$/, "")}/system_stats`,
  2500,
);

checks.push(
  status(
    app.ok,
    "local dev server",
    app.ok
      ? "http://localhost:3456 is responding."
      : "Run npm run dev -- -p 3456 after reboot if you need the local UI.",
    "info",
  ),
);
checks.push(
  status(
    productionHealth.ok &&
      productionHealth.body?.ok === true &&
      Number(productionHealth.body?.summary?.criticalIssues ?? 1) === 0,
    "production health",
    productionHealth.ok
      ? `${publicUrl} reports ${productionHealth.body?.state ?? "unknown"} with ${productionHealth.body?.summary?.criticalIssues ?? "?"} critical issue(s).`
      : `${publicUrl}/api/system/health is not reachable (${productionHealth.status}).`,
    "critical",
  ),
);
checks.push(
  status(
    ollama.ok,
    "local llm",
    ollama.ok
      ? `${ollamaUrl} is responding.`
      : "Optional. Start Ollama/LM Studio only when regenerating cardnews copy.",
    "info",
  ),
);
checks.push(
  status(
    comfy.ok,
    "comfyui",
    comfy.ok
      ? `${comfyUrl} is responding.`
      : "Optional. Start ComfyUI only when generating cardnews backgrounds.",
    "info",
  ),
);

const criticalFailures = checks.filter(
  (item) => item.severity === "critical" && !item.ok,
);

console.log("\nNTRANET operations check\n");
for (const item of checks) {
  const marker = item.ok ? "OK" : item.severity === "critical" ? "FAIL" : "WARN";
  console.log(`[${marker}] ${item.label}: ${item.detail}`);
}

console.log(
  `\nResult: ${
    criticalFailures.length
      ? `${criticalFailures.length} critical issue(s) need attention.`
      : "critical recovery path is ready."
  }`,
);

process.exitCode = criticalFailures.length ? 1 : 0;
