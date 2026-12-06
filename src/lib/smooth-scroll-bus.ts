import type Lenis from "lenis";

type RainListener = () => void;

let activeLenis: Lenis | null = null;
const rainListeners = new Set<RainListener>();
let pendingJumpTimer: number | null = null;

export function registerLenis(instance: Lenis | null) {
  activeLenis = instance;
}

export function subscribeRain(listener: RainListener): () => void {
  rainListeners.add(listener);
  return () => {
    rainListeners.delete(listener);
  };
}

export function triggerRain() {
  rainListeners.forEach((cb) => cb());
}

function jumpImmediateToTarget(targetEl: HTMLElement) {
  const targetY = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - 72);
  if (activeLenis) {
    activeLenis.scrollTo(targetY, { immediate: true, force: true });
  }
  window.scrollTo(0, targetY);
}

export function scrollToAnchor(
  hashSelector: string,
  options?: { mode?: "curtain" | "scroll" }
) {
  if (typeof window === "undefined") return;
  const cleanId = hashSelector.replace(/^\/?#/, "");
  const targetEl = document.getElementById(cleanId);
  if (!targetEl) return;

  if (pendingJumpTimer !== null) {
    window.clearTimeout(pendingJumpTimer);
    pendingJumpTimer = null;
  }

  const mode = options?.mode ?? "curtain";
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (mode === "scroll") {
    if (!prefersReduced) triggerRain();
    if (activeLenis && !prefersReduced) {
      activeLenis.scrollTo(targetEl, {
        duration: 1.15,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
      return;
    }
    targetEl.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
    return;
  }

  // Curtain transition: mask viewport with frosted glass, jump directly behind peak veil so zero intermediate sections animate past
  if (prefersReduced) {
    jumpImmediateToTarget(targetEl);
    return;
  }

  triggerRain();
  pendingJumpTimer = window.setTimeout(() => {
    pendingJumpTimer = null;
    jumpImmediateToTarget(targetEl);
  }, 230);
}
