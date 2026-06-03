import { NextResponse } from "next/server";
import { isArchivePassphraseValid, setArchiveGate } from "@/lib/archive-gate";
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

  const body = (await request.json().catch(() => ({}))) as {
    passphrase?: string;
  };
  if (!isArchivePassphraseValid(body.passphrase ?? "")) {
    await recordArchiveAuditEvent({
      eventType: "archive.gate.denied.passphrase",
      actor: user,
      context,
      metadata: { reason: "invalid-passphrase" },
    });

    return NextResponse.json(
      { ok: false, error: "Invalid passphrase." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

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
