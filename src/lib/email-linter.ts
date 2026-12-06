import type { LintIssue, LintResult, MatchFactCitation } from "@/types/domain";
import { countWords } from "@/lib/utils";

export const BANNED_AI_CLICHES = [
  "hope this finds you well",
  "hope this email finds you well",
  "i hope this finds you",
  "reaching out because",
  "i would love the opportunity",
  "passionate about your journey",
  "deeply passionate",
  "synergy",
  "delve",
  "leverage my expertise",
  "cutting-edge",
  "game-changer",
  "revolutionize",
  "thought leader",
  "fast-paced environment",
  "hit the ground running",
  "esteemed organization",
  "live yc hiring",
  "flagged as actively hiring",
  "public yc listing",
];

export function lintOutreachEmail(params: {
  subject: string;
  body: string;
  factIds: string[];
  citations: MatchFactCitation[];
}): LintResult {
  const { subject, body, factIds, citations } = params;
  const wordCount = countWords(body);
  const subjectWordCount = countWords(subject);
  const lowerBody = body.toLowerCase();
  const lowerSubject = subject.toLowerCase();

  const clichesFound = BANNED_AI_CLICHES.filter(
    (phrase) => lowerBody.includes(phrase) || lowerSubject.includes(phrase)
  );

  const citedSet = new Set(factIds);
  const citedObjs = citations.filter((c) => citedSet.has(c.fact_id));
  const hasNeedCitation = citedObjs.some(
    (c) => c.source === "company_need" || c.source === "trigger" || c.source === "audit_hook"
  );
  const hasProofCitation = citedObjs.some((c) => c.source === "candidate_proof");

  const issues: LintIssue[] = [];
  let score = 100;

  if (!subject.trim()) {
    score -= 25;
    issues.push({
      id: "subject_empty",
      severity: "error",
      message: "Subject line cannot be empty.",
    });
  } else if (subjectWordCount > 9) {
    score -= 10;
    issues.push({
      id: "subject_long",
      severity: "warning",
      message: `Subject is ${subjectWordCount} words; aim for <= 9 words for mobile inbox readability.`,
    });
  }

  const openParens = (subject.match(/\(/g) || []).length;
  const closeParens = (subject.match(/\)/g) || []).length;
  if (openParens !== closeParens) {
    score -= 6;
    issues.push({
      id: "subject_unbalanced_parens",
      severity: "warning",
      message: "Subject line has an unclosed parenthesis—clean it up before sending.",
    });
  }

  if (wordCount === 0) {
    score -= 40;
    issues.push({
      id: "body_empty",
      severity: "error",
      message: "Email body cannot be empty.",
    });
  } else if (wordCount > 115) {
    const penalty = Math.min(35, 15 + Math.ceil((wordCount - 115) / 5) * 3);
    score -= penalty;
    issues.push({
      id: "word_limit",
      severity: "error",
      message: `Email is ${wordCount} words (target <= 115 words). Cut filler to keep founder read-time < 20s.`,
    });
  }

  if (clichesFound.length > 0) {
    score -= Math.min(35, clichesFound.length * 15);
    issues.push({
      id: "cliches",
      severity: "error",
      message: `Remove AI clichés: "${clichesFound.join('", "')}".`,
    });
  }

  if (!hasNeedCitation) {
    score -= 25;
    issues.push({
      id: "missing_need",
      severity: "error",
      message: "Missing verified company-need, trigger, or audit citation.",
    });
  }

  if (!hasProofCitation) {
    score -= 20;
    issues.push({
      id: "missing_proof",
      severity: "error",
      message: "Missing verified candidate proof-of-work metric.",
    });
  }

  if (/\b30[- ]min(?:ute)?\b/i.test(lowerBody)) {
    score -= 8;
    issues.push({
      id: "high_friction_cta",
      severity: "warning",
      message: "30-minute call ask is high friction; offer a 12-min chat or 2-min Loom instead.",
    });
  }

  const finalScore = Math.max(0, Math.min(100, score));
  const hasErrors = issues.some((i) => i.severity === "error");

  return {
    score: finalScore,
    passed: !hasErrors && finalScore >= 75,
    wordCount,
    subjectWordCount,
    clichesFound,
    hasNeedCitation,
    hasProofCitation,
    issues,
  };
}
