"use client";

import { ArcGallery, type ArcItem } from "@/components/ui/arc-gallery";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Bespoke warm earthy architectural artworks tailored to each stage of koda (zero external CORS issues)
const SCENE_CARDS = [
  {
    title: "01 · Discover",
    caption:
      "48+ curated Indian startups and 12 live Ashby, Greenhouse & Lever engineering boards synced with stack, stage & Bengaluru/NCR hub signals.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <defs>
        <radialGradient id="g1" cx="74%" cy="28%" r="74%">
          <stop offset="0%" stop-color="#c65d3b" stop-opacity="0.52"/>
          <stop offset="56%" stop-color="#1f5e5b" stop-opacity="0.74"/>
          <stop offset="100%" stop-color="#0d2122"/>
        </radialGradient>
      </defs>
      <rect width="960" height="640" fill="url(#g1)"/>
      <circle cx="710" cy="300" r="195" fill="none" stroke="#f8f4ec" stroke-opacity="0.18" stroke-width="1.5"/>
      <circle cx="710" cy="300" r="132" fill="none" stroke="#e79d83" stroke-opacity="0.48" stroke-width="1.5"/>
      <circle cx="710" cy="300" r="70" fill="none" stroke="#a8bba3" stroke-opacity="0.65" stroke-width="1.5"/>
      <circle cx="710" cy="300" r="12" fill="#c65d3b"/>
      <circle cx="808" cy="216" r="7" fill="#f8f4ec"/>
      <circle cx="622" cy="384" r="6" fill="#a8bba3"/>
      <rect x="52" y="68" width="538" height="504" rx="20" fill="#132b2c" fill-opacity="0.92" stroke="#f8f4ec" stroke-opacity="0.16"/>
      <text x="84" y="114" fill="#e79d83" font-family="monospace" font-size="16" letter-spacing="3.5">LIVE ATS INDEX · 48 STARTUPS · 63 FOUNDERS</text>
      <text x="84" y="172" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Sarvam AI</text>
      <text x="276" y="172" fill="#a8bba3" font-family="monospace" font-size="16">ASHBY · 9 OPEN</text>
      <text x="84" y="202" fill="#dce5d8" font-family="sans-serif" font-size="17">Full-Stack WebRTC, Rust Audio · Series A · Bengaluru</text>
      <line x1="84" y1="224" x2="556" y2="224" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="268" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Razorpay</text>
      <text x="276" y="268" fill="#e79d83" font-family="monospace" font-size="16">GREENHOUSE · 14 OPEN</text>
      <text x="84" y="298" fill="#dce5d8" font-family="sans-serif" font-size="17">Go Ledger Infra, Risk ML · Growth · Bengaluru</text>
      <line x1="84" y1="320" x2="556" y2="320" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="364" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Composio</text>
      <text x="276" y="364" fill="#a8bba3" font-family="monospace" font-size="16">ASHBY · 6 OPEN</text>
      <text x="84" y="394" fill="#dce5d8" font-family="sans-serif" font-size="17">Agent Toolkits, TypeScript SDK · Seed · Bengaluru</text>
      <line x1="84" y1="416" x2="556" y2="416" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="460" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">CRED</text>
      <text x="276" y="460" fill="#e79d83" font-family="monospace" font-size="16">LEVER · 11 OPEN</text>
      <text x="84" y="490" fill="#dce5d8" font-family="sans-serif" font-size="17">High-Scale Kotlin, Design Systems · Bengaluru</text>
      <rect x="84" y="516" width="230" height="32" rx="16" fill="#c65d3b" fill-opacity="0.22"/>
      <text x="102" y="537" fill="#f8f4ec" font-family="monospace" font-size="14">PUBLIC READ-ONLY BOARD SYNC</text>
    </svg>`),
  },
  {
    title: "02 · Match",
    caption:
      "Transparent 60/40 founder scoring engine: 60 pts active hiring & stack overlap plus 40 pts alumni, past teams & hub warmth—no black-box rankings.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <defs>
        <linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#193a3b"/>
          <stop offset="100%" stop-color="#0b1a1b"/>
        </linearGradient>
      </defs>
      <rect width="960" height="640" fill="url(#g2)"/>
      <circle cx="780" cy="180" r="190" fill="#c65d3b" fill-opacity="0.18"/>
      <rect x="56" y="68" width="848" height="504" rx="22" fill="#f8f4ec"/>
      <text x="100" y="122" fill="#1f5e5b" font-family="monospace" font-size="16" letter-spacing="3.5">DETERMINISTIC 60 / 40 RANKING</text>
      <text x="100" y="186" fill="#1e2421" font-family="sans-serif" font-size="50" font-weight="400">94 / 100 Match</text>
      <text x="488" y="180" fill="#c65d3b" font-family="monospace" font-size="18">RANK #1 · SARVAM AI CO-FOUNDER</text>
      <rect x="100" y="232" width="760" height="16" rx="8" fill="#efe9dc"/>
      <rect x="100" y="232" width="705" height="16" rx="8" fill="#c65d3b"/>
      <text x="100" y="276" fill="#1e2421" font-family="monospace" font-size="16">ACTIVE HIRING FIT + STACK OVERLAP · 56 / 60 PTS</text>
      <text x="100" y="302" fill="#4e5852" font-family="sans-serif" font-size="17">Matches Next.js, WebRTC, Python ASR &amp; active Ashby Full-Stack req</text>
      <rect x="100" y="336" width="760" height="16" rx="8" fill="#efe9dc"/>
      <rect x="100" y="336" width="695" height="16" rx="8" fill="#1f5e5b"/>
      <text x="100" y="380" fill="#1e2421" font-family="monospace" font-size="16">ALUMNI, PAST TEAMS &amp; HUB WARMTH · 38 / 40 PTS</text>
      <text x="100" y="406" fill="#4e5852" font-family="sans-serif" font-size="17">IIT Madras peer graph + prior B2B voice startup + Bengaluru base</text>
      <line x1="100" y1="436" x2="860" y2="436" stroke="#1e2421" stroke-opacity="0.12"/>
      <text x="100" y="476" fill="#1f5e5b" font-family="monospace" font-size="16">NEXT TOP MATCHES FROM UPLOADED CV</text>
      <text x="100" y="514" fill="#1e2421" font-family="sans-serif" font-size="20">#2 Composio · 91/100 (TS Agents)   ·   #3 Neysa AI · 88/100 (GPU Infra)</text>
    </svg>`),
  },
  {
    title: "03 · Personalize",
    caption:
      "Generates tight 90-word cold notes grounded in live ATS requisitions and your measurable CV metrics—audited by a 100-point linter with 0 clichés.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <rect width="960" height="640" fill="#172f30"/>
      <rect x="54" y="64" width="852" height="512" rx="22" fill="#fdfbf7" stroke="#c65d3b" stroke-opacity="0.35" stroke-width="2"/>
      <text x="98" y="114" fill="#c65d3b" font-family="monospace" font-size="16" letter-spacing="3.5">SPAN CITATION BINDING · 0 CLICHES · 88 WORDS</text>
      <text x="98" y="168" fill="#1e2421" font-family="sans-serif" font-size="28" font-weight="500">Subject: Voice AI Studio x Sub-300ms WebRTC</text>
      <rect x="98" y="204" width="764" height="58" rx="10" fill="#c65d3b" fill-opacity="0.14"/>
      <text x="118" y="232" fill="#1e2421" font-family="sans-serif" font-size="20">Hi Pratyush — saw Sarvam AI's Ashby note on low-latency browser audio.</text>
      <text x="118" y="254" fill="#c65d3b" font-family="monospace" font-size="13">BOUND TO SOURCE: ASHBY REQ #FS-WEBRTC-04</text>
      <rect x="98" y="280" width="764" height="62" rx="10" fill="#a8bba3" fill-opacity="0.28"/>
      <text x="118" y="308" fill="#1e2421" font-family="sans-serif" font-size="20">Cut WebRTC jitter 42% across 18k daily voice calls using Next.js + Rust.</text>
      <text x="118" y="332" fill="#1f5e5b" font-family="monospace" font-size="13">BOUND TO PROOF: CV BULLET #2 (VERIFIED METRIC)</text>
      <rect x="98" y="360" width="764" height="62" rx="10" fill="#efe9dc"/>
      <text x="118" y="388" fill="#1e2421" font-family="sans-serif" font-size="20">Built a 90-second audio benchmark PR for Bulbul-v2 — mind if I share it?</text>
      <text x="118" y="412" fill="#4e5852" font-family="monospace" font-size="13">CLEAR ASK · ZERO FLUFF · NO "HOPE THIS FINDS YOU WELL"</text>
      <line x1="98" y1="452" x2="862" y2="452" stroke="#1e2421" stroke-opacity="0.1"/>
      <text x="98" y="494" fill="#1f5e5b" font-family="monospace" font-size="18">PRE-SEND LINT SCORE: 98 / 100   ·   SPAM TRIGGERS: 0</text>
      <text x="98" y="530" fill="#4e5852" font-family="sans-serif" font-size="18">Auto-replaces generic phrasing before any draft reaches your outbox</text>
    </svg>`),
  },
  {
    title: "04 · Connect",
    caption:
      "Read-only DNS MX/SPF/DMARC domain checks, multi-tenant OAuth drafts, and hard SAFE_ASSIGNMENT_MODE routing that keeps every test inside your inbox.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <defs>
        <radialGradient id="g4" cx="25%" cy="80%" r="85%">
          <stop offset="0%" stop-color="#c65d3b" stop-opacity="0.45"/>
          <stop offset="55%" stop-color="#132b2c"/>
          <stop offset="100%" stop-color="#0b1a1b"/>
        </radialGradient>
      </defs>
      <rect width="960" height="640" fill="url(#g4)"/>
      <text x="72" y="102" fill="#e79d83" font-family="monospace" font-size="16" letter-spacing="3.5">DELIVERABILITY + SAFE INBOX TELEMETRY</text>
      <rect x="72" y="128" width="816" height="122" rx="18" fill="#1b383a" stroke="#f8f4ec" stroke-opacity="0.16"/>
      <text x="108" y="176" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Safe Test Guard -&gt; self.inbox@domain</text>
      <text x="108" y="216" fill="#dce5d8" font-family="monospace" font-size="16">SAFE_ASSIGNMENT_MODE=true · ZERO ACCIDENTAL FOUNDER SENDS</text>
      <rect x="72" y="274" width="816" height="122" rx="18" fill="#1b383a" stroke="#a8bba3" stroke-opacity="0.38"/>
      <text x="108" y="322" fill="#a8bba3" font-family="sans-serif" font-size="25" font-weight="500">SPF, DMARC &amp; MX Read-Only Check · 99% Health</text>
      <text x="108" y="362" fill="#dce5d8" font-family="monospace" font-size="16">GOOGLE WORKSPACE MX · CATCH-ALL RISK FLAGGED &lt;2% BOUNCE</text>
      <rect x="72" y="420" width="816" height="122" rx="18" fill="#c65d3b"/>
      <text x="108" y="468" fill="#fdfbf7" font-family="sans-serif" font-size="25" font-weight="500">Founder Reply Polled · Day +4 Bump Queued</text>
      <text x="108" y="508" fill="#fdfbf7" fill-opacity="0.9" font-family="monospace" font-size="16">GMAIL &amp; MICROSOFT GRAPH PKCE · THREAD ID TRACKED</text>
    </svg>`),
  },
  {
    title: "05 · Take Action",
    caption:
      "Runs straight from PDF/DOCX upload with zero mandatory API keys—explore 48 startups, 63 verified founders & live ATS openings right in the database.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <defs>
        <linearGradient id="g5" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#c65d3b"/>
          <stop offset="52%" stop-color="#8b4634"/>
          <stop offset="100%" stop-color="#132b2c"/>
        </linearGradient>
      </defs>
      <rect width="960" height="640" fill="url(#g5)"/>
      <rect x="64" y="76" width="832" height="488" rx="26" fill="#f8f4ec" fill-opacity="0.97"/>
      <text x="112" y="138" fill="#c65d3b" font-family="monospace" font-size="16" letter-spacing="3.5">ZERO MANDATORY API KEYS · INSTANT SANDBOX</text>
      <text x="112" y="206" fill="#1e2421" font-family="sans-serif" font-size="44" font-weight="400">Upload CV -&gt; Open Database</text>
      <text x="112" y="254" fill="#4e5852" font-family="sans-serif" font-size="22">Local PDF/DOCX parser extracts skills, metrics &amp; domain fit in &lt;2s.</text>
      <rect x="112" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="136" y="346" fill="#1e2421" font-family="sans-serif" font-size="34" font-weight="500">48</text>
      <text x="136" y="378" fill="#4e5852" font-family="monospace" font-size="14">INDIAN STARTUPS</text>
      <rect x="364" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="388" y="346" fill="#c65d3b" font-family="sans-serif" font-size="34" font-weight="500">63</text>
      <text x="388" y="378" fill="#4e5852" font-family="monospace" font-size="14">VERIFIED FOUNDERS</text>
      <rect x="616" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="640" y="346" fill="#1f5e5b" font-family="sans-serif" font-size="34" font-weight="500">12</text>
      <text x="640" y="378" fill="#4e5852" font-family="monospace" font-size="14">LIVE ATS FEEDS</text>
      <rect x="112" y="438" width="328" height="62" rx="31" fill="#132b2c"/>
      <text x="150" y="476" fill="#f8f4ec" font-family="sans-serif" font-size="21" font-weight="500">Open Startup Database -&gt;</text>
    </svg>`),
  },
];

const ARC_ITEMS: ArcItem[] = SCENE_CARDS.map((card) => ({
  image: card.image,
  title: card.title,
  caption: card.caption,
}));

export function ScrollStorySection() {
  return (
    <div className="relative bg-[#132b2c] text-[#f8f4ec] overflow-x-clip">
      <ArcGallery
        items={ARC_ITEMS}
        loop={false}
        scrollLength={3.4}
        curve={1.05}
        split={0.95}
        parallax={1}
        ratio={1.48}
        accent="#f8f4ec"
        ink="rgba(220, 229, 216, 0.84)"
        titleWeight={500}
        captionWeight={400}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto max-w-[1380px] px-5 pt-[10svh] sm:px-8">
          <div className="space-y-2.5">
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#e79d83] block">
              04 — 06 / STORY ARC
            </span>
            <h2 className="text-[clamp(1.9rem,3.8vw,2.9rem)] leading-[1.08] font-light tracking-[-0.03em] text-[#f8f4ec]">
              Five Stages,{" "}
              <span className="font-serif-editorial italic text-[#a8bba3]">In Motion.</span>{" "}
              <span className="text-[#8ba19b] pointer-coarse:hidden text-[0.72em]">
                Scroll or Drag.
              </span>
              <span className="hidden text-[#8ba19b] pointer-coarse:inline text-[0.72em]">
                Scroll or Swipe.
              </span>
            </h2>
          </div>
        </div>

        {/* Bottom Scroll-Managed Story Arc Progress Bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-7 z-10 mx-auto max-w-[1380px] px-5 sm:px-8 flex items-center justify-between gap-4">
          <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#a8bba3]">
            01 DISCOVER
          </span>
          <div className="relative h-[2px] flex-1 max-w-[260px] overflow-hidden rounded-full bg-[#f8f4ec]/[0.14]">
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-[#c65d3b] via-[#e79d83] to-[#a8bba3]"
              style={{ transform: "scaleX(var(--arc-p, 0))" }}
            />
          </div>
          <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#e79d83]">
            05 TAKE ACTION
          </span>
        </div>
      </ArcGallery>
    </div>
  );
}
