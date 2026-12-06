import type {
  EmailConfidenceLevel,
  EmailDiscoveryMethod,
  EmailDiscoveryReport,
  EmailEvidenceSource,
  EmailPatternCandidate,
  EmailVerificationChecks,
  EmailVerificationRecord,
  EmailVerificationStatus,
  MatchResult,
  MxProvider,
  ReviewerDecision,
  Stage,
} from "@/types/domain";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamailblock.com",
  "yopmail.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "trashmail.com",
  "sharklasers.com",
  "discard.email",
  "getnada.com",
  "maildrop.cc",
  "throwawaymail.com",
  "fakeinbox.com",
]);

const ROLE_LOCAL_PARTS = new Set([
  "info",
  "hello",
  "hi",
  "contact",
  "support",
  "help",
  "careers",
  "jobs",
  "team",
  "admin",
  "sales",
  "press",
  "media",
  "security",
  "founders",
  "office",
]);

const STRICT_EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

export function parseFounderNameParts(founderName: string): {
  first: string;
  last: string;
  f: string;
  l: string;
} {
  const cleaned = founderName
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(dr|mr|ms|mrs|prof|ca|iit)\b\.?/gi, " ")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .trim();

  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0] || "founder";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return {
    first,
    last,
    f: first.charAt(0) || "f",
    l: last ? last.charAt(0) : "",
  };
}

export function applyEmailPattern(
  pattern: string,
  founderName: string,
  domain: string
): string {
  const cleanDomain = domain.trim().toLowerCase().replace(/^www\./, "");
  const { first, last, f, l } = parseFounderNameParts(founderName);

  const populated = pattern
    .replace(/\{first\}/gi, first)
    .replace(/\{last\}/gi, last || first)
    .replace(/\{f\}/gi, f)
    .replace(/\{l\}/gi, l || f)
    .replace(/@.*/, `@${cleanDomain}`);

  return populated.replace(/\.\.+/g, ".").replace(/^\.|\.@/g, (m) => (m === ".@" ? "@" : ""));
}

export function validateEmailSyntax(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  const [local, dom] = trimmed.split("@");
  if (!local || !dom || local.length > 64) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  return STRICT_EMAIL_RE.test(trimmed);
}

export function isDisposableDomain(domain: string): boolean {
  const clean = domain.trim().toLowerCase().replace(/^www\./, "");
  return DISPOSABLE_DOMAINS.has(clean);
}

export function isRoleAddress(email: string): boolean {
  const local = email.trim().toLowerCase().split("@")[0] || "";
  return ROLE_LOCAL_PARTS.has(local);
}

export function generateFounderEmailPatterns(params: {
  founderName: string;
  domain: string;
  stage: Stage;
  mxProvider: MxProvider;
  preferredPattern?: string;
}): EmailPatternCandidate[] {
  const { founderName, domain, stage, mxProvider, preferredPattern } = params;
  const cleanDomain = domain.trim().toLowerCase().replace(/^www\./, "");
  const { last } = parseFounderNameParts(founderName);

  const isLargerOrg = stage === "Series B+" || mxProvider === "Microsoft 365";
  const templates: Array<{ template: string; rationale: string }> = isLargerOrg
    ? [
        {
          template: `{first}.{last}@${cleanDomain}`,
          rationale: `Standard corporate convention on ${stage} / ${mxProvider} domains to prevent first-name collisions.`,
        },
        {
          template: `{first}@${cleanDomain}`,
          rationale: "Early founder alias sometimes retained from seed day zero.",
        },
        {
          template: `{f}{last}@${cleanDomain}`,
          rationale: "Compact corporate pattern across Indian SaaS & fintech teams.",
        },
        {
          template: `{first}{l}@${cleanDomain}`,
          rationale: "First name + last initial alias.",
        },
      ]
    : [
        {
          template: `{first}@${cleanDomain}`,
          rationale: `Dominant convention for ${stage} startups (<80 staff) running on ${mxProvider}.`,
        },
        {
          template: `{first}.{last}@${cleanDomain}`,
          rationale: "Primary fallback when multiple teammates share a first name.",
        },
        {
          template: `{f}{last}@${cleanDomain}`,
          rationale: "Short-handle engineering convention frequently seen on seed Google Workspace setups.",
        },
        {
          template: `{first}_{last}@${cleanDomain}`,
          rationale: "Alternative separator occasionally used on custom mail servers.",
        },
      ];

  const deduped = new Map<string, { template: string; rationale: string }>();

  if (preferredPattern && preferredPattern.includes("{") && preferredPattern.includes("@")) {
    const normalizedPref = preferredPattern.replace(/@.+$/, `@${cleanDomain}`);
    deduped.set(normalizedPref, {
      template: normalizedPref,
      rationale: "Observed / domain-matched primary pattern prior.",
    });
  }

  for (const item of templates) {
    if (!last && item.template.includes("{last}")) continue;
    if (!deduped.has(item.template)) {
      deduped.set(item.template, item);
    }
  }

  return Array.from(deduped.values()).map((entry, idx) => ({
    pattern: entry.template,
    address_preview: applyEmailPattern(entry.template, founderName, cleanDomain),
    rank: idx + 1,
    rationale: entry.rationale,
  }));
}

export function inferPatternFromObservedEmail(
  observedEmail: string,
  domain: string
): { pattern: string; confidenceBoost: number } | null {
  const cleanDomain = domain.trim().toLowerCase().replace(/^www\./, "");
  const cleanEmail = observedEmail.trim().toLowerCase();
  if (!validateEmailSyntax(cleanEmail) || isRoleAddress(cleanEmail)) return null;
  const [local, emailDomain] = cleanEmail.split("@");
  if (emailDomain !== cleanDomain) return null;
  if (/noreply|bot|test|example/.test(local)) return null;

  if (/^[a-z]+\.[a-z]+$/.test(local)) {
    return { pattern: `{first}.{last}@${cleanDomain}`, confidenceBoost: 24 };
  }
  if (/^[a-z]+_[a-z]+$/.test(local)) {
    return { pattern: `{first}_{last}@${cleanDomain}`, confidenceBoost: 22 };
  }
  if (/^[a-z]{1}[a-z]{3,}$/.test(local)) {
    return { pattern: `{first}@${cleanDomain}`, confidenceBoost: 14 };
  }
  if (/^[a-z]{2,}$/.test(local)) {
    return { pattern: `{first}@${cleanDomain}`, confidenceBoost: 20 };
  }
  return null;
}

/**
 * Derives one of the 8 strict verification statuses.
 * Never claims a mailbox is confirmed when only syntax/MX/SMTP-catch-all passed.
 */
export function resolveVerificationStatus(params: {
  discoveryMethod: EmailDiscoveryMethod;
  verification: EmailVerificationChecks;
  isLiveChecked: boolean;
  providerVerified?: boolean;
  reviewerDecision?: ReviewerDecision;
}): EmailVerificationStatus {
  const { discoveryMethod, verification, isLiveChecked, providerVerified, reviewerDecision } =
    params;

  if (reviewerDecision === "rejected") {
    return "REJECTED";
  }
  if (!verification.syntax_valid || verification.is_disposable) {
    return "INVALID";
  }
  if (isLiveChecked && !verification.domain_has_mx) {
    return verification.smtp_status === "timeout" ? "UNKNOWN" : "INVALID";
  }
  if (providerVerified) {
    return "PROVIDER_VERIFIED";
  }
  if (discoveryMethod === "public_page_direct" && isLiveChecked) {
    return "PUBLISHED";
  }
  if (
    verification.smtp_status === "accepted_non_proof" &&
    verification.catch_all_risk !== "high"
  ) {
    return "SMTP_ACCEPTED";
  }
  if (
    verification.smtp_status === "timeout" ||
    verification.smtp_status === "catch_all_detected"
  ) {
    return "UNKNOWN";
  }
  if (isLiveChecked && verification.domain_has_mx) {
    return "DOMAIN_VALID";
  }
  return "INFERRED";
}

export function computeEmailConfidence(params: {
  discoveryMethod: EmailDiscoveryMethod;
  verification: EmailVerificationChecks;
  verificationStatus: EmailVerificationStatus;
  isLiveChecked: boolean;
}): {
  score: number;
  level: EmailConfidenceLevel;
  rationale: string;
  fallback?: string;
} {
  const { discoveryMethod, verification, verificationStatus, isLiveChecked } = params;
  let score = 18;

  if (verification.syntax_valid) score += 10;
  if (!verification.is_disposable) score += 8;
  if (!verification.is_role_address) score += 6;
  if (verification.domain_has_mx) score += 16;
  if (verification.has_spf) score += 6;
  if (verification.has_dmarc) score += 6;

  if (discoveryMethod === "public_page_direct") {
    score += 32;
  } else if (discoveryMethod === "public_colleague_pattern") {
    score += 18;
  } else if (discoveryMethod === "github_commit_pattern") {
    score += 15;
  } else {
    score += 6;
  }

  if (verification.catch_all_risk === "high") {
    score -= 10;
  } else if (verification.catch_all_risk === "medium") {
    score -= 4;
  }
  if (!isLiveChecked) {
    score = Math.min(score, 65);
  }
  if (
    verificationStatus === "DOMAIN_VALID" ||
    verificationStatus === "INFERRED" ||
    verificationStatus === "UNKNOWN"
  ) {
    score = Math.min(score, 74);
  }
  if (verificationStatus === "INVALID" || verificationStatus === "REJECTED") {
    score = 10;
  }

  score = Math.max(10, Math.min(98, score));
  const level: EmailConfidenceLevel = score >= 80 ? "High" : score >= 55 ? "Medium" : "Low";

  const statusNote: Record<EmailVerificationStatus, string> = {
    PUBLISHED: "Found directly on an identifiable public page.",
    PROVIDER_VERIFIED: "Confirmed by configured external email verification provider.",
    SMTP_ACCEPTED: "SMTP recipient check accepted address, though inbox delivery is not guaranteed.",
    DOMAIN_VALID: "Domain and live MX checks passed; individual mailbox remains unconfirmed.",
    INFERRED: "Generated from domain pattern priors; mailbox has not yet been live-confirmed.",
    UNKNOWN: "Network timeout, restricted Port 25, or catch-all ambiguity makes verification inconclusive.",
    INVALID: "Syntax check failed, disposable domain detected, or domain has no active MX records.",
    REJECTED: "Rejected by human reviewer during pre-outreach verification audit.",
  };

  const rationale = `${statusNote[verificationStatus]} ${verification.mx_provider} MX ${
    verification.domain_has_mx ? "present" : "absent"
  }${verification.has_spf ? ", SPF pass" : ""}${
    verification.has_dmarc ? `, DMARC ${verification.dmarc_policy}` : ""
  }.`;

  const fallback =
    verificationStatus === "PUBLISHED" || verificationStatus === "PROVIDER_VERIFIED"
      ? undefined
      : "Unconfirmed personal mailbox: review carefully or verify via founder's public hook URL (article/blog/GitHub) before outreach.";

  return { score, level, rationale, fallback };
}

export function applyReviewerDecision(
  report: EmailDiscoveryReport,
  decision: ReviewerDecision
): EmailDiscoveryReport {
  const nextStatus =
    decision === "rejected"
      ? "REJECTED"
      : resolveVerificationStatus({
          discoveryMethod: report.discovery_method,
          verification: report.verification,
          isLiveChecked: report.is_live_checked,
          providerVerified: report.verification_status === "PROVIDER_VERIFIED",
          reviewerDecision: decision,
        });

  const confidence = computeEmailConfidence({
    discoveryMethod: report.discovery_method,
    verification: report.verification,
    verificationStatus: nextStatus,
    isLiveChecked: report.is_live_checked,
  });

  return {
    ...report,
    verification_status: nextStatus,
    confidence_score: confidence.score,
    confidence_level: confidence.level,
    confidence_rationale: confidence.rationale,
    recommended_fallback: confidence.fallback,
    record: {
      ...report.record,
      verification_status: nextStatus,
      reviewer_decision: decision,
      explanation: confidence.rationale,
    },
  };
}

export function buildBaselineEmailReport(match: MatchResult): EmailDiscoveryReport {
  const { founder, startup } = match;
  const candidates = generateFounderEmailPatterns({
    founderName: founder.name,
    domain: startup.domain,
    stage: startup.stage,
    mxProvider: founder.mx_provider,
    preferredPattern: founder.inferred_email_pattern,
  });

  const primary = candidates[0] ?? {
    pattern: founder.inferred_email_pattern,
    address_preview: applyEmailPattern(founder.inferred_email_pattern, founder.name, startup.domain),
    rank: 1,
    rationale: "Stage & MX pattern prior.",
  };

  const catchAllRisk: "high" | "medium" | "low" =
    founder.mx_provider === "Google Workspace" || founder.mx_provider === "Microsoft 365"
      ? "medium"
      : "low";

  const verification: EmailVerificationChecks = {
    syntax_valid: validateEmailSyntax(primary.address_preview),
    is_disposable: isDisposableDomain(startup.domain),
    is_role_address: isRoleAddress(primary.address_preview),
    domain_has_mx: true,
    mx_records: [`(${founder.mx_provider} prior — run live DNS check)`],
    mx_provider: founder.mx_provider,
    has_spf: founder.has_spf,
    has_dmarc: founder.has_dmarc,
    dmarc_policy: founder.has_dmarc ? "quarantine" : "unknown",
    smtp_status: "skipped_flag_off",
    catch_all_risk: catchAllRisk,
    smtp_note:
      "Pattern generated from domain prior. Run live discovery to inspect DNS MX records, public company pages, and disposable/syntax status.",
  };

  const verificationStatus = resolveVerificationStatus({
    discoveryMethod: "stage_mx_pattern_prior",
    verification,
    isLiveChecked: false,
  });

  const sources: EmailEvidenceSource[] = [
    {
      label: "Domain Pattern Prior",
      method: "stage_mx_pattern_prior",
      url: `https://${startup.domain}`,
      snippet: `${startup.stage} company (${startup.domain}) pattern candidate ${primary.pattern}; mailbox unconfirmed.`,
    },
    {
      label: "Founder Public Profile Anchor",
      method: "stage_mx_pattern_prior",
      url: founder.public_hook_url,
      snippet: founder.public_hook,
    },
  ];

  const confidence = computeEmailConfidence({
    discoveryMethod: "stage_mx_pattern_prior",
    verification,
    verificationStatus,
    isLiveChecked: false,
  });

  const ts = founder.dns_checked_at || new Date().toISOString();
  const record: EmailVerificationRecord = {
    email_address: primary.address_preview,
    discovery_method: "stage_mx_pattern_prior",
    verification_status: verificationStatus,
    verification_timestamp: ts,
    source_url: `https://${startup.domain}`,
    provider_name: founder.mx_provider,
    explanation: confidence.rationale,
    reviewer_decision: "pending",
  };

  return {
    founder_id: founder.id,
    founder_name: founder.name,
    startup_name: startup.name,
    domain: startup.domain,
    primary_pattern: primary.pattern,
    primary_preview: primary.address_preview,
    verification_status: verificationStatus,
    record,
    candidates,
    discovery_method: "stage_mx_pattern_prior",
    sources,
    verification,
    confidence_score: confidence.score,
    confidence_level: confidence.level,
    confidence_rationale: confidence.rationale,
    recommended_fallback: confidence.fallback,
    verified_at: ts,
    is_live_checked: false,
  };
}
