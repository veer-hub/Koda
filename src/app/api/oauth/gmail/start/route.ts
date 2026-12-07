import { NextResponse } from "next/server";
import { encryptTokenPayload } from "@/lib/crypto";
import {
  createPkcePair,
  getAppBaseUrl,
  PKCE_COOKIE,
  sanitizeAppReturnPath,
} from "@/lib/oauth-session";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const baseUrl = getAppBaseUrl(req);
  const { searchParams } = new URL(req.url);
  const returnTo = sanitizeAppReturnPath(searchParams.get("returnTo"), "/app/compose");

  if (!clientId) {
    const sep = returnTo.includes("?") ? "&" : "?";
    return NextResponse.redirect(`${baseUrl}${returnTo}${sep}oauth_error=google_not_configured`);
  }

  const { code_verifier, code_challenge, state } = createPkcePair();
  const redirectUri = `${baseUrl}/api/oauth/gmail/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: [
      "https://www.googleapis.com/auth/gmail.send",
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/userinfo.email",
    ].join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
    code_challenge,
    code_challenge_method: "S256",
  });

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.cookies.set(
    PKCE_COOKIE,
    encryptTokenPayload({
      provider: "gmail",
      state,
      code_verifier,
      return_to: returnTo,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 600,
      path: "/",
    }
  );
  return res;
}
