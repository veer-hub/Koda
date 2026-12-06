"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Sparkles } from "lucide-react";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { generateDeterministicEmail } from "@/lib/email-generator";
import { lintOutreachEmail } from "@/lib/email-linter";
import type { CandidateProfile, EmailAngle, Founder, Startup } from "@/types/domain";

const SHOWCASE_PREVIEW_CANDIDATE: CandidateProfile = {
  id: "preview_lens",
  name: "Builder Profile",
  headline: "Full-Stack TypeScript, Next.js & Real-Time AI Infrastructure",
  education: ["B.Tech Computer Science"],
  past_companies: ["Early-Stage Product Engineering"],
  skills: ["TypeScript", "Next.js", "React", "Python", "WebRTC", "WebSockets", "LLM Agents", "PostgreSQL"],
  interests: ["Voice AI", "Developer Tools", "AI Agents", "Fintech Infrastructure"],
  proof_of_work: [
    {
      id: "pow_preview_01",
      title: "Low-Latency Streaming Pipeline",
      metric: "Cut real-time audio & event streaming latency by 42% using TypeScript + WebSockets",
      stack: ["TypeScript", "Next.js", "WebRTC", "WebSockets"],
    },
  ],
  target_cities: ["Bengaluru", "Mumbai", "Remote"],
  target_stages: ["Seed", "Series A", "Series B+"],
};

const ANGLES: Array<{ id: EmailAngle; label: string }> = [
  { id: "company_need", label: "Company Need" },
  { id: "product_audit", label: "Product Audit" },
  { id: "shared_context", label: "Shared Context" },
];

export function InteractiveShowcaseSection() {
  const matches = useMemo(() => {
    return rankFoundersForCandidate(
      SHOWCASE_PREVIEW_CANDIDATE,
      startupsRaw as Startup[],
      foundersRaw as Founder[]
    ).slice(0, 5);
  }, []);

  const [selectedFounderId, setSelectedFounderId] = useState(matches[0]?.founder.id ?? "");
  const [activeTab, setActiveTab] = useState<"profile" | "composer" | "pipeline">("composer");
  const [angle, setAngle] = useState<EmailAngle>("company_need");
  const [customSubject, setCustomSubject] = useState("");
  const [customBody, setCustomBody] = useState("");

  const activeMatch = useMemo(
    () => matches.find((m) => m.founder.id === selectedFounderId) ?? matches[0],
    [matches, selectedFounderId]
  );

  const generated = useMemo(() => {
    if (!activeMatch) return null;
    return generateDeterministicEmail({
      candidate: SHOWCASE_PREVIEW_CANDIDATE,
      match: activeMatch,
      angle,
    });
  }, [activeMatch, angle]);

  useEffect(() => {
    if (!generated) return;
    setCustomSubject(generated.subject);
    setCustomBody(generated.body);
  }, [generated]);

  const lint = useMemo(() => {
    if (!activeMatch || !generated) return null;
    return lintOutreachEmail({
      subject: customSubject,
      body: customBody,
      factIds: generated.fact_ids,
      citations: activeMatch.citations,
    });
  }, [activeMatch, generated, customSubject, customBody]);

  if (!activeMatch || !generated || !lint) return null;

  return (
    <section
      id="showcase"
      className="relative bg-[linear-gradient(180deg,#132b2c_0%,#2b4a48_6%,#9db1a2_13%,#f8f4ec_20%,#f8f4ec_80%,#9db1a2_88%,#2b4a48_94%,#132b2c_100%)] text-[#1e2421] py-36 sm:py-44"
    >
      <div className="mx-auto max-w-[1380px] px-5 sm:px-8 space-y-12">
        {/* Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.55fr_0.45fr] gap-6 items-end">
          <div className="space-y-3">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
              07 / INTERACTIVE PRODUCT PREVIEW · NO SIGN-IN REQUIRED
            </span>
            <h2 className="text-[34px] sm:text-[48px] font-light tracking-[-0.03em] leading-[1.06] text-[#1e2421]">
              Experience the workspace{" "}
              <span className="font-serif-editorial italic text-[#c65d3b]">before</span> you sign
              in.
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <p className="text-[15px] text-[#4e5852] max-w-sm leading-[1.6]">
              Click any startup founder below, inspect fit scores, switch outreach angles, or launch
              the full interactive workspace without signing in.
            </p>
            <Link
              href="/app?demo=sample"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#c65d3b] hover:text-[#ad4c2d] transition-colors shrink-0"
            >
              <span>Open Interactive Workspace Demo</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Elevated Warm Ivory Working Product Canvas */}
        <div className="koda-ivory-surface rounded-[24px] overflow-hidden">
          {/* Window Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-[#1e2421]/[0.09] bg-[#efe9dc]">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#c65d3b]/45" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#a8bba3]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#1f5e5b]/55" />
              </div>
              <span className="font-mono-hud text-[11px] text-[#4e5852]">
                koda.outreach / workspace-preview
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[#f8f4ec] p-1 border border-[#1e2421]/[0.1]">
              {(["composer", "profile", "pipeline"] as const).map((tab) => {
                const active = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className="rounded-full px-3.5 py-1 text-[12px] font-medium capitalize transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? "#132b2c" : "transparent",
                      color: active ? "#f8f4ec" : "#4e5852",
                    }}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Split Body */}
          <div className="grid grid-cols-1 lg:grid-cols-[0.38fr_0.62fr] min-h-[480px] bg-[#fdfbf7]">
            {/* Left: Live Founder Discovery List */}
            <div className="border-b lg:border-b-0 lg:border-r border-[#1e2421]/[0.09] divide-y divide-[#1e2421]/[0.08]">
              <div className="px-5 py-3 font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#7b857e]">
                RANKED FOUNDERS · LIVE SIGNALS
              </div>
              {matches.map((m) => {
                const isSelected = m.founder.id === activeMatch.founder.id;
                return (
                  <button
                    key={m.founder.id}
                    type="button"
                    onClick={() => setSelectedFounderId(m.founder.id)}
                    className="w-full text-left px-5 py-4 transition-colors cursor-pointer flex items-start justify-between gap-3"
                    style={{
                      backgroundColor: isSelected ? "rgba(220, 229, 216, 0.52)" : "transparent",
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: isSelected ? "#c65d3b" : "#b8c0b8" }}
                        />
                        <span className="text-[14px] font-medium text-[#1e2421] truncate">
                          {m.founder.name}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#4e5852] mt-0.5 truncate">
                        {m.startup.name} · {m.startup.city}
                      </div>
                      <div className="text-[11px] text-[#7b857e] mt-1 truncate">
                        {m.matchedNeeds[0]?.title || m.startup.sector}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-hud text-[14px] font-medium text-[#c65d3b] tabular-nums">
                        {m.totalScore}
                      </div>
                      <div className="font-mono-hud text-[9px] text-[#7b857e]">FIT</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Working Mode Area */}
            <div className="p-5 sm:p-7 flex flex-col justify-between space-y-5">
              {activeTab === "composer" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#1e2421]/[0.09]">
                    <div>
                      <div className="text-[15px] font-medium text-[#1e2421]">
                        To: {activeMatch.founder.name} ({activeMatch.startup.name})
                      </div>
                      <div className="font-mono-hud text-[11px] text-[#7b857e] mt-0.5">
                        Pattern: {activeMatch.founder.inferred_email_pattern} · MX:{" "}
                        {activeMatch.founder.mx_provider}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {ANGLES.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setAngle(a.id)}
                          className="rounded-full px-3 py-1 text-[11px] font-medium border transition-colors cursor-pointer"
                          style={{
                            backgroundColor:
                              angle === a.id ? "#dce5d8" : "transparent",
                            borderColor:
                              angle === a.id ? "#1f5e5b" : "rgba(30, 36, 33, 0.14)",
                            color: angle === a.id ? "#132b2c" : "#4e5852",
                          }}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e] block mb-1">
                        SUBJECT ({lint.subjectWordCount} WORDS)
                      </label>
                      <input
                        type="text"
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                        className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[14px] text-[#1e2421]"
                      />
                    </div>

                    <div>
                      <label className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e] block mb-1">
                        EDITABLE DRAFT ({lint.wordCount} WORDS)
                      </label>
                      <textarea
                        rows={7}
                        value={customBody}
                        onChange={(e) => setCustomBody(e.target.value)}
                        className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2.5 text-[13.5px] leading-[1.65] text-[#1e2421] resize-none"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#1e2421]/[0.09] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-[12px]">
                      <span className="inline-flex items-center gap-1.5 text-[#1f5e5b] font-mono-hud">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        LINTER {lint.score}/100
                      </span>
                      <span className="text-[#7b857e]">·</span>
                      <span className="font-mono-hud text-[#4e5852]">
                        {lint.clichesFound.length} AI CLICHÉS
                      </span>
                    </div>

                    <Link
                      href="/auth?mode=login"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12px] font-medium text-[#fdfbf7] transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Use Your Own CV</span>
                    </Link>
                  </div>
                </>
              )}

              {activeTab === "profile" && (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4 border-b border-[#1e2421]/[0.09] pb-4">
                    <div>
                      <h3 className="text-[22px] font-light text-[#1e2421]">
                        {activeMatch.founder.name}
                      </h3>
                      <p className="text-[13px] text-[#4e5852]">
                        {activeMatch.founder.role} · {activeMatch.startup.name} (
                        {activeMatch.startup.stage})
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-[24px] font-light text-[#c65d3b] tabular-nums">
                        {activeMatch.totalScore}/100
                      </div>
                      <div className="font-mono-hud text-[10px] text-[#7b857e]">
                        {activeMatch.needFitScore} NEED + {activeMatch.warmthScore} WARMTH
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
                      PUBLIC FOUNDER HOOK
                    </span>
                    <p className="text-[14px] leading-relaxed text-[#4e5852]">
                      {activeMatch.founder.public_hook}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
                      MATCH RATIONALE
                    </span>
                    <div className="space-y-1.5">
                      {activeMatch.reasons.map((r) => (
                        <div
                          key={r.label}
                          className="flex items-center justify-between text-[13px] border border-[#1e2421]/[0.09] rounded-lg px-3 py-2 bg-[#f8f4ec]"
                        >
                          <span className="text-[#4e5852]">
                            <strong className="text-[#1e2421] font-medium">{r.label}:</strong>{" "}
                            {r.detail}
                          </span>
                          <span className="font-mono-hud text-[#c65d3b] shrink-0 ml-3 tabular-nums">
                            {r.points}/{r.maxPoints}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "pipeline" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1e2421]/[0.09] pb-3">
                    <span className="font-mono-hud text-[11px] uppercase tracking-[0.18em] text-[#4e5852]">
                      OUTREACH TRAJECTORY
                    </span>
                    <span className="font-mono-hud text-[11px] text-[#1f5e5b]">
                      REVIEW-FIRST PIPELINE
                    </span>
                  </div>
                  <div className="divide-y divide-[#1e2421]/[0.09]">
                    {[
                      { stage: "Drafted", desc: "Grounded against startup need + candidate proof", pct: "100%" },
                      { stage: "Reviewed", desc: "User edited, previewed & marked reviewed", pct: "Ready" },
                      { stage: "Email Status", desc: "Explicit PUBLISHED, DOMAIN_VALID or UNKNOWN log", pct: "Audited" },
                      { stage: "Follow-up Due", desc: "Scheduled Day +4 value-bump draft", pct: "Queued" },
                    ].map((row) => (
                      <div key={row.stage} className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-[14px] font-medium text-[#1e2421]">{row.stage}</div>
                          <div className="text-[12px] text-[#4e5852]">{row.desc}</div>
                        </div>
                        <span className="font-mono-hud text-[12px] text-[#c65d3b]">{row.pct}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
