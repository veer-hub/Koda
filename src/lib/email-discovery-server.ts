import dns from "node:dns/promises";
import net from "node:net";
import { verifyEmailWithExternalProvider } from "@/lib/email-verifier-provider";
import { validatePublicHostname } from "@/lib/security";
import { assertPublicDnsResolution, safeExternalFetch } from "@/lib/security-server";
import { getCachedVerification, setCachedVerification } from "@/lib/verification-cache";
import type {
  EmailDiscoveryMethod,
  EmailDiscoveryReport,
  EmailEvidenceSource,
  EmailVerificationChecks,
  EmailVerificationRecord,
  MxProvider,
  SmtpProbeStatus,
  Stage,
} from "@/types/domain";
import {
  applyEmailPattern,
  buildVerificationDimensions,
  computeEmailConfidence,
  generateFounderEmailPatterns,
  inferPatternFromObservedEmail,
  isDisposableDomain,
  isRoleAddress,
  parseFounderNameParts,
  resolveVerificationStatus,
  validateEmailSyntax,
} from "@/lib/email-discovery";

const TIMEOUT_MS = 2600;
const SMTP_TIMEOUT_MS = 2600;
const MAX_SMTP_CANDIDATES = 3;

export function isSmtpProbeEnabled(): boolean {
  return process.env.ENABLE_SMTP_PROBE?.trim().toLowerCase() !== "false";
}

function detectMxProvider(exchangers: string[]): MxProvider {
  const joined = exchangers.join(" ").toLowerCase();
  if (joined.includes("google.com") || joined.includes("googlemail.com")) {
    return "Google Workspace";
  }
  if (joined.includes("protection.outlook.com") || joined.includes("outlook.com")) {
    return "Microsoft 365";
  }
  if (joined.includes("zoho.com") || joined.includes("zoho.in")) {
    return "Zoho";
  }
  return "Custom";
}

async function fetchDnsOverHttps(
  name: string,
  type: "MX" | "TXT"
): Promise<Array<{ data: string }>> {
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`,
      {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { Answer?: Array<{ data?: string }> };
    return (data.Answer || [])
      .map((a) => ({ data: String(a.data || "") }))
      .filter((a) => a.data.length > 0);
  } catch {
    return [];
  }
}

async function inspectLiveDns(domain: string): Promise<{
  domain_has_mx: boolean;
  mx_records: string[];
  mx_provider: MxProvider;
  has_spf: boolean;
  has_dmarc: boolean;
  dmarc_policy: "reject" | "quarantine" | "none" | "unknown";
}> {
  let exchangers: string[] = [];
  let hasSpf = false;
  let hasDmarc = false;
  let dmarcPolicy: "reject" | "quarantine" | "none" | "unknown" = "unknown";

  try {
    const mx = await dns.resolveMx(domain);
    exchangers = mx
      .sort((a, b) => a.priority - b.priority)
      .map((m) => m.exchange.toLowerCase())
      .slice(0, 4);
  } catch {
    const dohMx = await fetchDnsOverHttps(domain, "MX");
    exchangers = dohMx
      .map((a) => a.data.split(/\s+/).pop()?.replace(/\.$/, "").toLowerCase() || "")
      .filter(Boolean)
      .slice(0, 4);
  }

  try {
    const txt = await dns.resolveTxt(domain);
    const flat = txt.map((parts) => parts.join("")).join(" ");
    hasSpf = /v=spf1/i.test(flat);
  } catch {
    const dohTxt = await fetchDnsOverHttps(domain, "TXT");
    hasSpf = dohTxt.some((a) => /v=spf1/i.test(a.data));
  }

  try {
    const dmarcTxt = await dns.resolveTxt(`_dmarc.${domain}`);
    const flat = dmarcTxt.map((parts) => parts.join("")).join(" ");
    hasDmarc = /v=dmarc1/i.test(flat);
    if (/p=reject/i.test(flat)) dmarcPolicy = "reject";
    else if (/p=quarantine/i.test(flat)) dmarcPolicy = "quarantine";
    else if (/p=none/i.test(flat)) dmarcPolicy = "none";
  } catch {
    const dohDmarc = await fetchDnsOverHttps(`_dmarc.${domain}`, "TXT");
    const joined = dohDmarc.map((a) => a.data).join(" ");
    hasDmarc = /v=dmarc1/i.test(joined);
    if (/p=reject/i.test(joined)) dmarcPolicy = "reject";
    else if (/p=quarantine/i.test(joined)) dmarcPolicy = "quarantine";
    else if (/p=none/i.test(joined)) dmarcPolicy = "none";
  }

  return {
    domain_has_mx: exchangers.length > 0,
    mx_records: exchangers,
    mx_provider: detectMxProvider(exchangers),
    has_spf: hasSpf,
    has_dmarc: hasDmarc,
    dmarc_policy: dmarcPolicy,
  };
}

export interface SmtpCandidateProbeResult {
  status: SmtpProbeStatus;
  catchAllDetected: boolean;
  acceptedEmail?: string;
  rejectedEmails: string[];
  note: string;
}

function runSingleSmtpProbe(
  mxHost: string,
  port: number,
  rcpt: string,
  timeoutMs: number
): Promise<{ code: number; message: string } | null> {
  const probeFrom = process.env.SMTP_PROBE_FROM?.trim() || "";
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: mxHost, port });
    let buffer = "";
    let step = 0;
    let resolved = false;
    const done = (result: { code: number; message: string } | null, graceful = false) => {
      if (resolved) return;
      resolved = true;
      if (graceful) {
        socket.end();
      } else {
        socket.destroy();
      }
      resolve(result);
    };

    socket.setTimeout(timeoutMs, () => done(null));
    socket.on("error", () => done(null));
    socket.on("close", () => done(null));
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line) continue;
        // RFC 5321: multi-line replies use "XYZ-...", final line uses "XYZ "
        const finalMatch = /^(\d{3})(?:\s+(.*))?$/.exec(line);
        if (!finalMatch) continue;

        const code = Number.parseInt(finalMatch[1], 10);
        if (!Number.isFinite(code)) continue;

        if (step === 0 && code === 220) {
          step = 1;
          socket.write("EHLO verifier.koda.app\r\n");
        } else if (step === 1 && code === 250) {
          step = 2;
          socket.write(`MAIL FROM:<${probeFrom}>\r\n`);
        } else if (step === 2 && code === 250) {
          step = 3;
          socket.write(`RCPT TO:<${rcpt}>\r\n`);
        } else if (step === 3) {
          socket.write("QUIT\r\n");
          done({ code, message: line }, true);
          return;
        } else if (code >= 400) {
          socket.write("QUIT\r\n");
          done({ code, message: line }, true);
          return;
        }
      }
    });
  });
}

/**
 * Direct SMTP RCPT TO verification (enabled by default; disable with ENABLE_SMTP_PROBE=false).
 * Validates multi-line RFC 5321 replies, checks canary catch-all rejection, and falls back
 * across top candidate patterns without ever sending an email.
 */
export async function probeSmtpCandidates(params: {
  mxHost?: string;
  candidates: string[];
  domain: string;
  port?: number;
  timeoutMs?: number;
  skipMxSsrfCheck?: boolean;
}): Promise<SmtpCandidateProbeResult> {
  const {
    mxHost,
    candidates,
    domain,
    port = 25,
    timeoutMs = SMTP_TIMEOUT_MS,
    skipMxSsrfCheck = false,
  } = params;

  if (!isSmtpProbeEnabled()) {
    return {
      status: "skipped_flag_off",
      catchAllDetected: false,
      rejectedEmails: [],
      note: "Optional SMTP probe flag (ENABLE_SMTP_PROBE) is off. MX presence alone never confirms mailbox existence.",
    };
  }
  if (!mxHost) {
    return {
      status: "timeout",
      catchAllDetected: false,
      rejectedEmails: [],
      note: "No MX host available to probe; status recorded as inconclusive.",
    };
  }

  // GUARD ssrf-domain-guard (S11)
  if (!skipMxSsrfCheck) {
    const mxCheck = validatePublicHostname(mxHost);
    if (!mxCheck.ok) {
      return {
        status: "timeout",
        catchAllDetected: false,
        rejectedEmails: [],
        note: "MX host failed public DNS safety check; SMTP probe skipped.",
      };
    }
    try {
      await assertPublicDnsResolution(mxCheck.hostname);
    } catch {
      return {
        status: "timeout",
        catchAllDetected: false,
        rejectedEmails: [],
        note: "MX host failed public DNS safety check; SMTP probe skipped.",
      };
    }
  }
  // END GUARD ssrf-domain-guard

  const probeList = Array.from(
    new Set(candidates.map((c) => c.trim().toLowerCase()).filter(Boolean))
  ).slice(0, MAX_SMTP_CANDIDATES);

  if (probeList.length === 0) {
    return {
      status: "timeout",
      catchAllDetected: false,
      rejectedEmails: [],
      note: "No valid email candidate available for SMTP probe.",
    };
  }

  const rejectedEmails: string[] = [];

  for (const candidate of probeList) {
    const result = await runSingleSmtpProbe(mxHost, port, candidate, timeoutMs);
    if (result === null) {
      return {
        status: "port_25_restricted",
        catchAllDetected: false,
        rejectedEmails,
        note: "Direct TCP Port 25 timed out or is blocked by this hosting network (standard on serverless clouds like Netlify/AWS Lambda). Domain MX is valid, but individual mailbox remains unconfirmed — run locally with open Port 25 or configure EMAIL_VERIFIER_PROVIDER / SMTP_WORKER_URL.",
      };
    }

    if (result.code >= 550 && result.code < 560) {
      rejectedEmails.push(candidate);
      continue;
    }

    if (result.code >= 250 && result.code < 260) {
      const canaryAddress = `canary-nonexistent-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}@${domain}`;
      const canary = await runSingleSmtpProbe(mxHost, port, canaryAddress, timeoutMs);

      if (canary && canary.code >= 250 && canary.code < 260) {
        return {
          status: "catch_all_detected",
          catchAllDetected: true,
          rejectedEmails,
          note: "Catch-all domain accepted a random nonexistent canary address; individual mailbox cannot be confirmed via SMTP.",
        };
      }

      if (canary && canary.code >= 500 && canary.code < 600) {
        return {
          status: "accepted_non_proof",
          catchAllDetected: false,
          acceptedEmail: candidate,
          rejectedEmails,
          note: `SMTP RCPT TO accepted ${candidate} (${result.code}) and rejected random canary (${canary.code}) on ${mxHost}. Non-catch-all mailbox confirmed by MX (final inbox filtering still applies).`,
        };
      }

      return {
        status: "timeout",
        catchAllDetected: false,
        rejectedEmails,
        note: `MX accepted ${candidate} (${result.code}), but canary catch-all check was inconclusive (${canary?.code ?? "timeout"}).`,
      };
    }

    if (result.code >= 400 && result.code < 500) {
      return {
        status: "timeout",
        catchAllDetected: false,
        rejectedEmails,
        note: `SMTP probe deferred with temporary code ${result.code} (greylisting/rate-limit); marked inconclusive.`,
      };
    }

    return {
      status: "timeout",
      catchAllDetected: false,
      rejectedEmails,
      note: `SMTP probe returned inconclusive code ${result.code}.`,
    };
  }

  return {
    status: "rejected_550",
    catchAllDetected: false,
    rejectedEmails,
    note: `MX ${mxHost} rejected all probed patterns (${rejectedEmails.join(", ")}) with 550 (mailbox does not exist).`,
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function scanPublicDomainPages(
  domain: string,
  founderName: string
): Promise<{
  directEmail?: string;
  directUrl?: string;
  colleaguePattern?: string;
  colleagueSample?: string;
  colleagueUrl?: string;
  roleAddressesFound: string[];
}> {
  const urls = [
    `https://${domain}`,
    `https://${domain}/contact`,
    `https://${domain}/about`,
    `https://${domain}/press`,
    `https://${domain}/.well-known/security.txt`,
  ];

  const emailRegex = new RegExp(`[a-z0-9._%+-]+@${escapeRegExp(domain)}`, "gi");
  const { first, last } = parseFounderNameParts(founderName);
  const roleFound = new Set<string>();
  let directEmail: string | undefined;
  let directUrl: string | undefined;
  let colleaguePattern: string | undefined;
  let colleagueSample: string | undefined;
  let colleagueUrl: string | undefined;

  const settled = await Promise.allSettled(
    urls.map(async (url) => {
      const res = await safeExternalFetch(url, {
        headers: { "User-Agent": "koda-public-signal-verifier/1.0" },
        timeoutMs: TIMEOUT_MS,
      });
      if (!res.ok) return { url, text: "" };
      const html = await res.text();
      return { url, text: html.slice(0, 120_000) };
    })
  );

  for (const item of settled) {
    if (item.status !== "fulfilled" || !item.value.text) continue;
    const matches = item.value.text.match(emailRegex) || [];
    for (const rawMatch of matches) {
      const candidateEmail = rawMatch.toLowerCase();
      if (!validateEmailSyntax(candidateEmail)) continue;
      const local = candidateEmail.split("@")[0] || "";

      if (isRoleAddress(candidateEmail)) {
        roleFound.add(candidateEmail);
        continue;
      }

      if (first && (local === first || (last && local.includes(first) && local.includes(last)))) {
        directEmail = candidateEmail;
        directUrl = item.value.url;
        break;
      }

      const inferred = inferPatternFromObservedEmail(candidateEmail, domain);
      if (inferred && !colleaguePattern) {
        colleaguePattern = inferred.pattern;
        colleagueSample = candidateEmail;
        colleagueUrl = item.value.url;
      }
    }
    if (directEmail) break;
  }

  return {
    directEmail,
    directUrl,
    colleaguePattern,
    colleagueSample,
    colleagueUrl,
    roleAddressesFound: Array.from(roleFound).slice(0, 3),
  };
}

async function scanPublicGithubPattern(domain: string): Promise<{
  pattern?: string;
  repoUrl?: string;
  note?: string;
}> {
  try {
    const q = encodeURIComponent(`"${domain}" in:readme,description`);
    const res = await fetch(`https://api.github.com/search/repositories?q=${q}&per_page=2`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "koda-public-signal-verifier/1.0",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return {};
    const json = (await res.json()) as {
      items?: Array<{ full_name: string; html_url: string }>;
    };
    const topRepo = json.items?.[0];
    if (!topRepo) return {};

    const commitsRes = await fetch(
      `https://api.github.com/repos/${topRepo.full_name}/commits?per_page=5`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "koda-public-signal-verifier/1.0",
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!commitsRes.ok) return {};
    const commits = (await commitsRes.json()) as Array<{
      commit?: { author?: { email?: string } };
    }>;

    for (const c of commits) {
      const authorEmail = c.commit?.author?.email?.toLowerCase();
      if (!authorEmail) continue;
      const inferred = inferPatternFromObservedEmail(authorEmail, domain);
      if (inferred) {
        return {
          pattern: inferred.pattern,
          repoUrl: topRepo.html_url,
          note: `Public commit author email in ${topRepo.full_name} matches ${inferred.pattern}.`,
        };
      }
    }
    return {};
  } catch {
    return {};
  }
}

export async function runLiveEmailDiscovery(params: {
  founderId: string;
  founderName: string;
  startupName: string;
  domain: string;
  stage: Stage;
  publicHookUrl: string;
  fallbackPattern?: string;
  forceRefresh?: boolean;
}): Promise<EmailDiscoveryReport> {
  // GUARD ssrf-domain-guard (S11)
  const hostCheck = validatePublicHostname(params.domain.replace(/^www\./i, ""));
  if (!hostCheck.ok) {
    throw new Error(hostCheck.error);
  }
  await assertPublicDnsResolution(hostCheck.hostname);
  const domain = hostCheck.hostname;
  // END GUARD ssrf-domain-guard

  const [dnsInfo, webScan, ghScan] = await Promise.all([
    inspectLiveDns(domain),
    scanPublicDomainPages(domain, params.founderName),
    scanPublicGithubPattern(domain),
  ]);

  let discoveryMethod: EmailDiscoveryMethod = "stage_mx_pattern_prior";
  let preferredPattern = params.fallbackPattern;
  let primarySourceUrl: string | undefined = `https://${domain}`;
  const sources: EmailEvidenceSource[] = [];

  if (webScan.directEmail) {
    discoveryMethod = "public_page_direct";
    primarySourceUrl = webScan.directUrl;
    const { first, last } = parseFounderNameParts(params.founderName);
    const local = webScan.directEmail.split("@")[0];
    preferredPattern =
      last && local === `${first}.${last}`
        ? `{first}.{last}@${domain}`
        : local === first
          ? `{first}@${domain}`
          : `${local}@${domain}`;
    sources.push({
      label: "Public Company Page Match",
      method: "public_page_direct",
      url: webScan.directUrl,
      snippet: `Published address matching ${params.founderName} found on ${webScan.directUrl}.`,
    });
  } else if (webScan.colleaguePattern) {
    discoveryMethod = "public_colleague_pattern";
    preferredPattern = webScan.colleaguePattern;
    primarySourceUrl = webScan.colleagueUrl;
    sources.push({
      label: "Colleague Email Pattern Inference",
      method: "public_colleague_pattern",
      url: webScan.colleagueUrl,
      snippet: `Published employee email (${webScan.colleagueSample}) on ${webScan.colleagueUrl} follows ${webScan.colleaguePattern}.`,
    });
  } else if (ghScan.pattern) {
    discoveryMethod = "github_commit_pattern";
    preferredPattern = ghScan.pattern;
    primarySourceUrl = ghScan.repoUrl;
    sources.push({
      label: "Public GitHub Commit Pattern",
      method: "github_commit_pattern",
      url: ghScan.repoUrl,
      snippet: ghScan.note || `Public commits match ${ghScan.pattern}.`,
    });
  } else {
    sources.push({
      label: "Domain Pattern Inference",
      method: "stage_mx_pattern_prior",
      url: `https://${domain}`,
      snippet:
        webScan.roleAddressesFound.length > 0
          ? `Public pages only list role addresses (${webScan.roleAddressesFound.join(", ")}); generated ${params.stage} corporate patterns.`
          : `No personal address published publicly; generated ranked ${params.stage} corporate patterns.`,
    });
  }

  sources.push({
    label: "Live DNS MX / SPF / DMARC",
    method: discoveryMethod,
    url: params.publicHookUrl,
    snippet: dnsInfo.domain_has_mx
      ? `MX: ${dnsInfo.mx_records.join(", ")} (${dnsInfo.mx_provider}) · SPF=${dnsInfo.has_spf} · DMARC=${dnsInfo.dmarc_policy}`
      : `No public MX records returned for ${domain}.`,
  });

  const candidates = generateFounderEmailPatterns({
    founderName: params.founderName,
    domain,
    stage: params.stage,
    mxProvider: dnsInfo.mx_provider,
    preferredPattern,
  });

  const primary = candidates[0] ?? {
    pattern: `{first}@${domain}`,
    address_preview: applyEmailPattern(`{first}@${domain}`, params.founderName, domain),
    rank: 1,
    rationale: "Default stage prior.",
  };

  const initialPrimaryPreview = webScan.directEmail || primary.address_preview;

  if (!params.forceRefresh) {
    const cached = await getCachedVerification(domain, initialPrimaryPreview);
    const staleSkippedProbe =
      cached && isSmtpProbeEnabled() && cached.verification.smtp_status === "skipped_flag_off";
    if (cached && cached.founder_id === params.founderId && !staleSkippedProbe) {
      return cached;
    }
  }

  const probeCandidateList = [
    initialPrimaryPreview,
    ...candidates.map((c) => c.address_preview),
  ];

  const smtpProbe = await probeSmtpCandidates({
    mxHost: dnsInfo.mx_records[0],
    candidates: probeCandidateList,
    domain,
  });

  let resolvedCandidates = candidates;
  let resolvedPrimaryPreview = initialPrimaryPreview;
  let resolvedPrimaryPattern = primary.pattern;

  if (smtpProbe.acceptedEmail) {
    const matchedIdx = candidates.findIndex(
      (c) => c.address_preview.toLowerCase() === smtpProbe.acceptedEmail?.toLowerCase()
    );
    if (matchedIdx >= 0) {
      const matched = candidates[matchedIdx];
      const reordered = [matched, ...candidates.filter((_, idx) => idx !== matchedIdx)].map(
        (entry, idx) => ({
          ...entry,
          rank: idx + 1,
        })
      );
      resolvedCandidates = reordered;
      resolvedPrimaryPreview = matched.address_preview;
      resolvedPrimaryPattern = matched.pattern;
    } else if (!webScan.directEmail) {
      resolvedPrimaryPreview = smtpProbe.acceptedEmail;
    }
  }

  if (smtpProbe.status !== "skipped_flag_off") {
    sources.push({
      label: "Live SMTP RCPT TO Probe",
      method: discoveryMethod,
      url: primarySourceUrl,
      snippet: smtpProbe.note,
    });
  }

  // Tier 2: Optional external mailbox verification provider (bypasses blocked Port 25 & catch-alls)
  const canInvokeExternalVerifier =
    discoveryMethod !== "public_page_direct" &&
    validateEmailSyntax(resolvedPrimaryPreview) &&
    !isDisposableDomain(domain) &&
    dnsInfo.domain_has_mx;

  const externalResult = canInvokeExternalVerifier
    ? await verifyEmailWithExternalProvider(resolvedPrimaryPreview)
    : null;

  if (externalResult) {
    sources.push({
      label: `External Mailbox Verifier (${externalResult.provider})`,
      method: discoveryMethod,
      url: primarySourceUrl,
      snippet: externalResult.detail,
    });
  }

  const catchAllRisk: "high" | "medium" | "low" | "unknown" =
    smtpProbe.catchAllDetected || externalResult?.verdict === "catch_all"
      ? "high"
      : externalResult?.verdict === "verified" || smtpProbe.status === "accepted_non_proof"
        ? "low"
        : dnsInfo.mx_provider === "Google Workspace" || dnsInfo.mx_provider === "Microsoft 365"
          ? "medium"
          : dnsInfo.domain_has_mx
            ? "medium"
            : "high";

  const verification: EmailVerificationChecks = {
    syntax_valid: validateEmailSyntax(resolvedPrimaryPreview),
    is_disposable: isDisposableDomain(domain),
    is_role_address: isRoleAddress(resolvedPrimaryPreview),
    domain_has_mx: dnsInfo.domain_has_mx,
    mx_records: dnsInfo.mx_records,
    mx_provider: dnsInfo.mx_provider,
    has_spf: dnsInfo.has_spf,
    has_dmarc: dnsInfo.has_dmarc,
    dmarc_policy: dnsInfo.dmarc_policy,
    smtp_status:
      externalResult?.verdict === "catch_all" ? "catch_all_detected" : smtpProbe.status,
    catch_all_risk: catchAllRisk,
    smtp_note: externalResult ? externalResult.detail : smtpProbe.note,
  };

  const verificationStatus = resolveVerificationStatus({
    discoveryMethod,
    verification,
    isLiveChecked: true,
    providerVerdict: externalResult?.verdict,
  });

  const confidence = computeEmailConfidence({
    discoveryMethod,
    verification,
    verificationStatus,
    isLiveChecked: true,
  });

  const nowIso = new Date().toISOString();
  const dimensions = buildVerificationDimensions({
    domain,
    discoveryMethod,
    verification,
    verificationStatus,
    isLiveChecked: true,
    sourceUrl: primarySourceUrl,
    reviewerDecision: "pending",
  });

  const record: EmailVerificationRecord = {
    email_address: resolvedPrimaryPreview,
    discovery_method: discoveryMethod,
    verification_status: verificationStatus,
    verification_timestamp: nowIso,
    source_url: primarySourceUrl,
    provider_name: externalResult ? `${dnsInfo.mx_provider} · ${externalResult.provider}` : dnsInfo.mx_provider,
    explanation: confidence.rationale,
    reviewer_decision: "pending",
  };

  const report: EmailDiscoveryReport = {
    founder_id: params.founderId,
    founder_name: params.founderName,
    startup_name: params.startupName,
    domain,
    primary_pattern: resolvedPrimaryPattern,
    primary_preview: resolvedPrimaryPreview,
    verification_status: verificationStatus,
    record,
    candidates: resolvedCandidates,
    discovery_method: discoveryMethod,
    sources,
    verification,
    dimensions,
    confidence_score: confidence.score,
    confidence_level: confidence.level,
    confidence_rationale: confidence.rationale,
    recommended_fallback: confidence.fallback,
    verified_at: nowIso,
    is_live_checked: true,
  };

  await setCachedVerification(report);
  return report;
}
