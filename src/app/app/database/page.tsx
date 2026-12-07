"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Info,
  Plus,
  RefreshCw,
  Search,
  Server,
  X,
} from "lucide-react";
import { ResearchScannerLoader, SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { FounderAvatar } from "@/components/workspace/FounderAvatar";
import { useKoda } from "@/context/KodaContext";
import { applyEmailPattern } from "@/lib/email-discovery";
import { classifyHiringSignal } from "@/lib/hiring-signals";
import type { City, EmailVerificationStatus, MatchResult, Stage } from "@/types/domain";

const CITY_OPTS: Array<"All" | City> = ["All", "Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];
const ATS_OPTS: Array<"all" | "ashby" | "greenhouse" | "lever"> = ["all", "ashby", "greenhouse", "lever"];

const EIGHT_STATUS_GUIDE: Array<{
  status: string;
  meaning: string;
  tone: string;
}> = [
  {
    status: "Published",
    meaning: "Personal email address was found verbatim on an identifiable official or public page.",
    tone: "bg-[#dce5d8] text-[#132b2c]",
  },
  {
    status: "Provider Identified",
    meaning: "MX host metadata identified (e.g., Google Workspace, Microsoft 365, Zoho). Not an email proof.",
    tone: "bg-[#efe9dc] text-[#1e2421]",
  },
  {
    status: "Pattern Inferred",
    meaning: "Address format estimated from stage, domain conventions, or public colleague/commit samples.",
    tone: "bg-[#efe9dc] text-[#4e5852]",
  },
  {
    status: "Domain Valid",
    meaning: "Domain has active DNS MX/SPF/DMARC routing records. Does not confirm an individual mailbox.",
    tone: "bg-[#dce5d8]/75 text-[#1f5e5b]",
  },
  {
    status: "SMTP Accepted",
    meaning: "Mail server accepted RCPT TO during optional probe (and rejected canary). Delivery still not guaranteed.",
    tone: "bg-[#dce5d8]/65 text-[#132b2c]",
  },
  {
    status: "Verified Mailbox",
    meaning: "Confirmed by an external verification provider (`PROVIDER_VERIFIED`).",
    tone: "bg-[#1f5e5b] text-[#f8f4ec]",
  },
  {
    status: "Unknown",
    meaning: "Timeout, blocked port 25, or catch-all ambiguity prevents any definitive conclusion.",
    tone: "bg-[#f8f4ec] border border-[#1e2421]/15 text-[#4e5852]",
  },
  {
    status: "Invalid",
    meaning: "Failed syntax, disposable domain, rejected 550, missing MX, or reviewer rejected.",
    tone: "bg-[#c65d3b]/15 text-[#c65d3b]",
  },
];

function formatAuditStatusLabel(
  status?: EmailVerificationStatus
): { label: string; className: string } {
  switch (status) {
    case "PUBLISHED":
      return { label: "Published (Source Logged)", className: "bg-[#dce5d8] text-[#132b2c]" };
    case "PROVIDER_VERIFIED":
      return { label: "Verified Mailbox", className: "bg-[#1f5e5b] text-[#f8f4ec]" };
    case "SMTP_ACCEPTED":
      return { label: "SMTP Accepted (Non-Proof)", className: "bg-[#dce5d8]/75 text-[#1f5e5b]" };
    case "DOMAIN_VALID":
      return { label: "Domain Valid · Mailbox Unconfirmed", className: "bg-[#efe9dc] text-[#1e2421]" };
    case "UNKNOWN":
      return { label: "Unknown (Inconclusive)", className: "bg-[#f8f4ec] border border-[#1e2421]/15 text-[#4e5852]" };
    case "INVALID":
    case "REJECTED":
      return { label: status === "REJECTED" ? "Rejected" : "Invalid", className: "bg-[#c65d3b]/15 text-[#c65d3b]" };
    case "INFERRED":
    default:
      return { label: "Pattern Inferred · Mailbox Unconfirmed", className: "bg-[#efe9dc] text-[#4e5852]" };
  }
}

export default function DatabasePage() {
  const {
    startups,
    founders,
    lastSync,
    storageMode,
    workspaceStorageMode,
    isSyncingSignals,
    syncError,
    verifyError,
    syncLiveSignals,
    trackCustomStartup,
    emailReports,
    isVerifyingEmails,
    verifyFounderEmail,
  } = useKoda();

  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<"All" | City>("All");
  const [atsFilter, setAtsFilter] = useState<"all" | "ashby" | "greenhouse" | "lever">("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [showStatusGuide, setShowStatusGuide] = useState(false);
  const [auditingFounderId, setAuditingFounderId] = useState<string | null>(null);

  const [formState, setFormState] = useState({
    name: "",
    domain: "",
    city: "Bengaluru" as City,
    sector: "AI Infrastructure",
    stage: "Seed" as Stage,
    one_liner: "",
    founderName: "",
    founderRole: "Co-founder & CTO",
    atsProvider: "" as "" | "ashby" | "greenhouse" | "lever",
    atsSlug: "",
  });

  const foundersByStartup = useMemo(() => {
    const map = new Map<string, typeof founders>();
    for (const f of founders) {
      const list = map.get(f.startup_id) ?? [];
      list.push(f);
      map.set(f.startup_id, list);
    }
    return map;
  }, [founders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return startups.filter((s) => {
      if (cityFilter !== "All" && s.city !== cityFilter) return false;
      if (atsFilter !== "all" && s.ats_source?.provider !== atsFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q) ||
        s.tech_stack.some((t) => t.toLowerCase().includes(q)) ||
        s.one_liner.toLowerCase().includes(q)
      );
    });
  }, [startups, query, cityFilter, atsFilter]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await trackCustomStartup({
      name: formState.name,
      domain: formState.domain,
      city: formState.city,
      sector: formState.sector,
      stage: formState.stage,
      one_liner: formState.one_liner || undefined,
      founderName: formState.founderName,
      founderRole: formState.founderRole,
      atsProvider: formState.atsProvider || undefined,
      atsSlug: formState.atsSlug || undefined,
    });
    if (ok) {
      setShowAddForm(false);
      setFormState({
        name: "",
        domain: "",
        city: "Bengaluru",
        sector: "AI Infrastructure",
        stage: "Seed",
        one_liner: "",
        founderName: "",
        founderRole: "Co-founder & CTO",
        atsProvider: "",
        atsSlug: "",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Telemetry Header */}
      <div className="koda-ivory-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.18em]">
            <span className="text-[#1f5e5b]">INDIAN STARTUP &amp; LIVE ATS DIRECTORY</span>
            <span className="rounded-full bg-[#dce5d8] px-2.5 py-0.5 text-[#132b2c]">
              WORKSPACE:{" "}
              {workspaceStorageMode === "supabase"
                ? "SUPABASE CLOUD SYNC"
                : workspaceStorageMode === "memory"
                  ? "BROWSER + SERVER SESSION"
                  : "BROWSER LOCAL STORAGE"}
            </span>
            <span className="rounded-full bg-[#efe9dc] px-2.5 py-0.5 text-[#4e5852]">
              DIRECTORY: {storageMode === "supabase" ? "SUPABASE" : "SEEDED + LIVE SYNC"}
            </span>
          </div>
          <div className="text-[14px] text-[#4e5852]">
            {startups.length} curated startups &amp; {founders.length} founder profiles indexed ·{" "}
            {lastSync
              ? `Synced ${lastSync.atsBoardsChecked} boards (${lastSync.newJobsIngested} openings, ${lastSync.dnsVerifiedCount} DNS checks)`
              : "Click Sync Live ATS Signals to pull fresh requisitions from public startup career boards"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void syncLiveSignals()}
            disabled={isSyncingSignals}
            className="inline-flex items-center gap-2 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#1e2421] cursor-pointer disabled:opacity-70"
          >
            {isSyncingSignals ? (
              <SculpturalSpinner size="sm" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-[#1f5e5b]" />
            )}
            <span>{isSyncingSignals ? "Syncing..." : "Sync Live ATS Signals"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12.5px] font-medium text-[#f8f4ec] cursor-pointer transition-colors"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddForm ? "Close" : "Track Custom Startup"}</span>
          </button>
        </div>
      </div>

      {/* Sync / Verification Error Banner */}
      {(syncError || verifyError) && (
        <div className="rounded-2xl border border-[#c65d3b]/40 bg-[#c65d3b]/10 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#9c3f21]">
          <span>
            <strong>Network / Verification error:</strong> {syncError || verifyError}
          </span>
          <button
            type="button"
            onClick={() => void syncLiveSignals()}
            className="rounded-full bg-[#c65d3b] px-4 py-1 text-[11.5px] font-medium text-[#fdfbf7] cursor-pointer"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Email Verification Honesty Callout & 8-Status Legend */}
      <div className="rounded-2xl border border-[#c65d3b]/25 bg-[#fdfbf7] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#c65d3b] shrink-0 mt-0.5" />
            <p className="text-[13px] leading-relaxed text-[#4e5852]">
              <strong className="font-medium text-[#1e2421]">
                A mail provider is not a verified email address.
              </strong>{" "}
              DNS MX, SPF, and DMARC checks identify the domain&apos;s mail host (such as Google
              Workspace or Microsoft 365) and routing policies only—they never prove an individual
              founder&apos;s mailbox exists.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowStatusGuide((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] px-3.5 py-1.5 font-mono-hud text-[10.5px] text-[#1e2421] hover:border-[#1f5e5b] cursor-pointer shrink-0 self-start sm:self-center"
          >
            <Info className="w-3.5 h-3.5 text-[#1f5e5b]" />
            <span>8 Email Statuses</span>
            {showStatusGuide ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showStatusGuide && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#1e2421]/[0.08]">
            {EIGHT_STATUS_GUIDE.map((item) => (
              <div
                key={item.status}
                className="rounded-xl border border-[#1e2421]/[0.08] bg-[#f8f4ec]/80 p-2.5 space-y-1"
              >
                <span
                  className={`inline-block rounded-full px-2 py-0.5 font-mono-hud text-[10px] ${item.tone}`}
                >
                  {item.status}
                </span>
                <p className="text-[11.5px] leading-snug text-[#4e5852]">{item.meaning}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Signal Scanner */}
      {isSyncingSignals && (
        <div className="koda-ivory-surface rounded-2xl border border-[#1f5e5b]/25 p-6">
          <ResearchScannerLoader
            label="Scanning live public startup career boards..."
            sublabel="Indexing active requisitions and verifying startup domain MX records"
          />
        </div>
      )}

      {/* Inline Track Custom Startup Panel */}
      {showAddForm && (
        <form
          onSubmit={handleTrackSubmit}
          className="koda-ivory-surface rounded-2xl p-6 space-y-4 border border-[#c65d3b]/35"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                ADD TO LIVE INDEX · READ-ONLY DNS MX VERIFICATION
              </span>
              <h3 className="text-[18px] font-medium text-[#1e2421]">Track Custom Startup</h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <input
              type="text"
              required
              placeholder="Startup name (e.g. Qure.ai)"
              value={formState.name}
              onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />
            <input
              type="text"
              required
              placeholder="Domain (e.g. qure.ai)"
              value={formState.domain}
              onChange={(e) => setFormState((p) => ({ ...p, domain: e.target.value }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />
            <input
              type="text"
              required
              placeholder="Founder name"
              value={formState.founderName}
              onChange={(e) => setFormState((p) => ({ ...p, founderName: e.target.value }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />
            <input
              type="text"
              placeholder="Sector (e.g. Voice AI)"
              value={formState.sector}
              onChange={(e) => setFormState((p) => ({ ...p, sector: e.target.value }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />

            <select
              value={formState.city}
              onChange={(e) => setFormState((p) => ({ ...p, city: e.target.value as City }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            >
              {CITY_OPTS.filter((c) => c !== "All").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={formState.stage}
              onChange={(e) => setFormState((p) => ({ ...p, stage: e.target.value as Stage }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            >
              {["Pre-Seed", "Seed", "Series A", "Series B+"].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={formState.atsProvider}
              onChange={(e) =>
                setFormState((p) => ({
                  ...p,
                  atsProvider: e.target.value as "" | "ashby" | "greenhouse" | "lever",
                }))
              }
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            >
              <option value="">Optional ATS Provider</option>
              <option value="ashby">Ashby</option>
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
            </select>

            <input
              type="text"
              placeholder="ATS slug (optional)"
              value={formState.atsSlug}
              onChange={(e) => setFormState((p) => ({ ...p, atsSlug: e.target.value }))}
              className="rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <input
              type="text"
              placeholder="Short one-liner description (optional)"
              value={formState.one_liner}
              onChange={(e) => setFormState((p) => ({ ...p, one_liner: e.target.value }))}
              className="w-full sm:flex-1 rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
            />
            <button
              type="submit"
              disabled={isSyncingSignals}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-6 py-2.5 text-[13px] font-medium text-[#fdfbf7] cursor-pointer"
            >
              <span>Verify DNS MX &amp; Add Startup</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="koda-ivory-surface rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search startup name, domain, tech stack, or sector..."
            className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-4 py-2 text-[13.5px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CITY_OPTS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCityFilter(c)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-medium border cursor-pointer ${
                cityFilter === c
                  ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                  : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.12]"
              }`}
            >
              {c}
            </button>
          ))}
          <span className="mx-1 h-4 w-[1px] bg-[#1e2421]/[0.12]" />
          {ATS_OPTS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAtsFilter(a)}
              className={`rounded-full px-3 py-1 text-[11.5px] font-medium uppercase border cursor-pointer ${
                atsFilter === a
                  ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                  : "bg-[#fdfbf7] text-[#4e5852] border-[#1e2421]/[0.12]"
              }`}
            >
              {a === "all" ? "All ATS" : a}
            </button>
          ))}
        </div>
      </div>

      {/* Startup Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((st) => {
          const stFounders = foundersByStartup.get(st.id) ?? [];
          const topNeed = st.active_needs[0];
          const checkedDateRaw =
            st.last_synced_at || stFounders[0]?.dns_checked_at || topNeed?.posted_at;
          const checkedLabel = checkedDateRaw ? checkedDateRaw.slice(0, 10) : "Curated baseline";

          const handleAuditFounder = async (f: (typeof stFounders)[number]) => {
            setAuditingFounderId(f.id);
            const syntheticMatch: MatchResult = {
              startup: st,
              founder: f,
              totalScore: 0,
              needFitScore: 0,
              warmthScore: 0,
              hasSuitableOpening: st.active_needs.length > 0,
              matchedDomainClusters: [],
              reasons: [],
              matchedSkills: [],
              missingSkills: [],
              projectRelevanceScore: 0,
              hiringSignalCategory: topNeed
                ? classifyHiringSignal(topNeed, st).category
                : "product_opportunity_hypothesis",
              hasMissingSourceEvidence: false,
              matchedNeeds: st.active_needs.slice(0, 1),
              whyRelevant: "",
              citations: [],
            };
            await verifyFounderEmail(syntheticMatch);
            setAuditingFounderId(null);
          };

          return (
            <div
              key={st.id}
              className="koda-ivory-surface rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <FounderAvatar
                      founderName={st.name}
                      startupName={st.name}
                      startupDomain={st.domain}
                      startupLogoUrl={st.logo_url}
                      size="sm"
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[17px] font-medium text-[#1e2421]">{st.name}</h3>
                        {st.ats_source && (
                          <span className="rounded-full bg-[#dce5d8] px-2 py-0.5 font-mono-hud text-[10px] uppercase text-[#132b2c]">
                            {st.ats_source.provider}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-hud text-[11px] text-[#7b857e] mt-0.5">
                        <a
                          href={`https://${st.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1f5e5b] hover:underline"
                        >
                          <Globe className="w-3 h-3" />
                          <span>{st.domain}</span>
                        </a>
                        <span>·</span>
                        <span>{st.city}</span>
                        <span>·</span>
                        <span>{st.stage}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-[13px] leading-[1.55] text-[#4e5852]">{st.one_liner}</p>

                <div className="flex flex-wrap gap-1.5">
                  {st.tech_stack.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-[#efe9dc] px-2 py-0.5 font-mono-hud text-[10.5px] text-[#4e5852]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {topNeed && (() => {
                  const classifiedNeed = classifyHiringSignal(topNeed, st);
                  return (
                    <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 font-mono-hud text-[10px] uppercase tracking-[0.12em]">
                        <span className="text-[#c65d3b]">{classifiedNeed.badgeShort}</span>
                        <span className="text-[#7b857e]">CHECKED: {checkedLabel}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium text-[#1e2421] line-clamp-1">
                          {topNeed.title}
                        </span>
                        {topNeed.evidence_url && (
                          <a
                            href={topNeed.evidence_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 inline-flex items-center gap-0.5 font-mono-hud text-[10px] text-[#1f5e5b] hover:underline"
                          >
                            <span>Source</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="pt-3 border-t border-[#1e2421]/[0.08] space-y-3">
                {stFounders.map((f) => {
                  const rep = emailReports[f.id];
                  const statusBadge = formatAuditStatusLabel(rep?.verification_status);
                  const previewAddr =
                    rep?.primary_preview ||
                    applyEmailPattern(f.inferred_email_pattern, f.name, st.domain);
                  const discoveryMethodLabel = rep
                    ? rep.discovery_method.replace(/_/g, " ")
                    : "pattern prior";
                  const confidenceLabel = rep
                    ? `${rep.confidence_level} (${rep.confidence_score}/100)`
                    : "Unconfirmed prior";
                  const isAuditingThis = isVerifyingEmails && auditingFounderId === f.id;

                  return (
                    <div
                      key={f.id}
                      className="rounded-xl border border-[#1e2421]/[0.08] bg-[#f8f4ec]/65 p-3 space-y-2 text-[12px]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[13px] text-[#1e2421] truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-[#4e5852] truncate">{f.role}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Link
                            href={`/app/dossier/${f.id}`}
                            className="rounded-full border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-2.5 py-1 text-[11px] font-medium text-[#1e2421] hover:border-[#132b2c]"
                          >
                            Dossier
                          </Link>
                          <Link
                            href={`/app/compose?founder=${f.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-2.5 py-1 text-[11px] font-medium text-[#fdfbf7]"
                          >
                            <span>Email</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono-hud text-[9.5px] ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 rounded-full bg-[#f8f4ec] border border-[#1e2421]/[0.1] px-2 py-0.5 font-mono-hud text-[9.5px] text-[#4e5852]"
                          title="Mail provider identified from DNS MX records — not a mailbox verification"
                        >
                          <Server className="w-2.5 h-2.5 text-[#7b857e]" />
                          <span>Provider: {rep?.verification.mx_provider ?? f.mx_provider}</span>
                        </span>
                      </div>

                      <div className="font-mono-hud text-[10px] text-[#4e5852] space-y-0.5">
                        <div className="truncate">
                          <span className="text-[#7b857e]">Candidate:</span>{" "}
                          {rep?.verification_status === "PUBLISHED" ||
                          rep?.verification_status === "PROVIDER_VERIFIED"
                            ? previewAddr
                            : `${previewAddr} (unconfirmed)`}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[#7b857e]">
                          <span>
                            Method: {discoveryMethodLabel} · {confidenceLabel}
                          </span>
                          <a
                            href={f.public_hook_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[#1f5e5b] hover:underline"
                          >
                            <span>Founder source</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-2">
                        <span className="font-mono-hud text-[9.5px] text-[#7b857e]">
                          DNS checked:{" "}
                          {(rep?.verified_at || f.dns_checked_at || "seeded").slice(0, 10)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleAuditFounder(f)}
                          disabled={isVerifyingEmails}
                          className="font-mono-hud text-[10px] text-[#1f5e5b] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {isAuditingThis ? "Auditing..." : "Audit DNS & Public Pages"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
