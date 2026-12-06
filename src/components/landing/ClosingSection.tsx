"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { BRAND } from "@/config/brand";
import { scrollToAnchor } from "@/lib/smooth-scroll-bus";

export function ClosingSection() {
  const pathname = usePathname();
  const [istTime, setIstTime] = useState("22:30 IST");

  const handleHashNav = (e: React.MouseEvent, href: string) => {
    if (pathname === "/" && href.startsWith("/#")) {
      e.preventDefault();
      scrollToAnchor(href);
    }
  };

  useEffect(() => {
    const updateClock = () => {
      try {
        const formatted = new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date());
        setIstTime(`${formatted} IST`);
      } catch {
        setIstTime("IST");
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="bg-[#132b2c] text-[#f8f4ec] relative overflow-hidden">
      {/* Warm Terracotta & Soft Sage Botanical Glow (centered unclipped so top matches Section 12 seamlessly) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2 w-[920px] h-[460px] bg-[radial-gradient(ellipse_at_center,rgba(198,93,59,0.20)_0%,rgba(168,187,163,0.08)_44%,transparent_72%)]"
      />

      {/* 12. Final Cinematic CTA */}
      <section className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 py-28 sm:py-36 border-b border-[#f8f4ec]/[0.12]">
        <div className="max-w-3xl space-y-7">
          <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#e79d83] block">
            13 / BEGIN NOW
          </span>
          <h2 className="text-[40px] sm:text-[64px] font-light leading-[1.0] tracking-[-0.035em] text-[#f8f4ec]">
            Stop sending silence. Start{" "}
            <span className="font-serif-editorial italic text-[#c7d7c2]">credible</span>{" "}
            conversations.
          </h2>
          <p className="text-[16px] sm:text-[18px] text-[#cbd7cf] max-w-xl leading-[1.6]">
            Upload your CV, discover Indian startup founders hiring right now, and craft outreach
            that earns replies.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <MagneticButton
              href="/auth?mode=signup"
              cursorLabel="JOIN"
              className="gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] text-[#fdfbf7] px-7 py-3.5 text-[14px] font-medium shadow-[0_14px_38px_-10px_rgba(198,93,59,0.55)]"
            >
              <span>Create Account</span>
              <ArrowUpRight className="w-4 h-4" />
            </MagneticButton>

            <MagneticButton
              href="/app"
              cursorLabel="APP"
              className="gap-2 rounded-full border border-[#f8f4ec]/25 bg-[#f8f4ec]/[0.06] hover:bg-[#f8f4ec]/[0.14] text-[#f8f4ec] px-6 py-3.5 text-[14px] font-medium"
            >
              <span>Enter SaaS Workspace</span>
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* 13. Architectural Footer */}
      <footer className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#f8f4ec]/[0.12]">
          <div className="space-y-4">
            <KodaLogo variant="mark-with-name" tone="dark" size="md" />
            <p className="text-[13px] text-[#a8bba3] leading-relaxed max-w-xs">
              {BRAND.tagline}
            </p>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#859a94]">
              EXPERIENCE
            </div>
            <div className="flex flex-col gap-2 text-[#cbd7cf]">
              <Link
                href="/#story"
                onClick={(e) => handleHashNav(e, "/#story")}
                className="hover:text-[#f8f4ec] transition-colors"
              >
                Scroll Narrative
              </Link>
              <Link
                href="/#showcase"
                onClick={(e) => handleHashNav(e, "/#showcase")}
                className="hover:text-[#f8f4ec] transition-colors"
              >
                Interactive Showcase
              </Link>
              <Link
                href="/#advantages"
                onClick={(e) => handleHashNav(e, "/#advantages")}
                className="hover:text-[#f8f4ec] transition-colors"
              >
                Product Advantages
              </Link>
              <Link
                href="/#pricing"
                onClick={(e) => handleHashNav(e, "/#pricing")}
                className="hover:text-[#f8f4ec] transition-colors"
              >
                Pricing (Under Planning)
              </Link>
              <Link
                href="/#faq"
                onClick={(e) => handleHashNav(e, "/#faq")}
                className="hover:text-[#f8f4ec] transition-colors"
              >
                Questions
              </Link>
            </div>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#859a94]">
              WORKSPACE
            </div>
            <div className="flex flex-col gap-2 text-[#cbd7cf]">
              <Link href="/app" className="hover:text-[#f8f4ec] transition-colors">
                Dashboard Overview
              </Link>
              <Link href="/app/discover" className="hover:text-[#f8f4ec] transition-colors">
                Founder Discovery
              </Link>
              <Link href="/app/compose" className="hover:text-[#f8f4ec] transition-colors">
                AI Email Composer
              </Link>
              <Link href="/app/database" className="hover:text-[#f8f4ec] transition-colors">
                Indian Startup Database
              </Link>
            </div>
          </div>

          <div className="space-y-3 text-[13px]">
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#859a94]">
              SAFETY & STATUS
            </div>
            <div className="inline-flex items-center gap-2 text-[#a8bba3] text-[12px]">
              <ShieldCheck className="w-4 h-4 text-[#e79d83]" />
              <span>SAFE_ASSIGNMENT_MODE=true</span>
            </div>
            <p className="text-[12px] text-[#859a94] leading-relaxed">
              Founders are never emailed in development. Read-only DNS MX verification only.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono-hud text-[11px] text-[#859a94]">
          <span>
            © 2026 {BRAND.name} · BUILT FOR INDIAN STARTUP OUTREACH
          </span>
          <span>BENGALURU · {istTime}</span>
        </div>
      </footer>
    </div>
  );
}
