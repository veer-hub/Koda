"use client";

import { MotionConfig } from "motion/react";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { CustomCursor } from "@/components/motion/CustomCursor";
import { Preloader } from "@/components/motion/Preloader";
import { GlassTransitionOverlay } from "@/components/motion/GlassTransitionOverlay";
import { LandingNav } from "@/components/landing/LandingNav";
import { OpeningStrataStage } from "@/components/landing/OpeningStrataStage";
import { ScrollStorySection } from "@/components/landing/ScrollStorySection";
import { InteractiveShowcaseSection } from "@/components/landing/InteractiveShowcaseSection";
import { LightEditorialChapters } from "@/components/landing/LightEditorialChapters";
import { ClosingSection } from "@/components/landing/ClosingSection";

export default function HomePage() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll>
        <div className="relative min-h-screen bg-[#f8f4ec] text-[#1e2421]">
          <div aria-hidden="true" className="fixed inset-0 z-[80] koda-grain" />

          <CustomCursor />
          <GlassTransitionOverlay />
          <Preloader />
          <LandingNav />

          <main>
            <OpeningStrataStage />
            <ScrollStorySection />
            <InteractiveShowcaseSection />
            <LightEditorialChapters />
            <ClosingSection />
          </main>
        </div>
      </SmoothScroll>
    </MotionConfig>
  );
}
