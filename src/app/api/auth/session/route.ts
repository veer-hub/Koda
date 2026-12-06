import { NextResponse } from "next/server";
import { AUTH_SESSION_COOKIE, readAuthSession } from "@/lib/oauth-session";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";

export async function GET() {
  const user = await readAuthSession();
  const googleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );

  // GUARD private-cache-headers (S12)
  return NextResponse.json(
    {
      googleConfigured,
      user,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  // END GUARD private-cache-headers
}

export async function DELETE() {
  const res = NextResponse.json({ signedOut: true }, { headers: PRIVATE_NO_STORE_HEADERS });
  res.cookies.delete(AUTH_SESSION_COOKIE);
  return res;
}
