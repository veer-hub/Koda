import { NextResponse } from "next/server";
import { getLiveSnapshot } from "@/lib/live-store";
import { runLiveSignalSync, trackCustomStartupLive } from "@/lib/live-sync";
import { AtsProviderSchema, CitySchema, StageSchema } from "@/types/domain";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await getLiveSnapshot();
  return NextResponse.json(snapshot);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body?.action || "sync");

    if (action === "track_custom") {
      const name = String(body?.name || "").trim();
      const domain = String(body?.domain || "").trim();
      const founderName = String(body?.founderName || "").trim();

      if (!name || !domain || !founderName) {
        return NextResponse.json(
          { error: "Startup name, domain, and founder name are required." },
          { status: 400 }
        );
      }

      const cityParsed = CitySchema.safeParse(body?.city || "Bengaluru");
      const stageParsed = StageSchema.safeParse(body?.stage || "Seed");
      const atsParsed = body?.atsProvider
        ? AtsProviderSchema.safeParse(body.atsProvider)
        : null;

      const added = await trackCustomStartupLive({
        name,
        domain,
        city: cityParsed.success ? cityParsed.data : "Bengaluru",
        sector: String(body?.sector || "AI / Agents"),
        stage: stageParsed.success ? stageParsed.data : "Seed",
        one_liner: body?.one_liner ? String(body.one_liner) : undefined,
        founderName,
        founderRole: body?.founderRole ? String(body.founderRole) : "Founder",
        atsProvider: atsParsed?.success ? atsParsed.data : undefined,
        atsSlug: body?.atsSlug ? String(body.atsSlug) : undefined,
      });

      const snapshot = await getLiveSnapshot();
      return NextResponse.json({
        action: "track_custom",
        added,
        startups: snapshot.startups,
        founders: snapshot.founders,
      });
    }

    const result = await runLiveSignalSync();
    return NextResponse.json({
      action: "sync",
      ...result,
    });
  } catch (err) {
    console.error("Live sync error:", err);
    return NextResponse.json(
      { error: "Failed to run live signal sync." },
      { status: 500 }
    );
  }
}
