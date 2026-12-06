"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { BRAND } from "@/config/brand";

const WALKTHROUGH_STEPS = [
  {
    id: 0,
    num: "1",
    title: "Add your background",
    desc: "Upload your PDF/DOCX resume and describe what you built so koda extracts verifiable skills, education, and real engineering proof.",
    scrollAnchor: 0.14,
  },
  {
    id: 1,
    num: "2",
    title: "Find the right founders",
    desc: "See Indian startup founders ranked by live ATS hiring urgency, stack overlap, and shared background.",
    scrollAnchor: 0.52,
  },
  {
    id: 2,
    num: "3",
    title: "Review and send emails",
    desc: `${BRAND.name} binds every sentence to real company signals and proof-of-work citations for safe review before sending.`,
    scrollAnchor: 0.86,
  },
];

const RANKED_PREVIEW_ROWS = [
  {
    rank: 1,
    founder: "Pratyush Kumar",
    company: "Sarvam AI",
    hub: "Bengaluru",
    signal: "Ashby Live · Voice AI",
    score: 94,
  },
  {
    rank: 2,
    founder: "Harshil Mathur",
    company: "Razorpay",
    hub: "Bengaluru",
    signal: "Greenhouse · Platform",
    score: 91,
  },
  {
    rank: 3,
    founder: "Karan Vaidya",
    company: "Composio",
    hub: "Bengaluru",
    signal: "Ashby Live · Agent SDK",
    score: 89,
  },
  {
    rank: 4,
    founder: "Vihaan Garg",
    company: "Plane",
    hub: "Bengaluru",
    signal: "Ashby Live · Open Source",
    score: 86,
  },
  {
    rank: 5,
    founder: "Ankit Nirmal",
    company: "SigNoz",
    hub: "Bengaluru",
    signal: "Ashby Live · Observability",
    score: 84,
  },
];

const FULL_TYPED_ANSWER =
  "I shipped a sub-300ms WebRTC voice pipeline in Next.js + TypeScript, maintained open-source AI agent tooling, and led systems workshops on campus.";

export function KodaWalkthroughStage() {
  const runwayRef = useRef<HTMLDivElement>(null);
  const stepBarRefs = useRef<Array<HTMLDivElement | null>>([null, null, null]);
  const uploadBarRef = useRef<HTMLDivElement>(null);
  const uploadLabelRef = useRef<HTMLSpanElement>(null);
  const genBarRef = useRef<HTMLDivElement>(null);
  const typedSpanRef = useRef<HTMLSpanElement>(null);

  const prefersReducedMotion = useReducedMotion();

  const [isDesktop, setIsDesktop] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [inTypingPhase, setInTypingPhase] = useState(false);
  const [isGeneratingEmails, setIsGeneratingEmails] = useState(false);
  const [detectedSignalStage, setDetectedSignalStage] = useState(0);

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start start", "end end"],
  });

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Zero-rerender DOM progress updates; React state updates ONLY on discrete phase changes
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (!isDesktop || prefersReducedMotion) return;

    const nextStep = p < 0.36 ? 0 : p < 0.68 ? 1 : 2;
    setActiveStep((prev) => (prev === nextStep ? prev : nextStep));

    // Update left-rail progress bars directly via GPU transform (0 re-renders)
    const ratios = [
      Math.min(1, Math.max(0, p / 0.36)),
      Math.min(1, Math.max(0, (p - 0.36) / 0.32)),
      Math.min(1, Math.max(0, (p - 0.68) / 0.32)),
    ];
    ratios.forEach((r, idx) => {
      const bar = stepBarRefs.current[idx];
      if (bar) bar.style.transform = `scaleX(${r})`;
    });

    // Step 0 sub-timeline
    const step0Ratio = ratios[0];
    const nextTyping = step0Ratio >= 0.42;
    setInTypingPhase((prev) => (prev === nextTyping ? prev : nextTyping));

    const upPct = Math.min(100, Math.round(step0Ratio * 260));
    if (uploadBarRef.current) {
      uploadBarRef.current.style.transform = `scaleX(${upPct / 100})`;
    }
    if (uploadLabelRef.current) {
      uploadLabelRef.current.textContent = upPct >= 100 ? "Parsed" : `${upPct}%`;
    }

    if (nextTyping) {
      const charCount = Math.min(
        FULL_TYPED_ANSWER.length,
        Math.floor(((step0Ratio - 0.42) / 0.55) * FULL_TYPED_ANSWER.length)
      );
      if (typedSpanRef.current) {
        typedSpanRef.current.textContent = FULL_TYPED_ANSWER.slice(0, charCount);
      }
      const nextStage = charCount >= 115 ? 3 : charCount >= 82 ? 2 : charCount >= 35 ? 1 : 0;
      setDetectedSignalStage((prev) => (prev === nextStage ? prev : nextStage));
    } else {
      setDetectedSignalStage((prev) => (prev === 0 ? prev : 0));
    }

    // Step 2 sub-timeline
    const step2Ratio = ratios[2];
    const nextGen = nextStep === 2 && step2Ratio < 0.3;
    setIsGeneratingEmails((prev) => (prev === nextGen ? prev : nextGen));
    if (genBarRef.current) {
      genBarRef.current.style.transform = `scaleX(${Math.min(1, step2Ratio / 0.3)})`;
    }
  });

  const handleSelectStep = (idx: number) => {
    if (isDesktop && runwayRef.current && !prefersReducedMotion) {
      const rect = runwayRef.current.getBoundingClientRect();
      const top = window.scrollY + rect.top;
      const maxTravel = Math.max(1, runwayRef.current.offsetHeight - window.innerHeight);
      const targetRatio = WALKTHROUGH_STEPS[idx].scrollAnchor;
      window.scrollTo({ top: top + targetRatio * maxTravel, behavior: "smooth" });
      return;
    }
    setActiveStep(idx);
    setInTypingPhase(idx === 0);
    setDetectedSignalStage(idx === 0 ? 3 : 0);
    setIsGeneratingEmails(false);
  };

  return (
    <div ref={runwayRef} className="relative lg:h-[235vh] overflow-x-clip">
      <div className="lg:sticky lg:top-24 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
              10 / HOW IT WORKS · SCROLL TO WALK THROUGH
            </span>
            <h2 className="text-[34px] sm:text-[46px] font-light tracking-[-0.03em] leading-[1.08] text-[#1e2421]">
              From uploaded resume to{" "}
              <span className="font-serif-editorial italic text-[#c65d3b]">founder reply</span>.
            </h2>
          </div>
          <Link
            href="/app/onboarding"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#c65d3b] hover:underline"
          >
            <span>Begin Onboarding Flow</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Split Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.36fr_0.64fr] gap-6 lg:gap-8 items-stretch">
          {/* Left Rail */}
          <div className="flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              {WALKTHROUGH_STEPS.map((step, idx) => {
                const isActive = idx === activeStep;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleSelectStep(idx)}
                    className="w-full text-left rounded-2xl border p-5 transition-colors duration-200 cursor-pointer relative overflow-hidden"
                    style={{
                      backgroundColor: isActive ? "#fdfbf7" : "rgba(253, 251, 247, 0.55)",
                      borderColor: isActive ? "rgba(198, 93, 59, 0.35)" : "rgba(30, 36, 33, 0.09)",
                      boxShadow: isActive ? "0 14px 34px -14px rgba(30, 36, 33, 0.14)" : "none",
                    }}
                  >
                    <div className="space-y-1.5">
                      <div className="text-[16px] font-medium tracking-[-0.015em] text-[#1e2421]">
                        {step.num}. {step.title}
                      </div>
                      <p className="text-[13.5px] leading-[1.55] text-[#4e5852]">{step.desc}</p>
                    </div>

                    <div className="mt-4 h-[2px] w-full bg-[#1e2421]/[0.08] rounded-full overflow-hidden">
                      <div
                        ref={(el) => {
                          stepBarRefs.current[idx] = el;
                        }}
                        className="h-full w-full origin-left bg-[#c65d3b]"
                        style={{
                          transform: `scaleX(${!isDesktop || prefersReducedMotion ? (isActive ? 1 : 0) : 0})`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between px-1 pt-1 font-mono-hud text-[11px] text-[#7b857e]">
              <span>STEP 0{activeStep + 1} / 03</span>
              <span>SCROLL OR CLICK STEPS ABOVE</span>
            </div>
          </div>

          {/* Right Stage */}
          <div
            className="relative rounded-[28px] p-4 sm:p-6 lg:p-7 overflow-hidden flex flex-col justify-center min-h-[450px] sm:min-h-[490px]"
            style={{
              background:
                "radial-gradient(620px 360px at 14% 88%, rgba(198, 93, 59, 0.25), transparent 68%), radial-gradient(520px 340px at 88% 12%, rgba(168, 187, 163, 0.2), transparent 68%), linear-gradient(155deg, #1b383a 0%, #102425 100%)",
              boxShadow: "0 24px 60px -18px rgba(19, 43, 44, 0.36)",
            }}
          >
            <div className="relative z-10 w-full rounded-[18px] border border-[#f8f4ec]/[0.15] bg-[#132b2c]/95 text-[#f8f4ec] shadow-[0_18px_48px_rgba(9,20,21,0.45)] overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#f8f4ec]/[0.1] bg-[#0e2021]">
                <div className="flex items-center gap-2.5">
                  <KodaLogo variant="mark" tone="dark" size="sm" />
                  <span className="font-mono-hud text-[11px] text-[#a8bba3]">
                    {activeStep === 0
                      ? "onboarding · cv extraction"
                      : activeStep === 1
                      ? "discover · 63 founders ranked"
                      : "compose · grounded review"}
                  </span>
                </div>
                <span className="font-mono-hud text-[10px] text-[#a8bba3] inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#a8bba3]" />
                  SAFE GUARD
                </span>
              </div>

              <div className="p-4 sm:p-5 min-h-[370px] flex flex-col justify-center">
                <AnimatePresence mode="wait">
                  {activeStep === 0 && (
                    <motion.div
                      key="step-0"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-4 items-stretch"
                    >
                      <div className="rounded-xl border border-[#f8f4ec]/[0.1] bg-[#0e2021] p-4 flex flex-col justify-between space-y-4">
                        {!inTypingPhase ? (
                          <>
                            <div className="space-y-1">
                              <h4 className="text-[16px] font-medium text-[#f8f4ec]">
                                Hey, upload your resume.
                              </h4>
                              <p className="text-[12px] text-[#a8bba3]">
                                PDF or DOCX parsed cleanly in one click.
                              </p>
                            </div>

                            <div className="rounded-xl border border-dashed border-[#f8f4ec]/[0.2] bg-[#f8f4ec]/[0.03] p-4 space-y-2.5">
                              <div className="flex items-center justify-between text-[12px]">
                                <span className="flex items-center gap-2 font-medium text-[#f8f4ec]">
                                  <FileText className="w-4 h-4 text-[#e79d83]" />
                                  <span>Candidate_Resume.pdf</span>
                                </span>
                                <span
                                  ref={uploadLabelRef}
                                  className="font-mono-hud text-[11px] text-[#e79d83] tabular-nums"
                                >
                                  Parsed
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[#f8f4ec]/[0.1] overflow-hidden">
                                <div
                                  ref={uploadBarRef}
                                  className="h-full w-full origin-left bg-[#c65d3b]"
                                  style={{ transform: "scaleX(1)" }}
                                />
                              </div>
                            </div>

                            <div className="flex justify-end">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] px-3.5 py-1.5 text-[11.5px] font-medium text-[#fdfbf7]">
                                <span>Continue</span>
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-1">
                              <h4 className="text-[16px] font-medium text-[#f8f4ec]">
                                What have you shipped recently?
                              </h4>
                              <p className="text-[12px] text-[#a8bba3]">
                                Specific project metrics turn directly into founder hooks.
                              </p>
                            </div>

                            <div className="rounded-xl border border-[#f8f4ec]/[0.14] bg-[#f8f4ec]/[0.04] p-3.5 min-h-[120px] text-[12.5px] leading-[1.65] text-[#e4ebe6]">
                              <span ref={typedSpanRef}>{FULL_TYPED_ANSWER}</span>
                              <span className="inline-block w-[2px] h-3.5 bg-[#c65d3b] align-middle ml-0.5 animate-pulse" />
                            </div>

                            <div className="flex justify-between items-center text-[11px] text-[#a8bba3]">
                              <span className="font-mono-hud text-[#dce5d8]">
                                {detectedSignalStage > 0
                                  ? `${detectedSignalStage} proof signals detected`
                                  : "Extracting..."}
                              </span>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] px-3.5 py-1.5 text-[11.5px] font-medium text-[#fdfbf7]">
                                <span>Continue</span>
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#f8f4ec]/[0.1] bg-[#1b383a] p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-[#f8f4ec]/[0.1] pb-2">
                          <span className="text-[12px] font-semibold text-[#f8f4ec]">
                            What {BRAND.name} read
                          </span>
                          <span className="font-mono-hud text-[10px] text-[#e79d83]">LIVE</span>
                        </div>

                        <div className="space-y-2.5 text-[11.5px]">
                          <div>
                            <span className="text-[#a8bba3] block text-[10px] uppercase font-mono-hud">
                              FROM YOUR RESUME
                            </span>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              <span className="rounded-md bg-[#f8f4ec]/[0.08] px-2 py-0.5 text-[#f8f4ec]">
                                B.Tech CS · Final Year
                              </span>
                              <span className="rounded-md bg-[#f8f4ec]/[0.08] px-2 py-0.5 text-[#f8f4ec]">
                                Next.js · TypeScript
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[#a8bba3] block text-[10px] uppercase font-mono-hud">
                              EXTRACTED PROOF SIGNALS
                            </span>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {detectedSignalStage >= 1 && (
                                <span className="rounded-md bg-[#c65d3b]/30 border border-[#e79d83]/40 px-2 py-0.5 text-[#fdfbf7]">
                                  sub-300ms WebRTC voice
                                </span>
                              )}
                              {detectedSignalStage >= 2 && (
                                <span className="rounded-md bg-[#c65d3b]/30 border border-[#e79d83]/40 px-2 py-0.5 text-[#fdfbf7]">
                                  open-source AI agents
                                </span>
                              )}
                              {detectedSignalStage >= 3 && (
                                <span className="rounded-md bg-[#a8bba3]/25 border border-[#a8bba3]/40 px-2 py-0.5 text-[#f8f4ec]">
                                  systems workshops
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeStep === 1 && (
                    <motion.div
                      key="step-1"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[15px] font-medium text-[#f8f4ec]">Founders</span>
                          <span className="font-mono-hud text-[11px] text-[#a8bba3]">
                            63 ranked for your stack
                          </span>
                        </div>
                        <span className="rounded-full bg-[#c65d3b] px-3 py-1 text-[11px] font-medium text-[#fdfbf7]">
                          Generate drafts
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#f8f4ec]/[0.1] overflow-hidden bg-[#0e2021]">
                        <table className="w-full text-left text-[12px] border-collapse">
                          <thead>
                            <tr className="border-b border-[#f8f4ec]/[0.1] text-[#a8bba3] font-mono-hud text-[10px]">
                              <th className="py-2 pl-3 pr-2">RANK</th>
                              <th className="py-2 px-2">FOUNDER</th>
                              <th className="py-2 px-2">STARTUP</th>
                              <th className="py-2 px-2 hidden sm:table-cell">LIVE SIGNAL</th>
                              <th className="py-2 pr-3 text-right">FIT</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#f8f4ec]/[0.08]">
                            {RANKED_PREVIEW_ROWS.map((row, rIdx) => (
                              <tr
                                key={row.founder}
                                style={{
                                  backgroundColor:
                                    rIdx === 0 ? "rgba(198, 93, 59, 0.2)" : "transparent",
                                }}
                              >
                                <td className="py-2.5 pl-3 pr-2 font-mono-hud text-[#a8bba3]">
                                  {row.rank}
                                </td>
                                <td className="py-2.5 px-2 font-medium text-[#f8f4ec]">
                                  {row.founder}
                                </td>
                                <td className="py-2.5 px-2 text-[#dce5d8]">
                                  {row.company} ·{" "}
                                  <span className="text-[#a8bba3]">{row.hub}</span>
                                </td>
                                <td className="py-2.5 px-2 hidden sm:table-cell font-mono-hud text-[10px] text-[#a8bba3]">
                                  {row.signal}
                                </td>
                                <td className="py-2.5 pr-3 text-right font-mono-hud font-semibold text-[#e79d83]">
                                  {row.score}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}

                  {activeStep === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {isGeneratingEmails ? (
                        <div className="py-16 max-w-sm mx-auto text-center space-y-4">
                          <Sparkles className="w-5 h-5 text-[#e79d83] mx-auto" />
                          <div className="space-y-1">
                            <div className="text-[15px] font-medium text-[#f8f4ec]">
                              Your grounded drafts are generating
                            </div>
                            <p className="text-[12px] text-[#a8bba3]">
                              Binding ATS roles & proof-of-work spans with zero AI clichés...
                            </p>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#f8f4ec]/[0.1] overflow-hidden">
                            <div
                              ref={genBarRef}
                              className="h-full w-full origin-left bg-[#c65d3b]"
                              style={{ transform: "scaleX(0.4)" }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-4 items-start">
                          <div className="rounded-xl border border-[#f8f4ec]/[0.1] bg-[#0e2021] p-4 space-y-3 text-[12px]">
                            <div className="border-b border-[#f8f4ec]/[0.1] pb-2 font-medium text-[#f8f4ec]">
                              Voice AI Infra × Sub-300ms WebRTC Prototype
                            </div>
                            <p className="leading-[1.68] text-[#e4ebe6]">
                              Hi Pratyush,
                              <br />
                              <br />
                              <mark className="bg-[#c65d3b]/35 text-[#fdfbf7] px-1 rounded border-b border-[#c65d3b]">
                                Saw Sarvam AI&apos;s live Full-Stack Voice Studio opening on Ashby
                              </mark>
                              . I recently shipped a{" "}
                              <mark className="bg-[#a8bba3]/25 text-[#fdfbf7] px-1 rounded border-b border-[#a8bba3]">
                                sub-300ms WebRTC pipeline in Next.js + TypeScript
                              </mark>{" "}
                              and built open-source agent tooling. Would love to share a 2-min
                              walkthrough.
                            </p>
                            <div className="pt-2 border-t border-[#f8f4ec]/[0.1] flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a8bba3] font-mono-hud">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                98/100 LINT
                              </span>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] px-3.5 py-1.5 text-[11px] font-medium text-[#fdfbf7]">
                                <Send className="w-3 h-3" />
                                <span>Safe Test Send</span>
                              </span>
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#f8f4ec]/[0.1] bg-[#1b383a] p-4 space-y-3 text-[11.5px]">
                            <div className="border-b border-[#f8f4ec]/[0.1] pb-2">
                              <div className="text-[13.5px] font-medium text-[#f8f4ec]">
                                Pratyush Kumar
                              </div>
                              <div className="text-[#a8bba3]">Co-founder · Sarvam AI</div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-[10px] font-mono-hud uppercase text-[#a8bba3]">
                                VERIFIED DELIVERABILITY
                              </div>
                              <div className="flex items-center gap-1.5 text-[#dce5d8]">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#a8bba3]" />
                                <span>Google Workspace · SPF & DMARC Pass</span>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-[10px] font-mono-hud uppercase text-[#a8bba3]">
                                BACKGROUND
                              </div>
                              <div className="text-[#f8f4ec]">AI4Bharat · IIT Madras Faculty</div>
                              <div className="text-[#cbd7cf]">
                                PhD Computer Engineering · ETH Zurich
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
