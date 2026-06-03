import "server-only";

import crypto from "crypto";
import type { SessionUser } from "./access-policy";
import { listArchiveAuditEvents } from "./archive-store";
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

type RateLimitStatus = {
  locked: boolean;
  attempts: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
};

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

function statusFromMemory(
  user: SessionUser,
  context: RequestAuditContext,
): RateLimitStatus {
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

function eventTime(value: string) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function metadataAttempts(value: Record<string, unknown>) {
  const attempts = Number(value.attempts);
  return Number.isFinite(attempts) ? attempts : 0;
}

function matchesGateActor(
  event: Awaited<ReturnType<typeof listArchiveAuditEvents>>[number],
  user: SessionUser,
  context: RequestAuditContext,
) {
  return (
    event.ipAddress === context.ipAddress &&
    event.userAgent === context.userAgent &&
    (event.actorUserId === user.id ||
      event.actorEmail?.trim().toLowerCase() === user.email.trim().toLowerCase())
  );
}

async function statusFromPersistentAudit(
  user: SessionUser,
  context: RequestAuditContext,
): Promise<RateLimitStatus | null> {
  try {
    const now = Date.now();
    const events = (await listArchiveAuditEvents(1000))
      .filter((event) => matchesGateActor(event, user, context))
      .filter((event) =>
        [
          "archive.gate.accepted",
          "archive.gate.denied.passphrase",
          "archive.gate.denied.rate_limit",
        ].includes(event.eventType),
      );
    const latestAcceptedAt = events
      .filter((event) => event.eventType === "archive.gate.accepted")
      .reduce((latest, event) => Math.max(latest, eventTime(event.createdAt)), 0);
    const failures = events
      .filter((event) => event.eventType !== "archive.gate.accepted")
      .filter((event) => {
        const createdAt = eventTime(event.createdAt);
        return (
          createdAt > latestAcceptedAt &&
          createdAt > now - windowMs &&
          createdAt <= now
        );
      })
      .toSorted((a, b) => eventTime(a.createdAt) - eventTime(b.createdAt));
    const attempts = Math.max(
      failures.length,
      ...failures.map((event) => metadataAttempts(event.metadata)),
    );
    const thresholdEvent =
      failures.find((event) => metadataAttempts(event.metadata) >= maxFailedAttempts) ??
      failures[maxFailedAttempts - 1];
    const lockedUntil = thresholdEvent
      ? eventTime(thresholdEvent.createdAt) + lockMs
      : null;
    const locked = Boolean(lockedUntil && lockedUntil > now);

    return {
      locked,
      attempts,
      remainingAttempts: Math.max(0, maxFailedAttempts - attempts),
      retryAfterSeconds: locked && lockedUntil
        ? Math.max(1, Math.ceil((lockedUntil - now) / 1000))
        : 0,
    };
  } catch {
    return null;
  }
}

function mergeStatuses(memory: RateLimitStatus, persistent: RateLimitStatus | null) {
  if (!persistent) {
    return memory;
  }

  return {
    locked: memory.locked || persistent.locked,
    attempts: Math.max(memory.attempts, persistent.attempts),
    remainingAttempts: Math.max(
      0,
      Math.min(memory.remainingAttempts, persistent.remainingAttempts),
    ),
    retryAfterSeconds: Math.max(
      memory.retryAfterSeconds,
      persistent.retryAfterSeconds,
    ),
  } satisfies RateLimitStatus;
}

export async function getArchiveGateRateLimitStatus(
  user: SessionUser,
  context: RequestAuditContext,
) {
  return mergeStatuses(
    statusFromMemory(user, context),
    await statusFromPersistentAudit(user, context),
  );
}

export function recordFailedArchiveGateAttempt(
  user: SessionUser,
  context: RequestAuditContext,
  baselineAttempts = 0,
) {
  const now = Date.now();
  const key = attemptKey(user, context);
  const current = normalizeRecord(attempts.get(key), now);
  const nextCount = Math.max(current?.count ?? 0, baselineAttempts) + 1;
  const next: AttemptRecord = current
    ? {
        ...current,
        count: nextCount,
      }
    : {
        count: nextCount,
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
