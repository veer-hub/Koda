import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live-store";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { generateEmailWithOptionalLlm } from "@/lib/email-generator";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { CandidateProfile, EmailAngle } from "@/types/domain";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const candidate = body?.candidate as CandidateProfile | undefined;
    const founderId = String(body?.founderId || "");
    const angle = (body?.angle || "company_need") as EmailAngle;

    if (!candidate || !founderId) {
      return NextResponse.json(
        { error: "Missing candidate profile or founderId." },
        { status: 400 }
      );
    }

    const { startups, founders } = await getLiveSnapshot();
    const ranked = rankFoundersForCandidate(candidate, startups, founders);
    const match = ranked.find((r) => r.founder.id === founderId);

    if (!match) {
      return NextResponse.json({ error: "Founder not found." }, { status: 404 });
    }

    const draft = await generateEmailWithOptionalLlm({ candidate, match, angle });
    const lint = lintOutreachEmail({
      subject: draft.subject,
      body: draft.body,
      factIds: draft.fact_ids,
      citations: draft.citations,
    });

    return NextResponse.json({ draft, lint });
  } catch (err) {
    console.error("Email generation error:", err);
    return NextResponse.json({ error: "Failed to generate email draft." }, { status: 500 });
  }
}
