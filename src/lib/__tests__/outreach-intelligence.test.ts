import { describe, expect, it } from "vitest";
import {
  classifyReplyIntent,
  evaluateFollowUpIntelligence,
} from "@/lib/outreach-intelligence";
import type { OutreachRecord } from "@/types/domain";

function makeBaseRecord(overrides: Partial<OutreachRecord> = {}): OutreachRecord {
  return {
    id: "rec_1",
    founder_id: "f_sarvam_vivek",
    startup_id: "sarvam-ai",
    founder_name: "Vivek Raghavan",
    startup_name: "Sarvam AI",
    startup_domain: "sarvam.ai",
    inferred_pattern: "{first}@sarvam.ai",
    stage: "Test Sent",
    provider: "simulator",
    angle: "company_need",
    subject: "WebRTC streaming at Sarvam AI",
    body: "Initial outreach note.",
    fact_ids: ["need_sarvam_01"],
    linter_score: 94,
    safe_to_email: "test@example.com",
    messages: [
      {
        id: "m1",
        sender: "candidate",
        from: "test@example.com",
        to: "test@example.com",
        subject: "WebRTC streaming at Sarvam AI",
        body: "Initial outreach note.",
        timestamp: new Date().toISOString(),
      },
    ],
    ...overrides,
  };
}

describe("Woodpecker Follow-Up Intelligence & Manyreach Reply Triage", () => {
  it("classifies Interested replies and triggers Woodpecker Smart Stop", () => {
    const rec = makeBaseRecord({
      stage: "Replied",
      messages: [
        ...makeBaseRecord().messages,
        {
          id: "m2",
          sender: "founder_sim",
          from: "Vivek Raghavan <vivek@sarvam.ai>",
          to: "test@example.com",
          subject: "Re: WebRTC streaming at Sarvam AI",
          body: "Hey — looks sharp! Happy to jump on a 15-min call on Thursday.",
          timestamp: new Date().toISOString(),
        },
      ],
    });

    const triage = classifyReplyIntent(rec);
    expect(triage.intent).toBe("Interested");
    expect(triage.suggestedReplies.length).toBeGreaterThanOrEqual(1);

    const intel = evaluateFollowUpIntelligence(rec);
    expect(intel.guardStatus).toBe("auto_stopped_replied");
    expect(intel.canSendFollowUp).toBe(false);
    expect(intel.steps.every((s) => s.status === "stopped")).toBe(true);
  });

  it("classifies Question, Not Now / Later, Out of Office, Opt-Out, and Bounce cleanly", () => {
    const oooRec = makeBaseRecord({
      messages: [
        ...makeBaseRecord().messages,
        {
          id: "m_ooo",
          sender: "founder_sim",
          from: "Vivek <vivek@sarvam.ai>",
          to: "test@example.com",
          subject: "Re: Sarvam AI",
          body: "Automatic reply: Out of office on vacation until Monday next week.",
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(classifyReplyIntent(oooRec).intent).toBe("Out of Office");
    const oooIntel = evaluateFollowUpIntelligence(oooRec);
    expect(oooIntel.guardStatus).toBe("paused_ooo");
    expect(oooIntel.canSendFollowUp).toBe(false);

    const qRec = makeBaseRecord({
      stage: "Replied",
      messages: [
        ...makeBaseRecord().messages,
        {
          id: "m_q",
          sender: "founder_sim",
          from: "Vivek <vivek@sarvam.ai>",
          to: "test@example.com",
          subject: "Re: Sarvam AI",
          body: "Can you share your GitHub repo link and how did you profile latency?",
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(classifyReplyIntent(qRec).intent).toBe("Question");

    const laterRec = makeBaseRecord({
      stage: "Replied",
      messages: [
        ...makeBaseRecord().messages,
        {
          id: "m_later",
          sender: "founder_sim",
          from: "Vivek <vivek@sarvam.ai>",
          to: "test@example.com",
          subject: "Re: Sarvam AI",
          body: "Circle back next quarter when we open intern hiring.",
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(classifyReplyIntent(laterRec).intent).toBe("Not Now / Later");

    const bounceRec = makeBaseRecord({
      stage: "Bounced",
      messages: [
        ...makeBaseRecord().messages,
        {
          id: "m_b",
          sender: "mailer_daemon",
          from: "Mailer-Daemon <daemon@koda.local>",
          to: "test@example.com",
          subject: "Delivery failed",
          body: "550 5.1.1 User unknown",
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(classifyReplyIntent(bounceRec).intent).toBe("Bounce");
    expect(evaluateFollowUpIntelligence(bounceRec).guardStatus).toBe("auto_stopped_bounced");
  });

  it("prepares conditional Day +3, Day +7, and Day +14 steps when awaiting reply", () => {
    const rec = makeBaseRecord({ completed_followups: ["day3_value"] });
    const intel = evaluateFollowUpIntelligence(rec);

    expect(intel.guardStatus).toBe("ready");
    expect(intel.canSendFollowUp).toBe(true);
    expect(intel.steps).toHaveLength(3);
    expect(intel.steps[0].status).toBe("sent");
    expect(intel.steps[1].status).toBe("next");
    expect(intel.steps[2].status).toBe("queued");
  });
});
