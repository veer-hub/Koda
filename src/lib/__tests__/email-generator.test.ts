import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { generateDay4FollowUp, generateDeterministicEmail, generateSmartwriterIcebreakers } from "@/lib/email-generator";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { EmailAngle, EmailTone, Founder, Startup } from "@/types/domain";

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

  it("avoids title duplication in proof sentences, provides icebreakers & subject variants, and varies by tone", () => {
    const candidate = {
      ...SAMPLE_CANDIDATES[0],
      proof_of_work: [
        {
          id: "pow_dup_1",
          title: "Cloud Chatbot",
          metric: "Built a cloud chatbot that translates user text into seven languages using AWS Lex",
          stack: ["AWS Lex", "AWS Translate"],
        },
      ],
    };
    const topMatch = rankFoundersForCandidate(candidate, startups, founders)[0];
    const icebreakers = generateSmartwriterIcebreakers(candidate, topMatch);
    expect(icebreakers.length).toBeGreaterThanOrEqual(2);

    const tones: EmailTone[] = ["peer_builder", "technical_deep", "warm_concise"];
    const bodies = tones.map(
      (tone) => generateDeterministicEmail({ candidate, match: topMatch, angle: "company_need", tone }).body
    );

    for (const b of bodies) {
      expect(b).not.toMatch(/At Cloud Chatbot,\s*I built a cloud chatbot/i);
    }
    expect(new Set(bodies).size).toBeGreaterThanOrEqual(2);

    const remixed = generateDeterministicEmail({
      candidate,
      match: topMatch,
      angle: "company_need",
      variationSeed: 1,
      customInstruction: "Can start full-time next month",
    });
    expect(remixed.subject_variants?.length).toBeGreaterThanOrEqual(2);
    expect(remixed.body).toContain("Can start full-time next month");
    expect(remixed.personalization_score).toBeGreaterThanOrEqual(60);
  });

  it("handles YC placeholder teams cleanly without broken greetings, truncated parens, or scraper prose", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const ycStartup: Startup = {
      id: "yc_helloverify",
      name: "Helloverify",
      domain: "helloverify.ae",
      city: "Delhi NCR",
      sector: "B2B",
      stage: "Seed",
      one_liner: "Digital background screening and employee verification APIs across India.",
      tech_stack: ["TypeScript", "React", "Python", "PostgreSQL"],
      active_needs: [
        {
          id: "need_yc_hello",
          category: "engineering",
          title: "Live YC Hiring (Winter 2018): Founding / Full-Stack Engineering",
          evidence_url: "https://www.ycombinator.com/companies/helloverify",
          required_skills: ["TypeScript", "React", "Python"],
          urgency: "high",
          is_live_ats: true,
        },
      ],
      recent_triggers: [
        {
          id: "trig_yc_hello",
          date: "2026-12",
          summary: "Flagged as actively hiring on YC public directory (Winter 2018).",
          source_url: "https://www.ycombinator.com/companies/helloverify",
        },
      ],
      product_audit_hooks: [
        "Public YC listing (Winter 2018) indicates active product & engineering expansion—review live onboarding flow on helloverify.ae.",
      ],
      why_work_here: "Lean YC B2B engineering team.",
      source_tags: ["yc-oss-live"],
    };
    const ycFounder: Founder = {
      id: "f_yc_hello_team",
      startup_id: "yc_helloverify",
      name: "Helloverify Founding Team",
      role: "Founders & Engineering Lead",
      education: ["Y Combinator"],
      past_companies: ["Winter 2018"],
      themes_and_interests: ["B2B", "Verification APIs"],
      public_hook: "Actively hiring via Y Combinator (Winter 2018) for Delhi NCR builders.",
      public_hook_url: "https://www.ycombinator.com/companies/helloverify",
      inferred_email_pattern: "{first}@helloverify.ae",
      mx_provider: "Microsoft 365",
      has_spf: true,
      has_dmarc: true,
    };

    const match = rankFoundersForCandidate(candidate, [ycStartup], [ycFounder])[0];
    const draft = generateDeterministicEmail({ candidate, match, angle: "company_need" });

    expect(draft.body).toContain("Hi Helloverify team,");
    expect(draft.body).not.toMatch(/Hi Helloverify,/);
    expect(draft.subject).not.toMatch(/Live YC Hiring/i);
    expect((draft.subject.match(/\(/g) || []).length).toBe(
      (draft.subject.match(/\)/g) || []).length
    );
    expect(draft.body.toLowerCase()).not.toContain("flagged as actively hiring");
    expect(draft.body.toLowerCase()).not.toContain("public yc listing");
    expect(draft.body.toLowerCase()).not.toContain("live yc hiring");
  });

  it("avoids awkward verb collisions across curated startups and produces distinct remix variations", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const topMatches = rankFoundersForCandidate(candidate, startups, founders).slice(0, 6);

    for (const match of topMatches) {
      for (const angle of ["company_need", "product_audit", "shared_context"] as EmailAngle[]) {
        const draft = generateDeterministicEmail({ candidate, match, angle });
        const lint = lintOutreachEmail({
          subject: draft.subject,
          body: draft.body,
          factIds: draft.fact_ids,
          citations: draft.citations,
        });

        expect(draft.body).not.toMatch(/\bmoved on (?:expanded|launched|shipped|scaled|surpassed|released|rolled)\b/i);
        expect(draft.body).not.toMatch(/\bspotted an angle around\b/i);
        expect(draft.body).not.toMatch(/\bCaught your work on (?:leads|previously|architected|maintains)\b/i);
        expect(lint.passed).toBe(true);
        expect(lint.score).toBeGreaterThanOrEqual(85);
      }
    }

    const v0 = generateDeterministicEmail({ candidate, match: topMatches[0], angle: "company_need", variationSeed: 0 });
    const v1 = generateDeterministicEmail({ candidate, match: topMatches[0], angle: "company_need", variationSeed: 1 });
    const v2 = generateDeterministicEmail({ candidate, match: topMatches[0], angle: "company_need", variationSeed: 2 });
    expect(new Set([v0.body, v1.body, v2.body]).size).toBe(3);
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
