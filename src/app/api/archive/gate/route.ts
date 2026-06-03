import { NextResponse } from "next/server";
import {
  expectedArchivePassphrase,
  normalizeArchivePassphrase,
  setArchiveGate,
} from "@/lib/archive-gate";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

export async function POST(request: Request) {
  const user = await getSession();
  const context = await getRequestAuditContext();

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
  const passphrase = normalizeArchivePassphrase(body.passphrase ?? "");
  const expected = normalizeArchivePassphrase(expectedArchivePassphrase());

  if (passphrase !== expected) {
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
