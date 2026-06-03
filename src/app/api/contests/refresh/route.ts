import { NextResponse } from "next/server";
import {
  getCachedContestOpportunities,
  refreshContestOpportunities,
} from "@/lib/contest-opportunities";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const manualToken = new URL(request.url).searchParams.get("token");

  if (process.env.NODE_ENV === "production" && !secret) {
    return new Response("Cron secret is not configured.", { status: 503 });
  }

  if (secret && authHeader !== `Bearer ${secret}` && manualToken !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const items = await refreshContestOpportunities();

    return NextResponse.json(
      {
        ok: true,
        source: "refresh",
        items,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: true,
        source: "cache-or-fallback",
        error: error instanceof Error ? error.message : "unknown",
        items: getCachedContestOpportunities(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
