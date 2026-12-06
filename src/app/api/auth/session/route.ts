import { NextResponse } from "next/server";
import { AUTH_SESSION_COOKIE, readAuthSession } from "@/lib/oauth-session";

export async function GET() {
  const user = await readAuthSession();
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  return NextResponse.json({
    googleConfigured,
    user,
  });
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true });
  res.cookies.delete(AUTH_SESSION_COOKIE);
  return res;
}
