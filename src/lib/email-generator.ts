import type {
  CandidateProfile,
  EmailAngle,
  EmailDraft,
  HighlightedSpan,
  MatchResult,
} from "@/types/domain";

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function buildWarmClause(match: MatchResult): { clause: string; warmFactId?: string } {
  const warmCitation = match.citations.find((c) => c.source === "warm_commonality");
  if (!warmCitation) return { clause: "" };

  const eduMatch = match.reasons.find((r) => r.label === "Alumni & Ex-Company");
  if (eduMatch && eduMatch.points >= 6 && !eduMatch.detail.includes("No direct")) {
    return {
      clause: `Also noticed our shared background (${eduMatch.detail.toLowerCase()}) while building for ${match.startup.city}.`,
      warmFactId: warmCitation.fact_id,
    };
  }

  return {
    clause: `Also closely following ${match.startup.name}'s work in ${match.startup.sector} (${match.startup.city}).`,
    warmFactId: warmCitation.fact_id,
  };
}

export function generateDeterministicEmail(params: {
  candidate: CandidateProfile;
  match: MatchResult;
  angle: EmailAngle;
}): EmailDraft {
  const { candidate, match, angle } = params;
  const founderFirst = firstName(match.founder.name);
  const candidateFirst = firstName(candidate.name);

  const primaryNeed = match.matchedNeeds[0] ?? match.startup.active_needs[0];
  const trigger = match.startup.recent_triggers[0];
  const auditHook = match.startup.product_audit_hooks[0];
  const bestPow =
    match.citations.find((c) => c.source === "candidate_proof") ??
    (candidate.proof_of_work[0]
      ? {
          fact_id: candidate.proof_of_work[0].id,
          source: "candidate_proof" as const,
          label: candidate.proof_of_work[0].title,
          detail: candidate.proof_of_work[0].metric,
        }
      : null);

  const { clause: warmClause, warmFactId } = buildWarmClause(match);
  const factIds: string[] = [];
  const highlightedSpans: HighlightedSpan[] = [];

  let subject = "";
  let hookParagraph = "";
  let bridgeParagraph = "";
  let ctaParagraph = "";

  const powText = bestPow
    ? `At ${bestPow.label}, I ${bestPow.detail.charAt(0).toLowerCase()}${bestPow.detail.slice(1).replace(/\.$/, "")}.`
    : `I've shipped production projects in ${candidate.skills.slice(0, 3).join(", ")}.`;

  if (bestPow) {
    factIds.push(bestPow.fact_id);
    highlightedSpans.push({
      text: powText,
      fact_id: bestPow.fact_id,
      label: bestPow.label,
    });
  }

  if (angle === "product_audit" && auditHook) {
    const cleanAuditId = `audit_${match.startup.id}_01`;
    factIds.push(cleanAuditId);
    if (primaryNeed) factIds.push(primaryNeed.id);

    subject = `Quick UX note on ${match.startup.name}'s workflow`;
    hookParagraph = `Was testing ${match.startup.name}'s product and noticed a small bottleneck: ${auditHook}`;
    bridgeParagraph = `${powText} I'd love to help ship fixes around ${primaryNeed?.title.toLowerCase() ?? "your core web flow"}.`;
    ctaParagraph = warmClause
      ? `${warmClause} Happy to send a 2-min Loom walkthrough or chat for 12 mins this week?`
      : `Happy to send a 2-min Loom showing a working patch, or jump on a 12-min chat?`;

    highlightedSpans.push({
      text: auditHook,
      fact_id: cleanAuditId,
      label: "Product Observation",
    });
  } else if (angle === "shared_context") {
    if (primaryNeed) factIds.push(primaryNeed.id);
    if (trigger) factIds.push(trigger.id);

    subject = `${candidate.education[0] || match.startup.city} builder <> ${match.startup.name}`;
    hookParagraph = warmClause
      ? `${warmClause} Saw ${match.startup.name}'s recent milestone: ${trigger?.summary ?? primaryNeed?.title}`
      : `Been following ${match.startup.name}'s work on ${primaryNeed?.title ?? match.startup.one_liner}.`;
    bridgeParagraph = `${powText} Given your focus on ${primaryNeed?.title.toLowerCase() ?? match.startup.sector}, I'd love to contribute as a founding full-stack intern.`;
    ctaParagraph = `Worth a brief 12-min chat or a 2-min Loom on how I'd tackle this?`;
  } else {
    if (primaryNeed) factIds.push(primaryNeed.id);
    if (trigger) factIds.push(trigger.id);

    const cleanNeedTitle = primaryNeed?.title.replace(/^Live Role:\s*/i, "") || match.startup.sector;
    const shortNeed = cleanNeedTitle.split(" ").slice(0, 5).join(" ");
    subject = `${shortNeed} at ${match.startup.name}`;
    hookParagraph = primaryNeed?.is_live_ats
      ? `Saw ${match.startup.name}'s live opening for ${cleanNeedTitle} and recent update (${trigger?.date ?? "recent"}).`
      : trigger
        ? `Saw ${match.startup.name}'s update (${trigger.date}) and noticed you're prioritizing ${cleanNeedTitle.toLowerCase()}.`
        : `Noticed ${match.startup.name} is actively focused on ${cleanNeedTitle.toLowerCase()}.`;
    bridgeParagraph = `${powText} Happy to share the repo and benchmark notes.`;
    ctaParagraph = warmClause
      ? `${warmClause} Worth a 12-min chat or a 2-min Loom showing how I'd help ship this?`
      : `Worth a 12-min chat or a quick 2-min Loom showing how I'd help ship this?`;

    if (primaryNeed) {
      highlightedSpans.push({
        text: hookParagraph,
        fact_id: primaryNeed.id,
        label: primaryNeed.is_live_ats ? "Live ATS Role" : "Active Need",
      });
    }
  }

  if (warmFactId && !factIds.includes(warmFactId)) {
    factIds.push(warmFactId);
  }
  if (warmClause && warmFactId) {
    highlightedSpans.push({
      text: warmClause,
      fact_id: warmFactId,
      label: "Warm Commonality",
    });
  }

  const body = `Hi ${founderFirst},

${hookParagraph}

${bridgeParagraph}

${ctaParagraph}

— ${candidateFirst}`;

  return {
    id: `draft_${match.founder.id}_${angle}`,
    founder_id: match.founder.id,
    startup_id: match.startup.id,
    angle,
    subject,
    body,
    fact_ids: factIds,
    highlighted_spans: highlightedSpans,
    citations: match.citations,
    engine_mode: "deterministic",
  };
}

export function generateDay4FollowUp(params: {
  founderName: string;
  startupName: string;
  candidateName: string;
  originalSubject: string;
  needTitle: string;
}): { subject: string; body: string } {
  const founderFirst = firstName(params.founderName);
  const candidateFirst = firstName(params.candidateName);

  return {
    subject: params.originalSubject.startsWith("Re:")
      ? params.originalSubject
      : `Re: ${params.originalSubject}`,
    body: `Hi ${founderFirst},

Quick bump on my note below—put together a 2-minute prototype note on ${params.needTitle.replace(/^Live Role:\s*/i, "").toLowerCase()} for ${params.startupName}.

Happy to drop the link here if helpful, no rush either way.

— ${candidateFirst}`,
  };
}

export async function generateEmailWithOptionalLlm(params: {
  candidate: CandidateProfile;
  match: MatchResult;
  angle: EmailAngle;
}): Promise<EmailDraft> {
  const baseline = generateDeterministicEmail(params);

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const ollamaUrl = process.env.OLLAMA_BASE_URL?.trim();

  if (!groqKey && !openRouterKey && !ollamaUrl) {
    return baseline;
  }

  const allowedFacts = params.match.citations
    .map((c) => `- [${c.fact_id}] (${c.source}): ${c.label} — ${c.detail}`)
    .join("\n");

  const systemPrompt = `You write ultra-crisp cold emails from an Indian engineering intern candidate to an Indian startup founder.
Rules:
1. Output strict JSON ONLY: {"subject":"...","body":"...","fact_ids":["..."],"highlighted_phrases":["..."]}.
2. Body MUST be <= 105 words, 4 short paragraphs (Hook, Proof-of-Work Bridge, Warm Anchor if verified, 12-min/Loom CTA).
3. Cite ONLY fact_ids from the Verified Facts list. Never invent schools, past companies, metrics, or funding dates.
4. Zero AI clichés ("hope this finds you well", "passionate", "synergy", "delve", "cutting-edge").`;

  const userPrompt = `Candidate: ${params.candidate.name} (${params.candidate.headline})
Target Founder: ${params.match.founder.name}, ${params.match.founder.role} at ${params.match.startup.name}
Angle: ${params.angle}
Verified Facts:
${allowedFacts}`;

  try {
    let endpoint = "";
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    let model = "";
    let engineMode: EmailDraft["engine_mode"] = "deterministic";

    if (groqKey) {
      endpoint = "https://api.groq.com/openai/v1/chat/completions";
      headers.Authorization = `Bearer ${groqKey}`;
      model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
      engineMode = "groq";
    } else if (openRouterKey) {
      endpoint = "https://openrouter.ai/api/v1/chat/completions";
      headers.Authorization = `Bearer ${openRouterKey}`;
      model = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";
      engineMode = "openrouter";
    } else if (ollamaUrl) {
      endpoint = `${ollamaUrl.replace(/\/$/, "")}/v1/chat/completions`;
      model = process.env.OLLAMA_MODEL || "llama3.1:8b";
      engineMode = "ollama";
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        model,
        temperature: 0.35,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) return baseline;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return baseline;

    const parsed = JSON.parse(content) as {
      subject?: string;
      body?: string;
      fact_ids?: string[];
      highlighted_phrases?: string[];
    };

    const validFactSet = new Set(params.match.citations.map((c) => c.fact_id));
    const filteredFacts = Array.isArray(parsed.fact_ids)
      ? parsed.fact_ids.filter((id) => validFactSet.has(id))
      : baseline.fact_ids;

    if (!parsed.subject?.trim() || !parsed.body?.trim()) {
      return baseline;
    }

    const finalFactIds = filteredFacts.length > 0 ? filteredFacts : baseline.fact_ids;
    const spans: HighlightedSpan[] = Array.isArray(parsed.highlighted_phrases)
      ? parsed.highlighted_phrases
          .filter((p) => typeof p === "string" && parsed.body!.includes(p))
          .map((text, idx) => ({
            text,
            fact_id: finalFactIds[idx] ?? finalFactIds[0] ?? "grounded",
            label: "Grounded Fact",
          }))
      : [];

    return {
      ...baseline,
      subject: parsed.subject.trim(),
      body: parsed.body.trim(),
      fact_ids: finalFactIds,
      highlighted_spans: spans,
      engine_mode: engineMode,
    };
  } catch {
    return baseline;
  }
}
