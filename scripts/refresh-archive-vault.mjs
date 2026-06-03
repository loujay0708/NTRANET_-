import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const envPath = path.join(projectRoot, ".env.local");
const outputPath = path.join(projectRoot, "src", "data", "ncs-confidential.enc.json");

function parseEnvFile(text) {
  const env = {};

  for (const rawLine of text.split(/\r?\n/g)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    env[key] = value;
  }

  return env;
}

async function loadLocalEnv() {
  try {
    return parseEnvFile(await fs.readFile(envPath, "utf8"));
  } catch {
    return {};
  }
}

function getVaultKey(env) {
  const raw = process.env.NTRANET_VAULT_KEY || env.NTRANET_VAULT_KEY;

  if (!raw) {
    throw new Error("NTRANET_VAULT_KEY is required.");
  }

  const key = Buffer.from(raw, "base64url");

  if (key.length !== 32) {
    throw new Error("NTRANET_VAULT_KEY must decode to 32 bytes.");
  }

  return key;
}

function extractSafeBody(html) {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;

  return body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/\son[a-z]+="[^"]*"/gi, "")
    .trim();
}

function documentIdFromUrl(value) {
  return value.match(/\/document\/d\/([^/]+)/)?.[1] ?? "manual-html-source";
}

async function readSourceHtml(source) {
  if (!source) {
    throw new Error(
      "Pass a source URL/path as the first argument or set NTRANET_ARCHIVE_SOURCE_URL.",
    );
  }

  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, {
      headers: {
        "User-Agent": "NTRANET archive vault refresher/1.0",
      },
    });

    if (!response.ok) {
      throw new Error(`Archive source fetch failed with ${response.status}.`);
    }

    return {
      html: await response.text(),
      sourceDocumentId: documentIdFromUrl(source),
    };
  }

  const absolutePath = path.isAbsolute(source)
    ? source
    : path.join(projectRoot, source);

  return {
    html: await fs.readFile(absolutePath, "utf8"),
    sourceDocumentId: path.basename(absolutePath),
  };
}

async function main() {
  const env = await loadLocalEnv();
  const source =
    process.argv[2] ||
    process.env.NTRANET_ARCHIVE_SOURCE_URL ||
    env.NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL;
  const key = getVaultKey(env);
  const { html, sourceDocumentId } = await readSourceHtml(source);
  const content = extractSafeBody(html);

  if (!content) {
    throw new Error("Archive source produced empty content.");
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(content, "utf8"),
    cipher.final(),
  ]);
  const encrypted = {
    version: 1,
    algorithm: "aes-256-gcm",
    createdAt: new Date().toISOString(),
    sourceDocumentId,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
  };

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, `${JSON.stringify(encrypted, null, 2)}\n`);

  console.log(
    JSON.stringify({
      ok: true,
      output: path.relative(projectRoot, outputPath),
      plaintextBytes: Buffer.byteLength(content, "utf8"),
      ciphertextBytes: ciphertext.length,
    }),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
