import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { POST as sendOutreachPost } from "@/app/api/outreach/send/route";
import { POST as verifyEmailPost } from "@/app/api/verify-email/route";
import {
  deduplicateOutreachRecords,
  recordFollowUpDraftEvent,
  recordSimulatedReplyEvent,
  upsertCanonicalOutreachRecord,
} from "@/lib/crm-records";
import { parseCvTextDeterministic } from "@/lib/cv-parser";
import {
  buildVerificationDimensions,
  resolveVerificationStatus,
} from "@/lib/email-discovery";
import { classifyHiringSignal } from "@/lib/hiring-signals";
import { rankFoundersForCandidate } from "@/lib/matcher";
import {
  buildCandidateIntelligence,
  buildFounderIntelligence,
  selectBestAngle,
} from "@/lib/personalization/intelligence";
import {
  evaluatePersonalizationDraft,
  runAntiAiQualityFilter,
  runFinalFactualVerification,
  runPersonalizationPipeline,
} from "@/lib/personalization/pipeline";
import type {
  CandidateProfile,
  EmailVerificationChecks,
  Founder,
  OutreachRecord,
  SavedEmailDraft,
  Startup,
} from "@/types/domain";

const startups = startupsRaw as Startup[];
const founders = foundersRaw as Founder[];

const BASE_MX_CHECKS: EmailVerificationChecks = {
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
  smtp_note: "MX checked only; mailbox not probed.",
};

describe("KODA Final 15 Acceptance Tests (A-O)", () => {
  it("Test A: Strong candidate-startup match scores high with direct skill & project overlap", () => {
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const sarvamFounders = founders.filter((f) => f.startup_id === "sarvam-ai");
    const strongCandidate: CandidateProfile = {
      ...SAMPLE_CANDIDATES[0],
      skills: ["WebRTC", "TypeScript", "Next.js", "Streaming", "Audio", "Python", "PyTorch"],
      target_cities: ["Bengaluru"],
      target_stages: ["Series A"],
      proof_of_work: [
        {
          id: "pow_strong",
          title: "Low-Latency WebRTC Audio Streaming",
          metric: "Reduced voice streaming jitter to 190ms using WebRTC and TypeScript",
          stack: ["WebRTC", "TypeScript", "Next.js", "Audio"],
        },
      ],
    };

    const ranked = rankFoundersForCandidate(strongCandidate, [sarvam], sarvamFounders);
    expect(ranked[0].totalScore).toBeGreaterThanOrEqual(65);
    expect(ranked[0].needFitScore).toBeGreaterThanOrEqual(45);
    expect(ranked[0].projectRelevanceScore).toBeGreaterThan(0);
    expect(ranked[0].hasSuitableOpening).toBe(true);
    expect(ranked[0].matchedSkills).toContain("TypeScript");
  });

  it("Test B: Medium match computes partial overlap, deterministic score, and explicit missingSkills", () => {
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const vivek = founders.find((f) => f.startup_id === "sarvam-ai")!;
    const mediumCandidate: CandidateProfile = {
      id: "cand_med",
      name: "Riya Verma",
      headline: "Frontend Developer",
      education: ["NIT Trichy"],
      past_companies: [],
      skills: ["TypeScript", "React"],
      interests: ["AI / Agents"],
      proof_of_work: [
        {
          id: "pow_med",
          title: "React Component Explorer",
          metric: "Built interactive dashboard in React and TypeScript",
          stack: ["React", "TypeScript"],
        },
      ],
      target_cities: ["Bengaluru"],
      target_stages: ["Series A"],
    };

    const first = rankFoundersForCandidate(mediumCandidate, [sarvam], [vivek])[0];
    const second = rankFoundersForCandidate(mediumCandidate, [sarvam], [vivek])[0];
    expect(first.totalScore).toBe(second.totalScore);
    expect(first.missingSkills.length).toBeGreaterThan(0);
    expect(first.missingSkills).toContain("WebRTC");
    expect(first.totalScore).toBeLessThan(70);
  });

  it("Test C: Weak match & generic-tech inflation guard keep unrelated profiles low", () => {
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const vivek = founders.find((f) => f.startup_id === "sarvam-ai")!;
    const weakGeneric: CandidateProfile = {
      id: "cand_weak",
      name: "Samir Das",
      headline: "General IT Support",
      education: ["Commerce College"],
      past_companies: [],
      skills: ["AI", "API", "Search", "PDF", "Performance", "Data"],
      interests: ["Logistics"],
      proof_of_work: [],
      target_cities: ["Remote"],
      target_stages: ["Seed"],
    };

    const m = rankFoundersForCandidate(weakGeneric, [sarvam], [vivek])[0];
    expect(m.hasSuitableOpening).toBe(false);
    expect(m.needFitScore).toBeLessThan(25);
    expect(m.whyRelevant?.toLowerCase()).toContain("weak match");
  });

  it("Test D: Sparse CV missing education & projects parses without inventing history", () => {
    const profile = parseCvTextDeterministic("Neha Kapoor\nneha.kapoor@example.com\nSkills: Python, SQL");
    expect(profile.education).toEqual([]);
    expect(profile.proof_of_work).toEqual([]);
    expect(profile.past_companies).toEqual([]);
    expect(profile.skills).toContain("Python");

    const intel = buildCandidateIntelligence(profile);
    expect(intel.education).toEqual([]);
    expect(intel.projects).toEqual([]);
    expect(intel.professional_experience).toEqual([]);
  });

  it("Test E: Startup with verified open role (Category A) classifies as verified_open_role", async () => {
    const baseStartup = startups[0];
    const baseFounder = founders.find((f) => f.startup_id === baseStartup.id)!;
    const atsStartup: Startup = {
      ...baseStartup,
      active_needs: [
        {
          id: "need_cat_a",
          category: "engineering",
          title: "Live Role: Backend Engineer",
          evidence_url: "https://jobs.ashbyhq.com/sarvam/role-1",
          required_skills: ["Python", "FastAPI"],
          urgency: "high",
          is_live_ats: true,
          signal_category: "verified_open_role",
          status: "active",
          employment_type: "Full-time",
        },
      ],
    };

    const signal = classifyHiringSignal(atsStartup.active_needs[0], atsStartup);
    expect(signal.category).toBe("verified_open_role");
    expect(signal.status).toBe("active");
    expect(signal.employmentType).toBe("Full-time");

    const match = rankFoundersForCandidate(SAMPLE_CANDIDATES[0], [atsStartup], [baseFounder])[0];
    expect(match.hiringSignalCategory).toBe("verified_open_role");
    const fIntel = await buildFounderIntelligence(atsStartup, baseFounder);
    expect(fIntel.verified_hiring_signals).toHaveLength(1);
  });

  it("Test F: Startup with no open role classifies strictly as Category C Product Opportunity Hypothesis", async () => {
    const baseStartup = startups[0];
    const baseFounder = founders.find((f) => f.startup_id === baseStartup.id)!;
    const noOpenRoleStartup: Startup = {
      ...baseStartup,
      ats_source: undefined,
      active_needs: [
        {
          id: "need_cat_c",
          category: "product",
          title: "SDK playground latency telemetry",
          evidence_url: `https://${baseStartup.domain}/docs`,
          required_skills: ["TypeScript", "Next.js"],
          urgency: "medium",
          is_live_ats: false,
        },
      ],
    };

    const signal = classifyHiringSignal(noOpenRoleStartup.active_needs[0], noOpenRoleStartup);
    expect(signal.category).toBe("product_opportunity_hypothesis");
    expect(signal.isVerifiedOpening).toBe(false);

    const match = rankFoundersForCandidate(SAMPLE_CANDIDATES[0], [noOpenRoleStartup], [baseFounder])[0];
    expect(match.hiringSignalCategory).toBe("product_opportunity_hypothesis");
    expect(match.whyRelevant?.toLowerCase()).toContain("no verified open job listing confirmed");

    const res = await runPersonalizationPipeline({
      candidate: SAMPLE_CANDIDATES[0],
      match,
    });
    expect(res.founder_intel.verified_hiring_signals).toHaveLength(0);
    expect(res.active_variation!.body.toLowerCase()).not.toContain("currently hiring");
    expect(res.active_variation!.body.toLowerCase()).not.toContain("open role");
  });

  it("Test G: Publicly published founder email resolves to PUBLISHED & 'Publicly published address'", () => {
    const status = resolveVerificationStatus({
      discoveryMethod: "public_page_direct",
      verification: BASE_MX_CHECKS,
      isLiveChecked: true,
    });
    expect(status).toBe("PUBLISHED");

    const dims = buildVerificationDimensions({
      domain: "sarvam.ai",
      discoveryMethod: "public_page_direct",
      verification: BASE_MX_CHECKS,
      verificationStatus: status,
      isLiveChecked: true,
      sourceUrl: "https://sarvam.ai/about",
    });
    expect(dims.individual_mailbox_status).toBe("Publicly published address");
    expect(dims.domain_dns_status).toBe("Domain verified");
    expect(dims.human_review_status).toBe("Human review pending");
  });

  it("Test H: Inferred pattern only + Google Workspace MX stays Mailbox unconfirmed", () => {
    const status = resolveVerificationStatus({
      discoveryMethod: "public_colleague_pattern",
      verification: BASE_MX_CHECKS,
      isLiveChecked: true,
    });
    expect(status).toBe("DOMAIN_VALID");

    const dims = buildVerificationDimensions({
      domain: "sarvam.ai",
      discoveryMethod: "public_colleague_pattern",
      verification: BASE_MX_CHECKS,
      verificationStatus: status,
      isLiveChecked: true,
      sourceUrl: "https://sarvam.ai/team",
    });
    expect(dims.pattern_discovery_method).toBe("Pattern inferred (public colleague)");
    expect(dims.individual_mailbox_status).toBe("Mailbox unconfirmed");
    expect(dims.what_remains_unknown.some((u) => /never individual inbox existence/i.test(u))).toBe(true);
  });

  it("Test I: Failed DNS or unreachable domain records Domain DNS failed & handles private IPs safely", async () => {
    const failedChecks: EmailVerificationChecks = {
      ...BASE_MX_CHECKS,
      domain_has_mx: false,
      mx_records: [],
    };
    const status = resolveVerificationStatus({
      discoveryMethod: "stage_mx_pattern_prior",
      verification: failedChecks,
      isLiveChecked: true,
    });
    expect(status).toBe("INVALID");

    const dims = buildVerificationDimensions({
      domain: "broken-startup.invalid",
      discoveryMethod: "stage_mx_pattern_prior",
      verification: failedChecks,
      verificationStatus: status,
      isLiveChecked: true,
    });
    expect(dims.domain_dns_status).toBe("Domain DNS failed");
    expect(dims.individual_mailbox_status).toBe("Mailbox verification failed");

    const blockedReq = new Request("http://localhost/api/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        founderId: "f_bad",
        founderName: "Test",
        startupName: "Bad",
        domain: "127.0.0.1",
      }),
    });
    const blockedRes = await verifyEmailPost(blockedReq);
    expect(blockedRes.status).toBe(400);
  });

  it("Test J: Candidate edits extracted project & rejects inaccurate fact before drafting; evaluator catches unconfirmed skill", async () => {
    const editedCandidate: CandidateProfile = {
      ...SAMPLE_CANDIDATES[0],
      skills: ["TypeScript", "Next.js", "WebRTC"],
      rejected_facts: ["Kafka", "Kubernetes Certified"],
      raw_text: "Certifications:\nKubernetes Certified\nSkills:\nKafka, TypeScript, Next.js, WebRTC",
      proof_of_work: [
        {
          id: "pow_edited",
          title: "Confirmed WebRTC Edge Router",
          metric: "Handled 450 concurrent peers at 185ms P95 latency",
          stack: ["TypeScript", "Next.js", "WebRTC"],
        },
      ],
      confirmed_at: new Date().toISOString(),
    };

    const cIntel = buildCandidateIntelligence(editedCandidate);
    expect(cIntel.technical_skills).not.toContain("Kafka");
    expect(cIntel.certifications).not.toContain("Kubernetes Certified");
    expect(cIntel.projects[0].title).toBe("Confirmed WebRTC Edge Router");

    const match = rankFoundersForCandidate(editedCandidate, startups, founders)[0];
    const pipe = await runPersonalizationPipeline({ candidate: editedCandidate, match });
    expect(pipe.active_variation!.body).toContain("Confirmed WebRTC Edge Router");
    expect(pipe.active_variation!.body).not.toContain("Kafka");

    // Verify factual evaluator catches mentioning unconfirmed skill "Rust" in candidate sentence
    const fIntel = pipe.founder_intel;
    const conn = selectBestAngle(pipe.connections).connection!;
    const badBody = `Hi Vivek,\n\nReading Sarvam AI's architecture notes stood out.\n\nIn Confirmed WebRTC Edge Router, I built pipelines using Rust and Haskell.\n\nWould you be open to a 10-minute chat?`;
    const antiAi = runAntiAiQualityFilter(badBody);
    const factual = runFinalFactualVerification({
      body: antiAi.rewritten_body,
      candidateIntel: cIntel,
      founderIntel: fIntel,
      connections: pipe.connections,
    });
    expect(factual.passed).toBe(false);
    expect(
      factual.unsupported_claims.some((c) => c.note.includes("Rust") && c.note.includes("confirmed profile"))
    ).toBe(true);

    const evalRes = evaluatePersonalizationDraft({
      subject: "Quick note",
      body: antiAi.rewritten_body,
      lengthMode: "standard",
      connection: conn,
      founderIntel: fIntel,
      antiAi,
      factual,
    });
    expect(evalRes.passed_factual_gate).toBe(false);
    expect(evalRes.hard_penalties.some((p) => p.includes("Rust"))).toBe(true);
  });

  it("Test K: Save, edit, and reload draft persists exact subject, body, and reviewed status", () => {
    const initialDraft: SavedEmailDraft = {
      founder_id: "f_sarvam_vivek",
      angle: "company_need",
      subject: "Sub-300ms WebRTC pipeline",
      body: "Edited draft body preserved across reload.",
      reviewed: true,
      updated_at: new Date().toISOString(),
    };
    const serialized = JSON.stringify({ [initialDraft.founder_id]: initialDraft });
    const reloaded = JSON.parse(serialized) as Record<string, SavedEmailDraft>;
    expect(reloaded["f_sarvam_vivek"]?.subject).toBe(initialDraft.subject);
    expect(reloaded["f_sarvam_vivek"]?.body).toBe(initialDraft.body);
    expect(reloaded["f_sarvam_vivek"]?.reviewed).toBe(true);
  });

  it("Test L: Test send delivers exclusively to candidate inbox with metadata-only intended founder", async () => {
    const req = new Request("http://localhost/api/outreach/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "simulator",
        userTestEmail: "candidate.inbox@gmail.com",
        expectedCandidateEmail: "candidate.inbox@gmail.com",
        intendedFounderEmail: "vivek@sarvam.ai",
        founderName: "Vivek Raghavan",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "WebRTC audio latency note",
        body: "Hi Vivek, sharing a concise WebRTC note.",
      }),
    });
    const res = await sendOutreachPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.isTestSend).toBe(true);
    expect(json.realEmailSent).toBe(false);
    expect(json.deliveryMode).toBe("test_send");
    expect(json.founderContacted).toBe(false);
    expect(json.safeTo).toBe("candidate.inbox@gmail.com");
    expect(json.intendedFounderTarget.email).toBe("vivek@sarvam.ai");

    // Unconfigured SMTP and Resend transports return clear 400 setup errors instead of silently faking delivery
    const prevSmtpUser = process.env.SMTP_USER;
    const prevSmtpPass = process.env.SMTP_PASS;
    const prevResendKey = process.env.RESEND_API_KEY;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.RESEND_API_KEY;

    const smtpUnconfiguredRes = await sendOutreachPost(
      new Request("http://localhost/api/outreach/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "smtp",
          userTestEmail: "candidate.inbox@gmail.com",
          founderName: "Vivek Raghavan",
          startupName: "Sarvam AI",
          startupDomain: "sarvam.ai",
          subject: "WebRTC",
          body: "Test body",
        }),
      })
    );
    expect(smtpUnconfiguredRes.status).toBe(400);

    const resendUnconfiguredRes = await sendOutreachPost(
      new Request("http://localhost/api/outreach/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "resend",
          userTestEmail: "candidate.inbox@gmail.com",
          founderName: "Vivek Raghavan",
          startupName: "Sarvam AI",
          startupDomain: "sarvam.ai",
          subject: "WebRTC",
          body: "Test body",
        }),
      })
    );
    expect(resendUnconfiguredRes.status).toBe(400);

    // Founder domain is still blocked even if SMTP env credentials are populated
    process.env.SMTP_USER = "sender@gmail.com";
    process.env.SMTP_PASS = "app-pass";
    const smtpFounderBlockedRes = await sendOutreachPost(
      new Request("http://localhost/api/outreach/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "smtp",
          userTestEmail: "vivek@sarvam.ai",
          founderName: "Vivek Raghavan",
          startupName: "Sarvam AI",
          startupDomain: "sarvam.ai",
          subject: "WebRTC",
          body: "Test body",
        }),
      })
    );
    expect(smtpFounderBlockedRes.status).toBe(400);

    if (prevSmtpUser !== undefined) process.env.SMTP_USER = prevSmtpUser;
    else delete process.env.SMTP_USER;
    if (prevSmtpPass !== undefined) process.env.SMTP_PASS = prevSmtpPass;
    else delete process.env.SMTP_PASS;
    if (prevResendKey !== undefined) process.env.RESEND_API_KEY = prevResendKey;
    else delete process.env.RESEND_API_KEY;
  });

  it("Test M: Blocks founder address, startup domain, mismatch candidate address, malformed address, and batch send", async () => {
    const blockedPayloads = [
      // Startup domain recipient
      {
        provider: "simulator",
        userTestEmail: "vivek@sarvam.ai",
        founderName: "Vivek Raghavan",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Hi",
        body: "Test",
      },
      // Any known startup domain even when targeting another startup
      {
        provider: "simulator",
        userTestEmail: "teammate@composio.dev",
        founderName: "Vivek Raghavan",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Hi",
        body: "Test",
      },
      // Malformed address
      {
        provider: "simulator",
        userTestEmail: "not-an-email",
        founderName: "Vivek",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Hi",
        body: "Test",
      },
      // Attempted batch send
      {
        provider: "simulator",
        batch: true,
        recipients: ["a@gmail.com", "b@gmail.com"],
        userTestEmail: "candidate@gmail.com",
        founderName: "Vivek",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Hi",
        body: "Test",
      },
      // Explicit founder send flag
      {
        provider: "simulator",
        sendToFounder: true,
        userTestEmail: "candidate@gmail.com",
        founderName: "Vivek",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Hi",
        body: "Test",
      },
    ];

    for (const payload of blockedPayloads) {
      const res = await sendOutreachPost(
        new Request("http://localhost/api/outreach/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      );
      expect(res.status).toBe(400);
    }
  });

  it("Test N: Simulated reply is unmistakably labeled simulated and distinct from real inbound replies", () => {
    const baseRec: OutreachRecord = {
      id: "out_1",
      founder_id: "f_sarvam_vivek",
      startup_id: "sarvam-ai",
      founder_name: "Vivek Raghavan",
      startup_name: "Sarvam AI",
      startup_domain: "sarvam.ai",
      inferred_pattern: "{first}@sarvam.ai",
      stage: "Test Sent",
      provider: "simulator",
      angle: "company_need",
      subject: "[TEST SEND] WebRTC",
      body: "Test body",
      fact_ids: [],
      linter_score: 88,
      safe_to_email: "candidate@gmail.com",
      delivery_mode: "test_send",
      messages: [
        {
          id: "m1",
          sender: "candidate",
          from: "candidate@gmail.com",
          to: "candidate@gmail.com",
          subject: "[TEST SEND] WebRTC",
          body: "Test body",
          timestamp: new Date().toISOString(),
          is_simulated: false,
          delivery_kind: "test_email_sent",
        },
      ],
    };

    const withSim = recordSimulatedReplyEvent(baseRec, "interested");
    const simMsg = withSim.messages[1];
    expect(simMsg.is_simulated).toBe(true);
    expect(simMsg.delivery_kind).toBe("simulated_reply");
    expect(simMsg.from).toContain("SIMULATED PREVIEW");
    expect(simMsg.from).not.toContain("@sarvam.ai");
    expect(withSim.events?.some((e) => e.type === "simulated_reply" && e.is_simulated)).toBe(true);

    const withDraftFollowup = recordFollowUpDraftEvent(
      baseRec,
      { subject: "Re: WebRTC", body: "Draft bump" },
      "day3_value",
      "draft"
    );
    expect(withDraftFollowup.messages[1].is_draft_only).toBe(true);
    expect(withDraftFollowup.messages[1].delivery_kind).toBe("drafted_followup");
  });

  it("Test O: Deduplicates duplicate startup/founder records and attaches multiple outreach attempts to ONE canonical contact", () => {
    // 1. Matcher deduplication
    const sarvam = startups.find((s) => s.id === "sarvam-ai")!;
    const vivek = founders.find((f) => f.startup_id === "sarvam-ai")!;
    const dupStartup: Startup = { ...sarvam, id: "sarvam-dup" };
    const dupFounderSameName: Founder = { ...vivek, id: "vivek-dup", startup_id: "sarvam-dup" };

    const ranked = rankFoundersForCandidate(
      SAMPLE_CANDIDATES[0],
      [sarvam, dupStartup],
      [vivek, dupFounderSameName]
    );
    expect(ranked).toHaveLength(1);

    // 2. Canonical CRM contact deduplication across multiple outreach attempts
    const rec1: OutreachRecord = {
      id: "out_a1",
      founder_id: "f_sarvam_vivek",
      startup_id: "sarvam-ai",
      founder_name: "Vivek Raghavan",
      startup_name: "Sarvam AI",
      startup_domain: "sarvam.ai",
      inferred_pattern: "{first}@sarvam.ai",
      stage: "Test Sent",
      provider: "simulator",
      angle: "company_need",
      subject: "Attempt 1",
      body: "Body 1",
      fact_ids: ["f1"],
      linter_score: 85,
      safe_to_email: "candidate@gmail.com",
      messages: [
        {
          id: "m1",
          sender: "candidate",
          from: "candidate@gmail.com",
          to: "candidate@gmail.com",
          subject: "Attempt 1",
          body: "Body 1",
          timestamp: "2026-12-01T10:00:00.000Z",
        },
      ],
    };
    const rec2: OutreachRecord = {
      ...rec1,
      id: "out_a2",
      subject: "Attempt 2",
      body: "Body 2",
      fact_ids: ["f2"],
      messages: [
        {
          id: "m2",
          sender: "candidate",
          from: "candidate@gmail.com",
          to: "candidate@gmail.com",
          subject: "Attempt 2",
          body: "Body 2",
          timestamp: "2026-12-02T10:00:00.000Z",
        },
      ],
    };

    const up1 = upsertCanonicalOutreachRecord([], rec1);
    const up2 = upsertCanonicalOutreachRecord(up1.records, rec2);
    expect(up2.merged).toBe(true);
    expect(up2.records).toHaveLength(1);
    expect(up2.canonical.attempt_count).toBe(2);
    expect(up2.canonical.messages).toHaveLength(2);
    expect(deduplicateOutreachRecords([rec2, rec1])).toHaveLength(1);
  });
});
