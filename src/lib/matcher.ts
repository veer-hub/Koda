import type {
  CandidateProfile,
  CompanyNeed,
  Founder,
  MatchFactCitation,
  MatchReason,
  MatchResult,
  Startup,
} from "@/types/domain";
import { normalizeToken } from "@/lib/utils";

function toTokenSet(items: string[]): Set<string> {
  const set = new Set<string>();
  for (const item of items) {
    const norm = normalizeToken(item);
    if (norm) set.add(norm);
    for (const part of norm.split(/\s+/)) {
      if (part.length >= 2) set.add(part);
    }
  }
  return set;
}

const GENERIC_BUZZWORDS = new Set([
  "technology",
  "tech",
  "software",
  "platform",
  "company",
  "digital",
  "solutions",
  "services",
  "startup",
  "product",
  "business",
]);

interface DomainClusterRule {
  name: string;
  candidateSignals: RegExp;
  startupSignals: RegExp;
}

const DOMAIN_CLUSTERS: DomainClusterRule[] = [
  {
    name: "AI & ML Systems",
    candidateSignals: /\b(pytorch|tensorflow|llm|rag|langchain|langgraph|transformers|cuda|ml|machine learning|ai|voice ai|speech|asr|tts|openai|huggingface|agent|whisper|evals)\b/i,
    startupSignals: /\b(ai|llm|ml|voice|speech|agent|foundation model|inference|neural|copilot|computer vision|generative)\b/i,
  },
  {
    name: "Cloud & Infrastructure",
    candidateSignals: /\b(aws|gcp|azure|kubernetes|k8s|docker|terraform|kafka|clickhouse|redis|postgres|postgresql|distributed|rust|go|golang|observability|gpu|cuda)\b/i,
    startupSignals: /\b(cloud|infra|infrastructure|observability|kubernetes|database|data|gpu|compute|streaming|realtime|telemetry|saas)\b/i,
  },
  {
    name: "Developer Tools & SaaS",
    candidateSignals: /\b(sdk|api|cli|graphql|rest|typescript|next\.?js|playwright|testing|ci\/cd|devtools|open source|github|saas|b2b)\b/i,
    startupSignals: /\b(developer|devtools|sdk|api|saas|workflow|automation|b2b|agentic|infra|testing)\b/i,
  },
  {
    name: "Fintech & Payments",
    candidateSignals: /\b(fintech|payments|upi|ledger|banking|compliance|risk|fraud|kyc|stripe|razorpay|financial)\b/i,
    startupSignals: /\b(fintech|payments|upi|lending|banking|treasury|credit|wealth|insurance|financial)\b/i,
  },
  {
    name: "Full-Stack Web & Realtime",
    candidateSignals: /\b(react|next\.?js|typescript|tailwind|node\.?js|webrtc|websockets|frontend|full[- ]?stack|design systems)\b/i,
    startupSignals: /\b(web|webrtc|realtime|studio|saas|frontend|consumer|workspace|design|collaboration)\b/i,
  },
];

function extractCandidateCorpus(candidate: CandidateProfile): string {
  return [
    candidate.headline,
    ...candidate.skills,
    ...candidate.interests,
    ...candidate.proof_of_work.map((p) => `${p.title} ${p.metric} ${p.stack.join(" ")}`),
    candidate.answers?.excitingProblems ?? "",
    candidate.answers?.proudBuild ?? "",
    candidate.answers?.idealRole ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

function extractStartupCorpus(startup: Startup, founder: Founder): string {
  return [
    startup.sector,
    startup.one_liner,
    startup.why_work_here,
    ...startup.tech_stack,
    ...startup.active_needs.map((n) => `${n.title} ${n.category} ${n.required_skills.join(" ")}`),
    ...founder.themes_and_interests,
  ]
    .join(" ")
    .toLowerCase();
}

function tokenizePhrase(phrase: string): string[] {
  return normalizeToken(phrase)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !GENERIC_BUZZWORDS.has(w));
}

function overlapCount(sourceItems: string[], targetSet: Set<string>): string[] {
  const matched: string[] = [];
  const seen = new Set<string>();
  for (const item of sourceItems) {
    const norm = normalizeToken(item);
    if (targetSet.has(norm) && !seen.has(norm)) {
      seen.add(norm);
      matched.push(item);
    }
  }
  return matched;
}

export function rankFoundersForCandidate(
  candidate: CandidateProfile,
  startups: Startup[],
  founders: Founder[]
): MatchResult[] {
  const startupMap = new Map(startups.map((s) => [s.id, s]));

  const candidateSkillTokens = toTokenSet([
    ...candidate.skills,
    ...candidate.proof_of_work.flatMap((p) => p.stack),
  ]);
  const candidatePowWords = new Set(
    candidate.proof_of_work.flatMap((p) => [...tokenizePhrase(p.title), ...tokenizePhrase(p.metric)])
  );
  const candidateEduNormalized = candidate.education.map((e) => normalizeToken(e));
  const candidateCompanyNormalized = candidate.past_companies.map((c) => normalizeToken(c));
  const candidateInterestTokens = toTokenSet(candidate.interests);
  const candidateCorpus = extractCandidateCorpus(candidate);

  const candidateClusters = DOMAIN_CLUSTERS.filter((c) => c.candidateSignals.test(candidateCorpus));

  const results: MatchResult[] = [];

  for (const founder of founders) {
    const startup = startupMap.get(founder.startup_id);
    if (!startup) continue;

    const startupCorpus = extractStartupCorpus(startup, founder);
    const matchedDomainClusters = candidateClusters
      .filter((c) => c.startupSignals.test(startupCorpus))
      .map((c) => c.name);

    const reasons: MatchReason[] = [];
    const citations: MatchFactCitation[] = [];

    // =========================================================================
    // AXIS 1: Company-Need Fit (60 pts max)
    // =========================================================================

    // 1A. Need <-> Proof-of-Work & Skill Overlap (0 - 35 pts)
    const matchedNeeds: CompanyNeed[] = [];
    let bestNeedScore = 0;

    for (const need of startup.active_needs) {
      const reqMatches = overlapCount(need.required_skills, candidateSkillTokens);
      const needTitleWords = tokenizePhrase(need.title);
      const powTextHits = needTitleWords.filter((w) => candidatePowWords.has(w));
      const ratio = reqMatches.length / Math.max(1, need.required_skills.length);
      const urgencyBonus = need.urgency === "high" ? 3 : 0;
      const liveFreshnessBonus = need.is_live_ats && (reqMatches.length > 0 || powTextHits.length > 0) ? 2 : 0;
      const candidateRaw = Math.min(
        35,
        Math.round(ratio * 26 + Math.min(6, powTextHits.length * 2) + urgencyBonus + liveFreshnessBonus)
      );

      if (reqMatches.length > 0 || powTextHits.length > 0) {
        matchedNeeds.push(need);
      }
      if (candidateRaw > bestNeedScore) {
        bestNeedScore = candidateRaw;
      }
    }

    // Prioritize live ATS matches first when selecting primaryNeed
    matchedNeeds.sort((a, b) => Number(Boolean(b.is_live_ats)) - Number(Boolean(a.is_live_ats)));

    const needPoints = Math.min(35, bestNeedScore);
    const primaryNeed = matchedNeeds[0] ?? startup.active_needs[0];

    reasons.push({
      axis: "need_fit",
      label: "Need ↔ Proof Fit",
      points: needPoints,
      maxPoints: 35,
      detail:
        matchedNeeds.length > 0
          ? `Matches ${primaryNeed.is_live_ats ? "live ATS role" : "active need"} "${primaryNeed.title}"`
          : `Partial overlap with "${primaryNeed.title}"`,
    });

    if (primaryNeed) {
      citations.push({
        fact_id: primaryNeed.id,
        source: "company_need",
        label: primaryNeed.is_live_ats
          ? `Live ATS Role (${primaryNeed.category})`
          : `Active Need (${primaryNeed.category})`,
        detail: primaryNeed.title,
        url: primaryNeed.evidence_url,
      });
    }

    if (startup.recent_triggers[0]) {
      citations.push({
        fact_id: startup.recent_triggers[0].id,
        source: "trigger",
        label: `Trigger (${startup.recent_triggers[0].date})`,
        detail: startup.recent_triggers[0].summary,
        url: startup.recent_triggers[0].source_url,
      });
    }

    if (startup.product_audit_hooks[0]) {
      citations.push({
        fact_id: `audit_${startup.id}_01`,
        source: "audit_hook",
        label: "Product Observation",
        detail: startup.product_audit_hooks[0],
      });
    }

    let bestPow = candidate.proof_of_work[0];
    let bestPowHits = -1;
    const startupAllSkills = toTokenSet([
      ...startup.tech_stack,
      ...startup.active_needs.flatMap((n) => n.required_skills),
    ]);
    for (const pow of candidate.proof_of_work) {
      const hits = overlapCount(pow.stack, startupAllSkills).length;
      if (hits > bestPowHits) {
        bestPowHits = hits;
        bestPow = pow;
      }
    }
    if (bestPow) {
      citations.push({
        fact_id: bestPow.id,
        source: "candidate_proof",
        label: bestPow.title,
        detail: bestPow.metric,
        url: bestPow.url,
      });
    }

    // 1B. Tech Stack Overlap (0 - 15 pts)
    const matchedSkills = overlapCount(startup.tech_stack, candidateSkillTokens);
    const stackPoints = Math.min(
      15,
      Math.round((matchedSkills.length / Math.max(1, Math.min(5, startup.tech_stack.length))) * 15)
    );
    reasons.push({
      axis: "need_fit",
      label: "Tech Stack Match",
      points: stackPoints,
      maxPoints: 15,
      detail:
        matchedSkills.length > 0
          ? `Shared stack: ${matchedSkills.slice(0, 4).join(", ")}`
          : `Stack uses ${startup.tech_stack.slice(0, 3).join(", ")}`,
    });

    // 1C. Stage, City & Domain Cluster Fit (0 - 10 pts)
    const stageHit = candidate.target_stages.includes(startup.stage) ? 4 : 1;
    const cityHit =
      candidate.target_cities.includes(startup.city) || startup.city === "Remote" ? 3 : 1;
    const domainBonus = Math.min(3, matchedDomainClusters.length * 2);
    const stageCityPoints = Math.min(10, stageHit + cityHit + domainBonus);
    reasons.push({
      axis: "need_fit",
      label: "Domain, Stage & Location",
      points: stageCityPoints,
      maxPoints: 10,
      detail:
        matchedDomainClusters.length > 0
          ? `${matchedDomainClusters.slice(0, 2).join(" + ")} · ${startup.stage} • ${startup.city}`
          : `${startup.stage} • ${startup.city}`,
    });

    const needFitScore = Math.min(60, needPoints + stackPoints + stageCityPoints);

    // =========================================================================
    // AXIS 2: Warm Commonality (40 pts max)
    // =========================================================================

    // 2A. Shared Alma Mater / Ex-Company (0 - 20 pts)
    const founderEduNorm = founder.education.map((e) => normalizeToken(e));
    const founderCompanyNorm = founder.past_companies.map((c) => normalizeToken(c));

    const exactEduMatch = founder.education.find((_, idx) =>
      candidateEduNormalized.some(
        (ce) =>
          ce &&
          founderEduNorm[idx] &&
          (ce.includes(founderEduNorm[idx]) || founderEduNorm[idx].includes(ce))
      )
    );

    const iitSystemShared =
      !exactEduMatch &&
      candidateEduNormalized.some((e) => e.startsWith("iit ")) &&
      founderEduNorm.some((e) => e.startsWith("iit "));

    const exactCompanyMatch = founder.past_companies.find((_, idx) =>
      candidateCompanyNormalized.some(
        (cc) =>
          cc &&
          founderCompanyNorm[idx] &&
          (cc.includes(founderCompanyNorm[idx]) || founderCompanyNorm[idx].includes(cc))
      )
    );

    let alumniCompanyPoints = 0;
    const warmDetails: string[] = [];
    if (exactEduMatch) {
      alumniCompanyPoints += 14;
      warmDetails.push(`Shared alma mater (${exactEduMatch})`);
    } else if (iitSystemShared) {
      alumniCompanyPoints += 6;
      warmDetails.push("IIT alumni network");
    }

    if (exactCompanyMatch) {
      alumniCompanyPoints += 12;
      warmDetails.push(`Shared ex-company (${exactCompanyMatch})`);
    }
    alumniCompanyPoints = Math.min(20, alumniCompanyPoints);

    reasons.push({
      axis: "warm_commonality",
      label: "Alumni & Ex-Company",
      points: alumniCompanyPoints,
      maxPoints: 20,
      detail: warmDetails.length > 0 ? warmDetails.join(" • ") : "No direct school/company overlap",
    });

    // 2B. City, Ecosystem & Semantic Domain Themes Overlap (0 - 20 pts)
    const matchedThemes = overlapCount(
      [...founder.themes_and_interests, startup.sector],
      candidateInterestTokens
    );
    const themePoints = Math.min(12, matchedThemes.length * 5);
    const domainThemeBoost = Math.min(6, matchedDomainClusters.length * 3);
    const sameTargetCity = candidate.target_cities.includes(startup.city) ? 4 : 0;
    const cityThemePoints = Math.min(20, themePoints + domainThemeBoost + sameTargetCity);

    reasons.push({
      axis: "warm_commonality",
      label: "Themes & Ecosystem",
      points: cityThemePoints,
      maxPoints: 20,
      detail:
        matchedThemes.length > 0
          ? `Shared focus: ${matchedThemes.slice(0, 3).join(", ")}`
          : matchedDomainClusters.length > 0
            ? `Aligned cluster: ${matchedDomainClusters.slice(0, 2).join(", ")} (${startup.city})`
            : `${startup.city} • ${startup.sector}`,
    });

    if (warmDetails.length > 0 || matchedThemes.length > 0) {
      citations.push({
        fact_id: `warm_${founder.id}`,
        source: "warm_commonality",
        label: "Verified Warm Anchor",
        detail:
          warmDetails.length > 0
            ? warmDetails.join(" & ")
            : `Both focused on ${matchedThemes.slice(0, 2).join(" & ")} in ${startup.city}`,
        url: founder.public_hook_url,
      });
    }

    const warmthScore = Math.min(40, alumniCompanyPoints + cityThemePoints);
    const totalScore = Math.min(100, needFitScore + warmthScore);
    const hasSuitableOpening = matchedNeeds.length > 0 || matchedDomainClusters.length > 0;
    const openingRejectionReason = hasSuitableOpening
      ? undefined
      : `No open startup roles matched your resume skills (${candidate.skills.slice(0, 3).join(", ") || "profile"})`;

    const primaryOpening = primaryNeed?.title.replace(/^Live Role:\s*/i, "") || startup.sector;
    const sharedStackCopy =
      matchedSkills.length > 0
        ? matchedSkills.slice(0, 3).join(", ")
        : matchedDomainClusters[0] || startup.sector;
    const whyRelevant =
      matchedNeeds.length > 0
        ? `${startup.name} (${startup.sector}) is hiring for "${primaryOpening}", overlapping with your ${sharedStackCopy} experience${
            bestPow ? ` and your work on ${bestPow.title}` : ""
          }.`
        : matchedDomainClusters.length > 0
          ? `Strong ${matchedDomainClusters.join(" & ")} domain alignment with ${founder.name}'s focus on ${founder.themes_and_interests.slice(0, 2).join(" & ") || startup.sector}.`
          : `${startup.stage} ${startup.sector} company in ${startup.city}; limited overlap with your core resume stack.`;

    results.push({
      founder,
      startup,
      totalScore,
      needFitScore,
      warmthScore,
      hasSuitableOpening,
      openingRejectionReason,
      whyRelevant,
      matchedDomainClusters,
      matchedNeeds,
      matchedSkills,
      reasons,
      citations,
    });
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}
