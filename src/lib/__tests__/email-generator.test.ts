import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { generateDay4FollowUp, generateDeterministicEmail } from "@/lib/email-generator";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { EmailAngle, Founder, Startup } from "@/types/domain";

const startups = startupsRaw as Startup[];
const founders = foundersRaw as Founder[];

describe("Deterministic Grounded Email Synthesizer", () => {
  it("produces linter-passing <115w emails with valid fact_ids and highlighted spans across all 3 angles", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const topMatch = rankFoundersForCandidate(candidate, startups, founders)[0];
    const angles: EmailAngle[] = ["company_need", "product_audit", "shared_context"];

    for (const angle of angles) {
      const draft = generateDeterministicEmail({ candidate, match: topMatch, angle });
      const lint = lintOutreachEmail({
        subject: draft.subject,
        body: draft.body,
        factIds: draft.fact_ids,
        citations: draft.citations,
      });

      expect(draft.engine_mode).toBe("deterministic");
      expect(draft.fact_ids.length).toBeGreaterThanOrEqual(2);
      expect(draft.highlighted_spans.length).toBeGreaterThanOrEqual(1);
      for (const span of draft.highlighted_spans) {
        expect(draft.body).toContain(span.text);
      }
      expect(lint.wordCount).toBeLessThanOrEqual(115);
      expect(lint.passed).toBe(true);
      expect(lint.score).toBeGreaterThanOrEqual(85);
    }
  });

  it("generates a crisp Day +4 follow-up draft", () => {
    const followUp = generateDay4FollowUp({
      founderName: "Vivek Raghavan",
      startupName: "Sarvam AI",
      candidateName: "Aarav Mehta",
      originalSubject: "WebRTC voice streaming at Sarvam AI",
      needTitle: "Live Role: WebRTC Engineer",
    });

    expect(followUp.subject).toBe("Re: WebRTC voice streaming at Sarvam AI");
    expect(followUp.body).toContain("Hi Vivek");
    expect(followUp.body).toContain("Sarvam AI");
  });
});
