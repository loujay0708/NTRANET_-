import "server-only";

import { headers } from "next/headers";

export type RequestAuditContext = {
  ipAddress: string;
  userAgent: string;
  geo: {
    continent: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    latitude: string | null;
    longitude: string | null;
    timezone: string | null;
    postalCode: string | null;
  };
};

function cleanHeaderValue(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    return decodeURIComponent(value.trim());
  } catch {
    return value.trim();
  }
}

function firstIp(value: string | null) {
  return cleanHeaderValue(value)?.split(",")[0]?.trim() || null;
}

export async function getRequestAuditContext() {
  const headerStore = await headers();
  const ipAddress =
    firstIp(headerStore.get("x-vercel-forwarded-for")) ??
    firstIp(headerStore.get("x-forwarded-for")) ??
    firstIp(headerStore.get("x-real-ip")) ??
    firstIp(headerStore.get("cf-connecting-ip")) ??
    "unknown";

  return {
    ipAddress,
    userAgent: cleanHeaderValue(headerStore.get("user-agent")) ?? "unknown",
    geo: {
      continent: cleanHeaderValue(headerStore.get("x-vercel-ip-continent")),
      country: cleanHeaderValue(headerStore.get("x-vercel-ip-country")),
      region: cleanHeaderValue(headerStore.get("x-vercel-ip-country-region")),
      city: cleanHeaderValue(headerStore.get("x-vercel-ip-city")),
      latitude: cleanHeaderValue(headerStore.get("x-vercel-ip-latitude")),
      longitude: cleanHeaderValue(headerStore.get("x-vercel-ip-longitude")),
      timezone: cleanHeaderValue(headerStore.get("x-vercel-ip-timezone")),
      postalCode: cleanHeaderValue(headerStore.get("x-vercel-ip-postal-code")),
    },
  } satisfies RequestAuditContext;
}

export function formatAuditLocation(context: RequestAuditContext) {
  const parts = [
    context.geo.city,
    context.geo.region,
    context.geo.country,
  ].filter(Boolean);

  return parts.length ? parts.join(", ") : "location unavailable";
}
