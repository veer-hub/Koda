import { buildSupabaseServerHeaders, getSupabaseServerConfig } from "@/lib/supabase-rest";
import type { EmailDiscoveryReport } from "@/types/domain";

export const VERIFICATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_MEMORY_CACHE = 500;

interface CachedEntry {
  report: EmailDiscoveryReport;
  expiresAtMs: number;
}

const memoryCache = new Map<string, CachedEntry>();

export function buildVerificationCacheKey(domain: string, emailAddress: string): string {
  return `${domain.trim().toLowerCase()}::${emailAddress.trim().toLowerCase()}`;
}

export async function getCachedVerification(
  domain: string,
  emailAddress: string,
  nowMs = Date.now()
): Promise<EmailDiscoveryReport | null> {
  const key = buildVerificationCacheKey(domain, emailAddress);
  const local = memoryCache.get(key);
  if (local) {
    if (local.expiresAtMs > nowMs) {
      return local.report;
    }
    memoryCache.delete(key);
  }

  const sb = getSupabaseServerConfig();
  if (!sb) return null;

  try {
    const res = await fetch(
      `${sb.url}/rest/v1/koda_email_verifications?cache_key=eq.${encodeURIComponent(key)}&select=payload,expires_at&limit=1`,
      {
        headers: buildSupabaseServerHeaders(sb.key),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      payload?: EmailDiscoveryReport;
      expires_at?: string;
    }>;
    const row = rows[0];
    if (!row?.payload || !row.expires_at) return null;
    const expMs = new Date(row.expires_at).getTime();
    if (!Number.isFinite(expMs) || expMs <= nowMs) return null;

    memoryCache.set(key, { report: row.payload, expiresAtMs: expMs });
    return row.payload;
  } catch {
    return null;
  }
}

export async function setCachedVerification(
  report: EmailDiscoveryReport,
  nowMs = Date.now(),
  ttlMs = VERIFICATION_TTL_MS
): Promise<void> {
  const email = report.record?.email_address || report.primary_preview;
  if (!email) return;

  const key = buildVerificationCacheKey(report.domain, email);
  const expiresAtMs = nowMs + ttlMs;

  if (memoryCache.size >= MAX_MEMORY_CACHE) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { report, expiresAtMs });

  const sb = getSupabaseServerConfig();
  if (!sb) return;

  try {
    await fetch(`${sb.url}/rest/v1/koda_email_verifications`, {
      method: "POST",
      headers: buildSupabaseServerHeaders(sb.key, {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      }),
      body: JSON.stringify({
        cache_key: key,
        domain: report.domain.toLowerCase(),
        email_address: email.toLowerCase(),
        payload: report,
        verified_at: new Date(nowMs).toISOString(),
        expires_at: new Date(expiresAtMs).toISOString(),
      }),
    });
  } catch {
    // Non-fatal cache write failure
  }
}

export function clearVerificationMemoryCacheForTest(): void {
  memoryCache.clear();
}
