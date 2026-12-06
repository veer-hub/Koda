import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live-store";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { runLiveEmailDiscovery } from "@/lib/email-discovery-server";
import { PRIVATE_NO_STORE_HEADERS, validatePublicHostname } from "@/lib/security";
import { assertPublicDnsResolution } from "@/lib/security-server";
import type { CandidateProfile, EmailDiscoveryReport } from "@/types/domain";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { candidate?: CandidateProfile };
    const candidate = body?.candidate;
    if (!candidate || !candidate.name) {
      return NextResponse.json(
        { error: "Provide an evaluated candidate profile before running discovery." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const { startups, founders } = await getLiveSnapshot();
    const matches = rankFoundersForCandidate(candidate, startups, founders);

    const suitableMatches = matches.filter((m) => m.hasSuitableOpening);
    const liveBatchTargets = (suitableMatches.length > 0 ? suitableMatches : matches)
      .filter((m) => validatePublicHostname(m.startup.domain).ok)
      .slice(0, 5);

    const liveReports = await Promise.all(
      liveBatchTargets.map(async (m) => {
        await assertPublicDnsResolution(m.startup.domain);
        return runLiveEmailDiscovery({
          founderId: m.founder.id,
          founderName: m.founder.name,
          startupName: m.startup.name,
          domain: m.startup.domain,
          stage: m.startup.stage,
          publicHookUrl: m.founder.public_hook_url,
          fallbackPattern: m.founder.inferred_email_pattern,
        });
      })
    );

    const verifications: Record<string, EmailDiscoveryReport> = {};
    for (const rep of liveReports) {
      verifications[rep.founder_id] = rep;
    }

    const suitableStartupsCount = new Set(suitableMatches.map((m) => m.startup.id)).size;
    const domainClusters = Array.from(
      new Set(suitableMatches.flatMap((m) => m.matchedDomainClusters ?? []))
    );

    return NextResponse.json(
      {
        matches,
        verifications,
        summary: {
          startupsScanned: startups.length,
          suitableStartupsCount,
          foundersMatched: suitableMatches.length,
          liveEmailsChecked: liveReports.length,
          extractedSkillsCount: candidate.skills.length,
          domainClusters,
        },
        ranAt: new Date().toISOString(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("Discovery pipeline error:", err);
    return NextResponse.json(
      { error: "Failed to run discovery pipeline." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
