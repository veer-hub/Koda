"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ExternalLink,
  PenLine,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useKoda } from "@/context/KodaContext";
import type { City, Stage } from "@/types/domain";

const CITY_FILTERS: Array<"All" | City> = ["All", "Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];
const STAGE_FILTERS: Array<"All" | Stage> = ["All", "Pre-Seed", "Seed", "Series A", "Series B+"];

export default function DiscoverPage() {
  const { rankedMatches, selectedFounderId, setSelectedFounderId } = useKoda();
  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<"All" | City>("All");
  const [stageFilter, setStageFilter] = useState<"All" | Stage>("All");
  const [liveAtsOnly, setLiveAtsOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rankedMatches.filter((m) => {
      if (cityFilter !== "All" && m.startup.city !== cityFilter) return false;
      if (stageFilter !== "All" && m.startup.stage !== stageFilter) return false;
      if (liveAtsOnly && !m.startup.ats_source) return false;
      if (!q) return true;
      return (
        m.founder.name.toLowerCase().includes(q) ||
        m.startup.name.toLowerCase().includes(q) ||
        m.startup.sector.toLowerCase().includes(q) ||
        m.matchedSkills.some((s) => s.toLowerCase().includes(q)) ||
        m.startup.active_needs.some((n) => n.title.toLowerCase().includes(q))
      );
    });
  }, [rankedMatches, query, cityFilter, stageFilter, liveAtsOnly]);

  const activeMatch = useMemo(
    () => filtered.find((m) => m.founder.id === selectedFounderId) ?? filtered[0] ?? null,
    [filtered, selectedFounderId]
  );

  return (
    <div className="space-y-6">
      {/* Search & Multi-Axis Filter Bar */}
      <div className="koda-ivory-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by founder, startup, role, sector, or skill..."
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-4 py-2 text-[13.5px] focus:outline-none focus:border-[#1f5e5b]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLiveAtsOnly((p) => !p)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                liveAtsOnly
                  ? "bg-[#1f5e5b] text-[#f8f4ec] border-[#1f5e5b]"
                  : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
              }`}
            >
              Live ATS Boards Only
            </button>
            <span className="font-mono-hud text-[11px] text-[#7b857e] px-2">
              {filtered.length} FOUNDER MATCHES
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CITY_FILTERS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-medium border cursor-pointer transition-colors ${
                cityFilter === c
                  ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                  : "bg-[#fdfbf7] text-[#4e5852] border-[#1e2421]/[0.12]"
              }`}
            >
              {c}
            </button>
          ))}
          <span className="mx-1 h-4 w-[1px] bg-[#1e2421]/[0.14]" />
          {STAGE_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStageFilter(s)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-medium border cursor-pointer transition-colors ${
                stageFilter === s
                  ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                  : "bg-[#fdfbf7] text-[#4e5852] border-[#1e2421]/[0.12]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Discovery Split */}
      {filtered.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-12 text-center space-y-2">
          <div className="text-[16px] font-medium text-[#1e2421]">No matching founders found</div>
          <p className="text-[13px] text-[#4e5852]">
            Clear your search or reset city/stage filters to see all ranked startups.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-6 items-start">
          {/* Left Ranked Founder List */}
          <div className="space-y-3">
            {filtered.map((match) => {
              const selected = activeMatch?.founder.id === match.founder.id;
              return (
                <button
                  key={match.founder.id}
                  type="button"
                  onClick={() => setSelectedFounderId(match.founder.id)}
                  className={`w-full text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer ${
                    selected
                      ? "bg-[#fdfbf7] border-[#c65d3b] shadow-[0_14px_32px_-18px_rgba(198,93,59,0.45)]"
                      : "bg-[#fdfbf7]/80 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-medium text-[#1e2421]">
                          {match.founder.name}
                        </span>
                        <span className="text-[12.5px] text-[#7b857e]">
                          {match.founder.role} · {match.startup.name}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#4e5852] line-clamp-1 mt-1">
                        {match.matchedNeeds[0]?.title ?? match.startup.one_liner}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="inline-block rounded-full bg-[#132b2c] text-[#f8f4ec] font-mono-hud text-[11.5px] px-2.5 py-1">
                        {match.totalScore}/100
                      </span>
                    </div>
                  </div>

                  {/* Mini 60/40 Fit Meter */}
                  <div className="mt-3 flex items-center gap-3 text-[11px] font-mono-hud text-[#7b857e]">
                    <span>NEED {match.needFitScore}/60</span>
                    <span>·</span>
                    <span>WARMTH {match.warmthScore}/40</span>
                    <span className="ml-auto text-[#1f5e5b]">{match.startup.city}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Sticky Quick Dossier Inspector */}
          {activeMatch && (
            <div className="lg:sticky lg:top-[96px] koda-ivory-surface rounded-2xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1e2421]/[0.1]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                    <span>{activeMatch.startup.name}</span>
                    <span>·</span>
                    <span>{activeMatch.startup.stage}</span>
                    {activeMatch.startup.ats_source && (
                      <span className="rounded bg-[#dce5d8] text-[#132b2c] px-1.5 py-0.5">
                        {activeMatch.startup.ats_source.provider}
                      </span>
                    )}
                  </div>
                  <h2 className="text-[24px] font-light tracking-[-0.025em] text-[#1e2421]">
                    {activeMatch.founder.name}
                  </h2>
                  <p className="text-[13px] text-[#4e5852]">
                    {activeMatch.founder.role} · {activeMatch.startup.city} ·{" "}
                    {activeMatch.startup.sector}
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-[30px] font-light tabular-nums text-[#c65d3b]">
                    {activeMatch.totalScore}
                    <span className="text-[14px] text-[#7b857e]">/100</span>
                  </div>
                  <div className="font-mono-hud text-[10px] text-[#1f5e5b]">COMPATIBILITY</div>
                </div>
              </div>

              {/* Transparent Scoring Axes */}
              <div className="space-y-3">
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                  WHY RANKED HERE (TRANSPARENT 60 / 40)
                </div>
                <div className="space-y-2.5">
                  {activeMatch.reasons.map((reason) => (
                    <div
                      key={reason.label}
                      className="rounded-xl border border-[#1e2421]/[0.09] bg-[#f8f4ec] p-3"
                    >
                      <div className="flex items-center justify-between text-[12.5px] font-medium text-[#1e2421]">
                        <span>{reason.label}</span>
                        <span className="font-mono-hud text-[#c65d3b]">
                          {reason.points}/{reason.maxPoints} pts
                        </span>
                      </div>
                      <p className="text-[12px] text-[#4e5852] mt-1">{reason.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pattern & Read-Only MX Verification */}
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/35 p-3.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="inline-flex items-center gap-2 text-[#132b2c] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
                  <span>{activeMatch.founder.inferred_email_pattern}</span>
                </div>
                <span className="font-mono-hud text-[10.5px] text-[#1f5e5b]">
                  {activeMatch.founder.mx_provider} · SPF {activeMatch.founder.has_spf ? "✓" : "—"} ·
                  DMARC {activeMatch.founder.has_dmarc ? "✓" : "—"}
                </span>
              </div>

              {/* Public Hook & Active Need */}
              <div className="space-y-2 text-[13px] text-[#4e5852]">
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
                  RECENT FOUNDER HOOK
                </div>
                <p className="leading-relaxed text-[#1e2421]">{activeMatch.founder.public_hook}</p>
                <a
                  href={activeMatch.founder.public_hook_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] text-[#1f5e5b] hover:underline"
                >
                  <span>Verify public source</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={`/app/compose?founder=${activeMatch.founder.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] transition-colors"
                >
                  <PenLine className="w-4 h-4" />
                  <span>Draft Grounded Email</span>
                </Link>
                <Link
                  href={`/app/dossier/${activeMatch.founder.id}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] hover:border-[#132b2c] px-4 py-2.5 text-[13px] font-medium text-[#1e2421] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1f5e5b]" />
                  <span>Full Dossier</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
