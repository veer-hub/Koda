"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { LOADER_CYCLE_MS, SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { FounderAvatar, extractFounderProfileLink } from "@/components/workspace/FounderAvatar";
import { PipelineStageTheater } from "@/components/workspace/PipelineStageTheater";
import { useKoda } from "@/context/KodaContext";

const STAGE_CYCLE_MS = [
  LOADER_CYCLE_MS.researchScanner,
  LOADER_CYCLE_MS.organicMorph,
  LOADER_CYCLE_MS.founderOrbit,
  LOADER_CYCLE_MS.connectionBuilder,
  LOADER_CYCLE_MS.discoveryPath,
  LOADER_CYCLE_MS.sculpturalSpinnerLg,
  LOADER_CYCLE_MS.unfoldingLetter,
] as const;
import { buildBaselineEmailReport, buildVerificationDimensions } from "@/lib/email-discovery";
import { classifyHiringSignal } from "@/lib/hiring-signals";
import { assessCatalogCoverage } from "@/lib/matcher";
import type {
  City,
  EmailDiscoveryReport,
  EmailVerificationStatus,
  Stage,
} from "@/types/domain";

const CITY_FILTERS: Array<"All" | City> = ["All", "Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];
const STAGE_FILTERS: Array<"All" | Stage> = ["All", "Pre-Seed", "Seed", "Series A", "Series B+"];

const STATUS_BADGE_CLASS: Record<EmailVerificationStatus, string> = {
  PUBLISHED: "bg-[#dce5d8] text-[#132b2c] border-[#1f5e5b]/35",
  PROVIDER_VERIFIED: "bg-[#dce5d8] text-[#132b2c] border-[#1f5e5b]/35",
  SMTP_ACCEPTED: "bg-[#efe9dc] text-[#1e2421] border-[#1f5e5b]/25",
  DOMAIN_VALID: "bg-[#efe9dc] text-[#1e2421] border-[#c65d3b]/30",
  INFERRED: "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.16]",
  UNKNOWN: "bg-[#f8f4ec] text-[#7b857e] border-[#1e2421]/[0.16]",
  INVALID: "bg-[#c65d3b]/15 text-[#9c3f21] border-[#c65d3b]/40",
  REJECTED: "bg-[#c65d3b]/20 text-[#9c3f21] border-[#c65d3b]/50",
};

export default function DiscoverPage() {
  const {
    hasEvaluatedPipeline,
    isRunningPipeline,
    isSyncingSignals,
    pipelineError,
    verifyError,
    runDiscoveryPipeline,
    syncLiveSignals,
    trackCustomStartup,
    startups,
    rankedMatches,
    selectedFounderId,
    setSelectedFounderId,
    emailReports,
    isVerifyingEmails,
    verifyFounderEmail,
    verifyTopSample,
    setEmailReviewerDecision,
    candidate,
  } = useKoda();

  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<"All" | City>("All");
  const [stageFilter, setStageFilter] = useState<"All" | Stage>("All");
  const [liveAtsOnly, setLiveAtsOnly] = useState(false);
  const [suitableOnly, setSuitableOnly] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<"email" | "overview">("email");
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customDomain, setCustomDomain] = useState("");
  const [customSector, setCustomSector] = useState("");
  const [customFounder, setCustomFounder] = useState("");
  const [customCity, setCustomCity] = useState<City>("Bengaluru");

  interface TheaterRunState {
    mode: "pipeline" | "verify" | "sync";
    startStage: number;
    endStage: number;
    activeStage: number;
    completedCount: number;
    isComplete: boolean;
  }

  const [theaterRun, setTheaterRun] = useState<TheaterRunState | null>(() => {
    if (isRunningPipeline) {
      return { mode: "pipeline", startStage: 0, endStage: 6, activeStage: 0, completedCount: 0, isComplete: false };
    }
    if (isVerifyingEmails) {
      return { mode: "verify", startStage: 3, endStage: 6, activeStage: 3, completedCount: 3, isComplete: false };
    }
    if (isSyncingSignals) {
      return { mode: "sync", startStage: 0, endStage: 2, activeStage: 0, completedCount: 0, isComplete: false };
    }
    if (
      hasEvaluatedPipeline &&
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      window.sessionStorage.getItem("koda_discover_stage_intro_v1") !== "1"
    ) {
      window.sessionStorage.setItem("koda_discover_stage_intro_v1", "1");
      return { mode: "pipeline", startStage: 0, endStage: 6, activeStage: 0, completedCount: 0, isComplete: false };
    }
    return null;
  });

  const backendBusyRef = useRef(false);
  useEffect(() => {
    if (!theaterRun) {
      backendBusyRef.current = isRunningPipeline || isVerifyingEmails || isSyncingSignals;
      return;
    }
    if (theaterRun.mode === "pipeline") backendBusyRef.current = isRunningPipeline;
    else if (theaterRun.mode === "verify") backendBusyRef.current = isVerifyingEmails;
    else backendBusyRef.current = isSyncingSignals;
  }, [theaterRun, isRunningPipeline, isVerifyingEmails, isSyncingSignals]);

  useEffect(() => {
    if (isRunningPipeline) {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("koda_discover_stage_intro_v1", "1");
      }
      setTheaterRun((prev) =>
        prev?.mode === "pipeline" && !prev.isComplete
          ? prev
          : { mode: "pipeline", startStage: 0, endStage: 6, activeStage: 0, completedCount: 0, isComplete: false }
      );
      return;
    }
    if (isVerifyingEmails) {
      setTheaterRun((prev) =>
        prev && (prev.mode === "pipeline" || prev.mode === "verify") && !prev.isComplete
          ? prev
          : { mode: "verify", startStage: 3, endStage: 6, activeStage: 3, completedCount: 3, isComplete: false }
      );
      return;
    }
    if (isSyncingSignals) {
      setTheaterRun((prev) =>
        prev && !prev.isComplete
          ? prev
          : { mode: "sync", startStage: 0, endStage: 2, activeStage: 0, completedCount: 0, isComplete: false }
      );
      return;
    }
    if (
      hasEvaluatedPipeline &&
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      window.sessionStorage.getItem("koda_discover_stage_intro_v1") !== "1"
    ) {
      window.sessionStorage.setItem("koda_discover_stage_intro_v1", "1");
      setTheaterRun((prev) =>
        prev ?? { mode: "pipeline", startStage: 0, endStage: 6, activeStage: 0, completedCount: 0, isComplete: false }
      );
    }
  }, [hasEvaluatedPipeline, isRunningPipeline, isVerifyingEmails, isSyncingSignals]);

  const stageElapsedRef = useRef(false);
  const theaterActive = Boolean(theaterRun && !theaterRun.isComplete);
  const currentStageIndex = theaterRun?.activeStage ?? 0;

  useEffect(() => {
    if (!theaterActive) return;
    stageElapsedRef.current = false;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const durationMs = reducedMotion ? 120 : STAGE_CYCLE_MS[currentStageIndex];

    const timer = window.setTimeout(() => {
      stageElapsedRef.current = true;
      const busy = backendBusyRef.current;

      setTheaterRun((prev) => {
        if (!prev || prev.isComplete) return prev;
        if (prev.activeStage < prev.endStage) {
          const nextStage = prev.activeStage + 1;
          return {
            ...prev,
            activeStage: nextStage,
            completedCount: Math.max(prev.completedCount, nextStage),
          };
        }
        if (busy) {
          return prev;
        }
        return {
          ...prev,
          completedCount: 7,
          isComplete: true,
        };
      });
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [theaterActive, currentStageIndex]);

  useEffect(() => {
    if (!theaterRun || theaterRun.isComplete) return;
    const stillBusy =
      theaterRun.mode === "pipeline"
        ? isRunningPipeline
        : theaterRun.mode === "verify"
          ? isVerifyingEmails
          : isSyncingSignals;
    if (!stillBusy && stageElapsedRef.current && theaterRun.activeStage >= theaterRun.endStage) {
      setTheaterRun((prev) => (prev ? { ...prev, completedCount: 7, isComplete: true } : prev));
    }
  }, [theaterRun, isRunningPipeline, isVerifyingEmails, isSyncingSignals]);

  useEffect(() => {
    if (!theaterRun?.isComplete) return;
    const hideTimer = window.setTimeout(() => {
      setTheaterRun(null);
    }, 550);
    return () => window.clearTimeout(hideTimer);
  }, [theaterRun?.isComplete]);

  const coverage = useMemo(
    () => assessCatalogCoverage(candidate, rankedMatches),
    [candidate, rankedMatches]
  );

  const handleTrackCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customDomain.trim() || !customFounder.trim()) {
      toast.error("Enter startup name, official domain, and founder name.");
      return;
    }
    const ok = await trackCustomStartup({
      name: customName.trim(),
      domain: customDomain.trim(),
      city: customCity,
      sector: customSector.trim() || coverage.candidateTrack,
      founderName: customFounder.trim(),
    });
    if (ok) {
      setCustomName("");
      setCustomDomain("");
      setCustomSector("");
      setCustomFounder("");
      setShowCustomForm(false);
      setSuitableOnly(false);
    }
  };

  const suitableMatches = useMemo(
    () => rankedMatches.filter((m) => m.hasSuitableOpening),
    [rankedMatches]
  );

  const filteredOutCount = rankedMatches.length - suitableMatches.length;
  const suitableStartupsCount = useMemo(
    () => new Set(suitableMatches.map((m) => m.startup.id)).size,
    [suitableMatches]
  );

  const liveVerifiedCount = useMemo(
    () => Object.values(emailReports).filter((r) => r.is_live_checked).length,
    [emailReports]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rankedMatches.filter((m) => {
      if (suitableOnly && !m.hasSuitableOpening) return false;
      if (cityFilter !== "All" && m.startup.city !== cityFilter) return false;
      if (stageFilter !== "All" && m.startup.stage !== stageFilter) return false;
      if (liveAtsOnly && !m.startup.ats_source) return false;
      if (!q) return true;
      return (
        m.founder.name.toLowerCase().includes(q) ||
        m.startup.name.toLowerCase().includes(q) ||
        m.startup.sector.toLowerCase().includes(q) ||
        (m.whyRelevant || "").toLowerCase().includes(q) ||
        m.matchedSkills.some((s) => s.toLowerCase().includes(q)) ||
        m.startup.active_needs.some((n) => n.title.toLowerCase().includes(q))
      );
    });
  }, [rankedMatches, query, cityFilter, stageFilter, liveAtsOnly, suitableOnly]);

  const activeMatch = useMemo(
    () => filtered.find((m) => m.founder.id === selectedFounderId) ?? filtered[0] ?? null,
    [filtered, selectedFounderId]
  );

  const inspectorRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    inspectorRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeMatch?.founder.id]);

  const activeReport: EmailDiscoveryReport | null = useMemo(() => {
    if (!activeMatch) return null;
    return emailReports[activeMatch.founder.id] ?? buildBaselineEmailReport(activeMatch);
  }, [activeMatch, emailReports]);

  if (!hasEvaluatedPipeline && !isRunningPipeline && !theaterRun) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 text-center space-y-5 max-w-2xl mx-auto my-8">
        <div className="mx-auto h-12 w-12 rounded-full bg-[#efe9dc] flex items-center justify-center text-[#c65d3b]">
          <FileText className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            RESUME-FIRST DISCOVERY PIPELINE
          </span>
          <h2 className="text-[24px] font-light text-[#1e2421]">
            Upload your CV before discovering startups and founders
          </h2>
          <p className="text-[13.5px] text-[#4e5852] leading-relaxed">
            KODA extracts your skills, education, past teams, and project proof first—then evaluates
            India&apos;s startup pool for roles and technical domains that genuinely fit your
            background.
          </p>
        </div>
        <Link
          href="/app/onboarding"
          className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-6 py-3 text-[13px] font-medium text-[#fdfbf7] transition-colors"
        >
          <span>Upload CV &amp; Run Pipeline</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const pipelineStages = [
    {
      num: "01",
      title: "Startup Pool",
      metric: `${startups.length} startups`,
      sub: "Curated Indian startups",
    },
    {
      num: "02",
      title: "Suitable Openings",
      metric: `${suitableStartupsCount} matched`,
      sub: suitableOnly ? `${filteredOutCount} skipped` : "Filter paused",
    },
    {
      num: "03",
      title: "Founder ID",
      metric: `${filtered.length} founders`,
      sub: "Public sites & hooks",
    },
    {
      num: "04",
      title: "Email Discovery",
      metric: activeReport ? activeReport.primary_pattern.split("@")[0] : "Patterns",
      sub: "Public pages & patterns",
    },
    {
      num: "05",
      title: "Verification",
      metric: activeReport?.verification_status ?? "INFERRED",
      sub: "Syntax, MX & disposable",
    },
    {
      num: "06",
      title: "Evidence Record",
      metric: `${liveVerifiedCount} live checked`,
      sub: "Source + reviewer gate",
    },
    {
      num: "07",
      title: "Outreach Review",
      metric: "Grounded draft",
      sub: "Review before send",
    },
  ];

  return (
    <div className="space-y-6">
      {(pipelineError || verifyError) && (
        <div className="rounded-2xl border border-[#c65d3b]/40 bg-[#c65d3b]/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#9c3f21]">
          <span>
            <strong>Operation error:</strong> {pipelineError || verifyError}
          </span>
          <div className="flex items-center gap-2">
            {pipelineError && (
              <button
                type="button"
                onClick={() => void runDiscoveryPipeline()}
                className="rounded-full bg-[#c65d3b] px-3.5 py-1 text-[11.5px] font-medium text-[#fdfbf7] cursor-pointer"
              >
                Retry Pipeline
              </button>
            )}
            {verifyError && activeMatch && (
              <button
                type="button"
                onClick={() => void verifyFounderEmail(activeMatch)}
                className="rounded-full bg-[#132b2c] px-3.5 py-1 text-[11.5px] font-medium text-[#f8f4ec] cursor-pointer"
              >
                Retry Verification
              </button>
            )}
          </div>
        </div>
      )}

      {/* Visible 7-Stage Pipeline Strip */}
      <div className="koda-ivory-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#c65d3b]">
              7-STAGE FOUNDER DISCOVERY &amp; VERIFICATION PIPELINE
            </div>
            <h2 className="text-[19px] font-medium text-[#1e2421] mt-0.5">
              Ranked by domain alignment &amp; audited with explicit email verification statuses
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void runDiscoveryPipeline()}
              disabled={isRunningPipeline || isVerifyingEmails}
              className="inline-flex items-center gap-2 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] cursor-pointer disabled:opacity-60 transition-colors"
            >
              {isRunningPipeline ? (
                <SculpturalSpinner size="sm" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#c65d3b]" />
              )}
              <span>{isRunningPipeline ? "Running Pipeline..." : "Re-run Pipeline"}</span>
            </button>

            <button
              type="button"
              onClick={() => void verifyTopSample(filtered.slice(0, 5))}
              disabled={isVerifyingEmails || isRunningPipeline || filtered.length === 0}
              className="inline-flex items-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-70 transition-colors"
            >
              {isVerifyingEmails ? (
                <SculpturalSpinner size="sm" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#e79d83]" />
              )}
              <span>
                {isVerifyingEmails ? "Auditing Top 5 Live..." : "Verify Top 5 Sample Live"}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {pipelineStages.map((st, idx) => {
            const stageDone = theaterRun
              ? idx < theaterRun.completedCount || (theaterRun.isComplete && idx <= theaterRun.endStage)
              : hasEvaluatedPipeline;
            const stageActive = Boolean(
              theaterRun && !theaterRun.isComplete && idx === theaterRun.activeStage
            );

            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setInspectorTab(idx <= 2 ? "overview" : "email")}
                className={`text-left rounded-xl border p-3 flex flex-col justify-between transition-all cursor-pointer ${
                  stageActive
                    ? "border-[#c65d3b]/60 bg-[#fdfbf7] shadow-sm"
                    : stageDone
                      ? "border-[#1f5e5b]/30 bg-[#f8f4ec] hover:border-[#1f5e5b]/55"
                      : "border-[#1e2421]/[0.1] bg-[#f8f4ec] hover:border-[#1f5e5b]/45"
                }`}
              >
                <div className="space-y-1">
                  <div className="font-mono-hud text-[10px] text-[#c65d3b]">STAGE {st.num}</div>
                  <div className="text-[12.5px] font-medium text-[#1e2421] leading-tight">
                    {st.title}
                  </div>
                  <div className="font-mono-hud text-[10.5px] text-[#1f5e5b] truncate">
                    {stageActive ? "Running..." : st.metric}
                  </div>
                  <div className="text-[10.5px] text-[#7b857e] line-clamp-1">{st.sub}</div>
                </div>

                {/* Per-Stage Horizontal Progress + Checkmark at Right */}
                <div className="mt-2.5 flex items-center gap-1.5 pt-1">
                  <div className="h-1 flex-1 rounded-full bg-[#1e2421]/[0.08] overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${
                        stageActive ? "bg-[#c65d3b]" : "bg-[#1f5e5b]"
                      }`}
                      initial={false}
                      animate={{ width: stageDone ? "100%" : stageActive ? "65%" : "0%" }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                  <span
                    className={`h-3.5 w-3.5 shrink-0 rounded-full flex items-center justify-center border transition-colors ${
                      stageDone
                        ? "bg-[#1f5e5b] border-[#1f5e5b] text-[#f8f4ec]"
                        : stageActive
                          ? "border-[#c65d3b]/55 bg-[#fdfbf7]"
                          : "border-[#1e2421]/[0.16] bg-transparent"
                    }`}
                  >
                    {stageDone ? (
                      <Check className="w-2.5 h-2.5" />
                    ) : stageActive ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#c65d3b] animate-pulse" />
                    ) : null}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Full-Width Horizontal Progress Bar + Check at Right */}
        {(() => {
          const overallCompleted = theaterRun
            ? theaterRun.isComplete
              ? 7
              : theaterRun.completedCount
            : hasEvaluatedPipeline
              ? 7
              : 0;
          const overallDone = theaterRun ? theaterRun.isComplete : hasEvaluatedPipeline;
          const overallPct = overallDone
            ? 100
            : theaterRun
              ? Math.min(96, Math.round(((theaterRun.completedCount + 0.35) / 7) * 100))
              : 0;

          return (
            <div className="flex items-center gap-3 pt-1">
              <div className="h-1.5 flex-1 rounded-full bg-[#1e2421]/[0.08] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#c65d3b] via-[#1f5e5b] to-[#1f5e5b]"
                  initial={false}
                  animate={{ width: `${overallPct}%` }}
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <div className="inline-flex items-center gap-1.5 shrink-0 font-mono-hud text-[10.5px] text-[#132b2c]">
                <span>{overallCompleted}/7</span>
                <span
                  className={`h-5 w-5 rounded-full flex items-center justify-center border transition-colors ${
                    overallDone
                      ? "bg-[#1f5e5b] border-[#1f5e5b] text-[#f8f4ec]"
                      : "bg-[#f8f4ec] border-[#1e2421]/[0.16] text-[#7b857e]"
                  }`}
                >
                  {overallDone ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <SculpturalSpinner size="sm" />
                  )}
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {theaterRun ? (
        <PipelineStageTheater
          activeStageIndex={theaterRun.activeStage}
          completedCount={theaterRun.completedCount}
          isComplete={theaterRun.isComplete}
          canSkip={!isRunningPipeline && !isVerifyingEmails && !isSyncingSignals}
          onSkip={() => setTheaterRun(null)}
          runTitle={
            theaterRun.mode === "pipeline"
              ? "7-Stage Founder Discovery & Verification"
              : theaterRun.mode === "verify"
                ? "Live Email Discovery & DNS/MX Audit"
                : "Live Startup Signal & Hiring Sync"
          }
        />
      ) : (
        <>
          {coverage.hasCoverageGap && (
            <div className="koda-ivory-surface rounded-2xl p-5 border border-[#c65d3b]/35 bg-[#c65d3b]/[0.05] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="inline-flex items-center gap-1.5 font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      CATALOG COVERAGE NOTICE · DETECTED TRACK: {coverage.candidateTrack}
                    </span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#1e2421]">
                    {coverage.reason}{" "}
                    <span className="text-[#4e5852]">
                      KODA keeps scores strictly grounded in verifiable role &amp; skill overlap rather
                      than inflating mismatched scores.
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void syncLiveSignals()}
                    disabled={isSyncingSignals}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#1f5e5b]/35 bg-[#fdfbf7] hover:border-[#1f5e5b] px-3.5 py-1.5 text-[12px] font-medium text-[#132b2c] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#1f5e5b] ${isSyncingSignals ? "animate-spin" : ""}`} />
                    <span>{isSyncingSignals ? "Syncing..." : "Sync Multi-Track ATS Roles"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCustomForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-3.5 py-1.5 text-[12px] font-medium text-[#fdfbf7] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Track Startup in Your Domain</span>
                  </button>

                  {suitableOnly && (
                    <button
                      type="button"
                      onClick={() => setSuitableOnly(false)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#132b2c] px-3.5 py-1.5 text-[12px] font-medium text-[#1e2421] cursor-pointer"
                    >
                      <span>View All as Category C Pitches</span>
                    </button>
                  )}
                </div>
              </div>

              {showCustomForm && (
                <form
                  onSubmit={(e) => void handleTrackCustom(e)}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-3 border-t border-[#1e2421]/[0.1]"
                >
                  <input
                    type="text"
                    placeholder="Company name"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-2 text-[12.5px]"
                  />
                  <input
                    type="text"
                    placeholder="Domain (e.g. acme.in)"
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-2 text-[12.5px]"
                  />
                  <input
                    type="text"
                    placeholder={`Sector (e.g. ${coverage.candidateTrack})`}
                    value={customSector}
                    onChange={(e) => setCustomSector(e.target.value)}
                    className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-2 text-[12.5px]"
                  />
                  <input
                    type="text"
                    placeholder="Founder name"
                    value={customFounder}
                    onChange={(e) => setCustomFounder(e.target.value)}
                    className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-2 text-[12.5px]"
                  />
                  <select
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value as City)}
                    className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-2 text-[12.5px]"
                  >
                    {CITY_FILTERS.filter((c): c is City => c !== "All").map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={isSyncingSignals}
                    className="rounded-xl bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-60"
                  >
                    {isSyncingSignals ? "Adding..." : "Verify & Add"}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Filters */}
      <div className="koda-ivory-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search founder, startup, domain cluster, or skill..."
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-4 py-2 text-[13.5px] focus:outline-none focus:border-[#1f5e5b]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSuitableOnly((p) => !p)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                suitableOnly
                  ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                  : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
              }`}
            >
              <span>Stage 2: Suitable Openings Only</span>
              {filteredOutCount > 0 && <span className="opacity-85">({filteredOutCount} skipped)</span>}
            </button>

            <button
              type="button"
              onClick={() => setLiveAtsOnly((p) => !p)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                liveAtsOnly
                  ? "bg-[#1f5e5b] text-[#f8f4ec] border-[#1f5e5b]"
                  : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
              }`}
            >
              Live ATS Only
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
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

          <span className="font-mono-hud text-[11px] text-[#7b857e]">
            {filtered.length} QUALIFIED FOUNDERS · PROFILE: {candidate.skills.slice(0, 4).join(", ")}
          </span>
        </div>
      </div>

      {/* Master-Detail Split */}
      {filtered.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-12 text-center space-y-3">
          <div className="text-[16px] font-medium text-[#1e2421]">
            No matches satisfy the active Stage 2 filters
          </div>
          <p className="text-[13px] text-[#4e5852] max-w-md mx-auto">
            Toggle off <strong>Suitable Openings Only</strong> or broaden your search/city filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6 items-start">
          {/* Left Ranked Queue */}
          <div className="space-y-3 lg:pr-2 koda-split-pane koda-scroll">
            {filtered.map((match) => {
              const selected = activeMatch?.founder.id === match.founder.id;
              const rep = emailReports[match.founder.id] ?? buildBaselineEmailReport(match);
              return (
                <button
                  key={match.founder.id}
                  type="button"
                  onClick={() => setSelectedFounderId(match.founder.id)}
                  className={`w-full text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer ${
                    selected
                      ? "bg-[#fdfbf7] border-[#c65d3b] shadow-[0_14px_32px_-18px_rgba(198,93,59,0.45)]"
                      : "bg-[#fdfbf7]/85 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <FounderAvatar
                        founderName={match.founder.name}
                        publicHookUrl={match.founder.public_hook_url}
                        avatarUrl={match.founder.avatar_url}
                        startupName={match.startup.name}
                        startupDomain={match.startup.domain}
                        startupLogoUrl={match.startup.logo_url}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-medium text-[#1e2421]">
                            {match.founder.name}
                          </span>
                          <span className="text-[12.5px] text-[#7b857e]">
                            {match.founder.role} · {match.startup.name}
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#4e5852] line-clamp-2 mt-1">
                          {match.whyRelevant}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span className="inline-block rounded-full bg-[#132b2c] text-[#f8f4ec] font-mono-hud text-[11px] px-2.5 py-0.5">
                        {match.totalScore}/100
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono-hud text-[10px] ${STATUS_BADGE_CLASS[rep.verification_status]}`}
                      >
                        {rep.verification_status}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-mono-hud text-[#7b857e]">
                    <span>{rep.record.email_address}</span>
                    {match.matchedDomainClusters && match.matchedDomainClusters.length > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-[#c65d3b]">{match.matchedDomainClusters[0]}</span>
                      </>
                    )}
                    <span className="ml-auto text-[#1f5e5b]">{match.startup.city}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Sticky Inspector */}
          {activeMatch && activeReport && (
            <div
              ref={inspectorRef}
              className="lg:sticky lg:top-[88px] koda-split-pane koda-scroll koda-ivory-surface rounded-2xl p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1e2421]/[0.1]">
                <div className="flex items-start gap-3.5 min-w-0">
                  <FounderAvatar
                    founderName={activeMatch.founder.name}
                    publicHookUrl={activeMatch.founder.public_hook_url}
                    avatarUrl={activeMatch.founder.avatar_url}
                    startupName={activeMatch.startup.name}
                    startupDomain={activeMatch.startup.domain}
                    startupLogoUrl={activeMatch.startup.logo_url}
                    size="lg"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                      <span>{activeMatch.startup.name}</span>
                      <span>·</span>
                      <span>{activeMatch.startup.domain}</span>
                      <span>·</span>
                      <span>{activeMatch.startup.stage}</span>
                    </div>
                    <h2 className="text-[24px] font-light tracking-[-0.025em] text-[#1e2421]">
                      {activeMatch.founder.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#4e5852]">
                      <span>
                        {activeMatch.founder.role} · {activeMatch.startup.city} ·{" "}
                        {activeMatch.startup.sector}
                      </span>
                      {(() => {
                        const profileLink = extractFounderProfileLink(
                          activeMatch.founder.public_hook_url
                        );
                        if (!profileLink) return null;
                        return (
                          <a
                            href={profileLink.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-[#1f5e5b]/25 bg-[#f8f4ec] hover:border-[#c65d3b]/45 px-2.5 py-0.5 font-mono-hud text-[10.5px] text-[#1f5e5b] transition-colors"
                          >
                            <span>{profileLink.label}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <span
                    className={`inline-block rounded-full border px-3 py-1 font-mono-hud text-[11px] font-medium ${STATUS_BADGE_CLASS[activeReport.verification_status]}`}
                  >
                    {activeReport.verification_status}
                  </span>
                  <div className="font-mono-hud text-[10px] text-[#7b857e]">
                    MATCH SCORE {activeMatch.totalScore}/100
                  </div>
                </div>
              </div>

              {/* Relevant Thesis Box */}
              {activeMatch.whyRelevant && (
                <div className="rounded-xl border border-[#1f5e5b]/20 bg-[#dce5d8]/35 p-3.5 space-y-1.5">
                  <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#1f5e5b]">
                    WHY THIS FOUNDER BELONGS IN YOUR WORLD
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#132b2c]">
                    {activeMatch.whyRelevant}
                  </p>
                </div>
              )}

              {/* Tabs */}
              <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#f8f4ec] p-1 border border-[#1e2421]/[0.1]">
                {(
                  [
                    { id: "email" as const, label: "Email Verification Record (Stages 4–6)" },
                    { id: "overview" as const, label: "Experience, Openings & Fit (Stages 1–3)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInspectorTab(tab.id)}
                    className={`flex-1 min-w-[160px] rounded-lg px-3 py-2 text-[12px] font-medium cursor-pointer transition-colors ${
                      inspectorTab === tab.id
                        ? "bg-[#132b2c] text-[#f8f4ec]"
                        : "text-[#4e5852] hover:text-[#1e2421]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {inspectorTab === "email" ? (
                <div className="space-y-4">
                  {/* Live Check Trigger */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#132b2c] text-[#f8f4ec] p-4">
                    <div className="min-w-0">
                      <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#e79d83]">
                        SAVED VERIFICATION RECORD · {activeReport.verification_status}
                      </div>
                      <div className="text-[16px] font-mono-hud mt-0.5 truncate">
                        {activeReport.record.email_address}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void verifyFounderEmail(activeMatch)}
                      disabled={isVerifyingEmails}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12px] font-medium text-[#fdfbf7] cursor-pointer disabled:opacity-70"
                    >
                      {isVerifyingEmails ? (
                        <SculpturalSpinner size="sm" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {activeReport.is_live_checked ? "Re-check Live" : "Verify Domain & Sources"}
                      </span>
                    </button>
                  </div>

                  {/* 6 Separate Email Verification Dimensions (Strict Honesty Model) */}
                  {(() => {
                    const dims =
                      activeReport.dimensions ??
                      buildVerificationDimensions({
                        domain: activeReport.domain,
                        discoveryMethod: activeReport.discovery_method,
                        verification: activeReport.verification,
                        verificationStatus: activeReport.verification_status,
                        isLiveChecked: activeReport.is_live_checked,
                        sourceUrl: activeReport.record.source_url,
                        reviewerDecision: activeReport.record.reviewer_decision,
                      });
                    return (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 space-y-2.5 text-[12px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#1f5e5b]">
                              6 VERIFICATION DIMENSIONS (SEPARATE CHECKS)
                            </span>
                            <span className="font-mono-hud text-[10px] text-[#7b857e]">
                              Checked: {new Date(activeReport.record.verification_timestamp).toLocaleString()}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">1. Domain DNS Status</div>
                              <div className="font-medium text-[#132b2c] mt-0.5">{dims.domain_dns_status}</div>
                            </div>
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">2. MX Record Status</div>
                              <div className="font-medium text-[#132b2c] mt-0.5">{dims.mx_record_status}</div>
                            </div>
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">3. Pattern Discovery Method</div>
                              <div className="font-medium text-[#132b2c] mt-0.5">{dims.pattern_discovery_method}</div>
                            </div>
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">4. Source of Pattern</div>
                              <div className="font-medium text-[#1e2421] mt-0.5 break-all">{dims.pattern_source}</div>
                            </div>
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">5. Individual Mailbox Status</div>
                              <div className="font-medium text-[#c65d3b] mt-0.5">{dims.individual_mailbox_status}</div>
                            </div>
                            <div className="rounded-lg bg-[#fdfbf7] border border-[#1e2421]/[0.08] p-2.5">
                              <div className="text-[#7b857e] text-[10.5px]">6. Human Review Status</div>
                              <div className="font-medium text-[#132b2c] mt-0.5">{dims.human_review_status}</div>
                            </div>
                          </div>
                          {activeReport.record.source_url && (
                            <div className="pt-1">
                              <a
                                href={activeReport.record.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[#1f5e5b] hover:underline"
                              >
                                <span>Primary Source URL: {activeReport.record.source_url}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-[#c65d3b]/25 bg-[#c65d3b]/[0.06] p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
                          <div className="space-y-1">
                            <div className="font-mono-hud text-[9.5px] uppercase tracking-[0.14em] text-[#1f5e5b]">
                              WHAT WAS CHECKED
                            </div>
                            {dims.what_was_checked.map((item) => (
                              <p key={item} className="text-[#4e5852] leading-snug">
                                ✓ {item}
                              </p>
                            ))}
                          </div>
                          <div className="space-y-1">
                            <div className="font-mono-hud text-[9.5px] uppercase tracking-[0.14em] text-[#c65d3b]">
                              WHAT REMAINS UNKNOWN
                            </div>
                            {dims.what_remains_unknown.map((item) => (
                              <p key={item} className="text-[#4e5852] leading-snug">
                                ? {item}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Verification Signal Checks */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[12px]">
                    <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-2.5">
                      <div className="text-[#7b857e] text-[10.5px]">RFC Syntax</div>
                      <div className="font-medium text-[#132b2c] inline-flex items-center gap-1 mt-0.5">
                        {activeReport.verification.syntax_valid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#1f5e5b]" />
                            <span>Valid</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-[#c65d3b]" />
                            <span>Invalid</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-2.5">
                      <div className="text-[#7b857e] text-[10.5px]">Disposable Check</div>
                      <div className="font-medium text-[#132b2c] mt-0.5">
                        {activeReport.verification.is_disposable ? "Disposable ✗" : "Clean Domain ✓"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-2.5">
                      <div className="text-[#7b857e] text-[10.5px]">DNS MX / Catch-All</div>
                      <div className="font-medium text-[#132b2c] mt-0.5">
                        {activeReport.verification.domain_has_mx ? "MX Present" : "No MX"} ·{" "}
                        {activeReport.verification.catch_all_risk} risk
                      </div>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border p-3 text-[11.5px] leading-relaxed text-[#4e5852] ${
                      activeReport.verification_status === "SMTP_ACCEPTED" ||
                      activeReport.verification_status === "PROVIDER_VERIFIED" ||
                      activeReport.verification_status === "PUBLISHED"
                        ? "border-[#1f5e5b]/30 bg-[#1f5e5b]/[0.07]"
                        : "border-[#c65d3b]/25 bg-[#c65d3b]/[0.07]"
                    }`}
                  >
                    <strong className="text-[#1e2421]">Verification Note:</strong>{" "}
                    {activeReport.verification.smtp_note}
                  </div>

                  {/* Reviewer Controls (Approve / Reject) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="font-mono-hud text-[10.5px] text-[#7b857e]">
                      HUMAN REVIEWER DECISION:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEmailReviewerDecision(activeMatch.founder.id, "approved")}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-medium border cursor-pointer ${
                          activeReport.record.reviewer_decision === "approved"
                            ? "bg-[#1f5e5b] text-[#f8f4ec] border-[#1f5e5b]"
                            : "bg-[#f8f4ec] text-[#132b2c] border-[#1e2421]/[0.16]"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve Record</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmailReviewerDecision(activeMatch.founder.id, "rejected")}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-medium border cursor-pointer ${
                          activeReport.record.reviewer_decision === "rejected"
                            ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                            : "bg-[#f8f4ec] text-[#9c3f21] border-[#c65d3b]/35"
                        }`}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Mark REJECTED</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                      STAGE 2 · HIRING INTELLIGENCE &amp; PRODUCT OPPORTUNITIES
                    </div>
                    {(activeMatch.matchedNeeds.length > 0
                      ? activeMatch.matchedNeeds
                      : activeMatch.startup.active_needs
                    ).map((need) => {
                      const classified = classifyHiringSignal(need, activeMatch.startup);
                      return (
                        <div
                          key={need.id}
                          className="rounded-xl border border-[#1e2421]/[0.09] bg-[#f8f4ec] p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-mono-hud text-[9.5px] uppercase ${
                                classified.category === "verified_open_role"
                                  ? "bg-[#dce5d8] text-[#132b2c]"
                                  : classified.category === "public_hiring_signal"
                                    ? "bg-[#efe9dc] text-[#1f5e5b]"
                                    : "bg-[#f8f4ec] border border-[#c65d3b]/30 text-[#9c3f21]"
                              }`}
                            >
                              {classified.badgeShort} · Status: {classified.status}
                            </span>
                            <span className="font-mono-hud text-[10px] text-[#7b857e]">
                              {classified.location}
                              {classified.employmentType ? ` · ${classified.employmentType}` : ""}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-[13px] font-medium text-[#1e2421]">{need.title}</div>
                              <div className="text-[11.5px] text-[#4e5852] mt-0.5">
                                {classified.sourceDescription}
                              </div>
                              <div className="text-[11px] text-[#7b857e] mt-1">
                                Required: {need.required_skills.join(", ")} · Checked: {classified.lastCheckedAt.slice(0, 10)}
                              </div>
                            </div>
                            <a
                              href={classified.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 text-[11px] text-[#1f5e5b] hover:underline inline-flex items-center gap-1"
                            >
                              <span>Source</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeMatch.missingSkills.length > 0 && (
                    <div className="rounded-xl border border-[#1e2421]/[0.09] bg-[#fdfbf7] p-3 space-y-1.5">
                      <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#9c3f21]">
                        MISSING / UNCONFIRMED SKILLS GAP ({activeMatch.missingSkills.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeMatch.missingSkills.map((sk) => (
                          <span
                            key={sk}
                            className="rounded-full bg-[#c65d3b]/10 border border-[#c65d3b]/25 px-2.5 py-0.5 font-mono-hud text-[10.5px] text-[#9c3f21]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                      STAGE 3 · FOUNDER EXPERIENCE &amp; BACKGROUND
                    </div>
                    <div className="rounded-xl border border-[#1e2421]/[0.09] bg-[#f8f4ec] p-3.5 text-[12.5px] space-y-1.5">
                      <p className="text-[#1e2421]">{activeMatch.founder.public_hook}</p>
                      <div className="text-[#4e5852]">
                        Education: {activeMatch.founder.education.join(", ") || "—"} · Past teams:{" "}
                        {activeMatch.founder.past_companies.join(", ") || "—"}
                      </div>
                      <a
                        href={activeMatch.founder.public_hook_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] text-[#1f5e5b] hover:underline"
                      >
                        <span>Verify founder source</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
                      <span>SCORE BREAKDOWN (DETERMINISTIC 60 / 40)</span>
                      <span>
                        NEED {activeMatch.needFitScore}/60 · CONTEXT {activeMatch.warmthScore}/40 · PROJ REL{" "}
                        {activeMatch.projectRelevanceScore}/15
                      </span>
                    </div>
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
                        <p className="text-[11.5px] text-[#4e5852] mt-0.5">{reason.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Stage 7 Persistent Action Row */}
              <div className="flex flex-wrap gap-3 pt-2 border-t border-[#1e2421]/[0.08]">
                <Link
                  href={`/app/compose?founder=${activeMatch.founder.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] transition-colors"
                >
                  <PenLine className="w-4 h-4" />
                  <span>Stage 7: Personalised Email</span>
                </Link>
                <Link
                  href={`/app/dossier/${activeMatch.founder.id}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] hover:border-[#132b2c] px-4 py-2.5 text-[13px] font-medium text-[#1e2421] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1f5e5b]" />
                  <span>Full Background</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex items-center gap-1.5 font-mono-hud text-[10px] text-[#7b857e]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1f5e5b]" />
                <span>
                  EVIDENCE SAVED · {activeReport.candidates.length} PATTERN CANDIDATES EVALUATED
                </span>
              </div>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}
