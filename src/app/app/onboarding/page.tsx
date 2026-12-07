"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  OrganicMorphLoader,
  SculpturalSpinner,
} from "@/components/motion/KodaLoaders";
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
    isRunningPipeline,
    pipelineError,
    loadSampleCandidate,
    parseCvFile,
    parseCvText,
    runDiscoveryPipeline,
    resetWorkspace,
  } = useKoda();

  const [inputTab, setInputTab] = useState<"upload" | "paste">("upload");
  const [pastedText, setPastedText] = useState("");
  const [dragging, setDragging] = useState(false);

  const [skillInput, setSkillInput] = useState("");
  const [eduInput, setEduInput] = useState("");
  const [companyInput, setCompanyInput] = useState("");
  const [interestInput, setInterestInput] = useState("");

  const [powTitle, setPowTitle] = useState("");
  const [powMetric, setPowMetric] = useState("");
  const [powStack, setPowStack] = useState("");
  const [showManualProofForm, setShowManualProofForm] = useState(false);

  const [editingPowId, setEditingPowId] = useState<string | null>(null);
  const [editPowTitle, setEditPowTitle] = useState("");
  const [editPowMetric, setEditPowMetric] = useState("");
  const [editPowStack, setEditPowStack] = useState("");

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
    field: "skills" | "education" | "past_companies" | "interests",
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

  const removeChip = (
    field: "skills" | "education" | "past_companies" | "interests",
    value: string
  ) => {
    setCandidate((prev) => {
      const nextRejected =
        field !== "interests"
          ? Array.from(new Set([...(prev.rejected_facts ?? []), value]))
          : prev.rejected_facts;
      return {
        ...prev,
        [field]: prev[field].filter((item) => item !== value),
        rejected_facts: nextRejected,
        confirmed_at: undefined,
      };
    });
  };

  const restoreRejectedFact = (fact: string) => {
    setCandidate((prev) => ({
      ...prev,
      rejected_facts: (prev.rejected_facts ?? []).filter((f) => f !== fact),
      confirmed_at: undefined,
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
    setShowManualProofForm(false);
    toast.success("Added shipped proof-of-work item.");
  };

  const removeProof = (id: string) => {
    setCandidate((prev) => {
      const target = prev.proof_of_work.find((p) => p.id === id);
      const nextRejected = target
        ? Array.from(new Set([...(prev.rejected_facts ?? []), target.title]))
        : prev.rejected_facts;
      return {
        ...prev,
        proof_of_work: prev.proof_of_work.filter((p) => p.id !== id),
        rejected_facts: nextRejected,
        confirmed_at: undefined,
      };
    });
    if (editingPowId === id) {
      setEditingPowId(null);
    }
  };

  const startEditProof = (pow: { id: string; title: string; metric: string; stack: string[] }) => {
    setEditingPowId(pow.id);
    setEditPowTitle(pow.title);
    setEditPowMetric(pow.metric);
    setEditPowStack(pow.stack.join(", "));
  };

  const saveEditProof = () => {
    if (!editingPowId) return;
    if (!editPowTitle.trim() || !editPowMetric.trim()) {
      toast.error("Project title and measurable impact cannot be empty.");
      return;
    }
    const cleanStack = editPowStack
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setCandidate((prev) => ({
      ...prev,
      proof_of_work: prev.proof_of_work.map((item) =>
        item.id === editingPowId
          ? {
              ...item,
              title: editPowTitle.trim(),
              metric: editPowMetric.trim(),
              stack: cleanStack,
            }
          : item
      ),
    }));
    setEditingPowId(null);
    toast.success("Updated proof-of-work item.");
  };

  const handleEvaluateAndDiscover = async () => {
    if (
      candidate.skills.length === 0 &&
      candidate.proof_of_work.length === 0 &&
      !candidate.headline.trim()
    ) {
      toast.error("Upload a resume or add at least your skills / headline before running discovery.");
      return;
    }
    const cleanProfile = {
      ...candidate,
      name: candidate.name.trim() || "Builder",
      confirmed_at: new Date().toISOString(),
    };
    setCandidate(cleanProfile);
    const ok = await runDiscoveryPipeline(cleanProfile);
    if (ok) {
      router.push("/app/discover");
    }
  };

  return (
    <div className="space-y-8">
      {/* Step 1: Resume Upload / Paste */}
      <div className="koda-ivory-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#c65d3b] block">
              STEP 01 · UPLOAD RESUME &amp; EXTRACT FACTS
            </span>
            <h2 className="text-[22px] font-light tracking-[-0.025em] text-[#1e2421]">
              Upload your resume or add your profile below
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

        {isParsingCv ? (
          <div className="rounded-2xl border border-[#1f5e5b]/25 bg-[#f8f4ec]/90 py-8 px-6">
            <OrganicMorphLoader
              label="Extracting your resume facts"
              sublabel="Parsing education, skills, past teams & proof of work..."
            />
          </div>
        ) : inputTab === "upload" ? (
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
              {isParsingCv ? "Extracting education, skills & projects..." : "Drop PDF, DOCX, or TXT here"}
            </div>
            <p className="text-[12.5px] text-[#4e5852] mt-1">
              Click to browse up to 5 MB · Extracts facts our matching &amp; outreach engine will cite
            </p>
          </label>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste raw resume text including education, skills, past companies, interests, and shipped project metrics..."
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-4 text-[13.5px] leading-[1.6] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
            />
            <button
              type="button"
              onClick={() => void handlePasteSubmit()}
              disabled={isParsingCv}
              className="inline-flex items-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] px-5 py-2.5 text-[13px] font-medium text-[#f8f4ec] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#e79d83]" />
              <span>{isParsingCv ? "Extracting..." : "Extract Facts from Resume Text"}</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1e2421]/[0.08] font-mono-hud text-[11px] text-[#1f5e5b]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>STATUS: {cvEngineLabel}</span>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#7b857e]">
              {candidate.skills.length} SKILLS · {candidate.education.length} EDU ·{" "}
              {candidate.past_companies.length} TEAMS · {candidate.proof_of_work.length} PROOF ITEMS
            </span>
            <button
              type="button"
              onClick={() => loadSampleCandidate("demo")}
              className="rounded-full border border-[#1f5e5b]/30 bg-[#dce5d8]/60 px-3 py-1 text-[10.5px] font-medium text-[#132b2c] hover:bg-[#dce5d8] transition-colors cursor-pointer"
            >
              Load Sample Profile to Preview
            </button>
            <button
              type="button"
              onClick={resetWorkspace}
              className="rounded-full border border-[#1e2421]/[0.16] px-3 py-1 text-[10.5px] text-[#4e5852] hover:border-[#c65d3b]/40 hover:text-[#c65d3b] transition-colors cursor-pointer"
            >
              Clear Profile
            </button>
          </div>
        </div>
      </div>

      {/* Extracted vs Candidate-Confirmed Profile Review Gate */}
      {(candidate.extracted_snapshot || (candidate.rejected_facts && candidate.rejected_facts.length > 0)) && (
        <div className="rounded-2xl border border-[#1f5e5b]/30 bg-[#fdfbf7] p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                STEP 02 · REVIEW &amp; CONFIRM EXTRACTED FACTS
              </div>
              <h3 className="text-[16.5px] font-medium text-[#1e2421] mt-0.5">
                Every generated email cites only your confirmed profile below
              </h3>
            </div>
            <span
              className={`rounded-full px-3 py-1 font-mono-hud text-[10px] uppercase ${
                candidate.confirmed_at
                  ? "bg-[#dce5d8] text-[#132b2c]"
                  : "bg-[#efe9dc] text-[#8b5a2b]"
              }`}
            >
              {candidate.confirmed_at
                ? `CONFIRMED · ${new Date(candidate.confirmed_at).toLocaleTimeString()}`
                : "REVIEW PENDING — EDIT OR CONFIRM BELOW"}
            </span>
          </div>

          {candidate.extracted_snapshot && (
            <p className="text-[12.5px] text-[#4e5852] leading-relaxed">
              Raw resume snapshot preserved ({candidate.extracted_snapshot.skills.length} extracted
              skills, {candidate.extracted_snapshot.education.length} education entries,{" "}
              {candidate.extracted_snapshot.proof_of_work.length} projects). Remove inaccurate items
              below or edit any project description/technologies—rejected items are excluded from all
              generated emails.
            </p>
          )}

          {candidate.rejected_facts && candidate.rejected_facts.length > 0 && (
            <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.1] p-3 space-y-1.5">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#c65d3b]">
                REJECTED / EXCLUDED FACTS ({candidate.rejected_facts.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {candidate.rejected_facts.map((fact) => (
                  <button
                    key={fact}
                    type="button"
                    onClick={() => restoreRejectedFact(fact)}
                    title="Click to remove from rejected list (you can re-add the field if needed)"
                    className="inline-flex items-center gap-1 rounded-full border border-[#c65d3b]/30 bg-[#fdfbf7] px-2.5 py-0.5 text-[11px] text-[#9c3f21] hover:bg-[#c65d3b]/10 cursor-pointer"
                  >
                    <span className="line-through">{fact}</span>
                    <span className="font-mono-hud text-[9.5px] uppercase">Unblock</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3 Quick Context Answers */}
      <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
            OPTIONAL · A FEW QUICK ANSWERS FOR SHARPER DOMAIN MATCHING
          </div>
          <h3 className="text-[18px] font-medium text-[#1e2421]">
            Help {`koda`} understand why you belong in a startup&apos;s world
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              1. PROBLEMS THAT EXCITE YOU
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Low-latency Voice AI, Cloud infra, Agent evaluations..."
              value={candidate.answers?.excitingProblems || ""}
              onChange={(e) =>
                setCandidate((p) => ({
                  ...p,
                  answers: { ...p.answers, excitingProblems: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-3 text-[13px] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              2. PROUDEST SHIPPED BUILD
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Built PyTorch RAG pipeline deployed on AWS ECS..."
              value={candidate.answers?.proudBuild || ""}
              onChange={(e) =>
                setCandidate((p) => ({
                  ...p,
                  answers: { ...p.answers, proudBuild: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-3 text-[13px] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
              3. ROLE &amp; STAGE TARGET
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Founding AI/Full-Stack Engineer at Seed/Series A..."
              value={candidate.answers?.idealRole || ""}
              onChange={(e) =>
                setCandidate((p) => ({
                  ...p,
                  answers: { ...p.answers, idealRole: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-3 text-[13px] resize-none"
            />
          </div>
        </div>
      </div>

      {/* Extracted Facts Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
            <FileText className="w-3.5 h-3.5" />
            <span>EXTRACTED IDENTITY &amp; PREFERENCES</span>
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
                placeholder="Your full name"
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#4e5852] block">
                YOUR EMAIL ADDRESS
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
              placeholder="e.g. ML & Cloud Engineer (Python, PyTorch, AWS, TypeScript)"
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

        {/* Skills, Education, Past Companies, Interests */}
        <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
          {(
            [
              {
                key: "skills" as const,
                label: "SKILLS & TECHNICAL STACK",
                val: skillInput,
                setVal: setSkillInput,
                placeholder: "Add skill (Python, PyTorch, AWS, TypeScript)...",
              },
              {
                key: "education" as const,
                label: "EDUCATION & ALUMNI NODES",
                val: eduInput,
                setVal: setEduInput,
                placeholder: "Add university (IIT, BITS, NIT...)...",
              },
              {
                key: "past_companies" as const,
                label: "PAST COMPANIES / LABS",
                val: companyInput,
                setVal: setCompanyInput,
                placeholder: "Add past company or research lab...",
              },
              {
                key: "interests" as const,
                label: "SECTORS & INTERESTS",
                val: interestInput,
                setVal: setInterestInput,
                placeholder: "Add sector interest (Voice AI, DevTools, SaaS)...",
              },
            ] as const
          ).map((block) => (
            <div key={block.key} className="space-y-1.5">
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
              VERIFIABLE PROJECTS CITED IN YOUR EMAILS
            </div>
            <h3 className="text-[18px] font-medium text-[#1e2421]">Proof of Work</h3>
          </div>
          <span className="text-[12.5px] text-[#4e5852]">
            Only your real skills and projects are referenced in drafts
          </span>
        </div>

        {candidate.proof_of_work.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1e2421]/[0.16] bg-[#f8f4ec]/60 p-6 text-center text-[13px] text-[#4e5852]">
            No projects extracted yet. Upload a CV with a Projects section or add your shipped work below.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {candidate.proof_of_work.map((pow) =>
              editingPowId === pow.id ? (
                <div
                  key={pow.id}
                  className="rounded-xl border border-[#1f5e5b]/35 bg-[#fdfbf7] p-4 space-y-2.5"
                >
                  <input
                    type="text"
                    value={editPowTitle}
                    onChange={(e) => setEditPowTitle(e.target.value)}
                    placeholder="Project title"
                    className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1.5 text-[13.5px] font-medium text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                  />
                  <textarea
                    rows={3}
                    value={editPowMetric}
                    onChange={(e) => setEditPowMetric(e.target.value)}
                    placeholder="Complete measurable outcome"
                    className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1.5 text-[12.5px] leading-relaxed text-[#4e5852] focus:outline-none focus:border-[#1f5e5b]"
                  />
                  <input
                    type="text"
                    value={editPowStack}
                    onChange={(e) => setEditPowStack(e.target.value)}
                    placeholder="PyTorch, DINOv2, LoRA"
                    className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1.5 text-[12px] text-[#132b2c] focus:outline-none focus:border-[#1f5e5b]"
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingPowId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1e2421]/[0.14] px-2.5 py-1 text-[12px] text-[#4e5852] hover:bg-[#f8f4ec] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={saveEditProof}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#132b2c] hover:bg-[#1f5e5b] px-3 py-1 text-[12px] font-medium text-[#f8f4ec] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              ) : (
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
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditProof(pow)}
                      aria-label="Edit proof item"
                      className="p-1.5 text-[#7b857e] hover:text-[#1f5e5b] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeProof(pow.id)}
                      aria-label="Remove proof item"
                      className="p-1.5 text-[#7b857e] hover:text-[#c65d3b] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {showManualProofForm ? (
          <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#fdfbf7] p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.4fr_1fr_auto] gap-3 items-end">
              <div className="space-y-1">
                <label className="font-mono-hud text-[10px] uppercase text-[#7b857e]">PROJECT</label>
                <input
                  type="text"
                  value={powTitle}
                  onChange={(e) => setPowTitle(e.target.value)}
                  placeholder="Realtime AI Agent Pipeline"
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
                  placeholder="Cut inference latency 40% on AWS"
                  className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="font-mono-hud text-[10px] uppercase text-[#7b857e]">STACK (CSV)</label>
                <input
                  type="text"
                  value={powStack}
                  onChange={(e) => setPowStack(e.target.value)}
                  placeholder="Python, PyTorch, AWS"
                  className="w-full rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addProof}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#132b2c] hover:bg-[#1f5e5b] px-4 py-2 text-[13px] font-medium text-[#f8f4ec] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualProofForm(false)}
                  aria-label="Cancel manual project"
                  className="inline-flex items-center justify-center rounded-lg border border-[#1e2421]/[0.14] px-3 py-2 text-[12.5px] text-[#4e5852] hover:bg-[#f8f4ec] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowManualProofForm(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] hover:border-[#1f5e5b]/45 px-4 py-1.5 text-[12.5px] font-medium text-[#1e2421] cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#c65d3b]" />
              <span>Add project manually</span>
            </button>
          </div>
        )}
      </div>

      {/* Pipeline Error Banner */}
      {pipelineError && (
        <div className="rounded-2xl border border-[#c65d3b]/40 bg-[#c65d3b]/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#9c3f21]">
          <span>
            <strong>Discovery pipeline error:</strong> {pipelineError}
          </span>
          <button
            type="button"
            onClick={() => void handleEvaluateAndDiscover()}
            className="rounded-full bg-[#c65d3b] px-4 py-1.5 text-[12px] font-medium text-[#fdfbf7] cursor-pointer"
          >
            Retry Pipeline
          </button>
        </div>
      )}

      {/* Primary Action: Confirm Profile & Run Backend Discovery & Email Verification Workflow */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleEvaluateAndDiscover()}
          disabled={isRunningPipeline}
          className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-7 py-3.5 text-[14px] font-medium text-[#fdfbf7] shadow-[0_14px_34px_-12px_rgba(198,93,59,0.5)] cursor-pointer transition-colors disabled:opacity-75"
        >
          {isRunningPipeline && <SculpturalSpinner size="sm" />}
          <span>
            {isRunningPipeline
              ? "Running Startup Discovery & Live Email Checks..."
              : "Confirm Profile & Discover Startups"}
          </span>
          {!isRunningPipeline && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
