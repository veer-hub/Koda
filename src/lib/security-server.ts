import dns from "node:dns/promises";
import { isPrivateIpAddress, validatePublicHostname } from "@/lib/security";

// GUARD ssrf-domain-guard (S11)
export async function assertPublicDnsResolution(hostname: string): Promise<void> {
  const hostCheck = validatePublicHostname(hostname);
  if (!hostCheck.ok) {
    throw new Error(hostCheck.error);
  }
  try {
    const records = await dns.lookup(hostCheck.hostname, { all: true });
    for (const rec of records) {
      if (isPrivateIpAddress(rec.address)) {
        throw new Error(`DNS resolution points to restricted private/loopback IP (${rec.address}).`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("restricted private")) {
      throw err;
    }
    // Unresolved domain (NXDOMAIN / offline) cannot leak internal HTTP targets.
  }
}

export async function safeExternalFetch(
  urlString: string,
  init: RequestInit & { maxRedirects?: number; timeoutMs?: number } = {}
): Promise<Response> {
  const { maxRedirects = 3, timeoutMs = 2400, ...fetchInit } = init;
  let currentUrl = new URL(urlString);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (currentUrl.protocol !== "https:") {
      throw new Error("Only https:// public URLs are permitted.");
    }
    if (currentUrl.username || currentUrl.password || (currentUrl.port && currentUrl.port !== "443")) {
      throw new Error("Non-standard ports or embedded URL credentials are not permitted.");
    }
    const hostCheck = validatePublicHostname(currentUrl.hostname);
    if (!hostCheck.ok) {
      throw new Error(hostCheck.error);
    }
    await assertPublicDnsResolution(hostCheck.hostname);

    const res = await fetch(currentUrl.toString(), {
      ...fetchInit,
      redirect: "manual",
      signal: fetchInit.signal ?? AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === maxRedirects) {
        throw new Error("Blocked redirect chain or missing Location target.");
      }
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    return res;
  }

  throw new Error("Exceeded maximum safe redirects.");
}
// END GUARD ssrf-domain-guard
