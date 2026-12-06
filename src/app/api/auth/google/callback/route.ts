import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { decryptTokenPayload } from "@/lib/crypto";
import {
  AUTH_SESSION_COOKIE,
  getAppBaseUrl,
  GOOGLE_AUTH_PKCE_COOKIE,
  serializeAuthSession,
  type GoogleAuthPkcePayload,
} from "@/lib/oauth-session";

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error || !code || !state) {
    return NextResponse.redirect(
      `${baseUrl}/auth?mode=login&google_error=${encodeURIComponent(error || "missing_code")}`
    );
  }

  const cookieStore = await cookies();
  const pkceRaw = cookieStore.get(GOOGLE_AUTH_PKCE_COOKIE)?.value;
  const pkce = pkceRaw ? decryptTokenPayload<GoogleAuthPkcePayload>(pkceRaw) : null;

  if (!pkce || pkce.state !== state) {
    return NextResponse.redirect(`${baseUrl}/auth?mode=login&google_error=invalid_state`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      code_verifier: pkce.code_verifier,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      `${baseUrl}/auth?mode=${pkce.mode}&google_error=token_exchange_failed`
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
  };

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });

  if (!userRes.ok) {
    return NextResponse.redirect(
      `${baseUrl}/auth?mode=${pkce.mode}&google_error=userinfo_failed`
    );
  }

  const userJson = (await userRes.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };

  const email = userJson.email || "google-user@gmail.com";
  const name = userJson.name || email.split("@")[0] || "Builder";
  const destination =
    pkce.mode === "signup"
      ? `${baseUrl}/app/onboarding?auth=google_connected`
      : `${baseUrl}/app?auth=google_connected`;

  const res = NextResponse.redirect(destination);
  res.cookies.delete(GOOGLE_AUTH_PKCE_COOKIE);
  res.cookies.set(
    AUTH_SESSION_COOKIE,
    serializeAuthSession({
      name,
      email,
      avatar: userJson.picture,
      provider: "google",
      signedInAt: new Date().toISOString(),
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    }
  );
  return res;
}
