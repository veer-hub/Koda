"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { Menu, X } from "lucide-react";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { navigateWithTransition } from "@/components/motion/RouteTransitionCurtain";
import { scrollToAnchor } from "@/lib/smooth-scroll-bus";

const NAV_LINKS = [
  { href: "/#story", label: "Story" },
  { href: "/#showcase", label: "Showcase" },
  { href: "/#advantages", label: "Advantages" },
  { href: "/#faq", label: "Questions" },
  { href: "/#pricing", label: "Pricing" },
];

export function LandingNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const sliderTrackRef = useRef<HTMLDivElement>(null);

  const handleNavClick = (e: React.MouseEvent, href: string) => {
    if (pathname === "/" && href.startsWith("/#")) {
      e.preventDefault();
      setMobileOpen(false);
      scrollToAnchor(href);
    }
  };

  const handleAuthNav = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileOpen(false);
    navigateWithTransition(router, "/auth?mode=login");
  };

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });
  const thumbLeft = useTransform(smoothProgress, (v) => `${(v * 100).toFixed(2)}%`);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const track = sliderTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: ratio * maxScroll, behavior: "smooth" });
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-[background-color,backdrop-filter] duration-300"
      style={{
        backgroundColor: scrolled ? "rgba(248, 244, 236, 0.88)" : "rgba(248, 244, 236, 0.35)",
        backdropFilter: "blur(16px)",
      }}
    >
      <div className="mx-auto max-w-[1380px] px-5 sm:px-8 h-[72px] flex items-center justify-between gap-6">
        <Link href="/" className="shrink-0 focus-visible:outline-none">
          <KodaLogo variant="mark-with-name" tone="light" size="md" />
        </Link>

        {/* Center Editorial Links */}
        <nav aria-label="Primary sections" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className="text-[13px] font-medium text-[#4e5852] hover:text-[#1e2421] transition-colors duration-200 tracking-[-0.01em]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="hidden md:flex items-center gap-4">
          <Link
            href="/auth?mode=login"
            onClick={handleAuthNav}
            className="rounded-full bg-[#132b2c] text-[#f8f4ec] hover:bg-[#1f5e5b] px-4 py-2 text-[13px] font-medium transition-colors"
          >
            Sign In / Sign Up
          </Link>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((p) => !p)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1e2421]/15 bg-[#fdfbf7] text-[#1e2421]"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {/* Synchronized Terracotta-to-Sage Horizontal Scroll Slider */}
      <div
        ref={sliderTrackRef}
        onClick={handleScrubClick}
        aria-hidden="true"
        title="Click anywhere along slider to scroll"
        className="relative h-[3px] w-full bg-[#1e2421]/[0.08] cursor-pointer group"
      >
        <motion.div
          className="h-full w-full origin-left bg-gradient-to-r from-[#c65d3b] via-[#1f5e5b] to-[#a8bba3]"
          style={{ scaleX: smoothProgress }}
        />
        <motion.div
          aria-hidden="true"
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-[#fdfbf7] border-2 border-[#c65d3b] shadow-sm transition-transform group-hover:scale-125 pointer-events-none"
          style={{ left: thumbLeft }}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#1e2421]/10 bg-[#f8f4ec]/96 backdrop-blur-xl px-6 py-6 space-y-5">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (pathname === "/" && item.href.startsWith("/#")) {
                    handleNavClick(e, item.href);
                  } else {
                    setMobileOpen(false);
                  }
                }}
                className="text-[16px] font-medium text-[#1e2421] py-1"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="pt-4 border-t border-[#1e2421]/10 flex flex-col gap-3">
            <Link
              href="/auth?mode=login"
              onClick={handleAuthNav}
              className="rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] py-2.5 text-center text-[14px] font-medium text-[#f8f4ec] transition-colors"
            >
              Sign In / Sign Up
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
