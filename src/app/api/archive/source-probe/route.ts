import { NextResponse } from "next/server";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";
import { probeConfidentialDocumentSource } from "@/server/vault";

export async function GET() {
  const user = await getSession();
  const context = await getRequestAuditContext();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    await recordArchiveAuditEvent({
      eventType: "admin.archive-source-probe.denied",
      actor: user,
      context,
      metadata: { reason: "representative-only" },
    });

    return NextResponse.json(
      { ok: false, error: "Representative access required." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const metadata = await probeConfidentialDocumentSource();

    await recordArchiveAuditEvent({
      eventType: "admin.archive-source-probe",
      actor: user,
      context,
      metadata: {
        source: metadata.source,
        contentBytes: metadata.contentBytes,
        documentId: metadata.documentId ?? null,
        vaultSourceDocumentId: metadata.vaultSourceDocumentId ?? null,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        probe: metadata,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "unknown archive probe error";

    await recordArchiveAuditEvent({
      eventType: "admin.archive-source-probe.error",
      actor: user,
      context,
      metadata: { error: message },
    });

    return NextResponse.json(
      { ok: false, error: message },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
