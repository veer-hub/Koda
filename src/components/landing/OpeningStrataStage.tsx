"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HeroSection } from "@/components/landing/HeroSection";
import { ManifestoSection } from "@/components/landing/ManifestoSection";

gsap.registerPlugin(ScrollTrigger);

const TopographicStrataScene = dynamic(
  () =>
    import("@/components/three/TopographicStrataScene").then(
      (m) => m.TopographicStrataScene
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_70%_48%,rgba(198,93,59,0.16),rgba(168,187,163,0.18)_45%,#efe9dc_100%)]"
      />
    ),
  }
);

/**
 * Wraps Sections 01 (Hero), 02 (Network Map), and 03 (Manifesto) over a single
 * continuous, sticky interactive Watercolor Topographic Strata backdrop so the
 * landscape merges organically across all opening chapters without dividing seams.
 */
export function OpeningStrataStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="relative overflow-x-clip bg-[#f8f4ec]">
      {/* Continuous Sticky Interactive WebGL Strata spanning Sections 01-03 */}
      <div className="sticky top-0 h-[100dvh] w-full z-0 pointer-events-auto">
        <TopographicStrataScene scrollProgressRef={scrollProgressRef} />
      </div>

      {/* Foreground Chapters layered cleanly over the sticky backdrop */}
      <div className="relative z-10 -mt-[100dvh] pointer-events-none">
        <HeroSection />
        <ManifestoSection />
      </div>
    </div>
  );
}
