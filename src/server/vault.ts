import "server-only";

import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

import {
  renderGoogleDocsDocumentToHtml,
  type GoogleDocsDocument,
} from "./google-docs-renderer";

type EncryptedVault = {
  version: 1;
  algorithm: "aes-256-gcm";
  createdAt: string;
  sourceDocumentId: string;
  iv: string;
  tag: string;
  ciphertext: string;
};

export type ConfidentialDocumentSource =
  | "google-docs-api"
  | "html-export-fallback"
  | "encrypted-vault-fallback";

export type ConfidentialDocumentSourceMetadata = {
  source: ConfidentialDocumentSource;
  loadedAt: string;
  contentBytes: number;
  documentId?: string;
  vaultCreatedAt?: string;
  vaultSourceDocumentId?: string;
  vaultReadError?: string;
};

type ConfidentialDocumentRead = {
  content: string;
  metadata: ConfidentialDocumentSourceMetadata;
};

function confidentialDocumentRead(
  content: string,
  metadata: Omit<ConfidentialDocumentSourceMetadata, "contentBytes" | "loadedAt">,
): ConfidentialDocumentRead {
  return {
    content,
    metadata: {
      ...metadata,
      loadedAt: new Date().toISOString(),
      contentBytes: Buffer.byteLength(content, "utf8"),
    },
  };
}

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

type GoogleServiceAccount = {
  client_email?: string;
  private_key?: string;
};

function base64UrlEncode(value: Buffer | string) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeConfiguredJson(value: string) {
  const trimmed = value.trim();

  if (trimmed.startsWith("{")) {
    return trimmed;
  }

  for (const encoding of ["base64url", "base64"] as const) {
    try {
      const decoded = Buffer.from(trimmed, encoding).toString("utf8").trim();

      if (decoded.startsWith("{")) {
        return decoded;
      }
    } catch {
      // Try the next supported encoding.
    }
  }

  return trimmed;
}

function getGoogleDocsDocumentId() {
  if (process.env.NTRANET_GOOGLE_DOCS_DOCUMENT_ID) {
    return process.env.NTRANET_GOOGLE_DOCS_DOCUMENT_ID;
  }

  return process.env.NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL?.match(
    /\/document\/d\/([^/]+)/,
  )?.[1];
}

function getGoogleServiceAccount() {
  const raw =
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON_B64 ??
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON;

  if (!raw) {
    return null;
  }

  try {
    const account = JSON.parse(decodeConfiguredJson(raw)) as GoogleServiceAccount;

    if (!account.client_email || !account.private_key) {
      return null;
    }

    return {
      clientEmail: account.client_email,
      privateKey: account.private_key.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

async function getGoogleDocsAccessToken() {
  const account = getGoogleServiceAccount();

  if (!account) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: account.clientEmail,
      scope: "https://www.googleapis.com/auth/documents.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 60 * 60,
    }),
  );
  const unsignedToken = `${header}.${payload}`;
  const signature = crypto
    .createSign("RSA-SHA256")
    .update(unsignedToken)
    .sign(account.privateKey);
  const assertion = `${unsignedToken}.${base64UrlEncode(signature)}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    return null;
  }

  const token = (await response.json()) as { access_token?: string };

  return token.access_token ?? null;
}

async function readGoogleDocsApiDocument() {
  const documentId = getGoogleDocsDocumentId();

  if (!documentId) {
    return null;
  }

  try {
    const accessToken = await getGoogleDocsAccessToken();

    if (!accessToken) {
      return null;
    }

    const response = await fetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
        documentId,
      )}?includeTabsContent=true`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return null;
    }

    return confidentialDocumentRead(
      renderGoogleDocsDocumentToHtml(
        (await response.json()) as GoogleDocsDocument,
      ),
      {
        source: "google-docs-api",
        documentId,
      },
    );
  } catch {
    return null;
  }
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

    return confidentialDocumentRead(extractSafeBody(await response.text()), {
      source: "html-export-fallback",
      documentId: getGoogleDocsDocumentId(),
    });
  } catch {
    return null;
  }
}

export async function readConfidentialDocumentWithMetadata() {
  const googleDocsApi = await readGoogleDocsApiDocument();

  if (googleDocsApi) {
    return googleDocsApi;
  }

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
  try {
    const encrypted = JSON.parse(
      await fs.readFile(filePath, "utf8"),
    ) as EncryptedVault;
    const decipher = crypto.createDecipheriv(
      encrypted.algorithm,
      getVaultKey(),
      Buffer.from(encrypted.iv, "base64url"),
    );

    decipher.setAuthTag(Buffer.from(encrypted.tag, "base64url"));

    return confidentialDocumentRead(
      Buffer.concat([
        decipher.update(Buffer.from(encrypted.ciphertext, "base64url")),
        decipher.final(),
      ]).toString("utf8"),
      {
        source: "encrypted-vault-fallback",
        vaultCreatedAt: encrypted.createdAt,
        vaultSourceDocumentId: encrypted.sourceDocumentId,
      },
    );
  } catch (error) {
    return confidentialDocumentRead("", {
      source: "encrypted-vault-fallback",
      vaultReadError:
        error instanceof Error ? error.message : "encrypted vault unavailable",
    });
  }
}

export async function probeConfidentialDocumentSource() {
  return (await readConfidentialDocumentWithMetadata()).metadata;
}

export async function readConfidentialDocument() {
  return (await readConfidentialDocumentWithMetadata()).content;
}
