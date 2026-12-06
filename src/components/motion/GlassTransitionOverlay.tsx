"use client";

import { useEffect, useRef, useState } from "react";
import { subscribeRain } from "@/lib/smooth-scroll-bus";

/**
 * Full-viewport warm frosted glass veil + diagonal specular sheen
 * that smoothly conceals direct jumps from navigation so intermediate sections
 * never scrub or flash past.
 */
export function GlassTransitionOverlay() {
  const [pulseKey, setPulseKey] = useState(0);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    return subscribeRain(() => {
      setPulseKey((k) => k + 1);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => {
        setPulseKey(0);
      }, 840);
    });
  }, []);

  if (pulseKey === 0) return null;

  return (
    <div
      key={pulseKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[75] overflow-hidden"
    >
      <style>{`
        @keyframes kodaGlassVeil {
          0% {
            opacity: 0;
            backdrop-filter: blur(0px) saturate(100%);
            -webkit-backdrop-filter: blur(0px) saturate(100%);
          }
          26% {
            opacity: 1;
            backdrop-filter: blur(22px) saturate(118%);
            -webkit-backdrop-filter: blur(22px) saturate(118%);
          }
          44% {
            opacity: 1;
            backdrop-filter: blur(22px) saturate(118%);
            -webkit-backdrop-filter: blur(22px) saturate(118%);
          }
          100% {
            opacity: 0;
            backdrop-filter: blur(0px) saturate(100%);
            -webkit-backdrop-filter: blur(0px) saturate(100%);
          }
        }
        @keyframes kodaGlassSheen {
          0% {
            transform: translate3d(-125%, 0, 0) skewX(-18deg);
            opacity: 0;
          }
          32% {
            opacity: 0.78;
          }
          100% {
            transform: translate3d(135%, 0, 0) skewX(-18deg);
            opacity: 0;
          }
        }
      `}</style>

      {/* Dense warm frosted glass veil peaking across the 230ms jump window */}
      <div
        className="absolute inset-0 bg-[linear-gradient(135deg,rgba(248,244,236,0.92),rgba(239,233,220,0.94),rgba(220,229,216,0.90))]"
        style={{
          animation: "kodaGlassVeil 780ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
      />

      {/* Specular Apple-glass light ribbon */}
      <div
        className="absolute inset-y-[-10%] left-0 w-[44vw] bg-[linear-gradient(90deg,transparent,rgba(253,251,247,0.52),rgba(231,157,131,0.18),transparent)] will-change-transform"
        style={{
          animation: "kodaGlassSheen 760ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
      />
    </div>
  );
}
