import { NextResponse } from "next/server";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { recordArchiveAuditEvent } from "@/lib/archive-store";
import { getCurrentArchiveEntryTarget } from "@/lib/archive-entry-target";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

export async function GET() {
  const user = await getSession();
  const context = await getRequestAuditContext();

  if (!user || !(await canUseRepresentativeConsole(user))) {
    await recordArchiveAuditEvent({
      eventType: "admin.archive-entry-target.denied",
      actor: user,
      context,
      metadata: { reason: "representative-only" },
    });

    return NextResponse.json(
      { ok: false, error: "Representative access required." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const current = getCurrentArchiveEntryTarget();

  await recordArchiveAuditEvent({
    eventType: "admin.archive-entry-target.view",
    actor: user,
    context,
    metadata: {
      targetId: current.target.id,
      dateKey: current.rotation.dateKey,
      nextRotationAt: current.rotation.nextRotationAt,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      ...current,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
