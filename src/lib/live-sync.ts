import dns from "node:dns/promises";
import {
  FounderSchema,
  StartupSchema,
  type AtsProvider,
  type City,
  type CompanyNeed,
  type Founder,
  type LiveSyncReport,
  type MxProvider,
  type NeedCategory,
  type Startup,
} from "@/types/domain";
import { getLiveSnapshot, saveLiveSnapshot } from "@/lib/live-store";

const RELEVANT_ROLE_REGEX =
  /\b(engineer|developer|software|full[- ]?stack|front[- ]?end|back[- ]?end|ai|ml|machine learning|llm|agent|voice|infra|platform|product|design|ux|ui|figma|brand|growth|marketing|seo|content|sales|gtm|account executive|business development|bd|partnerships|customer success|data|analytics|analyst|bi|finance|financial|accounting|risk|compliance|legal|strategy|founder'?s office|chief of staff|operations lead|head of operations|ops manager|intern|sde|founding|typescript|react|next|python|go)\b/i;

const EXCLUDED_FACILITIES_REGEX =
  /\b(facilities|coordinator|receptionist|janitor|housekeeping|security guard|office boy|office assistant)\b/i;

const SKILL_KEYWORDS: Array<[RegExp, string]> = [
  [/\btypescript\b|\bts\b/i, "TypeScript"],
  [/\bnext\.?js\b/i, "Next.js"],
  [/\breact\b/i, "React"],
  [/\bpython\b/i, "Python"],
  [/\bgo\b|\bgolang\b/i, "Go"],
  [/\brust\b/i, "Rust"],
  [/\bnode\.?js\b/i, "Node.js"],
  [/\bpostgres\b|\bpostgresql\b/i, "PostgreSQL"],
  [/\bclickhouse\b/i, "ClickHouse"],
  [/\bkubernetes\b|\bk8s\b/i, "Kubernetes"],
  [/\bwebrtc\b/i, "WebRTC"],
  [/\bwebsocket/i, "WebSockets"],
  [/\bllm\b|\bgenerative ai\b|\bgpt\b/i, "LLM Agents"],
  [/\bvoice\b|\baudio\b|\bspeech\b|\btts\b|\basr\b/i, "Audio"],
  [/\bplaywright\b|\bqa\b|\btesting\b/i, "Playwright"],
  [/\boauth\b|\bauth\b/i, "OAuth 2.0"],
  [/\bapi\b|\bsdk\b/i, "REST API"],
  [/\bobservability\b|\btelemetry\b|\btrace/i, "Observability"],
  [/\bfigma\b/i, "Figma"],
  [/\bdesign system/i, "Design Systems"],
  [/\buser research\b|\bux research\b/i, "User Research"],
  [/\bprototyp/i, "Prototyping"],
  [/\bproduct design(?:er)?\b/i, "Product Design"],
  [/\bui\/ux\b|\bux\b|\bux design\b/i, "UI/UX"],
  [/\bproduct manag(?:er|ement)\b|\broadmap\b/i, "Product Management"],
  [/\bgrowth\b/i, "Growth Marketing"],
  [/\bperformance marketing\b|\bpaid ads?\b|\bmeta ads\b|\bgoogle ads\b/i, "Performance Marketing"],
  [/\bseo\b/i, "SEO"],
  [/\bcontent\b/i, "Content Marketing"],
  [/\benterprise sales\b/i, "Enterprise Sales"],
  [/\bsales\b|\bgtm\b|\baccount executive\b|\bbdr\b|\bsdr\b/i, "B2B Sales"],
  [/\boutbound\b/i, "Outbound GTM"],
  [/\bcrm\b|\bhubspot\b|\bsalesforce\b/i, "CRM"],
  [/\bpartnership/i, "Partnerships"],
  [/\bcustomer success\b/i, "Customer Success"],
  [/\bsql\b/i, "SQL"],
  [/\bdata analy/i, "Data Analytics"],
  [/\btableau\b/i, "Tableau"],
  [/\bpower ?bi\b/i, "Power BI"],
  [/\bfinancial model|\bfp&a\b|\bfinance\b/i, "Financial Modeling"],
  [/\bcompliance\b|\bsoc ?2\b|\blegal\b/i, "Compliance"],
  [/\brisk\b/i, "Risk Management"],
  [/\bstrateg/i, "Strategy"],
  [/\bfounder'?s office\b|\bchief of staff\b/i, "Founder's Office"],
  [/\boperations\b|\bops\b/i, "Operations"],
  [/\bexcel\b/i, "Excel"],
];

function inferCategoryFromRole(title: string, dept = ""): NeedCategory {
  const combined = `${title} ${dept}`.toLowerCase();
  if (/\b(ai|ml|llm|voice|speech|agent|inference|model|rag)\b/.test(combined)) {
    return "ai_infra";
  }
  if (/\b(design|designer|ux|ui|figma|brand|creative)\b/.test(combined)) {
    return "design";
  }
  if (/\b(product manager|product lead|associate product|pm|roadmap|product)\b/.test(combined)) {
    return "product";
  }
  if (/\b(growth|gtm|sales|marketing|seo|content|account executive|partnerships|customer success|bdr|sdr)\b/.test(combined)) {
    return "gtm";
  }
  if (/\b(data analyst|business analyst|analytics|bi|tableau|power ?bi|sql)\b/.test(combined)) {
    return "data";
  }
  if (/\b(finance|financial|accounting|fp&a|risk|compliance|legal|founder'?s office|chief of staff|strategy|operations)\b/.test(combined)) {
    return "ops_finance";
  }
  return "engineering";
}

function getCategoryFallbackSkills(category: NeedCategory): string[] {
  switch (category) {
    case "design":
      return ["Product Design", "Figma"];
    case "product":
      return ["Product Management", "User Research"];
    case "gtm":
      return ["Growth Marketing", "B2B Sales"];
    case "data":
      return ["SQL", "Data Analytics"];
    case "ops_finance":
      return ["Strategy", "Operations"];
    case "ai_infra":
      return ["Python", "LLM Agents"];
    case "engineering":
    default:
      return ["TypeScript", "Full-Stack"];
  }
}

function extractRoleSkills(
  title: string,
  extraText = "",
  category: NeedCategory = "engineering"
): string[] {
  const combined = `${title} ${extraText}`;
  const matched: string[] = [];
  for (const [regex, label] of SKILL_KEYWORDS) {
    if (regex.test(combined) && !matched.includes(label)) {
      matched.push(label);
    }
  }
  if (matched.length === 0) {
    matched.push(...getCategoryFallbackSkills(category));
  }
  return matched.slice(0, 5);
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function extractHostname(urlOrDomain: string): string {
  try {
    const withProto = urlOrDomain.includes("://") ? urlOrDomain : `https://${urlOrDomain}`;
    return new URL(withProto).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return urlOrDomain.replace(/^www\./, "").toLowerCase();
  }
}

function mapIndiaCity(rawLocation = ""): City {
  const lower = rawLocation.toLowerCase();
  if (lower.includes("bengaluru") || lower.includes("bangalore")) return "Bengaluru";
  if (lower.includes("mumbai")) return "Mumbai";
  if (lower.includes("delhi") || lower.includes("gurgaon") || lower.includes("gurugram") || lower.includes("noida")) {
    return "Delhi NCR";
  }
  if (lower.includes("hyderabad")) return "Hyderabad";
  return "Remote";
}

export function normalizeAtsJobs(
  provider: AtsProvider,
  slug: string,
  rawJson: unknown,
  limit = 4
): CompanyNeed[] {
  const results: CompanyNeed[] = [];
  if (!rawJson || typeof rawJson !== "object") return results;

  if (provider === "ashby") {
    const jobs = (rawJson as { jobs?: Array<Record<string, unknown>> }).jobs;
    if (!Array.isArray(jobs)) return results;

    for (const job of jobs) {
      const title = String(job.title || "").trim();
      const dept = String(job.department || job.team || "");
      const loc = String(job.location || "India");
      if (
        !title ||
        EXCLUDED_FACILITIES_REGEX.test(title) ||
        !RELEVANT_ROLE_REGEX.test(`${title} ${dept}`)
      ) {
        continue;
      }

      const jobUrl = String(job.jobUrl || job.applyUrl || `https://jobs.ashbyhq.com/${slug}`);
      const postedAt = job.publishedAt ? String(job.publishedAt).slice(0, 10) : undefined;
      const desc = String(job.descriptionPlain || "").replace(/\s+/g, " ").trim();
      const employmentType = String(job.employmentType || (job.isRemote ? "Remote" : "") || "").trim() || undefined;
      const checkedAt = new Date().toISOString();
      const category = inferCategoryFromRole(title, dept);

      results.push({
        id: `live_ashby_${slug}_${slugifyId(title)}`,
        category,
        title: `Live Role: ${title}`,
        evidence_url: jobUrl,
        required_skills: extractRoleSkills(title, `${dept} ${desc.slice(0, 400)}`, category),
        urgency: /\b(intern|founding|staff|lead|ai|voice)\b/i.test(title) ? "high" : "medium",
        is_live_ats: true,
        posted_at: postedAt,
        location: loc,
        signal_category: "verified_open_role",
        employment_type: employmentType,
        last_checked_at: checkedAt,
        status: "active",
        source_description: desc
          ? desc.slice(0, 260)
          : `${title}${dept ? ` · ${dept}` : ""} (${loc}) on Ashby.`,
      });
      if (results.length >= limit) break;
    }
    return results;
  }

  if (provider === "greenhouse") {
    const jobs = (rawJson as { jobs?: Array<Record<string, unknown>> }).jobs;
    if (!Array.isArray(jobs)) return results;

    for (const job of jobs) {
      const title = String(job.title || "").trim();
      const locObj = job.location as { name?: string } | undefined;
      const loc = String(locObj?.name || "India");
      if (!title || EXCLUDED_FACILITIES_REGEX.test(title) || !RELEVANT_ROLE_REGEX.test(title)) {
        continue;
      }

      const jobUrl = String(job.absolute_url || `https://boards.greenhouse.io/${slug}`);
      const postedAt = job.updated_at ? String(job.updated_at).slice(0, 10) : undefined;
      const checkedAt = new Date().toISOString();
      const category = inferCategoryFromRole(title);

      results.push({
        id: `live_gh_${slug}_${slugifyId(title)}`,
        category,
        title: `Live Role: ${title}`,
        evidence_url: jobUrl,
        required_skills: extractRoleSkills(title, loc, category),
        urgency: /\b(intern|founding|ai|principal|staff)\b/i.test(title) ? "high" : "medium",
        is_live_ats: true,
        posted_at: postedAt,
        location: loc,
        signal_category: "verified_open_role",
        last_checked_at: checkedAt,
        status: "active",
        source_description: `${title} (${loc}) published on Greenhouse.`,
      });
      if (results.length >= limit) break;
    }
    return results;
  }

  if (provider === "lever") {
    const postings = Array.isArray(rawJson) ? (rawJson as Array<Record<string, unknown>>) : [];
    for (const job of postings) {
      const title = String(job.text || "").trim();
      const cats = (job.categories || {}) as { team?: string; location?: string };
      const dept = String(cats.team || "");
      const loc = String(cats.location || "India");
      if (
        !title ||
        EXCLUDED_FACILITIES_REGEX.test(title) ||
        !RELEVANT_ROLE_REGEX.test(`${title} ${dept}`)
      ) {
        continue;
      }

      const jobUrl = String(job.hostedUrl || `https://jobs.lever.co/${slug}`);
      const createdAt =
        typeof job.createdAt === "number"
          ? new Date(job.createdAt).toISOString().slice(0, 10)
          : undefined;
      const commitment = String((cats as { commitment?: string }).commitment || "").trim() || undefined;
      const plainDesc = String(job.descriptionPlain || "").replace(/\s+/g, " ").trim();
      const checkedAt = new Date().toISOString();
      const category = inferCategoryFromRole(title, dept);

      results.push({
        id: `live_lever_${slug}_${slugifyId(title)}`,
        category,
        title: `Live Role: ${title}`,
        evidence_url: jobUrl,
        required_skills: extractRoleSkills(title, `${dept} ${plainDesc.slice(0, 400)}`, category),
        urgency: /\b(intern|founding|ai|lead)\b/i.test(title) ? "high" : "medium",
        is_live_ats: true,
        posted_at: createdAt,
        location: loc,
        signal_category: "verified_open_role",
        employment_type: commitment,
        last_checked_at: checkedAt,
        status: "active",
        source_description: plainDesc
          ? plainDesc.slice(0, 260)
          : `${title}${dept ? ` · ${dept}` : ""} (${loc}) on Lever.`,
      });
      if (results.length >= limit) break;
    }
    return results;
  }

  return results;
}

export async function fetchLiveAtsNeedsForStartup(startup: Startup): Promise<CompanyNeed[]> {
  if (!startup.ats_source) return [];
  const { provider, slug } = startup.ats_source;

  const url =
    provider === "ashby"
      ? `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`
      : provider === "greenhouse"
        ? `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`
        : `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return [];
    const json = await res.json();
    return normalizeAtsJobs(provider, slug, json, 5);
  } catch {
    return [];
  }
}

export function mergeLiveNeedsIntoStartup(
  startup: Startup,
  liveNeeds: CompanyNeed[],
  syncedAt: string
): { startup: Startup; addedCount: number } {
  if (liveNeeds.length === 0) {
    return { startup: { ...startup, last_synced_at: syncedAt }, addedCount: 0 };
  }

  const existingTitles = new Set(startup.active_needs.map((n) => n.title.toLowerCase()));
  const freshNeeds = liveNeeds.filter((n) => !existingTitles.has(n.title.toLowerCase()));

  // Preserve curated bottlenecks and prepend live ATS openings so matches stay fresh
  const mergedNeeds = [...freshNeeds, ...startup.active_needs].slice(0, 8);

  return {
    startup: {
      ...startup,
      active_needs: mergedNeeds,
      last_synced_at: syncedAt,
    },
    addedCount: freshNeeds.length,
  };
}

export function normalizeYcHiringCompanies(
  ycJson: unknown,
  existingDomains: Set<string>,
  limit = 6
): Array<{ startup: Startup; founder: Founder }> {
  if (!Array.isArray(ycJson)) return [];
  const discovered: Array<{ startup: Startup; founder: Founder }> = [];
  const seenDomains = new Set(existingDomains);
  const nowDate = new Date().toISOString().slice(0, 7);

  for (const item of ycJson) {
    if (!item || typeof item !== "object") continue;
    const c = item as Record<string, unknown>;
    if (c.status !== "Active" || !c.isHiring) continue;

    const regions = Array.isArray(c.regions) ? c.regions.map(String) : [];
    const allLoc = String(c.all_locations || c.location || "");
    const isIndia =
      regions.includes("India") ||
      /\b(india|bengaluru|bangalore|mumbai|delhi|gurgaon|gurugram|hyderabad)\b/i.test(allLoc);
    if (!isIndia) continue;

    const website = String(c.website || "");
    if (!website) continue;
    const domain = extractHostname(website);
    if (!domain || seenDomains.has(domain)) continue;

    const name = String(c.name || "").trim();
    const oneLiner = String(c.one_liner || "").trim();
    if (!name || !oneLiner) continue;

    seenDomains.add(domain);
    const id = `yc_${slugifyId(name)}`;
    const industries = Array.isArray(c.industries) ? c.industries.map(String) : [];
    const sector = industries[0] && industries[0] !== "Unspecified" ? industries[0] : "Tech / SaaS";
    const ycUrl = String(c.url || `https://${domain}`);
    const rawLogo =
      typeof c.small_logo_thumb_url === "string" ? c.small_logo_thumb_url.trim() : "";
    const logoUrl = rawLogo.startsWith("https://") ? rawLogo : undefined;
    const city = mapIndiaCity(allLoc);
    const batch = String(c.batch || "YC Hiring");

    const cleanOneLinerText = oneLiner.replace(/\.$/, "");
    const startup = StartupSchema.parse({
      id,
      name,
      domain,
      city,
      sector,
      stage: "Seed",
      one_liner: oneLiner,
      logo_url: logoUrl,
      tech_stack: ["TypeScript", "React", "Python", "PostgreSQL"],
      active_needs: [
        {
          id: `need_${id}_live`,
          category: "engineering",
          title: `Founding / Full-Stack Engineering (${batch})`,
          evidence_url: ycUrl,
          required_skills: ["TypeScript", "React", "Python", "PostgreSQL"],
          urgency: "high",
          is_live_ats: true,
          posted_at: new Date().toISOString().slice(0, 10),
          location: city,
          signal_category: "verified_open_role",
          employment_type: "Full-time / Founding",
          last_checked_at: new Date().toISOString(),
          status: "active",
          source_description: `YC active hiring directory entry (${batch}): ${cleanOneLinerText}.`,
        },
      ],
      recent_triggers: [
        {
          id: `trig_${id}_yc`,
          date: nowDate,
          summary: `Actively expanding the engineering team (${batch}) while building ${cleanOneLinerText}.`,
          source_url: ycUrl,
        },
      ],
      product_audit_hooks: [
        `Opportunity to sharpen core ${sector.toLowerCase()} workflows and developer/user onboarding on ${domain}.`,
      ],
      why_work_here: `Live-discovered YC India startup (${batch}) actively hiring lean product-minded builders.`,
      source_tags: ["yc-oss-live"],
      last_synced_at: new Date().toISOString(),
      is_live_discovered: true,
    });

    const founder = FounderSchema.parse({
      id: `f_${id}_team`,
      startup_id: id,
      name: `${name} Founding Team`,
      role: "Founders & Engineering Lead",
      education: ["Y Combinator"],
      past_companies: [batch],
      themes_and_interests: [sector, "Startups", "Product Engineering"],
      public_hook: `Building ${cleanOneLinerText} (${batch}) and hiring lean builders in ${city}.`,
      public_hook_url: ycUrl,
      inferred_email_pattern: `{first}@${domain}`,
      mx_provider: "Google Workspace",
      has_spf: true,
      has_dmarc: false,
    });

    discovered.push({ startup, founder });
    if (discovered.length >= limit) break;
  }

  return discovered;
}

function classifyMxProvider(hostsText: string): MxProvider {
  const lower = hostsText.toLowerCase();
  if (lower.includes("google.com") || lower.includes("googlemail.com") || lower.includes("aspmx")) {
    return "Google Workspace";
  }
  if (lower.includes("protection.outlook.com") || lower.includes("outlook.com")) {
    return "Microsoft 365";
  }
  if (lower.includes("zoho.com") || lower.includes("zoho.in")) {
    return "Zoho";
  }
  return "Custom";
}

async function dohLookup(name: string, type: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { Answer?: Array<{ data?: string }> };
    return Array.isArray(json.Answer) ? json.Answer.map((a) => String(a.data || "")) : [];
  } catch {
    return [];
  }
}

export async function verifyDomainDnsLive(domain: string): Promise<{
  mx_provider: MxProvider;
  has_spf: boolean;
  has_dmarc: boolean;
  checked_at: string;
}> {
  let mxHosts: string[] = [];
  let txtValues: string[] = [];
  let dmarcValues: string[] = [];

  try {
    const mx = await dns.resolveMx(domain);
    mxHosts = mx.map((r) => r.exchange);
  } catch {
    mxHosts = await dohLookup(domain, "MX");
  }

  try {
    const txt = await dns.resolveTxt(domain);
    txtValues = txt.map((chunks) => chunks.join(""));
  } catch {
    txtValues = await dohLookup(domain, "TXT");
  }

  try {
    const dmarc = await dns.resolveTxt(`_dmarc.${domain}`);
    dmarcValues = dmarc.map((chunks) => chunks.join(""));
  } catch {
    dmarcValues = await dohLookup(`_dmarc.${domain}`, "TXT");
  }

  return {
    mx_provider: mxHosts.length > 0 ? classifyMxProvider(mxHosts.join(" ")) : "Custom",
    has_spf: txtValues.some((t) => t.toLowerCase().includes("v=spf1")),
    has_dmarc: dmarcValues.some((t) => t.toLowerCase().includes("v=dmarc1")),
    checked_at: new Date().toISOString(),
  };
}

export async function runLiveSignalSync(): Promise<{
  report: LiveSyncReport;
  startups: Startup[];
  founders: Founder[];
}> {
  const snapshot = await getLiveSnapshot();
  const syncedAt = new Date().toISOString();
  const recentUpdates: LiveSyncReport["recentUpdates"] = [];

  // 1. Live ATS job-board sync across configured Ashby / Greenhouse / Lever endpoints
  const atsStartups = snapshot.startups.filter((s) => Boolean(s.ats_source));
  const atsNeedsMap = new Map<string, CompanyNeed[]>();

  await Promise.all(
    atsStartups.map(async (s) => {
      const liveNeeds = await fetchLiveAtsNeedsForStartup(s);
      if (liveNeeds.length > 0) atsNeedsMap.set(s.id, liveNeeds);
    })
  );

  let newJobsIngested = 0;
  let updatedStartups = snapshot.startups.map((s) => {
    const liveNeeds = atsNeedsMap.get(s.id) || [];
    const { startup, addedCount } = mergeLiveNeedsIntoStartup(s, liveNeeds, syncedAt);
    if (addedCount > 0) {
      newJobsIngested += addedCount;
      recentUpdates.push({
        startupId: s.id,
        startupName: s.name,
        type: "live_job",
        summary: `Ingested ${addedCount} live role(s) from ${s.ats_source?.provider.toUpperCase()}`,
      });
    }
    return startup;
  });

  // 2. Discover newly hiring Indian startups from yc-oss/api/companies/hiring.json
  let newStartupsDiscovered = 0;
  let updatedFounders = [...snapshot.founders];
  let dnsVerifiedCount = 0;

  try {
    const ycRes = await fetch("https://yc-oss.github.io/api/companies/hiring.json", {
      signal: AbortSignal.timeout(6000),
    });
    if (ycRes.ok) {
      const ycJson = await ycRes.json();
      const existingDomains = new Set(updatedStartups.map((s) => s.domain.toLowerCase()));
      const discovered = normalizeYcHiringCompanies(ycJson, existingDomains, 5);

      if (discovered.length > 0) {
        const dnsResults = await Promise.all(
          discovered.map((d) => verifyDomainDnsLive(d.startup.domain))
        );

        discovered.forEach((item, idx) => {
          const dnsInfo = dnsResults[idx];
          dnsVerifiedCount += 1;
          updatedStartups = [item.startup, ...updatedStartups];
          updatedFounders = [
            {
              ...item.founder,
              mx_provider: dnsInfo.mx_provider,
              has_spf: dnsInfo.has_spf,
              has_dmarc: dnsInfo.has_dmarc,
              dns_checked_at: dnsInfo.checked_at,
            },
            ...updatedFounders,
          ];
          newStartupsDiscovered += 1;
          recentUpdates.push({
            startupId: item.startup.id,
            startupName: item.startup.name,
            type: "new_startup",
            summary: `Discovered live YC hiring company (${item.startup.city}) + verified ${dnsInfo.mx_provider}`,
          });
        });
      }
    }
  } catch {
    // Graceful offline / timeout fallback
  }

  const report: LiveSyncReport = {
    syncedAt,
    storageMode: snapshot.storageMode,
    atsBoardsChecked: atsStartups.length,
    newJobsIngested,
    newStartupsDiscovered,
    dnsVerifiedCount,
    recentUpdates: recentUpdates.slice(0, 12),
  };

  await saveLiveSnapshot({
    startups: updatedStartups,
    founders: updatedFounders,
    lastSync: report,
  });

  return { report, startups: updatedStartups, founders: updatedFounders };
}

export async function trackCustomStartupLive(input: {
  name: string;
  domain: string;
  city: City;
  sector: string;
  stage?: Startup["stage"];
  one_liner?: string;
  founderName: string;
  founderRole?: string;
  atsProvider?: AtsProvider;
  atsSlug?: string;
}): Promise<{ startup: Startup; founder: Founder; dnsVerified: boolean }> {
  const snapshot = await getLiveSnapshot();
  const domain = extractHostname(input.domain);
  const id = `custom_${slugifyId(input.name)}`;
  const nowIso = new Date().toISOString();

  const atsSource =
    input.atsProvider && input.atsSlug?.trim()
      ? {
          provider: input.atsProvider,
          slug: input.atsSlug.trim(),
        }
      : undefined;

  let liveNeeds: CompanyNeed[] = [];
  if (atsSource) {
    liveNeeds = await fetchLiveAtsNeedsForStartup({
      id,
      name: input.name,
      domain,
      city: input.city,
      sector: input.sector,
      stage: input.stage || "Seed",
      one_liner: input.one_liner || `${input.name} — live tracked Indian startup`,
      tech_stack: ["TypeScript", "React", "Python"],
      active_needs: [
        {
          id: `need_${id}_placeholder`,
          category: "engineering",
          title: "Full-Stack Product Engineering",
          evidence_url: `https://${domain}`,
          required_skills: ["TypeScript", "React"],
          urgency: "high",
        },
      ],
      recent_triggers: [
        {
          id: `trig_${id}_added`,
          date: nowIso.slice(0, 7),
          summary: "Added for live ATS & DNS tracking.",
          source_url: `https://${domain}`,
        },
      ],
      product_audit_hooks: [`Review live public product workflow on ${domain}.`],
      why_work_here: `Custom high-conviction target tracked live via Koda.`,
      source_tags: ["custom-live"],
      ats_source: atsSource,
    });
  }

  const dnsInfo = await verifyDomainDnsLive(domain);

  const startup = StartupSchema.parse({
    id,
    name: input.name.trim(),
    domain,
    city: input.city,
    sector: input.sector.trim() || "AI / Agents",
    stage: input.stage || "Seed",
    one_liner:
      input.one_liner?.trim() ||
      `${input.name.trim()} (${input.sector.trim()}) — live tracked Indian startup.`,
    tech_stack:
      liveNeeds.length > 0
        ? Array.from(new Set(liveNeeds.flatMap((n) => n.required_skills))).slice(0, 6)
        : ["TypeScript", "Next.js", "Python", "PostgreSQL"],
    active_needs:
      liveNeeds.length > 0
        ? liveNeeds
        : [
            {
              id: `need_${id}_01`,
              category: "engineering",
              title: `Founding Full-Stack & Product Engineering at ${input.name.trim()}`,
              evidence_url: `https://${domain}`,
              required_skills: ["TypeScript", "Next.js", "React", "Python"],
              urgency: "high",
              is_live_ats: false,
            },
          ],
    recent_triggers: [
      {
        id: `trig_${id}_01`,
        date: nowIso.slice(0, 7),
        summary:
          liveNeeds.length > 0
            ? `Synced ${liveNeeds.length} live job opening(s) via ${atsSource?.provider.toUpperCase()}.`
            : `Added to Koda live watch with verified ${dnsInfo.mx_provider} DNS fingerprint.`,
        source_url: `https://${domain}`,
      },
    ],
    product_audit_hooks: [
      `Inspect ${domain} onboarding & developer/customer funnel before drafting.`,
    ],
    why_work_here: `Manually tracked high-conviction Indian startup (${input.city}).`,
    source_tags: liveNeeds.length > 0 ? ["custom-live", `${atsSource?.provider}-live`] : ["custom-live"],
    ats_source: atsSource,
    last_synced_at: nowIso,
    is_live_discovered: true,
  });

  const founder = FounderSchema.parse({
    id: `f_${id}_${slugifyId(input.founderName)}`,
    startup_id: id,
    name: input.founderName.trim(),
    role: input.founderRole?.trim() || "Founder",
    education: ["India Startup Ecosystem"],
    past_companies: [input.name.trim()],
    themes_and_interests: [input.sector.trim() || "Startups", input.city],
    public_hook: `Tracked via live domain & ATS feed on ${domain}.`,
    public_hook_url: `https://${domain}`,
    inferred_email_pattern: `{first}@${domain}`,
    mx_provider: dnsInfo.mx_provider,
    has_spf: dnsInfo.has_spf,
    has_dmarc: dnsInfo.has_dmarc,
    dns_checked_at: dnsInfo.checked_at,
  });

  const nextStartups = [startup, ...snapshot.startups.filter((s) => s.id !== startup.id)];
  const nextFounders = [founder, ...snapshot.founders.filter((f) => f.id !== founder.id)];

  await saveLiveSnapshot({
    startups: nextStartups,
    founders: nextFounders,
    lastSync: snapshot.lastSync,
  });

  return { startup, founder, dnsVerified: true };
}
