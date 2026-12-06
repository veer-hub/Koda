import type {
  CandidateProfile,
  EmailAngle,
  EmailDraft,
  EmailTone,
  HighlightedSpan,
  IcebreakerOption,
  MatchResult,
  ProofOfWork,
  Startup,
} from "@/types/domain";
import { lintOutreachEmail } from "@/lib/email-linter";
import { countWords, normalizeToken } from "@/lib/utils";

const PROPER_NOUN_TERMS = [
  "AI",
  "ML",
  "LLM",
  "LLMs",
  "KYC",
  "API",
  "APIs",
  "SDK",
  "UI",
  "UX",
  "WebRTC",
  "WebSockets",
  "TTS",
  "ASR",
  "MCP",
  "OAuth",
  "SQL",
  "AWS",
  "GCP",
  "CLI",
  "CI",
  "CD",
  "Go",
  "B2B",
  "SaaS",
  "SIP",
  "RTT",
  "CLS",
  "ARIA",
  "RLS",
  "AST",
  "APM",
  "NLP",
  "RAG",
  "Indic",
  "Hinglish",
  "Tamil",
  "YC",
  "IIT",
  "IIIT",
  "BITS",
  "NIT",
  "Next.js",
  "React",
  "TypeScript",
  "JavaScript",
  "Python",
  "PyTorch",
  "TensorFlow",
  "FastAPI",
  "PostgreSQL",
  "Postgres",
  "ClickHouse",
  "Kubernetes",
  "Playwright",
  "Supabase",
  "Tailwind",
  "Rust",
  "GraphQL",
  "LangGraph",
  "LangChain",
  "OpenTelemetry",
  "Pinecone",
  "Qdrant",
  "Sarvam",
  "Waves",
  "Portkey",
  "Composio",
  "Supermemory",
  "Bifrost",
  "Appsmith",
  "Emergent",
  "Kombai",
  "SigNoz",
  "Razorpay",
  "Cashfree",
  "SuperOps",
  "Monica",
  "Dunzo",
  "Google",
  "Amazon",
  "Microsoft",
  "GitHub",
  "Stripe",
  "Linear",
  "OpenAI",
  "Groq",
  "Claude",
  "Cursor",
  "Datadog",
  "EkStep",
  "UIDAI",
  "Aadhaar",
  "AI4Bharat",
];

function firstName(fullName: string): string {
  const clean = fullName.replace(/\bFounding Team\b/i, "").trim();
  if (!clean) return "there";
  return clean.split(/\s+/)[0] || "there";
}

function isTeamPlaceholderName(founderName: string, startupName: string): boolean {
  const normFounder = normalizeToken(
    founderName.replace(/\b(?:founding team|team|founders|engineering lead)\b/gi, "")
  );
  const normStartup = normalizeToken(startupName);
  if (/\b(?:founding team|team|hiring|founders|engineering lead)\b/i.test(founderName)) {
    return true;
  }
  return Boolean(normFounder && normStartup && normFounder === normStartup);
}

function resolveGreeting(founderName: string, startupName: string): string {
  if (isTeamPlaceholderName(founderName, startupName)) {
    return `Hi ${startupName} team,`;
  }
  const first = firstName(founderName);
  return first === "there" ? `Hi ${startupName} team,` : `Hi ${first},`;
}

function stripTrailingPunct(text: string): string {
  return text.trim().replace(/[.!?,;:\s]+$/, "");
}

function balanceParens(text: string): string {
  const openCount = (text.match(/\(/g) || []).length;
  const closeCount = (text.match(/\)/g) || []).length;
  if (openCount > closeCount) {
    return text.replace(/\s*\([^)]*$/, "").trim();
  }
  return text.trim();
}

function trimToConciseClause(text: string, maxWords = 20): string {
  const clean = text.trim().replace(/\s+/g, " ");
  const words = clean.split(" ");
  if (words.length <= maxWords) return stripTrailingPunct(balanceParens(clean));

  const slice = words.slice(0, maxWords).join(" ");
  const periodIdx = slice.lastIndexOf(". ");
  const dashIdx = slice.lastIndexOf("—");
  const commaIdx = slice.lastIndexOf(", ");

  let chosen = slice;
  if (periodIdx > 28) chosen = slice.slice(0, periodIdx);
  else if (dashIdx > 32) chosen = slice.slice(0, dashIdx);
  else if (commaIdx > 32) chosen = slice.slice(0, commaIdx);

  chosen = balanceParens(chosen);
  chosen = chosen.replace(
    /\s+\b(?:a|an|the|on|in|for|to|with|and|or|of|at|from|via|by|&|—|-)$/i,
    ""
  );
  return stripTrailingPunct(chosen);
}

function smartLowercaseStart(text: string, extraProperNouns: string[] = []): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const firstToken = trimmed.split(/[\s/—–-]+/)[0] || "";
  if (/^[A-Z]{2,}s?$/.test(firstToken) || /^v\d/.test(firstToken)) {
    return trimmed;
  }

  const allProper = [...PROPER_NOUN_TERMS, ...extraProperNouns.filter(Boolean)];
  for (const term of allProper) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`^${escaped}(?:\\b|['’]|$)`, "i").test(trimmed)) {
      return trimmed;
    }
  }

  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

function isSyntheticScraperArtifact(text = ""): boolean {
  return /flagged as actively hiring|public yc listing|review live onboarding flow|actively hiring via y combinator|tracked via live domain/i.test(
    text
  );
}

function cleanNeedTitle(rawTitle: string, startup: Startup): string {
  let clean = rawTitle
    .replace(/^Live (?:ATS )?Role:\s*/i, "")
    .replace(/^Live YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/^YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/\s*\((?:Winter|Summer|Spring|Fall|S|W|F)\s*\d{2,4}\)\s*$/i, "")
    .replace(/\s*\/\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  clean = balanceParens(clean);
  return clean || startup.sector;
}

function shortTopicFromNeed(cleanedNeed: string, sector: string): string {
  let topic = cleanedNeed
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\/\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const strippedTail = topic.replace(/\s+\b(?:for|in|at|on|with|to|across|using|via)\b.*$/i, "").trim();
  if (strippedTail.split(" ").length >= 2) {
    topic = strippedTail;
  }

  const words = topic.split(" ").filter(Boolean);
  if (words.length > 4) {
    const trimmedWords = words.slice(0, 4);
    while (
      trimmedWords.length > 2 &&
      /^(?:a|an|the|for|of|in|on|with|to|and|or|&|-|—)$/i.test(trimmedWords[trimmedWords.length - 1])
    ) {
      trimmedWords.pop();
    }
    topic = trimmedWords.join(" ");
  }

  topic = stripTrailingPunct(balanceParens(topic));
  return topic || sector;
}

function cleanOneLiner(startup: Startup): string {
  const clause = trimToConciseClause(startup.one_liner, 14);
  return smartLowercaseStart(clause, [startup.name]);
}

function shortProjectName(title: string): string {
  const base = title.split(/\s+[—–-]\s+|:\s*/)[0]?.trim() || title.trim();
  const words = base.split(/\s+/);
  return words.length <= 4 ? base : words.slice(0, 4).join(" ");
}

function rewriteFounderHook(rawHook: string, founderName: string, startup: Startup): string {
  const clean = stripTrailingPunct(rawHook.replace(/\s+/g, " "));
  const oneLinerClause = cleanOneLiner(startup);
  const founderIsTeam = isTeamPlaceholderName(founderName, startup.name);

  if (!clean || isSyntheticScraperArtifact(clean)) {
    return `Saw you're scaling engineering at ${startup.name} while building ${oneLinerClause}—that problem space caught my eye right away.`;
  }

  const prevNow = clean.match(/^Previously co-founded ([^;]+);\s*now building (.+)/i);
  if (prevNow) {
    return `Followed your arc from ${prevNow[1].trim()} into ${startup.name}—building ${smartLowercaseStart(trimToConciseClause(prevNow[2], 14), [startup.name])} is one of the sharpest bets right now.`;
  }

  const cofounded = clean.match(/^Co-founded ([^,]+?)(?:\s+and\s+led\s+(.+?))?(?:\s+before\s+.+)?$/i);
  if (cofounded) {
    return `Followed your work from ${cofounded[1].trim()} into ${startup.name}—${oneLinerClause} is a rare systems problem to tackle.`;
  }

  const sharedHow = clean.match(/^Shared how (.+)/i);
  if (sharedHow) {
    return `Really liked your breakdown of how ${smartLowercaseStart(trimToConciseClause(sharedHow[1], 16), [startup.name])}.`;
  }

  const sharedWhat = clean.match(/^Shared (.+)/i);
  if (sharedWhat) {
    return `Really liked the ${smartLowercaseStart(trimToConciseClause(sharedWhat[1], 16), [startup.name])} you shared.`;
  }

  const spokeOn = clean.match(/^(?:Spoke|Presented) on (.+)/i);
  if (spokeOn) {
    return `Caught your talk on ${smartLowercaseStart(trimToConciseClause(spokeOn[1], 16), [startup.name])}—rare to see teams go that deep on it.`;
  }

  const wroteOn = clean.match(/^Wrote(?: extensively)? on (.+)/i);
  if (wroteOn) {
    return `Read your notes on ${smartLowercaseStart(trimToConciseClause(wroteOn[1], 16), [startup.name])}—really resonated.`;
  }

  const demoOf = clean.match(/^Demonstrated (.+)/i);
  if (demoOf) {
    return `Saw your demo of ${smartLowercaseStart(trimToConciseClause(demoOf[1], 16), [startup.name])}—the performance bar you're pushing for stands out.`;
  }

  const builtWhat = clean.match(
    /^(?:Architected|Built|Leads|Maintains|Pioneered|Launched) (.+)/i
  );
  if (builtWhat) {
    return `Been digging into ${smartLowercaseStart(trimToConciseClause(builtWhat[1], 16), [startup.name])}—the engineering tradeoffs there are right in my wheelhouse.`;
  }

  return `Been following ${founderIsTeam ? `${startup.name}'s` : "your"} work on ${oneLinerClause} closely.`;
}

function rewriteAuditHook(auditHook: string | undefined, match: MatchResult): string {
  const oneLinerClause = cleanOneLiner(match.startup);
  const topSkills =
    match.matchedSkills.slice(0, 2).join(" & ") ||
    match.startup.tech_stack.slice(0, 2).join(" & ") ||
    "core systems";

  if (!auditHook || isSyntheticScraperArtifact(auditHook)) {
    return `Was looking closely at how ${match.startup.name} handles ${oneLinerClause}—especially on the ${topSkills} side.`;
  }

  const concise = trimToConciseClause(auditHook, 24);
  return `Looking at ${match.startup.name}'s public product notes earlier—one architectural detail stood out: ${smartLowercaseStart(concise, [match.startup.name])}.`;
}

export function selectBestProofForMatch(
  candidate: CandidateProfile,
  match: MatchResult
): ProofOfWork | null {
  if (candidate.proof_of_work.length === 0) return null;

  const targetTokens = new Set(
    [
      ...match.matchedSkills,
      ...match.startup.tech_stack,
      ...(match.matchedNeeds[0]?.required_skills ?? []),
      match.startup.sector,
    ].map(normalizeToken)
  );

  let best = candidate.proof_of_work[0];
  let bestScore = -1;

  for (const pow of candidate.proof_of_work) {
    let score = 0;
    for (const tech of pow.stack) {
      if (targetTokens.has(normalizeToken(tech))) score += 4;
    }
    if (/\d+%|\d+\s*ms|\d+x|f1|accuracy|latency|users|requests/i.test(pow.metric)) {
      score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = pow;
    }
  }
  return best;
}

function formatNaturalProofSentence(
  pow: ProofOfWork | null,
  candidate: CandidateProfile,
  tone: EmailTone,
  variationSeed = 0
): string {
  if (!pow) {
    const stack = candidate.skills.slice(0, 3).join(", ") || "full-stack engineering";
    const team = candidate.past_companies[0];
    return team
      ? `Most recently I built production systems at ${team} using ${stack}.`
      : `Recently I've been shipping production systems with ${stack}.`;
  }

  const projectName = shortProjectName(pow.title);
  const conciseMetric = trimToConciseClause(pow.metric, 20);
  const metricLower = smartLowercaseStart(conciseMetric, [projectName]);
  const normTitle = normalizeToken(projectName);
  const normMetric = normalizeToken(conciseMetric);

  const startsWithVerb =
    /^(?:built|shipped|engineered|developed|achieved|cut|reduced|improved|trained|deployed|created|designed|scaled|automated|parsed|caught)\b/i.test(
      conciseMetric
    );

  const titleRepeatedInMetric =
    normTitle.length >= 4 &&
    (normMetric.includes(normTitle) ||
      normTitle.split(" ").every((tok) => tok.length > 2 && normMetric.includes(tok)));

  const topStack = pow.stack.slice(0, 2).join(" + ");

  if (titleRepeatedInMetric) {
    if (startsWithVerb) {
      return tone === "technical_deep" && topStack
        ? `Most recently I ${metricLower} (${topStack}).`
        : `Most recently I ${metricLower}.`;
    }
    return `Most recently built ${projectName}, where I shipped ${metricLower}.`;
  }

  if (startsWithVerb) {
    if (tone === "technical_deep" && topStack) {
      return `With ${topStack}, I built ${projectName} and ${metricLower}.`;
    }
    if (tone === "warm_concise") {
      return `Recently shipped ${projectName} — ${metricLower}.`;
    }
    if (Math.abs(variationSeed) % 2 === 1 && topStack) {
      return `I've spent a lot of time in ${topStack}—most recently on ${projectName}, where I ${metricLower}.`;
    }
    return topStack
      ? `Most recently I built ${projectName} (${topStack}) and ${metricLower}.`
      : `Most recently I built ${projectName}, where I ${metricLower}.`;
  }

  return tone === "technical_deep" && topStack
    ? `Recently built ${projectName} (${topStack}): ${metricLower}.`
    : `Recently built ${projectName} — ${metricLower}.`;
}

function buildTransferSentence(params: {
  angle: EmailAngle;
  tone: EmailTone;
  match: MatchResult;
  shortTopic: string;
  variationSeed: number;
}): string {
  const { angle, tone, match, shortTopic, variationSeed } = params;
  if (tone === "warm_concise") return "";

  const topOverlap = match.matchedSkills.slice(0, 2).join(" and ");
  const topicLower = smartLowercaseStart(shortTopic, [match.startup.name]);

  if (angle === "product_audit") {
    return topOverlap
      ? `Happy to dig into how that maps to ${match.startup.name}'s ${topOverlap} stack.`
      : `Seeing how tightly ${match.startup.name} ships made me want to share a quick note on this.`;
  }

  if (Math.abs(variationSeed) % 2 === 1 && topOverlap) {
    return `Seeing your stack lean on ${topOverlap} made ${match.startup.name} an immediate fit for what I like owning.`;
  }

  return `That overlap with ${match.startup.name}'s ${topicLower} roadmap is the exact layer I enjoy building.`;
}

function extractSharedOriginLabel(detail: string): string | null {
  if (!detail || /no direct/i.test(detail)) return null;
  const cleaned = detail
    .replace(/^Shared:\s*/i, "")
    .split(/[,;—|]/)[0]
    ?.trim();
  if (!cleaned || cleaned.length > 36) return null;
  return cleaned;
}

export function generateSmartwriterIcebreakers(
  candidate: CandidateProfile,
  match: MatchResult
): IcebreakerOption[] {
  const options: IcebreakerOption[] = [];
  const primaryNeed = match.matchedNeeds[0] ?? match.startup.active_needs[0];
  const trigger = match.startup.recent_triggers[0];
  const auditHook = match.startup.product_audit_hooks[0];

  const cleanedNeed = primaryNeed
    ? cleanNeedTitle(primaryNeed.title, match.startup)
    : match.startup.sector;
  const shortTopic = shortTopicFromNeed(cleanedNeed, match.startup.sector);
  const oneLinerClause = cleanOneLiner(match.startup);

  if (match.founder.public_hook) {
    options.push({
      id: `ice_founder_${match.founder.id}`,
      vector: "founder_hook",
      label: "Founder Hook",
      text: rewriteFounderHook(match.founder.public_hook, match.founder.name, match.startup),
      fact_id: match.founder.id,
      source_snippet: match.founder.public_hook,
    });
  }

  options.push({
    id: `ice_audit_${match.startup.id}`,
    vector: "product_audit",
    label: "Product Teardown",
    text: rewriteAuditHook(auditHook, match),
    fact_id: `audit_${match.startup.id}_01`,
    source_snippet: auditHook || match.startup.one_liner,
  });

  if (primaryNeed) {
    const validTrigger = trigger && !isSyntheticScraperArtifact(trigger.summary) ? trigger : null;
    const topicLower = smartLowercaseStart(shortTopic, [match.startup.name]);
    const needLower = smartLowercaseStart(trimToConciseClause(cleanedNeed, 14), [match.startup.name]);

    const text = validTrigger
      ? `Saw ${match.startup.name} recently ${smartLowercaseStart(trimToConciseClause(validTrigger.summary, 15), [match.startup.name])}—and noticed you're hiring on the ${topicLower} side.`
      : `Saw you're hiring for ${needLower} at ${match.startup.name} while building ${oneLinerClause}.`;

    options.push({
      id: `ice_need_${primaryNeed.id}`,
      vector: "hiring_trigger",
      label: primaryNeed.is_live_ats ? "Live Hiring Trigger" : "Company Need",
      text,
      fact_id: primaryNeed.id,
      source_snippet: validTrigger?.summary ?? primaryNeed.title,
    });
  }

  const warmCitation = match.citations.find((c) => c.source === "warm_commonality");
  const eduOrCo = match.reasons.find((r) => r.label === "Alumni & Ex-Company");
  const domainCluster = match.matchedDomainClusters?.[0];
  const answerFocus = candidate.answers?.excitingProblems?.trim();
  const sharedLabel =
    eduOrCo && eduOrCo.points >= 6 ? extractSharedOriginLabel(eduOrCo.detail) : null;

  let sharedText = "";
  if (sharedLabel) {
    sharedText = `Fellow ${sharedLabel} builder here—been following ${match.startup.name}'s work on ${oneLinerClause} closely.`;
  } else if (answerFocus) {
    sharedText = `I've spent the last stretch focused on ${smartLowercaseStart(trimToConciseClause(answerFocus, 14), [match.startup.name])}—which is why ${match.startup.name}'s work on ${oneLinerClause} jumped out.`;
  } else {
    sharedText = `Been tracking teams building serious ${domainCluster ?? match.startup.sector} systems in ${match.startup.city}, and what you're shipping at ${match.startup.name} (${oneLinerClause}) stood out.`;
  }

  options.push({
    id: `ice_warm_${match.founder.id}`,
    vector: "shared_world",
    label: "Shared World",
    text: sharedText,
    fact_id: warmCitation?.fact_id ?? primaryNeed?.id ?? match.founder.id,
    source_snippet: sharedLabel ?? domainCluster ?? match.startup.sector,
  });

  return options;
}

export function generateSubjectVariants(
  candidate: CandidateProfile,
  match: MatchResult,
  angle: EmailAngle,
  bestPow: ProofOfWork | null
): string[] {
  const primaryNeed = match.matchedNeeds[0] ?? match.startup.active_needs[0];
  const cleanedNeed = primaryNeed
    ? cleanNeedTitle(primaryNeed.title, match.startup)
    : match.startup.sector;
  const shortTopic = shortTopicFromNeed(cleanedNeed, match.startup.sector);
  const shortArea = smartLowercaseStart(shortTopic, [match.startup.name]);
  const powShort = bestPow
    ? shortProjectName(bestPow.title)
    : candidate.skills[0] || "Engineering";
  const founderTarget = isTeamPlaceholderName(match.founder.name, match.startup.name)
    ? match.startup.name
    : firstName(match.founder.name);

  const variants =
    angle === "product_audit"
      ? [
          `Small UX note on ${match.startup.name}`,
          `${powShort} + ${match.startup.name}`,
          `Quick thought on ${match.startup.name}'s ${shortArea}`,
        ]
      : angle === "shared_context"
        ? [
            `${candidate.education[0] || candidate.past_companies[0] || match.startup.city} <> ${match.startup.name}`,
            `${shortTopic} · ${match.startup.name}`,
            `Builder note for ${founderTarget}`,
          ]
        : [
            `${shortTopic} at ${match.startup.name}`,
            `${powShort} -> ${match.startup.name}`,
            `Quick note on ${match.startup.name}'s ${shortArea}`,
          ];

  return Array.from(
    new Set(variants.map((s) => balanceParens(s).trim()).filter(Boolean))
  );
}

interface ParsedCustomDirective {
  isShorter: boolean;
  isMoreTechnical: boolean;
  wantsPrototype: boolean;
  wantsInternship: boolean;
  verbatimNote: string;
}

function parseCustomDirective(rawInstruction?: string): ParsedCustomDirective {
  const trimmed = rawInstruction?.trim() || "";
  if (!trimmed) {
    return {
      isShorter: false,
      isMoreTechnical: false,
      wantsPrototype: false,
      wantsInternship: false,
      verbatimNote: "",
    };
  }

  const lower = trimmed.toLowerCase();
  const isPureDirective =
    /^(?:shorter|keep it shorter|make it shorter|shorter\s*\(<65w\)|more technical|offer quick prototype|ask about internships)$/i.test(
      trimmed
    );

  return {
    isShorter: /\bshorter\b|<65w/i.test(lower),
    isMoreTechnical: /\bmore technical\b/i.test(lower),
    wantsPrototype: /\b(prototype|patch|teardown)\b/i.test(lower),
    wantsInternship: /\bask about internships\b/i.test(lower),
    verbatimNote: isPureDirective ? "" : stripTrailingPunct(trimmed) + ".",
  };
}

function pickClosingCta(params: {
  angle: EmailAngle;
  tone: EmailTone;
  shortArea: string;
  variationSeed: number;
  directive: ParsedCustomDirective;
}): string {
  const { angle, tone, shortArea, variationSeed, directive } = params;

  if (directive.wantsPrototype) {
    return `Happy to send over a small working patch or technical write-up if helpful—worth a quick 10-min chat this week?`;
  }
  if (directive.wantsInternship) {
    return `Are you open to engineering interns or new-grad builders on the ${shortArea} side? Happy to send my GitHub or grab 10 minutes.`;
  }

  const ctasByTone: Record<EmailTone, string[]> = {
    peer_builder: [
      `Are you still hiring on the ${shortArea} side? Happy to send the repo or grab 10 minutes this week.`,
      `Happy to send over the benchmark repo or compare notes briefly this week if helpful.`,
      `Would love to share what I built or grab a quick 10-min chat if this is on your radar.`,
    ],
    technical_deep: [
      `Happy to share the GitHub architecture notes and benchmarks, or walk through the tradeoffs in 10 mins.`,
      `Can send over the codebase walkthrough and profiling trace—worth a brief engineering chat this week?`,
    ],
    warm_concise: [
      `Open to a quick 10-min chat this week?`,
      `Happy to share the repo—no pressure either way.`,
    ],
  };

  if (angle === "product_audit" && tone === "peer_builder") {
    return `Happy to share a short working patch or compare notes briefly this week—no pressure either way.`;
  }
  const pool = ctasByTone[tone];
  return pool[Math.abs(variationSeed) % pool.length];
}

function scorePersonalizationVectors(params: {
  icebreaker?: IcebreakerOption;
  bestPow: ProofOfWork | null;
  match: MatchResult;
  candidate: CandidateProfile;
  customInstruction?: string;
}): number {
  let score = 40;
  if (params.icebreaker) score += 20;
  if (params.bestPow) score += 20;
  if (params.match.matchedNeeds[0]?.is_live_ats) score += 8;
  if (params.match.matchedSkills.length >= 2) score += 6;
  if (params.candidate.education.length > 0 || params.candidate.past_companies.length > 0) score += 4;
  if (params.customInstruction?.trim()) score += 4;
  return Math.min(99, score);
}

export function generateDeterministicEmail(params: {
  candidate: CandidateProfile;
  match: MatchResult;
  angle: EmailAngle;
  tone?: EmailTone;
  icebreakerId?: string;
  customInstruction?: string;
  variationSeed?: number;
}): EmailDraft {
  const {
    candidate,
    match,
    angle,
    tone = "peer_builder",
    icebreakerId,
    customInstruction,
    variationSeed = 0,
  } = params;

  const directive = parseCustomDirective(customInstruction);
  const effectiveTone: EmailTone = directive.isShorter
    ? "warm_concise"
    : directive.isMoreTechnical
      ? "technical_deep"
      : tone;

  const greeting = resolveGreeting(match.founder.name, match.startup.name);
  const candidateFirst =
    firstName(candidate.name) === "there" ? "Candidate" : firstName(candidate.name);

  const primaryNeed = match.matchedNeeds[0] ?? match.startup.active_needs[0];
  const trigger = match.startup.recent_triggers[0];
  const cleanedNeed = primaryNeed
    ? cleanNeedTitle(primaryNeed.title, match.startup)
    : match.startup.sector;
  const shortTopic = shortTopicFromNeed(cleanedNeed, match.startup.sector);
  const shortArea = smartLowercaseStart(shortTopic, [match.startup.name]);

  const bestPow = selectBestProofForMatch(candidate, match);
  const icebreakers = generateSmartwriterIcebreakers(candidate, match);

  const preferredVectorOrder: Record<EmailAngle, IcebreakerOption["vector"][]> = {
    company_need: ["hiring_trigger", "founder_hook", "product_audit", "shared_world"],
    product_audit: ["product_audit", "founder_hook", "hiring_trigger", "shared_world"],
    shared_context: ["shared_world", "founder_hook", "hiring_trigger", "product_audit"],
  };

  let chosenIcebreaker = icebreakers.find((i) => i.id === icebreakerId);
  if (!chosenIcebreaker && icebreakers.length > 0) {
    const order = preferredVectorOrder[angle];
    const rotatedIdx = Math.abs(variationSeed) % icebreakers.length;
    if (variationSeed > 0) {
      chosenIcebreaker = icebreakers[rotatedIdx];
    } else {
      chosenIcebreaker =
        order.map((vec) => icebreakers.find((opt) => opt.vector === vec)).find(Boolean) ??
        icebreakers[0];
    }
  }

  const factIds: string[] = [];
  const pushFact = (factId: string | undefined) => {
    if (factId && !factIds.includes(factId)) factIds.push(factId);
  };

  if (angle === "product_audit" && match.startup.product_audit_hooks[0]) {
    pushFact(`audit_${match.startup.id}_01`);
  }
  pushFact(primaryNeed?.id);
  pushFact(trigger?.id);

  const hookParagraph =
    chosenIcebreaker?.text ??
    `Been following what ${match.startup.name} is building on ${cleanOneLiner(match.startup)} closely.`;

  if (chosenIcebreaker) {
    pushFact(chosenIcebreaker.fact_id);
  }

  const powSentence = formatNaturalProofSentence(
    bestPow,
    candidate,
    effectiveTone,
    variationSeed
  );
  const proofFactId =
    bestPow?.id ??
    match.citations.find((c) => c.source === "candidate_proof")?.fact_id;

  if (proofFactId) {
    pushFact(proofFactId);
  }

  const sharedAnchorCitation = match.citations.find((c) => c.source === "warm_commonality");
  if (sharedAnchorCitation) pushFact(sharedAnchorCitation.fact_id);

  const transferSentence = buildTransferSentence({
    angle,
    tone: effectiveTone,
    match,
    shortTopic,
    variationSeed,
  });

  const bridgeParagraph = transferSentence ? `${powSentence} ${transferSentence}` : powSentence;

  const baseCta = pickClosingCta({
    angle,
    tone: effectiveTone,
    shortArea,
    variationSeed,
    directive,
  });

  const ctaParagraph =
    directive.verbatimNote &&
    countWords(`${hookParagraph} ${bridgeParagraph} ${directive.verbatimNote} ${baseCta}`) <= 105
      ? `${directive.verbatimNote} ${baseCta}`
      : baseCta;

  const subjectVariants = generateSubjectVariants(candidate, match, angle, bestPow);
  const subject = subjectVariants[Math.abs(variationSeed) % subjectVariants.length];

  let body = `${greeting}

${hookParagraph}

${bridgeParagraph}

${ctaParagraph}

— ${candidateFirst}`;

  if (countWords(body) > 106) {
    const tightCta =
      directive.verbatimNote &&
      countWords(`${hookParagraph} ${powSentence} ${directive.verbatimNote}`) <= 92
        ? `${directive.verbatimNote} ${pickClosingCta({
            angle,
            tone: "warm_concise",
            shortArea,
            variationSeed,
            directive,
          })}`
        : pickClosingCta({
            angle,
            tone: "warm_concise",
            shortArea,
            variationSeed,
            directive,
          });

    body = `${greeting}

${hookParagraph}

${powSentence}

${tightCta}

— ${candidateFirst}`;
  }

  const highlightedSpans: HighlightedSpan[] = [];
  if (chosenIcebreaker && body.includes(hookParagraph)) {
    highlightedSpans.push({
      text: hookParagraph,
      fact_id: chosenIcebreaker.fact_id,
      label: chosenIcebreaker.label,
    });
  }
  if (proofFactId && body.includes(powSentence)) {
    highlightedSpans.push({
      text: powSentence,
      fact_id: proofFactId,
      label: bestPow ? shortProjectName(bestPow.title) : "Candidate Proof",
    });
  }

  const personalizationScore = scorePersonalizationVectors({
    icebreaker: chosenIcebreaker,
    bestPow,
    match,
    candidate,
    customInstruction,
  });

  return {
    id: `draft_${match.founder.id}_${angle}`,
    founder_id: match.founder.id,
    startup_id: match.startup.id,
    angle,
    tone: effectiveTone,
    subject,
    body,
    fact_ids: factIds,
    highlighted_spans: highlightedSpans,
    citations: match.citations,
    engine_mode: "deterministic",
    icebreakers,
    selected_icebreaker_id: chosenIcebreaker?.id,
    subject_variants: subjectVariants,
    personalization_score: personalizationScore,
  };
}

export function generateDay4FollowUp(params: {
  founderName: string;
  startupName: string;
  candidateName: string;
  originalSubject: string;
  needTitle: string;
}): { subject: string; body: string } {
  const candidateFirst = firstName(params.candidateName);
  const greeting = resolveGreeting(params.founderName, params.startupName);
  const cleanedNeed = params.needTitle
    .replace(/^Live (?:ATS )?Role:\s*/i, "")
    .replace(/^Live YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/^YC Hiring\s*(?:\([^)]*\))?:\s*/i, "")
    .replace(/\s*\([^)]*\)\s*$/g, "")
    .replace(/\s*\/\s*/g, " ")
    .trim();
  const shortArea = smartLowercaseStart(
    shortTopicFromNeed(cleanedNeed || "engineering roadmap", "engineering roadmap"),
    [params.startupName]
  );

  return {
    subject: params.originalSubject.startsWith("Re:")
      ? params.originalSubject
      : `Re: ${params.originalSubject}`,
    body: `${greeting}

Quick bump on my note below—put together a short technical note around ${shortArea} for ${params.startupName}.

Happy to drop the link here if useful, no rush either way.

— ${candidateFirst}`,
  };
}

export async function generateEmailWithOptionalLlm(params: {
  candidate: CandidateProfile;
  match: MatchResult;
  angle: EmailAngle;
  tone?: EmailTone;
  icebreakerId?: string;
  customInstruction?: string;
  variationSeed?: number;
  llmOverride?: {
    provider: "gemini" | "groq" | "openai" | "openrouter";
    apiKey: string;
  };
}): Promise<EmailDraft> {
  const baseline = generateDeterministicEmail(params);

  const override = params.llmOverride;
  const groqKey =
    override?.provider === "groq" ? override.apiKey : process.env.GROQ_API_KEY?.trim();
  const openaiKey =
    override?.provider === "openai" ? override.apiKey : process.env.OPENAI_API_KEY?.trim();
  const geminiKey =
    override?.provider === "gemini" ? override.apiKey : process.env.GEMINI_API_KEY?.trim();
  const openRouterKey =
    override?.provider === "openrouter"
      ? override.apiKey
      : process.env.OPENROUTER_API_KEY?.trim();
  const ollamaUrl = override ? undefined : process.env.OLLAMA_BASE_URL?.trim();

  if (!groqKey && !openaiKey && !geminiKey && !openRouterKey && !ollamaUrl) {
    return baseline;
  }

  const chosenIcebreaker = baseline.icebreakers?.find(
    (i) => i.id === baseline.selected_icebreaker_id
  );
  const topProofs = params.candidate.proof_of_work.slice(0, 2);
  const allowedFacts = params.match.citations
    .map((c) => `- [${c.fact_id}] (${c.source}): ${c.label} — ${c.detail}`)
    .join("\n");

  const systemPrompt = `You write high-craft, natural peer-to-peer emails from an Indian engineering builder to a startup founder. Read back every sentence out loud—it should sound like a sharp human engineer writing a thoughtful 30-second note, NEVER an AI template or sales cadence.

Rules:
1. Output strict JSON ONLY: {"subject":"...","body":"...","fact_ids":["..."],"highlighted_phrases":["exact verbatim sentence 1","exact verbatim sentence 2"]}.
2. Subject MUST be 3-6 concise words (no colons stuffed with slogans, no unmatched parentheses).
3. Body MUST be 60-115 words in 3 short paragraphs + sign-off ("— FirstName").
4. Address team placeholders ("Founding Team") as "Hi <Startup> team," and individuals as "Hi <FirstName>,".
5. Opener MUST connect naturally to a real company product, talk, trigger, or problem—never copy internal database labels ("Live YC Hiring", "Flagged as actively hiring").
6. Proof paragraph MUST smoothly weave one concrete shipped build & metric into why that exact layer matters for the startup's bottleneck.
7. BANNED phrasing: "hope this finds you well", "reaching out because", "deeply passionate", "synergy", "delve", "cutting-edge", "game-changer", "I'd love to apply that directly", "12-min chat or a quick 2-min Loom", or any invented schools/companies/metrics.
8. Cite ONLY fact_ids from Verified Facts.

Example A (Peer Builder):
Subject: WebRTC voice streaming at Sarvam AI
Hi Vivek,

Followed your work at AI4Bharat into Sarvam—getting browser TTS and voice agents below 300ms for Indic speech is a great systems problem.

Most recently I built OpusFrame (WebRTC + Next.js), cutting audio-chunk buffering latency by 42% (480ms -> 275ms). That overlap with your real-time voice streaming stack is the layer I enjoy owning.

Are you still hiring on the streaming side? Happy to send the repo or grab 10 mins this week.

— Aarav

Example B (Product Audit):
Subject: Small architecture note on Portkey
Hi Rohit,

Looking at Portkey's public gateway config docs—generating ready-to-paste TypeScript SDK snippets with virtual key placeholders could make first-time onboarding faster.

I build full-stack developer tooling (most recently TokenVault in TypeScript + Next.js across 1,200+ OAuth webhook replay events) and enjoy sweating those developer-experience edges.

Happy to share a short write-up or compare notes briefly if helpful.

— Aarav`;

  const userPrompt = `Candidate: ${params.candidate.name} (${params.candidate.headline})
Education: ${params.candidate.education.join(", ") || "Not listed"}
Past Teams: ${params.candidate.past_companies.join(", ") || "Not listed"}
Top Overlap Skills: ${params.match.matchedSkills.join(", ") || params.candidate.skills.slice(0, 6).join(", ")}
Candidate Context Answers: ${JSON.stringify(params.candidate.answers ?? {})}
Top Proof-of-Work:
${
  topProofs.length > 0
    ? topProofs
        .map((p) => `- [${p.id}] ${p.title} (${p.stack.join(", ")}) — ${p.metric}`)
        .join("\n")
    : "- Use candidate skills & headline only"
}
Target Startup: ${params.match.startup.name} (${params.match.startup.sector}, ${params.match.startup.stage}, ${params.match.startup.city}) — ${params.match.startup.one_liner}
Startup Stack: ${params.match.startup.tech_stack.join(", ")}
Target Founder: ${params.match.founder.name}, ${params.match.founder.role} (Public hook: ${params.match.founder.public_hook})
Angle: ${params.angle} | Tone: ${params.tone ?? "peer_builder"} | Variation Seed: ${params.variationSeed ?? 0}
Selected Icebreaker Hook: ${chosenIcebreaker ? `${chosenIcebreaker.label}: ${chosenIcebreaker.text}` : "Auto"}
Custom User Guidance: ${params.customInstruction?.trim() || "None"}
Verified Facts:
${allowedFacts}`;

  try {
    let parsed: {
      subject?: string;
      body?: string;
      fact_ids?: string[];
      highlighted_phrases?: string[];
    } | null = null;
    let engineMode: EmailDraft["engine_mode"] = "deterministic";

    if (geminiKey && !groqKey && !openaiKey && !openRouterKey) {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.55,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          parsed = JSON.parse(raw);
          engineMode = "gemini";
        }
      }
    } else {
      let endpoint = "";
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      let model = "";

      if (groqKey) {
        endpoint = "https://api.groq.com/openai/v1/chat/completions";
        headers.Authorization = `Bearer ${groqKey}`;
        model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
        engineMode = "groq";
      } else if (openaiKey) {
        endpoint = "https://api.openai.com/v1/chat/completions";
        headers.Authorization = `Bearer ${openaiKey}`;
        model = process.env.OPENAI_MODEL || "gpt-4o-mini";
        engineMode = "openai";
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

      if (endpoint) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            model,
            temperature: 0.55,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const content = data?.choices?.[0]?.message?.content;
          if (content) {
            parsed = JSON.parse(content);
          }
        }
      }
    }

    if (!parsed?.subject?.trim() || !parsed?.body?.trim()) {
      return baseline;
    }

    const validFactSet = new Set(params.match.citations.map((c) => c.fact_id));
    const filteredFacts = Array.isArray(parsed.fact_ids)
      ? parsed.fact_ids.filter((id) => validFactSet.has(id))
      : [];
    const finalFactIds = Array.from(new Set([...filteredFacts, ...baseline.fact_ids]));

    const llmLint = lintOutreachEmail({
      subject: parsed.subject.trim(),
      body: parsed.body.trim(),
      factIds: finalFactIds,
      citations: params.match.citations,
    });
    if (llmLint.clichesFound.length > 0 || llmLint.wordCount > 145) {
      return baseline;
    }

    const spans: HighlightedSpan[] = Array.isArray(parsed.highlighted_phrases)
      ? parsed.highlighted_phrases
          .filter((p) => typeof p === "string" && parsed!.body!.includes(p))
          .map((text, idx) => ({
            text,
            fact_id: finalFactIds[idx] ?? finalFactIds[0] ?? "grounded",
            label: "Grounded Fact",
          }))
      : baseline.highlighted_spans;

    return {
      ...baseline,
      subject: balanceParens(parsed.subject.trim()),
      body: parsed.body.trim(),
      fact_ids: finalFactIds,
      highlighted_spans: spans.length > 0 ? spans : baseline.highlighted_spans,
      engine_mode: engineMode,
    };
  } catch {
    return baseline;
  }
}
