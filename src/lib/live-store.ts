import startupsSeed from "@/data/startups.json";
import foundersSeed from "@/data/founders.json";
import type { Founder, LiveSyncReport, Startup } from "@/types/domain";

interface LiveSnapshotState {
  startups: Startup[];
  founders: Founder[];
  lastSync: LiveSyncReport | null;
  storageMode: "supabase" | "memory";
}

const memoryStore: {
  startups: Startup[];
  founders: Founder[];
  lastSync: LiveSyncReport | null;
} = {
  startups: startupsSeed as Startup[],
  founders: foundersSeed as Founder[],
  lastSync: null,
};

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export async function getLiveSnapshot(): Promise<LiveSnapshotState> {
  const sb = getSupabaseConfig();
  if (!sb) {
    return {
      startups: memoryStore.startups,
      founders: memoryStore.founders,
      lastSync: memoryStore.lastSync,
      storageMode: "memory",
    };
  }

  try {
    const headers = {
      apikey: sb.key,
      Authorization: `Bearer ${sb.key}`,
    };

    const [sRes, fRes, rRes] = await Promise.all([
      fetch(`${sb.url}/rest/v1/koda_startups?select=payload`, { headers, cache: "no-store" }),
      fetch(`${sb.url}/rest/v1/koda_founders?select=payload`, { headers, cache: "no-store" }),
      fetch(
        `${sb.url}/rest/v1/koda_sync_runs?select=*&order=synced_at.desc&limit=1`,
        { headers, cache: "no-store" }
      ),
    ]);

    if (!sRes.ok || !fRes.ok) {
      return { ...memoryStore, storageMode: "memory" };
    }

    const sRows = (await sRes.json()) as Array<{ payload: Startup }>;
    const fRows = (await fRes.json()) as Array<{ payload: Founder }>;
    const rRows = rRes.ok ? ((await rRes.json()) as Array<Record<string, unknown>>) : [];

    if (sRows.length === 0 || fRows.length === 0) {
      return {
        startups: memoryStore.startups,
        founders: memoryStore.founders,
        lastSync: memoryStore.lastSync,
        storageMode: "supabase",
      };
    }

    const latestRun = rRows[0];
    const lastSync: LiveSyncReport | null = latestRun
      ? {
          syncedAt: String(latestRun.synced_at || new Date().toISOString()),
          storageMode: "supabase",
          atsBoardsChecked: Number(latestRun.ats_boards_checked || 0),
          newJobsIngested: Number(latestRun.new_jobs_ingested || 0),
          newStartupsDiscovered: Number(latestRun.new_startups_discovered || 0),
          dnsVerifiedCount: Number(latestRun.dns_verified_count || 0),
          recentUpdates: Array.isArray(latestRun.summary)
            ? (latestRun.summary as LiveSyncReport["recentUpdates"])
            : [],
        }
      : memoryStore.lastSync;

    return {
      startups: sRows.map((r) => r.payload),
      founders: fRows.map((r) => r.payload),
      lastSync,
      storageMode: "supabase",
    };
  } catch {
    return { ...memoryStore, storageMode: "memory" };
  }
}

export async function saveLiveSnapshot(params: {
  startups: Startup[];
  founders: Founder[];
  lastSync: LiveSyncReport | null;
}): Promise<void> {
  memoryStore.startups = params.startups;
  memoryStore.founders = params.founders;
  memoryStore.lastSync = params.lastSync;

  const sb = getSupabaseConfig();
  if (!sb) return;

  try {
    const headers = {
      apikey: sb.key,
      Authorization: `Bearer ${sb.key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    };

    const startupRows = params.startups.map((s) => ({
      id: s.id,
      name: s.name,
      domain: s.domain,
      city: s.city,
      sector: s.sector,
      stage: s.stage,
      payload: s,
      is_live_discovered: Boolean(s.is_live_discovered),
      last_synced_at: s.last_synced_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    const founderRows = params.founders.map((f) => ({
      id: f.id,
      startup_id: f.startup_id,
      name: f.name,
      payload: f,
      dns_checked_at: f.dns_checked_at || null,
      updated_at: new Date().toISOString(),
    }));

    await fetch(`${sb.url}/rest/v1/koda_startups`, {
      method: "POST",
      headers,
      body: JSON.stringify(startupRows),
    });

    await fetch(`${sb.url}/rest/v1/koda_founders`, {
      method: "POST",
      headers,
      body: JSON.stringify(founderRows),
    });

    if (params.lastSync) {
      await fetch(`${sb.url}/rest/v1/koda_sync_runs`, {
        method: "POST",
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          synced_at: params.lastSync.syncedAt,
          ats_boards_checked: params.lastSync.atsBoardsChecked,
          new_jobs_ingested: params.lastSync.newJobsIngested,
          new_startups_discovered: params.lastSync.newStartupsDiscovered,
          dns_verified_count: params.lastSync.dnsVerifiedCount,
          summary: params.lastSync.recentUpdates,
        }),
      });
    }
  } catch {
    // In-memory store remains updated even if Supabase network call fails
  }
}
