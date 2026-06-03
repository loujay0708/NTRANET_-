import { NextResponse } from "next/server";
import { hasScope } from "@/lib/access-policy";
import {
  getMasterclassSpeakerResearch,
  masterclassSpeakerResearch,
} from "@/lib/masterclass-research";
import { getSession } from "@/lib/session";

function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const manualToken = new URL(request.url).searchParams.get("token");

  if (process.env.NODE_ENV === "production" && !secret) {
    return false;
  }

  return !secret || authHeader === `Bearer ${secret}` || manualToken === secret;
}

export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return new Response("Unauthorized", { status: 401 });
  }

  return NextResponse.json(
    {
      ok: true,
      source: "official-source-cache",
      refreshedAt: new Date().toISOString(),
      items: Object.values(masterclassSpeakerResearch),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function POST(request: Request) {
  const user = await getSession();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication is required." },
      { status: 401 },
    );
  }

  if (!hasScope(user, "operations:read") && !hasScope(user, "admin:manage")) {
    return NextResponse.json(
      { error: "Masterclass speaker research refresh requires staff access." },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as { sessionId?: string };
  const item = body.sessionId ? getMasterclassSpeakerResearch(body.sessionId) : null;

  return NextResponse.json(
    {
      ok: true,
      source: "official-source-cache",
      refreshedAt: new Date().toISOString(),
      item,
      items: item ? undefined : Object.values(masterclassSpeakerResearch),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
