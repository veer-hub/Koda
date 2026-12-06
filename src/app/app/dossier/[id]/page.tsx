"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  PenLine,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useKoda } from "@/context/KodaContext";

export default function FounderDossierPage() {
  const params = useParams<{ id: string }>();
  const { rankedMatches } = useKoda();

  const match = useMemo(
    () => rankedMatches.find((m) => m.founder.id === params.id),
    [rankedMatches, params.id]
  );

  if (!match) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 text-center space-y-4">
        <div className="text-[18px] font-medium text-[#1e2421]">Founder dossier not found</div>
        <p className="text-[13.5px] text-[#4e5852]">
          The requested founder ID could not be resolved in the active index.
        </p>
        <Link
          href="/app/discover"
          className="inline-flex items-center gap-2 rounded-full bg-[#132b2c] px-5 py-2.5 text-[13px] text-[#f8f4ec]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Founder Discovery</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/app/discover"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4e5852] hover:text-[#1e2421]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Ranked Matches</span>
        </Link>

        <div className="flex items-center gap-2.5">
          <Link
            href={`/app/compose?founder=${match.founder.id}&angle=product_audit`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] hover:border-[#1f5e5b]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#1f5e5b]" />
            <span>Draft Product Audit</span>
          </Link>
          <Link
            href={`/app/compose?founder=${match.founder.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12.5px] font-medium text-[#fdfbf7]"
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>Open AI Composer</span>
          </Link>
        </div>
      </div>

      {/* Top Identity Hero Card */}
      <div className="koda-ivory-surface rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 font-mono-hud text-[11px] uppercase tracking-[0.18em] text-[#c65d3b]">
            <span>{match.startup.name}</span>
            <span>·</span>
            <span>{match.startup.domain}</span>
            <span>·</span>
            <span>{match.startup.stage}</span>
            <span>·</span>
            <span>{match.startup.city}</span>
          </div>
          <h2 className="text-[30px] sm:text-[38px] font-light tracking-[-0.03em] text-[#1e2421]">
            {match.founder.name}
          </h2>
          <p className="text-[14.5px] text-[#4e5852]">
            {match.founder.role} — {match.startup.one_liner}
          </p>
        </div>

        <div className="rounded-2xl bg-[#132b2c] text-[#f8f4ec] p-5 min-w-[230px] space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#e79d83]">
              FIT SCORE
            </span>
            <span className="text-[32px] font-light tabular-nums">{match.totalScore}/100</span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#f8f4ec]/[0.12] font-mono-hud text-[11px] text-[#cbd7cf]">
            <span>NEED: {match.needFitScore}/60</span>
            <span className="text-right">WARM: {match.warmthScore}/40</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Requisitions & Hiring Needs */}
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
            ACTIVE HIRING REQUISITIONS &amp; STACK
          </div>
          <div className="space-y-3">
            {match.startup.active_needs.map((need) => (
              <div
                key={need.id}
                className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[14.5px] font-medium text-[#1e2421]">{need.title}</div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono-hud text-[10px] uppercase shrink-0 ${
                      need.is_live_ats
                        ? "bg-[#dce5d8] text-[#132b2c]"
                        : "bg-[#efe9dc] text-[#4e5852]"
                    }`}
                  >
                    {need.is_live_ats ? "LIVE ATS" : need.urgency}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {need.required_skills.map((sk) => (
                    <span
                      key={sk}
                      className="font-mono-hud text-[10.5px] px-2 py-0.5 rounded bg-[#fdfbf7] border border-[#1e2421]/[0.1] text-[#4e5852]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
                <a
                  href={need.evidence_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] text-[#1f5e5b] hover:underline"
                >
                  <span>Source board / evidence</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* Product Audit Hooks & Recent Triggers */}
        <div className="space-y-6">
          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              ACTIONABLE PRODUCT AUDIT HOOKS
            </div>
            <div className="space-y-2.5">
              {match.startup.product_audit_hooks.map((hook, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-3.5 flex items-start justify-between gap-3"
                >
                  <p className="text-[13px] leading-relaxed text-[#1e2421]">{hook}</p>
                  <Link
                    href={`/app/compose?founder=${match.founder.id}&angle=product_audit`}
                    className="shrink-0 inline-flex items-center gap-1 text-[12px] font-medium text-[#c65d3b] hover:underline"
                  >
                    <span>Use</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
              FOUNDER CONTEXT &amp; DELIVERABILITY
            </div>

            <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/35 p-3.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#132b2c]">
                <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
                <span>{match.founder.inferred_email_pattern}</span>
              </span>
              <span className="font-mono-hud text-[10.5px] text-[#1f5e5b]">
                {match.founder.mx_provider} · SPF {match.founder.has_spf ? "PASS" : "—"} · DMARC{" "}
                {match.founder.has_dmarc ? "PASS" : "—"}
              </span>
            </div>

            <div className="space-y-2 text-[13px] text-[#4e5852]">
              <div>
                <span className="font-medium text-[#1e2421]">Education: </span>
                {match.founder.education.join(", ") || "Not listed"}
              </div>
              <div>
                <span className="font-medium text-[#1e2421]">Past teams: </span>
                {match.founder.past_companies.join(", ") || "Not listed"}
              </div>
              <div>
                <span className="font-medium text-[#1e2421]">Public hook: </span>
                {match.founder.public_hook}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
