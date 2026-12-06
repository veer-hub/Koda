import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { rankFoundersForCandidate } from "@/lib/matcher";
import type { Founder, Startup } from "@/types/domain";

const startups = startupsRaw as Startup[];
const founders = foundersRaw as Founder[];

describe("2-Axis Explainable Match Ranker", () => {
  it("ranks founders between 0 and 100 sorted descending with explicit 60/40 breakdowns and fact_ids", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const ranked = rankFoundersForCandidate(candidate, startups, founders);

    expect(ranked.length).toBe(founders.length);
    for (let i = 0; i < ranked.length; i++) {
      const m = ranked[i];
      expect(m.totalScore).toBeGreaterThanOrEqual(0);
      expect(m.totalScore).toBeLessThanOrEqual(100);
      expect(m.needFitScore).toBeLessThanOrEqual(60);
      expect(m.warmthScore).toBeLessThanOrEqual(40);
      expect(m.totalScore).toBe(m.needFitScore + m.warmthScore);
      expect(m.citations.some((c) => c.source === "company_need")).toBe(true);
      expect(m.citations.some((c) => c.source === "candidate_proof")).toBe(true);

      if (i > 0) {
        expect(ranked[i - 1].totalScore).toBeGreaterThanOrEqual(m.totalScore);
      }
    }

    const top5StartupIds = ranked.slice(0, 5).map((r) => r.startup.id);
    expect(
      top5StartupIds.some((id) => ["composio", "sarvam-ai", "smallest-ai", "emergent"].includes(id))
    ).toBe(true);
  });

  it("prioritizes live ATS roles in matchedNeeds when present", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const customStartups: Startup[] = [
      {
        ...(startups[0] as Startup),
        active_needs: [
          ...(startups[0] as Startup).active_needs,
          {
            id: "live_role_test",
            category: "engineering",
            title: "Live Role: WebRTC Streaming Engineer",
            evidence_url: "https://jobs.ashbyhq.com/sarvam/123",
            required_skills: ["WebRTC", "TypeScript", "Next.js"],
            urgency: "high",
            is_live_ats: true,
          },
        ],
      },
    ];
    const sarvamFounders = founders.filter((f) => f.startup_id === customStartups[0].id);
    const ranked = rankFoundersForCandidate(candidate, customStartups, sarvamFounders);

    expect(ranked[0].matchedNeeds[0].id).toBe("live_role_test");
  });
});
