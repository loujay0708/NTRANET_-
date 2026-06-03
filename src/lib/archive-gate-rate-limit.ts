import "server-only";

import crypto from "crypto";
import type { SessionUser } from "./access-policy";
import type { RequestAuditContext } from "./request-context";

const maxFailedAttempts = 5;
const windowMs = 10 * 60 * 1000;
const lockMs = 10 * 60 * 1000;

type AttemptRecord = {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number | null;
};

const attempts = new Map<string, AttemptRecord>();

function attemptKey(user: SessionUser, context: RequestAuditContext) {
  return crypto
    .createHash("sha256")
    .update(
      [
        user.id,
        user.email.trim().toLowerCase(),
        context.ipAddress,
        context.userAgent.slice(0, 120),
      ].join("|"),
    )
    .digest("base64url");
}

function normalizeRecord(record: AttemptRecord | undefined, now: number) {
  if (!record) {
    return null;
  }

  if (record.lockedUntil && record.lockedUntil > now) {
    return record;
  }

  if (now - record.firstAttemptAt > windowMs) {
    return null;
  }

  return {
    ...record,
    lockedUntil: null,
  } satisfies AttemptRecord;
}

function retryAfterSeconds(record: AttemptRecord, now: number) {
  return record.lockedUntil
    ? Math.max(1, Math.ceil((record.lockedUntil - now) / 1000))
    : 0;
}

export function getArchiveGateRateLimitStatus(
  user: SessionUser,
  context: RequestAuditContext,
) {
  const now = Date.now();
  const key = attemptKey(user, context);
  const record = normalizeRecord(attempts.get(key), now);

  if (!record) {
    attempts.delete(key);
    return {
      locked: false,
      attempts: 0,
      remainingAttempts: maxFailedAttempts,
      retryAfterSeconds: 0,
    };
  }

  attempts.set(key, record);

  return {
    locked: Boolean(record.lockedUntil && record.lockedUntil > now),
    attempts: record.count,
    remainingAttempts: Math.max(0, maxFailedAttempts - record.count),
    retryAfterSeconds: retryAfterSeconds(record, now),
  };
}

export function recordFailedArchiveGateAttempt(
  user: SessionUser,
  context: RequestAuditContext,
) {
  const now = Date.now();
  const key = attemptKey(user, context);
  const current = normalizeRecord(attempts.get(key), now);
  const next: AttemptRecord = current
    ? {
        ...current,
        count: current.count + 1,
      }
    : {
        count: 1,
        firstAttemptAt: now,
        lockedUntil: null,
      };

  if (next.count >= maxFailedAttempts) {
    next.lockedUntil = now + lockMs;
  }

  attempts.set(key, next);

  return {
    locked: Boolean(next.lockedUntil && next.lockedUntil > now),
    attempts: next.count,
    remainingAttempts: Math.max(0, maxFailedAttempts - next.count),
    retryAfterSeconds: retryAfterSeconds(next, now),
  };
}

export function resetArchiveGateRateLimit(
  user: SessionUser,
  context: RequestAuditContext,
) {
  attempts.delete(attemptKey(user, context));
}
