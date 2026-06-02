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
) {
  const now = new Date().toISOString();
  const activity = {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    level: user.level,
    page,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    locationLabel: locationLabel(context),
    country: context.geo.country,
    region: context.geo.region,
    city: context.geo.city,
    latitude: context.geo.latitude,
    longitude: context.geo.longitude,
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
  const existing = data.activities.findIndex((item) => item.userId === user.id);

  if (existing >= 0) {
    data.activities[existing] = {
      ...activity,
      firstSeenAt: data.activities[existing].firstSeenAt,
    };
  } else {
    data.activities.push(activity);
  }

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
    return rows.map((row) => activityFromRow(row as Record<string, unknown>));
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.activities
    .toSorted((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .slice(0, limit);
}
