import { NextResponse } from "next/server";
import { isArchivePassphraseValid, setArchiveGate } from "@/lib/archive-gate";
import {
  getArchiveGateRateLimitStatus,
  recordFailedArchiveGateAttempt,
  resetArchiveGateRateLimit,
} from "@/lib/archive-gate-rate-limit";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const protocol = forwardedProto ?? url.protocol.replace(/:$/, "");
  const host = forwardedHost ?? request.headers.get("host") ?? url.host;

  return `${protocol}://${host}`;
}

function hasValidOrigin(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return true;
  }

  return origin === requestOrigin(request);
}

export async function POST(request: Request) {
  const user = await getSession();
  const context = await getRequestAuditContext();
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json") || !hasValidOrigin(request)) {
    await recordArchiveAuditEvent({
      eventType: "archive.gate.denied.request",
      actor: user,
      context,
      metadata: {
        reason: !contentType.includes("application/json")
          ? "invalid-content-type"
          : "invalid-origin",
      },
    });

    return NextResponse.json(
      { ok: false, error: "Invalid archive gate request." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!user) {
    await recordArchiveAuditEvent({
      eventType: "archive.gate.denied.anonymous",
      actor: null,
      context,
      metadata: { reason: "missing-session" },
    });

    return NextResponse.json(
      { ok: false, error: "Login required." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rateLimit = await getArchiveGateRateLimitStatus(user, context);

  if (rateLimit.locked) {
    await recordArchiveAuditEvent({
      eventType: "archive.gate.denied.rate_limit",
      actor: user,
      context,
      metadata: {
        reason: "too-many-invalid-passphrases",
        attempts: rateLimit.attempts,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
    });

    return NextResponse.json(
      {
        ok: false,
        error: "Too many archive gate attempts. Try again later.",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    passphrase?: string;
  };
  if (!isArchivePassphraseValid(body.passphrase ?? "")) {
    const attempt = recordFailedArchiveGateAttempt(
      user,
      context,
      rateLimit.attempts,
    );

    await recordArchiveAuditEvent({
      eventType: attempt.locked
        ? "archive.gate.denied.rate_limit"
        : "archive.gate.denied.passphrase",
      actor: user,
      context,
      metadata: {
        reason: attempt.locked
          ? "too-many-invalid-passphrases"
          : "invalid-passphrase",
        attempts: attempt.attempts,
        remainingAttempts: attempt.remainingAttempts,
        retryAfterSeconds: attempt.retryAfterSeconds,
      },
    });

    return NextResponse.json(
      attempt.locked
        ? {
            ok: false,
            error: "Too many archive gate attempts. Try again later.",
            retryAfterSeconds: attempt.retryAfterSeconds,
          }
        : {
            ok: false,
            error: "Invalid passphrase.",
            remainingAttempts: attempt.remainingAttempts,
          },
      {
        status: attempt.locked ? 429 : 403,
        headers: {
          "Cache-Control": "no-store",
          ...(attempt.locked
            ? { "Retry-After": String(attempt.retryAfterSeconds) }
            : {}),
        },
      },
    );
  }

  resetArchiveGateRateLimit(user, context);
  await setArchiveGate(user);
  await recordArchiveAuditEvent({
    eventType: "archive.gate.accepted",
    actor: user,
    context,
    metadata: { ttlSeconds: 600 },
  });

  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
