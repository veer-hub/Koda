import { NextResponse } from "next/server";
import { runLiveSignalSync } from "@/lib/live-sync";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const { report } = await runLiveSignalSync();
  return NextResponse.json({ ok: true, report });
}
