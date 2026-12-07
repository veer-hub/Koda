"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  Mail,
  PenLine,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  LOADER_CYCLE_MS,
  SculpturalSpinner,
  UnfoldingLetterLoader,
  waitForFullAnimationCycle,
} from "@/components/motion/KodaLoaders";
import { FounderAvatar } from "@/components/workspace/FounderAvatar";
import { useKoda } from "@/context/KodaContext";
import {
  evaluatePersonalizationDraft,
  INSUFFICIENT_RESEARCH_MESSAGE,
  regenerateEmailParagraph,
  runAntiAiQualityFilter,
  runFinalFactualVerification,
  runPersonalizationPipeline,
} from "@/lib/personalization/pipeline";
import { buildEmlDownloadContent, buildSafeTestPayload } from "@/lib/safe-send";
import { countWords } from "@/lib/utils";
import type {
  EmailAngle,
  EmailApproachId,
  EmailLengthMode,
  EmailParagraphKey,
  EmailParagraphs,
  EmailVariation,
  EmailVoiceTone,
  EvidenceConfidence,
  OAuthProvider,
  PersonalizationAngle,
  PersonalizationPipelineResult,
} from "@/types/domain";

const TONES: Array<{ id: EmailVoiceTone; label: string }> = [
  { id: "professional", label: "Professional" },
  { id: "conversational", label: "Conversational" },
  { id: "confident", label: "Confident" },
  { id: "technical", label: "Technical" },
  { id: "warm", label: "Warm & Approachable" },
  { id: "founder_to_founder", label: "Founder-to-Founder" },
];

const LENGTH_MODES: Array<{ id: EmailLengthMode; label: string; hint: string }> = [
  { id: "concise", label: "Concise", hint: "60–90w" },
  { id: "standard", label: "Standard", hint: "90–140w" },
  { id: "detailed", label: "Detailed", hint: "140–180w" },
];

const PARAGRAPH_BUTTONS: Array<{ key: EmailParagraphKey; label: string }> = [
  { key: "opening", label: "Opening" },
  { key: "relevance_bridge", label: "Bridge" },
  { key: "value_proposition", label: "Value Prop" },
  { key: "cta", label: "CTA" },
];

type LlmProviderChoice = "gemini" | "groq" | "openai" | "openrouter";

function mapToLegacyAngle(angle?: PersonalizationAngle | null): EmailAngle {
  if (angle === "product_based") return "product_audit";
  if (angle === "founder_research" || angle === "problem_solving") return "shared_context";
  return "company_need";
}

function confidenceBadgeClass(conf: EvidenceConfidence): string {
  switch (conf) {
    case "Verified":
      return "bg-[#dce5d8] text-[#132b2c]";
    case "Strongly supported":
      return "bg-[#1f5e5b]/15 text-[#1f5e5b]";
    case "Inferred":
      return "bg-[#efe9dc] text-[#8b5a2b]";
    case "Unknown":
    default:
      return "bg-[#c65d3b]/15 text-[#c65d3b]";
  }
}

function parseParagraphsFromBody(
  bodyText: string,
  fallback?: EmailParagraphs
): EmailParagraphs {
  const parts = bodyText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    greeting: parts[0] ?? fallback?.greeting ?? "Hi there,",
    opening: parts[1] ?? fallback?.opening ?? "",
    relevance_bridge: parts[2] ?? fallback?.relevance_bridge ?? "",
    value_proposition: parts[3] ?? fallback?.value_proposition ?? "",
    cta: parts[4] ?? fallback?.cta ?? "",
    signature: parts.slice(5).join("\n\n") || fallback?.signature || "",
  };
}

function ComposeInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qFounder = searchParams.get("founder");
  const qAngle = searchParams.get("angle") as EmailAngle | null;

  const {
    hasEvaluatedPipeline,
    candidate,
    rankedMatches,
    selectedFounderId,
    setSelectedFounderId,
    userTestEmail,
    setUserTestEmail,
    oauthStatus,
    refreshOAuthStatus,
    disconnectOAuth,
    sendSafeOutreach,
    savedDrafts,
    saveEmailDraft,
    toggleDraftReviewed,
  } = useKoda();

  const [tone, setTone] = useState<EmailVoiceTone>("conversational");
  const [lengthMode, setLengthMode] = useState<EmailLengthMode>("standard");
  const [activeApproach, setActiveApproach] =
    useState<EmailApproachId>("research_conversational");
  const [selectedConnectionId, setSelectedConnectionId] = useState<string>("");
  const [customInstruction, setCustomInstruction] = useState("");
  const [additionalResearch, setAdditionalResearch] = useState("");
  const [variationSeed, setVariationSeed] = useState(0);

  const [showLlmPanel, setShowLlmPanel] = useState(false);
  const [llmProvider, setLlmProvider] = useState<LlmProviderChoice>("gemini");
  const [llmApiKey, setLlmApiKey] = useState("");

  const [pipeline, setPipeline] = useState<PersonalizationPipelineResult | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [pendingOverwriteAction, setPendingOverwriteAction] = useState<{
    label: string;
    run: () => void;
  } | null>(null);

  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [provider, setProvider] = useState<OAuthProvider>("simulator");
  const [userPickedProvider, setUserPickedProvider] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [lastSentThreadId, setLastSentThreadId] = useState<string | null>(null);

  useEffect(() => {
    if (userPickedProvider) return;
    if (oauthStatus.gmail.connected) {
      setProvider("gmail");
    } else if (oauthStatus.outlook.connected) {
      setProvider("outlook");
    } else if (oauthStatus.smtp?.configured) {
      setProvider("smtp");
    } else if (oauthStatus.resend?.configured) {
      setProvider("resend");
    }
  }, [oauthStatus, userPickedProvider]);

  useEffect(() => {
    const connected = searchParams.get("oauth_connected");
    const oauthErr = searchParams.get("oauth_error");
    if (connected === "gmail") {
      void refreshOAuthStatus();
      setProvider("gmail");
      toast.success("Gmail OAuth connected. Self-test emails will send from your own Gmail.");
    } else if (oauthErr) {
      toast.error(
        oauthErr === "google_not_configured"
          ? "Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env.local to use Gmail OAuth."
          : `Gmail OAuth did not complete (${oauthErr}).`
      );
    }
  }, [searchParams, refreshOAuthStatus]);

  useEffect(() => {
    const connectedEmail = oauthStatus.gmail.connected
      ? oauthStatus.gmail.email
      : oauthStatus.outlook.connected
        ? oauthStatus.outlook.email
        : null;
    if (
      connectedEmail &&
      (!userTestEmail.trim() || userTestEmail === "candidate.test@example.com")
    ) {
      setUserTestEmail(connectedEmail);
    }
  }, [oauthStatus, userTestEmail, setUserTestEmail]);

  useEffect(() => {
    if (qFounder) setSelectedFounderId(qFounder);
  }, [qFounder, setSelectedFounderId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedProvider = window.sessionStorage.getItem(
        "koda_llm_provider_v1"
      ) as LlmProviderChoice | null;
      const savedKey = window.sessionStorage.getItem("koda_llm_key_v1") || "";
      if (savedProvider) setLlmProvider(savedProvider);
      if (savedKey) setLlmApiKey(savedKey);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const activeMatch = useMemo(() => {
    return (
      rankedMatches.find((m) => m.founder.id === selectedFounderId) ??
      (qFounder ? rankedMatches.find((m) => m.founder.id === qFounder) : undefined) ??
      rankedMatches[0]
    );
  }, [qFounder, rankedMatches, selectedFounderId]);

  const savedEntry = activeMatch ? savedDrafts[activeMatch.founder.id] : undefined;

  const activeVariation: EmailVariation | null = useMemo(() => {
    if (!pipeline || pipeline.variations.length === 0) return null;
    return (
      pipeline.variations.find((v) => v.approach === activeApproach) ??
      pipeline.active_variation ??
      pipeline.variations[0]
    );
  }, [pipeline, activeApproach]);

  const applyVariationText = useCallback((variation: EmailVariation | null) => {
    if (!variation) {
      setSubject("");
      setBody("");
      setIsDirty(false);
      return;
    }
    setSubject(variation.subject);
    setBody(variation.body);
    setSelectedConnectionId(variation.connection.id);
    setIsDirty(false);
  }, []);

  const runPipeline = useCallback(
    async (overrides?: {
      nextTone?: EmailVoiceTone;
      nextLength?: EmailLengthMode;
      nextApproach?: EmailApproachId;
      nextConnectionId?: string;
      nextVariationSeed?: number;
      nextGuidance?: string;
      nextResearch?: string;
      nextLlmKey?: string;
      nextLlmProvider?: LlmProviderChoice;
      regenTarget?: EmailParagraphKey;
      preserveSaved?: boolean;
    }) => {
      if (!activeMatch) return;
      const effTone = overrides?.nextTone ?? tone;
      const effLength = overrides?.nextLength ?? lengthMode;
      const effApproach = overrides?.nextApproach ?? activeApproach;
      const effConnection =
        overrides?.nextConnectionId !== undefined
          ? overrides.nextConnectionId || undefined
          : selectedConnectionId || undefined;
      const effSeed = overrides?.nextVariationSeed ?? variationSeed;
      const effGuidance = overrides?.nextGuidance ?? customInstruction;
      const effResearch = overrides?.nextResearch ?? additionalResearch;
      const effKey = (overrides?.nextLlmKey ?? llmApiKey).trim();
      const effProvider = overrides?.nextLlmProvider ?? llmProvider;

      const startedAt = Date.now();
      setIsGenerating(true);

      const currentParagraphs = overrides?.regenTarget
        ? parseParagraphsFromBody(body, activeVariation?.paragraphs)
        : undefined;

      try {
        const res = await fetch("/api/generate-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            candidate,
            founderId: activeMatch.founder.id,
            angle: qAngle || undefined,
            tone: effTone,
            lengthMode: effLength,
            activeApproach: effApproach,
            connectionId: effConnection,
            customInstruction: effGuidance,
            additionalResearch: effResearch,
            variationSeed: effSeed,
            llmProvider: effKey ? effProvider : undefined,
            llmApiKey: effKey || undefined,
            regenerateParagraph: overrides?.regenTarget
              ? {
                  target: overrides.regenTarget,
                  currentParagraphs,
                  subject,
                  approach: effApproach,
                }
              : undefined,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { pipeline?: PersonalizationPipelineResult };
          if (data.pipeline) {
            await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.unfoldingLetter);
            setPipeline(data.pipeline);

            const targetVar =
              data.pipeline.variations.find((v) => v.approach === effApproach) ??
              data.pipeline.active_variation;
            if (!overrides?.preserveSaved) {
              applyVariationText(targetVar);
            }
            return;
          }
        }
      } catch {
        // Fallback to local multi-stage pipeline below
      } finally {
        await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.unfoldingLetter);
        setIsGenerating(false);
      }

      const localPipeline = await runPersonalizationPipeline({
        candidate,
        match: activeMatch,
        tone: effTone,
        lengthMode: effLength,
        activeApproach: effApproach,
        preferredConnectionId: effConnection,
        customInstruction: effGuidance,
        additionalResearch: effResearch,
        variationSeed: effSeed,
        fetchLivePublicPages: false,
      });

      if (
        overrides?.regenTarget &&
        currentParagraphs &&
        localPipeline.active_variation &&
        !localPipeline.insufficient_information
      ) {
        const targetVar =
          localPipeline.variations.find((v) => v.approach === effApproach) ??
          localPipeline.active_variation;
        const regened = regenerateEmailParagraph({
          target: overrides.regenTarget,
          currentParagraphs,
          subject,
          variation: targetVar,
          candidate,
          candidateIntel: localPipeline.candidate_intel,
          founderIntel: localPipeline.founder_intel,
          allConnections: localPipeline.connections,
          variationSeed: effSeed,
          customInstruction: effGuidance,
        });
        localPipeline.variations = localPipeline.variations.map((v) =>
          v.approach === regened.approach ? regened : v
        );
        localPipeline.active_variation = regened;
      }

      setPipeline(localPipeline);
      const nextVar =
        localPipeline.variations.find((v) => v.approach === effApproach) ??
        localPipeline.active_variation;
      if (!overrides?.preserveSaved) {
        applyVariationText(nextVar);
      }
    },
    [
      activeApproach,
      activeMatch,
      activeVariation?.paragraphs,
      additionalResearch,
      applyVariationText,
      body,
      candidate,
      customInstruction,
      lengthMode,
      llmApiKey,
      llmProvider,
      qAngle,
      selectedConnectionId,
      subject,
      tone,
      variationSeed,
    ]
  );

  // Initial load on founder switch
  useEffect(() => {
    if (!activeMatch) return;
    setPendingOverwriteAction(null);
    setSelectedConnectionId("");
    setAdditionalResearch("");
    setCustomInstruction("");
    setVariationSeed(0);
    if (savedEntry) {
      setSubject(savedEntry.subject);
      setBody(savedEntry.body);
      setIsDirty(false);
      void runPipeline({
        preserveSaved: true,
        nextConnectionId: "",
        nextResearch: "",
        nextGuidance: "",
        nextVariationSeed: 0,
      });
      return;
    }
    void runPipeline({
      preserveSaved: false,
      nextConnectionId: "",
      nextResearch: "",
      nextGuidance: "",
      nextVariationSeed: 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMatch?.founder.id]);

  // Guarded execution so user edits are NEVER overwritten without confirmation
  const guardUserEdits = (label: string, action: () => void) => {
    if (!isDirty) {
      action();
      return;
    }
    setPendingOverwriteAction({ label, run: action });
  };

  // Live evaluation + factual verification reflecting user edits immediately
  const liveAudit = useMemo(() => {
    if (!pipeline || !activeVariation || pipeline.insufficient_information) return null;
    if (!isDirty) {
      return {
        wordCount: countWords(body || activeVariation.body),
        antiAi: activeVariation.anti_ai_filter,
        factual: activeVariation.factual_verification,
        evaluation: activeVariation.evaluation,
      };
    }
    const antiAi = runAntiAiQualityFilter(body);
    const factual = runFinalFactualVerification({
      body,
      candidateIntel: pipeline.candidate_intel,
      founderIntel: pipeline.founder_intel,
      connections: pipeline.connections,
      customInstruction,
    });
    const evaluation = evaluatePersonalizationDraft({
      subject,
      body,
      lengthMode,
      connection: activeVariation.connection,
      founderIntel: pipeline.founder_intel,
      antiAi,
      factual,
    });
    return {
      wordCount: countWords(body),
      antiAi,
      factual,
      evaluation,
    };
  }, [pipeline, activeVariation, isDirty, body, subject, lengthMode, customInstruction]);

  const handleSaveDraft = () => {
    if (!activeMatch || !activeVariation) return;
    saveEmailDraft({
      founder_id: activeMatch.founder.id,
      angle: mapToLegacyAngle(activeVariation.angle),
      subject,
      body,
      reviewed: savedEntry?.reviewed ?? false,
    });
    setIsDirty(false);
  };

  const handleToggleReviewed = () => {
    if (!activeMatch || !activeVariation || !liveAudit) return;
    if (!liveAudit.factual.passed || !liveAudit.evaluation.passed_factual_gate) {
      toast.error("Resolve unsupported claims in Factual Verification before marking reviewed.");
      return;
    }
    if (!savedEntry) {
      saveEmailDraft({
        founder_id: activeMatch.founder.id,
        angle: mapToLegacyAngle(activeVariation.angle),
        subject,
        body,
        reviewed: true,
      });
      setIsDirty(false);
      return;
    }
    toggleDraftReviewed(activeMatch.founder.id);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      toast.success("Copied subject and email body.");
    } catch {
      toast.error("Clipboard copy blocked by browser.");
    }
  };

  const handleSendToSelf = async () => {
    if (!activeMatch || !activeVariation || !liveAudit) return;
    if (!liveAudit.evaluation.passed_factual_gate) {
      toast.error("Resolve flagged unsupported claims before logging or sending.");
      return;
    }
    const startedAt = Date.now();
    setIsSending(true);
    try {
      const rec = await sendSafeOutreach({
        match: activeMatch,
        provider,
        angle: mapToLegacyAngle(activeVariation.angle),
        subject,
        body,
        factIds: activeVariation.fact_ids,
        linterScore: liveAudit.evaluation.overall_score,
      });
      if (rec) setLastSentThreadId(rec.id);
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.sculpturalSpinnerSm);
      setIsSending(false);
    }
  };

  if (!hasEvaluatedPipeline) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 text-center space-y-5 max-w-2xl mx-auto my-8">
        <div className="mx-auto h-12 w-12 rounded-full bg-[#efe9dc] flex items-center justify-center text-[#c65d3b]">
          <FileText className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h2 className="text-[22px] font-light text-[#1e2421]">
            Upload your CV to run founder research &amp; personalisation
          </h2>
          <p className="text-[13.5px] text-[#4e5852]">
            KODA analyses your real skills, projects, and experience against verified founder &amp;
            startup intelligence—never fabricating claims or generic templates.
          </p>
        </div>
        <Link
          href="/app/onboarding"
          className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-6 py-3 text-[13px] font-medium text-[#fdfbf7]"
        >
          <span>Upload CV &amp; Evaluate Profile</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (!activeMatch || (!pipeline && isGenerating)) {
    return (
      <div className="koda-ivory-surface rounded-2xl p-10 flex items-center justify-center">
        <UnfoldingLetterLoader
          label="Running 5-stage founder research & connection discovery..."
          sublabel="Evaluating candidate evidence, official startup sources & factual grounding"
        />
      </div>
    );
  }

  const isInsufficient = Boolean(pipeline?.insufficient_information);
  const canApproveOrSend = Boolean(
    !isInsufficient &&
      liveAudit &&
      liveAudit.factual.passed &&
      liveAudit.evaluation.passed_factual_gate
  );
  const recipientDomain = userTestEmail.trim().split("@")[1]?.toLowerCase() || "";
  const testEmailBlockedDomain =
    Boolean(recipientDomain) &&
    recipientDomain === activeMatch.startup.domain.trim().toLowerCase().replace(/^www\./, "");

  return (
    <div className="space-y-6">
      {/* Strict SAFE_ASSIGNMENT_MODE Delivery Safety Notice */}
      <div className="rounded-2xl border border-[#1f5e5b]/30 bg-[#132b2c] text-[#f8f4ec] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#e79d83] shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-snug">
            <strong>Assignment Safety Mode Active (SAFE_ASSIGNMENT_MODE):</strong> Zero emails are
            ever sent to founders or startup domains. Test sends deliver exclusively to your own
            candidate inbox below; the intended founder is stored as metadata only.
          </div>
        </div>
        <span className="font-mono-hud text-[10px] uppercase tracking-[0.14em] rounded-full bg-[#f8f4ec]/10 px-3 py-1 text-[#e79d83]">
          FOUNDER SEND DISABLED
        </span>
      </div>

      {/* Relevant Context Bar */}
      <div className="rounded-2xl border border-[#1f5e5b]/25 bg-[#dce5d8]/45 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <FounderAvatar
            founderName={activeMatch.founder.name}
            publicHookUrl={activeMatch.founder.public_hook_url}
            avatarUrl={activeMatch.founder.avatar_url}
            startupName={activeMatch.startup.name}
            startupDomain={activeMatch.startup.domain}
            startupLogoUrl={activeMatch.startup.logo_url}
            size="sm"
          />
          <div className="text-[13px] text-[#132b2c]">
            <strong>Connection Summary:</strong>{" "}
            {activeVariation
              ? activeVariation.connection.title
              : activeMatch.whyRelevant}
          </div>
        </div>
        {lastSentThreadId && (
          <Link href="/app/crm" className="text-[12.5px] font-medium text-[#c65d3b] hover:underline">
            View Logged Copy in Outreach Inbox →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.22fr_0.78fr] gap-6 lg:items-start">
        {/* LEFT COLUMN: Multi-Stage Controls, 3 Variations & Editor */}
        <div className="koda-split-pane koda-scroll lg:pr-1.5 overscroll-contain min-h-0">
          <div className="koda-ivory-surface rounded-2xl p-6 space-y-5">
            {/* Founder Selector + Candidate Founder Guard */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#1e2421]/[0.1]">
              <div className="space-y-1.5 flex-1">
                <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e] block">
                  FOUNDER RECIPIENT ({activeMatch.startup.name.toUpperCase()} · FIT{" "}
                  {activeMatch.totalScore}/100)
                </label>
                <select
                  value={activeMatch.founder.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    guardUserEdits("Switch founder", () => {
                      setSelectedFounderId(nextId);
                      setSelectedConnectionId("");
                      setAdditionalResearch("");
                      setCustomInstruction("");
                      setVariationSeed(0);
                      router.replace(`/app/compose?founder=${encodeURIComponent(nextId)}`, {
                        scroll: false,
                      });
                    });
                  }}
                  className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3.5 py-2 text-[13.5px] font-medium text-[#1e2421]"
                >
                {rankedMatches.map((m) => (
                  <option key={m.founder.id} value={m.founder.id}>
                    {m.founder.name} — {m.startup.name} ({m.totalScore}/100)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {LENGTH_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    guardUserEdits(`Switch length to ${m.label}`, () => {
                      setLengthMode(m.id);
                      void runPipeline({ nextLength: m.id });
                    })
                  }
                  className={`rounded-full px-3 py-1.5 text-[11.5px] font-medium border cursor-pointer transition-colors ${
                    lengthMode === m.id
                      ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                      : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.14]"
                  }`}
                >
                  {m.label} <span className="opacity-70 text-[10px]">({m.hint})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Insufficient Research Honest Gate */}
          {isInsufficient && (
            <div className="rounded-xl border border-[#c65d3b]/40 bg-[#c65d3b]/[0.08] p-5 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#c65d3b] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-[15px] font-medium text-[#1e2421]">
                    {pipeline?.insufficient_message || INSUFFICIENT_RESEARCH_MESSAGE}
                  </div>
                  <p className="text-[12.5px] text-[#4e5852]">
                    No fabricated facts or filler templates were generated. You can add verified
                    founder/company research notes below or select another founder above.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={additionalResearch}
                  onChange={(e) => setAdditionalResearch(e.target.value)}
                  placeholder="Paste verified founder statement, product doc, or open role note..."
                  className="flex-1 rounded-lg border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-3 py-2 text-[12.5px] text-[#1e2421]"
                />
                <button
                  type="button"
                  disabled={!additionalResearch.trim() || isGenerating}
                  onClick={() => void runPipeline({ nextResearch: additionalResearch })}
                  className="rounded-lg bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12px] font-medium text-[#fdfbf7] cursor-pointer disabled:opacity-50"
                >
                  Re-run with Research
                </button>
              </div>
            </div>
          )}

          {/* 3 Genuinely Different Email Variations */}
          {!isInsufficient && pipeline && pipeline.variations.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                COMPARE 3 DISTINCT APPROACHES (DIFFERENT ANGLES &amp; FRAMING)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {pipeline.variations.map((v) => {
                  const selected = v.approach === (activeVariation?.approach ?? activeApproach);
                  return (
                    <button
                      key={v.approach}
                      type="button"
                      onClick={() =>
                        guardUserEdits(`Switch to ${v.approach_label}`, () => {
                          setActiveApproach(v.approach);
                          applyVariationText(v);
                        })
                      }
                      className={`text-left rounded-xl border p-3 transition-all cursor-pointer space-y-1.5 ${
                        selected
                          ? "bg-[#fdfbf7] border-[#1f5e5b] shadow-xs"
                          : "bg-[#f8f4ec]/70 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[12.5px] font-medium text-[#1e2421]">
                          {v.approach_label}
                        </span>
                        <span className="font-mono-hud text-[10.5px] font-medium text-[#c65d3b]">
                          {v.evaluation.overall_score}/100
                        </span>
                      </div>
                      <div className="font-mono-hud text-[9.5px] uppercase tracking-[0.12em] text-[#1f5e5b]">
                        {v.evidence_panel.why_this_works.selected_angle_label}
                      </div>
                      <p className="text-[11px] text-[#4e5852] line-clamp-2">
                        {v.paragraphs.opening}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Intelligent Tone Controls (6 Tones) + Evidence-Backed Connection Picker */}
          {!isInsufficient && (
            <div className="rounded-xl border border-[#1e2421]/[0.1] bg-[#f8f4ec]/75 p-4 space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#c65d3b]">
                    INTELLIGENT TONE CONTROLS (PRESERVES FACTS)
                  </span>
                  {!pipeline?.candidate_intel.is_founder_candidate && (
                    <span className="font-mono-hud text-[9.5px] text-[#7b857e]">
                      Founder-to-Founder disabled (non-founder resume)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TONES.map((t) => {
                    const disabled =
                      t.id === "founder_to_founder" &&
                      !pipeline?.candidate_intel.is_founder_candidate;
                    const active = tone === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={disabled || isGenerating}
                        title={
                          disabled
                            ? "Enabled only when candidate profile shows founder/co-founder experience."
                            : undefined
                        }
                        onClick={() =>
                          guardUserEdits(`Change tone to ${t.label}`, () => {
                            setTone(t.id);
                            void runPipeline({ nextTone: t.id });
                          })
                        }
                        className={`rounded-full px-3 py-1 text-[11px] font-medium border transition-colors ${
                          disabled
                            ? "bg-[#efe9dc] text-[#8d988b] border-[#1e2421]/[0.08] cursor-not-allowed opacity-70"
                            : active
                              ? "bg-[#c65d3b] text-[#fdfbf7] border-[#c65d3b] cursor-pointer"
                              : "bg-[#fdfbf7] text-[#4e5852] border-[#1e2421]/[0.12] hover:border-[#1f5e5b]/40 cursor-pointer"
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Discovered Connections Switcher (Stage C) */}
              {pipeline && pipeline.connections.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#7b857e]">
                    DISCOVERED EVIDENCE-BACKED CONNECTIONS (STAGE C RANKED)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {pipeline.connections.slice(0, 4).map((conn) => {
                      const active =
                        conn.id === (selectedConnectionId || activeVariation?.connection.id);
                      return (
                        <button
                          key={conn.id}
                          type="button"
                          onClick={() =>
                            guardUserEdits("Switch personalization connection", () => {
                              setSelectedConnectionId(conn.id);
                              void runPipeline({ nextConnectionId: conn.id });
                            })
                          }
                          className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                            active
                              ? "bg-[#fdfbf7] border-[#1f5e5b] shadow-xs"
                              : "bg-[#fdfbf7]/65 border-[#1e2421]/[0.1] hover:border-[#1f5e5b]/45"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-mono-hud text-[9.5px] uppercase tracking-[0.12em]">
                            <span className="text-[#1f5e5b]">
                              {conn.angle.replace(/_/g, " ")} · {conn.evidence_type}
                            </span>
                            <span className="text-[#c65d3b]">{conn.scores.total}/100</span>
                          </div>
                          <p className="text-[11.5px] text-[#1e2421] line-clamp-2 mt-1 leading-snug">
                            {conn.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Verified Research / Personal Note + Live LLM Boost */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2">
                <input
                  type="text"
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  placeholder="Optional truthful note (e.g. Available full-time from June or Add verified research)..."
                  className="rounded-lg border border-[#1e2421]/[0.14] bg-[#fdfbf7] px-3 py-1.5 text-[12px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    guardUserEdits("Regenerate with updated guidance", () => {
                      const nextSeed = variationSeed + 1;
                      setVariationSeed(nextSeed);
                      void runPipeline({
                        nextVariationSeed: nextSeed,
                        nextGuidance: customInstruction,
                      });
                    })
                  }
                  className="rounded-lg bg-[#132b2c] hover:bg-[#1f5e5b] px-3.5 py-1.5 text-[11.5px] font-medium text-[#f8f4ec] cursor-pointer disabled:opacity-60"
                >
                  Apply &amp; Remix
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-hud text-[9.5px] uppercase tracking-[0.12em] text-[#7b857e]">
                    REWRITE PARAGRAPH ONLY:
                  </span>
                  {PARAGRAPH_BUTTONS.map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      disabled={isGenerating}
                      onClick={() => {
                        const nextSeed = variationSeed + 1;
                        setVariationSeed(nextSeed);
                        void runPipeline({
                          regenTarget: btn.key,
                          nextVariationSeed: nextSeed,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-[#1e2421]/[0.14] bg-[#fdfbf7] hover:border-[#1f5e5b] px-2.5 py-0.5 text-[11px] text-[#1e2421] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-2.5 h-2.5 text-[#1f5e5b]" />
                      <span>{btn.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowLlmPanel((prev) => !prev)}
                  className="font-mono-hud text-[10px] uppercase tracking-[0.12em] text-[#1f5e5b] hover:underline cursor-pointer"
                >
                  {llmApiKey
                    ? `LLM STAGE-E ACTIVE (${llmProvider.toUpperCase()})`
                    : showLlmPanel
                      ? "Hide LLM Boost"
                      : "+ Optional Live LLM Boost"}
                </button>
              </div>

              {showLlmPanel && (
                <div className="rounded-lg border border-[#1e2421]/[0.1] bg-[#fdfbf7] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4e5852]">
                    <span>
                      Session-only key (stored in browser sessionStorage; guarded by Stage 9 factual verification):
                    </span>
                    {llmApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setLlmApiKey("");
                          try {
                            window.sessionStorage.removeItem("koda_llm_key_v1");
                          } catch {
                            // ignore
                          }
                          void runPipeline({ nextLlmKey: "" });
                        }}
                        className="text-[#c65d3b] hover:underline cursor-pointer font-medium"
                      >
                        Clear Key
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={llmProvider}
                      onChange={(e) => {
                        const next = e.target.value as LlmProviderChoice;
                        setLlmProvider(next);
                        try {
                          window.sessionStorage.setItem("koda_llm_provider_v1", next);
                        } catch {
                          // ignore
                        }
                      }}
                      className="rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-2.5 py-1.5 text-[12px] text-[#1e2421]"
                    >
                      <option value="gemini">Gemini</option>
                      <option value="groq">Groq</option>
                      <option value="openai">OpenAI</option>
                      <option value="openrouter">OpenRouter</option>
                    </select>
                    <input
                      type="password"
                      value={llmApiKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLlmApiKey(val);
                        try {
                          window.sessionStorage.setItem("koda_llm_key_v1", val);
                        } catch {
                          // ignore
                        }
                      }}
                      placeholder={`Paste ${llmProvider.toUpperCase()} API key (optional)...`}
                      className="flex-1 rounded-lg border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-1.5 text-[12px] text-[#1e2421]"
                    />
                    <button
                      type="button"
                      disabled={isGenerating || !llmApiKey.trim()}
                      onClick={() =>
                        guardUserEdits("Rewrite Stage E with LLM", () => {
                          void runPipeline({
                            nextLlmKey: llmApiKey.trim(),
                            nextLlmProvider: llmProvider,
                          });
                        })
                      }
                      className="shrink-0 rounded-lg bg-[#c65d3b] hover:bg-[#ad4c2d] px-3 py-1.5 text-[11.5px] font-medium text-[#fdfbf7] cursor-pointer disabled:opacity-50"
                    >
                      Run Stage-E LLM
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Confirmation Prompt protecting user edits */}
          {pendingOverwriteAction && (
            <div className="rounded-xl border border-[#c65d3b] bg-[#c65d3b]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12.5px] text-[#1e2421]">
                <strong>Preserve your edits?</strong> You manually edited this draft. Proceed with{" "}
                <em>{pendingOverwriteAction.label}</em> and overwrite?
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingOverwriteAction(null)}
                  className="rounded-full border border-[#1e2421]/[0.2] bg-[#fdfbf7] px-3 py-1 text-[11.5px] font-medium text-[#1e2421] cursor-pointer"
                >
                  Keep My Edits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const act = pendingOverwriteAction.run;
                    setPendingOverwriteAction(null);
                    setIsDirty(false);
                    act();
                  }}
                  className="rounded-full bg-[#c65d3b] px-3 py-1 text-[11.5px] font-medium text-[#fdfbf7] cursor-pointer"
                >
                  Replace Draft
                </button>
              </div>
            </div>
          )}

          {/* Edit vs Preview Toggle */}
          {!isInsufficient && activeVariation && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-full border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-1 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setViewMode("edit")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium cursor-pointer ${
                      viewMode === "edit" ? "bg-[#132b2c] text-[#f8f4ec]" : "text-[#4e5852]"
                    }`}
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    <span>Edit Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("preview")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium cursor-pointer ${
                      viewMode === "preview" ? "bg-[#132b2c] text-[#f8f4ec]" : "text-[#4e5852]"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Structured Preview</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {isDirty && (
                    <span className="rounded-full bg-[#efe9dc] px-2.5 py-0.5 font-mono-hud text-[10px] text-[#8b5a2b]">
                      EDITED BY YOU
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-hud text-[10.5px] ${
                      savedEntry?.reviewed
                        ? "bg-[#dce5d8] text-[#132b2c]"
                        : "bg-[#efe9dc] text-[#7b857e]"
                    }`}
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>{savedEntry?.reviewed ? "MARKED REVIEWED" : "PENDING REVIEW"}</span>
                  </span>
                </div>
              </div>

              <div className="relative">
                {isGenerating && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-[#f8f4ec]/90 backdrop-blur-[3px] p-6">
                    <UnfoldingLetterLoader
                      label="Synthesizing research-backed draft..."
                      sublabel="Checking evidence strength, anti-AI writing rules & factual traceability"
                    />
                  </div>
                )}

                {viewMode === "edit" ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                        <label>SUBJECT LINE</label>
                        <span>{countWords(subject)} WORDS</span>
                      </div>
                      <input
                        type="text"
                        value={subject}
                        onChange={(e) => {
                          setSubject(e.target.value);
                          setIsDirty(true);
                        }}
                        className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-4 py-2.5 text-[14.5px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                      />
                      {activeVariation.subject_variants.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="font-mono-hud text-[9.5px] uppercase text-[#7b857e]">
                            3 VARIATIONS:
                          </span>
                          {activeVariation.subject_variants.map((variant) => (
                            <button
                              key={variant}
                              type="button"
                              onClick={() => setSubject(variant)}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] cursor-pointer transition-colors ${
                                subject === variant
                                  ? "border-[#1f5e5b] bg-[#dce5d8]/50 text-[#132b2c] font-medium"
                                  : "border-[#1e2421]/[0.12] bg-[#fdfbf7] text-[#4e5852] hover:border-[#1f5e5b]/45"
                              }`}
                            >
                              {variant}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#7b857e]">
                        <label>INDIVIDUALLY WRITTEN EMAIL BODY</label>
                        <span>
                          {liveAudit?.wordCount ?? activeVariation.word_count} WORDS ·{" "}
                          {lengthMode.toUpperCase()}
                        </span>
                      </div>
                      <textarea
                        rows={11}
                        value={body}
                        onChange={(e) => {
                          setBody(e.target.value);
                          setIsDirty(true);
                        }}
                        className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] p-4 text-[14px] leading-[1.65] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#1e2421]/[0.12] bg-[#f8f4ec] p-5 space-y-4">
                    <div className="border-b border-[#1e2421]/[0.1] pb-3 space-y-1">
                      <div className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#7b857e]">
                        TO: {activeMatch.founder.name} ({activeMatch.founder.inferred_email_pattern})
                      </div>
                      <div className="text-[16px] font-medium text-[#1e2421]">Subject: {subject}</div>
                    </div>
                    <div className="whitespace-pre-wrap text-[14px] leading-[1.7] text-[#1e2421]">
                      {body}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#1e2421]/[0.08]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      guardUserEdits("Regenerate variation", () => {
                        const nextSeed = variationSeed + 1;
                        setVariationSeed(nextSeed);
                        void runPipeline({ nextVariationSeed: nextSeed });
                      })
                    }
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-3.5 py-2 text-[12px] font-medium text-[#1e2421] hover:border-[#1f5e5b] cursor-pointer disabled:opacity-70"
                  >
                    {isGenerating ? (
                      <SculpturalSpinner size="sm" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#c65d3b]" />
                    )}
                    <span>{isGenerating ? "Generating..." : "Regenerate"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-3.5 py-2 text-[12px] font-medium text-[#1e2421] hover:border-[#132b2c] cursor-pointer"
                  >
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] px-3.5 py-2 text-[12px] font-medium text-[#1e2421] hover:border-[#132b2c] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canApproveOrSend}
                    onClick={handleToggleReviewed}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-medium border ${
                      !canApproveOrSend
                        ? "bg-[#efe9dc] text-[#8d988b] border-[#1e2421]/[0.1] cursor-not-allowed"
                        : savedEntry?.reviewed
                          ? "bg-[#1f5e5b] text-[#f8f4ec] border-[#1f5e5b] cursor-pointer"
                          : "bg-[#f8f4ec] text-[#1e2421] border-[#1e2421]/[0.16] cursor-pointer"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{savedEntry?.reviewed ? "Reviewed ✓" : "Mark Reviewed"}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled
                    title="Direct sending to real founders is disabled."
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.14] bg-[#efe9dc] px-4 py-2 text-[12px] font-medium text-[#7b857e] cursor-not-allowed opacity-75"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Send to Founder (Disabled)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendToSelf()}
                    disabled={isSending || !canApproveOrSend}
                    className="inline-flex items-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-5 py-2 text-[12.5px] font-medium text-[#fdfbf7] shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSending ? <SculpturalSpinner size="sm" /> : <Send className="w-3.5 h-3.5" />}
                    <span>
                      {isSending
                        ? "Sending Copy..."
                        : provider === "simulator"
                          ? "Log in Local Outbox (No Email)"
                          : "Send Real Test Email to Yourself"}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
          </div>
        </div>

        {/* RIGHT COLUMN: Evidence Panel, Quality Evaluator (7 Criteria), Factual Verification & Self-Send */}
        <div className="koda-split-pane koda-scroll lg:pr-1.5 overscroll-contain min-h-0 space-y-5">
          {/* 1. Evidence Panel — Why This Email Was Written */}
          {activeVariation && !isInsufficient && (
            <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                  WHY THIS EMAIL WAS WRITTEN
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono-hud text-[10px] font-medium ${confidenceBadgeClass(
                    activeVariation.evidence_panel.confidence
                  )}`}
                >
                  {activeVariation.evidence_panel.confidence}
                </span>
              </div>

              {/* Founder Insight */}
              <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono-hud text-[9.5px] uppercase tracking-[0.14em] text-[#c65d3b]">
                  <span>FOUNDER / STARTUP INSIGHT</span>
                  <span>{activeVariation.evidence_panel.founder_insight.source_label}</span>
                </div>
                <p className="text-[12.5px] text-[#1e2421] leading-relaxed">
                  {activeVariation.evidence_panel.founder_insight.discovered}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7b857e]">
                  <span>
                    {activeVariation.evidence_panel.founder_insight.date_published
                      ? `Published: ${activeVariation.evidence_panel.founder_insight.date_published}`
                      : `Accessed: ${activeVariation.evidence_panel.founder_insight.date_accessed}`}
                  </span>
                  <a
                    href={activeVariation.evidence_panel.founder_insight.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#1f5e5b] hover:underline"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Personalization Connection + 5-Dimension Breakdown */}
              <div className="rounded-xl bg-[#f8f4ec] border border-[#1e2421]/[0.08] p-3.5 space-y-2">
                <div className="flex items-center justify-between font-mono-hud text-[9.5px] uppercase tracking-[0.14em] text-[#1f5e5b]">
                  <span>PERSONALIZATION CONNECTION</span>
                  <span>
                    {activeVariation.evidence_panel.personalization_connection.evidence_type.toUpperCase()}{" "}
                    ·{" "}
                    {activeVariation.evidence_panel.personalization_connection.dimension_scores.total}
                    /100
                  </span>
                </div>
                <p className="text-[12px] text-[#1e2421]">
                  <strong>Your Proof:</strong>{" "}
                  {activeVariation.evidence_panel.personalization_connection.candidate_experience}
                </p>
                <p className="text-[12px] text-[#4e5852]">
                  <strong>Connects To:</strong>{" "}
                  {activeVariation.evidence_panel.personalization_connection.founder_detail}
                </p>
                <div className="grid grid-cols-5 gap-1 pt-1 text-center font-mono-hud text-[9.5px]">
                  {[
                    {
                      l: "Tech",
                      v: activeVariation.evidence_panel.personalization_connection.dimension_scores
                        .technical_relevance,
                      m: 25,
                    },
                    {
                      l: "Proj",
                      v: activeVariation.evidence_panel.personalization_connection.dimension_scores
                        .project_experience_relevance,
                      m: 25,
                    },
                    {
                      l: "Prod",
                      v: activeVariation.evidence_panel.personalization_connection.dimension_scores
                        .startup_product_relevance,
                      m: 20,
                    },
                    {
                      l: "Rsrch",
                      v: activeVariation.evidence_panel.personalization_connection.dimension_scores
                        .founder_company_research_relevance,
                      m: 15,
                    },
                    {
                      l: "Role",
                      v: activeVariation.evidence_panel.personalization_connection.dimension_scores
                        .role_hiring_relevance,
                      m: 15,
                    },
                  ].map((d) => (
                    <div key={d.l} className="rounded-lg bg-[#fdfbf7] py-1 border border-[#1e2421]/[0.06]">
                      <div className="text-[#7b857e]">{d.l}</div>
                      <div className="text-[#132b2c] font-medium">
                        {d.v}/{d.m}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Why This Email Works + 5 Questions */}
              <div className="rounded-xl bg-[#dce5d8]/35 border border-[#1f5e5b]/20 p-3.5 space-y-1.5">
                <div className="font-mono-hud text-[9.5px] uppercase tracking-[0.14em] text-[#132b2c]">
                  WHY THIS ANGLE WAS SELECTED ·{" "}
                  {activeVariation.evidence_panel.why_this_works.selected_angle_label.toUpperCase()}
                </div>
                <p className="text-[12px] text-[#1e2421]">
                  {activeVariation.evidence_panel.why_this_works.reason_selected}
                </p>
                <p className="text-[11.5px] text-[#4e5852]">
                  {activeVariation.evidence_panel.why_this_works.relevance_summary}
                </p>
              </div>
            </div>
          )}

          {/* 2. Personalization Quality Evaluator (7 Criteria, Hard Penalties, Suggestions) */}
          {liveAudit && !isInsufficient && (
            <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#1f5e5b]">
                  QUALITY EVALUATOR (7 CRITERIA)
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-mono-hud text-[11.5px] font-medium ${
                    liveAudit.evaluation.passed_factual_gate &&
                    liveAudit.evaluation.overall_score >= 75
                      ? "bg-[#dce5d8] text-[#132b2c]"
                      : "bg-[#c65d3b]/15 text-[#c65d3b]"
                  }`}
                >
                  {liveAudit.evaluation.overall_score} / 100 ·{" "}
                  {liveAudit.evaluation.status.replace(/_/g, " ").toUpperCase()}
                </span>
              </div>

              <div className="space-y-2 text-[12px]">
                {liveAudit.evaluation.criteria.map((c) => (
                  <div key={c.key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[#1e2421] font-medium">{c.label}</span>
                      <span className="font-mono-hud text-[11px] text-[#4e5852]">
                        {c.score}/{c.max_score}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#efe9dc] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1f5e5b]"
                        style={{ width: `${Math.round((c.score / c.max_score) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {liveAudit.evaluation.hard_penalties.length > 0 && (
                <div className="rounded-lg bg-[#c65d3b]/10 border border-[#c65d3b]/30 p-3 space-y-1">
                  <div className="font-mono-hud text-[10px] uppercase text-[#c65d3b]">
                    HARD FACTUAL PENALTIES
                  </div>
                  {liveAudit.evaluation.hard_penalties.map((p) => (
                    <p key={p} className="text-[11.5px] text-[#c65d3b]">
                      • {p}
                    </p>
                  ))}
                </div>
              )}

              {liveAudit.evaluation.suggestions.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-[#1e2421]/[0.08]">
                  <div className="font-mono-hud text-[9.5px] uppercase text-[#7b857e]">
                    SUGGESTIONS &amp; ANTI-AI CHECK
                  </div>
                  {liveAudit.evaluation.suggestions.map((s) => (
                    <p key={s} className="text-[11.5px] text-[#4e5852]">
                      • {s}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. Final Factual Verification Ledger */}
          {liveAudit && !isInsufficient && (
            <div className="koda-ivory-surface rounded-2xl p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                  FINAL FACTUAL VERIFICATION
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-hud text-[10px] font-medium ${
                    liveAudit.factual.passed
                      ? "bg-[#dce5d8] text-[#132b2c]"
                      : "bg-[#c65d3b]/15 text-[#c65d3b]"
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>
                    {liveAudit.factual.passed
                      ? `${liveAudit.factual.claims.length} CLAIMS VERIFIED`
                      : `${liveAudit.factual.unsupported_claims.length} UNSUPPORTED`}
                  </span>
                </span>
              </div>

              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {liveAudit.factual.claims.map((claim) => (
                  <div
                    key={claim.id}
                    className={`rounded-xl border p-2.5 text-[11.5px] space-y-1 ${
                      claim.status === "unsupported"
                        ? "bg-[#c65d3b]/[0.07] border-[#c65d3b]/40"
                        : "bg-[#f8f4ec] border-[#1e2421]/[0.08]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[9.5px] uppercase">
                      <span className="text-[#7b857e]">
                        {claim.paragraph_key ? `${claim.paragraph_key.replace(/_/g, " ")} · ` : ""}
                        {claim.subject === "candidate" ? "Candidate Profile" : "Company Research"}
                      </span>
                      <span
                        className={
                          claim.status === "unsupported"
                            ? "text-[#c65d3b] font-medium"
                            : claim.status === "inferred"
                              ? "text-[#8b5a2b]"
                              : "text-[#1f5e5b] font-medium"
                        }
                      >
                        {claim.status.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-[#1e2421] leading-snug">&ldquo;{claim.statement}&rdquo;</p>
                    <p className="text-[11px] text-[#4e5852]">
                      {claim.supporting_source ? `Source: ${claim.supporting_source}` : claim.note}
                    </p>
                    {claim.source_url && (
                      <a
                        href={claim.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] text-[#1f5e5b] hover:underline"
                      >
                        <span>Inspect evidence link</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Send Copy to Self */}
          <div className="koda-ivory-surface rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#c65d3b]">
                SEND COPY TO YOUR INBOX
              </span>
              <span className="font-mono-hud text-[10px] text-[#7b857e]">
                {oauthStatus.gmail.connected
                  ? "GMAIL CONNECTED"
                  : oauthStatus.outlook.connected
                    ? "OUTLOOK CONNECTED"
                    : oauthStatus.smtp?.configured
                      ? "SMTP RELAY READY"
                      : oauthStatus.resend?.configured
                        ? "RESEND READY"
                        : "NO SERVER MAIL CONFIGURED"}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11.5px]">
              {(
                [
                  {
                    id: "smtp" as const,
                    label: "SMTP Email",
                    ready: Boolean(oauthStatus.smtp?.configured),
                  },
                  {
                    id: "resend" as const,
                    label: "Resend API",
                    ready: Boolean(oauthStatus.resend?.configured),
                  },
                  {
                    id: "gmail" as const,
                    label: "Gmail OAuth",
                    ready: Boolean(oauthStatus.gmail.connected),
                  },
                  {
                    id: "outlook" as const,
                    label: "Outlook OAuth",
                    ready: Boolean(oauthStatus.outlook.connected),
                  },
                  {
                    id: "simulator" as const,
                    label: "Local Outbox (Sim)",
                    ready: true,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setUserPickedProvider(true);
                    setProvider(opt.id);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 font-medium border cursor-pointer transition-colors ${
                    provider === opt.id
                      ? "bg-[#132b2c] text-[#f8f4ec] border-[#132b2c]"
                      : "bg-[#f8f4ec] text-[#4e5852] border-[#1e2421]/[0.12]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      opt.id === "simulator"
                        ? "bg-[#e79d83]"
                        : opt.ready
                          ? "bg-[#4ade80]"
                          : "bg-[#7b857e]/50"
                    }`}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {provider === "simulator" && (
              <div className="rounded-xl border border-[#c65d3b]/25 bg-[#c65d3b]/[0.07] p-3 text-[11.5px] leading-relaxed text-[#4e5852]">
                <strong className="text-[#1e2421]">Local Outbox (Simulator)</strong> saves test sends
                inside KODA&apos;s CRM only—it does <strong>not</strong> dispatch a real external
                email. To receive an email in your inbox, choose <strong>SMTP Email</strong>,{" "}
                <strong>Resend API</strong>, OAuth, or click <strong>Open in Mail App</strong> below.
              </div>
            )}

            {provider === "smtp" && !oauthStatus.smtp?.configured && (
              <div className="rounded-xl border border-[#c65d3b]/30 bg-[#f8f4ec] p-3 text-[11.5px] space-y-1 text-[#4e5852]">
                <div className="font-medium text-[#1e2421]">
                  Activate isolated delivery via a free transactional SMTP relay (e.g., Brevo — 300/day, no personal Google account):
                </div>
                <pre className="rounded-lg bg-[#132b2c] text-[#f8f4ec] p-2 font-mono-hud text-[10.5px] overflow-x-auto">
                  {`SMTP_HOST=smtp-relay.brevo.com\nSMTP_PORT=587\nSMTP_USER=your_brevo_login\nSMTP_PASS=your_brevo_smtp_key`}
                </pre>
                <div>Add these lines to `.env.local` in the project root and restart `npm run dev`.</div>
              </div>
            )}

            {provider === "resend" && !oauthStatus.resend?.configured && (
              <div className="rounded-xl border border-[#c65d3b]/30 bg-[#f8f4ec] p-3 text-[11.5px] space-y-1 text-[#4e5852]">
                <div className="font-medium text-[#1e2421]">Activate real delivery via Resend API:</div>
                <pre className="rounded-lg bg-[#132b2c] text-[#f8f4ec] p-2 font-mono-hud text-[10.5px] overflow-x-auto">
                  {`RESEND_API_KEY=re_xxxxxxxxx`}
                </pre>
                <div>Add to `.env.local` and restart `npm run dev`.</div>
              </div>
            )}

            {provider === "gmail" && !oauthStatus.gmail.connected && (
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#f8f4ec] p-3 text-[11.5px] text-[#4e5852] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {oauthStatus.gmail.configured
                    ? "Connect your own Gmail account via OAuth so each evaluator sends test copies from their own inbox:"
                    : "Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in .env.local to enable per-user Gmail OAuth."}
                </span>
                {oauthStatus.gmail.configured && (
                  <a
                    href={`/api/oauth/gmail/start?returnTo=${encodeURIComponent(
                      activeMatch ? `/app/compose?founder=${activeMatch.founder.id}` : "/app/compose"
                    )}`}
                    className="rounded-full bg-[#c65d3b] px-3 py-1 text-[11px] font-medium text-[#fdfbf7]"
                  >
                    Connect Gmail
                  </a>
                )}
              </div>
            )}

            {provider === "gmail" && oauthStatus.gmail.connected && (
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/45 p-3 text-[11.5px] text-[#132b2c] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Connected via Gmail OAuth as{" "}
                  <strong>{oauthStatus.gmail.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void disconnectOAuth("gmail")}
                  className="text-[11px] font-medium text-[#c65d3b] hover:underline cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            )}

            {provider === "outlook" && !oauthStatus.outlook.connected && (
              <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#f8f4ec] p-3 text-[11.5px] text-[#4e5852] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {oauthStatus.outlook.configured
                    ? "Connect your Outlook account to deliver real test copies via Microsoft Graph:"
                    : "Set MICROSOFT_CLIENT_ID & MICROSOFT_CLIENT_SECRET in .env.local to enable Outlook OAuth."}
                </span>
                {oauthStatus.outlook.configured && (
                  <a
                    href="/api/oauth/outlook/start"
                    className="rounded-full bg-[#c65d3b] px-3 py-1 text-[11px] font-medium text-[#fdfbf7]"
                  >
                    Connect Outlook
                  </a>
                )}
              </div>
            )}

            <div className="space-y-1">
              <label className="font-mono-hud text-[10px] uppercase tracking-[0.14em] text-[#7b857e] block">
                YOUR CANDIDATE EMAIL ADDRESS (TEST DELIVERY ONLY)
              </label>
              <input
                type="email"
                value={userTestEmail}
                onChange={(e) => setUserTestEmail(e.target.value)}
                className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] px-3 py-2 text-[13px]"
              />
              {testEmailBlockedDomain && (
                <p className="text-[11px] text-[#c65d3b] pt-0.5">
                  Blocked by SAFE_ASSIGNMENT_MODE: recipient cannot match startup domain ({activeMatch.startup.domain}). Use your personal candidate email instead.
                </p>
              )}
              <p className="text-[11px] text-[#7b857e] pt-0.5">
                Intended founder ({activeMatch.founder.name} @ {activeMatch.startup.name}) is saved as metadata only and never emailed.
              </p>
            </div>

            {/* Zero-config instant real-inbox launchers (mailto & RFC-822 .eml) */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e2421]/[0.08]">
              <button
                type="button"
                disabled={testEmailBlockedDomain || !userTestEmail.trim() || !canApproveOrSend}
                onClick={() => {
                  try {
                    const safe = buildSafeTestPayload({
                      userTestEmail,
                      founderName: activeMatch.founder.name,
                      startupName: activeMatch.startup.name,
                      startupDomain: activeMatch.startup.domain,
                      subject,
                      body,
                    });
                    const mailtoUrl = `mailto:${encodeURIComponent(safe.to)}?subject=${encodeURIComponent(
                      safe.subject
                    )}&body=${encodeURIComponent(safe.body)}`;
                    window.location.href = mailtoUrl;
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Enter a valid personal test email first.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1f5e5b]/35 bg-[#dce5d8]/55 hover:bg-[#dce5d8] px-3.5 py-1.5 text-[11.5px] font-medium text-[#132b2c] cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5 text-[#1f5e5b]" />
                <span>Open in Mail App (Send Self-Test)</span>
              </button>

              <button
                type="button"
                disabled={testEmailBlockedDomain || !userTestEmail.trim() || !canApproveOrSend}
                onClick={() => {
                  try {
                    const safe = buildSafeTestPayload({
                      userTestEmail,
                      founderName: activeMatch.founder.name,
                      startupName: activeMatch.startup.name,
                      startupDomain: activeMatch.startup.domain,
                      subject,
                      body,
                    });
                    const eml = buildEmlDownloadContent(safe, userTestEmail.trim());
                    const blob = new Blob([eml], { type: "message/rfc822;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `koda-test-${activeMatch.startup.id}.eml`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success("Downloaded RFC-822 .eml test copy.");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not export .eml draft.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:border-[#132b2c] px-3.5 py-1.5 text-[11.5px] font-medium text-[#1e2421] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#7b857e]" />
                <span>Download .eml</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense
      fallback={
        <div className="koda-ivory-surface rounded-2xl p-10 flex items-center justify-center">
          <UnfoldingLetterLoader label="Initializing Research-Driven Composer..." />
        </div>
      }
    >
      <ComposeInner />
    </Suspense>
  );
}
