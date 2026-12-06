"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Clock, Minus, Plus, ShieldCheck } from "lucide-react";
import { AmbientCursorBackdrop } from "@/components/motion/AmbientCursorBackdrop";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { CrmDealSection } from "@/components/landing/CrmDealSection";
import { ProductAdvantagesSection } from "@/components/landing/ProductAdvantagesSection";
import { KodaWalkthroughStage } from "@/components/landing/KodaWalkthroughStage";
import { BRAND } from "@/config/brand";

const FAQS = [
  {
    q: `What does ${BRAND.name} actually do?`,
    a: `${BRAND.name} turns your CV and shipped work into high-signal outreach for Indian startup founders. It indexes teams hiring right now across live career boards, scores fit transparently against active roles, writes grounded notes backed by real context, and tracks replies in a single workspace.`,
  },
  {
    q: `Who is ${BRAND.name} built for?`,
    a: `Engineers, product builders, students, and early-career operators looking to reach founders directly at fast-growing Indian startups—instead of vanishing inside crowded application portals.`,
  },
  {
    q: "Will founders be able to tell my note was drafted with AI?",
    a: `No. ${BRAND.name} strips out generic openers and clichés, keeps messages short, and binds every line directly to an active company hiring need and concrete metrics from your own background so it reads like a peer-to-peer note you wrote yourself.`,
  },
  {
    q: `Does ${BRAND.name} ever send an email before I review and approve it?`,
    a: "Never. Every draft opens in your composer alongside clear signal citations and a pre-send quality check. Nothing leaves without your explicit approval, and Safe Assignment Mode keeps evaluation sends inside your own test inbox.",
  },
  {
    q: "What happens after I send my first message to a founder?",
    a: `${BRAND.name} logs the thread into your structured outreach CRM, monitors connected mailboxes for genuine replies or bounces, and stages a respectful Day +4 follow-up referencing the live role so warm conversations stay moving.`,
  },
  {
    q: `How does ${BRAND.name} know which Indian startups are actually hiring right now?`,
    a: "Rather than relying on stale spreadsheets, syncing pulls live engineering requisitions from public Ashby, Greenhouse, and Lever career boards while pairing domain MX/SPF/DMARC verification so you reach active teams cleanly.",
  },
];

export function LightEditorialChapters() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="relative z-20 bg-[#132b2c] text-[#1e2421]">
      {/* 08. Interactive 3D Card-Deal CRM Pipeline */}
      <CrmDealSection />

      {/* Extended Dark Botanical Teal + Rising Horizon + Vivid Cursor Spotlight Stage (08 Seam -> All Dealt -> 09 Product Advantages -> Light Melt) */}
      <div className="relative bg-[linear-gradient(180deg,#132b2c_0%,#132b2c_76%,#325350_85%,#9eb2a3_93%,#f8f4ec_100%)] text-[#f8f4ec] pb-24 sm:pb-32">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute inset-x-[-18%] top-0 h-[520px] bg-[radial-gradient(56%_56%_at_50%_0%,rgba(248,244,236,0.72)_0%,rgba(231,157,131,0.56)_20%,rgba(198,93,59,0.34)_40%,rgba(31,94,91,0.28)_64%,transparent_90%)]" />
        </div>
        <AmbientCursorBackdrop tone="deal" />

        <div className="relative z-10">
          {/* Unified Closing CRM Strip sharing Section 08's dark teal horizon & cursor glow */}
          <div className="py-14 px-5 sm:px-8 text-[#f8f4ec]">
            <div className="mx-auto max-w-[1380px] flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-[19px] sm:text-[24px] font-light tracking-[-0.025em] text-[#f8f4ec]">
                All dealt.{" "}
                <span className="text-[#cbd7cf]">
                  Move your cursor across the grid above or manage live threads inside the CRM.
                </span>
              </p>
              <Link
                href="/app/crm"
                className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#fdfbf7] text-[#132b2c] hover:bg-[#f8f4ec] px-5 py-3 text-[13px] font-medium shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)] transition-colors"
              >
                <span>Open Outreach CRM</span>
                <ArrowUpRight className="w-4 h-4 text-[#c65d3b]" />
              </Link>
            </div>
          </div>

          {/* 09. Product Advantages (3D Apple-Glass Stacked Layers over extended Section 08 spotlight) */}
          <ProductAdvantagesSection />
        </div>
      </div>

      {/* Continuous Botanical Editorial Gradient + Soft Cursor Glow blending 10 Walkthrough -> 11 Questions -> 12 Pricing -> 13 Closing */}
      <div className="relative bg-[linear-gradient(180deg,#f8f4ec_0%,#f8f4ec_24%,#eef2ea_54%,#f4ede0_76%,#e7dfd0_86%,#5c7670_93%,#132b2c_98%,#132b2c_100%)] text-[#1e2421]">
        <AmbientCursorBackdrop tone="light" />

        <div className="relative z-10">
        {/* 10. How It Works (Smooth Zero-Lag Scroll-Linked 3-Step Walkthrough Runway) */}
        <section className="mx-auto max-w-[1380px] px-5 sm:px-8 py-20 sm:py-24">
          <KodaWalkthroughStage />
        </section>

        {/* 11. Questions */}
        <section id="faq" className="mx-auto max-w-[1380px] px-5 sm:px-8 py-24 sm:py-32">
        <div className="grid grid-cols-1 lg:grid-cols-[0.4fr_0.6fr] gap-12 items-start">
          <div className="space-y-3">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
              11 / QUESTIONS
            </span>
            <h2 className="text-[34px] sm:text-[46px] font-light tracking-[-0.03em] leading-[1.08]">
              Questions
            </h2>
          </div>

          <div className="border-t border-[#1e2421]/[0.14]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="border-b border-[#1e2421]/[0.1]">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[16px] sm:text-[17px] font-medium tracking-[-0.015em]">
                      {item.q}
                    </span>
                    <span className="shrink-0 h-7 w-7 rounded-full border border-[#1e2421]/[0.18] flex items-center justify-center text-[#c65d3b]">
                      {isOpen ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pr-8 text-[14.5px] leading-[1.65] text-[#4e5852]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. Inline Pricing Section (Currently Under Planning) melting cleanly into ClosingSection */}
      <section
        id="pricing"
        className="relative mx-auto max-w-[1380px] px-5 sm:px-8 pt-24 pb-40 sm:pt-32 sm:pb-52"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 w-[780px] h-[340px] bg-[radial-gradient(ellipse_at_center,rgba(198,93,59,0.12),rgba(168,187,163,0.18)_48%,transparent_75%)]"
        />

        <div className="relative z-10 mx-auto max-w-[920px] text-center space-y-7">
          <div className="flex flex-col items-center gap-3">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
              12 / PRICING
            </span>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c65d3b]/35 bg-[#c65d3b]/10 px-4 py-1.5 font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#c65d3b]">
              <Clock className="w-3.5 h-3.5" />
              <span>PRICING · CURRENTLY UNDER PLANNING</span>
            </div>
          </div>

          <h2 className="text-[36px] sm:text-[56px] font-light tracking-[-0.035em] leading-[1.06] text-[#1e2421]">
            Transparent pricing is{" "}
            <span className="font-serif-editorial italic text-[#c65d3b]">under planning.</span>
          </h2>

          <p className="mx-auto max-w-[580px] text-[16px] sm:text-[18px] leading-[1.65] text-[#4e5852]">
            We are finalizing student-friendly and builder tiers for {BRAND.name}. While plans are
            under planning, every feature — live ATS discovery, CV parsing, grounded email
            drafting, and Safe Test delivery — runs free locally with zero required API keys.
          </p>

          <div className="mx-auto max-w-[740px] koda-ivory-surface rounded-2xl p-6 text-left grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                STATUS
              </div>
              <div className="text-[15px] font-medium text-[#1e2421]">Under Planning</div>
              <p className="text-[12.5px] text-[#4e5852]">
                Evaluating fair limits across student &amp; early-career cohorts.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                CURRENT ACCESS
              </div>
              <div className="text-[15px] font-medium text-[#1e2421]">100% Free Local Preview</div>
              <p className="text-[12.5px] text-[#4e5852]">
                Zero mandatory keys; run locally or in incognito right now.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#4e5852]">
                SAFETY GUARD
              </div>
              <div className="text-[15px] font-medium text-[#1e2421] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1f5e5b]" />
                <span>Safe Test Mode</span>
              </div>
              <p className="text-[12.5px] text-[#4e5852]">
                Real founders are never emailed during evaluation.
              </p>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <MagneticButton
              href="/app"
              cursorLabel="OPEN"
              className="gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] text-[#fdfbf7] px-6 py-3 text-[13.5px] font-medium shadow-[0_14px_34px_-10px_rgba(198,93,59,0.45)]"
            >
              <span>Open Workspace Preview</span>
              <ArrowUpRight className="w-4 h-4" />
            </MagneticButton>
          </div>
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
