/**
 * Shared Supabase PostgREST server configuration helper.
 * Supports both modern opaque secret keys (`SUPABASE_SECRET_KEY=sb_secret_...`)
 * and legacy JWT keys (`SUPABASE_SERVICE_ROLE_KEY=eyJ...`).
 */

export interface SupabaseServerConfig {
  url: string;
  key: string;
}

export function getSupabaseServerConfig(): SupabaseServerConfig | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function buildSupabaseServerHeaders(
  key: string,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
  };

  // Legacy service_role JWTs require Authorization: Bearer <jwt>;
  // opaque sb_secret_* keys authenticate via apikey and must not be sent as JWT Bearer tokens.
  if (!key.startsWith("sb_")) {
    headers.Authorization = `Bearer ${key}`;
  }

  return extra ? { ...headers, ...extra } : headers;
}
