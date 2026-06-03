import { NextResponse } from "next/server";
import { getRuntimeHints, getSystemStatuses } from "@/lib/system-status";

function authorized(request: Request) {
  const token = process.env.NTRANET_HEALTHCHECK_TOKEN?.trim();

  if (!token) {
    return process.env.NODE_ENV !== "production";
  }

  const header = request.headers.get("x-ntranet-health-token");
  const auth = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return header === token || auth === token;
}

export function GET(request: Request) {
  const statuses = getSystemStatuses();
  const productionLike = process.env.NODE_ENV === "production";
  const persistentStoreRequired =
    productionLike ||
    process.env.NTRANET_REQUIRE_PERSISTENT_STORE === "1";
  const missingCritical = statuses.filter(
    (item) =>
      [
        "archive-vault",
        ...(productionLike ? ["core-auth"] : []),
        ...(persistentStoreRequired ? ["persistent-store"] : []),
      ].includes(item.id) &&
      item.state === "missing",
  );
  const degraded = statuses.filter((item) => item.state !== "ready");
  const runtime = getRuntimeHints();
  const detailsAllowed = authorized(request);
  const health = {
    ok: missingCritical.length === 0,
    state: missingCritical.length ? "critical" : degraded.length ? "degraded" : "ready",
    checkedAt: new Date().toISOString(),
    runtime: {
      nodeEnv: runtime.nodeEnv,
      vercelEnv: runtime.vercelEnv,
      archiveSourceMode: runtime.archiveSourceMode,
    },
    summary: {
      ready: statuses.filter((item) => item.state === "ready").length,
      partial: statuses.filter((item) => item.state === "partial").length,
      missing: statuses.filter((item) => item.state === "missing").length,
    },
    details: detailsAllowed
      ? statuses.map((item) => ({
          id: item.id,
          state: item.state,
          missing: item.missing,
          nextAction: item.nextAction,
        }))
      : undefined,
  };

  return NextResponse.json(health, {
    status: health.ok ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
