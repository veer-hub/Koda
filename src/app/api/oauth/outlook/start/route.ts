import { NextResponse } from "next/server";
import { encryptTokenPayload } from "@/lib/crypto";
import { createPkcePair, getAppBaseUrl, PKCE_COOKIE } from "@/lib/oauth-session";

export async function GET(req: Request) {
  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
  const baseUrl = getAppBaseUrl(req);

  if (!clientId) {
    return NextResponse.redirect(`${baseUrl}/?oauth_error=microsoft_not_configured#tracker`);
  }

  const { code_verifier, code_challenge, state } = createPkcePair();
  const redirectUri = `${baseUrl}/api/oauth/outlook/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "query",
    scope: "openid profile email offline_access User.Read Mail.Send Mail.Read",
    state,
    code_challenge,
    code_challenge_method: "S256",
  });

  const res = NextResponse.redirect(
    `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`
  );
  res.cookies.set(
    PKCE_COOKIE,
    encryptTokenPayload({ provider: "outlook", state, code_verifier }),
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
