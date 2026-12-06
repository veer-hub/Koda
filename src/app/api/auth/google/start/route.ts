import { NextResponse } from "next/server";
import { encryptTokenPayload } from "@/lib/crypto";
import {
  createPkcePair,
  getAppBaseUrl,
  GOOGLE_AUTH_PKCE_COOKIE,
  type GoogleAuthPkcePayload,
} from "@/lib/oauth-session";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const baseUrl = getAppBaseUrl(req);
  const { searchParams } = new URL(req.url);
  const mode: "login" | "signup" =
    searchParams.get("mode") === "signup" ? "signup" : "login";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${baseUrl}/auth?mode=${mode}&google_status=not_configured`
    );
  }

  const { code_verifier, code_challenge, state } = createPkcePair();
  const redirectUri = `${baseUrl}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state,
    code_challenge,
    code_challenge_method: "S256",
  });

  const payload: GoogleAuthPkcePayload = {
    state,
    code_verifier,
    mode,
  };

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.cookies.set(GOOGLE_AUTH_PKCE_COOKIE, encryptTokenPayload(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return res;
}
