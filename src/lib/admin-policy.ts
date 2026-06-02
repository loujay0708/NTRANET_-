import "server-only";

import { allAccessScopes, hasScope, type SessionUser } from "./access-policy";
import { getRepresentativeAuthority } from "./representative-store";

export async function isRepresentativeRoot(
  user: SessionUser | null,
): Promise<boolean> {
  if (!user) {
    return false;
  }

  const authority = await getRepresentativeAuthority();
  const authorityEmail = authority.email?.toLowerCase();

  return Boolean(
    (authorityEmail &&
      user.email.trim().toLowerCase() === authorityEmail) ||
      user.name.trim() === authority.name.trim(),
  );
}

export async function withRepresentativeOverride<T extends SessionUser | null>(
  user: T,
): Promise<T> {
  if (!(await isRepresentativeRoot(user))) {
    return user;
  }

  return {
    ...user,
    role: "Representative root admin",
    level: 5,
    scopes: [...allAccessScopes],
  } as T;
}

export async function canInspectArchiveAudit(
  user: SessionUser | null,
): Promise<boolean> {
  if (!user) {
    return false;
  }

  return Boolean(
    hasScope(user, "admin:manage") && (await isRepresentativeRoot(user)),
  );
}

export async function canUseRepresentativeConsole(
  user: SessionUser | null,
): Promise<boolean> {
  return isRepresentativeRoot(user);
}
