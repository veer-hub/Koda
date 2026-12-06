"use client";

import { ArcGallery, type ArcItem } from "@/components/ui/arc-gallery";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Bespoke warm earthy architectural artworks tailored to each stage of koda (zero external CORS issues)
const SCENE_CARDS = [
  {
    title: "01 · Resume & 7-Stage Pool",
    caption:
      "Upload your PDF/DOCX resume first—extract structured proof-of-work and filter Indian startups strictly to suitable open roles across Ashby, Greenhouse, Lever & YC.",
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
      <text x="84" y="114" fill="#e79d83" font-family="monospace" font-size="16" letter-spacing="3.5">7-STAGE POOL · RESUME-FIRST FILTER</text>
      <text x="84" y="172" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Sarvam AI</text>
      <text x="276" y="172" fill="#a8bba3" font-family="monospace" font-size="16">ASHBY · VOICE AI</text>
      <text x="84" y="202" fill="#dce5d8" font-family="sans-serif" font-size="17">Full-Stack WebRTC, Rust Audio · Series A · Bengaluru</text>
      <line x1="84" y1="224" x2="556" y2="224" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="268" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Razorpay</text>
      <text x="276" y="268" fill="#e79d83" font-family="monospace" font-size="16">GREENHOUSE · FINTECH</text>
      <text x="84" y="298" fill="#dce5d8" font-family="sans-serif" font-size="17">Go Ledger Infra, Risk ML · Growth · Bengaluru</text>
      <line x1="84" y1="320" x2="556" y2="320" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="364" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">Composio</text>
      <text x="276" y="364" fill="#a8bba3" font-family="monospace" font-size="16">ASHBY · DEVTOOLS</text>
      <text x="84" y="394" fill="#dce5d8" font-family="sans-serif" font-size="17">Agent Toolkits, TypeScript SDK · Seed · Bengaluru</text>
      <line x1="84" y1="416" x2="556" y2="416" stroke="#f8f4ec" stroke-opacity="0.12"/>
      <text x="84" y="460" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">CRED</text>
      <text x="276" y="460" fill="#e79d83" font-family="monospace" font-size="16">LEVER · CONSUMER</text>
      <text x="84" y="490" fill="#dce5d8" font-family="sans-serif" font-size="17">High-Scale Kotlin, Design Systems · Bengaluru</text>
      <rect x="84" y="516" width="265" height="32" rx="16" fill="#c65d3b" fill-opacity="0.22"/>
      <text x="102" y="537" fill="#f8f4ec" font-family="monospace" font-size="14">SUITABLE OPEN ROLES ONLY</text>
    </svg>`),
  },
  {
    title: "02 · Domain Fit & Profiles",
    caption:
      "Semantic domain-cluster matching pairs AI, Cloud, Fintech & DevTools work with explainable 60/40 scoring, founder avatars or company logos, and verified public hooks.",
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
      <text x="100" y="122" fill="#1f5e5b" font-family="monospace" font-size="16" letter-spacing="3.5">DOMAIN CLUSTER + FOUNDER PROFILE</text>
      <text x="100" y="186" fill="#1e2421" font-family="sans-serif" font-size="50" font-weight="400">94 / 100 Match</text>
      <text x="488" y="180" fill="#c65d3b" font-family="monospace" font-size="18">AI &amp; CLOUD CLUSTER + AVATAR</text>
      <rect x="100" y="232" width="760" height="16" rx="8" fill="#efe9dc"/>
      <rect x="100" y="232" width="705" height="16" rx="8" fill="#c65d3b"/>
      <text x="100" y="276" fill="#1e2421" font-family="monospace" font-size="16">ACTIVE HIRING FIT + DOMAIN CLUSTER · 56 / 60 PTS</text>
      <text x="100" y="302" fill="#4e5852" font-family="sans-serif" font-size="17">Matches Python, PyTorch, AWS &amp; Voice AI role — filters unsuitable teams out</text>
      <rect x="100" y="336" width="760" height="16" rx="8" fill="#efe9dc"/>
      <rect x="100" y="336" width="695" height="16" rx="8" fill="#1f5e5b"/>
      <text x="100" y="380" fill="#1e2421" font-family="monospace" font-size="16">ALUMNI, PAST TEAMS &amp; ECOSYSTEM · 38 / 40 PTS</text>
      <text x="100" y="406" fill="#4e5852" font-family="sans-serif" font-size="17">Founder avatar / company logo + verified public hook + Bengaluru hub</text>
      <line x1="100" y1="436" x2="860" y2="436" stroke="#1e2421" stroke-opacity="0.12"/>
      <text x="100" y="476" fill="#1f5e5b" font-family="monospace" font-size="16">EXPLAINABLE RELEVANCE THESIS</text>
      <text x="100" y="514" fill="#1e2421" font-family="sans-serif" font-size="20">Clear reason why each founder belongs in your world</text>
    </svg>`),
  },
  {
    title: "03 · Smartwriter Personalisation",
    caption:
      "Generates 4 research-backed founder icebreakers, 3 voice tones, custom subject ideas, and natural proof-of-work drafts—checked by a zero-cliché quality linter.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <rect width="960" height="640" fill="#172f30"/>
      <rect x="54" y="64" width="852" height="512" rx="22" fill="#fdfbf7" stroke="#c65d3b" stroke-opacity="0.35" stroke-width="2"/>
      <text x="98" y="114" fill="#c65d3b" font-family="monospace" font-size="16" letter-spacing="3.5">SMARTWRITER PERSONALISATION · 3 VOICE TONES</text>
      <text x="98" y="168" fill="#1e2421" font-family="sans-serif" font-size="28" font-weight="500">Subject: Sub-300ms WebRTC &amp; Voice Studio</text>
      <rect x="98" y="204" width="764" height="58" rx="10" fill="#c65d3b" fill-opacity="0.14"/>
      <text x="118" y="232" fill="#1e2421" font-family="sans-serif" font-size="20">Hi Pratyush — saw Sarvam AI's Ashby note on low-latency browser audio.</text>
      <text x="118" y="254" fill="#c65d3b" font-family="monospace" font-size="13">ICEBREAKER VECTOR 1 OF 4 · PUBLIC ASHBY ROLE</text>
      <rect x="98" y="280" width="764" height="62" rx="10" fill="#a8bba3" fill-opacity="0.28"/>
      <text x="118" y="308" fill="#1e2421" font-family="sans-serif" font-size="20">Cut WebRTC jitter 42% across 18k daily voice calls using Next.js + Rust.</text>
      <text x="118" y="332" fill="#1f5e5b" font-family="monospace" font-size="13">NATURAL PROOF-OF-WORK · EXTRACTED FROM CV</text>
      <rect x="98" y="360" width="764" height="62" rx="10" fill="#efe9dc"/>
      <text x="118" y="388" fill="#1e2421" font-family="sans-serif" font-size="20">Put together a 90-second benchmark note — happy to share a brief chat?</text>
      <text x="118" y="412" fill="#4e5852" font-family="monospace" font-size="13">PEER BUILDER / ANALYTICAL / WARM DIRECT · REVIEW GATE</text>
      <line x1="98" y1="452" x2="862" y2="452" stroke="#1e2421" stroke-opacity="0.1"/>
      <text x="98" y="494" fill="#1f5e5b" font-family="monospace" font-size="18">SIGNAL DENSITY: 96%   ·   AI CLICHES: 0</text>
      <text x="98" y="530" fill="#4e5852" font-family="sans-serif" font-size="18">4 founder icebreakers + 3 subject ideas ready to edit</text>
    </svg>`),
  },
  {
    title: "04 · 8 Honest Email Statuses",
    caption:
      "Checks RFC syntax, disposable domains, live DNS MX/SPF/DMARC & public pages—saving an 8-field audit record per founder with explicit Approve/Reject review.",
    image: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
      <defs>
        <radialGradient id="g4" cx="25%" cy="80%" r="85%">
          <stop offset="0%" stop-color="#c65d3b" stop-opacity="0.45"/>
          <stop offset="55%" stop-color="#132b2c"/>
          <stop offset="100%" stop-color="#0b1a1b"/>
        </radialGradient>
      </defs>
      <rect width="960" height="640" fill="url(#g4)"/>
      <text x="72" y="102" fill="#e79d83" font-family="monospace" font-size="16" letter-spacing="3.5">HONEST EMAIL STATUSES &amp; 8-FIELD AUDIT</text>
      <rect x="72" y="128" width="816" height="122" rx="18" fill="#1b383a" stroke="#f8f4ec" stroke-opacity="0.16"/>
      <text x="108" y="176" fill="#f8f4ec" font-family="sans-serif" font-size="25" font-weight="500">PUBLISHED &amp; PROVIDER_VERIFIED</text>
      <text x="108" y="216" fill="#dce5d8" font-family="monospace" font-size="16">PUBLIC PAGE OR VERIFIER MATCH · SOURCE URL LOGGED</text>
      <rect x="72" y="274" width="816" height="122" rx="18" fill="#1b383a" stroke="#a8bba3" stroke-opacity="0.38"/>
      <text x="108" y="322" fill="#a8bba3" font-family="sans-serif" font-size="25" font-weight="500">DOMAIN_VALID &amp; INFERRED (UNCONFIRMED)</text>
      <text x="108" y="362" fill="#dce5d8" font-family="monospace" font-size="16">LIVE MX/SPF/DMARC CHECKED · NEVER FAKES MAILBOX CERTAINTY</text>
      <rect x="72" y="420" width="816" height="122" rx="18" fill="#c65d3b"/>
      <text x="108" y="468" fill="#fdfbf7" font-family="sans-serif" font-size="25" font-weight="500">SMTP_ACCEPTED · UNKNOWN · REJECTED</text>
      <text x="108" y="508" fill="#fdfbf7" fill-opacity="0.9" font-family="monospace" font-size="16">CATCH-ALL GUARD · HUMAN APPROVE / REJECT BEFORE SEND</text>
    </svg>`),
  },
  {
    title: "05 · Smart-Stop & UniBox",
    caption:
      "Track replies in a Manyreach-style unified inbox with 7-intent AI triage, snoozes & notes—paired with Woodpecker Day +3/+7/+14 follow-ups that Smart-Stop on reply.",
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
      <text x="112" y="138" fill="#c65d3b" font-family="monospace" font-size="16" letter-spacing="3.5">WOODPECKER FOLLOW-UPS + MANYREACH UNIBOX</text>
      <text x="112" y="206" fill="#1e2421" font-family="sans-serif" font-size="44" font-weight="400">Smart-Stop -&gt; UniBox</text>
      <text x="112" y="254" fill="#4e5852" font-family="sans-serif" font-size="22">Auto-triages replies and pauses follow-ups on reply, OOO, or bounce.</text>
      <rect x="112" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="136" y="346" fill="#1e2421" font-family="sans-serif" font-size="30" font-weight="500">7 Intents</text>
      <text x="136" y="378" fill="#4e5852" font-family="monospace" font-size="14">UNIBOX TRIAGE</text>
      <rect x="364" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="388" y="346" fill="#c65d3b" font-family="sans-serif" font-size="30" font-weight="500">3 Steps</text>
      <text x="388" y="378" fill="#4e5852" font-family="monospace" font-size="14">DAY +3/+7/+14</text>
      <rect x="616" y="294" width="224" height="106" rx="14" fill="#efe9dc"/>
      <text x="640" y="346" fill="#1f5e5b" font-family="sans-serif" font-size="30" font-weight="500">Auto-Stop</text>
      <text x="640" y="378" fill="#4e5852" font-family="monospace" font-size="14">SMART-STOP GUARD</text>
      <rect x="112" y="438" width="328" height="62" rx="31" fill="#132b2c"/>
      <text x="150" y="476" fill="#f8f4ec" font-family="sans-serif" font-size="21" font-weight="500">Start With Your Resume -&gt;</text>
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
            05 UNIBOX &amp; FOLLOW-UP
          </span>
        </div>
      </ArcGallery>
    </div>
  );
}
