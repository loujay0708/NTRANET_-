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

type GeoContext = RequestAuditContext["geo"];

type CachedIpGeo = {
  expiresAt: number;
  geo: Partial<GeoContext> | null;
};

const ipGeoCache = new Map<string, CachedIpGeo>();
const ipGeoCacheTtlMs = 1000 * 60 * 60 * 12;

function normalizeIp(ipAddress: string) {
  return ipAddress.replace(/^::ffff:/, "").trim();
}

function isPrivateOrUnavailableIp(ipAddress: string) {
  const ip = normalizeIp(ipAddress).toLowerCase();

  if (!ip || ip === "unknown" || ip === "::1" || ip === "localhost") {
    return true;
  }

  if (
    ip.startsWith("10.") ||
    ip.startsWith("127.") ||
    ip.startsWith("169.254.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("fc") ||
    ip.startsWith("fd") ||
    ip.startsWith("fe80:")
  ) {
    return true;
  }

  const parts = ip.split(".").map((part) => Number(part));

  if (parts.length === 4 && parts.every((part) => Number.isInteger(part))) {
    const [first, second] = parts;

    if (first === 172 && second >= 16 && second <= 31) {
      return true;
    }
  }

  return false;
}

function validCoordinate(latitude: unknown, longitude: unknown) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function hasCoordinates(geo: { latitude?: string | null; longitude?: string | null }) {
  return validCoordinate(geo.latitude, geo.longitude);
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function coordinateValue(value: unknown) {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed.toFixed(6) : null;
}

function parseIpGeoPayload(payload: Record<string, unknown>) {
  if (payload.success === false) {
    return null;
  }

  const loc =
    typeof payload.loc === "string" ? payload.loc.split(",").map((part) => part.trim()) : [];
  const latitude = payload.latitude ?? payload.lat ?? loc[0];
  const longitude = payload.longitude ?? payload.lon ?? payload.lng ?? loc[1];
  const timezone =
    typeof payload.timezone === "object" && payload.timezone
      ? (payload.timezone as Record<string, unknown>).id
      : payload.timezone;

  if (!validCoordinate(latitude, longitude)) {
    return null;
  }

  return {
    continent: stringValue(payload.continent_code ?? payload.continent),
    country: stringValue(payload.country_code ?? payload.countryCode ?? payload.country),
    region: stringValue(payload.region ?? payload.regionName),
    city: stringValue(payload.city),
    latitude: coordinateValue(latitude),
    longitude: coordinateValue(longitude),
    timezone: stringValue(timezone),
    postalCode: stringValue(payload.postal ?? payload.zip),
  } satisfies Partial<GeoContext>;
}

function ipGeoLookupUrls(ipAddress: string) {
  const configured = process.env.NTRANET_IP_GEOLOOKUP_URL?.trim();

  if (configured) {
    const url = configured.includes("{ip}")
      ? configured.replaceAll("{ip}", encodeURIComponent(ipAddress))
      : `${configured.replace(/\/$/, "")}/${encodeURIComponent(ipAddress)}`;
    return [url];
  }

  return [
    `https://ipwho.is/${encodeURIComponent(ipAddress)}`,
    `https://ipapi.co/${encodeURIComponent(ipAddress)}/json/`,
  ];
}

async function lookupIpGeo(ipAddress: string) {
  const ip = normalizeIp(ipAddress);

  if (
    process.env.NTRANET_DISABLE_IP_GEOLOOKUP === "1" ||
    isPrivateOrUnavailableIp(ip)
  ) {
    return null;
  }

  const cached = ipGeoCache.get(ip);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.geo;
  }

  try {
    for (const url of ipGeoLookupUrls(ip)) {
      const response = await fetch(url, {
        cache: "no-store",
        headers: {
          "User-Agent": "NTRANET/1.0",
        },
        signal: AbortSignal.timeout(2500),
      });

      if (!response.ok) {
        continue;
      }

      const payload = (await response.json()) as Record<string, unknown>;
      const geo = parseIpGeoPayload(payload);

      if (geo) {
        ipGeoCache.set(ip, {
          expiresAt: Date.now() + ipGeoCacheTtlMs,
          geo,
        });
        return geo;
      }
    }

    ipGeoCache.set(ip, {
      expiresAt: Date.now() + 1000 * 60 * 10,
      geo: null,
    });
    return null;
  } catch {
    ipGeoCache.set(ip, {
      expiresAt: Date.now() + 1000 * 60 * 10,
      geo: null,
    });
    return null;
  }
}

function mergeGeoWithFallback(geo: GeoContext, fallback: Partial<GeoContext> | null) {
  if (!fallback) {
    return geo;
  }

  const useFallbackCoordinates = !hasCoordinates(geo) && hasCoordinates(fallback);

  return {
    continent: geo.continent ?? fallback.continent ?? null,
    country: geo.country ?? fallback.country ?? null,
    region: geo.region ?? fallback.region ?? null,
    city: geo.city ?? fallback.city ?? null,
    latitude: useFallbackCoordinates ? (fallback.latitude ?? null) : geo.latitude,
    longitude: useFallbackCoordinates ? (fallback.longitude ?? null) : geo.longitude,
    timezone: geo.timezone ?? fallback.timezone ?? null,
    postalCode: geo.postalCode ?? fallback.postalCode ?? null,
  } satisfies GeoContext;
}

export async function getRequestAuditContext() {
  const headerStore = await headers();
  const ipAddress =
    firstIp(headerStore.get("x-vercel-forwarded-for")) ??
    firstIp(headerStore.get("x-forwarded-for")) ??
    firstIp(headerStore.get("x-real-ip")) ??
    firstIp(headerStore.get("cf-connecting-ip")) ??
    "unknown";
  const headerGeo = {
    continent: cleanHeaderValue(headerStore.get("x-vercel-ip-continent")),
    country: cleanHeaderValue(headerStore.get("x-vercel-ip-country")),
    region: cleanHeaderValue(headerStore.get("x-vercel-ip-country-region")),
    city: cleanHeaderValue(headerStore.get("x-vercel-ip-city")),
    latitude: cleanHeaderValue(headerStore.get("x-vercel-ip-latitude")),
    longitude: cleanHeaderValue(headerStore.get("x-vercel-ip-longitude")),
    timezone: cleanHeaderValue(headerStore.get("x-vercel-ip-timezone")),
    postalCode: cleanHeaderValue(headerStore.get("x-vercel-ip-postal-code")),
  } satisfies GeoContext;
  const fallbackGeo = hasCoordinates(headerGeo)
    ? null
    : await lookupIpGeo(ipAddress);

  return {
    ipAddress,
    userAgent: cleanHeaderValue(headerStore.get("user-agent")) ?? "unknown",
    geo: mergeGeoWithFallback(headerGeo, fallbackGeo),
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
