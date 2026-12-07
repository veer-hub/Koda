import type {
  CandidateClaim,
  CandidateIntelligenceProfile,
  CandidateProfile,
  CandidateStructuredProject,
  ConnectionDimensionScores,
  Founder,
  FounderIntelligenceProfile,
  FounderResearchFinding,
  GenuineConnection,
  MatchResult,
  PersonalizationAngle,
  ResearchSourceType,
  Startup,
} from "@/types/domain";
import { classifyHiringSignal } from "@/lib/hiring-signals";
import { sanitizePromptInput, validatePublicHostname } from "@/lib/security";
import { normalizeToken } from "@/lib/utils";

const LANGUAGE_TOKENS = new Set([
  "typescript",
  "javascript",
  "python",
  "go",
  "golang",
  "rust",
  "java",
  "c++",
  "c#",
  "c",
  "kotlin",
  "swift",
  "sql",
  "solidity",
  "ruby",
  "php",
  "scala",
  "dart",
  "bash",
]);

const SOURCE_PRIORITY_MAP: Record<ResearchSourceType, number> = {
  official_website: 1,
  official_careers: 2,
  founder_profile: 3,
  official_announcement: 4,
  interview_podcast: 5,
  news_publication: 6,
  other_public: 7,
};

function isSyntheticScraperArtifact(text = ""): boolean {
  return /flagged as actively hiring|public yc listing|review live onboarding flow|actively hiring via y combinator|tracked via live domain/i.test(
    text
  );
}

function isTeamPlaceholderName(founderName: string, startupName: string): boolean {
  const stripped = founderName
    .replace(/\b(?:founding team|team|founders|engineering lead)\b/gi, "")
    .trim();
  if (/\b(?:founding team|team|hiring|founders|engineering lead)\b/i.test(founderName)) {
    return true;
  }
  return Boolean(stripped && normalizeToken(stripped) === normalizeToken(startupName));
}

function parsePublishedRecency(dateStr?: string, now = new Date()): boolean {
  if (!dateStr) return false;
  const isoMatch = dateStr.trim().match(/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/);
  if (!isoMatch) return false;
  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2] || "6");
  const day = Number(isoMatch[3] || "1");
  const parsed = new Date(Date.UTC(year, Math.max(0, month - 1), Math.max(1, day)));
  const ageMs = now.getTime() - parsed.getTime();
  const twelveMonthsMs = 365 * 24 * 60 * 60 * 1000;
  return ageMs <= twelveMonthsMs && ageMs >= -60 * 24 * 60 * 60 * 1000;
}

function classifyUrlSourceType(url: string, fallback: ResearchSourceType): ResearchSourceType {
  const lower = url.toLowerCase();
  if (/ashbyhq\.com|greenhouse\.io|lever\.co|\/careers|\/jobs/.test(lower)) {
    return "official_careers";
  }
  if (/\/blog|\/changelog|\/announcements|github\.com/.test(lower)) {
    return "official_announcement";
  }
  if (/linkedin\.com|twitter\.com|x\.com/.test(lower)) {
    return "founder_profile";
  }
  if (/youtube\.com|youtu\.be|spotify\.com|podcast|substack\.com/.test(lower)) {
    return "interview_podcast";
  }
  if (/ycombinator\.com|techcrunch\.com|entrackr\.com|inc42\.com|moneycontrol\.com/.test(lower)) {
    return "news_publication";
  }
  return fallback;
}

function extractMetricsFromText(text: string): string[] {
  const matches = text.match(
    /(?:\b\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?\s*(?:ms|s|x|k|m|b)\+?|\b\d{1,3}(?:,\d{3})+\+?|\b<\s*\d+\s*(?:ms|s)|sub-\d+\s*ms|\b\d+(?:\.\d+)?\s*(?:f1|accuracy|throughput|fps)\b)/gi
  );
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

function extractCertificationsFromRawText(rawText = ""): string[] {
  if (!rawText.trim()) return [];
  const lines = rawText.split(/\r?\n/);
  const certs: string[] = [];
  let inCertSection = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^(?:certifications?|licenses?)\b/i.test(line)) {
      inCertSection = true;
      continue;
    }
    if (/^(?:education|experience|projects?|skills?|achievements?)\b/i.test(line)) {
      inCertSection = false;
      continue;
    }
    if (
      inCertSection ||
      /\b(?:AWS Certified|Google Cloud Certified|Azure Fundamentals|CKAD|CKA|TensorFlow Developer Certificate|Coursera Certificate)\b/i.test(
        line
      )
    ) {
      const clean = line.replace(/^[-•*]\s*/, "").trim();
      if (clean.length >= 6 && clean.length <= 120 && !certs.includes(clean)) {
        certs.push(clean);
      }
    }
  }
  return certs.slice(0, 6);
}

/**
 * Stage A — Candidate Intelligence
 * Extracts & normalizes candidate facts strictly from the uploaded resume & structured profile,
 * retaining full provenance and separating academic projects from professional employment.
 */
export function buildCandidateIntelligence(
  candidate: CandidateProfile
): CandidateIntelligenceProfile {
  const rejectedSet = new Set(
    (candidate.rejected_facts ?? []).map((f) => normalizeToken(f)).filter(Boolean)
  );
  const isRejected = (text: string) => rejectedSet.has(normalizeToken(text));

  const programmingLanguages: string[] = [];
  const frameworksAndTools: string[] = [];
  const claims: CandidateClaim[] = [];

  for (const skill of candidate.skills) {
    const clean = skill.trim();
    if (!clean || isRejected(clean)) continue;
    const norm = normalizeToken(clean);
    if (LANGUAGE_TOKENS.has(norm)) {
      if (!programmingLanguages.includes(clean)) programmingLanguages.push(clean);
    } else if (!frameworksAndTools.includes(clean)) {
      frameworksAndTools.push(clean);
    }
    claims.push({
      id: `cand_skill_${normalizeToken(clean).replace(/\s+/g, "_")}`,
      category: "skill",
      text: clean,
      source_section: "Skills",
      source_quote: clean,
      confidence: "Verified",
    });
  }

  const projects: CandidateStructuredProject[] = candidate.proof_of_work
    .filter((pow) => !isRejected(pow.title) && !isRejected(`${pow.title}: ${pow.metric}`))
    .map((pow) => {
      const combinedText = `${pow.title} ${pow.metric} ${pow.url ?? ""}`;
      const isAcademicOnly =
        /\b(?:course|capstone|semester|academic|college|university|hackathon|thesis|lab project|mini project)\b/i.test(
          combinedText
        );
      const metrics = extractMetricsFromText(pow.metric);
      claims.push({
        id: pow.id,
        category: "project",
        text: `${pow.title}: ${pow.metric}`,
        source_section: isAcademicOnly ? "Academic Projects" : "Proof of Work / Projects",
        source_quote: `${pow.title} (${pow.stack.join(", ")}) — ${pow.metric}`,
        is_academic_only: isAcademicOnly,
        confidence: "Verified",
      });
      return {
        id: pow.id,
        title: pow.title,
        contribution: pow.metric,
        metrics,
        stack: pow.stack,
        url: pow.url,
        is_academic_only: isAcademicOnly,
        source_section: isAcademicOnly ? "Academic Projects" : "Proof of Work / Projects",
      };
    });

  const professionalExperience = candidate.past_companies
    .map((c) => c.trim())
    .filter((c) => Boolean(c) && !isRejected(c));
  for (const exp of professionalExperience) {
    claims.push({
      id: `cand_exp_${normalizeToken(exp).replace(/\s+/g, "_")}`,
      category: "experience",
      text: exp,
      source_section: "Experience / Internships",
      source_quote: exp,
      confidence: "Verified",
    });
  }

  const education = candidate.education
    .map((e) => e.trim())
    .filter((e) => Boolean(e) && !isRejected(e));
  for (const edu of education) {
    claims.push({
      id: `cand_edu_${normalizeToken(edu).replace(/\s+/g, "_")}`,
      category: "education",
      text: edu,
      source_section: "Education",
      source_quote: edu,
      confidence: "Verified",
    });
  }

  const certifications = extractCertificationsFromRawText(candidate.raw_text).filter(
    (c) => !isRejected(c)
  );
  for (const cert of certifications) {
    claims.push({
      id: `cand_cert_${normalizeToken(cert).replace(/\s+/g, "_")}`,
      category: "certification",
      text: cert,
      source_section: "Certifications",
      source_quote: cert,
      confidence: "Verified",
    });
  }

  const industryInterests = candidate.interests.map((i) => i.trim()).filter(Boolean);
  for (const interest of industryInterests) {
    claims.push({
      id: `cand_int_${normalizeToken(interest).replace(/\s+/g, "_")}`,
      category: "interest",
      text: interest,
      source_section: "Interests",
      source_quote: interest,
      confidence: "Verified",
    });
  }

  const careerObjectives: string[] = [];
  if (candidate.answers?.excitingProblems?.trim()) {
    const val = candidate.answers.excitingProblems.trim();
    careerObjectives.push(val);
    claims.push({
      id: "cand_obj_problems",
      category: "objective",
      text: val,
      source_section: "Candidate Context Answers",
      source_quote: val,
      confidence: "Verified",
    });
  }
  if (candidate.answers?.idealRole?.trim()) {
    const val = candidate.answers.idealRole.trim();
    careerObjectives.push(val);
    claims.push({
      id: "cand_obj_role",
      category: "objective",
      text: val,
      source_section: "Candidate Context Answers",
      source_quote: val,
      confidence: "Verified",
    });
  }

  const preferredRoles = candidate.answers?.idealRole?.trim()
    ? [candidate.answers.idealRole.trim()]
    : candidate.headline
      ? [candidate.headline]
      : [];

  const relevantMetrics = Array.from(
    new Set(projects.flatMap((p) => p.metrics))
  );
  const demonstrableAchievements = projects
    .filter((p) => p.metrics.length > 0 || p.contribution.length > 20)
    .map((p) => `${p.title}: ${p.contribution}`);

  // Detect whether candidate actually holds a founder role (strict anti-impersonation check)
  const founderRoleCorpus = [candidate.headline, ...professionalExperience].join(" ");
  const isFounderCandidate =
    /\b(?:co-?founder|founder)\b/i.test(founderRoleCorpus) &&
    !/\bseeking founder|founder's office|looking for founders\b/i.test(founderRoleCorpus);

  // Rank top project strictly by verifiable metrics + engineering substance
  const rankedProjects = [...projects].sort((a, b) => {
    const scoreA = a.metrics.length * 4 + a.stack.length + (a.is_academic_only ? 0 : 2);
    const scoreB = b.metrics.length * 4 + b.stack.length + (b.is_academic_only ? 0 : 2);
    return scoreB - scoreA;
  });

  const mostImpressiveProject = rankedProjects[0] ?? null;

  const top3TechnicalStrengths = [
    ...programmingLanguages.slice(0, 2),
    ...frameworksAndTools.slice(0, 3),
  ].slice(0, 3);

  const strongestProblemSolving =
    candidate.answers?.proudBuild?.trim() ||
    (mostImpressiveProject
      ? `${mostImpressiveProject.title} — ${mostImpressiveProject.contribution}`
      : candidate.headline);

  const mostRelevantExperience =
    professionalExperience[0] ||
    (mostImpressiveProject
      ? `${mostImpressiveProject.is_academic_only ? "Academic build" : "Hands-on project"}: ${mostImpressiveProject.title}`
      : candidate.headline);

  const sellingPoints: string[] = [];
  if (mostImpressiveProject) {
    sellingPoints.push(
      `${mostImpressiveProject.title}: ${mostImpressiveProject.contribution}`
    );
  }
  for (const exp of professionalExperience.slice(0, 2)) {
    sellingPoints.push(`Experience: ${exp}`);
  }
  if (rankedProjects[1]) {
    sellingPoints.push(
      `${rankedProjects[1].title}: ${rankedProjects[1].contribution}`
    );
  }
  if (top3TechnicalStrengths.length > 0) {
    sellingPoints.push(`Core stack: ${top3TechnicalStrengths.join(", ")}`);
  }
  if (education[0]) {
    sellingPoints.push(`Education: ${education.join(", ")}`);
  }

  const strongestDifferentiators = Array.from(
    new Set([
      ...projects.slice(0, 2).map((p) => p.title),
      ...professionalExperience.slice(0, 1),
      ...relevantMetrics.slice(0, 2),
    ])
  ).filter(Boolean);

  return {
    candidate_id: candidate.id,
    name: candidate.name,
    headline: candidate.headline,
    technical_skills: [...candidate.skills],
    programming_languages: programmingLanguages,
    frameworks_and_tools: frameworksAndTools,
    projects,
    professional_experience: professionalExperience,
    education,
    certifications,
    industry_interests: industryInterests,
    demonstrable_achievements: demonstrableAchievements,
    relevant_metrics: relevantMetrics,
    career_objectives: careerObjectives,
    preferred_roles: preferredRoles,
    strongest_differentiators: strongestDifferentiators,
    is_founder_candidate: isFounderCandidate,
    claims,
    top_5_selling_points: sellingPoints.slice(0, 5),
    top_3_technical_strengths: top3TechnicalStrengths,
    most_impressive_project: mostImpressiveProject,
    strongest_problem_solving_evidence: strongestProblemSolving,
    most_relevant_startup_experience: mostRelevantExperience,
  };
}

/**
 * Fetches optional live official company homepage metadata in read-only mode (2.2s timeout)
 * to confirm current product positioning from Priority #1 source (Official Website).
 */
// GUARD ssrf-homepage-fetch (S11)
async function fetchOfficialHomepageSummary(domain: string): Promise<{
  title?: string;
  description?: string;
  url: string;
} | null> {
  const hostCheck = validatePublicHostname(domain);
  if (!hostCheck.ok) return null;
  const targetUrl = `https://${hostCheck.hostname}`;
  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": "KODA-Research-Verifier/1.0 (+public-read-only)",
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(2200),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) return null;

    const html = (await res.text()).slice(0, 24000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);

    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
    const description = descMatch?.[1]?.replace(/\s+/g, " ").trim();

    if (!title && !description) return null;
    return { title, description, url: targetUrl };
  } catch {
    return null;
  }
}

/**
 * Stage B — Founder & Startup Intelligence
 * Organizes public findings strictly by source reliability tier (1..7),
 * records published/accessed timestamps & freshness, and refuses to infer hiring from growth alone.
 */
export async function buildFounderIntelligence(
  startup: Startup,
  founder: Founder,
  options?: {
    fetchLivePublicPages?: boolean;
    additionalResearch?: string;
  }
): Promise<FounderIntelligenceProfile> {
  const accessedAt = new Date().toISOString().slice(0, 10);
  const findings: FounderResearchFinding[] = [];
  const placeholderFounder = isTeamPlaceholderName(founder.name, startup.name);

  // 1. Official company website product & problem description
  const officialSiteUrl = `https://${startup.domain}`;
  findings.push({
    id: `find_site_${startup.id}`,
    category: "product",
    information: `${startup.name} builds: ${startup.one_liner}`,
    source_url: officialSiteUrl,
    source_type: "official_website",
    source_priority: SOURCE_PRIORITY_MAP.official_website,
    date_published: startup.last_synced_at?.slice(0, 10),
    date_accessed: accessedAt,
    is_recent: true,
    verified_hiring: false,
    confidence: "Verified",
  });

  if (options?.fetchLivePublicPages) {
    const liveMeta = await fetchOfficialHomepageSummary(startup.domain);
    if (liveMeta?.description && liveMeta.description.length > 24) {
      findings.push({
        id: `find_live_meta_${startup.id}`,
        category: "product",
        information: `Official site summary (${liveMeta.url}): ${liveMeta.description}`,
        source_url: liveMeta.url,
        source_type: "official_website",
        source_priority: SOURCE_PRIORITY_MAP.official_website,
        date_accessed: accessedAt,
        is_recent: true,
        verified_hiring: false,
        confidence: "Verified",
      });
    }
  }

  // 2. Hiring intelligence — distinguish Verified Open Role (A), Public Hiring Signal (B), vs Product Opportunity Hypothesis (C)
  const verifiedHiringSignals: FounderResearchFinding[] = [];
  for (const need of startup.active_needs) {
    const cleanTitle = need.title
      .replace(/^Live (?:ATS )?Role:\s*/i, "")
      .replace(/^Live YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
      .trim();
    const classified = classifyHiringSignal(need, startup);
    const isVerifiedOpenRole = classified.category === "verified_open_role";

    const sourceType = classifyUrlSourceType(
      need.evidence_url,
      isVerifiedOpenRole || classified.category === "public_hiring_signal"
        ? "official_careers"
        : "official_website"
    );

    const finding: FounderResearchFinding = {
      id: need.id,
      category: isVerifiedOpenRole ? "hiring_signal" : "challenge",
      information: isVerifiedOpenRole
        ? `Verified open role on ${startup.ats_source?.provider || "public career listing"}: ${cleanTitle} (${need.required_skills.join(", ")})`
        : classified.category === "public_hiring_signal"
          ? `Public hiring board signal (status ${classified.status}): ${cleanTitle} (${need.required_skills.join(", ")})`
          : `Product/engineering opportunity hypothesis: ${cleanTitle} (${need.required_skills.join(", ")})`,
      source_url: need.evidence_url,
      source_type: sourceType,
      source_priority: SOURCE_PRIORITY_MAP[sourceType],
      date_published: need.posted_at ?? startup.last_synced_at?.slice(0, 10),
      date_accessed: accessedAt,
      is_recent: need.posted_at ? parsePublishedRecency(need.posted_at) : Boolean(need.is_live_ats),
      verified_hiring: isVerifiedOpenRole,
      confidence: isVerifiedOpenRole
        ? "Verified"
        : classified.category === "public_hiring_signal"
          ? "Strongly supported"
          : "Inferred",
    };

    findings.push(finding);
    if (isVerifiedOpenRole) {
      verifiedHiringSignals.push(finding);
    }
  }

  // 3. Founder public profile / talk / post
  const founderPublicStatements: FounderResearchFinding[] = [];
  if (founder.public_hook && !isSyntheticScraperArtifact(founder.public_hook)) {
    const srcType = classifyUrlSourceType(founder.public_hook_url, "founder_profile");
    const statementFinding: FounderResearchFinding = {
      id: founder.id,
      category: "founder_statement",
      information: founder.public_hook,
      source_url: founder.public_hook_url,
      source_type: srcType,
      source_priority: SOURCE_PRIORITY_MAP[srcType],
      date_accessed: accessedAt,
      is_recent: false, // Undated founder bio/keynote must NOT be framed as breaking news
      verified_hiring: false,
      confidence: placeholderFounder ? "Inferred" : "Strongly supported",
    };
    findings.push(statementFinding);
    founderPublicStatements.push(statementFinding);
  }

  // 4. Recent developments & launches (strictly date-checked)
  const recentDevelopments: FounderResearchFinding[] = [];
  for (const trig of startup.recent_triggers) {
    if (isSyntheticScraperArtifact(trig.summary)) continue;
    const srcType = classifyUrlSourceType(trig.source_url, "official_announcement");
    const isRecent = parsePublishedRecency(trig.date);
    const devFinding: FounderResearchFinding = {
      id: trig.id,
      category: "development",
      information: trig.summary,
      source_url: trig.source_url,
      source_type: srcType,
      source_priority: SOURCE_PRIORITY_MAP[srcType],
      date_published: trig.date,
      date_accessed: accessedAt,
      is_recent: isRecent,
      verified_hiring: false,
      confidence:
        SOURCE_PRIORITY_MAP[srcType] <= SOURCE_PRIORITY_MAP.official_announcement
          ? "Verified"
          : "Strongly supported",
    };
    findings.push(devFinding);
    recentDevelopments.push(devFinding);
  }

  // 5. Documented technical challenges / product architecture notes
  const publicChallenges: FounderResearchFinding[] = [];
  startup.product_audit_hooks.forEach((hook, idx) => {
    if (isSyntheticScraperArtifact(hook)) return;
    const challengeFinding: FounderResearchFinding = {
      id: `audit_${startup.id}_0${idx + 1}`,
      category: "challenge",
      information: hook,
      source_url: officialSiteUrl,
      source_type: "official_website",
      source_priority: SOURCE_PRIORITY_MAP.official_website,
      date_accessed: accessedAt,
      is_recent: true,
      verified_hiring: false,
      confidence: "Inferred",
    };
    findings.push(challengeFinding);
    publicChallenges.push(challengeFinding);
  });

  // 6. Optional candidate-supplied additional verified research notes
  // GUARD prompt-injection-research (S14)
  if (options?.additionalResearch?.trim()) {
    const cleanExtra = sanitizePromptInput(options.additionalResearch, 1500);
    if (cleanExtra) {
      const extraFinding: FounderResearchFinding = {
        id: `user_research_${startup.id}`,
        category: "founder_statement",
        information: cleanExtra,
        source_url: officialSiteUrl,
        source_type: "other_public",
        source_priority: SOURCE_PRIORITY_MAP.other_public,
        date_accessed: accessedAt,
        is_recent: true,
        verified_hiring: false,
        confidence: "Strongly supported",
      };
      findings.push(extraFinding);
      founderPublicStatements.push(extraFinding);
    }
  }
  // END GUARD prompt-injection-research

  // Strict priority ordering (1 -> 7)
  findings.sort((a, b) => a.source_priority - b.source_priority);

  const hasNonPlaceholderEvidence =
    findings.length >= 2 &&
    (founderPublicStatements.length > 0 ||
      recentDevelopments.length > 0 ||
      verifiedHiringSignals.length > 0 ||
      startup.active_needs.length > 0);

  return {
    founder_id: founder.id,
    founder_name: founder.name,
    founder_position: founder.role,
    founder_is_placeholder: placeholderFounder,
    startup_id: startup.id,
    startup_name: startup.name,
    startup_domain: startup.domain,
    what_company_builds: startup.one_liner,
    problem_solved:
      startup.active_needs[0]?.title.replace(/^Live (?:ATS )?Role:\s*/i, "") ||
      startup.one_liner,
    target_users_market: `${startup.sector} (${startup.stage}, ${startup.city})`,
    recent_developments: recentDevelopments,
    public_challenges_priorities: publicChallenges,
    founder_public_statements: founderPublicStatements,
    verified_hiring_signals: verifiedHiringSignals,
    findings,
    has_sufficient_research: hasNonPlaceholderEvidence,
  };
}

function computeSkillOverlap(a: string[], b: string[]): string[] {
  const bSet = new Set(b.map(normalizeToken));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of a) {
    const norm = normalizeToken(item);
    if (bSet.has(norm) && !seen.has(norm)) {
      seen.add(norm);
      out.push(item);
    }
  }
  return out;
}

function buildScoreDimensions(params: {
  matchedTechCount: number;
  projectMatchScore: number; // 0..25
  productMatchScore: number; // 0..20
  researchMatchScore: number; // 0..15
  hiringMatchScore: number; // 0..15
}): ConnectionDimensionScores {
  const technical_relevance = Math.min(25, Math.round(params.matchedTechCount * 6));
  const project_experience_relevance = Math.min(25, Math.max(0, Math.round(params.projectMatchScore)));
  const startup_product_relevance = Math.min(20, Math.max(0, Math.round(params.productMatchScore)));
  const founder_company_research_relevance = Math.min(
    15,
    Math.max(0, Math.round(params.researchMatchScore))
  );
  const role_hiring_relevance = Math.min(15, Math.max(0, Math.round(params.hiringMatchScore)));
  const total = Math.min(
    100,
    technical_relevance +
      project_experience_relevance +
      startup_product_relevance +
      founder_company_research_relevance +
      role_hiring_relevance
  );
  return {
    technical_relevance,
    project_experience_relevance,
    startup_product_relevance,
    founder_company_research_relevance,
    role_hiring_relevance,
    total,
  };
}

/**
 * Stage C — Genuine Connection Discovery
 * Ranks real candidate-to-founder/startup connections across the 5 weighted dimensions
 * (25 / 25 / 20 / 15 / 15 = 100) without ever inflating missing evidence.
 */
export function discoverGenuineConnections(
  candidateIntel: CandidateIntelligenceProfile,
  founderIntel: FounderIntelligenceProfile,
  match: MatchResult
): GenuineConnection[] {
  const connections: GenuineConnection[] = [];
  const startup = match.startup;
  const founder = match.founder;

  const techOverlap = computeSkillOverlap(
    candidateIntel.technical_skills,
    Array.from(
      new Set([
        ...startup.tech_stack,
        ...startup.active_needs.flatMap((n) => n.required_skills),
      ])
    )
  );

  // Rank candidate projects specifically against this startup's tech + active needs
  const scoredProjects = candidateIntel.projects
    .map((proj) => {
      const stackMatch = computeSkillOverlap(proj.stack, [
        ...startup.tech_stack,
        ...startup.active_needs.flatMap((n) => n.required_skills),
      ]);
      const corpusMatch = match.matchedNeeds.some((need) => {
        const words = normalizeToken(`${need.title} ${startup.one_liner}`).split(/\s+/);
        const projText = normalizeToken(`${proj.title} ${proj.contribution}`);
        return words.some((w) => w.length >= 4 && projText.includes(w));
      });
      const pts =
        stackMatch.length * 6 +
        (proj.metrics.length > 0 ? 5 : 0) +
        (corpusMatch ? 6 : 0);
      return { proj, stackMatch, pts };
    })
    .sort((a, b) => b.pts - a.pts);

  const bestProjectEntry = scoredProjects[0];
  const bestProject = bestProjectEntry?.proj ?? null;

  const verifiedHiring = founderIntel.verified_hiring_signals[0];
  const primaryNeed = match.matchedNeeds[0] ?? startup.active_needs[0];
  const primaryDev = founderIntel.recent_developments[0];
  const primaryChallenge = founderIntel.public_challenges_priorities[0];
  const primaryStatement = founderIntel.founder_public_statements[0];

  const hasMeaningfulTech = techOverlap.length >= 1;
  const hasMeaningfulProject = Boolean(bestProject && bestProjectEntry.pts >= 5);
  const hiringPoints = verifiedHiring ? (techOverlap.length >= 2 ? 15 : 10) : 0;

  // 1. Technical Contribution Angle (built something technically relevant to startup stack/product)
  if (hasMeaningfulProject && hasMeaningfulTech) {
    const projectScore = Math.min(25, 11 + bestProjectEntry.stackMatch.length * 4 + (bestProject!.metrics.length > 0 ? 4 : 0));
    const productScore = match.matchedNeeds.length > 0 ? 16 : 10;
    const researchScore = primaryDev || primaryStatement ? 10 : 5;
    const scores = buildScoreDimensions({
      matchedTechCount: techOverlap.length,
      projectMatchScore: projectScore,
      productMatchScore: productScore,
      researchMatchScore: researchScore,
      hiringMatchScore: hiringPoints,
    });

    const sourceFinding = founderIntel.recent_developments[0] ?? founderIntel.findings[0];
    connections.push({
      id: `conn_tech_${startup.id}`,
      angle: "technical_contribution",
      title: `${bestProject!.title} overlaps directly with ${startup.name}'s ${bestProjectEntry.stackMatch.join(" & ")} architecture`,
      summary: `${candidateIntel.name} shipped ${bestProject!.title} (${bestProject!.contribution}), directly mirroring ${startup.name}'s production stack (${bestProjectEntry.stackMatch.join(", ")}).`,
      evidence_type: bestProjectEntry.stackMatch.length >= 2 ? "direct" : "inferred",
      confidence: bestProjectEntry.stackMatch.length >= 2 ? "Verified" : "Strongly supported",
      candidate_claim_ids: [bestProject!.id],
      candidate_evidence: `${bestProject!.title} — ${bestProject!.contribution}`,
      founder_finding_ids: [sourceFinding?.id ?? `find_site_${startup.id}`],
      founder_evidence: sourceFinding?.information ?? startup.one_liner,
      source_url: sourceFinding?.source_url ?? `https://${startup.domain}`,
      source_type: sourceFinding?.source_type ?? "official_website",
      date_published: sourceFinding?.date_published,
      scores,
      why_founder_should_care: `Demonstrates hands-on execution in the exact ${bestProjectEntry.stackMatch.slice(0, 2).join(" + ")} bottlenecks ${startup.name} builds around.`,
      value_proposition_anchor: `Can contribute immediately on ${primaryNeed ? primaryNeed.title.replace(/^Live (?:ATS )?Role:\s*/i, "") : startup.sector} with proven production patterns from ${bestProject!.title}.`,
    });
  }

  // 2. Product-Based Angle (product feature, development, or documented technical bottleneck)
  if (primaryChallenge || primaryDev) {
    const targetFinding = primaryChallenge ?? primaryDev!;
    const hasSkillForProduct =
      techOverlap.length >= 1 || Boolean(bestProject && bestProjectEntry.stackMatch.length >= 1);
    if (hasSkillForProduct) {
      const scores = buildScoreDimensions({
        matchedTechCount: techOverlap.length,
        projectMatchScore: hasMeaningfulProject ? 18 : candidateIntel.professional_experience.length > 0 ? 12 : 4,
        productMatchScore: 18,
        researchMatchScore: primaryDev ? 13 : 9,
        hiringMatchScore: hiringPoints,
      });

      connections.push({
        id: `conn_product_${startup.id}`,
        angle: "product_based",
        title: `${startup.name}'s product surface aligns with ${candidateIntel.name}'s engineering focus`,
        summary: `Connects ${startup.name}'s documented priority ("${targetFinding.information}") to ${bestProject ? `${bestProject.title}` : candidateIntel.top_3_technical_strengths.join(", ")}.`,
        evidence_type: primaryDev ? "direct" : "inferred",
        confidence: primaryDev ? "Strongly supported" : "Inferred",
        candidate_claim_ids: bestProject ? [bestProject.id] : candidateIntel.claims.slice(0, 2).map((c) => c.id),
        candidate_evidence: bestProject
          ? `${bestProject.title} (${bestProject.stack.join(", ")}) — ${bestProject.contribution}`
          : `Skills: ${candidateIntel.top_3_technical_strengths.join(", ")}`,
        founder_finding_ids: [targetFinding.id],
        founder_evidence: targetFinding.information,
        source_url: targetFinding.source_url,
        source_type: targetFinding.source_type,
        date_published: targetFinding.date_published,
        scores,
        why_founder_should_care: `Speaks directly to an active engineering/product surface at ${startup.name} rather than generic company hype.`,
        value_proposition_anchor: bestProject
          ? `Could support ${startup.name}'s ${startup.sector} product reliability using experience from ${bestProject.title}.`
          : `Brings practical ${techOverlap.slice(0, 3).join(", ")} execution aligned with ${startup.name}'s product stack.`,
      });
    }
  }

  // 3. Founder Research Angle (verified founder public hook / keynote / writing / company arc)
  if (primaryStatement && !founderIntel.founder_is_placeholder) {
    const themeOverlap = computeSkillOverlap(
      [...candidateIntel.industry_interests, ...candidateIntel.technical_skills],
      [...founder.themes_and_interests, ...startup.tech_stack]
    );
    if (themeOverlap.length > 0 || hasMeaningfulProject) {
      const scores = buildScoreDimensions({
        matchedTechCount: Math.max(themeOverlap.length, techOverlap.length),
        projectMatchScore: bestProject ? 17 : 8,
        productMatchScore: 14,
        researchMatchScore: 15,
        hiringMatchScore: hiringPoints,
      });

      connections.push({
        id: `conn_founder_${founder.id}`,
        angle: "founder_research",
        title: `${founder.name}'s public focus (${founder.themes_and_interests.slice(0, 2).join(" & ")}) connects with ${candidateIntel.name}'s work`,
        summary: `Grounds outreach in ${founder.name}'s documented public focus ("${primaryStatement.information}") and ${candidateIntel.name}'s concrete build history.`,
        evidence_type: "direct",
        confidence: primaryStatement.confidence,
        candidate_claim_ids: bestProject ? [bestProject.id] : candidateIntel.claims.slice(0, 2).map((c) => c.id),
        candidate_evidence: bestProject
          ? `${bestProject.title} — ${bestProject.contribution}`
          : candidateIntel.strongest_problem_solving_evidence,
        founder_finding_ids: [primaryStatement.id],
        founder_evidence: primaryStatement.information,
        source_url: primaryStatement.source_url,
        source_type: primaryStatement.source_type,
        date_published: primaryStatement.date_published,
        scores,
        why_founder_should_care: `Shows genuine reading of ${founder.name}'s engineering philosophy before reaching out.`,
        value_proposition_anchor: `Aligns ${candidateIntel.top_3_technical_strengths.join(", ")} background directly with ${founder.name}'s technical priorities.`,
      });
    }
  }

  // 4. Problem-Solving Angle (domain/problem overlap between candidate's work & startup's problem)
  const sectorInterestOverlap = computeSkillOverlap(candidateIntel.industry_interests, [
    startup.sector,
    ...founder.themes_and_interests,
    ...(match.matchedDomainClusters ?? []),
  ]);
  if (
    sectorInterestOverlap.length > 0 ||
    candidateIntel.career_objectives.length > 0 ||
    techOverlap.length >= 2
  ) {
    const scores = buildScoreDimensions({
      matchedTechCount: techOverlap.length,
      projectMatchScore: bestProject ? 19 : 9,
      productMatchScore: 17,
      researchMatchScore: primaryDev ? 11 : 7,
      hiringMatchScore: hiringPoints,
    });

    const siteFinding = founderIntel.findings[0];
    connections.push({
      id: `conn_problem_${startup.id}`,
      angle: "problem_solving",
      title: `Shared problem focus around ${match.matchedDomainClusters?.[0] ?? startup.sector}`,
      summary: `Connects the core problem ${startup.name} solves (${startup.one_liner}) to ${candidateIntel.strongest_problem_solving_evidence}.`,
      evidence_type: bestProject && techOverlap.length >= 2 ? "direct" : "inferred",
      confidence: bestProject && techOverlap.length >= 2 ? "Strongly supported" : "Inferred",
      candidate_claim_ids: bestProject ? [bestProject.id] : ["cand_obj_problems"],
      candidate_evidence: candidateIntel.strongest_problem_solving_evidence,
      founder_finding_ids: [siteFinding?.id ?? `find_site_${startup.id}`],
      founder_evidence: founderIntel.what_company_builds,
      source_url: siteFinding?.source_url ?? `https://${startup.domain}`,
      source_type: siteFinding?.source_type ?? "official_website",
      scores,
      why_founder_should_care: `Signals intrinsic domain alignment with ${startup.name}'s core problem space rather than opportunistic cold emailing.`,
      value_proposition_anchor: `Brings verified problem-solving depth (${bestProject?.metrics[0] ?? techOverlap.join(", ")}) to ${startup.name}'s problem space.`,
    });
  }

  // 5. Hiring-Based Angle — ONLY created if a verified open hiring signal exists!
  if (verifiedHiring) {
    const scores = buildScoreDimensions({
      matchedTechCount: techOverlap.length,
      projectMatchScore: bestProject ? 20 : 10,
      productMatchScore: 15,
      researchMatchScore: primaryDev || primaryStatement ? 11 : 6,
      hiringMatchScore: 15,
    });

    connections.push({
      id: `conn_hiring_${verifiedHiring.id}`,
      angle: "hiring_based",
      title: `Verified opening alignment: ${verifiedHiring.information.slice(0, 72)}`,
      summary: `Direct match between ${startup.name}'s verified career-board role and ${candidateIntel.name}'s ${techOverlap.slice(0, 3).join(", ") || "engineering"} profile.`,
      evidence_type: "direct",
      confidence: "Verified",
      candidate_claim_ids: bestProject ? [bestProject.id] : [],
      candidate_evidence: bestProject
        ? `${bestProject.title} — ${bestProject.contribution}`
        : candidateIntel.most_relevant_startup_experience,
      founder_finding_ids: [verifiedHiring.id],
      founder_evidence: verifiedHiring.information,
      source_url: verifiedHiring.source_url,
      source_type: verifiedHiring.source_type,
      date_published: verifiedHiring.date_published,
      scores,
      why_founder_should_care: `Directly reduces screening friction on an actively open role backed by verifiable technical proof.`,
      value_proposition_anchor: `Covers required stack (${techOverlap.slice(0, 3).join(", ") || "full-stack engineering"}) with demonstrable execution.`,
    });
  }

  // Rank strictly by evidence strength (direct > inferred) and normalized 100-pt relevance score
  return connections.sort((a, b) => {
    const scoreDiff = b.scores.total - a.scores.total;
    if (Math.abs(scoreDiff) >= 5) return scoreDiff;
    if (a.evidence_type !== b.evidence_type) {
      return a.evidence_type === "direct" ? -1 : 1;
    }
    return scoreDiff;
  });
}

/**
 * Stage D — Select ONE strongest personalization angle (never combine unrelated angles).
 */
export function selectBestAngle(
  connections: GenuineConnection[],
  preferredAngle?: PersonalizationAngle
): { angle: PersonalizationAngle | null; connection: GenuineConnection | null } {
  if (connections.length === 0) {
    return { angle: null, connection: null };
  }
  if (preferredAngle) {
    const match = connections.find((c) => c.angle === preferredAngle);
    if (match) return { angle: match.angle, connection: match };
  }
  return { angle: connections[0].angle, connection: connections[0] };
}
