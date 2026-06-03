import "server-only";

import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

type EncryptedVault = {
  version: 1;
  algorithm: "aes-256-gcm";
  createdAt: string;
  sourceDocumentId: string;
  iv: string;
  tag: string;
  ciphertext: string;
};

function getVaultKey() {
  const raw = process.env.NTRANET_VAULT_KEY;

  if (!raw) {
    throw new Error("NTRANET_VAULT_KEY is not configured.");
  }

  const key = Buffer.from(raw, "base64url");

  if (key.length !== 32) {
    throw new Error("NTRANET_VAULT_KEY must be a base64url 32-byte key.");
  }

  return key;
}

function extractSafeBody(html: string) {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? html;

  return body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/\son[a-z]+="[^"]*"/gi, "")
    .trim();
}

async function readGoogleDocsHtmlExport() {
  const exportUrl = process.env.NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL;

  if (!exportUrl) {
    return null;
  }

  try {
    const response = await fetch(exportUrl, {
      headers: {
        "User-Agent": "NTRANET archive html importer/1.0",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    return extractSafeBody(await response.text());
  } catch {
    return null;
  }
}

export async function readConfidentialDocument() {
  const googleDocsHtml = await readGoogleDocsHtmlExport();

  if (googleDocsHtml) {
    return googleDocsHtml;
  }

  const filePath = path.join(
    process.cwd(),
    "src",
    "data",
    "ncs-confidential.enc.json",
  );
  const encrypted = JSON.parse(
    await fs.readFile(filePath, "utf8"),
  ) as EncryptedVault;
  const decipher = crypto.createDecipheriv(
    encrypted.algorithm,
    getVaultKey(),
    Buffer.from(encrypted.iv, "base64url"),
  );

  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
