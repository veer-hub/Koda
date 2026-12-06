"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clock,
  Inbox,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from "lucide-react";
import { useKoda } from "@/context/KodaContext";
import { generateDay4FollowUp } from "@/lib/email-generator";
import type { OutreachStage } from "@/types/domain";

const STAGES: OutreachStage[] = [
  "Drafted",
  "Test Sent",
  "Follow-up Due",
  "Replied",
  "Bounced",
  "Meeting Booked",
];

export default function CrmPage() {
  const {
    candidate,
    startups,
    oauthStatus,
    disconnectOAuth,
    outreachRecords,
    isSyncingReplies,
    syncInboxReplies,
    simulateThreadEvent,
    appendFollowUpToRecord,
    updateRecordStage,
  } = useKoda();

  const [selectedId, setSelectedId] = useState<string>("");
  const [stageFilter, setStageFilter] = useState<"All" | OutreachStage>("All");

  const filtered = useMemo(() => {
    if (stageFilter === "All") return outreachRecords;
    return outreachRecords.filter((r) => r.stage === stageFilter);
  }, [outreachRecords, stageFilter]);

  const activeRecord = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const handleFollowUp = () => {
    if (!activeRecord) return;
    const startup = startups.find((s) => s.id === activeRecord.startup_id);
    const needTitle = startup?.active_needs[0]?.title ?? "Engineering";
    const followUp = generateDay4FollowUp({
      founderName: activeRecord.founder_name,
      startupName: activeRecord.startup_name,
      candidateName: candidate.name,
      originalSubject: activeRecord.subject,
      needTitle,
    });
    appendFollowUpToRecord(activeRecord.id, followUp);
  };

  return (
    <div className="space-y-6">
      {/* Mailbox & OAuth Status Bar */}
      <div className="koda-ivory-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#c65d3b]" />
            <span>
              {oauthStatus.safeAssignmentMode
                ? "SAFE_ASSIGNMENT_MODE=true · SAFE MAILBOX ACTIVE"
                : "MAILBOX CONNECTIONS"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#4e5852]">
            <span>
              Gmail:{" "}
              <strong className="text-[#1e2421]">
                {oauthStatus.gmail.connected
                  ? oauthStatus.gmail.email
                  : oauthStatus.gmail.configured
                    ? "Ready to connect"
                    : "Simulator fallback"}
              </strong>
            </span>
            {oauthStatus.gmail.configured && !oauthStatus.gmail.connected && (
              <a
                href="/api/oauth/gmail/start"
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
                    : "Simulator fallback"}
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
          className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncingReplies ? "animate-spin" : ""}`} />
          <span>{isSyncingReplies ? "Checking Replies..." : "Sync Inbox Replies"}</span>
        </button>
      </div>

      {/* Stage Filter Strip */}
      <div className="flex flex-wrap items-center gap-2">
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
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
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

      {/* Empty State or Thread Inspector */}
      {outreachRecords.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-12 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#efe9dc] flex items-center justify-center text-[#1f5e5b]">
            <Inbox className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-medium text-[#1e2421]">
              Your Safe Outreach CRM is ready
            </h3>
            <p className="text-[13.5px] text-[#4e5852] max-w-md mx-auto">
              Every email sent from the AI Composer appears here automatically for reply tracking,
              safe event simulation, and Day +4 follow-up bumps.
            </p>
          </div>
          <Link
            href="/app/compose"
            className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] transition-colors"
          >
            <span>Open AI Email Composer</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 items-start">
          {/* Left Thread Queue */}
          <div className="space-y-3">
            {filtered.map((rec) => {
              const selected = activeRecord?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedId(rec.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#fdfbf7] border-[#c65d3b] shadow-sm"
                      : "bg-[#fdfbf7]/80 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14.5px] font-medium text-[#1e2421] truncate">
                      {rec.founder_name} · {rec.startup_name}
                    </span>
                    <span className="rounded-full bg-[#dce5d8] px-2.5 py-0.5 font-mono-hud text-[10px] text-[#132b2c] shrink-0">
                      {rec.stage}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#4e5852] truncate mt-1">{rec.subject}</div>
                  <div className="flex items-center justify-between font-mono-hud text-[10.5px] text-[#7b857e] mt-2">
                    <span>LINT {rec.linter_score}/100</span>
                    <span>{rec.messages.length} MSG(S)</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Thread Conversation & Stage Controls */}
          {activeRecord && (
            <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#1e2421]/[0.1]">
                <div>
                  <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                    {activeRecord.startup_name} · SAFE TO: {activeRecord.safe_to_email}
                  </div>
                  <h3 className="text-[20px] font-medium text-[#1e2421] mt-0.5">
                    {activeRecord.founder_name}
                  </h3>
                </div>

                <select
                  value={activeRecord.stage}
                  onChange={(e) =>
                    updateRecordStage(activeRecord.id, e.target.value as OutreachStage)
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

              <div className="space-y-3">
                {activeRecord.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-4 border text-[13px] space-y-1.5 ${
                      msg.sender === "founder_sim"
                        ? "bg-[#dce5d8]/45 border-[#1f5e5b]/30"
                        : msg.sender === "mailer_daemon"
                          ? "bg-[#c65d3b]/10 border-[#c65d3b]/30"
                          : "bg-[#f8f4ec] border-[#1e2421]/[0.08]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[10.5px] text-[#7b857e]">
                      <span>{msg.from}</span>
                      <span>{new Date(msg.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="font-medium text-[#1e2421]">{msg.subject}</div>
                    <p className="whitespace-pre-wrap text-[#4e5852] leading-relaxed">{msg.body}</p>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#1e2421]/[0.1] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => simulateThreadEvent(activeRecord.id, "reply")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#1f5e5b]/30 bg-[#dce5d8]/45 px-3.5 py-1.5 text-[12px] font-medium text-[#132b2c] cursor-pointer"
                >
                  <MailCheck className="w-3.5 h-3.5 text-[#1f5e5b]" />
                  <span>Simulate Reply</span>
                </button>
                <button
                  type="button"
                  onClick={() => simulateThreadEvent(activeRecord.id, "bounce")}
                  className="rounded-full border border-[#c65d3b]/30 bg-[#c65d3b]/10 px-3.5 py-1.5 text-[12px] font-medium text-[#c65d3b] cursor-pointer"
                >
                  Simulate Bounce
                </button>
                <button
                  type="button"
                  onClick={() => simulateThreadEvent(activeRecord.id, "meeting")}
                  className="rounded-full border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-1.5 text-[12px] font-medium text-[#1e2421] cursor-pointer"
                >
                  Mark Meeting Booked
                </button>
                <button
                  type="button"
                  onClick={handleFollowUp}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-1.5 text-[12px] font-medium text-[#f8f4ec] cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#e79d83]" />
                  <span>Stage Day +4 Bump</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
