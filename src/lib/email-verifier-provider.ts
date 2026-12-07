export type ExternalVerifierProvider =
  | "millionverifier"
  | "zerobounce"
  | "bounceban"
  | "hunter"
  | "smtp_worker";

export type ExternalVerifierVerdict = "verified" | "invalid" | "catch_all" | "unknown";

export interface ExternalVerificationResult {
  provider: ExternalVerifierProvider;
  verdict: ExternalVerifierVerdict;
  detail: string;
}

const VALID_PROVIDERS = new Set<ExternalVerifierProvider>([
  "millionverifier",
  "zerobounce",
  "bounceban",
  "hunter",
  "smtp_worker",
]);

export function getConfiguredEmailVerifier(): {
  configured: boolean;
  provider: ExternalVerifierProvider | null;
} {
  const workerUrl = process.env.SMTP_WORKER_URL?.trim();
  const rawProvider = process.env.EMAIL_VERIFIER_PROVIDER?.trim().toLowerCase();
  const apiKey = process.env.EMAIL_VERIFIER_API_KEY?.trim();

  if (
    rawProvider &&
    VALID_PROVIDERS.has(rawProvider as ExternalVerifierProvider) &&
    rawProvider !== "smtp_worker" &&
    apiKey
  ) {
    return { configured: true, provider: rawProvider as ExternalVerifierProvider };
  }

  if (workerUrl) {
    return { configured: true, provider: "smtp_worker" };
  }

  return { configured: false, provider: null };
}

export function normalizeProviderVerdict(
  provider: ExternalVerifierProvider,
  rawJson: unknown
): { verdict: ExternalVerifierVerdict; detail: string } {
  if (!rawJson || typeof rawJson !== "object") {
    return { verdict: "unknown", detail: `${provider} returned an empty response.` };
  }
  const obj = rawJson as Record<string, unknown>;

  if (provider === "millionverifier") {
    const res = String(obj.result || "").toLowerCase();
    if (res === "ok") {
      return { verdict: "verified", detail: "MillionVerifier confirmed mailbox deliverable (ok)." };
    }
    if (res === "catch_all") {
      return {
        verdict: "catch_all",
        detail: "MillionVerifier reported catch_all domain; individual inbox remains unconfirmed.",
      };
    }
    if (res === "invalid" || res === "disposable") {
      return {
        verdict: "invalid",
        detail: `MillionVerifier rejected address (${res}).`,
      };
    }
    return { verdict: "unknown", detail: `MillionVerifier status inconclusive (${res || "unknown"}).` };
  }

  if (provider === "zerobounce") {
    const status = String(obj.status || "").toLowerCase();
    if (status === "valid") {
      return { verdict: "verified", detail: "ZeroBounce confirmed mailbox valid." };
    }
    if (status === "catch-all") {
      return {
        verdict: "catch_all",
        detail: "ZeroBounce detected catch-all server; individual inbox unconfirmed.",
      };
    }
    if (
      status === "invalid" ||
      status === "spamtrap" ||
      status === "abuse" ||
      status === "do_not_mail"
    ) {
      return { verdict: "invalid", detail: `ZeroBounce rejected address (${status}).` };
    }
    return { verdict: "unknown", detail: `ZeroBounce status inconclusive (${status || "unknown"}).` };
  }

  if (provider === "bounceban") {
    const res = String(obj.result || obj.status || "").toLowerCase();
    if (res === "deliverable" || res === "safe") {
      return {
        verdict: "verified",
        detail: "BounceBan confirmed catch-all/SMTP mailbox deliverable.",
      };
    }
    if (res === "risky" || res === "accept_all" || res === "catch_all") {
      return {
        verdict: "catch_all",
        detail: "BounceBan returned catch-all/risky ambiguity; mailbox unconfirmed.",
      };
    }
    if (res === "undeliverable" || res === "invalid") {
      return { verdict: "invalid", detail: `BounceBan reported ${res}.` };
    }
    return { verdict: "unknown", detail: `BounceBan status inconclusive (${res || "unknown"}).` };
  }

  if (provider === "hunter") {
    const dataObj = (obj.data && typeof obj.data === "object" ? obj.data : obj) as Record<
      string,
      unknown
    >;
    const status = String(dataObj.status || dataObj.result || "").toLowerCase();
    if (status === "valid" || status === "deliverable") {
      return { verdict: "verified", detail: "Hunter Email Verifier confirmed address valid." };
    }
    if (status === "accept_all" || status === "catch_all") {
      return {
        verdict: "catch_all",
        detail: "Hunter reported accept_all server; individual mailbox unconfirmed.",
      };
    }
    if (status === "invalid" || status === "disposable" || status === "undeliverable") {
      return { verdict: "invalid", detail: `Hunter reported ${status}.` };
    }
    return { verdict: "unknown", detail: `Hunter status inconclusive (${status || "unknown"}).` };
  }

  // smtp_worker
  const v = String(obj.verdict || "").toLowerCase();
  const note = typeof obj.detail === "string" && obj.detail.trim() ? obj.detail.trim() : "";
  if (v === "verified" || v === "invalid" || v === "catch_all") {
    return {
      verdict: v,
      detail: note || `SMTP verification worker returned ${v}.`,
    };
  }
  return { verdict: "unknown", detail: note || "SMTP verification worker returned unknown." };
}

export async function verifyEmailWithExternalProvider(
  email: string
): Promise<ExternalVerificationResult | null> {
  const cfg = getConfiguredEmailVerifier();
  if (!cfg.configured || !cfg.provider) return null;

  const provider = cfg.provider;
  const apiKey = process.env.EMAIL_VERIFIER_API_KEY?.trim() || "";
  const encodedEmail = encodeURIComponent(email);

  try {
    let url = "";
    const init: RequestInit = {
      method: "GET",
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    };

    if (provider === "millionverifier") {
      url = `https://api.millionverifier.com/api/v3/?api=${encodeURIComponent(apiKey)}&email=${encodedEmail}&timeout=10`;
    } else if (provider === "zerobounce") {
      url = `https://api.zerobounce.net/v2/validate?api_key=${encodeURIComponent(apiKey)}&email=${encodedEmail}`;
    } else if (provider === "bounceban") {
      url = `https://api.bounceban.com/v1/verify/single?email=${encodedEmail}`;
      init.headers = { Authorization: apiKey };
    } else if (provider === "hunter") {
      url = `https://api.hunter.io/v2/email-verifier?email=${encodedEmail}&api_key=${encodeURIComponent(apiKey)}`;
    } else {
      const workerUrl = process.env.SMTP_WORKER_URL?.trim() || "";
      const parsed = new URL(workerUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return {
          provider: "smtp_worker",
          verdict: "unknown",
          detail: "SMTP_WORKER_URL protocol must be http or https.",
        };
      }
      url = workerUrl;
      init.method = "POST";
      init.headers = {
        "Content-Type": "application/json",
        ...(process.env.SMTP_WORKER_SECRET?.trim()
          ? { Authorization: `Bearer ${process.env.SMTP_WORKER_SECRET.trim()}` }
          : {}),
      };
      init.body = JSON.stringify({ email });
    }

    const res = await fetch(url, init);
    if (!res.ok) {
      return {
        provider,
        verdict: "unknown",
        detail: `${provider} returned HTTP ${res.status}; treated as unknown without failing workflow.`,
      };
    }
    const json = (await res.json()) as unknown;
    const normalized = normalizeProviderVerdict(provider, json);
    return {
      provider,
      verdict: normalized.verdict,
      detail: normalized.detail,
    };
  } catch {
    return {
      provider,
      verdict: "unknown",
      detail: `${provider} lookup timed out or unreachable; marked unknown.`,
    };
  }
}
