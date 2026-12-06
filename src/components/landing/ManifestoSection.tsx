"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import type { City, Founder, Startup } from "@/types/domain";

gsap.registerPlugin(ScrollTrigger);

const HUBS: City[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad"];

const MANIFESTO_WORDS =
  "Most cold emails vanish because they read like mass templates. Founders reply when your note proves you noticed their live hiring signal, studied their product edge, and shipped relevant proof-of-work.".split(
    " "
  );

export function ManifestoSection() {
  const manifestoRef = useRef<HTMLDivElement>(null);
  const [activeHub, setActiveHub] = useState<City>("Bengaluru");
  const [startups, setStartups] = useState<Startup[]>(() => startupsRaw as Startup[]);
  const [founders, setFounders] = useState<Founder[]>(() => foundersRaw as Founder[]);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "live">("idle");
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  const totalStartups = startups.length;
  const totalFounders = founders.length;
  const liveAtsCount = useMemo(() => startups.filter((s) => Boolean(s.ats_source)).length, [startups]);

  const hubStartups = useMemo(
    () =>
      startups
        .filter((s) => s.city === activeHub)
        .sort((a, b) => Number(Boolean(b.ats_source)) - Number(Boolean(a.ats_source)))
        .slice(0, 4),
    [startups, activeHub]
  );

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function refreshTelemetry() {
      setSyncState("syncing");
      try {
        const snapshotRes = await fetch("/api/sync-signals", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (snapshotRes.ok && !cancelled) {
          const snapshot = await snapshotRes.json();
          if (Array.isArray(snapshot?.startups) && snapshot.startups.length > 0) {
            setStartups(snapshot.startups as Startup[]);
          }
          if (Array.isArray(snapshot?.founders) && snapshot.founders.length > 0) {
            setFounders(snapshot.founders as Founder[]);
          }
        }

        const syncRes = await fetch("/api/sync-signals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "sync" }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (syncRes.ok && !cancelled) {
          const synced = await syncRes.json();
          if (Array.isArray(synced?.startups) && synced.startups.length > 0) {
            setStartups(synced.startups as Startup[]);
          }
          if (Array.isArray(synced?.founders) && synced.founders.length > 0) {
            setFounders(synced.founders as Founder[]);
          }
          setSyncState("live");
          setSyncedAt(
            new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        } else if (!cancelled) {
          setSyncState("idle");
        }
      } catch {
        if (!cancelled) {
          setSyncState("idle");
        }
      }
    }

    refreshTelemetry();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const el = manifestoRef.current;
    if (!el) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const words = el.querySelectorAll("[data-manifesto-word]");
      gsap.fromTo(
        words,
        { color: "#8d988b" },
        {
          color: "#1e2421",
          stagger: 0.04,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 80%",
            end: "bottom 52%",
            scrub: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section id="story" className="relative text-[#1e2421]">
      {/* Translucent Atmospheric Wash starting at 0% opacity so Section 01 -> 02 has zero seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,rgba(248,244,236,0.52)_12%,rgba(248,244,236,0.78)_44%,rgba(248,244,236,0.68)_100%)]"
      />

      {/* 02. Interactive Network Telemetry & Regional Hub Selector */}
      <div className="relative z-10 mx-auto max-w-[1380px] px-5 sm:px-8 py-24 sm:py-28">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-[#1e2421]/[0.12]">
          <div className="space-y-3 max-w-2xl">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
              02 / THE NETWORK MAP
            </span>
            <h2 className="text-[32px] sm:text-[44px] font-light tracking-[-0.03em] leading-[1.08]">
              Real-time hiring telemetry across India&apos;s startup corridors.
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-6 sm:gap-10">
            <div>
              <div className="text-[28px] sm:text-[36px] font-light tabular-nums tracking-[-0.03em] text-[#1e2421]">
                {totalStartups}
              </div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#4e5852] mt-1">
                INDIAN STARTUPS
              </div>
            </div>
            <div>
              <div className="text-[28px] sm:text-[36px] font-light tabular-nums tracking-[-0.03em] text-[#1f5e5b]">
                {totalFounders}
              </div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#4e5852] mt-1">
                FOUNDER PROFILES
              </div>
            </div>
            <div>
              <div className="text-[28px] sm:text-[36px] font-light tabular-nums tracking-[-0.03em] text-[#c65d3b]">
                {liveAtsCount}
              </div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#4e5852] mt-1">
                LIVE ATS BOARDS
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Hub Switcher Row */}
        <div className="pt-8 grid grid-cols-1 lg:grid-cols-[0.42fr_0.58fr] gap-8 items-start pointer-events-auto">
          <div className="space-y-2 rounded-2xl bg-[#f8f4ec]/80 backdrop-blur-md p-4 border border-[#1e2421]/[0.08]">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.18em] text-[#4e5852] block mb-3">
              SELECT CORRIDOR TO INSPECT LIVE NODES
            </span>
            <div className="divide-y divide-[#1e2421]/[0.1] border-y border-[#1e2421]/[0.1]">
              {HUBS.map((hub) => {
                const active = activeHub === hub;
                const count = startups.filter((s) => s.city === hub).length;
                return (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => setActiveHub(hub)}
                    className="w-full py-3.5 px-2 flex items-center justify-between text-left transition-colors duration-200 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className="h-2 w-2 rounded-full transition-colors"
                        style={{
                          backgroundColor: active ? "#c65d3b" : "rgba(30, 36, 33, 0.22)",
                        }}
                      />
                      <span
                        className="text-[16px] font-medium tracking-[-0.015em]"
                        style={{ color: active ? "#1e2421" : "#4e5852" }}
                      >
                        {hub}
                      </span>
                    </span>
                    <span className="font-mono-hud text-[12px] text-[#7b857e] tabular-nums">
                      {count} startups
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#fdfbf7]/92 backdrop-blur-md border border-[#1e2421]/[0.12] p-6 space-y-4 shadow-[0_14px_36px_-18px_rgba(30,36,33,0.16)]">
            <div className="flex items-center justify-between border-b border-[#1e2421]/[0.1] pb-3">
              <span className="font-mono-hud text-[11px] uppercase tracking-[0.18em] text-[#4e5852]">
                ACTIVE SIGNALS · {activeHub}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-hud text-[11px] text-[#1f5e5b]">
                <span
                  className={`h-1.5 w-1.5 rounded-full bg-[#1f5e5b]${
                    syncState === "syncing" ? " animate-pulse" : ""
                  }`}
                />
                {syncState === "syncing"
                  ? `SYNCING LIVE · ${activeHub.toUpperCase()}`
                  : syncedAt
                    ? `LIVE SYNCED ${syncedAt} · ${activeHub.toUpperCase()}`
                    : `PUBLIC SIGNALS · ${activeHub.toUpperCase()}`}
              </span>
            </div>

            <div className="divide-y divide-[#1e2421]/[0.08]">
              {hubStartups.map((st) => (
                <div
                  key={st.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-medium text-[#1e2421]">{st.name}</span>
                      <span className="font-mono-hud text-[11px] text-[#7b857e]">
                        {st.stage} · {st.sector}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#4e5852] mt-0.5 line-clamp-1">
                      {st.active_needs[0]?.title || st.one_liner}
                    </p>
                  </div>
                  <span className="font-mono-hud text-[11px] text-[#c65d3b] shrink-0">
                    {st.ats_source ? `${st.ats_source.provider.toUpperCase()} LIVE` : "PUBLIC SIGNAL"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 03. Open Foreground Manifesto Statement merging smoothly into Deep Botanical Teal Section 04 below */}
      <div
        ref={manifestoRef}
        className="relative z-20 pointer-events-auto pt-24 sm:pt-36 pb-40 sm:pb-52 px-5 sm:px-8 bg-[linear-gradient(to_bottom,transparent_0%,rgba(248,244,236,0.72)_32%,rgba(248,244,236,0.82)_74%,#132b2c_100%)]"
      >
        <div className="relative z-20 mx-auto max-w-[1040px] space-y-8">
          <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#c65d3b] block">
            03 / THE PROBLEM &amp; OPPORTUNITY
          </span>

          <p className="text-[28px] sm:text-[44px] lg:text-[52px] font-light leading-[1.2] tracking-[-0.03em]">
            {MANIFESTO_WORDS.map((word, idx) => (
              <span
                key={idx}
                data-manifesto-word
                className="inline-block mr-[0.26em] text-[#8d988b] motion-reduce:text-[#1e2421]"
              >
                {word}
              </span>
            ))}
          </p>

          <p className="text-[16px] sm:text-[18px] text-[#4e5852] max-w-2xl leading-[1.6]">
            Engineered to replace generic outreach with{" "}
            <span className="text-[#1f5e5b] font-medium">verifiable signal intelligence</span>.
          </p>
        </div>
      </div>
    </section>
  );
}
