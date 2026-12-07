"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, Lock, Pause, Play, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useKoda } from "@/context/KodaContext";
import type { City, EmailAngle } from "@/types/domain";

const HUBS: City[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];

export default function CampaignsPage() {
  const { rankedMatches, campaigns, createCampaign, toggleCampaignStatus, deleteCampaign } =
    useKoda();

  const [showBuilder, setShowBuilder] = useState(false);
  const [name, setName] = useState("");
  const [angle, setAngle] = useState<EmailAngle>("company_need");
  const [targetCities, setTargetCities] = useState<City[]>(["Bengaluru", "Mumbai"]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    rankedMatches.slice(0, 4).map((m) => m.founder.id)
  );

  const matchByFounder = useMemo(() => {
    const map = new Map(rankedMatches.map((m) => [m.founder.id, m]));
    return map;
  }, [rankedMatches]);

  const toggleCity = (c: City) => {
    setTargetCities((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const toggleFounder = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Name your outreach campaign first.");
      return;
    }
    if (selectedIds.length === 0) {
      toast.error("Select at least one founder to include.");
      return;
    }
    createCampaign({
      name: name.trim(),
      angle,
      targetCities,
      founderIds: selectedIds,
      status: "Active",
    });
    setName("");
    setShowBuilder(false);
  };

  return (
    <div className="space-y-6">
      {/* Strict SAFE_ASSIGNMENT_MODE Notice for Batch Campaigns */}
      <div className="rounded-2xl border border-[#1f5e5b]/30 bg-[#132b2c] text-[#f8f4ec] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#e79d83] shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-snug">
            <strong>Assignment Safety Mode Active (SAFE_ASSIGNMENT_MODE):</strong> Batch email
            sending and automated follow-up dispatch to founders are disabled. Campaigns organize
            research &amp; review queues only; open each draft individually to send a safe test copy
            to your own inbox.
          </div>
        </div>
        <span className="inline-flex items-center gap-1 font-mono-hud text-[10px] uppercase tracking-[0.14em] rounded-full bg-[#f8f4ec]/10 px-3 py-1 text-[#e79d83]">
          <Lock className="w-3 h-3" />
          <span>BATCH SEND DISABLED</span>
        </span>
      </div>

      <div className="koda-ivory-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            BATCH OUTREACH COHORTS
          </div>
          <h2 className="text-[20px] font-light tracking-[-0.02em] text-[#1e2421]">
            Group founders by angle and corridor for focused weekly batches
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder((p) => !p)}
          className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] cursor-pointer transition-colors"
        >
          {showBuilder ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showBuilder ? "Close Builder" : "New Campaign Batch"}</span>
        </button>
      </div>

      {showBuilder && (
        <form
          onSubmit={handleCreate}
          className="koda-ivory-surface rounded-2xl p-6 space-y-5 border border-[#c65d3b]/35"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
                CAMPAIGN NAME
              </label>
              <input
                type="text"
                required
                placeholder="Bengaluru Voice & Agent Seed Cohort"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
                PRIMARY OUTREACH ANGLE
              </label>
              <select
                value={angle}
                onChange={(e) => setAngle(e.target.value as EmailAngle)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px]"
              >
                <option value="company_need">Company Need (Live ATS Fit)</option>
                <option value="product_audit">Product Audit (Concrete Observation)</option>
                <option value="shared_context">Shared Context (Alumni / Domain)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <span className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
              TARGET HUBS
            </span>
            <div className="flex flex-wrap gap-2">
              {HUBS.map((city) => {
                const active = targetCities.includes(city);
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => toggleCity(city)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium border cursor-pointer ${
                      active
                        ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                        : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.12]"
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
              SELECT FOUNDERS FROM TOP RANKED MATCHES ({selectedIds.length} SELECTED)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {rankedMatches.slice(0, 12).map((m) => {
                const checked = selectedIds.includes(m.founder.id);
                return (
                  <button
                    key={m.founder.id}
                    type="button"
                    onClick={() => toggleFounder(m.founder.id)}
                    className={`text-left rounded-xl p-3 border text-[12.5px] cursor-pointer transition-colors ${
                      checked
                        ? "bg-[#dce5d8]/55 border-[#1f5e5b] text-[#132b2c]"
                        : "bg-[#f8f4ec] border-[#1e2421]/[0.1] text-[#4e5852]"
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span className="truncate">{m.founder.name}</span>
                      <span className="font-mono-hud text-[11px] text-[#c65d3b]">
                        {m.totalScore}
                      </span>
                    </div>
                    <div className="text-[11px] truncate opacity-80">
                      {m.startup.name} · {m.startup.city}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-6 py-2.5 text-[13px] font-medium text-[#f8f4ec] cursor-pointer"
            >
              Save Research Cohort (Safe Mode)
            </button>
          </div>
        </form>
      )}

      {campaigns.length === 0 ? (
        <div className="koda-ivory-surface rounded-2xl p-12 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-[#efe9dc] flex items-center justify-center text-[#c65d3b]">
            <Layers className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[18px] font-medium text-[#1e2421]">No outreach campaigns yet</h3>
            <p className="text-[13.5px] text-[#4e5852] max-w-md mx-auto">
              Create your first focused cohort of top-ranked Indian startup founders and open
              personalized drafts one click at a time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBuilder(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2.5 text-[13px] font-medium text-[#fdfbf7] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Campaign</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {campaigns.map((cmp) => {
            const matches = cmp.founderIds
              .map((id) => matchByFounder.get(id))
              .filter((x): x is NonNullable<typeof x> => Boolean(x));
            const avgScore =
              matches.length > 0
                ? Math.round(matches.reduce((s, m) => s + m.totalScore, 0) / matches.length)
                : 0;
            const firstFounder = cmp.founderIds[0];

            return (
              <div key={cmp.id} className="koda-ivory-surface rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono-hud text-[10px] uppercase ${
                          cmp.status === "Active"
                            ? "bg-[#dce5d8] text-[#132b2c]"
                            : "bg-[#efe9dc] text-[#7b857e]"
                        }`}
                      >
                        {cmp.status}
                      </span>
                      <span className="font-mono-hud text-[10px] uppercase text-[#c65d3b]">
                        {cmp.angle.replace("_", " ")}
                      </span>
                    </div>
                    <h3 className="text-[18px] font-medium text-[#1e2421]">{cmp.name}</h3>
                    <p className="text-[12px] text-[#4e5852]">
                      {cmp.founderIds.length} founders · Avg compatibility {avgScore}/100 ·{" "}
                      {cmp.targetCities.join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleCampaignStatus(cmp.id)}
                      title={cmp.status === "Active" ? "Pause campaign" : "Resume campaign"}
                      className="p-2 rounded-lg border border-[#1e2421]/[0.12] bg-[#f8f4ec] text-[#4e5852] hover:text-[#1e2421] cursor-pointer"
                    >
                      {cmp.status === "Active" ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCampaign(cmp.id)}
                      title="Delete campaign"
                      className="p-2 rounded-lg border border-[#1e2421]/[0.12] bg-[#f8f4ec] text-[#4e5852] hover:text-[#c65d3b] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {matches.slice(0, 5).map((m) => (
                    <Link
                      key={m.founder.id}
                      href={`/app/compose?founder=${m.founder.id}&angle=${cmp.angle}`}
                      className="rounded-full bg-[#f8f4ec] border border-[#1e2421]/[0.1] px-3 py-1 text-[11.5px] text-[#1e2421] hover:border-[#c65d3b]"
                    >
                      {m.founder.name} ({m.startup.name})
                    </Link>
                  ))}
                </div>

                {firstFounder && (
                  <div className="pt-3 border-t border-[#1e2421]/[0.08] flex justify-end">
                    <Link
                      href={`/app/compose?founder=${firstFounder}&angle=${cmp.angle}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[12px] font-medium text-[#f8f4ec] transition-colors"
                    >
                      <span>Draft Next Note</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
