import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import {
  applyReviewerDecision,
  buildBaselineEmailReport,
  computeEmailConfidence,
  generateFounderEmailPatterns,
  inferPatternFromObservedEmail,
  isDisposableDomain,
  isRoleAddress,
  resolveVerificationStatus,
  validateEmailSyntax,
} from "@/lib/email-discovery";
import { rankFoundersForCandidate } from "@/lib/matcher";
import type { CandidateProfile, EmailVerificationChecks, Founder, Startup } from "@/types/domain";

describe("email-discovery, 8 verification statuses & domain-cluster matching", () => {
  it("ranks {first}@domain first for Seed Google Workspace startups and {first}.{last}@domain for Series B+ / M365", () => {
    const seedPatterns = generateFounderEmailPatterns({
      founderName: "Pratyush Kumar",
      domain: "sarvam.ai",
      stage: "Seed",
      mxProvider: "Google Workspace",
    });
    expect(seedPatterns[0]?.pattern).toBe("{first}@sarvam.ai");
    expect(seedPatterns[0]?.address_preview).toBe("pratyush@sarvam.ai");

    const enterprisePatterns = generateFounderEmailPatterns({
      founderName: "Harshil Mathur",
      domain: "razorpay.com",
      stage: "Series B+",
      mxProvider: "Microsoft 365",
    });
    expect(enterprisePatterns[0]?.pattern).toBe("{first}.{last}@razorpay.com");
    expect(enterprisePatterns[0]?.address_preview).toBe("harshil.mathur@razorpay.com");
  });

  it("validates RFC syntax, detects disposable domains, and filters out role inboxes", () => {
    expect(validateEmailSyntax("pratyush@sarvam.ai")).toBe(true);
    expect(validateEmailSyntax("invalid..dot@sarvam.ai")).toBe(false);
    expect(isDisposableDomain("mailinator.com")).toBe(true);
    expect(isDisposableDomain("sarvam.ai")).toBe(false);
    expect(isRoleAddress("careers@sarvam.ai")).toBe(true);
    expect(isRoleAddress("pratyush@sarvam.ai")).toBe(false);
  });

  it("infers naming convention from colleague public email without trusting role inboxes", () => {
    const dotted = inferPatternFromObservedEmail("ananya.sharma@acme.in", "acme.in");
    expect(dotted?.pattern).toBe("{first}.{last}@acme.in");
    expect(inferPatternFromObservedEmail("contact@acme.in", "acme.in")).toBeNull();
  });

  it("implements all 8 exact statuses cleanly and never treats MX or SMTP catch-all as confirmed", () => {
    const baseChecks: EmailVerificationChecks = {
      syntax_valid: true,
      is_disposable: false,
      is_role_address: false,
      domain_has_mx: true,
      mx_records: ["aspmx.l.google.com"],
      mx_provider: "Google Workspace",
      has_spf: true,
      has_dmarc: true,
      dmarc_policy: "reject",
      smtp_status: "skipped_flag_off",
      catch_all_risk: "medium",
      smtp_note: "MX only.",
    };

    expect(
      resolveVerificationStatus({
        discoveryMethod: "public_page_direct",
        verification: baseChecks,
        isLiveChecked: true,
      })
    ).toBe("PUBLISHED");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: baseChecks,
        isLiveChecked: true,
        providerVerified: true,
      })
    ).toBe("PROVIDER_VERIFIED");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: { ...baseChecks, smtp_status: "accepted_non_proof", catch_all_risk: "low" },
        isLiveChecked: true,
      })
    ).toBe("SMTP_ACCEPTED");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: baseChecks,
        isLiveChecked: true,
      })
    ).toBe("DOMAIN_VALID");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: baseChecks,
        isLiveChecked: false,
      })
    ).toBe("INFERRED");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: { ...baseChecks, smtp_status: "catch_all_detected" },
        isLiveChecked: true,
      })
    ).toBe("UNKNOWN");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "stage_mx_pattern_prior",
        verification: { ...baseChecks, is_disposable: true },
        isLiveChecked: true,
      })
    ).toBe("INVALID");

    expect(
      resolveVerificationStatus({
        discoveryMethod: "public_page_direct",
        verification: baseChecks,
        isLiveChecked: true,
        reviewerDecision: "rejected",
      })
    ).toBe("REJECTED");

    const conf = computeEmailConfidence({
      discoveryMethod: "stage_mx_pattern_prior",
      verification: baseChecks,
      verificationStatus: "DOMAIN_VALID",
      isLiveChecked: true,
    });
    expect(conf.score).toBeLessThan(80);
  });

  it("saves all 8 verification record fields and honors human reviewer rejection", () => {
    const matches = rankFoundersForCandidate(
      SAMPLE_CANDIDATES[0],
      startupsRaw as Startup[],
      foundersRaw as Founder[]
    );
    const baseline = buildBaselineEmailReport(matches[0]);
    expect(baseline.record.email_address).toBeTruthy();
    expect(baseline.record.discovery_method).toBeTruthy();
    expect(baseline.record.verification_status).toBe("INFERRED");
    expect(baseline.record.verification_timestamp).toBeTruthy();
    expect(baseline.record.explanation).toBeTruthy();
    expect(baseline.record.reviewer_decision).toBe("pending");

    const rejected = applyReviewerDecision(baseline, "rejected");
    expect(rejected.verification_status).toBe("REJECTED");
    expect(rejected.record.reviewer_decision).toBe("rejected");
  });

  it("prioritizes AI/Cloud startups over generic technology keywords when candidate has Python/PyTorch/AWS", () => {
    const aiCandidate: CandidateProfile = {
      id: "ai_cand",
      name: "Asha",
      headline: "AI & Cloud Systems Engineer",
      education: ["IIT Delhi"],
      past_companies: [],
      skills: ["Python", "PyTorch", "AWS", "LLM Agents"],
      interests: ["Voice AI", "Cloud Infrastructure"],
      proof_of_work: [
        {
          id: "pow_ai",
          title: "PyTorch Inference on AWS",
          metric: "Scaled LLM inference on AWS EKS by 3x",
          stack: ["Python", "PyTorch", "AWS"],
        },
      ],
      target_cities: ["Bengaluru"],
      target_stages: ["Seed", "Series A"],
    };

    const ranked = rankFoundersForCandidate(
      aiCandidate,
      startupsRaw as Startup[],
      foundersRaw as Founder[]
    );
    const topMatch = ranked[0];
    expect(topMatch.matchedDomainClusters?.some((c) => c.includes("AI") || c.includes("Cloud"))).toBe(
      true
    );
    expect(topMatch.whyRelevant).toBeTruthy();
  });
});
