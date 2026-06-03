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

const defaultAllowedStudents = [
  { name: "신주원", cohort: "1기", grade: "고1", note: "여" },
  { name: "이승준", cohort: "1기", grade: "고1" },
  { name: "황서영", cohort: "1기", grade: "고1", note: "여" },
  { name: "황승현", cohort: "1기", grade: "20살" },
  { name: "강지호", cohort: "2기", grade: "고2" },
  { name: "김성겸", cohort: "2기", grade: "고2" },
  { name: "김재성", cohort: "2기", grade: "고2" },
  { name: "안가범", cohort: "2기", grade: "고2" },
  { name: "김루아", cohort: "2기", grade: "고1" },
  { name: "이지훈", cohort: "2기", grade: "고1" },
  { name: "김나윤", cohort: "2기", grade: "고1", note: "여" },
  { name: "김찬우", cohort: "2기", grade: "중3" },
  { name: "이솔", cohort: "2기", grade: "중3" },
  { name: "조아윤", cohort: "2기", grade: "중3", status: "leave", note: "여, 휴학중" },
  { name: "남예슬", cohort: "2기", grade: "중3", status: "leave", note: "여, 휴학중" },
  { name: "정보영", cohort: "2기", grade: "중3", note: "여" },
  { name: "정준수", cohort: "2기", grade: "고3", status: "leave", note: "남, 휴학중" },
  { name: "신민준", cohort: "2기", grade: "20살" },
  { name: "김안석", cohort: "3기", grade: "고2", note: "대표" },
  { name: "황준민", cohort: "3기", grade: "고2" },
  { name: "백준서", cohort: "3기", grade: "고2" },
  { name: "정휘람", cohort: "3기", grade: "고2" },
  { name: "김민재", cohort: "3기", grade: "고1" },
  { name: "박대건", cohort: "3기", grade: "고1" },
  { name: "박은우", cohort: "3기", grade: "고1", note: "여" },
  { name: "신태균", cohort: "3기", grade: "고1" },
  { name: "김소율", cohort: "3기", grade: "중3", note: "여" },
  { name: "임채율", cohort: "3기", grade: "중3" },
  { name: "배건홍", cohort: "3기", grade: "중2" },
  { name: "정희재", cohort: "3기", grade: "중2" },
  { name: "김지오", cohort: "4기", grade: "고1", note: "여" },
] satisfies AllowedStudent[];

const forcedStudentCorrections = [
  { name: "신주원", cohort: "1기", grade: "고1", note: "여" },
  { name: "이승준", cohort: "1기", grade: "고1" },
  { name: "황서영", cohort: "1기", grade: "고1", note: "여" },
  { name: "황승현", cohort: "1기", grade: "20살" },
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

  return [...merged.values()];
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
