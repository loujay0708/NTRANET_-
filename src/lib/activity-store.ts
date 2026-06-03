import "server-only";

import fs from "fs/promises";
import os from "os";
import path from "path";
import type { SessionUser } from "./access-policy";
import {
  hasCloudflareStore,
  readCloudflareStore,
  writeCloudflareStore,
} from "./cloudflare-store";
import type { RequestAuditContext } from "./request-context";

export type SessionActivityRecord = {
  userId: string;
  name: string;
  email: string;
  role: string;
  level: number;
  page: string;
  ipAddress: string;
  userAgent: string;
  locationLabel: string;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
};

type ActivityStoreData = {
  activities: SessionActivityRecord[];
};

type ClientLocation = {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  capturedAt?: string | null;
};

const localStorePath = path.join(
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "ntranet-vault")
    : path.join(process.cwd(), ".ntranet-vault"),
  "activity-store.json",
);

function canUseLocalStore() {
  return (
    hasCloudflareStore() ||
    process.env.NODE_ENV !== "production" ||
    process.env.NTRANET_EPHEMERAL_STORE === "1"
  );
}

function databaseRequiredError() {
  return new Error(
    "운영 환경에서 활성 사용자 추적을 영구 저장하려면 NTRANET_STORE_API_URL 또는 DATABASE_URL이 필요합니다.",
  );
}

function locationLabel(context: RequestAuditContext) {
  const parts = [
    context.geo.city,
    context.geo.region,
    context.geo.country,
  ].filter(Boolean);

  return parts.length ? parts.join(", ") : "location unavailable";
}

function rootAdminEmail() {
  return (
    process.env.NTRANET_ROOT_ADMIN_EMAIL?.trim().toLowerCase() ||
    "anseokkim@gmail.com"
  );
}

function rootAdminName() {
  return "김안석";
}

function isRepresentativeActivity(input: Pick<SessionActivityRecord, "userId" | "email" | "role">) {
  return (
    input.userId === "representative-root-admin" ||
    input.role === "Representative root admin" ||
    input.email.trim().toLowerCase() === rootAdminEmail()
  );
}

function normalizeActivityUser(user: SessionUser) {
  if (
    user.id !== "representative-root-admin" &&
    user.role !== "Representative root admin"
  ) {
    return user;
  }

  return {
    ...user,
    name: rootAdminName(),
    email: rootAdminEmail(),
  };
}

function normalizeActivityRecord(activity: SessionActivityRecord) {
  if (!isRepresentativeActivity(activity)) {
    return activity;
  }

  return {
    ...activity,
    name: rootAdminName(),
    email: rootAdminEmail(),
  } satisfies SessionActivityRecord;
}

function activityPersonKey(activity: Pick<SessionActivityRecord, "name" | "email" | "userId">) {
  const name = activity.name.trim().replace(/\s+/g, " ").toLowerCase();

  if (name) {
    return `name:${name}`;
  }

  const email = activity.email.trim().toLowerCase();

  if (email) {
    return `email:${email}`;
  }

  return `id:${activity.userId}`;
}

export function collapseSessionActivityByPerson(
  activities: SessionActivityRecord[],
  limit = activities.length,
) {
  const latestByPerson = new Map<string, SessionActivityRecord>();

  for (const activity of activities.map(normalizeActivityRecord)) {
    const key = activityPersonKey(activity);
    const current = latestByPerson.get(key);

    if (!current || activity.lastSeenAt.localeCompare(current.lastSeenAt) > 0) {
      latestByPerson.set(key, activity);
    }
  }

  return [...latestByPerson.values()]
    .toSorted((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, limit);
}

function validClientLocation(location?: ClientLocation | null) {
  if (!location) {
    return null;
  }

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const accuracy = Number(location.accuracy);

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
    latitude: latitude.toFixed(6),
    longitude: longitude.toFixed(6),
    accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? Math.round(accuracy) : null,
  };
}

function locationFields(context: RequestAuditContext, clientLocation?: ClientLocation | null) {
  const precise = validClientLocation(clientLocation);

  if (!precise) {
    return {
      label: locationLabel(context),
      latitude: context.geo.latitude,
      longitude: context.geo.longitude,
    };
  }

  const sourceLabel = precise.accuracy
    ? `browser geolocation ±${precise.accuracy}m`
    : "browser geolocation";
  const ipLabel = locationLabel(context);

  return {
    label: ipLabel === "location unavailable" ? sourceLabel : `${sourceLabel} / ${ipLabel}`,
    latitude: precise.latitude,
    longitude: precise.longitude,
  };
}

async function getSql() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return null;
  }

  const { neon } = await import("@neondatabase/serverless");
  return neon(databaseUrl);
}

async function readLocalData() {
  if (hasCloudflareStore()) {
    return readCloudflareStore<ActivityStoreData>("activity-store", {
      activities: [],
    });
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });

  try {
    return JSON.parse(await fs.readFile(localStorePath, "utf8")) as ActivityStoreData;
  } catch {
    const data = { activities: [] } satisfies ActivityStoreData;
    await writeLocalData(data);
    return data;
  }
}

async function writeLocalData(data: ActivityStoreData) {
  if (hasCloudflareStore()) {
    await writeCloudflareStore("activity-store", data);
    return;
  }

  await fs.writeFile(localStorePath, JSON.stringify(data, null, 2));
}

function activityFromRow(row: Record<string, unknown>): SessionActivityRecord {
  return {
    userId: String(row.user_id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role),
    level: Number(row.level),
    page: String(row.page),
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    locationLabel: String(row.location_label),
    country: row.country ? String(row.country) : null,
    region: row.region ? String(row.region) : null,
    city: row.city ? String(row.city) : null,
    latitude: row.latitude ? String(row.latitude) : null,
    longitude: row.longitude ? String(row.longitude) : null,
    timezone: row.timezone ? String(row.timezone) : null,
    firstSeenAt: String(row.first_seen_at),
    lastSeenAt: String(row.last_seen_at),
  };
}

async function ensureSqlSchema() {
  const sql = await getSql();

  if (!sql) {
    return null;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS session_activity (
      user_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      level INTEGER NOT NULL,
      page TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      location_label TEXT NOT NULL,
      country TEXT,
      region TEXT,
      city TEXT,
      latitude TEXT,
      longitude TEXT,
      timezone TEXT,
      first_seen_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS session_activity_last_seen_idx
    ON session_activity (last_seen_at DESC)
  `;

  return sql;
}

export async function recordSessionActivity(
  user: SessionUser,
  context: RequestAuditContext,
  page: string,
  clientLocation?: ClientLocation | null,
) {
  const now = new Date().toISOString();
  const normalizedUser = normalizeActivityUser(user);
  const location = locationFields(context, clientLocation);
  const activity = {
    userId: normalizedUser.id,
    name: normalizedUser.name,
    email: normalizedUser.email,
    role: normalizedUser.role,
    level: normalizedUser.level,
    page,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    locationLabel: location.label,
    country: context.geo.country,
    region: context.geo.region,
    city: context.geo.city,
    latitude: location.latitude,
    longitude: location.longitude,
    timezone: context.geo.timezone,
    firstSeenAt: now,
    lastSeenAt: now,
  } satisfies SessionActivityRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      INSERT INTO session_activity (
        user_id, name, email, role, level, page, ip_address, user_agent,
        location_label, country, region, city, latitude, longitude, timezone,
        first_seen_at, last_seen_at
      )
      VALUES (
        ${activity.userId},
        ${activity.name},
        ${activity.email},
        ${activity.role},
        ${activity.level},
        ${activity.page},
        ${activity.ipAddress},
        ${activity.userAgent},
        ${activity.locationLabel},
        ${activity.country},
        ${activity.region},
        ${activity.city},
        ${activity.latitude},
        ${activity.longitude},
        ${activity.timezone},
        ${activity.firstSeenAt},
        ${activity.lastSeenAt}
      )
      ON CONFLICT (user_id) DO UPDATE SET
        name = EXCLUDED.name,
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        level = EXCLUDED.level,
        page = EXCLUDED.page,
        ip_address = EXCLUDED.ip_address,
        user_agent = EXCLUDED.user_agent,
        location_label = EXCLUDED.location_label,
        country = EXCLUDED.country,
        region = EXCLUDED.region,
        city = EXCLUDED.city,
        latitude = EXCLUDED.latitude,
        longitude = EXCLUDED.longitude,
        timezone = EXCLUDED.timezone,
        last_seen_at = EXCLUDED.last_seen_at
    `;
    return activity;
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  const personKey = activityPersonKey(activity);
  const matchingActivities = data.activities.filter(
    (item) => activityPersonKey(normalizeActivityRecord(item)) === personKey,
  );
  const firstSeenAt =
    matchingActivities
      .toSorted((a, b) => a.firstSeenAt.localeCompare(b.firstSeenAt))[0]
      ?.firstSeenAt ?? activity.firstSeenAt;

  data.activities = [
    ...data.activities.filter(
      (item) => activityPersonKey(normalizeActivityRecord(item)) !== personKey,
    ),
    {
      ...activity,
      firstSeenAt,
    },
  ];

  await writeLocalData(data);
  return activity;
}

export async function listSessionActivity(limit = 200) {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM session_activity
      ORDER BY last_seen_at DESC
      LIMIT ${limit}
    `;
    return rows.map((row) =>
      normalizeActivityRecord(activityFromRow(row as Record<string, unknown>)),
    );
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.activities
    .map(normalizeActivityRecord)
    .toSorted((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, limit);
}

export async function listLatestSessionActivityByPerson(limit = 200) {
  return collapseSessionActivityByPerson(
    await listSessionActivity(Math.max(limit * 4, limit)),
    limit,
  );
}
