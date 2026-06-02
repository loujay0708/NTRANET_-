import { NextRequest, NextResponse } from "next/server";
import { consumeEmailVerification } from "@/lib/auth-store";
import {
  createToken,
  sessionCookieName,
  sessionTtlSeconds,
} from "@/lib/session";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const user = token ? await consumeEmailVerification(token) : null;
  const redirectUrl = new URL(user ? "/" : "/signup", request.url);

  if (!user) {
    redirectUrl.searchParams.set("error", "invalid-token");
    return NextResponse.redirect(redirectUrl);
  }

  const response = NextResponse.redirect(redirectUrl);
  response.cookies.set(sessionCookieName, createToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionTtlSeconds,
  });

  return response;
}
