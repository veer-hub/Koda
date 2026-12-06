import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { rankFoundersForCandidate } from "@/lib/matcher";
import {
  buildCandidateIntelligence,
  buildFounderIntelligence,
  discoverGenuineConnections,
  selectBestAngle,
} from "@/lib/personalization/intelligence";
import {
  evaluatePersonalizationDraft,
  INSUFFICIENT_RESEARCH_MESSAGE,
  regenerateEmailParagraph,
  runAntiAiQualityFilter,
  runFinalFactualVerification,
  runPersonalizationPipeline,
} from "@/lib/personalization/pipeline";
import type { Founder, Startup } from "@/types/domain";

const startups = startupsRaw as Startup[];
const founders = foundersRaw as Founder[];

describe("Multi-Stage Research & Personalization Pipeline", () => {
  it("Stage A separates academic projects from work experience and gates founder-to-founder tone", () => {
    const studentCandidate = {
      ...SAMPLE_CANDIDATES[0],
      proof_of_work: [
        {
          id: "pow_capstone",
          title: "University Capstone — Distributed Cache",
          metric: "Built Raft key-value store in Go for academic systems course",
          stack: ["Go", "Distributed Systems"],
        },
        ...SAMPLE_CANDIDATES[0].proof_of_work,
      ],
    };

    const intel = buildCandidateIntelligence(studentCandidate);
    expect(intel.is_founder_candidate).toBe(false);
    expect(intel.programming_languages).toContain("TypeScript");
    expect(intel.top_5_selling_points.length).toBeGreaterThanOrEqual(2);
    expect(intel.claims.length).toBeGreaterThan(3);

    const capstone = intel.projects.find((p) => p.id === "pow_capstone");
    expect(capstone?.is_academic_only).toBe(true);
    expect(intel.professional_experience).not.toContain("University Capstone — Distributed Cache");

    const founderCandidate = buildCandidateIntelligence({
      ...SAMPLE_CANDIDATES[0],
      headline: "Co-Founder & Systems Engineer • Real-Time Voice Infra",
      past_companies: ["Co-Founder, EchoLabs (2024)"],
    });
    expect(founderCandidate.is_founder_candidate).toBe(true);
  });

  it("Stage B prioritizes sources 1-7, distinguishes recent vs older dates, and never assumes hiring without verification", async () => {
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const vivek = founders.find((f) => f.startup_id === "sarvam-ai")!;
    const oldStartup: Startup = {
      ...sarvam,
      ats_source: undefined,
      active_needs: [
        {
          id: "need_unverified_1",
          category: "engineering",
          title: "Voice latency architecture",
          evidence_url: "https://sarvam.ai/",
          required_skills: ["WebRTC", "TypeScript"],
          urgency: "high",
        },
      ],
      recent_triggers: [
        {
          id: "trig_old",
          date: "2023-02",
          summary: "Published early speech benchmark note.",
          source_url: "https://sarvam.ai/blog",
        },
      ],
    };

    const intel = await buildFounderIntelligence(oldStartup, vivek);
    expect(intel.findings[0].source_priority).toBe(1);
    expect(intel.verified_hiring_signals).toHaveLength(0);
    expect(intel.recent_developments[0].is_recent).toBe(false);
  });

  it("Stages C-E build 3 genuinely distinct variations, obey length modes & tones, and never fake product use", async () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const sarvamMatch = rankFoundersForCandidate(candidate, startups, founders).find(
      (m) => m.startup.id === "sarvam-ai"
    )!;

    const standardRes = await runPersonalizationPipeline({
      candidate,
      match: sarvamMatch,
      tone: "founder_to_founder", // should auto-downgrade for non-founder student
      lengthMode: "standard",
    });

    expect(standardRes.insufficient_information).toBe(false);
    expect(standardRes.variations).toHaveLength(3);

    const bodies = standardRes.variations.map((v) => v.body);
    expect(new Set(bodies).size).toBe(3);

    for (const v of standardRes.variations) {
      expect(v.tone).not.toBe("founder_to_founder");
      expect(v.subject_variants.length).toBeGreaterThanOrEqual(2);
      expect(v.evaluation.overall_score).toBeLessThanOrEqual(94);
      expect(v.evaluation.passed_factual_gate).toBe(true);
      expect(v.factual_verification.passed).toBe(true);
      expect(v.body.toLowerCase()).not.toContain("spent some time in");
      expect(v.body.toLowerCase()).not.toContain("hope you're doing well");
    }

    const conciseRes = await runPersonalizationPipeline({
      candidate,
      match: sarvamMatch,
      lengthMode: "concise",
    });
    const detailedRes = await runPersonalizationPipeline({
      candidate,
      match: sarvamMatch,
      lengthMode: "detailed",
    });
    expect(conciseRes.active_variation!.word_count).toBeLessThan(
      detailedRes.active_variation!.word_count
    );
  });

  it("supports single-paragraph regeneration without overwriting user-edited sibling paragraphs", async () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const match = rankFoundersForCandidate(candidate, startups, founders)[0];
    const res = await runPersonalizationPipeline({ candidate, match });
    const baseVar = res.active_variation!;

    const customBridge = "CUSTOM_USER_BRIDGE_KEEP_INTACT: built real-time WebRTC pipeline.";
    const updated = regenerateEmailParagraph({
      target: "opening",
      currentParagraphs: {
        ...baseVar.paragraphs,
        relevance_bridge: customBridge,
      },
      subject: baseVar.subject,
      variation: baseVar,
      candidate,
      candidateIntel: res.candidate_intel,
      founderIntel: res.founder_intel,
      allConnections: res.connections,
      variationSeed: 2,
    });

    expect(updated.body).toContain(customBridge);
  });

  it("flags insufficient research honestly rather than inventing connections", async () => {
    const sparseCandidate = {
      ...SAMPLE_CANDIDATES[0],
      skills: [],
      interests: [],
      past_companies: [],
      education: [],
      proof_of_work: [],
      answers: undefined,
    };
    const match = rankFoundersForCandidate(sparseCandidate, startups, founders)[0];
    const res = await runPersonalizationPipeline({ candidate: sparseCandidate, match });

    expect(res.insufficient_information).toBe(true);
    expect(res.insufficient_message).toBe(INSUFFICIENT_RESEARCH_MESSAGE);
    expect(res.variations).toHaveLength(0);
  });

  it("Stage 8 Anti-AI Filter & Stage 9 Factual Verification + Stage 4 Evaluator catch and fail fabricated claims", async () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const vivek = founders.find((f) => f.startup_id === "sarvam-ai")!;
    const noHiringStartup: Startup = {
      ...sarvam,
      ats_source: undefined,
      active_needs: sarvam.active_needs.map((n) => ({
        ...n,
        is_live_ats: false,
        evidence_url: "https://sarvam.ai/",
      })),
    };

    const cIntel = buildCandidateIntelligence(candidate);
    const fIntel = await buildFounderIntelligence(noHiringStartup, vivek);
    const match = rankFoundersForCandidate(candidate, [noHiringStartup], [vivek])[0];
    const conns = discoverGenuineConnections(cIntel, fIntel, match);
    const { connection } = selectBestAngle(conns);

    const pollutedDraft = `Hi Vivek,

Hope you're doing well! I am deeply passionate and excited to see Sarvam AI is currently hiring for an open role!

I cut database latency by 99.9% for 10M daily users using Erlang.

Looking forward to hearing from you soon!

Best,
Aarav`;

    const antiAi = runAntiAiQualityFilter(pollutedDraft);
    expect(antiAi.clean).toBe(false);
    expect(antiAi.flags.length).toBeGreaterThanOrEqual(2);

    const factual = runFinalFactualVerification({
      body: antiAi.rewritten_body,
      candidateIntel: cIntel,
      founderIntel: fIntel,
      connections: conns,
    });
    expect(factual.passed).toBe(false);
    expect(factual.unsupported_claims.length).toBeGreaterThanOrEqual(2);

    const evaluation = evaluatePersonalizationDraft({
      subject: "Quick note",
      body: antiAi.rewritten_body,
      lengthMode: "standard",
      connection: connection!,
      founderIntel: fIntel,
      antiAi,
      factual,
    });
    expect(evaluation.passed_factual_gate).toBe(false);
    expect(evaluation.status).toBe("failed_fabrication");
    expect(evaluation.hard_penalties.length).toBeGreaterThanOrEqual(1);
  });
});
