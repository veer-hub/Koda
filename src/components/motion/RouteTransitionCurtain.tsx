"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type TransitionPhase = "idle" | "covering" | "revealing";

type TransitionListener = () => void;
const transitionListeners = new Set<TransitionListener>();

function emitTransitionStart() {
  transitionListeners.forEach((fn) => fn());
}

/**
 * Smoothly raises a frosted cream-sage transition veil over the current page
 * (giving outgoing WebGL scenes time to step back) before pushing the next route.
 */
export function navigateWithTransition(
  router: { push: (href: string) => void },
  href: string
) {
  if (typeof window === "undefined") {
    router.push(href);
    return;
  }

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const targetPath = href.split("?")[0].split("#")[0] || "/";
  const currentPath = window.location.pathname || "/";

  if (prefersReduced || targetPath === currentPath) {
    router.push(href);
    return;
  }

  emitTransitionStart();
  window.setTimeout(() => {
    router.push(href);
  }, 210);
}

/**
 * Root-level non-wrapping frosted glass curtain that softens route switches
 * (especially `/` <-> `/auth` where interactive WebGL strata mount/unmount)
 * without ever breaking `position: sticky` or Lenis scroll containers.
 */
export function RouteTransitionCurtain() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const phaseRef = useRef<TransitionPhase>("idle");
  const prevPathRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const updatePhase = (next: TransitionPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    const onStart = () => {
      clearTimers();
      updatePhase("covering");
      // Safety fallback in case navigation is aborted or resolves to same pathname
      const safetyId = window.setTimeout(() => {
        updatePhase("revealing");
        const endId = window.setTimeout(() => updatePhase("idle"), 480);
        timersRef.current.push(endId);
      }, 1400);
      timersRef.current.push(safetyId);
    };

    transitionListeners.add(onStart);
    return () => {
      transitionListeners.delete(onStart);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      clearTimers();
      const resetId = window.setTimeout(() => updatePhase("idle"), 0);
      timersRef.current.push(resetId);
      return;
    }

    clearTimers();

    if (phaseRef.current === "covering") {
      // Allow incoming route + WebGL first frame to paint cleanly behind veil before dissolving
      const revealId = window.setTimeout(() => {
        updatePhase("revealing");
        const idleId = window.setTimeout(() => updatePhase("idle"), 480);
        timersRef.current.push(idleId);
      }, 140);
      timersRef.current.push(revealId);
    } else {
      // Handle browser back/forward or plain <Link> navigation gracefully
      const startId = window.setTimeout(() => {
        updatePhase("covering");
        const revealId = window.setTimeout(() => {
          updatePhase("revealing");
          const idleId = window.setTimeout(() => updatePhase("idle"), 440);
          timersRef.current.push(idleId);
        }, 60);
        timersRef.current.push(revealId);
      }, 0);
      timersRef.current.push(startId);
    }
  }, [pathname]);

  if (phase === "idle") return null;

  const isVisible = phase === "covering";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] transition-[opacity,backdrop-filter] ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={{
        opacity: isVisible ? 1 : 0,
        transitionDuration: isVisible ? "220ms" : "480ms",
        backdropFilter: isVisible ? "blur(20px) saturate(112%)" : "blur(0px) saturate(100%)",
        WebkitBackdropFilter: isVisible ? "blur(20px) saturate(112%)" : "blur(0px) saturate(100%)",
        background:
          "linear-gradient(135deg, rgba(248, 244, 236, 0.94) 0%, rgba(239, 233, 220, 0.96) 52%, rgba(220, 229, 216, 0.92) 100%)",
      }}
    />
  );
}
