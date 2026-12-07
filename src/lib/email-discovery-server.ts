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
const SMTP_TIMEOUT_MS = 2200;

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

/**
 * Optional SMTP RCPT TO verification gated strictly behind ENABLE_SMTP_PROBE=true.
 * Any blocked TCP 25, timeout, or catch-all ambiguity returns UNKNOWN (never INVALID).
 */
async function probeSmtpIfEnabled(
  mxHost: string | undefined,
  targetEmail: string,
  domain: string
): Promise<{ status: SmtpProbeStatus; catchAllDetected: boolean; note: string }> {
  if (process.env.ENABLE_SMTP_PROBE !== "true") {
    return {
      status: "skipped_flag_off",
      catchAllDetected: false,
      note: "Optional SMTP probe flag (ENABLE_SMTP_PROBE) is off. MX presence alone never confirms mailbox existence.",
    };
  }
  if (!mxHost) {
    return {
      status: "timeout",
      catchAllDetected: false,
      note: "No MX host available to probe; status recorded as inconclusive.",
    };
  }

  const runRcpt = (rcpt: string): Promise<number | null> =>
    new Promise((resolve) => {
      const socket = net.createConnection({ host: mxHost, port: 25 });
      let step = 0;
      let resolved = false;
      const done = (code: number | null) => {
        if (resolved) return;
        resolved = true;
        socket.destroy();
        resolve(code);
      };
      socket.setTimeout(SMTP_TIMEOUT_MS, () => done(null));
      socket.on("error", () => done(null));
      socket.on("data", (chunk) => {
        const line = chunk.toString("utf8");
        const code = parseInt(line.slice(0, 3), 10);
        if (step === 0 && code === 220) {
          step = 1;
          socket.write(`EHLO verifier.koda.local\r\n`);
        } else if (step === 1 && code === 250) {
          step = 2;
          socket.write(`MAIL FROM:<check@koda.local>\r\n`);
        } else if (step === 2 && code === 250) {
          step = 3;
          socket.write(`RCPT TO:<${rcpt}>\r\n`);
        } else if (step === 3) {
          socket.write(`QUIT\r\n`);
          done(Number.isFinite(code) ? code : null);
        } else if (code >= 400) {
          done(code);
        }
      });
    });

  const targetCode = await runRcpt(targetEmail);
  if (targetCode === null) {
    return {
      status: "port_25_restricted",
      catchAllDetected: false,
      note: "TCP Port 25 timed out or blocked by host/ISP. Marked UNKNOWN—never treated as INVALID.",
    };
  }
  if (targetCode >= 550 && targetCode < 560) {
    return {
      status: "rejected_550",
      catchAllDetected: false,
      note: `MX returned ${targetCode} rejection during RCPT TO probe.`,
    };
  }
  if (targetCode >= 250 && targetCode < 260) {
    const canaryCode = await runRcpt(`canary-nonexistent-${Date.now().toString(36)}@${domain}`);
    if (canaryCode && canaryCode >= 250 && canaryCode < 260) {
      return {
        status: "catch_all_detected",
        catchAllDetected: true,
        note: "Catch-all domain accepted a nonexistent canary address; mailbox cannot be confirmed via SMTP.",
      };
    }
    return {
      status: "accepted_non_proof",
      catchAllDetected: false,
      note: "SMTP RCPT TO returned 250 (and rejected random canary), though inbox delivery is still not guaranteed.",
    };
  }

  return {
    status: "timeout",
    catchAllDetected: false,
    note: `SMTP probe returned inconclusive code ${targetCode}.`,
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

  const primaryPreview = webScan.directEmail || primary.address_preview;

  if (!params.forceRefresh) {
    const cached = await getCachedVerification(domain, primaryPreview);
    if (cached && cached.founder_id === params.founderId) {
      return cached;
    }
  }

  const smtpProbe = await probeSmtpIfEnabled(
    dnsInfo.mx_records[0],
    primaryPreview,
    domain
  );

  // Tier 2: Optional external mailbox verification provider (bypasses blocked Port 25 & catch-alls)
  const canInvokeExternalVerifier =
    discoveryMethod !== "public_page_direct" &&
    validateEmailSyntax(primaryPreview) &&
    !isDisposableDomain(domain) &&
    dnsInfo.domain_has_mx;

  const externalResult = canInvokeExternalVerifier
    ? await verifyEmailWithExternalProvider(primaryPreview)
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
      : externalResult?.verdict === "verified"
        ? "low"
        : dnsInfo.mx_provider === "Google Workspace" || dnsInfo.mx_provider === "Microsoft 365"
          ? "medium"
          : dnsInfo.domain_has_mx
            ? "medium"
            : "high";

  const verification: EmailVerificationChecks = {
    syntax_valid: validateEmailSyntax(primaryPreview),
    is_disposable: isDisposableDomain(domain),
    is_role_address: isRoleAddress(primaryPreview),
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
    email_address: primaryPreview,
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
    primary_pattern: primary.pattern,
    primary_preview: primaryPreview,
    verification_status: verificationStatus,
    record,
    candidates,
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
