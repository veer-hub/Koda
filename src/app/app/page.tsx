"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Database,
  FileText,
  Inbox,
  ShieldCheck,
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
import { useKoda } from "@/context/KodaContext";
import type { City } from "@/types/domain";

const HUBS: City[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];

export default function WorkspaceOverviewPage() {
  const {
    startups,
    founders,
    rankedMatches,
    outreachRecords,
    candidate,
    hasOnboarded,
    lastSync,
    oauthStatus,
  } = useKoda();

  const liveAtsCount = useMemo(
    () => startups.filter((s) => Boolean(s.ats_source)).length,
    [startups]
  );

  const highFitCount = useMemo(
    () => rankedMatches.filter((m) => m.totalScore >= 80).length,
    [rankedMatches]
  );

  const avgLinter = useMemo(() => {
    if (outreachRecords.length === 0) return "—";
    const sum = outreachRecords.reduce((acc, r) => acc + r.linter_score, 0);
    return `${Math.round(sum / outreachRecords.length)}/100`;
  }, [outreachRecords]);

  const topSixChartData = useMemo(
    () =>
      rankedMatches.slice(0, 6).map((m) => ({
        name: m.startup.name.length > 12 ? `${m.startup.name.slice(0, 11)}…` : m.startup.name,
        needFit: m.needFitScore,
        warmth: m.warmthScore,
      })),
    [rankedMatches]
  );

  const cityChartData = useMemo(
    () =>
      HUBS.map((city) => ({
        city: city === "Delhi NCR" ? "NCR" : city,
        startups: startups.filter((s) => s.city === city).length,
      })),
    [startups]
  );

  return (
    <div className="space-y-8">
      {/* Contextual CV Personalization Callout */}
      {!hasOnboarded && (
        <div className="rounded-2xl border border-[#c65d3b]/30 bg-[linear-gradient(110deg,rgba(198,93,59,0.12),rgba(253,251,247,0.92)_55%,rgba(168,187,163,0.22))] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#c65d3b]">
              PERSONALIZE YOUR RANKINGS
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-medium tracking-[-0.02em] text-[#1e2421]">
              Upload your PDF or DOCX resume to unlock tailored founder matching
            </h2>
            <p className="text-[13.5px] text-[#4e5852]">
              Active profile: <span className="font-medium text-[#1e2421]">{candidate.name}</span>{" "}
              ({candidate.skills.slice(0, 4).join(", ")})
            </p>
          </div>
          <Link
            href="/app/onboarding"
            className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] shadow-sm transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Upload CV / Edit Profile</span>
          </Link>
        </div>
      )}

      {/* 4 Warm Ivory KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>INDEXED STARTUPS</span>
            <Database className="w-4 h-4 text-[#1f5e5b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1e2421]">
            {startups.length}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            {liveAtsCount} live ATS boards · {founders.length} founders
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>HIGH-FIT MATCHES (80+)</span>
            <Compass className="w-4 h-4 text-[#c65d3b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#c65d3b]">
            {highFitCount}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            Top match: {rankedMatches[0]?.totalScore ?? 0}/100 ({rankedMatches[0]?.startup.name})
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>SAFE OUTREACH THREADS</span>
            <Inbox className="w-4 h-4 text-[#1f5e5b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1f5e5b]">
            {outreachRecords.length}
          </div>
          <div className="text-[12px] text-[#4e5852] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1f5e5b]" />
            <span>{oauthStatus.safeAssignmentMode ? "Safe Test Guard active" : "Live mode"}</span>
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
            <span>AVG LINTER QUALITY</span>
            <Sparkles className="w-4 h-4 text-[#c65d3b]" />
          </div>
          <div className="text-[32px] font-light tabular-nums tracking-[-0.03em] text-[#1e2421]">
            {avgLinter}
          </div>
          <div className="text-[12px] text-[#4e5852]">
            {lastSync
              ? `Last ATS sync: ${new Date(lastSync.syncedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Zero-key deterministic scoring"}
          </div>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                60 / 40 RANKING BREAKDOWN
              </div>
              <h2 className="text-[17px] font-medium text-[#1e2421]">
                Top 6 Ranked Startup Matches
              </h2>
            </div>
            <div className="flex items-center gap-4 text-[11.5px] text-[#4e5852]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#c65d3b]" />
                Need Fit (/60)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1f5e5b]" />
                Warmth (/40)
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
                <Bar dataKey="needFit" name="Need Fit (/60)" stackId="score" fill="#c65d3b" radius={[0, 0, 4, 4]} />
                <Bar dataKey="warmth" name="Warmth (/40)" stackId="score" fill="#1f5e5b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div>
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              CORRIDOR COVERAGE
            </div>
            <h2 className="text-[17px] font-medium text-[#1e2421]">
              Startups by Indian Hub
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
                <Bar dataKey="startups" name="Startups" fill="#6b8a68" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Top Ranked Founders + Recent Safe Threads */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_0.7fr] gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                PRIORITY QUEUE
              </div>
              <h2 className="text-[17px] font-medium text-[#1e2421]">Top 5 Founder Matches</h2>
            </div>
            <Link
              href="/app/discover"
              className="text-[12.5px] font-medium text-[#c65d3b] hover:underline inline-flex items-center gap-1"
            >
              <span>View all matches</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#1e2421]/[0.08]">
            {rankedMatches.slice(0, 5).map((match) => (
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
                    {match.startup.ats_source && (
                      <span className="rounded-full bg-[#dce5d8] px-2 py-0.5 font-mono-hud text-[10px] uppercase text-[#132b2c]">
                        {match.startup.ats_source.provider}
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[#7b857e] truncate">
                    {match.matchedNeeds[0]?.title ?? match.startup.active_needs[0]?.title}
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
            ))}
          </div>
        </div>

        <div className="koda-ivory-surface rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                  SAFE CRM PIPELINE
                </div>
                <h2 className="text-[17px] font-medium text-[#1e2421]">Recent Outreach Threads</h2>
              </div>
              <Link
                href="/app/crm"
                className="text-[12.5px] font-medium text-[#1f5e5b] hover:underline"
              >
                Open CRM →
              </Link>
            </div>

            {outreachRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#1e2421]/[0.16] bg-[#f8f4ec]/70 p-6 text-center space-y-3">
                <CheckCircle2 className="w-6 h-6 text-[#1f5e5b] mx-auto" />
                <div className="text-[14px] font-medium text-[#1e2421]">
                  No safe test outreach sent yet
                </div>
                <p className="text-[12.5px] text-[#4e5852] leading-relaxed">
                  Open the AI Composer to generate a citation-backed draft and send a safe test to
                  your own inbox.
                </p>
                <Link
                  href="/app/compose"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12.5px] font-medium text-[#fdfbf7] transition-colors"
                >
                  <span>Compose First Draft</span>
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
            <span>STORAGE: LOCAL + IN-MEMORY</span>
            <span>NO API KEYS REQUIRED</span>
          </div>
        </div>
      </div>
    </div>
  );
}
