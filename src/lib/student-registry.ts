import "server-only";

import crypto from "crypto";

export type AllowedStudent = {
  name: string;
  cohort: string;
  grade: string;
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

export function normalizeStudentName(name: string) {
  return name.replace(/\s+/g, "").trim();
}

function parseAllowedStudents() {
  const encoded = process.env.NTRANET_ALLOWED_STUDENTS_B64;
  const raw = encoded ? Buffer.from(encoded, "base64url").toString("utf8") : "";

  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as AllowedStudent[];
  } catch {
    return [];
  }
}

export function listAllowedStudents() {
  return parseAllowedStudents();
}

export function allowedStudentsCount() {
  return parseAllowedStudents().length;
}

export function findAllowedStudent(name: string) {
  const normalized = normalizeStudentName(name);

  return parseAllowedStudents().find(
    (student) => normalizeStudentName(student.name) === normalized,
  );
}

export function createSubjectId(student: AllowedStudent) {
  return crypto
    .createHmac("sha256", getSecret())
    .update(
      `${normalizeStudentName(student.name)}:${student.cohort}:${student.grade}`,
    )
    .digest("base64url")
    .slice(0, 18);
}
