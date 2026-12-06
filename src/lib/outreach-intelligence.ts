import type {
  CandidateProfile,
  FollowUpGuardStatus,
  FollowUpStepId,
  Founder,
  OutreachRecord,
  ReplyIntent,
  Startup,
} from "@/types/domain";

function firstName(fullName: string): string {
  const clean = fullName.replace(/\bFounding Team\b/i, "").trim();
  return clean.split(/\s+/)[0] || "there";
}

function resolveFollowUpGreeting(founderName: string, startupName: string): string {
  const normalizedFounder = founderName.toLowerCase().trim();
  const normalizedStartup = startupName.toLowerCase().trim();
  if (
    /\b(founding team|team|hiring|founders|engineering lead)\b/i.test(founderName) ||
    normalizedFounder.replace(/\bfounding team\b/i, "").trim() === normalizedStartup
  ) {
    return `Hi ${startupName} team,`;
  }
  const first = firstName(founderName);
  return first === "there" ? `Hi ${startupName} team,` : `Hi ${first},`;
}

function cleanNeedForFollowUp(rawNeed = ""): string {
  const cleaned = rawNeed
    .replace(/^Live (?:ATS )?Role:\s*/i, "")
    .replace(/^Live YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/^YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/\s*\([^)]*\)\s*$/g, "")
    .replace(/\s*\/\s*/g, " ")
    .trim();
  return cleaned ? cleaned.toLowerCase() : "engineering roadmap";
}

function isSyntheticAuditText(text = ""): boolean {
  return /flagged as actively hiring|public yc listing|review live onboarding flow/i.test(text);
}

export interface ReplyClassificationResult {
  intent: ReplyIntent;
  reason: string;
  priority: number;
  suggestedReplies: Array<{ label: string; body: string }>;
}

export interface ConditionalFollowUpStep {
  id: FollowUpStepId;
  dayOffset: number;
  title: string;
  condition: string;
  status: "sent" | "next" | "queued" | "stopped" | "paused";
  subject: string;
  body: string;
}

export interface FollowUpIntelligenceReport {
  guardStatus: FollowUpGuardStatus;
  guardLabel: string;
  guardExplanation: string;
  canSendFollowUp: boolean;
  recommendedWindow: string;
  steps: ConditionalFollowUpStep[];
}

/**
 * Manyreach-style inbound triage: inspects thread replies and daemon bounces,
 * classifies intent, assigns queue priority, and suggests instant context-aware replies.
 */
export function classifyReplyIntent(record: OutreachRecord): ReplyClassificationResult {
  if (record.reply_intent && record.intent_reason && record.messages.length <= 1) {
    // Only trust stored override if no newer message has arrived; otherwise evaluate live messages
  }

  const daemonMsg = [...record.messages]
    .reverse()
    .find((m) => m.sender === "mailer_daemon");
  if (record.stage === "Bounced" || daemonMsg) {
    return {
      intent: "Bounce",
      reason: "550 mailbox bounce or delivery failure detected — try fallback pattern.",
      priority: 5,
      suggestedReplies: [],
    };
  }

  const latestFounderMsg = [...record.messages]
    .reverse()
    .find((m) => m.sender === "founder_sim");

  if (!latestFounderMsg) {
    return {
      intent: "Awaiting Reply",
      reason: "Outbound note logged — monitoring mailbox for founder response.",
      priority: 4,
      suggestedReplies: [],
    };
  }

  const text = `${latestFounderMsg.subject} ${latestFounderMsg.body}`.toLowerCase();
  const founderFirst = firstName(record.founder_name);

  if (
    /\b(out of office|ooo|auto[- ]?reply|vacation|traveling until|back on|away from my desk|automatic reply)\b/i.test(
      text
    )
  ) {
    return {
      intent: "Out of Office",
      reason: "Automated Out-of-Office detected — sequence paused until return date.",
      priority: 6,
      suggestedReplies: [],
    };
  }

  if (
    /\b(unsubscribe|stop emailing|remove me|opt out|not hiring right now|not a fit|pass for now|no longer hiring)\b/i.test(
      text
    )
  ) {
    return {
      intent: "Not Interested",
      reason: "Opt-out or pass signal — Smart Stop permanently halted follow-ups.",
      priority: 7,
      suggestedReplies: [],
    };
  }

  if (
    /\b(next quarter|q[1-4]|few weeks|next month|reach back out|circle back|later this year|ping me in)\b/i.test(
      text
    )
  ) {
    return {
      intent: "Not Now / Later",
      reason: "Timing deferment detected — recommended to snooze and re-engage later.",
      priority: 3,
      suggestedReplies: [
        {
          label: "Acknowledge & Set Reminder",
          body: `Thanks ${founderFirst} — appreciate the heads-up. I'll keep shipping and check back in a few weeks.`,
        },
      ],
    };
  }

  if (
    /\?|share your github|loom|portfolio|resume|availability|when are you free|tech stack|how did you/i.test(
      text
    ) &&
    !/\b(15-min|call|meet|chat|schedule|calendar)\b/i.test(text)
  ) {
    return {
      intent: "Question",
      reason: "Founder requested proof, repo, or technical details — prioritize prompt reply.",
      priority: 2,
      suggestedReplies: [
        {
          label: "Send Proof + Short Slots",
          body: `Hey ${founderFirst} — here's the direct GitHub walkthrough + benchmark summary from my note. Happy to jump on a quick 12-min call Tue/Thu between 2–6 PM IST if helpful.`,
        },
      ],
    };
  }

  return {
    intent: "Interested",
    reason: "Positive founder engagement — reply quickly and propose two crisp IST slots.",
    priority: 1,
    suggestedReplies: [
      {
        label: "Confirm 12-Min Call Slots",
        body: `Thanks ${founderFirst}! Works well—I can do Tomorrow 4:00 PM IST or Thursday 11:30 AM IST. Sharing my GitHub & quick Loom link ahead of the chat.`,
      },
      {
        label: "Send Loom + Repo First",
        body: `Appreciate the quick reply ${founderFirst} — attaching my repo and a 90-sec Loom breakdown so you can skim before we hop on a call.`,
      },
    ],
  };
}

export function generateConditionalFollowUp(params: {
  stepId: FollowUpStepId;
  record: OutreachRecord;
  startup?: Startup;
  founder?: Founder;
  candidate?: CandidateProfile;
}): { subject: string; body: string } {
  const { stepId, record, startup, candidate } = params;
  const candidateFirst = firstName(candidate?.name || "Candidate");
  const greeting = resolveFollowUpGreeting(record.founder_name, record.startup_name);

  const needTitle = cleanNeedForFollowUp(startup?.active_needs[0]?.title);
  const rawAuditHook = startup?.product_audit_hooks[0];
  const auditHook =
    rawAuditHook && !isSyntheticAuditText(rawAuditHook) ? rawAuditHook : undefined;
  const bestProof = candidate?.proof_of_work[0];
  const proofShort = bestProof
    ? bestProof.title.split(/\s+[—–-]\s+|:\s*/)[0].trim()
    : "";
  const baseSubject = record.subject.startsWith("Re:") ? record.subject : `Re: ${record.subject}`;

  if (stepId === "day3_value") {
    const valueLine = proofShort
      ? `Put together a quick note connecting my work on ${proofShort} to ${record.startup_name}'s ${needTitle} work.`
      : `Put together a concise architecture note around ${needTitle} for ${record.startup_name}.`;

    return {
      subject: baseSubject,
      body: `${greeting}

Quick bump on my note below—${valueLine.charAt(0).toLowerCase()}${valueLine.slice(1)}

Happy to drop the direct link here if useful.

— ${candidateFirst}`,
    };
  }

  if (stepId === "day7_angle") {
    const pivotLine = auditHook
      ? `Sharing one concrete product note from testing ${record.startup_name}: ${auditHook.replace(/\.$/, "")}.`
      : `Sharing a fresh benchmark note around ${needTitle.toLowerCase()} in case your team is actively scoping this week.`;

    return {
      subject: baseSubject,
      body: `${greeting}

${pivotLine}

Worth a quick 10-min chat, or should I just send over a short technical write-up?

— ${candidateFirst}`,
    };
  }

  return {
    subject: baseSubject,
    body: `${greeting}

Closing the loop here so I don't crowd your inbox. If ${record.startup_name} opens up capacity on ${needTitle.toLowerCase()} later this quarter, I'd still love to share what I've shipped.

Best with the roadmap ahead!

— ${candidateFirst}`,
  };
}

/**
 * Woodpecker-style sequence intelligence: auto-stops immediately on replies, bounces, or opt-outs,
 * pauses gracefully on Out-of-Office or Snoozed threads, and prepares conditional Day +3/+7/+14 steps.
 */
export function evaluateFollowUpIntelligence(
  record: OutreachRecord,
  startup?: Startup,
  founder?: Founder,
  candidate?: CandidateProfile
): FollowUpIntelligenceReport {
  const classification = classifyReplyIntent(record);
  const completedSet = new Set<FollowUpStepId>(record.completed_followups ?? []);
  const nowMs = Date.now();
  const isSnoozed = Boolean(record.snoozed_until && new Date(record.snoozed_until).getTime() > nowMs);

  let guardStatus: FollowUpGuardStatus = "ready";
  let guardLabel = "Sequence Ready";
  let guardExplanation = "No reply or bounce yet — eligible for conditional next touch.";
  let canSendFollowUp = true;

  if (classification.intent === "Bounce" || record.stage === "Bounced") {
    guardStatus = "auto_stopped_bounced";
    guardLabel = "Smart Stop · Bounced";
    guardExplanation = `550 delivery bounce detected. Follow-ups halted automatically; switch to ${record.inferred_pattern || "alternate pattern"} after DNS review.`;
    canSendFollowUp = false;
  } else if (classification.intent === "Not Interested") {
    guardStatus = "auto_stopped_optout";
    guardLabel = "Smart Stop · Opt-Out";
    guardExplanation = "Founder opted out or passed. All remaining follow-up steps permanently cancelled.";
    canSendFollowUp = false;
  } else if (classification.intent === "Out of Office") {
    guardStatus = "paused_ooo";
    guardLabel = "Paused · Out of Office";
    guardExplanation = "OOO responder detected — paused automatically instead of counting as interested or burning next step.";
    canSendFollowUp = false;
  } else if (
    record.stage === "Replied" ||
    record.stage === "Meeting Booked" ||
    classification.intent === "Interested" ||
    classification.intent === "Question" ||
    classification.intent === "Not Now / Later"
  ) {
    guardStatus = "auto_stopped_replied";
    guardLabel = "Smart Stop · Replied";
    guardExplanation = "Founder replied in thread — Woodpecker Smart Stop disabled automated follow-ups to prevent awkward double-sends.";
    canSendFollowUp = false;
  } else if (isSnoozed) {
    guardStatus = "snoozed";
    guardLabel = `Snoozed until ${new Date(record.snoozed_until!).toLocaleDateString()}`;
    guardExplanation = "Follow-ups paused while conversation is snoozed.";
    canSendFollowUp = false;
  }

  const definitions: Array<{
    id: FollowUpStepId;
    dayOffset: number;
    title: string;
    condition: string;
  }> = [
    {
      id: "day3_value",
      dayOffset: 3,
      title: "Day +3 Value-Add",
      condition: "If no reply & no bounce after 3 business days",
    },
    {
      id: "day7_angle",
      dayOffset: 7,
      title: "Day +7 Angle Pivot",
      condition: "If Day +3 unanswered → switch to product teardown hook",
    },
    {
      id: "day14_breakup",
      dayOffset: 14,
      title: "Day +14 Graceful Breakup",
      condition: "If still silent → leave door open cleanly with zero pressure",
    },
  ];

  let assignedNext = false;
  const steps: ConditionalFollowUpStep[] = definitions.map((def) => {
    const copy = generateConditionalFollowUp({
      stepId: def.id,
      record,
      startup,
      founder,
      candidate,
    });

    let status: ConditionalFollowUpStep["status"];
    if (completedSet.has(def.id)) {
      status = "sent";
    } else if (!canSendFollowUp) {
      status = guardStatus === "paused_ooo" || guardStatus === "snoozed" ? "paused" : "stopped";
    } else if (!assignedNext) {
      status = "next";
      assignedNext = true;
    } else {
      status = "queued";
    }

    return {
      ...def,
      status,
      subject: copy.subject,
      body: copy.body,
    };
  });

  const city = startup?.city ?? "Bengaluru";
  const recommendedWindow = `${city} optimal send window: Tue–Thu · 9:30 AM – 11:15 AM IST`;

  return {
    guardStatus,
    guardLabel,
    guardExplanation,
    canSendFollowUp,
    recommendedWindow,
    steps,
  };
}
