import { classifyReplyIntent } from "@/lib/outreach-intelligence";
import type {
  FollowUpStepId,
  OutreachRecord,
  OutreachStage,
  OutreachTimelineEvent,
  ThreadMessage,
} from "@/types/domain";

function normalizeFounderKey(rec: Pick<OutreachRecord, "founder_id" | "founder_name" | "startup_domain">): string {
  if (rec.founder_id) return rec.founder_id.trim().toLowerCase();
  return `${rec.founder_name.trim().toLowerCase()}::${rec.startup_domain.trim().toLowerCase()}`;
}

function buildDefaultEventFromRecord(rec: OutreachRecord): OutreachTimelineEvent {
  const isActual = rec.delivery_mode === "actual_send";
  return {
    id: `evt_init_${rec.id}`,
    type: isActual ? "actual_email_sent" : "test_email_sent",
    label: isActual
      ? "Actual email sent"
      : `Test email sent to candidate inbox (${rec.safe_to_email})`,
    timestamp: rec.sent_at || rec.last_synced_at || new Date().toISOString(),
    source: `${rec.provider} (${isActual ? "live delivery" : "SAFE_ASSIGNMENT_MODE"})`,
    detail: rec.intended_founder_target
      ? `Intended founder target (metadata only, not emailed): ${rec.intended_founder_target}`
      : `Target founder: ${rec.founder_name} @ ${rec.startup_name} (not emailed directly)`,
    is_simulated: false,
  };
}

/**
 * Merges an incoming test outreach attempt into an existing canonical founder contact record
 * if one exists, preventing duplicate founder CRM rows across multiple sends or retries.
 */
export function upsertCanonicalOutreachRecord(
  records: OutreachRecord[],
  incoming: OutreachRecord
): { records: OutreachRecord[]; canonical: OutreachRecord; merged: boolean } {
  const targetKey = normalizeFounderKey(incoming);
  const existingIdx = records.findIndex((r) => normalizeFounderKey(r) === targetKey);

  const incomingMessages: ThreadMessage[] = (incoming.messages ?? []).map((m) => ({
    ...m,
    is_simulated: m.is_simulated ?? m.sender === "founder_sim",
    delivery_kind:
      m.delivery_kind ??
      (incoming.delivery_mode === "actual_send" ? "actual_email_sent" : "test_email_sent"),
  }));

  const incomingEvents: OutreachTimelineEvent[] =
    incoming.events && incoming.events.length > 0
      ? incoming.events
      : [buildDefaultEventFromRecord(incoming)];

  if (existingIdx === -1) {
    const canonical: OutreachRecord = {
      ...incoming,
      delivery_mode: incoming.delivery_mode ?? "test_send",
      attempt_count: incoming.attempt_count ?? 1,
      intended_founder_target:
        incoming.intended_founder_target ?? `${incoming.founder_name} @ ${incoming.startup_name}`,
      messages: incomingMessages,
      events: incomingEvents,
    };
    return {
      records: [canonical, ...records],
      canonical,
      merged: false,
    };
  }

  const existing = records[existingIdx];
  const baseEvents =
    existing.events && existing.events.length > 0
      ? existing.events
      : [buildDefaultEventFromRecord(existing)];

  const mergedFactIds = Array.from(new Set([...(existing.fact_ids ?? []), ...(incoming.fact_ids ?? [])]));
  const mergedMessages = [...(existing.messages ?? []), ...incomingMessages];
  const mergedEvents = [...baseEvents, ...incomingEvents];

  const canonical: OutreachRecord = {
    ...existing,
    stage: incoming.stage,
    provider: incoming.provider,
    angle: incoming.angle,
    subject: incoming.subject,
    body: incoming.body,
    fact_ids: mergedFactIds,
    linter_score: incoming.linter_score,
    safe_to_email: incoming.safe_to_email,
    delivery_mode: incoming.delivery_mode ?? existing.delivery_mode ?? "test_send",
    attempt_count: (existing.attempt_count ?? 1) + 1,
    intended_founder_target:
      incoming.intended_founder_target ??
      existing.intended_founder_target ??
      `${existing.founder_name} @ ${existing.startup_name}`,
    thread_id: incoming.thread_id || existing.thread_id,
    message_id: incoming.message_id || existing.message_id,
    sent_at: incoming.sent_at || existing.sent_at,
    follow_up_due_at: incoming.follow_up_due_at || existing.follow_up_due_at,
    last_synced_at: incoming.last_synced_at || new Date().toISOString(),
    messages: mergedMessages,
    events: mergedEvents,
  };

  const remaining = records.filter((_, idx) => idx !== existingIdx);
  return {
    records: [canonical, ...remaining],
    canonical,
    merged: true,
  };
}

/**
 * Collapses any duplicate legacy outreach records by canonical founder identity.
 */
export function deduplicateOutreachRecords(records: OutreachRecord[]): OutreachRecord[] {
  let acc: OutreachRecord[] = [];
  // Iterate from oldest to newest so newest attempt metadata stays on top cleanly
  for (let i = records.length - 1; i >= 0; i -= 1) {
    acc = upsertCanonicalOutreachRecord(acc, records[i]).records;
  }
  return acc;
}

export function recordSimulatedReplyEvent(
  rec: OutreachRecord,
  event:
    | "reply"
    | "interested"
    | "question"
    | "not_now"
    | "ooo"
    | "not_interested"
    | "bounce"
    | "meeting"
): OutreachRecord {
  const now = new Date().toISOString();
  const baseEvents =
    rec.events && rec.events.length > 0 ? rec.events : [buildDefaultEventFromRecord(rec)];

  if (event === "meeting") {
    return {
      ...rec,
      stage: "Meeting Booked",
      reply_intent: "Interested",
      intent_reason: "Simulated/manual meeting milestone logged.",
      last_synced_at: now,
      events: [
        ...baseEvents,
        {
          id: `evt_meet_${Date.now()}`,
          type: "stage_changed",
          label: "Marked Meeting Booked (Preview / Manual Status)",
          timestamp: now,
          source: "CRM Workspace Control",
          detail: "Conversation stage updated to Meeting Booked.",
          is_simulated: false,
        },
      ],
    };
  }

  if (event === "bounce") {
    const bounceMsg: ThreadMessage = {
      id: `msg_bounce_${Date.now()}`,
      sender: "mailer_daemon",
      from: "Simulated Bounce Test <simulated-bounce@koda.local>",
      to: rec.safe_to_email,
      subject: `[SIMULATED BOUNCE] ${rec.subject}`,
      body: `Simulated 550 5.1.1 bounce preview. Recommended action: test fallback pattern ${rec.inferred_pattern || `{first}.{last}@${rec.startup_domain}`}.`,
      timestamp: now,
      is_simulated: true,
      delivery_kind: "simulated_bounce",
    };
    const nextRec: OutreachRecord = {
      ...rec,
      stage: "Bounced",
      last_synced_at: now,
      messages: [...rec.messages, bounceMsg],
    };
    const triaged = classifyReplyIntent(nextRec);
    return {
      ...nextRec,
      reply_intent: triaged.intent,
      intent_reason: `${triaged.reason} (Simulated event)`,
      events: [
        ...baseEvents,
        {
          id: `evt_bounce_${Date.now()}`,
          type: "simulated_bounce",
          label: "Simulated Bounce Preview",
          timestamp: now,
          source: "KODA CRM Simulator (Not Real SMTP Bounce)",
          detail: "Triggered simulated 550 bounce to verify Smart Stop guard.",
          is_simulated: true,
        },
        {
          id: `evt_cls_b_${Date.now()}`,
          type: "ai_intent_classified",
          label: `AI-Classified Intent: ${triaged.intent}`,
          timestamp: now,
          source: "KODA Reply Triage Engine",
          detail: triaged.reason,
          is_simulated: true,
        },
      ],
    };
  }

  const bodyByEvent: Record<
    "reply" | "interested" | "question" | "not_now" | "ooo" | "not_interested",
    string
  > = {
    reply: `[SIMULATED PREVIEW REPLY] Hey — saw your note on ${rec.startup_name}. That engineering metric looks sharp. Happy to jump on a 15-min chat this week—when works for you?`,
    interested: `[SIMULATED PREVIEW REPLY] Hey — really crisp note on ${rec.startup_name}. Your build metric stood out. Are you free for a quick 15-min intro call on Thursday?`,
    question: `[SIMULATED PREVIEW REPLY] Thanks for reaching out — could you share the GitHub repo link and a quick breakdown of how you profiled latency?`,
    not_now: `[SIMULATED PREVIEW REPLY] Appreciate the note! We're heads-down shipping v2 right now — circle back next month / next quarter when we open the next cohort.`,
    ooo: `[SIMULATED PREVIEW REPLY] Automatic reply: I am currently out of office traveling until Monday next week and will respond upon my return.`,
    not_interested: `[SIMULATED PREVIEW REPLY] Thanks for writing in, though we're not hiring for this profile right now. Feel free to unsubscribe / pass for now.`,
  };

  const isOoo = event === "ooo";
  const nextStage: OutreachStage = isOoo ? rec.stage : "Replied";
  const snoozedUntil = isOoo
    ? new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
    : undefined;

  const simMsg: ThreadMessage = {
    id: `msg_reply_${Date.now()}`,
    sender: "founder_sim",
    from: `${rec.founder_name} [SIMULATED PREVIEW — NOT REAL] <simulated@koda.local>`,
    to: rec.safe_to_email,
    subject: `Re: ${rec.subject}`,
    body: bodyByEvent[event],
    timestamp: now,
    is_simulated: true,
    delivery_kind: "simulated_reply",
  };

  const nextRec: OutreachRecord = {
    ...rec,
    stage: nextStage,
    snoozed_until: snoozedUntil ?? rec.snoozed_until,
    last_synced_at: now,
    messages: [...rec.messages, simMsg],
  };

  const triaged = classifyReplyIntent(nextRec);
  return {
    ...nextRec,
    reply_intent: triaged.intent,
    intent_reason: `${triaged.reason} (Triggered from simulated preview)`,
    events: [
      ...baseEvents,
      {
        id: `evt_sim_${Date.now()}`,
        type: "simulated_reply",
        label: "Simulated Reply Preview (Not a Real Founder Response)",
        timestamp: now,
        source: "KODA CRM Simulator",
        detail: `Previewed "${event.replace(/_/g, " ")}" inbound scenario locally.`,
        is_simulated: true,
      },
      {
        id: `evt_cls_${Date.now()}`,
        type: "ai_intent_classified",
        label: `AI-Classified Intent: ${triaged.intent}`,
        timestamp: now,
        source: "KODA Reply Triage Engine",
        detail: triaged.reason,
        is_simulated: true,
      },
    ],
  };
}

export function recordFollowUpDraftEvent(
  rec: OutreachRecord,
  followUp: { subject: string; body: string },
  stepId?: FollowUpStepId,
  mode: "draft" | "delivered_test" = "draft"
): OutreachRecord {
  const now = new Date().toISOString();
  const baseEvents =
    rec.events && rec.events.length > 0 ? rec.events : [buildDefaultEventFromRecord(rec)];
  const prevSteps = rec.completed_followups ?? [];
  const nextSteps =
    stepId && !prevSteps.includes(stepId) ? [...prevSteps, stepId] : prevSteps;
  const isDraft = mode === "draft";

  const msg: ThreadMessage = {
    id: `msg_fu_${Date.now()}`,
    sender: "candidate",
    from: rec.safe_to_email,
    to: isDraft
      ? `${rec.founder_name} [DRAFTED FOLLOW-UP — NOT SENT]`
      : `${rec.safe_to_email} (Test Copy Only)`,
    subject: followUp.subject,
    body: followUp.body,
    timestamp: now,
    is_simulated: false,
    is_draft_only: isDraft,
    delivery_kind: isDraft ? "drafted_followup" : "delivered_followup",
  };

  return {
    ...rec,
    snoozed_until: undefined,
    completed_followups: nextSteps,
    last_synced_at: now,
    messages: [...rec.messages, msg],
    events: [
      ...baseEvents,
      {
        id: `evt_fu_${Date.now()}`,
        type: isDraft ? "drafted_followup" : "delivered_followup",
        label: isDraft
          ? `Drafted Follow-up Saved (${stepId || "custom"}) — Not Sent to Founder`
          : `Test Follow-up Copy Sent (${stepId || "custom"}) — Candidate Inbox Only`,
        timestamp: now,
        source: "KODA Sequence Stager (SAFE_ASSIGNMENT_MODE)",
        detail: followUp.subject,
        is_simulated: false,
      },
    ],
  };
}
