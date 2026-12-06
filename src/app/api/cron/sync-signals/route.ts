import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { runLiveSignalSync } from "@/lib/live-sync";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

function timingSafeBearerMatch(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authHeader.slice("Bearer ".length).trim(), "utf8");
  const expected = Buffer.from(secret, "utf8");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

export async function GET(req: Request) {
  // GUARD cron-secret-auth (S01)
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on this server." },
      { status: 503, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  if (!timingSafeBearerMatch(req.headers.get("authorization"), cronSecret)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
  // END GUARD cron-secret-auth

  const { report } = await runLiveSignalSync();
  return NextResponse.json({ ok: true, report }, { headers: PRIVATE_NO_STORE_HEADERS });
}
