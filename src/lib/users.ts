import "server-only";

import { verifyPassword } from "./crypto";
import type { AccessLevel, AccessScope, SessionUser } from "./access-policy";
import { authenticateStoredAccount } from "./auth-store";

type UserRecord = SessionUser & {
  passwordHash: string;
};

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
  const normalizedEmail = email.trim().toLowerCase();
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
  return parseUsers().length;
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
