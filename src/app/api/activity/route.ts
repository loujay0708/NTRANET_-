import { NextResponse } from "next/server";
import { recordSessionActivity } from "@/lib/activity-store";
import { getRequestAuditContext } from "@/lib/request-context";
import { getSession } from "@/lib/session";

type ActivityRequestBody = {
  page?: string;
  clientLocation?: {
    latitude?: unknown;
    longitude?: unknown;
    accuracy?: unknown;
    capturedAt?: unknown;
  };
};

function parseClientLocation(input: ActivityRequestBody["clientLocation"]) {
  if (!input) {
    return null;
  }

  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  const accuracy = Number(input.accuracy);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
    accuracy: Number.isFinite(accuracy) ? accuracy : null,
    capturedAt:
      typeof input.capturedAt === "string" ? input.capturedAt.slice(0, 40) : null,
  };
}

export async function POST(request: Request) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as ActivityRequestBody;
  await recordSessionActivity(
    user,
    await getRequestAuditContext(),
    body.page?.slice(0, 160) || "/",
    parseClientLocation(body.clientLocation),
  );

  return NextResponse.json({ ok: true });
}
