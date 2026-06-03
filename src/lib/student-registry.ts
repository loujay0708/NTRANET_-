import "server-only";

import crypto from "crypto";
import {
  defaultAllowedStudents,
  sortAllowedStudentsByName,
  type AllowedStudent,
} from "./student-roster";

export type { AllowedStudent } from "./student-roster";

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

const forcedStudentCorrections = [
  { name: "신주원", cohort: "1기", grade: "고1", note: "여" },
  { name: "이승준", cohort: "1기", grade: "고1" },
  { name: "황서영", cohort: "1기", grade: "고1", note: "여" },
  { name: "황승현", cohort: "1기", grade: "20살" },
  { name: "김준우", cohort: "3기", grade: "고1", note: "남" },
  { name: "정문교", cohort: "3기", grade: "중3", note: "남" },
] satisfies AllowedStudent[];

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

function mergeAllowedStudents(customStudents: AllowedStudent[]) {
  const merged = new Map<string, AllowedStudent>();

  for (const student of [...defaultAllowedStudents, ...customStudents]) {
    merged.set(normalizeStudentName(student.name), student);
  }

  for (const correction of forcedStudentCorrections) {
    merged.set(normalizeStudentName(correction.name), correction);
  }

  return sortAllowedStudentsByName([...merged.values()]);
}

export function listAllowedStudents() {
  return mergeAllowedStudents(parseAllowedStudents());
}

export function allowedStudentsCount() {
  return listAllowedStudents().length;
}

export function findAllowedStudent(name: string) {
  const normalized = normalizeStudentName(name);

  return listAllowedStudents().find(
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
