import { NextResponse } from "next/server";
import { runLiveEmailDiscovery } from "@/lib/email-discovery-server";
import { PRIVATE_NO_STORE_HEADERS, validatePublicHostname } from "@/lib/security";
import { assertPublicDnsResolution } from "@/lib/security-server";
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
  forceRefresh?: boolean;
}

function sanitizePublicHookUrl(rawUrl: string | undefined, safeDomain: string): string {
  if (!rawUrl) return `https://${safeDomain}`;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return `https://${safeDomain}`;
    const hostCheck = validatePublicHostname(parsed.hostname);
    return hostCheck.ok ? parsed.toString() : `https://${safeDomain}`;
  } catch {
    return `https://${safeDomain}`;
  }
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
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // GUARD ssrf-domain-guard (S11)
    const normalizedTargets: Array<VerifyTargetInput & { domain: string }> = [];
    for (const t of validTargets) {
      const hostCheck = validatePublicHostname(String(t.domain));
      if (!hostCheck.ok) {
        return NextResponse.json(
          { error: `Invalid or restricted domain "${String(t.domain).slice(0, 80)}": ${hostCheck.error}` },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      await assertPublicDnsResolution(hostCheck.hostname);
      normalizedTargets.push({
        ...t,
        domain: hostCheck.hostname,
        publicHookUrl: sanitizePublicHookUrl(t.publicHookUrl, hostCheck.hostname),
      });
    }
    // END GUARD ssrf-domain-guard

    const reports = await Promise.all(
      normalizedTargets.map((t) =>
        runLiveEmailDiscovery({
          founderId: t.founderId,
          founderName: t.founderName,
          startupName: t.startupName || t.domain,
          domain: t.domain,
          stage: t.stage || "Seed",
          publicHookUrl: t.publicHookUrl || `https://${t.domain}`,
          fallbackPattern: t.fallbackPattern,
          forceRefresh: Boolean(
            t.forceRefresh || (body as { forceRefresh?: boolean }).forceRefresh
          ),
        })
      )
    );

    return NextResponse.json(
      {
        reports,
        checkedAt: new Date().toISOString(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to run live email discovery & verification.";
    const status = /restricted|private|loopback|public domain/i.test(message) ? 400 : 500;
    return NextResponse.json(
      { error: status === 400 ? message : "Failed to run live email discovery & verification." },
      { status, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
