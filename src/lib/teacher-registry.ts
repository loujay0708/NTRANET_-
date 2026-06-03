import "server-only";

import crypto from "crypto";

export type AllowedTeacher = {
  name: string;
  title: string;
  status?: "active" | "leave";
  note?: string;
};

function getSecret() {
  const secret = process.env.NTRANET_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("NTRANET_SESSION_SECRET must be at least 32 characters.");
  }

  return secret;
}

export function normalizeTeacherName(name: string) {
  return name.replace(/\s+/g, "").trim().toLowerCase();
}

const defaultAllowedTeachers = [
  { name: "김영록", title: "이사장" },
  { name: "최진교", title: "교장" },
  { name: "변문주", title: "교감" },
  { name: "최정인", title: "교사" },
  { name: "이성우", title: "부장" },
  { name: "임소연", title: "교사" },
  { name: "정효진", title: "교사" },
  { name: "강린아", title: "교사" },
  { name: "최혜인", title: "교사" },
  { name: "문성준", title: "교사" },
  { name: "남지수", title: "교사" },
  { name: "김민지", title: "교사" },
  { name: "Jannat shrey", title: "교사" },
  { name: "Mohammed iqbal khazi", title: "교사" },
  { name: "Ahmadova Rahil", title: "교사" },
] satisfies AllowedTeacher[];

function parseAllowedTeachers() {
  const encoded = process.env.NTRANET_ALLOWED_TEACHERS_B64;
  const raw = encoded ? Buffer.from(encoded, "base64url").toString("utf8") : "";

  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as AllowedTeacher[];
  } catch {
    return [];
  }
}

function mergeAllowedTeachers(customTeachers: AllowedTeacher[]) {
  const merged = new Map<string, AllowedTeacher>();

  for (const teacher of [...defaultAllowedTeachers, ...customTeachers]) {
    merged.set(normalizeTeacherName(teacher.name), teacher);
  }

  return [...merged.values()];
}

export function listAllowedTeachers() {
  return mergeAllowedTeachers(parseAllowedTeachers());
}

export function createTeacherId(teacher: AllowedTeacher) {
  return crypto
    .createHmac("sha256", getSecret())
    .update(normalizeTeacherName(teacher.name))
    .digest("base64url")
    .slice(0, 18);
}
