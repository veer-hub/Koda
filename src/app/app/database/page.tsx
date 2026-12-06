"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Globe,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { ResearchScannerLoader, SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { FounderAvatar } from "@/components/workspace/FounderAvatar";
import { useKoda } from "@/context/KodaContext";
import type { City, Stage } from "@/types/domain";

const CITY_OPTS: Array<"All" | City> = ["All", "Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];
const ATS_OPTS: Array<"all" | "ashby" | "greenhouse" | "lever"> = ["all", "ashby", "greenhouse", "lever"];

export default function DatabasePage() {
  const {
    startups,
    founders,
    lastSync,
    storageMode,
    isSyncingSignals,
    syncLiveSignals,
    trackCustomStartup,
  } = useKoda();

  const [query, setQuery] = useState("");
  const [cityFilter, setCityFilter] = useState<"All" | City>("All");
  const [atsFilter, setAtsFilter] = useState<"all" | "ashby" | "greenhouse" | "lever">("all");
  const [showAddForm, setShowAddForm] = useState(false);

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
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            INDIAN STARTUP &amp; LIVE ATS DIRECTORY · STORAGE: {storageMode.toUpperCase()}
          </div>
          <div className="text-[14px] text-[#4e5852]">
            {startups.length} startups &amp; {founders.length} verified founders indexed ·{" "}
            {lastSync
              ? `Synced ${lastSync.atsBoardsChecked} boards (${lastSync.newJobsIngested} openings, ${lastSync.dnsVerifiedCount} DNS checks)`
              : "Click Sync Live ATS to pull fresh Ashby, Greenhouse & Lever requisitions"}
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

      {/* Live Signal Scanner */}
      {isSyncingSignals && (
        <div className="koda-ivory-surface rounded-2xl border border-[#1f5e5b]/25 p-6">
          <ResearchScannerLoader
            label="Scanning live Ashby, Greenhouse & Lever hiring boards..."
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
                      <div className="flex items-center gap-2">
                        <h3 className="text-[17px] font-medium text-[#1e2421]">{st.name}</h3>
                        {st.ats_source && (
                          <span className="rounded-full bg-[#dce5d8] px-2 py-0.5 font-mono-hud text-[10px] uppercase text-[#132b2c]">
                            {st.ats_source.provider}
                          </span>
                        )}
                      </div>
                      <div className="inline-flex items-center gap-1.5 font-mono-hud text-[11px] text-[#7b857e] mt-0.5">
                        <Globe className="w-3 h-3" />
                        <span>{st.domain}</span>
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

                <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-3">
                  <div className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#c65d3b]">
                    TOP ACTIVE NEED
                  </div>
                  <div className="text-[12.5px] font-medium text-[#1e2421] mt-0.5 line-clamp-1">
                    {st.active_needs[0]?.title}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#1e2421]/[0.08] space-y-2">
                {stFounders.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="font-medium text-[#1e2421] truncate">{f.name}</div>
                      <div className="text-[11px] text-[#7b857e] truncate inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-[#1f5e5b]" />
                        <span>{f.mx_provider}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        href={`/app/dossier/${f.id}`}
                        className="rounded-full border border-[#1e2421]/[0.14] px-2.5 py-1 text-[11px] font-medium text-[#1e2421] hover:border-[#132b2c]"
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
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
