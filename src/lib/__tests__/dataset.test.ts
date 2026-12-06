import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { FounderSchema, StartupSchema } from "@/types/domain";

describe("Indian Startup & Founder Dataset Integrity", () => {
  it("validates >= 45 startups against StartupSchema including >= 10 live ATS feeds", () => {
    expect(startupsRaw.length).toBeGreaterThanOrEqual(45);
    const seenIds = new Set<string>();
    let liveAtsCount = 0;

    for (const item of startupsRaw) {
      const parsed = StartupSchema.parse(item);
      expect(seenIds.has(parsed.id)).toBe(false);
      seenIds.add(parsed.id);
      if (parsed.ats_source) liveAtsCount += 1;
    }

    expect(liveAtsCount).toBeGreaterThanOrEqual(10);
  });

  it("validates >= 60 founders with referential integrity and zero raw emails", () => {
    expect(foundersRaw.length).toBeGreaterThanOrEqual(60);
    const startupIds = new Set(startupsRaw.map((s) => s.id));
    const founderIds = new Set<string>();
    const startupsWithFounders = new Set<string>();

    for (const item of foundersRaw) {
      const parsed = FounderSchema.parse(item);
      expect(founderIds.has(parsed.id)).toBe(false);
      founderIds.add(parsed.id);
      expect(startupIds.has(parsed.startup_id)).toBe(true);
      startupsWithFounders.add(parsed.startup_id);
      expect(parsed.inferred_email_pattern).toContain("{");
    }

    for (const id of startupIds) {
      expect(startupsWithFounders.has(id)).toBe(true);
    }
  });
});
