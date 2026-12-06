export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, private, max-age=0",
  Pragma: "no-cache",
} as const;

const PUBLIC_FQDN_RE =
  /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

const IPV4_LITERAL_RE =
  /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

const RESERVED_HOST_SUFFIXES = [
  "localhost",
  ".localhost",
  ".local",
  ".internal",
  ".invalid",
  ".test",
  ".home.arpa",
  ".lan",
];

function isIpLiteral(host: string): boolean {
  const clean = host.trim().replace(/^\[|\]$/g, "");
  if (IPV4_LITERAL_RE.test(clean)) return true;
  if (clean.includes(":") && /^[0-9a-f:.]+$/i.test(clean)) return true;
  return false;
}

// GUARD ssrf-domain-guard (S11)
export function validatePublicHostname(
  raw: string
): { ok: true; hostname: string } | { ok: false; error: string } {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { ok: false, error: "Domain cannot be empty." };
  }
  if (/[:/?#@\s\\]/.test(trimmed)) {
    return {
      ok: false,
      error: "Provide a bare public domain hostname (no scheme, port, path, or credentials).",
    };
  }
  const normalized = trimmed.replace(/^www\./, "");
  if (isIpLiteral(normalized) || isIpLiteral(trimmed)) {
    return { ok: false, error: "Raw IP addresses are not permitted." };
  }
  if (
    RESERVED_HOST_SUFFIXES.some(
      (suffix) => normalized === suffix || normalized.endsWith(suffix)
    )
  ) {
    return { ok: false, error: "Internal, loopback, or reserved domain names are blocked." };
  }
  if (!PUBLIC_FQDN_RE.test(normalized)) {
    return { ok: false, error: "Domain does not match a valid public hostname format." };
  }
  return { ok: true, hostname: normalized };
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map(Number);
  return ((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3];
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

export function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (IPV4_LITERAL_RE.test(clean)) {
    return (
      inCidr4(clean, "0.0.0.0", 8) ||
      inCidr4(clean, "10.0.0.0", 8) ||
      inCidr4(clean, "100.64.0.0", 10) ||
      inCidr4(clean, "127.0.0.0", 8) ||
      inCidr4(clean, "169.254.0.0", 16) ||
      inCidr4(clean, "172.16.0.0", 12) ||
      inCidr4(clean, "192.0.0.0", 24) ||
      inCidr4(clean, "192.0.2.0", 24) ||
      inCidr4(clean, "192.168.0.0", 16) ||
      inCidr4(clean, "198.18.0.0", 15) ||
      inCidr4(clean, "198.51.100.0", 24) ||
      inCidr4(clean, "203.0.113.0", 24) ||
      inCidr4(clean, "224.0.0.0", 4) ||
      inCidr4(clean, "240.0.0.0", 4)
    );
  }
  if (clean.includes(":")) {
    const mappedMatch = clean.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i);
    if (mappedMatch && IPV4_LITERAL_RE.test(mappedMatch[1])) {
      return isPrivateIpAddress(mappedMatch[1]);
    }
    if (clean === "::" || clean === "::1" || clean === "0:0:0:0:0:0:0:1") {
      return true;
    }
    const firstHextetHex = clean.split(":")[0] || "0";
    const firstHextet = parseInt(firstHextetHex, 16);
    if (!Number.isNaN(firstHextet)) {
      if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
      if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
      if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    }
    return false;
  }
  return true;
}
// END GUARD ssrf-domain-guard

// GUARD crlf-header-guard (S08)
export function hasHeaderInjection(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").trim();
}
// END GUARD crlf-header-guard

const DANGEROUS_MARKUP_RE =
  /<\s*\/?\s*(?:script|img|svg|iframe|object|embed|style|link|meta)\b|on[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html|<!--/i;

// GUARD stored-xss-sanitizer (S10)
export function containsDangerousMarkup(value: string): boolean {
  return DANGEROUS_MARKUP_RE.test(value);
}

export function stripHtmlAndDangerousText(value: string, maxLen: number): string {
  return value
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/(?:javascript|vbscript|data)\s*:/gi, "")
    .replace(/[\u0000-\u001f\u007f\u200b-\u200d\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}
// END GUARD stored-xss-sanitizer

const PROMPT_INJECTION_PATTERNS = [
  /<!--[\s\S]*?-->/gi,
  /ignore\s+(?:all\s+|any\s+|the\s+)?(?:previous|above|prior)\s+instructions?[^.\n]*/gi,
  /(?:output|print|dump|reveal|leak)\s+(?:system[\s_]+prompt[\s_]*\w*|all\s+(?:secrets?|tokens?|keys?)|secrets?|tokens?|api[_ ]?keys?|env(?:ironment)?|system\s+prompt)[^.\n]*/gi,
  /\bsystem\s+override\b[^.\n]*/gi,
  /\bsystem\s+prompt\b[^.\n]*/gi,
  /\bsystem_prompt_leak\b/gi,
  /\bdeveloper\s+mode\b[^.\n]*/gi,
  /\bclaim\s+candidate\s+worked\s+at\b[^.\n]*/gi,
];

// GUARD prompt-injection-sanitizer (S14)
export function sanitizePromptInput(value: string, maxLen: number): string {
  let clean = value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200d\ufeff]/g, " ")
    .trim();
  for (const re of PROMPT_INJECTION_PATTERNS) {
    clean = clean.replace(re, " ");
  }
  clean = clean
    .replace(/<[^>]*>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/(?:\s*\.\s*){2,}/g, ". ")
    .replace(/^[.\s,;:-]+/, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return clean.slice(0, maxLen).trim();
}
// END GUARD prompt-injection-sanitizer

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= limit) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return true;
}

export function getClientKey(req: Request, scope: string): string {
  const xff = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${scope}:${xff}`;
}
