"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CheckCircle2, Radar, ShieldCheck, Sparkles } from "lucide-react";
import { navigateWithTransition } from "@/components/motion/RouteTransitionCurtain";

const HEADLINE_WORDS = ["Built", "for", "founders", "who", "ignore", "cold", "templates."];

interface GlassAdvantageCardProps {
  index: number;
  title: string;
  outcome: string;
  badge: "radar" | "spark" | "shield";
  statA: { value: string; label: string };
  statB: { value: string; label: string };
  gradient: string;
  children: React.ReactNode;
}

function GlassAdvantageCard({
  index,
  title,
  outcome,
  badge,
  statA,
  statB,
  gradient,
  children,
}: GlassAdvantageCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, hovered: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (typeof window !== "undefined" && !window.matchMedia("(pointer: fine)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 9,
      gx: px * 100,
      gy: py * 100,
      hovered: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 25, hovered: false });
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{
        duration: 0.65,
        delay: index * 0.12,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{ perspective: 1100 }}
      className="h-full"
    >
      <div
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className="group relative h-full rounded-[22px] p-6 sm:p-7 text-[#fdfbf7] flex flex-col justify-between overflow-hidden transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          background: gradient,
          transform: prefersReducedMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hovered ? "-5px" : "0px"})`,
          boxShadow: tilt.hovered
            ? "0 30px 60px -18px rgba(19, 43, 44, 0.38), inset 0 1px 0 rgba(253,251,247,0.38)"
            : "0 18px 40px -18px rgba(19, 43, 44, 0.25), inset 0 1px 0 rgba(253,251,247,0.26)",
        }}
      >
        {/* Dynamic Apple Liquid Glass Specular Sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.hovered ? 0.85 : 0.38,
            background: `radial-gradient(360px circle at ${tilt.gx}% ${tilt.gy}%, rgba(248, 244, 236, 0.24), transparent 65%)`,
          }}
        />

        {/* Top Header + Minimal Monogram */}
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] leading-snug text-[#fdfbf7]">
              {title}
            </h3>
            <p className="text-[13px] leading-snug text-[#f8f4ec]/80">{outcome}</p>
          </div>
          <span className="shrink-0 h-9 w-9 rounded-full border border-[#f8f4ec]/30 bg-[#f8f4ec]/10 backdrop-blur-md flex items-center justify-center">
            {badge === "radar" && <Radar className="w-4 h-4 text-[#fdfbf7]" />}
            {badge === "spark" && <Sparkles className="w-4 h-4 text-[#fdfbf7]" />}
            {badge === "shield" && <ShieldCheck className="w-4 h-4 text-[#fdfbf7]" />}
          </span>
        </div>

        {/* Side-by-Side Big Metrics Divided by Thin Rule */}
        <div className="relative z-10 grid grid-cols-2 items-center my-7 py-3 border-y border-[#f8f4ec]/20">
          <div className="pr-4 border-r border-[#f8f4ec]/25">
            <div className="text-[32px] sm:text-[36px] font-light tracking-[-0.03em] tabular-nums leading-none">
              {statA.value}
            </div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#f8f4ec]/75 mt-1.5 font-mono-hud">
              {statA.label}
            </div>
          </div>
          <div className="pl-4">
            <div className="text-[32px] sm:text-[36px] font-light tracking-[-0.03em] tabular-nums leading-none">
              {statB.value}
            </div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-[#f8f4ec]/75 mt-1.5 font-mono-hud">
              {statB.label}
            </div>
          </div>
        </div>

        {/* Bottom Working 3:2 Product Visual Sitting Over Fanning Cream Layers (single composite layer for 60fps scroll) */}
        <div className="relative z-10 pt-5">
          <div
            aria-hidden="true"
            className="mx-5 h-3 rounded-t-xl border border-b-0 border-[#f8f4ec]/28 bg-[#f8f4ec]/14 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2.5"
          />
          <div
            aria-hidden="true"
            className="mx-2.5 h-3 -mt-1 rounded-t-xl border border-b-0 border-[#f8f4ec]/38 bg-[#f8f4ec]/22 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5"
          />
          <div className="relative -mt-1 aspect-[3/2] w-full rounded-[14px] border border-[#f8f4ec]/45 bg-[#102021]/92 p-3.5 text-[#f8f4ec] shadow-[0_14px_30px_rgba(12,24,24,0.28)] flex flex-col justify-between overflow-hidden">
            {children}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function ProductAdvantagesSection() {
  const prefersReducedMotion = useReducedMotion();
  const router = useRouter();

  const handleGetStarted = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigateWithTransition(router, "/auth?mode=signup");
  };

  return (
    <section
      id="advantages"
      className="mx-auto max-w-[1380px] px-5 sm:px-8 py-24 sm:py-32"
    >
      {/* Centered Staggered Headline + Two-Line Lead + Drawing Thin Rule */}
      <div className="mx-auto max-w-[780px] text-center space-y-5 mb-14">
        <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#e79d83] block">
          09 / PRODUCT ADVANTAGES
        </span>

        <h2 className="text-[36px] sm:text-[52px] font-medium tracking-[-0.035em] leading-[1.06] text-[#f8f4ec]">
          {HEADLINE_WORDS.map((word, idx) => (
            <motion.span
              key={`${word}-${idx}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{
                duration: 0.5,
                delay: idx * 0.05,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="inline-block mr-[0.24em]"
            >
              {word}
            </motion.span>
          ))}
        </h2>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.55, delay: 0.25 }}
          className="mx-auto max-w-[540px] text-[15.5px] sm:text-[17px] font-light leading-[1.6] text-[#cbd7cf]"
        >
          From resume intelligence and founder research to source-verified outreach and
          auto-stopping follow-ups—every step built to earn real replies.
        </motion.p>

        <motion.div
          initial={prefersReducedMotion ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, amount: 0.6 }}
          transition={{ duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto h-[1px] w-24 origin-center bg-[#e79d83]/75"
        />
      </div>

      {/* 3 Earthy Terracotta, Botanical Teal & Smoked Sage 3D Apple-Glass Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 items-stretch">
        {/* Card 1: Warm Terracotta Clay */}
        <GlassAdvantageCard
          index={0}
          title="Live Startup Discovery"
          outcome="Real open roles across India's fastest-moving startups, filtered directly to your CV."
          badge="radar"
          statA={{ value: "7", label: "Discovery Stages" }}
          statB={{ value: "5", label: "Match Dimensions" }}
          gradient="radial-gradient(125% 105% at 15% 0%, #d46b48 0%, #632816 100%)"
        >
          <div className="flex items-center justify-between font-mono-hud text-[10px] text-[#f3b39b]">
            <span>LIVE HIRING FEED · INDIA</span>
            <span>REAL-TIME SYNC</span>
          </div>
          <div className="divide-y divide-[#f8f4ec]/[0.1] text-[11.5px] my-auto">
            {[
              { co: "Sarvam AI", role: "Voice Studio SWE", src: "Live Role" },
              { co: "Razorpay", role: "Frontend Infra", src: "Live Role" },
              { co: "Composio", role: "Agent SDK", src: "Live Role" },
            ].map((item) => (
              <div key={item.co} className="py-1.5 flex items-center justify-between gap-2">
                <span className="truncate font-medium">
                  {item.co} <span className="text-[#cbd7cf] font-normal">· {item.role}</span>
                </span>
                <span className="font-mono-hud text-[10px] text-[#a8bba3] shrink-0">
                  {item.src}
                </span>
              </div>
            ))}
          </div>
          <div className="font-mono-hud text-[10px] text-[#a8bba3]/80">
            Only startups actively hiring for your stack
          </div>
        </GlassAdvantageCard>

        {/* Card 2: Deep Botanical Teal */}
        <GlassAdvantageCard
          index={1}
          title="Email Personalization"
          outcome="Individually written notes answering why this founder, why this startup, and why you."
          badge="spark"
          statA={{ value: "7", label: "Quality Criteria" }}
          statB={{ value: "0", label: "Fabricated Claims" }}
          gradient="linear-gradient(155deg, #246b67 0%, #0f2c2d 100%)"
        >
          <div className="flex items-center justify-between font-mono-hud text-[10px] text-[#a8bba3]">
            <span>FACT-VERIFIED · 6 TONES</span>
            <span>EVALUATOR 91/100</span>
          </div>
          <p className="text-[11.5px] leading-[1.6] text-[#f8f4ec]/90 my-auto">
            Hi Harshil —{" "}
            <mark className="bg-[#c65d3b]/45 text-[#fdfbf7] px-1 rounded border-b border-[#e79d83]">
              following Razorpay&apos;s Frontend Infra roadmap
            </mark>
            . Built{" "}
            <mark className="bg-[#a8bba3]/30 text-[#fdfbf7] px-1 rounded border-b border-[#a8bba3]">
              sub-18ms layout-shift checks
            </mark>{" "}
            across PR previews.
          </p>
          <div className="flex items-center justify-between font-mono-hud text-[10px]">
            <span className="inline-flex items-center gap-1 text-[#a8bba3]">
              <CheckCircle2 className="w-3 h-3" />3 approaches + 3 subjects
            </span>
            <span className="text-[#cbd7cf]/75">94 words</span>
          </div>
        </GlassAdvantageCard>

        {/* Card 3: Soft Botanical Sage / Forest Olive */}
        <GlassAdvantageCard
          index={2}
          title="Verified Reach & Follow-Ups"
          outcome="8 honest email statuses, 7-intent reply triage, and human-reviewed Day +3/+7/+14 follow-up drafts with Smart-Stop."
          badge="shield"
          statA={{ value: "8", label: "Email Statuses" }}
          statB={{ value: "3", label: "Staged Drafts" }}
          gradient="radial-gradient(125% 105% at 85% 0%, #688265 0%, #202e23 100%)"
        >
          <div className="flex items-center justify-between font-mono-hud text-[10px] text-[#dce5d8]">
            <span>DELIVERABILITY + TRIAGE</span>
            <span>SMART-STOP GUARD</span>
          </div>
          <div className="space-y-2 text-[11px] my-auto">
            <div className="flex items-center justify-between rounded-lg bg-[#f8f4ec]/[0.08] px-2.5 py-1.5">
              <span className="text-[#f8f4ec]/80">DNS / MX / SPF / DMARC</span>
              <span className="font-mono-hud text-[#a8bba3]">DOMAIN_VALID</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#f8f4ec]/[0.08] px-2.5 py-1.5">
              <span className="text-[#f8f4ec]/80">Day +3 / +7 / +14 Drafts</span>
              <span className="font-mono-hud text-[#f3b39b]">SMART STOP</span>
            </div>
          </div>
          <div className="font-mono-hud text-[10px] text-[#a8bba3]/80">
            Stages reviewable nudges; halts on reply, OOO, or bounce
          </div>
        </GlassAdvantageCard>
      </div>

      {/* Centered Crisp Ivory Pill Button */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.45, delay: 0.35 }}
        className="mt-12 text-center"
      >
        <Link
          href="/auth?mode=signup"
          onClick={handleGetStarted}
          className="inline-flex items-center gap-2 rounded-full border border-[#f8f4ec]/25 bg-[#fdfbf7] hover:bg-[#f8f4ec] px-6 py-3 text-[13.5px] font-medium text-[#132b2c] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)] transition-all duration-200"
        >
          <span>Let&apos;s Get Started</span>
          <ArrowUpRight className="w-4 h-4 text-[#c65d3b]" />
        </Link>
      </motion.div>
    </section>
  );
}
