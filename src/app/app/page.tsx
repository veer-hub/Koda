"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Database,
  FileText,
  Inbox,
  PenLine,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BRAND } from "@/config/brand";
import { useKoda } from "@/context/KodaContext";
import { buildBaselineEmailReport } from "@/lib/email-discovery";
import type { City } from "@/types/domain";

const HUBS: City[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];

export default function WorkspaceOverviewPage() {
  const {
    authUser,
    authChecked,
    hasEvaluatedPipeline,
    rankedMatches,
    outreachRecords,
    emailReports,
    savedDrafts,
    candidate,
    loadSampleCandidate,
    resetWorkspace,
  } = useKoda();

  useEffect(() => {
    if (typeof window === "undefined" || !authChecked || authUser || hasEvaluatedPipeline) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "sample") {
      loadSampleCandidate("demo");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [authChecked, authUser, hasEvaluatedPipeline, loadSampleCandidate]);

  const suitableMatches = useMemo(
    () => rankedMatches.filter((m) => m.hasSuitableOpening),
    [rankedMatches]
  );

  const suitableStartupsCount = useMemo(
    () => new Set(suitableMatches.map((m) => m.startup.id)).size,
    [suitableMatches]
  );

  const liveAuditedCount = useMemo(
    () => Object.values(emailReports).filter((r) => r.is_live_checked).length,
    [emailReports]
  );

  const reviewedCount = useMemo(
    () => Object.values(savedDrafts).filter((d) => d.reviewed).length,
    [savedDrafts]
  );

  const topSixChartData = useMemo(
    () =>
      suitableMatches.slice(0, 6).map((m) => ({
        name: m.startup.name.length > 12 ? `${m.startup.name.slice(0, 11)}…` : m.startup.name,
        needFit: m.needFitScore,
        warmth: m.warmthScore,
      })),
    [suitableMatches]
  );

  const cityChartData = useMemo(
    () =>
      HUBS.map((city) => ({
        city: city === "Delhi NCR" ? "NCR" : city,
        startups: suitableMatches.filter((m) => m.startup.city === city).length,
      })),
    [suitableMatches]
  );

  if (!hasEvaluatedPipeline) {
    return (
      <div className="space-y-8 max-w-[1120px]">
        <div className="koda-ivory-surface rounded-[24px] p-7 sm:p-10 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <span className="font-mono-hud text-[10.5px] uppercase tracking-[0.22em] text-[#c65d3b] block">
              {authUser ? `WELCOME, ${authUser.name.toUpperCase()}` : "FRESH WORKSPACE"} ·{" "}
              {BRAND.name.toUpperCase()} STUDIO
            </span>
            <h2 className="text-[28px] sm:text-[38px] font-light leading-[1.1] tracking-[-0.03em] text-[#1e2421]">
              Start by uploading your resume so {BRAND.name} can discover the right founders for
              you.
            </h2>
            <p className="text-[15px] leading-[1.65] text-[#4e5852]">
              {BRAND.tagline} Starts fresh by default—upload your own resume, or load our optional
              interactive sample profile to explore matches and email workflows immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/app/onboarding"
              className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-6 py-3 text-[13.5px] font-medium text-[#fdfbf7] shadow-sm transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Upload CV or Add Profile</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => loadSampleCandidate("demo")}
              className="inline-flex items-center gap-2 rounded-full border border-[#1f5e5b]/30 bg-[#dce5d8]/65 hover:bg-[#dce5d8] px-5 py-3 text-[13.5px] font-medium text-[#132b2c] transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#c65d3b]" />
              <span>Try Interactive Sample Workspace</span>
            </button>

            <Link
              href="/app/database"
              className="inline-flex items-center gap-2 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#132b2c] px-5 py-3 text-[13.5px] font-medium text-[#1e2421] transition-colors"
            >
              <Database className="w-4 h-4 text-[#1f5e5b]" />
              <span>Browse India Startup Directory</span>
            </Link>
          </div>
        </div>

        {/* Clean 4-Step Workflow Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              step: "01",
              title: "Evaluate Resume",
              desc: "Upload PDF/DOCX and answer 3 quick prompts to extract education, skills, past teams & proof.",
              Icon: FileText,
            },
            {
              step: "02",
              title: "Match Startups & Roles",
              desc: "Filter Indian startups with suitable open roles aligned to your technical domain clusters.",
              Icon: Compass,
            },
            {
              step: "03",
              title: "Discover & Verify Emails",
              desc: "Inspect discovery sources, DNS MX/SPF/DMARC checks, and honest confidence statuses.",
              Icon: Sparkles,
            },
            {
              step: "04",
              title: "Review & Personalise",
              desc: "Edit grounded drafts backed by sentence-level citations and track your outreach progress.",
              Icon: PenLine,
            },
          ].map((card) => {
            const Icon = card.Icon;
            return (
              <div key={card.step} className="koda-ivory-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                    STEP {card.step}
                  </span>
                  <Icon className="w-4 h-4 text-[#1f5e5b]" />
                </div>
                <h3 className="text-[16px] font-medium text-[#1e2421]">{card.title}</h3>
                <p className="text-[12.5px] leading-relaxed text-[#4e5852]">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Evaluated Candidate Summary Bar */}
      <div className="rounded-2xl border border-[#1f5e5b]/25 bg-[linear-gradient(110deg,rgba(220,229,216,0.45),rgba(253,251,247,0.92)_58%,rgba(198,93,59,0.08))] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b] flex flex-wrap items-center gap-2">
            <span>ACTIVE PROFILE EVALUATION · {candidate.name || "BUILDER"}</span>
            {candidate.id === "cand_sample_demo" && (
              <span className="rounded-full bg-[#c65d3b]/15 text-[#c65d3b] px-2 py-0.5 text-[9.5px]">
                INTERACTIVE SAMPLE MODE
              </span>
            )}
          </div>
          <h2 className="text-[18px] sm:text-[20px] font-medium tracking-[-0.02em] text-[#1e2421]">
            Matched {suitableMatches.length} founders across {suitableStartupsCount} startups with
            resume-relevant openings
          </h2>
          <p className="text-[13px] text-[#4e5852]">
            Skills evaluated: {candidate.skills.slice(0, 6).join(", ") || "Custom profile"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/app/onboarding"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] hover:border-[#1f5e5b]"
          >
            <FileText className="w-3.5 h-3.5 text-[#1f5e5b]" />
            <span>Update CV</span>
          </Link>
          <button
            type="button"
            onClick={resetWorkspace}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] px-3.5 py-2 text-[12px] font-medium text-[#4e5852] hover:text-[#c65d3b] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* 4 Live Pipeline KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>SUITABLE STARTUPS</span>
            <Database className="w-4 h-4 text-[#1f5e5b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1e2421]">
            {suitableStartupsCount}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            Filtered for resume-matching open roles
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>RELEVANT FOUNDERS</span>
            <Compass className="w-4 h-4 text-[#c65d3b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#c65d3b]">
            {suitableMatches.length}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            Top score: {suitableMatches[0]?.totalScore ?? 0}/100 ({suitableMatches[0]?.startup.name ?? "—"})
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>LIVE DNS CHECKED</span>
            <Sparkles className="w-4 h-4 text-[#1f5e5b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1f5e5b]">
            {liveAuditedCount}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            MX, syntax &amp; public sources audited
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>REVIEWED / TRACKED</span>
            <Inbox className="w-4 h-4 text-[#c65d3b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1e2421]">
            {reviewedCount + outreachRecords.length}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            {reviewedCount} marked reviewed · {outreachRecords.length} logged
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                RELEVANCE SCORING
              </div>
              <h2 className="text-[17px] font-medium text-[#1e2421]">
                Top 6 Ranked Founder Matches
              </h2>
            </div>
            <div className="flex items-center gap-4 text-[11.5px] text-[#4e5852]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#c65d3b]" />
                Need &amp; Domain Fit (/60)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1f5e5b]" />
                Shared Context (/40)
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topSixChartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,36,33,0.08)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#4e5852", fontSize: 11 }}
                  axisLine={{ stroke: "rgba(30,36,33,0.12)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#7b857e", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(198,93,59,0.06)" }}
                  contentStyle={{
                    backgroundColor: "#fdfbf7",
                    border: "1px solid rgba(30,36,33,0.14)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="needFit" name="Need & Domain (/60)" stackId="score" fill="#c65d3b" radius={[0, 0, 4, 4]} />
                <Bar dataKey="warmth" name="Shared Context (/40)" stackId="score" fill="#1f5e5b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div>
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              MATCHED HUBS
            </div>
            <h2 className="text-[17px] font-medium text-[#1e2421]">
              Qualified Matches by City
            </h2>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cityChartData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(30,36,33,0.08)" vertical={false} />
                <XAxis
                  dataKey="city"
                  tick={{ fill: "#4e5852", fontSize: 11 }}
                  axisLine={{ stroke: "rgba(30,36,33,0.12)" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#7b857e", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(31,94,91,0.06)" }}
                  contentStyle={{
                    backgroundColor: "#fdfbf7",
                    border: "1px solid rgba(30,36,33,0.14)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="startups" name="Matched Founders" fill="#6b8a68" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_0.7fr] gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                RANKED FOUNDER SHORTLIST
              </div>
              <h2 className="text-[17px] font-medium text-[#1e2421]">
                Top 5 Founders Worth Contacting
              </h2>
            </div>
            <Link
              href="/app/discover"
              className="text-[12.5px] font-medium text-[#c65d3b] hover:underline inline-flex items-center gap-1"
            >
              <span>Inspect full pipeline</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#1e2421]/[0.08]">
            {suitableMatches.slice(0, 5).map((match) => {
              const rep = emailReports[match.founder.id] ?? buildBaselineEmailReport(match);
              return (
                <div
                  key={match.founder.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-medium text-[#1e2421]">
                        {match.founder.name}
                      </span>
                      <span className="text-[13px] text-[#4e5852]">
                        {match.founder.role} · {match.startup.name}
                      </span>
                      <span className="rounded-full bg-[#efe9dc] px-2 py-0.5 font-mono-hud text-[10px] text-[#1e2421]">
                        {rep.verification_status}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#4e5852] line-clamp-1">
                      {match.whyRelevant}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-hud text-[12px] font-medium text-[#1f5e5b] bg-[#1f5e5b]/10 px-2.5 py-1 rounded-full">
                      {match.totalScore}/100
                    </span>
                    <Link
                      href={`/app/dossier/${match.founder.id}`}
                      className="rounded-full border border-[#1e2421]/[0.14] px-3 py-1.5 text-[12px] font-medium text-[#1e2421] hover:border-[#1e2421]/40 transition-colors"
                    >
                      Dossier
                    </Link>
                    <Link
                      href={`/app/compose?founder=${match.founder.id}`}
                      className="rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-3 py-1.5 text-[12px] font-medium text-[#f8f4ec] transition-colors"
                    >
                      Draft
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                  OUTREACH TRACKER
                </div>
                <h2 className="text-[17px] font-medium text-[#1e2421]">Recent Activity</h2>
              </div>
              <Link
                href="/app/crm"
                className="text-[12.5px] font-medium text-[#1f5e5b] hover:underline"
              >
                Open Tracker →
              </Link>
            </div>

            {outreachRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#1e2421]/[0.16] bg-[#f8f4ec]/70 p-6 text-center space-y-3">
                <CheckCircle2 className="w-6 h-6 text-[#1f5e5b] mx-auto" />
                <div className="text-[14px] font-medium text-[#1e2421]">
                  No outreach tracked yet
                </div>
                <p className="text-[12.5px] text-[#4e5852] leading-relaxed">
                  Review your matched founders in Discovery, generate an evidence-grounded draft,
                  and track your conversations cleanly.
                </p>
                <Link
                  href="/app/compose"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12.5px] font-medium text-[#fdfbf7] transition-colors"
                >
                  <span>Open Email Composer</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#1e2421]/[0.08]">
                {outreachRecords.slice(0, 4).map((rec) => (
                  <Link
                    key={rec.id}
                    href="/app/crm"
                    className="py-3 block hover:bg-[#f8f4ec]/60 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-medium text-[#1e2421] truncate">
                        {rec.founder_name} · {rec.startup_name}
                      </span>
                      <span className="rounded-full bg-[#dce5d8] px-2 py-0.5 font-mono-hud text-[10px] text-[#132b2c] shrink-0">
                        {rec.stage}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#7b857e] truncate mt-0.5">
                      {rec.subject}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#1e2421]/[0.08] font-mono-hud text-[11px] text-[#7b857e] flex items-center justify-between">
            <span>INDIA STARTUP POOL</span>
            <span>EVIDENCE-FIRST MATCHING</span>
          </div>
        </div>
      </div>
    </div>
  );
}
