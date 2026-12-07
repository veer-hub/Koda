import { NextResponse } from "next/server";
import {
  AUTH_SESSION_COOKIE,
  GMAIL_COOKIE,
  OUTLOOK_COOKIE,
  readAuthSession,
  serializeAuthSession,
} from "@/lib/oauth-session";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";
import { createOrVerifyUser, getWorkspaceStorageMode } from "@/lib/workspace-store";

export async function GET() {
  const user = await readAuthSession();
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  // GUARD private-cache-headers (S12)
  return NextResponse.json(
    {
      googleConfigured,
      workspaceStorage: getWorkspaceStorageMode(),
      user,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  // END GUARD private-cache-headers
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "signup" | "login";
      email?: string;
      password?: string;
      name?: string;
    };

    const action = body.action === "signup" ? "signup" : body.action === "login" ? "login" : null;
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = body.name ? String(body.name).trim().slice(0, 120) : undefined;

    if (!action || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Provide a valid action and email address." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if ((action === "signup" && password.length < 6) || (action === "login" && password.length < 4)) {
      return NextResponse.json(
        { error: "Password is too short." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await createOrVerifyUser({ action, email, password, name });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const sessionBundle = {
      name: result.user.name,
      email: result.user.email,
      provider: "email" as const,
      signedInAt: new Date().toISOString(),
    };

    const res = NextResponse.json(
      {
        user: sessionBundle,
        workspaceStorage: getWorkspaceStorageMode(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
    res.cookies.set(AUTH_SESSION_COOKIE, serializeAuthSession(sessionBundle), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 14,
      path: "/",
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Authentication request failed." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  res.cookies.delete(AUTH_SESSION_COOKIE);
  res.cookies.delete(GMAIL_COOKIE);
  res.cookies.delete(OUTLOOK_COOKIE);
  return res;
}
