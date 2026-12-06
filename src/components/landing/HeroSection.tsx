"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ArrowDown, ArrowUpRight, Sparkles } from "lucide-react";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { scrollToAnchor } from "@/lib/smooth-scroll-bus";

export function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from("[data-hero-rise]", {
        y: 36,
        opacity: 0,
        filter: "blur(6px)",
        duration: 0.95,
        stagger: 0.11,
        ease: "power3.out",
        clearProps: "filter,transform",
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-[100dvh] w-full text-[#1e2421] flex flex-col justify-between pt-[84px] pb-8"
    >
      {/* Left-Edge Cream Readability Veil (dissolves cleanly vertically & horizontally into continuous strata) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full lg:w-[62%] bg-gradient-to-r from-[#f8f4ec]/92 via-[#f8f4ec]/68 to-transparent [mask-image:linear-gradient(to_bottom,black_0%,black_70%,transparent_100%)]"
      />

      {/* Top HUD Metadata Row */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 pt-4 flex items-center justify-between font-mono-hud text-[11px] uppercase tracking-[0.2em] text-[#4e5852]">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#1f5e5b]" />
          LIVE ATS SIGNALS · INDIA
        </span>
        <span className="hidden sm:inline text-[#4e5852]">
          INTERACTIVE STRATA · MOVE, CLICK OR DRAG
        </span>
      </div>

      {/* Main Left-Aligned Editorial Composition */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 my-auto py-12">
        <div className="max-w-[740px] space-y-7">
          <h1 className="text-[44px] sm:text-[64px] lg:text-[84px] font-light leading-[0.96] tracking-[-0.04em] text-[#1e2421]">
            <span className="block overflow-hidden">
              <span data-hero-rise className="block">
                Your next opportunity
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-hero-rise className="block">
                is one{" "}
                <span className="font-serif-editorial italic font-normal text-[#c65d3b]">
                  conversation
                </span>{" "}
                away.
              </span>
            </span>
          </h1>

          <p
            data-hero-rise
            className="max-w-[540px] text-[16px] sm:text-[18px] leading-[1.6] text-[#4e5852]"
          >
            Find founders worth talking to, understand why you belong in their world, and reach out
            with a message that proves it.
          </p>

          <div
            data-hero-rise
            className="pointer-events-auto flex flex-wrap items-center gap-4 pt-2 w-fit"
          >
            <MagneticButton
              href="/auth?mode=signup"
              cursorLabel="START"
              className="gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] text-[#fdfbf7] px-6 py-3.5 text-[14px] font-medium shadow-[0_14px_34px_-10px_rgba(198,93,59,0.5)]"
            >
              <Sparkles className="w-4 h-4" />
              <span>Start With Your CV</span>
            </MagneticButton>

            <MagneticButton
              onClick={() => scrollToAnchor("#showcase")}
              cursorLabel="EXPLORE"
              className="gap-2 rounded-full border border-[#1f5e5b]/30 bg-[#fdfbf7]/88 hover:bg-[#dce5d8]/75 text-[#132b2c] px-6 py-3.5 text-[14px] font-medium backdrop-blur-md"
            >
              <span>Explore Live Showcase</span>
              <ArrowUpRight className="w-4 h-4 text-[#1f5e5b]" />
            </MagneticButton>
          </div>
        </div>
      </div>

      {/* Bottom Right Scroll Control */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 flex justify-end pt-4">
        <button
          type="button"
          onClick={() => scrollToAnchor("#story", { mode: "scroll" })}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#f8f4ec]/85 border border-[#1e2421]/10 backdrop-blur-md px-4 py-2 font-mono-hud text-[11px] uppercase tracking-[0.2em] text-[#4e5852] hover:text-[#c65d3b] transition-colors cursor-pointer shadow-sm"
        >
          <span>SCROLL TO BEGIN</span>
          <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
        </button>
      </div>
    </section>
  );
}
