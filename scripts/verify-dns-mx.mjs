#!/usr/bin/env node
/**
 * Read-only Tier-2 DNS MX / SPF / DMARC Verifier
 * Zero SMTP traffic. Zero emails sent. Zero API keys required.
 *
 * Usage:
 *   node scripts/verify-dns-mx.mjs            # Dry-run table output
 *   node scripts/verify-dns-mx.mjs --update   # Updates src/data/founders.json live DNS flags
 */

import dns from "node:dns/promises";
import fs from "node:fs/promises";
import path from "node:path";

const STARTUPS_PATH = path.resolve(process.cwd(), "src/data/startups.json");
const FOUNDERS_PATH = path.resolve(process.cwd(), "src/data/founders.json");
const SHOULD_UPDATE = process.argv.includes("--update");

function classifyMxProvider(mxRecords) {
  const hosts = mxRecords.map((r) => String(r.exchange || r.data || "").toLowerCase()).join(" ");
  if (hosts.includes("google.com") || hosts.includes("googlemail.com") || hosts.includes("aspmx")) {
    return "Google Workspace";
  }
  if (hosts.includes("protection.outlook.com") || hosts.includes("outlook.com")) {
    return "Microsoft 365";
  }
  if (hosts.includes("zoho.com") || hosts.includes("zoho.in")) {
    return "Zoho";
  }
  return "Custom";
}

async function dohQuery(name, type) {
  try {
    const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json.Answer) ? json.Answer : [];
  } catch {
    return [];
  }
}

async function inspectDomain(domain) {
  let mxRecords = [];
  let txtRecords = [];
  let dmarcRecords = [];

  try {
    mxRecords = await dns.resolveMx(domain);
  } catch {
    const dohMx = await dohQuery(domain, "MX");
    mxRecords = dohMx.map((a) => ({ exchange: String(a.data || "").split(" ").pop() || "" }));
  }

  try {
    const txt = await dns.resolveTxt(domain);
    txtRecords = txt.map((chunks) => chunks.join(""));
  } catch {
    const dohTxt = await dohQuery(domain, "TXT");
    txtRecords = dohTxt.map((a) => String(a.data || "").replace(/^"|"$/g, ""));
  }

  try {
    const dmarc = await dns.resolveTxt(`_dmarc.${domain}`);
    dmarcRecords = dmarc.map((chunks) => chunks.join(""));
  } catch {
    const dohDmarc = await dohQuery(`_dmarc.${domain}`, "TXT");
    dmarcRecords = dohDmarc.map((a) => String(a.data || "").replace(/^"|"$/g, ""));
  }

  const mx_provider = mxRecords.length > 0 ? classifyMxProvider(mxRecords) : "Custom";
  const has_spf = txtRecords.some((t) => t.toLowerCase().includes("v=spf1"));
  const has_dmarc = dmarcRecords.some((t) => t.toLowerCase().includes("v=dmarc1"));
  const primary_mx = mxRecords[0]?.exchange || "unresolved";

  return { domain, mx_provider, has_spf, has_dmarc, primary_mx, mx_count: mxRecords.length };
}

async function main() {
  const startups = JSON.parse(await fs.readFile(STARTUPS_PATH, "utf8"));
  const uniqueDomains = [...new Set(startups.map((s) => s.domain))];

  console.log(`Inspecting ${uniqueDomains.length} Indian startup domains (read-only DNS MX/SPF/DMARC)...\n`);

  const resultsByDomain = new Map();
  for (let i = 0; i < uniqueDomains.length; i += 8) {
    const batch = uniqueDomains.slice(i, i + 8);
    const batchResults = await Promise.all(batch.map((d) => inspectDomain(d)));
    for (const r of batchResults) resultsByDomain.set(r.domain, r);
  }

  console.table(
    Array.from(resultsByDomain.values()).map((r) => ({
      Domain: r.domain,
      Provider: r.mx_provider,
      SPF: r.has_spf ? "Yes" : "No",
      DMARC: r.has_dmarc ? "Yes" : "No",
      PrimaryMX: r.primary_mx,
    }))
  );

  if (SHOULD_UPDATE) {
    const founders = JSON.parse(await fs.readFile(FOUNDERS_PATH, "utf8"));
    const domainByStartupId = new Map(startups.map((s) => [s.id, s.domain]));
    const nowIso = new Date().toISOString();

    const updated = founders.map((f) => {
      const domain = domainByStartupId.get(f.startup_id);
      const dnsInfo = domain ? resultsByDomain.get(domain) : null;
      if (!dnsInfo || dnsInfo.mx_count === 0) return f;
      return {
        ...f,
        mx_provider: dnsInfo.mx_provider,
        has_spf: dnsInfo.has_spf,
        has_dmarc: dnsInfo.has_dmarc,
        dns_checked_at: nowIso,
      };
    });

    await fs.writeFile(FOUNDERS_PATH, JSON.stringify(updated, null, 2) + "\n", "utf8");
    console.log(`\nUpdated ${updated.length} founder records in src/data/founders.json with live DNS signals.`);
  }
}

main().catch((err) => {
  console.error("DNS verification failed:", err);
  process.exit(1);
});
