import "server-only";

import {
  allAccessScopes,
  hasScope,
  type AccessScope,
  type SessionUser,
} from "./access-policy";
import { getRepresentativeAuthority } from "./representative-store";

function hasRootAdminSession(user: SessionUser | null): user is SessionUser {
  return Boolean(
    user &&
      user.role === "Representative root admin" &&
      hasScope(user, "admin:manage"),
  );
}

export async function isRepresentativeRoot(
  user: SessionUser | null,
): Promise<boolean> {
  if (!hasRootAdminSession(user)) {
    return false;
  }

  const authority = await getRepresentativeAuthority();
  const authorityEmail = authority.email?.toLowerCase();

  if (authorityEmail) {
    return user.email.trim().toLowerCase() === authorityEmail;
  }

  return user.name.trim() === authority.name.trim();
}

export async function withRepresentativeOverride<T extends SessionUser | null>(
  user: T,
): Promise<T> {
  if (!(await isRepresentativeRoot(user))) {
    if (user?.role === "Representative root admin") {
      return {
        ...user,
        role: "Restricted non-representative session",
        level: 1,
        scopes: user.scopes.includes("intranet:read")
          ? (["intranet:read"] satisfies AccessScope[])
          : ([] satisfies AccessScope[]),
      } as T;
    }

    if (user?.scopes.includes("admin:manage")) {
      return {
        ...user,
        scopes: user.scopes.filter((scope) => scope !== "admin:manage"),
      } as T;
    }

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
