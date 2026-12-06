"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { KodaWordmarkReveal, LOADER_CYCLE_MS } from "@/components/motion/KodaLoaders";
import { BRAND } from "@/config/brand";

const SESSION_KEY = "koda_first_visit_loader_v2";

export function Preloader() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alreadyPlayed = window.sessionStorage.getItem(SESSION_KEY) === "1";

    if (prefersReduced || alreadyPlayed) {
      return;
    }

    setVisible(true);
    let frame = 0;
    const start = performance.now();
    const duration = LOADER_CYCLE_MS.wordmarkReveal;

    const step = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.round(eased * 100));

      if (ratio < 1) {
        frame = requestAnimationFrame(step);
      } else {
        window.sessionStorage.setItem(SESSION_KEY, "1");
        setTimeout(() => setVisible(false), 160);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="koda-preloader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#132b2c] px-6 py-8 text-[#f8f4ec]"
        >
          <div className="w-full max-w-[1380px] flex items-center justify-between font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#a8bba3]">
            <span>{BRAND.name} · NETWORK INIT</span>
            <span>IN — BLR / BOM / DEL</span>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center gap-6"
          >
            <KodaLogo variant="mark-only" size="md" className="ring-1 ring-[#f8f4ec]/15" />

            <KodaWordmarkReveal tone="dark" size="lg" />

            <div className="w-48 space-y-2">
              <div className="h-[2px] w-full bg-[#f8f4ec]/15 overflow-hidden rounded-full">
                <div
                  className="h-full bg-[#c65d3b] transition-[width] duration-75"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono-hud text-[11px] tracking-[0.18em] text-[#dce5d8]">
                <span>SIGNALS</span>
                <span>{String(progress).padStart(2, "0")}%</span>
              </div>
            </div>
          </motion.div>

          <div className="font-mono-hud text-[10px] uppercase tracking-[0.22em] text-[#a8bba3]">
            INITIALIZING CONSTELLATION
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
