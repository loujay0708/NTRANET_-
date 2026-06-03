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
import type {
  IntranetContentData,
  IntranetEventCategory,
  IntranetEventRecord,
  IntranetPostRecord,
  IntranetPostType,
  IntranetResourceRecord,
} from "./intranet-content-types";

type CreatePostInput = {
  type: IntranetPostType;
  subject: string;
  title: string;
  date: string;
  due?: string;
  summary: string;
  attachment?: string;
  attachmentUrl?: string;
  attachmentMimeType?: string;
};

type CreateEventInput = {
  title: string;
  date: string;
  time: string;
  category: IntranetEventCategory;
};

type CreateResourceInput = {
  subject: string;
  title: string;
  fileName: string;
  fileUrl?: string;
  mimeType?: string;
  size?: number;
  note: string;
};

const storeKey = "intranet-content-store";
function emptyContent() {
  return {
    posts: [],
    events: [],
    resources: [],
  } satisfies IntranetContentData;
}

const localStorePath = path.join(
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "ntranet-vault")
    : path.join(process.cwd(), ".ntranet-vault"),
  "intranet-content-store.json",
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
    "운영 환경에서 교사 게시물/일정/자료를 영구 저장하려면 NTRANET_STORE_API_URL 또는 DATABASE_URL을 설정해야 합니다.",
  );
}

function normalizeData(data: Partial<IntranetContentData> | null | undefined) {
  return {
    posts: data?.posts ?? [],
    events: data?.events ?? [],
    resources: data?.resources ?? [],
  } satisfies IntranetContentData;
}

async function readDataForList() {
  if (hasCloudflareStore()) {
    try {
      return normalizeData(
        await readCloudflareStore<IntranetContentData>(storeKey, emptyContent()),
      );
    } catch {
      return emptyContent();
    }
  }

  if (!canUseLocalStore()) {
    return emptyContent();
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });

  try {
    return normalizeData(
      JSON.parse(await fs.readFile(localStorePath, "utf8")) as Partial<IntranetContentData>,
    );
  } catch {
    const data = emptyContent();
    await writeLocalData(data);
    return data;
  }
}

async function readDataForWrite() {
  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  return readDataForList();
}

async function writeLocalData(data: IntranetContentData) {
  if (hasCloudflareStore()) {
    await writeCloudflareStore(storeKey, data);
    return;
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });
  await fs.writeFile(localStorePath, JSON.stringify(data, null, 2));
}

function idFor(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sortLatest<T extends { createdAt?: string; date?: string; updatedAt?: string }>(items: T[]) {
  return items.toSorted((a, b) =>
    (b.updatedAt ?? b.createdAt ?? b.date ?? "").localeCompare(
      a.updatedAt ?? a.createdAt ?? a.date ?? "",
    ),
  );
}

export async function listIntranetContent() {
  const data = await readDataForList();

  return {
    posts: sortLatest(data.posts),
    events: sortLatest(data.events),
    resources: sortLatest(data.resources),
  } satisfies IntranetContentData;
}

export async function createIntranetPost(input: CreatePostInput, actor: SessionUser) {
  const now = new Date().toISOString();
  const record = {
    id: idFor("teacher-post"),
    type: input.type,
    subject: input.subject,
    teacher: actor.name,
    title: input.title,
    date: input.date,
    due: input.due || undefined,
    summary: input.summary || "교사 등록 게시물입니다.",
    attachment: input.attachment || undefined,
    attachmentUrl: input.attachmentUrl || undefined,
    attachmentMimeType: input.attachmentMimeType || undefined,
    createdByUserId: actor.id,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  } satisfies IntranetPostRecord;
  const data = await readDataForWrite();
  data.posts = [record, ...data.posts].slice(0, 500);
  await writeLocalData(data);
  return record;
}

export async function createIntranetEvent(input: CreateEventInput, actor: SessionUser) {
  const now = new Date().toISOString();
  const record = {
    id: idFor("teacher-event"),
    title: input.title,
    date: input.date,
    time: input.time || "16:00",
    category: input.category,
    owner: actor.name,
    createdByUserId: actor.id,
    createdAt: now,
    updatedAt: now,
  } satisfies IntranetEventRecord;
  const data = await readDataForWrite();
  data.events = [record, ...data.events].slice(0, 500);
  await writeLocalData(data);
  return record;
}

export async function createIntranetResource(input: CreateResourceInput, actor: SessionUser) {
  const now = new Date().toISOString();
  const resource = {
    id: idFor("teacher-resource"),
    subject: input.subject,
    title: input.title,
    fileName: input.fileName || "첨부 파일 없음",
    fileUrl: input.fileUrl || undefined,
    mimeType: input.mimeType || undefined,
    size: input.size,
    note: input.note || "자료 설명이 입력되지 않았습니다.",
    createdAt: new Date().toLocaleString("ko-KR"),
    teacher: actor.name,
    createdByUserId: actor.id,
    updatedAt: now,
  } satisfies IntranetResourceRecord;
  const post = {
    id: resource.id,
    type: "자료",
    subject: resource.subject,
    teacher: actor.name,
    title: resource.title,
    date: now.slice(0, 10),
    summary: resource.note,
    attachment: resource.fileName,
    attachmentUrl: resource.fileUrl,
    attachmentMimeType: resource.mimeType,
    createdByUserId: actor.id,
    createdByName: actor.name,
    createdAt: now,
    updatedAt: now,
  } satisfies IntranetPostRecord;
  const data = await readDataForWrite();
  data.resources = [resource, ...data.resources].slice(0, 500);
  data.posts = [post, ...data.posts].slice(0, 500);
  await writeLocalData(data);
  return { resource, post };
}
