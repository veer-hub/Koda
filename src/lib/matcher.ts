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

function tokenizePhrase(phrase: string): string[] {
  return normalizeToken(phrase)
    .split(/\s+/)
    .filter((w) => w.length >= 3);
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

  const results: MatchResult[] = [];

  for (const founder of founders) {
    const startup = startupMap.get(founder.startup_id);
    if (!startup) continue;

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

    // 1C. Stage & City Fit (0 - 10 pts)
    const stageHit = candidate.target_stages.includes(startup.stage) ? 5 : 2;
    const cityHit =
      candidate.target_cities.includes(startup.city) || startup.city === "Remote" ? 5 : 1;
    const stageCityPoints = stageHit + cityHit;
    reasons.push({
      axis: "need_fit",
      label: "Stage & Location Fit",
      points: stageCityPoints,
      maxPoints: 10,
      detail: `${startup.stage} • ${startup.city}`,
    });

    const needFitScore = needPoints + stackPoints + stageCityPoints;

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

    // 2B. City & Domain Themes Overlap (0 - 20 pts)
    const matchedThemes = overlapCount(
      [...founder.themes_and_interests, startup.sector],
      candidateInterestTokens
    );
    const themePoints = Math.min(14, matchedThemes.length * 5);
    const sameTargetCity = candidate.target_cities.includes(startup.city) ? 6 : 0;
    const cityThemePoints = Math.min(20, themePoints + sameTargetCity);

    reasons.push({
      axis: "warm_commonality",
      label: "Themes & Ecosystem",
      points: cityThemePoints,
      maxPoints: 20,
      detail:
        matchedThemes.length > 0
          ? `Shared focus: ${matchedThemes.slice(0, 3).join(", ")}`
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

    const warmthScore = alumniCompanyPoints + cityThemePoints;
    const totalScore = Math.min(100, needFitScore + warmthScore);

    results.push({
      founder,
      startup,
      totalScore,
      needFitScore,
      warmthScore,
      matchedNeeds,
      matchedSkills,
      reasons,
      citations,
    });
  }

  return results.sort((a, b) => b.totalScore - a.totalScore);
}
