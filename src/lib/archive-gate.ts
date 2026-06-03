import "server-only";

import crypto from "crypto";
import { cookies } from "next/headers";
import type { SessionUser } from "./access-policy";

export const archiveGateCookieName = "ntranet_archive_gate";
const archiveGateTtlSeconds = 10 * 60;

type ArchiveGatePayload = {
  sub: string;
  email: string;
  iat: number;
  exp: number;
  nonce: string;
};

function archiveGateSecret() {
  const secret = process.env.NTRANET_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("NTRANET_SESSION_SECRET must be at least 32 characters.");
  }

  return secret;
}

export function normalizeArchivePassphrase(value: string) {
  return value.normalize("NFKC").replace(/\s+/g, "");
}

export function expectedArchivePassphrase() {
  return process.env.NTRANET_ARCHIVE_PASSPHRASE?.trim() || "혁신하고싶다";
}

function normalizeArchivePassphraseKey(value: string) {
  return normalizeArchivePassphrase(value).replace(/[A-Z]/g, (letter) =>
    letter.toLowerCase(),
  );
}

export function expectedArchivePassphraseCandidates() {
  const expected = normalizeArchivePassphraseKey(expectedArchivePassphrase());
  const candidates = new Set([expected]);

  if (expected === normalizeArchivePassphraseKey("혁신하고싶다")) {
    candidates.add(normalizeArchivePassphraseKey("gurTlsgkrhtlvek"));
  }

  return candidates;
}

export function isArchivePassphraseValid(value: string) {
  return expectedArchivePassphraseCandidates().has(
    normalizeArchivePassphraseKey(value),
  );
}

function encode(input: unknown) {
  return Buffer.from(JSON.stringify(input)).toString("base64url");
}

function decode<T>(input: string) {
  return JSON.parse(Buffer.from(input, "base64url").toString("utf8")) as T;
}

function sign(payload: string) {
  return crypto
    .createHmac("sha256", archiveGateSecret())
    .update(payload)
    .digest("base64url");
}

function createArchiveGateToken(user: SessionUser) {
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({
    sub: user.id,
    email: user.email.trim().toLowerCase(),
    iat: now,
    exp: now + archiveGateTtlSeconds,
    nonce: crypto.randomBytes(12).toString("base64url"),
  } satisfies ArchiveGatePayload);

  return `${payload}.${sign(payload)}`;
}

function verifyArchiveGateToken(token: string, user: SessionUser) {
  const [payload, signature] = token.split(".");

  if (!payload || !signature) {
    return false;
  }

  const expected = sign(payload);

  if (
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return false;
  }

  const gate = decode<ArchiveGatePayload>(payload);

  if (!gate.exp || gate.exp < Math.floor(Date.now() / 1000)) {
    return false;
  }

  return (
    gate.sub === user.id &&
    gate.email === user.email.trim().toLowerCase()
  );
}

export async function setArchiveGate(user: SessionUser) {
  const cookieStore = await cookies();

  cookieStore.set(archiveGateCookieName, createArchiveGateToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/archive",
    maxAge: archiveGateTtlSeconds,
  });
}

export async function hasValidArchiveGate(user: SessionUser) {
  const cookieStore = await cookies();
  const token = cookieStore.get(archiveGateCookieName)?.value;

  return token ? verifyArchiveGateToken(token, user) : false;
}
