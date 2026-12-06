"use client";

import { useEffect, useRef } from "react";

/**
 * Desktop-only custom cursor in warm Deep Teal / Terracotta styling.
 * Uses direct requestAnimationFrame transforms (0 React re-renders) and hides
 * smoothly over native text controls or coarse/touch pointers.
 */
export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isFine = window.matchMedia("(pointer: fine)").matches;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isFine || prefersReduced) return;

    const ring = ringRef.current;
    const labelEl = labelRef.current;
    if (!ring || !labelEl) return;

    let targetX = -120;
    let targetY = -120;
    let currX = -120;
    let currY = -120;
    let active = false;
    let rafId = 0;

    const tick = () => {
      currX += (targetX - currX) * 0.18;
      currY += (targetY - currY) * 0.18;
      ring.style.transform = `translate3d(${currX}px, ${currY}px, 0) translate(-50%, -50%)`;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const handleMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!active) {
        active = true;
        currX = targetX;
        currY = targetY;
      }

      const target = e.target as HTMLElement | null;
      const isNativeField = Boolean(
        target?.closest("input, textarea, select, [contenteditable='true']")
      );

      if (isNativeField) {
        ring.style.opacity = "0";
        return;
      }

      ring.style.opacity = "1";

      const cursorHost = target?.closest("[data-cursor]") as HTMLElement | null;
      const cursorTag = cursorHost?.dataset.cursor || "";

      if (cursorTag) {
        labelEl.textContent = cursorTag;
        ring.dataset.mode = "label";
      } else if (target?.closest("a, button, [role='button']")) {
        labelEl.textContent = "";
        ring.dataset.mode = "interactive";
      } else {
        labelEl.textContent = "";
        ring.dataset.mode = "idle";
      }
    };

    const handleLeave = () => {
      ring.style.opacity = "0";
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, []);

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      data-mode="idle"
      className="fixed top-0 left-0 z-[90] pointer-events-none opacity-0 transition-[width,height,background-color,border-color,opacity] duration-200 flex items-center justify-center rounded-full border border-[#1f5e5b]/45 bg-[#f8f4ec]/30 backdrop-blur-[2px] data-[mode=idle]:h-6 data-[mode=idle]:w-6 data-[mode=interactive]:h-9 data-[mode=interactive]:w-9 data-[mode=interactive]:border-[#c65d3b] data-[mode=interactive]:bg-[#c65d3b]/15 data-[mode=label]:h-10 data-[mode=label]:w-auto data-[mode=label]:px-3.5 data-[mode=label]:border-[#1f5e5b] data-[mode=label]:bg-[#132b2c]/92"
    >
      <span
        ref={labelRef}
        className="font-mono-hud text-[9px] uppercase tracking-[0.2em] text-[#f8f4ec]"
      />
    </div>
  );
}
