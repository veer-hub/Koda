"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { DiscoveryPathLoader, SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { FounderAvatar, extractFounderProfileLink } from "@/components/workspace/FounderAvatar";
import { useKoda } from "@/context/KodaContext";
import { buildBaselineEmailReport, buildVerificationDimensions } from "@/lib/email-discovery";
import { classifyHiringSignal } from "@/lib/hiring-signals";

export default function FounderDossierPage() {
  const params = useParams<{ id: string }>();
  const {
    hasEvaluatedPipeline,
    rankedMatches,
    emailReports,
    isVerifyingEmails,
    verifyFounderEmail,
    setEmailReviewerDecision,
  } = useKoda();

  const match = useMemo(
    () => rankedMatches.find((m) => m.founder.id === params.id),
    [rankedMatches, params.id]
  );

  const report = useMemo(() => {
    if (!match) return null;
    return emailReports[match.founder.id] ?? buildBaselineEmailReport(match);
  }, [match, emailReports]);

  if (!hasEvaluatedPipeline) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 text-center space-y-4 max-w-xl mx-auto">
        <div className="text-[18px] font-medium text-[#1e2421]">
          Evaluate your resume first
        </div>
        <p className="text-[13.5px] text-[#4e5852]">
          Upload your CV or complete your profile so KODA can compute why each founder belongs in
          your world.
        </p>
        <Link
          href="/app/onboarding"
          className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7]"
        >
          <span>Go to Onboarding &amp; CV</span>
        </Link>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 text-center space-y-4">
        <div className="text-[18px] font-medium text-[#1e2421]">Founder profile not found</div>
        <p className="text-[13.5px] text-[#4e5852]">
          The requested founder ID could not be resolved in your evaluated matches.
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
            <span>Open Personalised Composer</span>
          </Link>
        </div>
      </div>

      {/* Identity Hero */}
      <div className="koda-ivory-surface rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 max-w-2xl">
          <FounderAvatar
            founderName={match.founder.name}
            publicHookUrl={match.founder.public_hook_url}
            avatarUrl={match.founder.avatar_url}
            startupName={match.startup.name}
            startupDomain={match.startup.domain}
            startupLogoUrl={match.startup.logo_url}
            size="lg"
            className="mt-1"
          />
          <div className="space-y-2 min-w-0">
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
            <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-[#4e5852]">
              <span>
                {match.founder.role} — {match.startup.one_liner}
              </span>
              {(() => {
                const profileLink = extractFounderProfileLink(match.founder.public_hook_url);
                if (!profileLink) return null;
                return (
                  <a
                    href={profileLink.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#1f5e5b]/30 bg-[#f8f4ec] hover:border-[#c65d3b]/45 px-3 py-0.5 font-mono-hud text-[11px] text-[#1f5e5b] transition-colors"
                  >
                    <span>{profileLink.label}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                );
              })()}
            </div>
            {match.whyRelevant && (
              <p className="text-[13.5px] text-[#132b2c] bg-[#dce5d8]/40 border border-[#1f5e5b]/20 rounded-xl px-3.5 py-2 mt-2">
                <strong>Why relevant:</strong> {match.whyRelevant}
              </p>
            )}
          </div>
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
            <span className="text-right">CONTEXT: {match.warmthScore}/40</span>
          </div>
          {match.missingSkills.length > 0 && (
            <div className="text-[11px] text-[#e79d83] pt-1 border-t border-[#f8f4ec]/[0.08]">
              Missing skills: {match.missingSkills.slice(0, 4).join(", ")}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Openings & Startup Context */}
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
            SUITABLE JOB OPENINGS &amp; STACK
          </div>
          <div className="space-y-3">
            {match.startup.active_needs.map((need) => {
              const classified = classifyHiringSignal(need, match.startup);
              return (
                <div
                  key={need.id}
                  className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="text-[14.5px] font-medium text-[#1e2421]">{need.title}</div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-hud text-[10px] uppercase shrink-0 ${
                        classified.category === "verified_open_role"
                          ? "bg-[#dce5d8] text-[#132b2c]"
                          : classified.category === "public_hiring_signal"
                            ? "bg-[#efe9dc] text-[#1f5e5b]"
                            : "bg-[#c65d3b]/10 text-[#9c3f21]"
                      }`}
                    >
                      {classified.badgeShort} · {classified.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#4e5852]">{classified.sourceDescription}</p>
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7b857e]">
                    <span>
                      {classified.location}
                      {classified.employmentType ? ` · ${classified.employmentType}` : ""} · Checked:{" "}
                      {classified.lastCheckedAt.slice(0, 10)}
                    </span>
                    <a
                      href={classified.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-[#1f5e5b] hover:underline"
                    >
                      <span>Verify source URL</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Founder Experience + Saved Email Verification Record */}
        <div className="space-y-6">
          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              FOUNDER EXPERIENCE &amp; BACKGROUND
            </div>
            <div className="space-y-2.5 text-[13.5px] text-[#4e5852]">
              <div>
                <span className="font-medium text-[#1e2421]">Education: </span>
                {match.founder.education.join(", ") || "Not listed"}
              </div>
              <div>
                <span className="font-medium text-[#1e2421]">Past companies &amp; teams: </span>
                {match.founder.past_companies.join(", ") || "Not listed"}
              </div>
              <div>
                <span className="font-medium text-[#1e2421]">Focus themes: </span>
                {match.founder.themes_and_interests.join(", ") || "Not listed"}
              </div>
              <div>
                <span className="font-medium text-[#1e2421]">Public hook: </span>
                {match.founder.public_hook}
              </div>
              <a
                href={match.founder.public_hook_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12px] text-[#1f5e5b] hover:underline pt-1"
              >
                <span>Open source article / profile</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                EMAIL VERIFICATION RECORD
              </div>
              {report && (
                <button
                  type="button"
                  onClick={() => void verifyFounderEmail(match)}
                  disabled={isVerifyingEmails}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-3 py-1 text-[11px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-70"
                >
                  {isVerifyingEmails ? (
                    <SculpturalSpinner size="sm" />
                  ) : (
                    <RefreshCw className="w-3 h-3" />
                  )}
                  <span>{report.is_live_checked ? "Re-check Live" : "Verify Domain & Sources"}</span>
                </button>
              )}
            </div>

            {isVerifyingEmails && (
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#f8f4ec]/90 p-4">
                <DiscoveryPathLoader
                  label="Auditing founder discovery sources & DNS/MX records..."
                  stages={["Public Pages", "GitHub", "Patterns", "Syntax", "DNS / MX"]}
                />
              </div>
            )}

            {report && (() => {
              const dims =
                report.dimensions ??
                buildVerificationDimensions({
                  domain: report.domain,
                  discoveryMethod: report.discovery_method,
                  verification: report.verification,
                  verificationStatus: report.verification_status,
                  isLiveChecked: report.is_live_checked,
                  sourceUrl: report.record.source_url,
                  reviewerDecision: report.record.reviewer_decision,
                });
              return (
                <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/35 p-4 space-y-3 text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-hud font-medium text-[#132b2c]">
                      <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
                      <span>{report.record.email_address}</span>
                    </span>
                    <span className="font-mono-hud text-[10.5px] font-medium text-[#c65d3b]">
                      {dims.individual_mailbox_status}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px] text-[#4e5852]">
                    <div>DNS: <strong>{dims.domain_dns_status}</strong></div>
                    <div>MX: <strong>{dims.mx_record_status}</strong></div>
                    <div>Pattern: <strong>{dims.pattern_discovery_method}</strong></div>
                    <div>Review: <strong>{dims.human_review_status}</strong></div>
                  </div>
                  <p className="text-[11px] text-[#4e5852]">
                    <strong>Pattern source:</strong> {dims.pattern_source}
                  </p>
                  <p className="text-[11px] text-[#9c3f21]">
                    <strong>Unknown:</strong> {dims.what_remains_unknown[0] || "Human review pending"}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEmailReviewerDecision(match.founder.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#1f5e5b] px-3 py-1 text-[11px] font-medium text-[#f8f4ec] cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailReviewerDecision(match.founder.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-full border border-[#c65d3b]/40 bg-[#fdfbf7] px-3 py-1 text-[11px] font-medium text-[#9c3f21] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      <span>Reject</span>
                    </button>
                    <Link
                      href={`/app/compose?founder=${match.founder.id}`}
                      className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-medium text-[#c65d3b] hover:underline"
                    >
                      <span>Draft Email</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
