import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live-store";
import { runLiveSignalSync, trackCustomStartupLive } from "@/lib/live-sync";
import {
  checkRateLimit,
  containsDangerousMarkup,
  getClientKey,
  PRIVATE_NO_STORE_HEADERS,
  stripHtmlAndDangerousText,
  validatePublicHostname,
} from "@/lib/security";
import { assertPublicDnsResolution } from "@/lib/security-server";
import { AtsProviderSchema, CitySchema, StageSchema } from "@/types/domain";

export const runtime = "nodejs";

const ATS_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const MAX_CUSTOM_STARTUPS = 25;

export async function GET() {
  const snapshot = await getLiveSnapshot();
  return NextResponse.json(snapshot, { headers: PRIVATE_NO_STORE_HEADERS });
}

export async function POST(req: Request) {
  try {
    // GUARD track-custom-validation (S01)
    if (!checkRateLimit(getClientKey(req, "sync-signals"), 15, 60_000)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again shortly." },
        { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    // END GUARD track-custom-validation

    const body = await req.json();
    const action = String(body?.action || "sync");

    if (action === "track_custom") {
      const rawName = String(body?.name || "").trim();
      const rawDomain = String(body?.domain || "").trim();
      const rawFounderName = String(body?.founderName || "").trim();

      if (!rawName || !rawDomain || !rawFounderName) {
        return NextResponse.json(
          { error: "Startup name, domain, and founder name are required." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      // GUARD stored-xss-sanitizer (S10)
      if (
        containsDangerousMarkup(rawName) ||
        containsDangerousMarkup(rawFounderName) ||
        containsDangerousMarkup(String(body?.sector || "")) ||
        containsDangerousMarkup(String(body?.one_liner || ""))
      ) {
        return NextResponse.json(
          { error: "HTML markup or script payloads are not allowed in startup fields." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      // END GUARD stored-xss-sanitizer

      const name = stripHtmlAndDangerousText(rawName, 80);
      const founderName = stripHtmlAndDangerousText(rawFounderName, 80);
      if (name.length < 2 || founderName.length < 2) {
        return NextResponse.json(
          { error: "Startup name and founder name must be at least 2 valid characters." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      // GUARD ssrf-domain-guard (S11)
      const hostCheck = validatePublicHostname(rawDomain);
      if (!hostCheck.ok) {
        return NextResponse.json(
          { error: hostCheck.error },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      try {
        await assertPublicDnsResolution(hostCheck.hostname);
      } catch (dnsErr) {
        return NextResponse.json(
          { error: dnsErr instanceof Error ? dnsErr.message : "Restricted domain destination." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      // END GUARD ssrf-domain-guard

      const currentSnapshot = await getLiveSnapshot();
      const customCount = currentSnapshot.startups.filter((s) => s.id.startsWith("custom_")).length;
      if (customCount >= MAX_CUSTOM_STARTUPS) {
        return NextResponse.json(
          { error: "Custom startup watch limit reached for this session." },
          { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const cityParsed = CitySchema.safeParse(body?.city || "Bengaluru");
      const stageParsed = StageSchema.safeParse(body?.stage || "Seed");
      const atsParsed = body?.atsProvider
        ? AtsProviderSchema.safeParse(body.atsProvider)
        : null;
      const rawAtsSlug = body?.atsSlug ? String(body.atsSlug).trim() : undefined;
      if (rawAtsSlug && !ATS_SLUG_RE.test(rawAtsSlug)) {
        return NextResponse.json(
          { error: "Invalid ATS slug format." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const added = await trackCustomStartupLive({
        name,
        domain: hostCheck.hostname,
        city: cityParsed.success ? cityParsed.data : "Bengaluru",
        sector: stripHtmlAndDangerousText(String(body?.sector || "AI / Agents"), 60) || "AI / Agents",
        stage: stageParsed.success ? stageParsed.data : "Seed",
        one_liner: body?.one_liner
          ? stripHtmlAndDangerousText(String(body.one_liner), 240)
          : undefined,
        founderName,
        founderRole: body?.founderRole
          ? stripHtmlAndDangerousText(String(body.founderRole), 80)
          : "Founder",
        atsProvider: atsParsed?.success ? atsParsed.data : undefined,
        atsSlug: rawAtsSlug,
      });

      const snapshot = await getLiveSnapshot();
      return NextResponse.json(
        {
          action: "track_custom",
          added,
          startups: snapshot.startups,
          founders: snapshot.founders,
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const result = await runLiveSignalSync();
    return NextResponse.json(
      {
        action: "sync",
        ...result,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("Live sync error:", err);
    return NextResponse.json(
      { error: "Failed to run live signal sync." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
