import fs from "node:fs/promises";
import path from "node:path";

export const root = process.cwd();

export function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

export async function exists(filePath) {
  try {
    await fs.stat(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function readEnvFile(filePath = path.join(root, ".env.local")) {
  if (!(await exists(filePath))) {
    return {};
  }

  const raw = await fs.readFile(filePath, "utf8");
  const env = {};

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    const [, key, rawValue] = match;
    env[key] = rawValue.replace(/^"|"$/g, "");
  }

  return env;
}

export async function copyIfExists(from, to) {
  if (!(await exists(from))) {
    return false;
  }

  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.cp(from, to, { recursive: true, force: true });
  return true;
}

export async function safeFetch(url, timeoutMs = 2500) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      ok: response.ok,
      status: response.status,
    };
  } catch (error) {
    return {
      ok: false,
      status: "offline",
      message: error instanceof Error ? error.message : "unknown",
    };
  }
}

export async function safeJsonFetch(url, init = {}, timeoutMs = 4000) {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const contentType = response.headers.get("content-type") ?? "";
    const body = contentType.includes("application/json")
      ? await response.json()
      : null;

    return {
      ok: response.ok,
      status: response.status,
      body,
    };
  } catch (error) {
    return {
      ok: false,
      status: "offline",
      body: null,
      message: error instanceof Error ? error.message : "unknown",
    };
  }
}
