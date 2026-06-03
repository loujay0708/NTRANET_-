import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

async function getBaseUrl() {
  if (process.env.NTRANET_PUBLIC_URL) {
    return process.env.NTRANET_PUBLIC_URL.replace(/\/$/, "");
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";

  return host ? `${protocol}://${host}` : "http://localhost:3456";
}

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.redirect(new URL("/login?error=google-not-configured", request.url));
  }

  const audience = new URL(request.url).searchParams.get("audience") ?? "student";
  const state = crypto.randomBytes(18).toString("base64url");
  const cookieStore = await cookies();

  cookieStore.set("ntranet_google_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  cookieStore.set("ntranet_google_login_audience", audience, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ?? `${await getBaseUrl()}/api/auth/google/callback`;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(url);
}
