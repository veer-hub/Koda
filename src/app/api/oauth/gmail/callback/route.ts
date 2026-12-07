import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { decryptTokenPayload } from "@/lib/crypto";
import {
  getAppBaseUrl,
  GMAIL_COOKIE,
  PKCE_COOKIE,
  sanitizeAppReturnPath,
  serializeCookieToken,
  type PkceCookiePayload,
} from "@/lib/oauth-session";

function appendReturnParam(returnPath: string, key: string, value: string): string {
  const [pathname, search = ""] = returnPath.split("?");
  const params = new URLSearchParams(search);
  params.set(key, value);
  return `${pathname}?${params.toString()}`;
}

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const cookieStore = await cookies();
  const pkceRaw = cookieStore.get(PKCE_COOKIE)?.value;
  const pkce = pkceRaw ? decryptTokenPayload<PkceCookiePayload>(pkceRaw) : null;
  const returnTo = sanitizeAppReturnPath(pkce?.return_to, "/app/compose");

  if (error || !code || !state) {
    return NextResponse.redirect(
      `${baseUrl}${appendReturnParam(returnTo, "oauth_error", error || "missing_code")}`
    );
  }

  if (!pkce || pkce.provider !== "gmail" || pkce.state !== state) {
    return NextResponse.redirect(
      `${baseUrl}${appendReturnParam(returnTo, "oauth_error", "invalid_state")}`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  const redirectUri = `${baseUrl}/api/oauth/gmail/callback`;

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
      `${baseUrl}${appendReturnParam(returnTo, "oauth_error", "token_exchange_failed")}`
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const userJson = (await userRes.json()) as { email?: string };

  const res = NextResponse.redirect(
    `${baseUrl}${appendReturnParam(returnTo, "oauth_connected", "gmail")}`
  );
  res.cookies.delete(PKCE_COOKIE);
  res.cookies.set(
    GMAIL_COOKIE,
    serializeCookieToken({
      provider: "gmail",
      email: userJson.email || "connected-user@gmail.com",
      access_token: tokenJson.access_token,
      refresh_token: tokenJson.refresh_token,
      expires_at: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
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
