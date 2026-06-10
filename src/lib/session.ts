import "server-only";

import crypto from "crypto";
import { cookies } from "next/headers";
import type { SessionUser } from "./access-policy";
import { withRepresentativeOverride } from "./admin-policy";
import { refreshSessionUserFromAccessStore } from "./auth-store";

export const sessionCookieName = "ntranet_session";
export const sessionTtlSeconds = 60 * 60 * 4;

type SessionPayload = SessionUser & {
  iat: number;
  exp: number;
  nonce: string;
};

function getSecret() {
  const secret = process.env.NTRANET_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("NTRANET_SESSION_SECRET must be at least 32 characters.");
  }

  return secret;
}

function encode(input: unknown) {
  return Buffer.from(JSON.stringify(input)).toString("base64url");
}

function decode<T>(input: string) {
  return JSON.parse(Buffer.from(input, "base64url").toString("utf8")) as T;
}

function sign(payload: string) {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
}

export function createToken(user: SessionUser) {
  const now = Math.floor(Date.now() / 1000);
  const payload = encode({
    ...user,
    iat: now,
    exp: now + sessionTtlSeconds,
    nonce: crypto.randomBytes(12).toString("base64url"),
  } satisfies SessionPayload);

  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string) {
  const [payload, signature] = token.split(".");

  if (!payload || !signature) {
    return null;
  }

  const expected = sign(payload);

  if (
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return null;
  }

  const session = decode<SessionPayload>(payload);

  if (!session.exp || session.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }

  return session;
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (!token) {
    return null;
  }

  const verified = verifyToken(token);

  if (!verified) {
    return null;
  }

  const refreshed = await refreshSessionUserFromAccessStore(verified);

  if (!refreshed) {
    return null;
  }

  return withRepresentativeOverride(refreshed);
}

export async function setSession(user: SessionUser) {
  const cookieStore = await cookies();

  cookieStore.set(sessionCookieName, createToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: sessionTtlSeconds,
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(sessionCookieName);
}
