import type {
  CandidateProfile,
  CandidateTrack,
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
  {
    name: "Product & Design Systems",
    candidateSignals: /\b(figma|product design|ui\/ux|user research|wireframing|prototyping|design systems|product management|roadmapping|a\/b testing|framer)\b/i,
    startupSignals: /\b(product|design|ux|ui|figma|studio|workspace|collaboration|consumer|b2b)\b/i,
  },
  {
    name: "Growth, Marketing & GTM",
    candidateSignals: /\b(growth marketing|performance marketing|seo|content marketing|b2b sales|enterprise sales|outbound|demand generation|partnerships|customer success|hubspot|salesforce|crm|brand strategy|gtm)\b/i,
    startupSignals: /\b(gtm|growth|marketing|sales|inbound|outbound|crm|pipeline|customer|b2b|saas)\b/i,
  },
  {
    name: "Data & Business Analytics",
    candidateSignals: /\b(sql|data analytics|business intelligence|tableau|power bi|looker|mixpanel|amplitude|excel|dbt|snowflake|bigquery|statistics)\b/i,
    startupSignals: /\b(data|analytics|clickhouse|sql|telemetry|catalog|metadata|bi|warehouse)\b/i,
  },
  {
    name: "Finance, Compliance & Ops",
    candidateSignals: /\b(financial modeling|accounting|corporate finance|fp&a|risk management|compliance|soc 2|legal|operations|supply chain|procurement|founder'?s office|strategy|consulting|chief of staff|gst|tds|audit|tally|sap|oracle|reconciliation|capex|opex|budget|variance|financial statement|bookkeeping|ledger|vouching|itr|bba|b\.com|chartered accountant)\b/i,
    startupSignals: /\b(finance|fintech|compliance|soc 2|grc|risk|tax|gst|tds|ledger|audit|reconciliation|fp&a|ops_finance|banking|treasury|wealth|insurance|security|operations|gtm)\b/i,
  },
];

const SPECIALIST_NON_TECH_SIGNAL_RE =
  /\b(biotechnology|clinical research|clinical trials?|pharmacovigilance|bioinformatics|mechanical engineering|cad|autocad|solidworks|ansys|matlab|revit|hardware|embedded systems|medicine|mbbs|b\.?pharm|civil engineering|chemical engineering|metallurgy|architecture|interior design|fashion|journalism|hospitality|structural engineering|corporate law|llb|contract drafting|m&a|talent acquisition|hrbp|workday|premiere pro|after effects|filmmaking|teaching|curriculum design)\b/gi;

const TRACK_RULES: Array<{ track: CandidateTrack; regex: RegExp }> = [
  {
    track: "Engineering & AI",
    regex: /\b(typescript|javascript|python|go|golang|rust|java|c\+\+|react|next\.?js|node\.?js|pytorch|tensorflow|llm|rag|kubernetes|docker|aws|gcp|webrtc|websockets|postgres|software engineer|full[- ]?stack|backend|frontend)\b/gi,
  },
  {
    track: "Product & Design",
    regex: /\b(figma|product design|ui\/ux|user research|wireframing|prototyping|design systems|product management|product manager|roadmapping|a\/b testing|framer)\b/gi,
  },
  {
    track: "Growth, Sales & GTM",
    regex: /\b(growth marketing|performance marketing|seo|content marketing|b2b sales|enterprise sales|cold outbound|demand generation|partnerships|customer success|hubspot|salesforce|crm|copywriting|brand strategy|social media|go-to-market|gtm)\b/gi,
  },
  {
    track: "Data & Analytics",
    regex: /\b(sql|data analytics|business intelligence|tableau|power bi|looker|mixpanel|amplitude|excel|dbt|snowflake|bigquery|statistics|spss|pivot tables)\b/gi,
  },
  {
    track: "Finance, Risk & Ops",
    regex: /\b(financial modeling|accounting|corporate finance|fp&a|risk management|compliance|soc 2|legal|contract negotiation|operations|supply chain|procurement|gst|tds|auditing|audit|tally|sap|oracle|reconciliation|budgeting|variance analysis|financial statement|bookkeeping|ledger|bba|chartered accountant)\b/gi,
  },
  {
    track: "Founder's Office & Strategy",
    regex: /\b(founder'?s office|chief of staff|strategy|venture capital|consulting|project management)\b/gi,
  },
];

const BUSINESS_NON_TECH_SKILL_SET = new Set([
  "figma",
  "product design",
  "ui/ux",
  "design systems",
  "user research",
  "prototyping",
  "product management",
  "roadmapping",
  "growth marketing",
  "performance marketing",
  "seo",
  "content marketing",
  "b2b sales",
  "enterprise sales",
  "outbound gtm",
  "crm",
  "partnerships",
  "customer success",
  "data analytics",
  "business intelligence",
  "tableau",
  "power bi",
  "financial modeling",
  "fp&a",
  "accounting",
  "corporate finance",
  "compliance",
  "soc 2",
  "risk management",
  "legal",
  "strategy",
  "founder's office",
  "operations",
  "excel",
  "tally",
  "sap",
  "oracle erp",
  "gst compliance",
  "tds",
  "auditing",
  "bank reconciliation",
  "budgeting",
  "variance analysis",
  "go-to-market strategy",
  "financial statement analysis",
  "canva",
  "powerpoint",
  "pivot tables",
  "spss",
  "sql",
]);

function isNeedCompatibleWithTrack(
  need: CompanyNeed,
  track: CandidateTrack,
  reqMatches: string[]
): boolean {
  if (track === "Engineering & AI") return true;
  if (track === "Other / Specialist Domain") {
    return reqMatches.length >= 2;
  }
  if (need.category === "engineering" || need.category === "ai_infra") {
    return reqMatches.length >= 3;
  }
  if (need.category === "product") {
    const hasBusinessMatch = reqMatches.some((s) =>
      BUSINESS_NON_TECH_SKILL_SET.has(s.toLowerCase())
    );
    return hasBusinessMatch || reqMatches.length >= 2;
  }
  return true;
}

function trackCategoryPriority(need: CompanyNeed, track: CandidateTrack): number {
  if (track === "Engineering & AI") return need.is_live_ats ? 10 : 5;
  const preferred: Record<CandidateTrack, string[]> = {
    "Finance, Risk & Ops": ["ops_finance", "data", "gtm"],
    "Founder's Office & Strategy": ["ops_finance", "gtm", "product"],
    "Growth, Sales & GTM": ["gtm", "ops_finance", "product"],
    "Product & Design": ["design", "product", "gtm"],
    "Data & Analytics": ["data", "ops_finance", "gtm"],
    "Other / Specialist Domain": ["ops_finance", "gtm", "product", "data", "design"],
    "Engineering & AI": ["engineering", "ai_infra", "product"],
  };
  const idx = preferred[track].indexOf(need.category);
  const trackScore = idx === -1 ? 0 : (preferred[track].length - idx) * 10;
  return trackScore + (need.is_live_ats ? 20 : 0);
}

export function detectCandidateFunctionalTrack(candidate: CandidateProfile): {
  track: CandidateTrack;
  isTechAligned: boolean;
  detectedSignals: string[];
} {
  const corpus = extractCandidateCorpus(candidate);
  const specialistMatches = Array.from(
    new Set((corpus.match(SPECIALIST_NON_TECH_SIGNAL_RE) ?? []).map((s) => s.toLowerCase()))
  );

  let bestTrack: CandidateTrack = "Engineering & AI";
  let bestCount = 0;
  let bestSignals: string[] = [];

  for (const rule of TRACK_RULES) {
    const matches = Array.from(
      new Set((corpus.match(rule.regex) ?? []).map((s) => s.toLowerCase()))
    );
    if (matches.length > bestCount) {
      bestCount = matches.length;
      bestTrack = rule.track;
      bestSignals = matches;
    }
  }

  if (specialistMatches.length > 0 && specialistMatches.length >= bestCount) {
    return {
      track: "Other / Specialist Domain",
      isTechAligned: false,
      detectedSignals: specialistMatches.slice(0, 6),
    };
  }

  if (bestCount === 0) {
    return {
      track: "Other / Specialist Domain",
      isTechAligned: false,
      detectedSignals: candidate.skills.slice(0, 5),
    };
  }

  return {
    track: bestTrack,
    isTechAligned: true,
    detectedSignals: bestSignals.slice(0, 6),
  };
}

export interface CatalogCoverageAssessment {
  candidateTrack: CandidateTrack;
  isTechAligned: boolean;
  hasCoverageGap: boolean;
  suitableCount: number;
  topScore: number;
  reason: string;
}

export function assessCatalogCoverage(
  candidate: CandidateProfile,
  rankedMatches: MatchResult[]
): CatalogCoverageAssessment {
  const detected = detectCandidateFunctionalTrack(candidate);
  const suitableCount = rankedMatches.filter((m) => m.hasSuitableOpening).length;
  const topScore = rankedMatches[0]?.totalScore ?? 0;
  const hasCoverageGap =
    rankedMatches.length > 0 &&
    (!detected.isTechAligned
      ? topScore < 60
      : suitableCount === 0 || (topScore < 45 && suitableCount <= 2));

  let reason = "";
  if (!hasCoverageGap) {
    reason = `${suitableCount} startup matches align with your ${detected.track} profile (top score ${topScore}/100).`;
  } else if (!detected.isTechAligned || detected.track === "Other / Specialist Domain") {
    reason = `Your resume reads primarily as ${detected.track}. KODA's built-in seed directory focuses on Indian Tech, AI, and Fintech startups, so scores remain honestly low rather than inflated.`;
  } else {
    reason = `Only ${suitableCount} built-in roles matched your ${detected.track} skills strongly (top score ${topScore}/100). Many startups host non-engineering openings on their live ATS boards or require adding companies tailored to your track.`;
  }

  return {
    candidateTrack: detected.track,
    isTechAligned: detected.isTechAligned,
    hasCoverageGap,
    suitableCount,
    topScore,
    reason,
  };
}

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
  const candidateTrackInfo = detectCandidateFunctionalTrack(candidate);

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
      if (!isNeedCompatibleWithTrack(need, candidateTrackInfo.track, reqMatches)) {
        continue;
      }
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

      if (
        reqMatches.length > 0 ||
        (candidateTrackInfo.track !== "Other / Specialist Domain" && powTextHits.length > 0)
      ) {
        matchedNeeds.push(need);
      }
      if (candidateRaw > bestNeedScore) {
        bestNeedScore = candidateRaw;
      }
    }

    // Prioritize track-compatible & verified open roles first when selecting primaryNeed
    matchedNeeds.sort(
      (a, b) =>
        trackCategoryPriority(b, candidateTrackInfo.track) -
        trackCategoryPriority(a, candidateTrackInfo.track)
    );

    const primaryNeed =
      matchedNeeds[0] ??
      startup.active_needs.find((n) => isNeedCompatibleWithTrack(n, candidateTrackInfo.track, [])) ??
      startup.active_needs[0];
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

    // 1B. Role Skill / Tech Stack Overlap (0 - 15 pts) with generic-tech inflation guard
    const roleComparisonSkills =
      candidateTrackInfo.track !== "Engineering & AI" && primaryNeed
        ? primaryNeed.required_skills
        : startup.tech_stack;
    const matchedSkills = overlapCount(roleComparisonSkills, candidateSkillTokens);
    const weightedMatchedStack = matchedSkills.reduce((sum, s) => sum + skillWeight(s), 0);
    const weightedStackDenom = Math.max(
      1,
      roleComparisonSkills.slice(0, 5).reduce((sum, s) => sum + skillWeight(s), 0)
    );
    const stackPoints = Math.min(
      15,
      Math.round((weightedMatchedStack / weightedStackDenom) * 15)
    );
    reasons.push({
      axis: "need_fit",
      label: candidateTrackInfo.track === "Engineering & AI" ? "Tech Stack Match" : "Role Skill Overlap",
      points: stackPoints,
      maxPoints: 15,
      detail:
        matchedSkills.length > 0
          ? `Shared skills: ${matchedSkills.slice(0, 4).join(", ")}`
          : `Role asks for ${roleComparisonSkills.slice(0, 3).join(", ")}`,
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
      matchedNeeds.length > 0 ||
      (candidateTrackInfo.track === "Engineering & AI" &&
        matchedDomainClusters.length > 0 &&
        matchedSkills.length > 0);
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
        whyRelevant = `Opportunity hypothesis at ${startup.name} ("${primaryOpening}") — no verified open job listing confirmed, but directly aligns with your ${sharedStackCopy} skills${
          bestPow ? ` and ${bestPow.title}` : ""
        }.`;
      }
    } else if (hasSuitableOpening) {
      whyRelevant = `Aligned ${matchedDomainClusters.join(" & ")} focus with ${founder.name}'s work in ${founder.themes_and_interests.slice(0, 2).join(" & ") || startup.sector} (no confirmed hiring listing matched directly).`;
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
