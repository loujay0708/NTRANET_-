import "server-only";

import { verifyPassword } from "./crypto";
import {
  allAccessScopes,
  type AccessLevel,
  type AccessScope,
  type SessionUser,
} from "./access-policy";
import {
  authenticateStoredAccount,
  findStudentAccessUserByEmail,
  findStoredAccountUserByEmail,
  findTeacherAccessUserByEmail,
} from "./auth-store";

type UserRecord = SessionUser & {
  passwordHash: string;
};

type DemoUserRecord = SessionUser & {
  password: string;
};

const demoUsers = [
  {
    id: "demo-student-kim",
    email: "student@ntranet.local",
    name: "김안석",
    role: "student demo",
    level: 1,
    scopes: ["intranet:read"],
    password: "ntranet2026",
  },
  {
    id: "demo-teacher-ops",
    email: "teacher@ntranet.local",
    name: "Teacher",
    role: "NCS teacher",
    level: 2,
    scopes: ["intranet:read", "operations:read", "reports:read"],
    password: "teacher2026",
  },
] satisfies DemoUserRecord[];

function demoUsersEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.NTRANET_ENABLE_DEMO_USERS === "1";
}

function rootAdminPassword() {
  return (
    process.env.NTRANET_ROOT_ADMIN_PASSWORD?.trim() ||
    (process.env.NODE_ENV !== "production" ? "admin2026" : null)
  );
}

function rootAdminEmail() {
  return (
    process.env.NTRANET_ROOT_ADMIN_EMAIL?.trim().toLowerCase() ||
    "anseokkim@gmail.com"
  );
}

function rootAdminName() {
  return process.env.NTRANET_ROOT_ADMIN_NAME?.trim() || "김안석";
}

function authenticateRootAdmin(input: string, password: string) {
  if (input !== rootAdminEmail()) {
    return null;
  }

  const expectedPassword = rootAdminPassword();

  if (!expectedPassword || password !== expectedPassword) {
    return null;
  }

  return {
    id: "representative-root-admin",
    email: rootAdminEmail(),
    name: rootAdminName(),
    role: "Representative root admin",
    level: 5,
    scopes: [...allAccessScopes],
  } satisfies SessionUser;
}

function toSessionUser(record: DemoUserRecord): SessionUser {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    level: record.level,
    scopes: record.scopes,
  };
}

function parseUsers() {
  const encoded = process.env.NTRANET_USERS_B64;
  const raw = encoded
    ? Buffer.from(encoded, "base64url").toString("utf8")
    : process.env.NTRANET_USERS_JSON;

  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as UserRecord[];
  } catch {
    return [];
  }
}

export async function authenticateUser(email: string, password: string) {
  const normalizedInput = email.trim().toLowerCase();
  const rootAdmin = authenticateRootAdmin(normalizedInput, password);

  if (rootAdmin) {
    return rootAdmin;
  }

  const normalizedEmail = normalizedInput;
  const demo = demoUsersEnabled()
    ? demoUsers.find((item) => item.email === normalizedEmail)
    : null;

  if (demo && demo.password === password) {
    return toSessionUser(demo);
  }

  const users = parseUsers();
  const user = users.find((item) => item.email.toLowerCase() === normalizedEmail);

  if (user && verifyPassword(password, user.passwordHash)) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      level: user.level,
      scopes: user.scopes,
    };
  }

  return authenticateStoredAccount(email, password);
}

export function configuredUsersCount() {
  return parseUsers().length + (demoUsersEnabled() ? demoUsers.length : 0);
}

export async function authenticateGoogleUser(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return findUserByEmail(normalizedEmail);
}

export async function findUserByEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const demo = demoUsersEnabled()
    ? demoUsers.find((item) => item.email === normalizedEmail)
    : null;

  if (demo) {
    return toSessionUser(demo);
  }

  const users = parseUsers();
  const user = users.find((item) => item.email.toLowerCase() === normalizedEmail);

  if (user) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      level: user.level,
      scopes: user.scopes,
    };
  }

  return (
    (await findTeacherAccessUserByEmail(email)) ??
    (await findStudentAccessUserByEmail(email)) ??
    findStoredAccountUserByEmail(email)
  );
}

export function makeUser(
  record: SessionUser & { passwordHash: string },
): UserRecord {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    level: record.level as AccessLevel,
    scopes: record.scopes as AccessScope[],
    passwordHash: record.passwordHash,
  };
}
