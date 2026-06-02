import { NextResponse } from "next/server";
import { recordSessionActivity } from "@/lib/activity-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

export async function POST(request: Request) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { page?: string };
  await recordSessionActivity(
    user,
    await getRequestAuditContext(),
    body.page?.slice(0, 160) || "/",
  );

  return NextResponse.json({ ok: true });
}
