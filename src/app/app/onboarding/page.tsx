"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useKoda } from "@/context/KodaContext";
import type { City, Stage } from "@/types/domain";

const ALL_CITIES: City[] = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"];
const ALL_STAGES: Stage[] = ["Pre-Seed", "Seed", "Series A", "Series B+"];

export default function OnboardingPage() {
  const router = useRouter();
  const {
    candidate,
    setCandidate,
    cvEngineLabel,
    isParsingCv,
    parseCvFile,
    parseCvText,
    markOnboarded,
  } = useKoda();

  const [inputTab, setInputTab] = useState<"upload" | "paste">("upload");
  const [pastedText, setPastedText] = useState("");
  const [dragging, setDragging] = useState(false);

  const [skillInput, setSkillInput] = useState("");
  const [eduInput, setEduInput] = useState("");
  const [companyInput, setCompanyInput] = useState("");

  const [powTitle, setPowTitle] = useState("");
  const [powMetric, setPowMetric] = useState("");
  const [powStack, setPowStack] = useState("");

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    await parseCvFile(file);
  };

  const handlePasteSubmit = async () => {
    if (!pastedText.trim()) {
      toast.error("Paste resume text before extracting.");
      return;
    }
    await parseCvText(pastedText);
  };

  const toggleCity = (city: City) => {
    setCandidate((prev) => {
      const exists = prev.target_cities.includes(city);
      const next = exists
        ? prev.target_cities.filter((c) => c !== city)
        : [...prev.target_cities, city];
      return { ...prev, target_cities: next.length > 0 ? next : [city] };
    });
  };

  const toggleStage = (stage: Stage) => {
    setCandidate((prev) => {
      const exists = prev.target_stages.includes(stage);
      const next = exists
        ? prev.target_stages.filter((s) => s !== stage)
        : [...prev.target_stages, stage];
      return { ...prev, target_stages: next.length > 0 ? next : [stage] };
    });
  };

  const addChip = (
    field: "skills" | "education" | "past_companies",
    value: string,
    clear: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setCandidate((prev) => {
      if (prev[field].includes(clean)) return prev;
      return { ...prev, [field]: [...prev[field], clean] };
    });
    clear();
  };

  const removeChip = (field: "skills" | "education" | "past_companies", value: string) => {
    setCandidate((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item !== value),
    }));
  };

  const addProof = () => {
    if (!powTitle.trim() || !powMetric.trim()) {
      toast.error("Provide both a project title and measurable impact metric.");
      return;
    }
    setCandidate((prev) => ({
      ...prev,
      proof_of_work: [
        ...prev.proof_of_work,
        {
          id: `pow_${Date.now()}`,
          title: powTitle.trim(),
          metric: powMetric.trim(),
          stack: powStack
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
      ],
    }));
    setPowTitle("");
    setPowMetric("");
    setPowStack("");
    toast.success("Added shipped proof-of-work item.");
  };

  const removeProof = (id: string) => {
    setCandidate((prev) => ({
      ...prev,
      proof_of_work: prev.proof_of_work.filter((p) => p.id !== id),
    }));
  };

  const saveAndExplore = () => {
    if (!candidate.name.trim()) {
      toast.error("Please enter your name before saving.");
      return;
    }
    markOnboarded();
    toast.success("Candidate profile saved — ranking all Indian startup founders.");
    router.push("/app/discover");
  };

  return (
    <div className="space-y-8">
      {/* Top Parser Zone: PDF / DOCX Upload or Paste */}
      <div className="koda-ivory-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#c65d3b] block">
              REAL SERVER-SIDE CV PARSER (PDF, DOCX, TXT)
            </span>
            <h2 className="text-[22px] font-light tracking-[-0.025em] text-[#1e2421]">
              Upload your resume to auto-extract skills &amp; shipped proof
            </h2>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-1 text-[12px]">
            <button
              type="button"
              onClick={() => setInputTab("upload")}
              className={`rounded-full px-3.5 py-1.5 font-medium cursor-pointer transition-colors ${
                inputTab === "upload" ? "bg-[#132b2c] text-[#f8f4ec]" : "text-[#4e5852]"
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => setInputTab("paste")}
              className={`rounded-full px-3.5 py-1.5 font-medium cursor-pointer transition-colors ${
                inputTab === "paste" ? "bg-[#132b2c] text-[#f8f4ec]" : "text-[#4e5852]"
              }`}
            >
              Paste Resume Text
            </button>
          </div>
        </div>

        {inputTab === "upload" ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`block rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-colors ${
              dragging
                ? "border-[#c65d3b] bg-[#c65d3b]/[0.06]"
                : "border-[#1e2421]/[0.18] bg-[#f8f4ec]/70 hover:border-[#1f5e5b]/50"
            }`}
          >
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              className="sr-only"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto mb-3 h-11 w-11 rounded-full bg-[#132b2c] text-[#f8f4ec] flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <div className="text-[15px] font-medium text-[#1e2421]">
              {isParsingCv ? "Extracting CV fields cleanly..." : "Drop PDF, DOCX, or TXT here"}
            </div>
            <p className="text-[12.5px] text-[#4e5852] mt-1">
              Click to browse up to 5 MB · Parsed locally with unpdf + mammoth (zero external keys)
            </p>
          </label>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste raw resume text including education, skills, past companies, and shipped project metrics..."
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-4 text-[13.5px] leading-[1.6] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
            />
            <button
              type="button"
              onClick={() => void handlePasteSubmit()}
              disabled={isParsingCv}
              className="inline-flex items-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-5 py-2.5 text-[13px] font-medium text-[#f8f4ec] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#e79d83]" />
              <span>{isParsingCv ? "Extracting..." : "Extract Profile from Text"}</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1e2421]/[0.08] font-mono-hud text-[11px] text-[#1f5e5b]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>ENGINE STATUS: {cvEngineLabel}</span>
          </span>
          <span className="text-[#7b857e]">
            {candidate.skills.length} SKILLS · {candidate.proof_of_work.length} PROOF ITEMS
          </span>
        </div>
      </div>

      {/* Editable Candidate Fields */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
            <FileText className="w-3.5 h-3.5" />
            <span>CORE IDENTITY &amp; TARGET CORRIDORS</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
                FULL NAME
              </label>
              <input
                type="text"
                value={candidate.name}
                onChange={(e) => setCandidate((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
                CONTACT / TEST INBOX EMAIL
              </label>
              <input
                type="email"
                value={candidate.email || ""}
                onChange={(e) => setCandidate((p) => ({ ...p, email: e.target.value }))}
                placeholder="you@domain.com"
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[14px]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              HEADLINE SUMMARY
            </label>
            <input
              type="text"
              value={candidate.headline}
              onChange={(e) => setCandidate((p) => ({ ...p, headline: e.target.value }))}
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[14px]"
            />
          </div>

          <div className="space-y-2">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              TARGET CITIES
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_CITIES.map((city) => {
                const active = candidate.target_cities.includes(city);
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => toggleCity(city)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                      active
                        ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                        : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              TARGET STARTUP STAGES
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_STAGES.map((stage) => {
                const active = candidate.target_stages.includes(stage);
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => toggleStage(stage)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium border cursor-pointer transition-colors ${
                      active
                        ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b]"
                        : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
                    }`}
                  >
                    {stage}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Skills, Education & Past Companies Chips */}
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
          {(
            [
              {
                key: "skills" as const,
                label: "SKILLS & TECHNICAL STACK",
                val: skillInput,
                setVal: setSkillInput,
                placeholder: "Add skill (e.g. Rust, Next.js, PyTorch)...",
              },
              {
                key: "education" as const,
                label: "EDUCATION & ALUMNI NODES",
                val: eduInput,
                setVal: setEduInput,
                placeholder: "Add university (e.g. IIT Bombay, BITS Pilani)...",
              },
              {
                key: "past_companies" as const,
                label: "PAST COMPANIES / LABS",
                val: companyInput,
                setVal: setCompanyInput,
                placeholder: "Add past company or lab...",
              },
            ] as const
          ).map((block) => (
            <div key={block.key} className="space-y-2">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
                {block.label}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={block.val}
                  onChange={(e) => block.setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addChip(block.key, block.val, () => block.setVal(""));
                    }
                  }}
                  placeholder={block.placeholder}
                  className="flex-1 rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1.5 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => addChip(block.key, block.val, () => block.setVal(""))}
                  className="rounded-xl border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 text-[12.5px] font-medium hover:border-[#1f5e5b] cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {candidate[block.key].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#efe9dc] border border-[#1e2421]/[0.1] px-3 py-1 text-[12px] text-[#1e2421]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => removeChip(block.key, item)}
                      className="text-[#7b857e] hover:text-[#c65d3b] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Proof-of-Work Builder */}
      <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
              VERIFIABLE METRICS CITED IN EMAILS
            </div>
            <h3 className="text-[18px] font-medium text-[#1e2421]">Proof of Work</h3>
          </div>
          <span className="text-[12.5px] text-[#4e5852]">
            These metrics bind directly into every outbound sentence
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {candidate.proof_of_work.map((pow) => (
            <div
              key={pow.id}
              className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec] p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-[14px] font-medium text-[#1e2421]">{pow.title}</div>
                <p className="text-[12.5px] text-[#4e5852] leading-relaxed">{pow.metric}</p>
                {pow.stack.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {pow.stack.map((st) => (
                      <span
                        key={st}
                        className="font-mono-hud text-[10px] px-2 py-0.5 rounded bg-[#dce5d8] text-[#132b2c]"
                      >
                        {st}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeProof(pow.id)}
                aria-label="Remove proof item"
                className="p-1.5 text-[#7b857e] hover:text-[#c65d3b] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#fdfbf7] p-4 grid grid-cols-1 md:grid-cols-[1fr_1.4fr_1fr_auto] gap-3 items-end">
          <div className="space-y-1">
            <label className="font-mono-hud text-[10px] uppercase text-[#7b857e]">PROJECT</label>
            <input
              type="text"
              value={powTitle}
              onChange={(e) => setPowTitle(e.target.value)}
              placeholder="Realtime Voice Pipeline"
              className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
            />
          </div>
          <div className="space-y-1">
            <label className="font-mono-hud text-[10px] uppercase text-[#7b857e]">
              MEASURABLE IMPACT
            </label>
            <input
              type="text"
              value={powMetric}
              onChange={(e) => setPowMetric(e.target.value)}
              placeholder="Cut latency 42% across 18k calls"
              className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
            />
          </div>
          <div className="space-y-1">
            <label className="font-mono-hud text-[10px] uppercase text-[#7b857e]">STACK (CSV)</label>
            <input
              type="text"
              value={powStack}
              onChange={(e) => setPowStack(e.target.value)}
              placeholder="TypeScript, WebRTC, Python"
              className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
            />
          </div>
          <button
            type="button"
            onClick={addProof}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[13px] font-medium text-[#f8f4ec] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Bottom Save Action */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={saveAndExplore}
          className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-7 py-3.5 text-[14px] font-medium text-[#fdfbf7] shadow-[0_14px_34px_-12px_rgba(198,93,59,0.5)] cursor-pointer transition-colors"
        >
          <span>Save Profile &amp; Explore Matches</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
