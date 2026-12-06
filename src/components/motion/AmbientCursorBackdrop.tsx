"use client";

import { useEffect, useRef } from "react";

interface AmbientCursorBackdropProps {
  tone?: "deal" | "light";
}

/**
 * Lightweight sibling cursor-reactive Terracotta/Sage atmospheric glow that
 * extends CardDeal's warm spotlight seamlessly across downstream sections.
 */
export function AmbientCursorBackdrop({ tone = "light" }: AmbientCursorBackdropProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = layerRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ptr = {
      clientX: window.innerWidth * 0.5,
      clientY: window.innerHeight * 0.3,
      gx: window.innerWidth * 0.5,
      gy: 240,
      tx: window.innerWidth * 0.5,
      ty: 240,
    };

    let raf = 0;
    let running = false;
    let visible = true;
    let then = performance.now();

    const updateTargets = () => {
      const rect = el.getBoundingClientRect();
      ptr.tx = ptr.clientX - rect.left;
      ptr.ty = ptr.clientY - rect.top;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      updateTargets();

      const k = 1 - Math.exp(-dt * 6);
      ptr.gx += (ptr.tx - ptr.gx) * k;
      ptr.gy += (ptr.ty - ptr.gy) * k;

      el.style.setProperty("--gx", `${ptr.gx.toFixed(1)}px`);
      el.style.setProperty("--gy", `${ptr.gy.toFixed(1)}px`);

      const dist = Math.abs(ptr.tx - ptr.gx) + Math.abs(ptr.ty - ptr.gy);
      if (visible && dist > 0.6) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (running || !visible) return;
      running = true;
      then = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      ptr.clientX = e.clientX;
      ptr.clientY = e.clientY;
      if (!visible) return;
      wake();
    };

    const onScroll = () => {
      if (!visible) return;
      wake();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      },
      { rootMargin: "180px" }
    );
    io.observe(el);

    updateTargets();
    ptr.gx = ptr.tx;
    ptr.gy = ptr.ty;
    el.style.setProperty("--gx", `${ptr.gx.toFixed(1)}px`);
    el.style.setProperty("--gy", `${ptr.gy.toFixed(1)}px`);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const gradient =
    tone === "deal"
      ? "radial-gradient(circle 34vmax at var(--gx, 50%) var(--gy, 20%), color-mix(in srgb, #c65d3b 85%, #f8f4ec) 0%, color-mix(in srgb, #c65d3b 38%, transparent) 38%, transparent 70%)"
      : "radial-gradient(circle 34vmax at var(--gx, 50%) var(--gy, 22%), rgba(198,93,59,0.20) 0%, rgba(231,157,131,0.12) 36%, rgba(168,187,163,0.06) 58%, transparent 74%)";

  const maskClass =
    tone === "deal"
      ? "[mask-image:linear-gradient(to_bottom,black_0%,black_78%,transparent_100%)]"
      : "[mask-image:linear-gradient(to_bottom,black_0%,black_86%,transparent_100%)]";

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${maskClass}`}
      style={{ background: gradient }}
    />
  );
}
