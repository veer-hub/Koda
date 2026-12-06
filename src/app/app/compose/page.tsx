"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useKoda } from "@/context/KodaContext";
import { generateDeterministicEmail } from "@/lib/email-generator";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { EmailAngle, EmailDraft, OAuthProvider } from "@/types/domain";

const ANGLES: Array<{ id: EmailAngle; label: string }> = [
  { id: "company_need", label: "Company Need" },
  { id: "product_audit", label: "Product Audit" },
  { id: "shared_context", label: "Shared Context" },
];

function ComposeInner() {
  const searchParams = useSearchParams();
  const qFounder = searchParams.get("founder");
  const qAngle = searchParams.get("angle") as EmailAngle | null;

  const {
    candidate,
    rankedMatches,
    selectedFounderId,
    setSelectedFounderId,
    userTestEmail,
    setUserTestEmail,
    oauthStatus,
    sendSafeOutreach,
  } = useKoda();

  const [angle, setAngle] = useState<EmailAngle>(
    qAngle === "company_need" || qAngle === "product_audit" || qAngle === "shared_context"
      ? qAngle
      : "company_need"
  );
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [provider, setProvider] = useState<OAuthProvider>("simulator");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [lastSentThreadId, setLastSentThreadId] = useState<string | null>(null);

  useEffect(() => {
    if (qFounder) setSelectedFounderId(qFounder);
  }, [qFounder, setSelectedFounderId]);

  const activeMatch = useMemo(() => {
    if (qFounder) {
      return rankedMatches.find((m) => m.founder.id === qFounder) ?? rankedMatches[0];
    }
    return rankedMatches.find((m) => m.founder.id === selectedFounderId) ?? rankedMatches[0];
  }, [qFounder, rankedMatches, selectedFounderId]);

  const regenerateDraft = useCallback(async () => {
    if (!activeMatch) return;
    setIsGenerating(true);
    try {
      const res = await fetch("/api/generate-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate,
          founderId: activeMatch.founder.id,
          angle,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { draft: EmailDraft };
        setDraft(data.draft);
        setSubject(data.draft.subject);
        setBody(data.draft.body);
        return;
      }
    } catch {
      // Fallback to synchronous deterministic generator below
    } finally {
      setIsGenerating(false);
    }

    const fallback = generateDeterministicEmail({ candidate, match: activeMatch, angle });
    setDraft(fallback);
    setSubject(fallback.subject);
    setBody(fallback.body);
  }, [activeMatch, angle, candidate]);

  useEffect(() => {
    void regenerateDraft();
  }, [regenerateDraft]);

  const lint = useMemo(() => {
    if (!activeMatch) return null;
    return lintOutreachEmail({
      subject,
      body,
      factIds: draft?.fact_ids ?? [],
      citations: activeMatch.citations,
    });
  }, [activeMatch, subject, body, draft]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      toast.success("Copied subject and email body.");
    } catch {
      toast.error("Clipboard copy blocked by browser.");
    }
  };

  const handleSendSafe = async () => {
    if (!activeMatch || !lint) return;
    setIsSending(true);
    try {
      const rec = await sendSafeOutreach({
        match: activeMatch,
        provider,
        angle,
        subject,
        body,
        factIds: draft?.fact_ids ?? [],
        linterScore: lint.score,
      });
      if (rec) {
        setLastSentThreadId(rec.id);
      }
    } finally {
      setIsSending(false);
    }
  };

  if (!activeMatch || !lint) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-8 text-center text-[14px] text-[#4e5852]">
        Loading founder composer...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Safe Guard Banner */}
      <div className="rounded-2xl border border-[#1f5e5b]/25 bg-[#dce5d8]/45 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[#132b2c]">
          <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
          <span>
            {oauthStatus.safeAssignmentMode
              ? "SAFE_ASSIGNMENT_MODE=true — Test sends are strictly routed to your own test inbox and never sent to startup founders."
              : "Review every word cleanly before sending."}
          </span>
        </div>
        {lastSentThreadId && (
          <Link
            href="/app/crm"
            className="text-[12.5px] font-medium text-[#c65d3b] hover:underline"
          >
            View Safe Thread in CRM →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_0.75fr] gap-6 items-start">
        {/* Left: Founder Selector + Angle Tabs + Grounded Editor */}
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end pb-4 border-b border-[#1e2421]/[0.1]">
            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
                RECIPIENT FOUNDER (MATCH SCORE {activeMatch.totalScore}/100)
              </label>
              <select
                value={activeMatch.founder.id}
                onChange={(e) => setSelectedFounderId(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px] font-medium text-[#1e2421]"
              >
                {rankedMatches.map((m) => (
                  <option key={m.founder.id} value={m.founder.id}>
                    {m.founder.name} — {m.startup.name} ({m.totalScore}/100)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {ANGLES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAngle(a.id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                    angle === a.id
                      ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                      : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                <label>SUBJECT LINE</label>
                <span>{lint.subjectWordCount} WORDS</span>
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-4 py-2.5 text-[14.5px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                <label>GROUNDED MESSAGE BODY</label>
                <span>
                  {lint.wordCount} WORDS · ENGINE: {draft?.engine_mode ?? "deterministic"}
                </span>
              </div>
              <textarea
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-4 text-[14px] leading-[1.65] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void regenerateDraft()}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] hover:border-[#1f5e5b] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#c65d3b]" />
                <span>{isGenerating ? "Refreshing..." : "Regenerate Angle"}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] hover:border-[#132b2c] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleSendSafe()}
              disabled={isSending}
              className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-6 py-2.5 text-[13px] font-medium text-[#fdfbf7] shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? "Routing Safely..." : "Send Safe Test Email"}</span>
            </button>
          </div>
        </div>

        {/* Right: Linter Scorecard + Bound Signal Citations + Delivery Target */}
        <div className="space-y-6">
          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                PRE-SEND QUALITY LINTER
              </span>
              <span
                className={`rounded-full px-3 py-1 font-mono-hud text-[12px] font-medium ${
                  lint.passed ? "bg-[#dce5d8] text-[#132b2c]" : "bg-[#c65d3b]/15 text-[#c65d3b]"
                }`}
              >
                {lint.score} / 100
              </span>
            </div>

            <div className="space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between rounded-xl bg-[#f8f4ec] px-3 py-2">
                <span className="text-[#4e5852]">Hiring Need Citation</span>
                <span className={lint.hasNeedCitation ? "text-[#1f5e5b] font-medium" : "text-[#c65d3b]"}>
                  {lint.hasNeedCitation ? "Bound ✓" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f8f4ec] px-3 py-2">
                <span className="text-[#4e5852]">Candidate Proof Citation</span>
                <span className={lint.hasProofCitation ? "text-[#1f5e5b] font-medium" : "text-[#c65d3b]"}>
                  {lint.hasProofCitation ? "Bound ✓" : "Missing"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#f8f4ec] px-3 py-2">
                <span className="text-[#4e5852]">Generic AI Clichés</span>
                <span className={lint.clichesFound.length === 0 ? "text-[#1f5e5b] font-medium" : "text-[#c65d3b]"}>
                  {lint.clichesFound.length === 0 ? "0 found ✓" : `${lint.clichesFound.length} flagged`}
                </span>
              </div>
            </div>

            {lint.issues.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#1e2421]/[0.08]">
                {lint.issues.map((issue) => (
                  <p key={issue.id} className="text-[12px] text-[#c65d3b]">
                    • {issue.message}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              SAFE TEST DELIVERY TARGET
            </div>

            <div className="grid grid-cols-3 gap-2 text-[12px]">
              {(
                [
                  { id: "simulator" as const, label: "Safe Simulator" },
                  { id: "gmail" as const, label: "Gmail OAuth" },
                  { id: "outlook" as const, label: "Outlook OAuth" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProvider(opt.id)}
                  className={`rounded-xl py-2 px-2 font-medium border cursor-pointer transition-colors ${
                    provider === opt.id
                      ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                      : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.12]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#7b857e] block">
                YOUR SAFE TEST INBOX EMAIL
              </label>
              <input
                type="email"
                value={userTestEmail}
                onChange={(e) => setUserTestEmail(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#1e2421]/[0.08]">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                BOUND EVIDENCE CITATIONS
              </div>
              {activeMatch.citations.slice(0, 4).map((cit) => (
                <div
                  key={cit.fact_id}
                  className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-2.5 text-[12px] space-y-0.5"
                >
                  <div className="inline-flex items-center gap-1.5 font-medium text-[#132b2c]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1f5e5b]" />
                    <span>{cit.label}</span>
                  </div>
                  <p className="text-[#4e5852] line-clamp-2">{cit.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense
      fallback={
        <div className="koda-ivory-surface rounded-2xl p-8 text-center font-mono-hud text-[12px] text-[#7b857e]">
          Initializing AI Email Composer...
        </div>
      }
    >
      <ComposeInner />
    </Suspense>
  );
}
