"use client";

import { Clock, MailCheck, ShieldCheck, Sparkles } from "lucide-react";
import { CardDeal, type DealCard } from "@/components/ui/card-deal";

const CRM_MILESTONES = [
  {
    index: "01",
    title: "Research-Led Emails",
    line: "Researches the founder and startup, finds one genuine connection to your work, and writes 3 distinct human drafts.",
    tag: "3 Approaches · 6 Tones",
    Icon: Sparkles,
  },
  {
    index: "02",
    title: "Fact & Email Audit",
    line: "Verifies every claim in your draft against real sources and audits recipient emails across 8 transparent statuses.",
    tag: "Zero Fabricated Claims",
    Icon: ShieldCheck,
  },
  {
    index: "03",
    title: "Smart Reply Inbox",
    line: "Sorts founder replies into 7 intents (Interested, Question, Later, OOO, Bounce) across local preview & optional OAuth inbox sync.",
    tag: "7-Intent Reply Triage",
    Icon: MailCheck,
  },
  {
    index: "04",
    title: "Smart-Stop Follow-Ups",
    line: "Stages human-reviewed Day +3, Day +7, and Day +14 follow-up drafts with a Smart-Stop guard on any reply or bounce.",
    tag: "Human-Reviewed Cadence",
    Icon: Clock,
  },
];

const CRM_CARDS: DealCard[] = CRM_MILESTONES.map((item) => {
  const Icon = item.Icon;
  return {
    label: `${item.title}: ${item.line}`,
    content: (
      <div className="h-full w-full bg-[var(--deal-bg,#fdfbf7)] text-[var(--deal-ink,#1e2421)] [container-type:size]">
        <div className="flex h-full flex-col justify-between p-[6.5cqw]">
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono-hud text-[3.4cqw] uppercase tracking-[0.18em] text-[var(--deal-mute,#7b857e)]">
              STAGE {item.index}
            </span>
            <Icon className="h-[5.5cqw] w-[5.5cqw] text-[var(--deal-ink,#c65d3b)]" />
          </div>

          <div className="space-y-[2cqw]">
            <div
              role="presentation"
              className="text-[8.2cqw] leading-[1.02] font-light tracking-[-0.03em]"
            >
              {item.title}
            </div>
            <div
              role="presentation"
              className="max-w-[82%] text-[3.7cqw] leading-[1.4] text-[var(--deal-mute,#4e5852)]"
            >
              {item.line}
            </div>
          </div>

          <div className="font-mono-hud text-[3.2cqw] uppercase tracking-[0.14em] text-[var(--deal-mute,#1f5e5b)]">
            {item.tag}
          </div>
        </div>
      </div>
    ),
  };
});

export function CrmDealSection() {
  return (
    <div className="relative bg-[#132b2c] text-[#f8f4ec]">
      <CardDeal
        cards={CRM_CARDS}
        columns={2}
        aspect={0.62}
        radius={22}
        length={2.3}
        tint="#c65d3b"
        tintInk="#fdfbf7"
        shade="#0c1d1e"
        curl={78}
      >
        {/* Deep Botanical Teal base + rising Terracotta & Soft Sage warmth */}
        <div className="absolute inset-0 bg-[#132b2c]" />
        <div
          className="absolute inset-x-[-18%] bottom-0 h-[108svh]"
          style={{
            opacity: "calc(0.12 + var(--form) * 0.88)",
            translate: "0 calc((1 - var(--form)) * 16svh)",
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(56%_62%_at_50%_100%,#f8f4ec_0%,#e79d83_18%,#c65d3b_36%,#1f5e5b_58%,#132b2c_84%,transparent_96%)]" />
        </div>

        {/* Continuous Deep Botanical Teal backdrop with horizon glow extending directly into Section 09 */}

        {/* Intro Hero Copy rising out as the cards deal */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 pb-[6svh] text-center">
          <div
            className="max-w-3xl space-y-4"
            style={{
              opacity: "clamp(0, 1 - (var(--p) - 0.01) * 10, 1)",
              translate: "0 calc(clamp(0, var(--p) - 0.01, 0.1) * -56svh)",
              filter: "blur(calc(clamp(0, var(--p) - 0.01, 0.1) * 48px))",
            }}
          >
            <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#e79d83] block">
              08 / OUTREACH MANAGEMENT · SCROLL TO DEAL PIPELINE
            </span>
            <h2 className="text-[clamp(2.2rem,5.4vw,4.3rem)] leading-[1.03] font-light tracking-[-0.035em] text-[#f8f4ec]">
              <span className="block">
                Four stages,{" "}
                <span className="font-serif-editorial italic text-[#c7d7c2]">dealt cleanly.</span>
              </span>
              <span className="block text-[#a8bba3] text-[0.58em] mt-2 font-light">
                Scroll down to watch every outreach stage land.
              </span>
            </h2>
          </div>
        </div>
      </CardDeal>
    </div>
  );
}
