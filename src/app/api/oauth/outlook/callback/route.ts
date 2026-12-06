import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { decryptTokenPayload } from "@/lib/crypto";
import {
  getAppBaseUrl,
  OUTLOOK_COOKIE,
  PKCE_COOKIE,
  serializeCookieToken,
  type PkceCookiePayload,
} from "@/lib/oauth-session";

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  if (error || !code || !state) {
    return NextResponse.redirect(
      `${baseUrl}/?oauth_error=${encodeURIComponent(error || "missing_code")}#tracker`
    );
  }

  const cookieStore = await cookies();
  const pkceRaw = cookieStore.get(PKCE_COOKIE)?.value;
  const pkce = pkceRaw ? decryptTokenPayload<PkceCookiePayload>(pkceRaw) : null;

  if (!pkce || pkce.provider !== "outlook" || pkce.state !== state) {
    return NextResponse.redirect(`${baseUrl}/?oauth_error=invalid_state#tracker`);
  }

  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim() || "";
  const redirectUri = `${baseUrl}/api/oauth/outlook/callback`;

  const tokenRes = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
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
    return NextResponse.redirect(`${baseUrl}/?oauth_error=token_exchange_failed#tracker`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };

  const meRes = await fetch("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const meJson = (await meRes.json()) as { mail?: string; userPrincipalName?: string };
  const email = meJson.mail || meJson.userPrincipalName || "connected-user@outlook.com";

  const res = NextResponse.redirect(`${baseUrl}/?oauth_connected=outlook#tracker`);
  res.cookies.delete(PKCE_COOKIE);
  res.cookies.set(
    OUTLOOK_COOKIE,
    serializeCookieToken({
      provider: "outlook",
      email,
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
