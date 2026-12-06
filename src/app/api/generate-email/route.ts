import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live-store";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { lintOutreachEmail } from "@/lib/email-linter";
import { PRIVATE_NO_STORE_HEADERS, validatePublicHostname } from "@/lib/security";
import { assertPublicDnsResolution } from "@/lib/security-server";
import {
  regenerateEmailParagraph,
  runPersonalizationPipeline,
} from "@/lib/personalization/pipeline";
import type {
  CandidateProfile,
  EmailAngle,
  EmailApproachId,
  EmailDraft,
  EmailLengthMode,
  EmailParagraphKey,
  EmailParagraphs,
  EmailVoiceTone,
  PersonalizationAngle,
} from "@/types/domain";

function mapVoiceTone(raw?: string): EmailVoiceTone {
  switch (raw) {
    case "professional":
    case "conversational":
    case "confident":
    case "technical":
    case "warm":
    case "founder_to_founder":
      return raw;
    case "technical_deep":
      return "technical";
    case "warm_concise":
      return "warm";
    case "peer_builder":
    default:
      return "conversational";
  }
}

function mapPreferredAngle(raw?: string): PersonalizationAngle | undefined {
  switch (raw) {
    case "product_based":
    case "technical_contribution":
    case "founder_research":
    case "problem_solving":
    case "hiring_based":
      return raw;
    case "product_audit":
      return "product_based";
    case "company_need":
      return "technical_contribution";
    case "shared_context":
      return "founder_research";
    default:
      return undefined;
  }
}

function mapLegacyAngle(angle?: PersonalizationAngle | null): EmailAngle {
  if (angle === "product_based") return "product_audit";
  if (angle === "founder_research" || angle === "problem_solving") return "shared_context";
  return "company_need";
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const candidate = body?.candidate as CandidateProfile | undefined;
    const founderId = String(body?.founderId || "");

    if (!candidate || !founderId) {
      return NextResponse.json(
        { error: "Missing candidate profile or founderId." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const { startups, founders } = await getLiveSnapshot();
    const ranked = rankFoundersForCandidate(candidate, startups, founders);
    const match = ranked.find((r) => r.founder.id === founderId);

    if (!match) {
      return NextResponse.json(
        { error: "Founder not found." },
        { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    let safeToFetchLive = false;
    const hostCheck = validatePublicHostname(match.startup.domain);
    if (hostCheck.ok) {
      try {
        await assertPublicDnsResolution(hostCheck.hostname);
        safeToFetchLive = true;
      } catch {
        safeToFetchLive = false;
      }
    }

    const tone = mapVoiceTone(body?.tone ? String(body.tone) : undefined);
    const lengthMode: EmailLengthMode =
      body?.lengthMode === "concise" ||
      body?.lengthMode === "standard" ||
      body?.lengthMode === "detailed"
        ? body.lengthMode
        : body?.tone === "warm_concise"
          ? "concise"
          : "standard";
    const activeApproach: EmailApproachId =
      body?.activeApproach === "direct_concise" ||
      body?.activeApproach === "technical_project" ||
      body?.activeApproach === "research_conversational"
        ? body.activeApproach
        : "research_conversational";
    const preferredAngle = mapPreferredAngle(body?.angle ? String(body.angle) : undefined);
    const preferredConnectionId = body?.connectionId ? String(body.connectionId) : undefined;
    const customInstruction = body?.customInstruction
      ? String(body.customInstruction)
      : undefined;
    const additionalResearch = body?.additionalResearch
      ? String(body.additionalResearch)
      : undefined;
    const variationSeed =
      typeof body?.variationSeed === "number" ? body.variationSeed : 0;

    const rawProvider = body?.llmProvider ? String(body.llmProvider) : "";
    const rawApiKey = body?.llmApiKey ? String(body.llmApiKey).trim() : "";
    const validProviders = new Set(["gemini", "groq", "openai", "openrouter"]);
    const llmOverride =
      validProviders.has(rawProvider) && rawApiKey
        ? {
            provider: rawProvider as "gemini" | "groq" | "openai" | "openrouter",
            apiKey: rawApiKey,
          }
        : undefined;

    const regen = body?.regenerateParagraph as
      | {
          target?: EmailParagraphKey;
          currentParagraphs?: EmailParagraphs;
          subject?: string;
          approach?: EmailApproachId;
        }
      | undefined;

    const pipeline = await runPersonalizationPipeline({
      candidate,
      match,
      tone,
      lengthMode,
      activeApproach: regen?.approach ?? activeApproach,
      preferredAngle,
      preferredConnectionId,
      customInstruction,
      additionalResearch,
      variationSeed,
      fetchLivePublicPages: !regen && safeToFetchLive,
      llmOverride: regen ? undefined : llmOverride,
    });

    if (
      regen?.target &&
      regen.currentParagraphs &&
      pipeline.active_variation &&
      !pipeline.insufficient_information
    ) {
      const targetVariation =
        pipeline.variations.find((v) => v.approach === (regen.approach ?? activeApproach)) ??
        pipeline.active_variation;
      const updatedVariation = regenerateEmailParagraph({
        target: regen.target,
        currentParagraphs: regen.currentParagraphs,
        subject: regen.subject ?? targetVariation.subject,
        variation: targetVariation,
        candidate,
        candidateIntel: pipeline.candidate_intel,
        founderIntel: pipeline.founder_intel,
        allConnections: pipeline.connections,
        variationSeed,
        customInstruction,
      });

      pipeline.variations = pipeline.variations.map((v) =>
        v.approach === updatedVariation.approach ? updatedVariation : v
      );
      pipeline.active_variation = updatedVariation;
    }

    const activeVar = pipeline.active_variation;
    const draft: EmailDraft | null = activeVar
      ? {
          id: `draft_${match.founder.id}_${activeVar.approach}`,
          founder_id: match.founder.id,
          startup_id: match.startup.id,
          angle: mapLegacyAngle(activeVar.angle),
          subject: activeVar.subject,
          body: activeVar.body,
          fact_ids: activeVar.fact_ids,
          highlighted_spans: [
            {
              text: activeVar.paragraphs.opening,
              fact_id: activeVar.connection.founder_finding_ids[0] ?? match.founder.id,
              label: "Founder / Company Insight",
            },
            {
              text: activeVar.paragraphs.relevance_bridge,
              fact_id: activeVar.connection.candidate_claim_ids[0] ?? "candidate_evidence",
              label: "Candidate Proof",
            },
          ],
          citations: match.citations,
          engine_mode: activeVar.engine_mode,
          subject_variants: activeVar.subject_variants,
          personalization_score: activeVar.evaluation.overall_score,
        }
      : null;

    const lint = draft
      ? lintOutreachEmail({
          subject: draft.subject,
          body: draft.body,
          factIds: draft.fact_ids,
          citations: match.citations,
        })
      : null;

    return NextResponse.json({ pipeline, draft, lint }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error("Email generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate email draft." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
