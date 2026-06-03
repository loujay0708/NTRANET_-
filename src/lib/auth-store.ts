import "server-only";

import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
import path from "path";
import type { AccessLevel, AccessScope, SessionUser } from "./access-policy";
import {
  hasCloudflareStore,
  readCloudflareStore,
  writeCloudflareStore,
} from "./cloudflare-store";
import { verifyPassword } from "./crypto";
import {
  createSubjectId,
  listAllowedStudents,
  normalizeStudentName,
  type AllowedStudent,
} from "./student-registry";

export type StudentAccessRecord = {
  subjectId: string;
  name: string;
  cohort: string;
  grade: string;
  status: "active" | "leave" | "suspended";
  level: AccessLevel;
  scopes: AccessScope[];
  assignedEmail: string | null;
  emailVerifiedAt: string | null;
  updatedAt: string;
};

type AuthAccountRecord = {
  subjectId: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  verifiedAt: string;
};

type VerificationRecord = {
  tokenHash: string;
  subjectId: string;
  email: string;
  passwordHash: string;
  expiresAt: string;
  createdAt: string;
};

type AuthStoreData = {
  students: StudentAccessRecord[];
  accounts: AuthAccountRecord[];
  verifications: VerificationRecord[];
};

const localStorePath = path.join(
  process.env.NODE_ENV === "production"
    ? path.join(os.tmpdir(), "ntranet-vault")
    : path.join(process.cwd(), ".ntranet-vault"),
  "auth-store.json",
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
    "운영 환경에서 회원가입/권한관리를 영구 저장하려면 NTRANET_STORE_API_URL 또는 DATABASE_URL을 설정해야 합니다.",
  );
}

const defaultScopesByLevel: Record<AccessLevel, AccessScope[]> = {
  0: [],
  1: ["intranet:read"],
  2: ["intranet:read", "operations:read"],
  3: ["intranet:read", "operations:read", "archive:read"],
  4: ["intranet:read", "operations:read", "reports:read", "archive:read"],
  5: [
    "intranet:read",
    "operations:read",
    "reports:read",
    "archive:read",
    "archive:source",
    "archive:edit",
    "audit:read",
    "admin:manage",
  ],
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function tokenHash(token: string) {
  return crypto.createHash("sha256").update(token).digest("base64url");
}

function studentFromAllowed(student: AllowedStudent): StudentAccessRecord {
  const now = new Date().toISOString();
  const status = student.status === "leave" ? "leave" : "active";

  return {
    subjectId: `subject-${createSubjectId(student)}`,
    name: student.name,
    cohort: student.cohort,
    grade: student.grade,
    status,
    level: status === "active" ? 1 : 0,
    scopes: status === "active" ? defaultScopesByLevel[1] : [],
    assignedEmail: null,
    emailVerifiedAt: null,
    updatedAt: now,
  };
}

function seedStudents(data: AuthStoreData) {
  const existingIds = new Set(data.students.map((student) => student.subjectId));

  for (const allowed of listAllowedStudents()) {
    const student = studentFromAllowed(allowed);

    if (!existingIds.has(student.subjectId)) {
      data.students.push(student);
    }
  }
}

async function readLocalData() {
  if (hasCloudflareStore()) {
    const data = await readCloudflareStore<AuthStoreData>("auth-store", {
      students: [],
      accounts: [],
      verifications: [],
    });
    seedStudents(data);
    await writeLocalData(data);
    return data;
  }

  await fs.mkdir(path.dirname(localStorePath), { recursive: true });

  try {
    const data = JSON.parse(
      await fs.readFile(localStorePath, "utf8"),
    ) as AuthStoreData;
    seedStudents(data);
    await writeLocalData(data);
    return data;
  } catch {
    const data = {
      students: [],
      accounts: [],
      verifications: [],
    } satisfies AuthStoreData;
    seedStudents(data);
    await writeLocalData(data);
    return data;
  }
}

async function writeLocalData(data: AuthStoreData) {
  if (hasCloudflareStore()) {
    await writeCloudflareStore("auth-store", data);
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

function parseScopes(value: unknown) {
  if (Array.isArray(value)) {
    return value as AccessScope[];
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value) as AccessScope[];
    } catch {
      return [];
    }
  }

  return [];
}

function rowToStudent(row: Record<string, unknown>): StudentAccessRecord {
  return {
    subjectId: String(row.subject_id),
    name: String(row.name),
    cohort: String(row.cohort),
    grade: String(row.grade),
    status: String(row.status) as StudentAccessRecord["status"],
    level: Number(row.level) as AccessLevel,
    scopes: parseScopes(row.scopes),
    assignedEmail: row.assigned_email ? String(row.assigned_email) : null,
    emailVerifiedAt: row.email_verified_at
      ? String(row.email_verified_at)
      : null,
    updatedAt: String(row.updated_at),
  };
}

function rowToAccount(row: Record<string, unknown>): AuthAccountRecord {
  return {
    subjectId: String(row.subject_id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at),
    verifiedAt: String(row.verified_at),
  };
}

function rowToVerification(row: Record<string, unknown>): VerificationRecord {
  return {
    tokenHash: String(row.token_hash),
    subjectId: String(row.subject_id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    expiresAt: String(row.expires_at),
    createdAt: String(row.created_at),
  };
}

function userFromStudent(student: StudentAccessRecord, email: string) {
  return {
    id: student.subjectId,
    email,
    name: student.name,
    role: `${student.cohort} ${student.grade} student`,
    level: student.level,
    scopes: student.scopes,
  } satisfies SessionUser;
}

async function ensureSqlSchema() {
  const sql = await getSql();

  if (!sql) {
    return null;
  }

  await sql`
    CREATE TABLE IF NOT EXISTS student_access (
      subject_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cohort TEXT NOT NULL,
      grade TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      level INTEGER NOT NULL DEFAULT 1,
      scopes JSONB NOT NULL DEFAULT '["intranet:read"]',
      assigned_email TEXT UNIQUE,
      email_verified_at TEXT,
      updated_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS auth_accounts (
      subject_id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      verified_at TEXT NOT NULL
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS email_verifications (
      token_hash TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `;

  for (const allowed of listAllowedStudents()) {
    const student = studentFromAllowed(allowed);
    await sql`
      INSERT INTO student_access (
        subject_id, name, cohort, grade, status, level, scopes, updated_at
      )
      VALUES (
        ${student.subjectId},
        ${student.name},
        ${student.cohort},
        ${student.grade},
        ${student.status},
        ${student.level},
        ${JSON.stringify(student.scopes)},
        ${student.updatedAt}
      )
      ON CONFLICT (subject_id) DO NOTHING
    `;
  }

  return sql;
}

export async function listStudentAccess() {
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM student_access
      ORDER BY cohort, grade, name
    `;
    return rows.map((row) => rowToStudent(row as Record<string, unknown>));
  }

  if (!canUseLocalStore()) {
    return listAllowedStudents().map((student) => studentFromAllowed(student));
  }

  const data = await readLocalData();
  return data.students.sort((a, b) =>
    `${a.cohort}${a.grade}${a.name}`.localeCompare(
      `${b.cohort}${b.grade}${b.name}`,
      "ko-KR",
    ),
  );
}

export async function findStudentAccessByName(name: string) {
  const normalizedName = normalizeStudentName(name);
  const students = await listStudentAccess();

  return students.find(
    (student) => normalizeStudentName(student.name) === normalizedName,
  );
}

async function getAccountByEmail(email: string) {
  const normalized = normalizeEmail(email);
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM auth_accounts
      WHERE email = ${normalized}
      LIMIT 1
    `;
    return rows[0]
      ? rowToAccount(rows[0] as Record<string, unknown>)
      : undefined;
  }

  if (!canUseLocalStore()) {
    return undefined;
  }

  const data = await readLocalData();
  return data.accounts.find((account) => account.email === normalized);
}

export async function findStoredAccountUserByEmail(email: string) {
  const account = await getAccountByEmail(email);

  if (!account) {
    return null;
  }

  const students = await listStudentAccess();
  const student = students.find((item) => item.subjectId === account.subjectId);

  return student ? userFromStudent(student, account.email) : null;
}

export async function authenticateStoredAccount(email: string, password: string) {
  const account = await getAccountByEmail(email);

  if (!account || !verifyPassword(password, account.passwordHash)) {
    return null;
  }

  const students = await listStudentAccess();
  const student = students.find((item) => item.subjectId === account.subjectId);

  if (!student || student.status !== "active") {
    return null;
  }

  return userFromStudent(student, account.email);
}

export async function createEmailVerification(
  student: StudentAccessRecord,
  email: string,
  passwordHash: string,
) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 1000 * 60 * 30).toISOString();
  const token = crypto.randomBytes(32).toString("base64url");
  const record = {
    tokenHash: tokenHash(token),
    subjectId: student.subjectId,
    email: normalizedEmail,
    passwordHash,
    expiresAt,
    createdAt: now.toISOString(),
  } satisfies VerificationRecord;

  if (
    student.assignedEmail &&
    normalizeEmail(student.assignedEmail) !== normalizedEmail
  ) {
    throw new Error("이 학생에게 이미 다른 접근 이메일이 지정되어 있습니다.");
  }

  const existingEmailAccount = await getAccountByEmail(normalizedEmail);
  if (
    existingEmailAccount &&
    existingEmailAccount.subjectId !== student.subjectId
  ) {
    throw new Error("이미 다른 학생에게 연결된 이메일입니다.");
  }

  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      DELETE FROM email_verifications
      WHERE subject_id = ${student.subjectId} OR email = ${normalizedEmail}
    `;
    await sql`
      INSERT INTO email_verifications (
        token_hash, subject_id, email, password_hash, expires_at, created_at
      )
      VALUES (
        ${record.tokenHash},
        ${record.subjectId},
        ${record.email},
        ${record.passwordHash},
        ${record.expiresAt},
        ${record.createdAt}
      )
    `;
    return { token, expiresAt };
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  data.verifications = data.verifications.filter(
    (item) =>
      item.subjectId !== student.subjectId && item.email !== normalizedEmail,
  );
  data.verifications.push(record);
  await writeLocalData(data);

  return { token, expiresAt };
}

export async function consumeEmailVerification(token: string) {
  const hashed = tokenHash(token);
  const now = new Date();
  const sql = await ensureSqlSchema();

  if (sql) {
    const rows = await sql`
      SELECT * FROM email_verifications
      WHERE token_hash = ${hashed}
      LIMIT 1
    `;
    const record = rows[0]
      ? rowToVerification(rows[0] as Record<string, unknown>)
      : undefined;

    if (!record || new Date(record.expiresAt) < now) {
      return null;
    }

    const verifiedAt = now.toISOString();
    await sql`
      UPDATE student_access
      SET assigned_email = ${record.email},
          email_verified_at = ${verifiedAt},
          updated_at = ${verifiedAt}
      WHERE subject_id = ${record.subjectId}
    `;
    await sql`
      INSERT INTO auth_accounts (
        subject_id, email, password_hash, created_at, verified_at
      )
      VALUES (
        ${record.subjectId},
        ${record.email},
        ${record.passwordHash},
        ${record.createdAt},
        ${verifiedAt}
      )
      ON CONFLICT (subject_id)
      DO UPDATE SET
        email = EXCLUDED.email,
        password_hash = EXCLUDED.password_hash,
        verified_at = EXCLUDED.verified_at
    `;
    await sql`
      DELETE FROM email_verifications
      WHERE token_hash = ${hashed}
    `;

    const students = await listStudentAccess();
    const student = students.find((item) => item.subjectId === record.subjectId);
    return student ? userFromStudent(student, record.email) : null;
  }

  if (!canUseLocalStore()) {
    return null;
  }

  const data = await readLocalData();
  const record = data.verifications.find((item) => item.tokenHash === hashed);

  if (!record || new Date(record.expiresAt) < now) {
    return null;
  }

  const verifiedAt = now.toISOString();
  data.students = data.students.map((student) =>
    student.subjectId === record.subjectId
      ? {
          ...student,
          assignedEmail: record.email,
          emailVerifiedAt: verifiedAt,
          updatedAt: verifiedAt,
        }
      : student,
  );
  data.accounts = [
    ...data.accounts.filter((account) => account.subjectId !== record.subjectId),
    {
      subjectId: record.subjectId,
      email: record.email,
      passwordHash: record.passwordHash,
      createdAt: record.createdAt,
      verifiedAt,
    },
  ];
  data.verifications = data.verifications.filter(
    (item) => item.tokenHash !== hashed,
  );
  await writeLocalData(data);

  const student = data.students.find((item) => item.subjectId === record.subjectId);
  return student ? userFromStudent(student, record.email) : null;
}

export async function updateStudentAccess(
  subjectId: string,
  patch: {
    assignedEmail: string | null;
    level: AccessLevel;
    status: StudentAccessRecord["status"];
  },
) {
  const scopes = defaultScopesByLevel[patch.level];
  const now = new Date().toISOString();
  const assignedEmail = patch.assignedEmail
    ? normalizeEmail(patch.assignedEmail)
    : null;
  const sql = await ensureSqlSchema();

  if (sql) {
    await sql`
      UPDATE student_access
      SET assigned_email = ${assignedEmail},
          email_verified_at = NULL,
          level = ${patch.level},
          scopes = ${JSON.stringify(scopes)},
          status = ${patch.status},
          updated_at = ${now}
      WHERE subject_id = ${subjectId}
    `;
    await sql`
      DELETE FROM auth_accounts
      WHERE subject_id = ${subjectId}
    `;
    return;
  }

  if (!canUseLocalStore()) {
    throw databaseRequiredError();
  }

  const data = await readLocalData();
  data.students = data.students.map((student) =>
    student.subjectId === subjectId
      ? {
          ...student,
          assignedEmail,
          emailVerifiedAt: null,
          level: patch.level,
          scopes,
          status: patch.status,
          updatedAt: now,
        }
      : student,
  );
  data.accounts = data.accounts.filter(
    (account) => account.subjectId !== subjectId,
  );
  await writeLocalData(data);
}
