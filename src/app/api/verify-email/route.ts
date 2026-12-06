import { NextResponse } from "next/server";
import { runLiveEmailDiscovery } from "@/lib/email-discovery-server";
import type { Stage } from "@/types/domain";

export const runtime = "nodejs";

interface VerifyTargetInput {
  founderId: string;
  founderName: string;
  startupName: string;
  domain: string;
  stage?: Stage;
  publicHookUrl?: string;
  fallbackPattern?: string;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as
      | VerifyTargetInput
      | { targets?: VerifyTargetInput[] };

    const targets: VerifyTargetInput[] = Array.isArray((body as { targets?: VerifyTargetInput[] }).targets)
      ? ((body as { targets: VerifyTargetInput[] }).targets || []).slice(0, 5)
      : [body as VerifyTargetInput];

    const validTargets = targets.filter(
      (t) => t && t.founderId && t.founderName && t.domain
    );

    if (validTargets.length === 0) {
      return NextResponse.json(
        { error: "Provide founderId, founderName, and domain to verify." },
        { status: 400 }
      );
    }

    const reports = await Promise.all(
      validTargets.map((t) =>
        runLiveEmailDiscovery({
          founderId: t.founderId,
          founderName: t.founderName,
          startupName: t.startupName || t.domain,
          domain: t.domain,
          stage: t.stage || "Seed",
          publicHookUrl: t.publicHookUrl || `https://${t.domain}`,
          fallbackPattern: t.fallbackPattern,
        })
      )
    );

    return NextResponse.json({
      reports,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Email verification error:", err);
    return NextResponse.json(
      { error: "Failed to run live email discovery & verification." },
      { status: 500 }
    );
  }
}
