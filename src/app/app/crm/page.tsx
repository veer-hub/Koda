"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  ArrowUpRight,
  Clock,
  Inbox,
  MailCheck,
  MessageSquarePlus,
  PauseCircle,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Unplug,
} from "lucide-react";
import { SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { FounderAvatar } from "@/components/workspace/FounderAvatar";
import { useKoda } from "@/context/KodaContext";
import {
  classifyReplyIntent,
  evaluateFollowUpIntelligence,
} from "@/lib/outreach-intelligence";
import type { OutreachStage, ReplyIntent } from "@/types/domain";

const STAGES: OutreachStage[] = [
  "Drafted",
  "Test Sent",
  "Follow-up Due",
  "Replied",
  "Bounced",
  "Meeting Booked",
];

const INTENT_FILTERS: Array<"All" | ReplyIntent> = [
  "All",
  "Interested",
  "Question",
  "Not Now / Later",
  "Out of Office",
  "Awaiting Reply",
  "Bounce",
  "Not Interested",
];

const INTENT_BADGE_CLASS: Record<ReplyIntent, string> = {
  Interested: "bg-[#dce5d8] text-[#132b2c] border-[#1f5e5b]/35",
  Question: "bg-[#efe9dc] text-[#132b2c] border-[#1f5e5b]/25",
  "Not Now / Later": "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.16]",
  "Out of Office": "bg-[#f8f4ec] text-[#7b857e] border-[#1e2421]/[0.16]",
  "Awaiting Reply": "bg-[#f8f4ec] text-[#7b857e] border-[#1e2421]/[0.14]",
  Bounce: "bg-[#c65d3b]/15 text-[#9c3f21] border-[#c65d3b]/40",
  "Not Interested": "bg-[#c65d3b]/15 text-[#9c3f21] border-[#c65d3b]/40",
};

export default function CrmPage() {
  const {
    candidate,
    startups,
    founders,
    oauthStatus,
    disconnectOAuth,
    outreachRecords,
    isSyncingReplies,
    syncInboxReplies,
    simulateThreadEvent,
    appendFollowUpToRecord,
    updateRecordStage,
    addThreadNote,
    snoozeThread,
    sendThreadReply,
  } = useKoda();

  const [selectedId, setSelectedId] = useState<string>("");
  const [stageFilter, setStageFilter] = useState<"All" | OutreachStage>("All");
  const [intentFilter, setIntentFilter] = useState<"All" | ReplyIntent>("All");
  const [query, setQuery] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [previewStepId, setPreviewStepId] = useState<string | null>(null);

  const enrichedRecords = useMemo(() => {
    return outreachRecords.map((rec) => {
      const startup = startups.find((s) => s.id === rec.startup_id);
      const founder = founders.find((f) => f.id === rec.founder_id);
      const triage = classifyReplyIntent(rec);
      const intelligence = evaluateFollowUpIntelligence(rec, startup, founder, candidate);
      return { rec, startup, founder, triage, intelligence };
    });
  }, [outreachRecords, startups, founders, candidate]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedRecords
      .filter(({ rec, triage }) => {
        if (stageFilter !== "All" && rec.stage !== stageFilter) return false;
        if (intentFilter !== "All" && triage.intent !== intentFilter) return false;
        if (!q) return true;
        return (
          rec.founder_name.toLowerCase().includes(q) ||
          rec.startup_name.toLowerCase().includes(q) ||
          rec.subject.toLowerCase().includes(q) ||
          triage.intent.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.triage.priority - b.triage.priority);
  }, [enrichedRecords, stageFilter, intentFilter, query]);

  const activeEntry = useMemo(
    () => filtered.find((item) => item.rec.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const handleSendReply = () => {
    if (!activeEntry || !replyDraft.trim()) return;
    sendThreadReply(activeEntry.rec.id, replyDraft);
    setReplyDraft("");
  };

  const handleSaveNote = () => {
    if (!activeEntry || !noteInput.trim()) return;
    addThreadNote(activeEntry.rec.id, noteInput);
    setNoteInput("");
  };

  return (
    <div className="space-y-6">
      {/* Unified Inbox Header & Connected Mailboxes */}
      <div className="koda-ivory-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            UNIFIED CONVERSATION INBOX &amp; FOLLOW-UP INTELLIGENCE
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#4e5852]">
            <span>
              Gmail:{" "}
              <strong className="text-[#1e2421]">
                {oauthStatus.gmail.connected
                  ? oauthStatus.gmail.email
                  : oauthStatus.gmail.configured
                    ? "Ready to connect"
                    : "Local outbox active"}
              </strong>
            </span>
            {oauthStatus.gmail.configured && !oauthStatus.gmail.connected && (
              <a
                href="/api/oauth/gmail/start?returnTo=%2Fapp%2Fcrm"
                className="text-[#c65d3b] font-medium hover:underline"
              >
                Connect Gmail
              </a>
            )}
            {oauthStatus.gmail.connected && (
              <button
                type="button"
                onClick={() => void disconnectOAuth("gmail")}
                className="inline-flex items-center gap-1 text-[#7b857e] hover:text-[#c65d3b] cursor-pointer"
              >
                <Unplug className="w-3 h-3" />
                <span>Disconnect</span>
              </button>
            )}
            <span>·</span>
            <span>
              Outlook:{" "}
              <strong className="text-[#1e2421]">
                {oauthStatus.outlook.connected
                  ? oauthStatus.outlook.email
                  : oauthStatus.outlook.configured
                    ? "Ready to connect"
                    : "Local outbox active"}
              </strong>
            </span>
            {oauthStatus.outlook.configured && !oauthStatus.outlook.connected && (
              <a
                href="/api/oauth/outlook/start"
                className="text-[#c65d3b] font-medium hover:underline"
              >
                Connect Outlook
              </a>
            )}
            {oauthStatus.outlook.connected && (
              <button
                type="button"
                onClick={() => void disconnectOAuth("outlook")}
                className="inline-flex items-center gap-1 text-[#7b857e] hover:text-[#c65d3b] cursor-pointer"
              >
                <Unplug className="w-3 h-3" />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void syncInboxReplies()}
          disabled={isSyncingReplies}
          className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-70"
        >
          {isSyncingReplies ? (
            <SculpturalSpinner size="sm" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{isSyncingReplies ? "Checking Replies..." : "Sync Inbox Replies"}</span>
        </button>
      </div>

      {/* Priority Intent Filter + Search */}
      <div className="koda-ivory-surface rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search founder, startup, subject, or reply intent..."
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-4 py-2 text-[13px] focus:outline-none focus:border-[#1f5e5b]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["All", ...STAGES] as const).map((st) => {
              const count =
                st === "All"
                  ? outreachRecords.length
                  : outreachRecords.filter((r) => r.stage === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStageFilter(st)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium border cursor-pointer transition-colors ${
                    stageFilter === st
                      ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                      : "bg-[#fdfbf7] text-[#4e5852] border-[#1e2421]/[0.12]"
                  }`}
                >
                  {st} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#1e2421]/[0.08]">
          <span className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#7b857e] mr-1">
            INTENT TRIAGE:
          </span>
          {INTENT_FILTERS.map((intent) => {
            const count =
              intent === "All"
                ? enrichedRecords.length
                : enrichedRecords.filter((e) => e.triage.intent === intent).length;
            return (
              <button
                key={intent}
                type="button"
                onClick={() => setIntentFilter(intent)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border cursor-pointer transition-colors ${
                  intentFilter === intent
                    ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                    : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.12]"
                }`}
              >
                {intent} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State or Split Outreach Inbox */}
      {outreachRecords.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-12 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#efe9dc] flex items-center justify-center text-[#1f5e5b]">
            <Inbox className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-medium text-[#1e2421]">Outreach Tracker ready</h3>
            <p className="text-[13.5px] text-[#4e5852] max-w-md mx-auto">
              Drafts logged from the Personalised Composer appear here for unified reply triage,
              Smart Stop safety guards, snoozes, internal notes, and conditional Day +3/+7/+14
              follow-ups.
            </p>
          </div>
          <Link
            href="/app/compose"
            className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] transition-colors"
          >
            <span>Open Personalised Composer</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-10 text-center text-[13.5px] text-[#4e5852]">
          No threads match the active stage / intent filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 items-start">
          {/* Left Unified Thread Queue */}
          <div className="space-y-3 lg:pr-2 koda-split-pane koda-scroll">
            {filtered.map(({ rec, startup, founder, triage, intelligence }) => {
              const selected = activeEntry?.rec.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(rec.id);
                    setPreviewStepId(null);
                  }}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    selected
                      ? "bg-[#fdfbf7] border-[#c65d3b] shadow-sm"
                      : "bg-[#fdfbf7]/85 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FounderAvatar
                        founderName={rec.founder_name}
                        publicHookUrl={founder?.public_hook_url}
                        avatarUrl={founder?.avatar_url}
                        startupName={rec.startup_name}
                        startupDomain={rec.startup_domain}
                        startupLogoUrl={startup?.logo_url}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium text-[#1e2421] truncate">
                          {rec.founder_name} · {rec.startup_name}
                        </div>
                        <div className="text-[12px] text-[#4e5852] truncate mt-0.5">
                          {rec.subject}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono-hud text-[9.5px] ${INTENT_BADGE_CLASS[triage.intent]}`}
                      >
                        {triage.intent}
                      </span>
                      <span className="rounded-full bg-[#efe9dc] px-2 py-0.5 font-mono-hud text-[9.5px] text-[#4e5852]">
                        {rec.stage}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between font-mono-hud text-[10px] text-[#7b857e] mt-2.5">
                    <span>{intelligence.guardLabel}</span>
                    <span>{rec.messages.length} MSG(S)</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Unified Conversation + Smart-Stop Intelligence */}
          {activeEntry && (
            <div className="lg:sticky lg:top-[88px] koda-split-pane koda-scroll koda-ivory-surface rounded-2xl p-6 space-y-5">
              {/* Header & Stage Selector */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#1e2421]/[0.1]">
                <div className="flex items-start gap-3 min-w-0">
                  <FounderAvatar
                    founderName={activeEntry.rec.founder_name}
                    publicHookUrl={activeEntry.founder?.public_hook_url}
                    avatarUrl={activeEntry.founder?.avatar_url}
                    startupName={activeEntry.rec.startup_name}
                    startupDomain={activeEntry.rec.startup_domain}
                    startupLogoUrl={activeEntry.startup?.logo_url}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#c65d3b] truncate">
                      {activeEntry.rec.startup_name} · {activeEntry.rec.inferred_pattern}
                    </div>
                    <h3 className="text-[20px] font-medium text-[#1e2421] mt-0.5">
                      {activeEntry.rec.founder_name}
                    </h3>
                    <div className="font-mono-hud text-[10.5px] text-[#7b857e]">
                      LINT {activeEntry.rec.linter_score}/100 ·{" "}
                      {activeEntry.rec.delivery_mode === "actual_send"
                        ? "ACTUAL SEND"
                        : `TEST SEND ONLY TO: ${activeEntry.rec.safe_to_email}`}{" "}
                      · {activeEntry.rec.attempt_count ?? 1} ATTEMPT(S) (1 CANONICAL CONTACT)
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeEntry.rec.stage}
                    onChange={(e) =>
                      updateRecordStage(activeEntry.rec.id, e.target.value as OutreachStage)
                    }
                    className="rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] px-3.5 py-1.5 text-[12px] font-medium text-[#1e2421]"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* AI Reply Triage + Snooze Bar */}
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/35 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#1f5e5b]" />
                    <span className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#132b2c]">
                      AI TRIAGE: {activeEntry.triage.intent}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AlarmClock className="w-3.5 h-3.5 text-[#4e5852]" />
                    {[3, 7, 30].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => snoozeThread(activeEntry.rec.id, d)}
                        className="rounded-full border border-[#1e2421]/[0.14] bg-[#fdfbf7] hover:border-[#c65d3b]/45 px-2.5 py-0.5 font-mono-hud text-[10px] text-[#4e5852] cursor-pointer"
                      >
                        Snooze {d}d
                      </button>
                    ))}
                    {activeEntry.rec.snoozed_until && (
                      <button
                        type="button"
                        onClick={() => snoozeThread(activeEntry.rec.id, null)}
                        className="rounded-full border border-[#c65d3b]/35 bg-[#fdfbf7] px-2.5 py-0.5 font-mono-hud text-[10px] text-[#c65d3b] cursor-pointer"
                      >
                        Resume
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[12.5px] text-[#132b2c]">{activeEntry.triage.reason}</p>
              </div>

              {/* Smart-Stop & Conditional Follow-Up Intelligence */}
              <div className="rounded-xl border border-[#1e2421]/[0.12] bg-[#f8f4ec] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-mono-hud text-[10.5px] font-medium text-[#132b2c]">
                    {activeEntry.intelligence.canSendFollowUp ? (
                      <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
                    ) : activeEntry.intelligence.guardStatus === "paused_ooo" ||
                      activeEntry.intelligence.guardStatus === "snoozed" ? (
                      <PauseCircle className="w-4 h-4 text-[#c65d3b]" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-[#c65d3b]" />
                    )}
                    <span>{activeEntry.intelligence.guardLabel}</span>
                  </div>
                  <span className="font-mono-hud text-[10px] text-[#7b857e]">
                    {activeEntry.intelligence.recommendedWindow}
                  </span>
                </div>
                <p className="text-[12px] text-[#4e5852]">
                  {activeEntry.intelligence.guardExplanation}
                </p>

                <div className="space-y-2 pt-1">
                  {activeEntry.intelligence.steps.map((step) => {
                    const isOpen = previewStepId === step.id;
                    return (
                      <div
                        key={step.id}
                        className="rounded-xl border border-[#1e2421]/[0.1] bg-[#fdfbf7] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[12.5px] font-medium text-[#1e2421]">
                              {step.title}
                            </div>
                            <div className="text-[11px] text-[#7b857e]">{step.condition}</div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono-hud text-[9.5px] uppercase ${
                                step.status === "sent"
                                  ? "bg-[#dce5d8] text-[#132b2c]"
                                  : step.status === "next"
                                    ? "bg-[#c65d3b]/15 text-[#c65d3b]"
                                    : "bg-[#efe9dc] text-[#7b857e]"
                              }`}
                            >
                              {step.status}
                            </span>

                            <button
                              type="button"
                              onClick={() => setPreviewStepId(isOpen ? null : step.id)}
                              className="rounded-full border border-[#1e2421]/[0.14] px-2.5 py-0.5 text-[11px] text-[#4e5852] hover:text-[#1e2421] cursor-pointer"
                            >
                              {isOpen ? "Hide" : "Preview"}
                            </button>

                            <button
                              type="button"
                              disabled={!activeEntry.intelligence.canSendFollowUp || step.status === "sent"}
                              onClick={() =>
                                appendFollowUpToRecord(
                                  activeEntry.rec.id,
                                  { subject: step.subject, body: step.body },
                                  step.id
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-3 py-0.5 text-[11px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              <Clock className="w-3 h-3 text-[#e79d83]" />
                              <span>Save Drafted Follow-up (Unsent)</span>
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="rounded-lg bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-2.5 text-[12px] text-[#4e5852] space-y-1">
                            <div className="font-mono-hud text-[10px] text-[#132b2c]">
                              {step.subject}
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{step.body}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Conversation Thread Timeline */}
              <div className="space-y-3">
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                  CONVERSATION TIMELINE (TEST SENDS VS SIMULATED PREVIEWS VS DRAFTS)
                </div>
                {activeEntry.rec.messages.map((msg) => {
                  const badgeLabel =
                    msg.delivery_kind === "simulated_reply" || msg.sender === "founder_sim"
                      ? "SIMULATED REPLY — NOT A REAL FOUNDER RESPONSE"
                      : msg.delivery_kind === "simulated_bounce" || msg.sender === "mailer_daemon"
                        ? "SIMULATED BOUNCE PREVIEW"
                        : msg.delivery_kind === "drafted_followup" || msg.is_draft_only
                          ? "DRAFTED FOLLOW-UP (UNSENT — NOT DELIVERED TO FOUNDER)"
                          : msg.delivery_kind === "real_inbound_reply"
                            ? "REAL INBOUND REPLY (OAUTH SYNC)"
                            : msg.delivery_kind === "actual_email_sent"
                              ? "ACTUAL EMAIL SENT"
                              : activeEntry.rec.real_email_sent
                                ? "REAL TEST EMAIL SENT (CANDIDATE INBOX ONLY)"
                                : activeEntry.rec.provider === "simulator"
                                  ? "LOCAL OUTBOX LOG (NO EXTERNAL EMAIL SENT)"
                                  : "TEST EMAIL SENT (CANDIDATE INBOX ONLY)";

                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl p-4 border text-[13px] space-y-1.5 ${
                        msg.sender === "founder_sim" || msg.is_simulated
                          ? "bg-[#efe9dc]/75 border-[#c65d3b]/35"
                          : msg.sender === "mailer_daemon"
                            ? "bg-[#c65d3b]/10 border-[#c65d3b]/30"
                            : "bg-[#f8f4ec] border-[#1e2421]/[0.08]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono-hud text-[9.5px] uppercase ${
                            msg.is_simulated || msg.sender === "founder_sim"
                              ? "bg-[#c65d3b]/15 text-[#9c3f21]"
                              : msg.is_draft_only
                                ? "bg-[#efe9dc] text-[#8b5a2b]"
                                : "bg-[#dce5d8] text-[#132b2c]"
                          }`}
                        >
                          {badgeLabel}
                        </span>
                        <span className="font-mono-hud text-[10.5px] text-[#7b857e]">
                          {new Date(msg.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="font-mono-hud text-[10.5px] text-[#7b857e]">{msg.from}</div>
                      <div className="font-medium text-[#1e2421]">{msg.subject}</div>
                      <p className="whitespace-pre-wrap text-[#4e5852] leading-relaxed">{msg.body}</p>
                    </div>
                  );
                })}
              </div>

              {/* Explicit Timestamped Event History Audit */}
              {activeEntry.rec.events && activeEntry.rec.events.length > 0 && (
                <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 space-y-2">
                  <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#1f5e5b]">
                    EVENT AUDIT HISTORY ({activeEntry.rec.events.length})
                  </div>
                  <div className="space-y-1.5 text-[11.5px]">
                    {activeEntry.rec.events.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] px-3 py-1.5"
                      >
                        <div className="space-y-0.5">
                          <div className="font-medium text-[#1e2421]">
                            {evt.label}{" "}
                            <span className="font-mono-hud text-[10px] text-[#7b857e]">
                              [{evt.source}]
                            </span>
                          </div>
                          <div className="text-[11px] text-[#4e5852]">{evt.detail}</div>
                        </div>
                        <span className="font-mono-hud text-[10px] text-[#7b857e] shrink-0">
                          {new Date(evt.timestamp).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline Quick Reply Composer */}
              <div className="rounded-xl border border-[#1e2421]/[0.12] bg-[#fdfbf7] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#1f5e5b]">
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>QUICK REPLY</span>
                  </span>
                </div>

                {activeEntry.triage.suggestedReplies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeEntry.triage.suggestedReplies.map((sr) => (
                      <button
                        key={sr.label}
                        type="button"
                        onClick={() => setReplyDraft(sr.body)}
                        className="rounded-full border border-[#1f5e5b]/30 bg-[#dce5d8]/40 hover:bg-[#dce5d8] px-3 py-1 text-[11px] font-medium text-[#132b2c] cursor-pointer"
                      >
                        + {sr.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={2}
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder={`Write a direct follow-up or reply to ${activeEntry.rec.founder_name}...`}
                    className="flex-1 rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[12.5px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                  />
                  <button
                    type="button"
                    onClick={handleSendReply}
                    disabled={!replyDraft.trim()}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12px] font-medium text-[#fdfbf7] cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Log Reply</span>
                  </button>
                </div>
              </div>

              {/* Private Internal Notes */}
              <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 space-y-2.5">
                <div className="inline-flex items-center gap-1.5 font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                  <StickyNote className="w-3.5 h-3.5 text-[#c65d3b]" />
                  <span>PRIVATE INTERNAL NOTES</span>
                </div>
                {(activeEntry.rec.internal_notes ?? []).length > 0 && (
                  <div className="space-y-1.5">
                    {activeEntry.rec.internal_notes!.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] px-3 py-2 text-[12px] text-[#4e5852]"
                      >
                        {n.text}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add context (interview prep, mutual intros, product ideas)..."
                    className="flex-1 rounded-lg border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-1.5 text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    className="rounded-lg bg-[#132b2c] px-3.5 py-1.5 text-[11.5px] font-medium text-[#f8f4ec] cursor-pointer"
                  >
                    Save Note
                  </button>
                </div>
              </div>

              {/* Inbound Scenario Controls (Explicitly Marked Simulated Preview) */}
              <div className="pt-3 border-t border-[#1e2421]/[0.1] space-y-2">
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                  SIMULATE PREVIEW EVENTS (LOCAL ONLY — NOT REAL FOUNDER REPLIES)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "interested")}
                    className="inline-flex items-center gap-1 rounded-full border border-[#1f5e5b]/30 bg-[#dce5d8]/45 px-3 py-1 text-[11.5px] font-medium text-[#132b2c] cursor-pointer"
                  >
                    <MailCheck className="w-3.5 h-3.5 text-[#1f5e5b]" />
                    <span>Simulate Interested Reply</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "question")}
                    className="rounded-full border border-[#1f5e5b]/25 bg-[#f8f4ec] px-3 py-1 text-[11.5px] font-medium text-[#132b2c] cursor-pointer"
                  >
                    Simulate Question Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "not_now")}
                    className="rounded-full border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1 text-[11.5px] font-medium text-[#4e5852] cursor-pointer"
                  >
                    Simulate Not Now / Q3
                  </button>
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "ooo")}
                    className="rounded-full border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1 text-[11.5px] font-medium text-[#4e5852] cursor-pointer"
                  >
                    Simulate OOO
                  </button>
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "bounce")}
                    className="rounded-full border border-[#c65d3b]/30 bg-[#c65d3b]/10 px-3 py-1 text-[11.5px] font-medium text-[#c65d3b] cursor-pointer"
                  >
                    Simulate 550 Bounce
                  </button>
                  <button
                    type="button"
                    onClick={() => simulateThreadEvent(activeEntry.rec.id, "meeting")}
                    className="rounded-full border border-[#1e2421]/[0.16] bg-[#132b2c] px-3 py-1 text-[11.5px] font-medium text-[#f8f4ec] cursor-pointer"
                  >
                    Mark Meeting Booked
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
