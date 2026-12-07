import type {
  CandidateProfile,
  CompanyNeed,
  Founder,
  MatchFactCitation,
  MatchReason,
  MatchResult,
  Startup,
} from "@/types/domain";
import { classifyHiringSignal } from "@/lib/hiring-signals";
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

// Generic overlap skills weighted lower so generic matches cannot inflate scores
const GENERIC_TECH_SKILLS = new Set([
  "ai",
  "api",
  "rest api",
  "search",
  "pdf",
  "performance",
  "full stack",
  "full-stack",
  "cloud",
  "data",
  "software",
  "backend",
  "frontend",
  "saas",
]);

function skillWeight(skill: string): number {
  return GENERIC_TECH_SKILLS.has(normalizeToken(skill)) ? 0.45 : 1.0;
}

function normalizeDomainKey(domain: string): string {
  return domain.trim().toLowerCase().replace(/^www\./, "");
}

function startupRichnessScore(s: Startup): number {
  const liveCount = s.active_needs.filter((n) => n.is_live_ats).length;
  return liveCount * 10 + s.active_needs.length + s.recent_triggers.length;
}

function deduplicateStartups(startups: Startup[]): Map<string, Startup> {
  const canonicalById = new Map<string, Startup>();
  const byDomain = new Map<string, Startup>();

  for (const s of startups) {
    const dom = normalizeDomainKey(s.domain);
    const existingDom = byDomain.get(dom);
    if (!existingDom || startupRichnessScore(s) > startupRichnessScore(existingDom)) {
      byDomain.set(dom, s);
      canonicalById.set(s.id, s);
      if (existingDom && existingDom.id !== s.id) {
        canonicalById.set(existingDom.id, s);
      }
    } else {
      canonicalById.set(s.id, existingDom);
    }
  }
  return canonicalById;
}

function deduplicateFounders(founders: Founder[], canonicalStartupMap: Map<string, Startup>): Founder[] {
  const seenIds = new Set<string>();
  const seenPairs = new Set<string>();
  const deduped: Founder[] = [];

  for (const f of founders) {
    if (seenIds.has(f.id)) continue;
    const startup = canonicalStartupMap.get(f.startup_id);
    if (!startup) continue;
    const pairKey = `${startup.id}::${f.name.trim().toLowerCase()}`;
    if (seenPairs.has(pairKey)) continue;
    seenIds.add(f.id);
    seenPairs.add(pairKey);
    deduped.push(f.startup_id === startup.id ? f : { ...f, startup_id: startup.id });
  }
  return deduped;
}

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
  const startupMap = deduplicateStartups(startups);
  const uniqueFounders = deduplicateFounders(founders, startupMap);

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

  for (const founder of uniqueFounders) {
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
      const weightedMatchSum = reqMatches.reduce((sum, s) => sum + skillWeight(s), 0);
      const weightedTotal = Math.max(
        1,
        need.required_skills.reduce((sum, s) => sum + skillWeight(s), 0)
      );
      const needTitleWords = tokenizePhrase(need.title);
      const powTextHits = needTitleWords.filter((w) => candidatePowWords.has(w));
      const ratio = weightedMatchSum / weightedTotal;
      const urgencyBonus = need.urgency === "high" && (reqMatches.length > 0 || powTextHits.length > 0) ? 3 : 0;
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

    // Prioritize verified open roles first when selecting primaryNeed
    matchedNeeds.sort((a, b) => Number(Boolean(b.is_live_ats)) - Number(Boolean(a.is_live_ats)));

    const primaryNeed = matchedNeeds[0] ?? startup.active_needs[0];
    const classifiedPrimary = primaryNeed
      ? classifyHiringSignal(primaryNeed, startup)
      : classifyHiringSignal(
          {
            id: `hyp_${startup.id}`,
            category: "engineering",
            title: startup.one_liner,
            evidence_url: `https://${startup.domain}`,
            required_skills: startup.tech_stack.slice(0, 3),
            urgency: "medium",
          },
          startup
        );

    const hasMissingSourceEvidence =
      !primaryNeed ||
      !/^https?:\/\//i.test(primaryNeed.evidence_url) ||
      !/^https?:\/\//i.test(founder.public_hook_url);

    const needPoints = Math.max(0, Math.min(35, bestNeedScore - (hasMissingSourceEvidence ? 4 : 0)));

    reasons.push({
      axis: "need_fit",
      label: "Need ↔ Proof Fit",
      points: needPoints,
      maxPoints: 35,
      detail:
        matchedNeeds.length > 0
          ? `Matches ${classifiedPrimary.badgeShort}: "${primaryNeed.title}"`
          : `Limited overlap with "${primaryNeed?.title || startup.one_liner}" (${classifiedPrimary.badgeShort})`,
    });

    if (primaryNeed) {
      citations.push({
        fact_id: primaryNeed.id,
        source: "company_need",
        label: classifiedPrimary.categoryLabel,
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

    // 1B. Tech Stack Overlap (0 - 15 pts) with generic-tech inflation guard
    const matchedSkills = overlapCount(startup.tech_stack, candidateSkillTokens);
    const weightedMatchedStack = matchedSkills.reduce((sum, s) => sum + skillWeight(s), 0);
    const weightedStackDenom = Math.max(
      1,
      startup.tech_stack.slice(0, 5).reduce((sum, s) => sum + skillWeight(s), 0)
    );
    const stackPoints = Math.min(
      15,
      Math.round((weightedMatchedStack / weightedStackDenom) * 15)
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

    // Missing Skills computation (transparent skill gap ledger)
    const missingSkillsSet = new Set<string>();
    const missingSkills: string[] = [];
    const targetSkillsSource = [
      ...(primaryNeed?.required_skills ?? []),
      ...startup.tech_stack,
    ];
    for (const reqSkill of targetSkillsSource) {
      const norm = normalizeToken(reqSkill);
      if (norm && !candidateSkillTokens.has(norm) && !missingSkillsSet.has(norm)) {
        missingSkillsSet.add(norm);
        missingSkills.push(reqSkill);
      }
      if (missingSkills.length >= 6) break;
    }

    const projectRelevanceScore =
      bestPow && bestPowHits > 0
        ? Math.min(15, bestPowHits * 4 + (matchedNeeds.length > 0 ? 3 : 0))
        : 0;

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
    const hasSuitableOpening =
      matchedNeeds.length > 0 || (matchedDomainClusters.length > 0 && matchedSkills.length > 0);
    const openingRejectionReason = hasSuitableOpening
      ? undefined
      : `Low skill/need overlap with ${startup.name} (${missingSkills.slice(0, 3).join(", ") || startup.sector} missing from confirmed profile)`;

    const primaryOpening = primaryNeed?.title.replace(/^Live Role:\s*/i, "") || startup.sector;
    const sharedStackCopy =
      matchedSkills.length > 0
        ? matchedSkills.slice(0, 3).join(", ")
        : matchedDomainClusters[0] || startup.sector;

    let whyRelevant: string;
    if (matchedNeeds.length > 0) {
      if (classifiedPrimary.category === "verified_open_role") {
        whyRelevant = `${startup.name} (${startup.sector}) has a verified open listing ("${primaryOpening}"), matching your ${sharedStackCopy} background${
          bestPow ? ` and ${bestPow.title}` : ""
        }.`;
      } else if (classifiedPrimary.category === "public_hiring_signal") {
        whyRelevant = `${startup.name} (${startup.sector}) shows a public hiring board signal ("${primaryOpening}"), overlapping with your ${sharedStackCopy} experience${
          bestPow ? ` and ${bestPow.title}` : ""
        }.`;
      } else {
        whyRelevant = `Product/engineering opportunity hypothesis at ${startup.name} ("${primaryOpening}") — no verified open job listing confirmed, but directly aligns with your ${sharedStackCopy} skills${
          bestPow ? ` and ${bestPow.title}` : ""
        }.`;
      }
    } else if (hasSuitableOpening) {
      whyRelevant = `Aligned ${matchedDomainClusters.join(" & ")} engineering focus with ${founder.name}'s work in ${founder.themes_and_interests.slice(0, 2).join(" & ") || startup.sector} (no confirmed hiring listing matched directly).`;
    } else {
      whyRelevant = `Weak match: ${startup.stage} ${startup.sector} startup in ${startup.city} with limited overlap against your confirmed profile.`;
    }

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
      missingSkills,
      projectRelevanceScore,
      hiringSignalCategory: classifiedPrimary.category,
      hasMissingSourceEvidence,
      reasons,
      citations,
    });
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}
