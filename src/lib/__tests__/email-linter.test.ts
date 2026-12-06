import { describe, expect, it } from "vitest";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { MatchFactCitation } from "@/types/domain";

const sampleCitations: MatchFactCitation[] = [
  {
    fact_id: "need_sarvam_01",
    source: "company_need",
    label: "Active Need",
    detail: "Sub-300ms WebRTC voice streaming pipeline",
  },
  {
    fact_id: "pow_aarav_01",
    source: "candidate_proof",
    label: "OpusFrame",
    detail: "Cut audio-chunk buffering latency by 42% (480ms -> 275ms)",
  },
];

describe("Pre-Send Email Quality Linter", () => {
  it("gives high readiness score to a crisp, grounded <115w email", () => {
    const result = lintOutreachEmail({
      subject: "Sub-300ms WebRTC audio for Sarvam",
      body: `Hi Vivek,

Saw Sarvam's push on sub-300ms WebRTC voice streaming for Indic agents.

I recently built OpusFrame in Next.js + WebRTC, cutting audio-chunk buffering latency by 42% (480ms -> 275ms). Happy to share the benchmark repo.

Worth a 12-min chat or a quick 2-min Loom showing how I'd profile your pipeline?

— Aarav`,
      factIds: ["need_sarvam_01", "pow_aarav_01"],
      citations: sampleCitations,
    });

    expect(result.passed).toBe(true);
    expect(result.wordCount).toBeLessThanOrEqual(115);
    expect(result.clichesFound).toHaveLength(0);
    expect(result.score).toBeGreaterThanOrEqual(95);
  });

  it("rejects AI-slop clichés, bloated length, and missing company-need citations", () => {
    const bloated = Array(130).fill("word").join(" ");
    const result = lintOutreachEmail({
      subject: "Passionate engineer looking to revolutionize synergy at your company",
      body: `I hope this finds you well! I am deeply passionate about your journey and want to delve into synergy for a 30-minute call. ${bloated}`,
      factIds: [],
      citations: sampleCitations,
    });

    expect(result.passed).toBe(false);
    expect(result.clichesFound.length).toBeGreaterThanOrEqual(3);
    expect(result.hasNeedCitation).toBe(false);
    expect(result.hasProofCitation).toBe(false);
    expect(result.score).toBeLessThan(50);
  });
});
