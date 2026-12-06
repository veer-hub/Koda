"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  ConnectionBuilderLoader,
  DiscoveryPathLoader,
  FounderOrbitLoader,
  OrganicMorphLoader,
  ResearchScannerLoader,
  SculpturalSpinner,
  UnfoldingLetterLoader,
} from "@/components/motion/KodaLoaders";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const STAGE_META = [
  { num: "01", title: "Startup Pool" },
  { num: "02", title: "Suitable Openings" },
  { num: "03", title: "Founder ID" },
  { num: "04", title: "Email Discovery" },
  { num: "05", title: "Verification" },
  { num: "06", title: "Evidence Record" },
  { num: "07", title: "Outreach Review" },
] as const;

export interface PipelineStageTheaterProps {
  activeStageIndex: number;
  completedCount: number;
  isComplete: boolean;
  runTitle: string;
  canSkip?: boolean;
  onSkip?: () => void;
}

export function PipelineStageTheater({
  activeStageIndex,
  completedCount,
  isComplete,
  runTitle,
  canSkip = false,
  onSkip,
}: PipelineStageTheaterProps) {
  const clampedStage = Math.max(0, Math.min(6, activeStageIndex));
  const clampedCompleted = Math.max(0, Math.min(7, completedCount));
  const progressPct = isComplete
    ? 100
    : Math.min(96, Math.round(((clampedCompleted + 0.35) / 7) * 100));
  const meta = STAGE_META[clampedStage];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
      className="min-h-[540px] koda-ivory-surface rounded-2xl border border-[#1f5e5b]/25 p-6 sm:p-10 flex flex-col justify-between gap-8 relative overflow-hidden"
    >
      {/* Subtle warm radial glow behind the center stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(31,94,91,0.06),transparent_62%)]"
      />

      {/* Top theater status strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2421]/[0.08] pb-4">
        <div className="space-y-0.5">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#c65d3b]">
            {runTitle}
          </div>
          <div className="text-[16px] font-medium text-[#1e2421]">
            {isComplete
              ? "All scheduled stages complete — opening results"
              : `Running Stage ${meta.num}: ${meta.title}`}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canSkip && onSkip && !isComplete && (
            <button
              type="button"
              onClick={onSkip}
              className="rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#c65d3b]/45 px-3 py-1 font-mono-hud text-[10.5px] uppercase tracking-[0.14em] text-[#4e5852] hover:text-[#1e2421] transition-colors cursor-pointer"
            >
              Skip →
            </button>
          )}
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono-hud text-[11px] font-medium border ${
              isComplete
                ? "bg-[#dce5d8] text-[#132b2c] border-[#1f5e5b]/35"
                : "bg-[#f8f4ec] text-[#132b2c] border-[#1e2421]/[0.14]"
            }`}
          >
            {isComplete ? (
              <Check className="w-3.5 h-3.5 text-[#1f5e5b]" />
            ) : (
              <SculpturalSpinner size="sm" />
            )}
            <span>
              {isComplete ? "7 / 7 STAGES COMPLETE" : `STAGE ${meta.num} / 07`}
            </span>
          </span>
        </div>
      </div>

      {/* Centered Stage-Specific Loading Animation */}
      <div className="relative z-10 flex-1 flex items-center justify-center py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={clampedStage}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className="w-full max-w-xl flex flex-col items-center justify-center"
          >
            {clampedStage === 0 && (
              <ResearchScannerLoader
                label="Scanning curated Indian startup pool"
                sublabel="Loading active startups, sectors & ATS hiring feeds..."
              />
            )}
            {clampedStage === 1 && (
              <OrganicMorphLoader
                label="Filtering for resume-relevant open roles"
                sublabel="Matching your extracted skills, education & proof-of-work against open roles..."
              />
            )}
            {clampedStage === 2 && (
              <FounderOrbitLoader
                size="lg"
                label="Identifying founders & co-founders"
                sublabel="Linking company leadership, product hooks & warm background signals..."
              />
            )}
            {clampedStage === 3 && (
              <ConnectionBuilderLoader
                label="Discovering founder email patterns"
                sublabel="Checking public contact pages, company domains & team patterns..."
              />
            )}
            {clampedStage === 4 && (
              <DiscoveryPathLoader
                label="Running live syntax, MX & domain verification"
                sublabel="Auditing disposable status, MX mail provider & verification tier..."
              />
            )}
            {clampedStage === 5 && (
              <div className="flex flex-col items-center justify-center text-center gap-3">
                <SculpturalSpinner
                  size="lg"
                  label="Saving audit evidence & confidence scores"
                />
                <p className="text-[12px] text-[#4e5852] max-w-md leading-relaxed">
                  Recording source URLs, discovery methods &amp; reviewer gates...
                </p>
              </div>
            )}
            {clampedStage === 6 && (
              <UnfoldingLetterLoader
                label="Preparing evidence-grounded outreach drafts"
                sublabel="Binding matched startup needs to your verifiable project metrics..."
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Horizontal Pipeline Progress Bar + Right Checkmark */}
      <div className="relative z-10 space-y-2.5 border-t border-[#1e2421]/[0.08] pt-5">
        <div className="flex items-center justify-between font-mono-hud text-[10.5px] uppercase tracking-[0.16em] text-[#4e5852]">
          <span>
            {isComplete
              ? "ALL 7 STAGES VERIFIED"
              : `STAGE ${meta.num} / 07 · ${meta.title}`}
          </span>
          <span className="text-[#132b2c] font-medium">
            {clampedCompleted}/7 DONE ({progressPct}%)
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-2.5 flex-1 rounded-full bg-[#1e2421]/[0.09] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#c65d3b] via-[#1f5e5b] to-[#1f5e5b]"
              initial={{ width: "0%" }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.42, ease: EASE_OUT }}
            />
          </div>

          <motion.div
            initial={false}
            animate={
              isComplete
                ? { scale: [0.85, 1.12, 1], backgroundColor: "#1f5e5b" }
                : { scale: 1, backgroundColor: "#f8f4ec" }
            }
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className={`h-7 w-7 shrink-0 rounded-full flex items-center justify-center border ${
              isComplete
                ? "border-[#1f5e5b] text-[#f8f4ec] shadow-sm"
                : "border-[#1e2421]/[0.16] text-[#132b2c]"
            }`}
            aria-label={isComplete ? "Stages complete" : "Stage in progress"}
          >
            {isComplete ? (
              <Check className="w-4 h-4" />
            ) : (
              <SculpturalSpinner size="sm" />
            )}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
