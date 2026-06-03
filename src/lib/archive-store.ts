import "server-only";

import crypto from "crypto";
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

export type ArchiveRevisionAction = "edit" | "revert";
export type ArchiveAccessRequestStatus = "pending" | "approved" | "denied";

export type ArchiveRevisionRecord = {
  id: string;
  documentId: string;
  folderId: string;
  title: string;
  content: string;
  version: number;
  action: ArchiveRevisionAction;
  previousRevisionId: string | null;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  ipAddress: string;
  userAgent: string;
  locationLabel: string;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
  createdAt: string;
};

export type ArchiveAuditEventRecord = {
  id: string;
  eventType: string;
  documentId: string | null;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  ipAddress: string;
  userAgent: string;
  locationLabel: string;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type ArchiveAccessRequestRecord = {
  id: string;
  documentId: string;
  title: string;
  archiveLevel: number;
  status: ArchiveAccessRequestStatus;
  requesterUserId: string;
  requesterName: string;
  requesterEmail: string;
  approverUserId: string | null;
  approverName: string | null;
  approverEmail: string | null;
  reason: string | null;
  decidedAt: string | null;
  ipAddress: string;
  userAgent: string;
  locationLabel: string;
  country: string | null;
  region: string | null;
  city: string | null;
  latitude: string | null;
  longitude: string | null;
  timezone: string | null;
  createdAt: string;
  updatedAt: string;
};

type ArchiveStoreData = {
  revisions: ArchiveRevisionRecord[];
  events: ArchiveAuditEventRecord[];
  accessRequests: ArchiveAccessRequestRecord[];
};

type SaveRevisionInput = {
  documentId: string;
  folderId: string;
  title: string;
  content: string;
  action?: ArchiveRevisionAction;
  previousRevisionId?: string | null;
};

const localStorePath = path.join(
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "ntranet-vault")
    : path.join(process.cwd(), ".ntranet-vault"),
  "archive-store.json",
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
    "운영 환경에서 아카이브 감사/버전 기록을 영구 저장하려면 NTRANET_STORE_API_URL 또는 DATABASE_URL이 필요합니다.",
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

function isRootAdminActor(input: {
  actorUserId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
}) {
  return (
    input.actorUserId === "representative-root-admin" ||
    input.actorEmail?.trim().toLowerCase() === rootAdminEmail() ||
    input.actorName?.includes("源") === true
  );
}

function actorFields(actor: SessionUser | null) {
  if (
    actor?.id === "representative-root-admin" ||
    actor?.role === "Representative root admin"
  ) {
    return {
      actorUserId: actor.id,
      actorName: rootAdminName(),
      actorEmail: rootAdminEmail(),
    };
  }

  return {
    actorUserId: actor?.id ?? null,
    actorName: actor?.name ?? null,
    actorEmail: actor?.email ?? null,
  };
}

function normalizeActor<T extends ArchiveRevisionRecord | ArchiveAuditEventRecord>(
  record: T,
) {
  if (!isRootAdminActor(record)) {
    return record;
  }

  return {
    ...record,
    actorName: rootAdminName(),
    actorEmail: rootAdminEmail(),
  };
}

function requestFields(context: RequestAuditContext) {
  return {
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    locationLabel: locationLabel(context),
    country: context.geo.country,
    region: context.geo.region,
    city: context.geo.city,
    latitude: context.geo.latitude,
    longitude: context.geo.longitude,
    timezone: context.geo.timezone,
  };
}

async function readLocalData() {
  if (hasCloudflareStore()) {
    return readCloudflareStore<ArchiveStoreData>("archive-store", {
      revisions: [],
      events: [],
      accessRequests: [],
    });
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });

  try {
    const data = JSON.parse(await fs.readFile(localStorePath, "utf8")) as Partial<ArchiveStoreData>;
    return {
      revisions: data.revisions ?? [],
      events: data.events ?? [],
      accessRequests: data.accessRequests ?? [],
    } satisfies ArchiveStoreData;
  } catch {
    const data = {
      revisions: [],
      events: [],
      accessRequests: [],
    } satisfies ArchiveStoreData;
    await writeLocalData(data);
    return data;
  }
}

async function writeLocalData(data: ArchiveStoreData) {
  if (hasCloudflareStore()) {
    await writeCloudflareStore("archive-store", data);
    return;
  }

  await fs.writeFile(localStorePath, JSON.stringify(data, null, 2));
}

async function getSql() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return null;
  }

  const { neon } = await import("@neondatabase/serverless");
  return neon(databaseUrl);
}

function parseMetadata(value: unknown) {
  if (!value) {
    return {};
  }

  if (typeof value === "object") {
    return value as Record<string, unknown>;
  }

  try {
    return JSON.parse(String(value)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function revisionFromRow(row: Record<string, unknown>): ArchiveRevisionRecord {
  const revision = {
    id: String(row.id),
    documentId: String(row.document_id),
    folderId: String(row.folder_id),
    title: String(row.title),
    content: String(row.content),
    version: Number(row.version),
    action: String(row.action) as ArchiveRevisionAction,
    previousRevisionId: row.previous_revision_id
      ? String(row.previous_revision_id)
      : null,
    actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
    actorName: row.actor_name ? String(row.actor_name) : null,
    actorEmail: row.actor_email ? String(row.actor_email) : null,
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    locationLabel: String(row.location_label),
    country: row.country ? String(row.country) : null,
    region: row.region ? String(row.region) : null,
    city: row.city ? String(row.city) : null,
    latitude: row.latitude ? String(row.latitude) : null,
    longitude: row.longitude ? String(row.longitude) : null,
    timezone: row.timezone ? String(row.timezone) : null,
    createdAt: String(row.created_at),
  } satisfies ArchiveRevisionRecord;

  return normalizeActor(revision);
}

function eventFromRow(row: Record<string, unknown>): ArchiveAuditEventRecord {
  const event = {
    id: String(row.id),
    eventType: String(row.event_type),
    documentId: row.document_id ? String(row.document_id) : null,
    actorUserId: row.actor_user_id ? String(row.actor_user_id) : null,
    actorName: row.actor_name ? String(row.actor_name) : null,
    actorEmail: row.actor_email ? String(row.actor_email) : null,
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    locationLabel: String(row.location_label),
    country: row.country ? String(row.country) : null,
    region: row.region ? String(row.region) : null,
    city: row.city ? String(row.city) : null,
    latitude: row.latitude ? String(row.latitude) : null,
    longitude: row.longitude ? String(row.longitude) : null,
    timezone: row.timezone ? String(row.timezone) : null,
    metadata: parseMetadata(row.metadata),
    createdAt: String(row.created_at),
  } satisfies ArchiveAuditEventRecord;

  return normalizeActor(event);
}

function accessRequestFromRow(row: Record<string, unknown>): ArchiveAccessRequestRecord {
  return {
    id: String(row.id),
    documentId: String(row.document_id),
    title: String(row.title),
    archiveLevel: Number(row.archive_level),
    status: String(row.status) as ArchiveAccessRequestStatus,
    requesterUserId: String(row.requester_user_id),
    requesterName: String(row.requester_name),
    requesterEmail: String(row.requester_email),
    approverUserId: row.approver_user_id ? String(row.approver_user_id) : null,
    approverName: row.approver_name ? String(row.approver_name) : null,
    approverEmail: row.approver_email ? String(row.approver_email) : null,
    reason: row.reason ? String(row.reason) : null,
    decidedAt: row.decided_at ? String(row.decided_at) : null,
    ipAddress: String(row.ip_address),
    userAgent: String(row.user_agent),
    locationLabel: String(row.location_label),
    country: row.country ? String(row.country) : null,
    region: row.region ? String(row.region) : null,
    city: row.city ? String(row.city) : null,
    latitude: row.latitude ? String(row.latitude) : null,
    longitude: row.longitude ? String(row.longitude) : null,
    timezone: row.timezone ? String(row.timezone) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function ensureSqlSchema() {
  const sql = await getSql();

  if (!sql) {
    return null;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS archive_revisions (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      folder_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      version INTEGER NOT NULL,
      action TEXT NOT NULL,
      previous_revision_id TEXT,
      actor_user_id TEXT,
      actor_name TEXT,
      actor_email TEXT,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      location_label TEXT NOT NULL,
      country TEXT,
      region TEXT,
      city TEXT,
      latitude TEXT,
      longitude TEXT,
      timezone TEXT,
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS archive_revisions_document_version_idx
    ON archive_revisions (document_id, version DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS archive_audit_events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      document_id TEXT,
      actor_user_id TEXT,
      actor_name TEXT,
      actor_email TEXT,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      location_label TEXT NOT NULL,
      country TEXT,
      region TEXT,
      city TEXT,
      latitude TEXT,
      longitude TEXT,
      timezone TEXT,
      metadata TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS archive_audit_events_created_idx
    ON archive_audit_events (created_at DESC)
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS archive_access_requests (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      title TEXT NOT NULL,
      archive_level INTEGER NOT NULL,
      status TEXT NOT NULL,
      requester_user_id TEXT NOT NULL,
      requester_name TEXT NOT NULL,
      requester_email TEXT NOT NULL,
      approver_user_id TEXT,
      approver_name TEXT,
      approver_email TEXT,
      reason TEXT,
      decided_at TEXT,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      location_label TEXT NOT NULL,
      country TEXT,
      region TEXT,
      city TEXT,
      latitude TEXT,
      longitude TEXT,
      timezone TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS archive_access_requests_requester_idx
    ON archive_access_requests (requester_user_id, document_id, status)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS archive_access_requests_updated_idx
    ON archive_access_requests (updated_at DESC)
  `;

  return sql;
}

export async function listArchiveRevisions(limit = 500) {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM archive_revisions
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((row) => revisionFromRow(row as Record<string, unknown>));
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.revisions
    .map(normalizeActor)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function listArchiveAuditEvents(limit = 300) {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM archive_audit_events
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows.map((row) => eventFromRow(row as Record<string, unknown>));
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.events
    .map(normalizeActor)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export async function listArchiveAccessRequests(limit = 300) {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM archive_access_requests
      ORDER BY updated_at DESC
      LIMIT ${limit}
    `;
    return rows.map((row) =>
      accessRequestFromRow(row as Record<string, unknown>),
    );
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.accessRequests
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit);
}

export async function hasApprovedArchiveAccess(
  user: SessionUser,
  documentId: string,
) {
  const requests = await listArchiveAccessRequests(1000);

  return requests.some(
    (request) =>
      request.requesterUserId === user.id &&
      request.documentId === documentId &&
      request.status === "approved",
  );
}

export async function ensureArchiveAccessRequest(
  input: {
    documentId: string;
    title: string;
    archiveLevel: number;
    reason?: string | null;
  },
  actor: SessionUser,
  context: RequestAuditContext,
) {
  const requests = await listArchiveAccessRequests(1000);
  const existing = requests.find(
    (request) =>
      request.requesterUserId === actor.id &&
      request.documentId === input.documentId &&
      request.status === "pending",
  );

  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  const request = {
    id: crypto.randomUUID(),
    documentId: input.documentId,
    title: input.title,
    archiveLevel: input.archiveLevel,
    status: "pending",
    requesterUserId: actor.id,
    requesterName: actor.name,
    requesterEmail: actor.email,
    approverUserId: null,
    approverName: null,
    approverEmail: null,
    reason: input.reason ?? null,
    decidedAt: null,
    ...requestFields(context),
    createdAt: now,
    updatedAt: now,
  } satisfies ArchiveAccessRequestRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      INSERT INTO archive_access_requests (
        id, document_id, title, archive_level, status, requester_user_id,
        requester_name, requester_email, approver_user_id, approver_name,
        approver_email, reason, decided_at, ip_address, user_agent,
        location_label, country, region, city, latitude, longitude, timezone,
        created_at, updated_at
      )
      VALUES (
        ${request.id},
        ${request.documentId},
        ${request.title},
        ${request.archiveLevel},
        ${request.status},
        ${request.requesterUserId},
        ${request.requesterName},
        ${request.requesterEmail},
        ${request.approverUserId},
        ${request.approverName},
        ${request.approverEmail},
        ${request.reason},
        ${request.decidedAt},
        ${request.ipAddress},
        ${request.userAgent},
        ${request.locationLabel},
        ${request.country},
        ${request.region},
        ${request.city},
        ${request.latitude},
        ${request.longitude},
        ${request.timezone},
        ${request.createdAt},
        ${request.updatedAt}
      )
    `;
  } else {
    if (!canUseLocalStore()) {
      throw databaseRequiredError();
    }

    const data = await readLocalData();
    data.accessRequests.push(request);
    await writeLocalData(data);
  }

  await recordArchiveAuditEvent({
    eventType: "archive.access.requested",
    documentId: request.documentId,
    actor,
    context,
    metadata: {
      requestId: request.id,
      archiveLevel: request.archiveLevel,
      title: request.title,
    },
  });

  return request;
}

export async function decideArchiveAccessRequest(
  requestId: string,
  decision: Exclude<ArchiveAccessRequestStatus, "pending">,
  actor: SessionUser,
  context: RequestAuditContext,
) {
  const requests = await listArchiveAccessRequests(1000);
  const target = requests.find((request) => request.id === requestId);

  if (!target) {
    throw new Error("승인 요청을 찾을 수 없습니다.");
  }

  const now = new Date().toISOString();
  const decided = {
    ...target,
    status: decision,
    approverUserId: actor.id,
    approverName: actor.name,
    approverEmail: actor.email,
    decidedAt: now,
    updatedAt: now,
  } satisfies ArchiveAccessRequestRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      UPDATE archive_access_requests
      SET
        status = ${decided.status},
        approver_user_id = ${decided.approverUserId},
        approver_name = ${decided.approverName},
        approver_email = ${decided.approverEmail},
        decided_at = ${decided.decidedAt},
        updated_at = ${decided.updatedAt}
      WHERE id = ${decided.id}
    `;
  } else {
    if (!canUseLocalStore()) {
      throw databaseRequiredError();
    }

    const data = await readLocalData();
    data.accessRequests = data.accessRequests.map((request) =>
      request.id === requestId ? decided : request,
    );
    await writeLocalData(data);
  }

  await recordArchiveAuditEvent({
    eventType: `archive.access.${decision}`,
    documentId: decided.documentId,
    actor,
    context,
    metadata: {
      requestId: decided.id,
      requesterUserId: decided.requesterUserId,
      requesterName: decided.requesterName,
      archiveLevel: decided.archiveLevel,
    },
  });

  return decided;
}

async function latestVersionFor(documentId: string) {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT version FROM archive_revisions
      WHERE document_id = ${documentId}
      ORDER BY version DESC
      LIMIT 1
    `;
    return Number(rows[0]?.version ?? 0);
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  return data.revisions
    .filter((revision) => revision.documentId === documentId)
    .reduce((highest, revision) => Math.max(highest, revision.version), 0);
}

export async function recordArchiveAuditEvent(input: {
  eventType: string;
  documentId?: string | null;
  actor: SessionUser | null;
  context: RequestAuditContext;
  metadata?: Record<string, unknown>;
}) {
  const now = new Date().toISOString();
  const event = {
    id: crypto.randomUUID(),
    eventType: input.eventType,
    documentId: input.documentId ?? null,
    ...actorFields(input.actor),
    ...requestFields(input.context),
    metadata: input.metadata ?? {},
    createdAt: now,
  } satisfies ArchiveAuditEventRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      INSERT INTO archive_audit_events (
        id, event_type, document_id, actor_user_id, actor_name, actor_email,
        ip_address, user_agent, location_label, country, region, city,
        latitude, longitude, timezone, metadata, created_at
      )
      VALUES (
        ${event.id},
        ${event.eventType},
        ${event.documentId},
        ${event.actorUserId},
        ${event.actorName},
        ${event.actorEmail},
        ${event.ipAddress},
        ${event.userAgent},
        ${event.locationLabel},
        ${event.country},
        ${event.region},
        ${event.city},
        ${event.latitude},
        ${event.longitude},
        ${event.timezone},
        ${JSON.stringify(event.metadata)},
        ${event.createdAt}
      )
    `;
    return event;
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  data.events.push(event);
  await writeLocalData(data);
  return event;
}

export async function saveArchiveRevision(
  input: SaveRevisionInput,
  actor: SessionUser,
  context: RequestAuditContext,
) {
  const now = new Date().toISOString();
  const version = (await latestVersionFor(input.documentId)) + 1;
  const revision = {
    id: crypto.randomUUID(),
    documentId: input.documentId,
    folderId: input.folderId,
    title: input.title.trim() || "Untitled archive document",
    content: input.content,
    version,
    action: input.action ?? "edit",
    previousRevisionId: input.previousRevisionId ?? null,
    ...actorFields(actor),
    ...requestFields(context),
    createdAt: now,
  } satisfies ArchiveRevisionRecord;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      INSERT INTO archive_revisions (
        id, document_id, folder_id, title, content, version, action,
        previous_revision_id, actor_user_id, actor_name, actor_email,
        ip_address, user_agent, location_label, country, region, city,
        latitude, longitude, timezone, created_at
      )
      VALUES (
        ${revision.id},
        ${revision.documentId},
        ${revision.folderId},
        ${revision.title},
        ${revision.content},
        ${revision.version},
        ${revision.action},
        ${revision.previousRevisionId},
        ${revision.actorUserId},
        ${revision.actorName},
        ${revision.actorEmail},
        ${revision.ipAddress},
        ${revision.userAgent},
        ${revision.locationLabel},
        ${revision.country},
        ${revision.region},
        ${revision.city},
        ${revision.latitude},
        ${revision.longitude},
        ${revision.timezone},
        ${revision.createdAt}
      )
    `;
  } else {
    if (!canUseLocalStore()) {
      throw databaseRequiredError();
    }

    const data = await readLocalData();
    data.revisions.push(revision);
    await writeLocalData(data);
  }

  await recordArchiveAuditEvent({
    eventType: `archive.revision.${revision.action}`,
    documentId: revision.documentId,
    actor,
    context,
    metadata: {
      revisionId: revision.id,
      version: revision.version,
      title: revision.title,
      previousRevisionId: revision.previousRevisionId,
    },
  });

  return revision;
}

export async function revertArchiveRevision(
  documentId: string,
  revisionId: string,
  actor: SessionUser,
  context: RequestAuditContext,
) {
  const revisions = await listArchiveRevisions(1000);
  const target = revisions.find(
    (revision) =>
      revision.id === revisionId && revision.documentId === documentId,
  );

  if (!target) {
    throw new Error("복원할 버전을 찾을 수 없습니다.");
  }

  return saveArchiveRevision(
    {
      documentId,
      folderId: target.folderId,
      title: target.title,
      content: target.content,
      action: "revert",
      previousRevisionId: target.id,
    },
    actor,
    context,
  );
}
