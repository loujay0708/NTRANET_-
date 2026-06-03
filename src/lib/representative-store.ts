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

export type RepresentativeAuthorityRecord = {
  id: "current";
  name: string;
  email: string | null;
  transferredByUserId: string | null;
  transferredByName: string | null;
  transferredByEmail: string | null;
  ipAddress: string;
  userAgent: string;
  locationLabel: string;
  createdAt: string;
  updatedAt: string;
};

type RepresentativeStoreData = {
  authority: RepresentativeAuthorityRecord | null;
};

const localStorePath = path.join(
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "ntranet-vault")
    : path.join(process.cwd(), ".ntranet-vault"),
  "representative-store.json",
);

function bootstrapAuthority() {
  const now = new Date().toISOString();

  return {
    id: "current",
    name: process.env.NTRANET_ROOT_ADMIN_NAME?.trim() || "김안석",
    email: process.env.NTRANET_ROOT_ADMIN_EMAIL || null,
    transferredByUserId: null,
    transferredByName: null,
    transferredByEmail: null,
    ipAddress: "bootstrap",
    userAgent: "environment",
    locationLabel: "environment bootstrap",
    createdAt: now,
    updatedAt: now,
  } satisfies RepresentativeAuthorityRecord;
}

function canUseLocalStore() {
  return (
    hasCloudflareStore() ||
    process.env.NODE_ENV !== "production" ||
    process.env.NTRANET_EPHEMERAL_STORE === "1"
  );
}

function databaseRequiredError() {
  return new Error(
    "운영 환경에서 대표 권한 이전을 영구 저장하려면 NTRANET_STORE_API_URL 또는 DATABASE_URL이 필요합니다.",
  );
}

function normalizeEmail(email: string | null) {
  return email?.trim().toLowerCase() || null;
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
    return readCloudflareStore<RepresentativeStoreData>(
      "representative-store",
      { authority: null },
    );
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });

  try {
    const data = JSON.parse(
      await fs.readFile(localStorePath, "utf8"),
    ) as Partial<RepresentativeStoreData>;
    return {
      authority: data.authority ?? null,
    } satisfies RepresentativeStoreData;
  } catch {
    const data = { authority: null } satisfies RepresentativeStoreData;
    await writeLocalData(data);
    return data;
  }
}

async function writeLocalData(data: RepresentativeStoreData) {
  if (hasCloudflareStore()) {
    await writeCloudflareStore("representative-store", data);
    return;
  }

  await fs.writeFile(localStorePath, JSON.stringify(data, null, 2));
}

function authorityFromRow(row: Record<string, unknown>) {
  return {
    id: "current",
    name: String(row.name),
    email: row.email ? String(row.email) : null,
    transferredByUserId: row.transferred_by_user_id
      ? String(row.transferred_by_user_id)
      : null,
    transferredByName: row.transferred_by_name
      ? String(row.transferred_by_name)
      : null,
    transferredByEmail: row.transferred_by_email
      ? String(row.transferred_by_email)
      : null,
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    locationLabel: String(row.location_label),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  } satisfies RepresentativeAuthorityRecord;
}

async function ensureSqlSchema() {
  const sql = await getSql();

  if (!sql) {
    return null;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS representative_authority (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      transferred_by_user_id TEXT,
      transferred_by_name TEXT,
      transferred_by_email TEXT,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      location_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;

  return sql;
}

export async function getRepresentativeAuthority() {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM representative_authority
      WHERE id = 'current'
      LIMIT 1
    `;

    return rows[0]
      ? authorityFromRow(rows[0] as Record<string, unknown>)
      : bootstrapAuthority();
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.authority ?? bootstrapAuthority();
}

export async function transferRepresentativeAuthority(input: {
  name: string;
  email: string | null;
  actor: SessionUser;
  context: RequestAuditContext;
}) {
  const now = new Date().toISOString();
  const previous = await getRepresentativeAuthority();
  const authority = {
    id: "current",
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    transferredByUserId: input.actor.id,
    transferredByName: input.actor.name,
    transferredByEmail: input.actor.email,
    ipAddress: input.context.ipAddress,
    userAgent: input.context.userAgent,
    locationLabel: locationLabel(input.context),
    createdAt: previous.createdAt,
    updatedAt: now,
  } satisfies RepresentativeAuthorityRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      INSERT INTO representative_authority (
        id, name, email, transferred_by_user_id, transferred_by_name,
        transferred_by_email, ip_address, user_agent, location_label,
        created_at, updated_at
      )
      VALUES (
        ${authority.id},
        ${authority.name},
        ${authority.email},
        ${authority.transferredByUserId},
        ${authority.transferredByName},
        ${authority.transferredByEmail},
        ${authority.ipAddress},
        ${authority.userAgent},
        ${authority.locationLabel},
        ${authority.createdAt},
        ${authority.updatedAt}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        email = EXCLUDED.email,
        transferred_by_user_id = EXCLUDED.transferred_by_user_id,
        transferred_by_name = EXCLUDED.transferred_by_name,
        transferred_by_email = EXCLUDED.transferred_by_email,
        ip_address = EXCLUDED.ip_address,
        user_agent = EXCLUDED.user_agent,
        location_label = EXCLUDED.location_label,
        updated_at = EXCLUDED.updated_at
    `;
    return authority;
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  await writeLocalData({ authority });
  return authority;
}
