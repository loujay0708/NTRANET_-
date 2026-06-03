import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { setSession } from "@/lib/session";
import { authenticateGoogleUser } from "@/lib/users";

type GoogleTokenResponse = {
  access_token?: string;
  error?: string;
};

type GoogleUserInfo = {
  email?: string;
  email_verified?: boolean;
};

async function getBaseUrl() {
  if (process.env.NTRANET_PUBLIC_URL) {
    return process.env.NTRANET_PUBLIC_URL.replace(/\/$/, "");
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";

  return host ? `${protocol}://${host}` : "http://localhost:3456";
}

type AuthenticatedGoogleUser = NonNullable<Awaited<ReturnType<typeof authenticateGoogleUser>>>;

function isTeacherLike(user: AuthenticatedGoogleUser) {
  return (
    user.level >= 2 ||
    /teacher|faculty|admin|교사|선생|ops/i.test(user.role)
  );
}

function isRootLike(user: AuthenticatedGoogleUser) {
  return user.role === "Representative root admin" || user.scopes.includes("admin:manage");
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("ntranet_google_oauth_state")?.value;
  const audience = cookieStore.get("ntranet_google_login_audience")?.value ?? "student";

  cookieStore.delete("ntranet_google_oauth_state");
  cookieStore.delete("ntranet_google_login_audience");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/login?error=google-state", request.url));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google-not-configured", request.url));
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ?? `${await getBaseUrl()}/api/auth/google/callback`;
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenResponse.ok) {
    return NextResponse.redirect(new URL("/login?error=google-token", request.url));
  }

  const token = (await tokenResponse.json()) as GoogleTokenResponse;

  if (!token.access_token) {
    return NextResponse.redirect(new URL("/login?error=google-token", request.url));
  }

  const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });

  if (!profileResponse.ok) {
    return NextResponse.redirect(new URL("/login?error=google-profile", request.url));
  }

  const profile = (await profileResponse.json()) as GoogleUserInfo;

  if (!profile.email || profile.email_verified === false) {
    return NextResponse.redirect(new URL("/login?error=google-email", request.url));
  }

  const user = await authenticateGoogleUser(profile.email);

  if (!user) {
    return NextResponse.redirect(new URL("/login?error=google-denied", request.url));
  }

  const teacherAccount = isTeacherLike(user);
  const rootAccount = isRootLike(user);

  if (audience === "teacher" && !teacherAccount && !rootAccount) {
    return NextResponse.redirect(new URL("/login?error=teacher-required", request.url));
  }

  await setSession(user);
  if (rootAccount) {
    return NextResponse.redirect(new URL("/admin/representative", request.url));
  }

  return NextResponse.redirect(new URL("/", request.url));
}
