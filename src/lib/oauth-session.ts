import crypto from "node:crypto";
import { cookies } from "next/headers";
import { decryptTokenPayload, encryptTokenPayload } from "@/lib/crypto";

export interface OAuthTokenBundle {
  provider: "gmail" | "outlook";
  email: string;
  access_token: string;
  refresh_token?: string;
  expires_at: number;
}

export interface PkceCookiePayload {
  provider: "gmail" | "outlook";
  state: string;
  code_verifier: string;
  return_to?: string;
}

export interface AuthSessionBundle {
  name: string;
  email: string;
  avatar?: string;
  provider: "google" | "email";
  signedInAt: string;
}

export interface GoogleAuthPkcePayload {
  state: string;
  code_verifier: string;
  mode: "login" | "signup";
}

export const GMAIL_COOKIE = "koda_gmail_token";
export const OUTLOOK_COOKIE = "koda_outlook_token";
export const PKCE_COOKIE = "koda_oauth_pkce";
export const AUTH_SESSION_COOKIE = "koda_auth_session";
export const GOOGLE_AUTH_PKCE_COOKIE = "koda_google_auth_pkce";

export function createPkcePair() {
  const code_verifier = crypto.randomBytes(32).toString("base64url");
  const code_challenge = crypto
    .createHash("sha256")
    .update(code_verifier)
    .digest("base64url");
  const state = crypto.randomBytes(16).toString("hex");
  return { code_verifier, code_challenge, state };
}

// GUARD open-redirect-origin (S09)
const SAFE_LOCAL_HOST_RE = /^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;

export function getAppBaseUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (req) {
    try {
      const reqUrl = new URL(req.url);
      const headerHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
      if (headerHost && !SAFE_LOCAL_HOST_RE.test(headerHost.trim())) {
        return "http://localhost:3000";
      }
      if (SAFE_LOCAL_HOST_RE.test(reqUrl.host) && (reqUrl.protocol === "http:" || reqUrl.protocol === "https:")) {
        return `${reqUrl.protocol}//${reqUrl.host}`;
      }
    } catch {
      return "http://localhost:3000";
    }
  }
  return "http://localhost:3000";
}

export function sanitizeAppReturnPath(raw?: string | null, fallback = "/app/compose"): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/app/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
// END GUARD open-redirect-origin

export async function readOAuthToken(provider: "gmail" | "outlook"): Promise<OAuthTokenBundle | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(provider === "gmail" ? GMAIL_COOKIE : OUTLOOK_COOKIE)?.value;
  if (!raw) return null;
  return decryptTokenPayload<OAuthTokenBundle>(raw);
}

export async function refreshAccessTokenIfNeeded(
  bundle: OAuthTokenBundle
): Promise<OAuthTokenBundle> {
  if (Date.now() < bundle.expires_at - 60_000 || !bundle.refresh_token) {
    return bundle;
  }

  if (bundle.provider === "gmail") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) return bundle;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: bundle.refresh_token,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) return bundle;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return bundle;
    return {
      ...bundle,
      access_token: data.access_token,
      expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
  }

  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return bundle;

  const res = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: bundle.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return bundle;
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) return bundle;
  return {
    ...bundle,
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? bundle.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
}

export function serializeCookieToken(bundle: OAuthTokenBundle): string {
  return encryptTokenPayload(bundle);
}

export async function readAuthSession(req?: Request): Promise<AuthSessionBundle | null> {
  if (req) {
    const cookieHeader = req.headers.get("cookie") || "";
    const entry = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${AUTH_SESSION_COOKIE}=`));
    if (entry) {
      const rawFromReq = decodeURIComponent(entry.slice(`${AUTH_SESSION_COOKIE}=`.length));
      const parsed = decryptTokenPayload<AuthSessionBundle>(rawFromReq);
      if (parsed) return parsed;
    }
  }
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(AUTH_SESSION_COOKIE)?.value;
    if (!raw) return null;
    return decryptTokenPayload<AuthSessionBundle>(raw);
  } catch {
    return null;
  }
}

export function serializeAuthSession(bundle: AuthSessionBundle): string {
  return encryptTokenPayload(bundle);
}
