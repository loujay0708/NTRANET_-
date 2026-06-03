import "server-only";

import crypto from "crypto";

export type ArchiveEntryTarget = {
  id: string;
  label: string;
  view: "home";
  description: string;
  clickCount: number;
};

export type ArchiveEntryRotation = {
  dateKey: string;
  nextRotationAt: string;
};

const kstOffsetMs = 9 * 60 * 60 * 1000;

export const archiveEntryTargets = [
  {
    id: "notice-sync-status",
    label: "공지 동기화 상태값",
    view: "home",
    description: "홈 > 시스템 상태 > 공지 동기화 행의 상태 텍스트",
    clickCount: 5,
  },
  {
    id: "resource-folder-count",
    label: "자료실 폴더 수",
    view: "home",
    description: "홈 > 시스템 상태 > 자료실 행의 폴더 수 텍스트",
    clickCount: 5,
  },
  {
    id: "system-check-dot",
    label: "시스템 점검 표시점",
    view: "home",
    description: "홈 > 시스템 상태 > 시스템 점검 행의 작은 상태 표시점",
    clickCount: 5,
  },
] satisfies ArchiveEntryTarget[];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function kstDateParts(date = new Date()) {
  const kst = new Date(date.getTime() + kstOffsetMs);

  return {
    year: kst.getUTCFullYear(),
    month: kst.getUTCMonth() + 1,
    day: kst.getUTCDate(),
  };
}

export function getArchiveEntryRotation(date = new Date()): ArchiveEntryRotation {
  const parts = kstDateParts(date);
  const dateKey = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  const nextKstMidnightUtc = Date.UTC(parts.year, parts.month - 1, parts.day + 1) - kstOffsetMs;

  return {
    dateKey,
    nextRotationAt: new Date(nextKstMidnightUtc).toISOString(),
  };
}

function rotationSeed() {
  return (
    process.env.NTRANET_ARCHIVE_ENTRY_SEED ??
    process.env.NTRANET_SESSION_SECRET ??
    process.env.NTRANET_ROOT_ADMIN_EMAIL ??
    "ntranet-archive-entry"
  );
}

export function getCurrentArchiveEntryTarget(date = new Date()) {
  const rotation = getArchiveEntryRotation(date);
  const digest = crypto
    .createHmac("sha256", rotationSeed())
    .update(rotation.dateKey)
    .digest();
  const index = digest.readUInt32BE(0) % archiveEntryTargets.length;

  return {
    target: archiveEntryTargets[index],
    rotation,
  };
}
