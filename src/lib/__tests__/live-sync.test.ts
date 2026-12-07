import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import {
  mergeLiveNeedsIntoStartup,
  normalizeAtsJobs,
  normalizeYcHiringCompanies,
} from "@/lib/live-sync";
import type { Startup } from "@/types/domain";

describe("Real-Time Live ATS & YC Signal Normalizer", () => {
  it("normalizes Ashby, Greenhouse, and Lever job board payloads into live CompanyNeed objects", () => {
    const ashbyNeeds = normalizeAtsJobs("ashby", "sarvam", {
      jobs: [
        {
          title: "Founding Full-Stack Engineer (WebRTC & Next.js)",
          department: "AI Infrastructure",
          location: "Bengaluru",
          jobUrl: "https://jobs.ashbyhq.com/sarvam/123",
          publishedAt: "2026-12-01T10:00:00Z",
        },
        {
          title: "Office Facilities Coordinator",
          department: "Operations",
          location: "Bengaluru",
        },
      ],
    });
    expect(ashbyNeeds).toHaveLength(1);
    expect(ashbyNeeds[0].is_live_ats).toBe(true);
    expect(ashbyNeeds[0].category).toBe("ai_infra");
    expect(ashbyNeeds[0].required_skills).toEqual(expect.arrayContaining(["WebRTC", "Next.js"]));

    const ghNeeds = normalizeAtsJobs("greenhouse", "groww", {
      jobs: [
        {
          title: "Software Engineer Intern - React & TypeScript",
          location: { name: "Bengaluru, India" },
          absolute_url: "https://boards.greenhouse.io/groww/jobs/456",
          updated_at: "2026-12-03T08:30:00Z",
        },
      ],
    });
    expect(ghNeeds).toHaveLength(1);
    expect(ghNeeds[0].is_live_ats).toBe(true);
    expect(ghNeeds[0].required_skills).toEqual(expect.arrayContaining(["React", "TypeScript"]));

    const leverNeeds = normalizeAtsJobs("lever", "cred", [
      {
        text: "Backend Platform Engineer (Go & Kubernetes)",
        categories: { team: "Platform", location: "Bengaluru" },
        hostedUrl: "https://jobs.lever.co/cred/789",
        createdAt: 1764720000000,
      },
    ]);
    expect(leverNeeds).toHaveLength(1);
    expect(leverNeeds[0].is_live_ats).toBe(true);
    expect(leverNeeds[0].required_skills).toEqual(expect.arrayContaining(["Go", "Kubernetes"]));
  });

  it("merges live ATS roles without duplicating existing titles", () => {
    const base = startupsRaw[0] as Startup;
    const live = [
      {
        id: "live_1",
        category: "engineering" as const,
        title: "Live Role: Voice SDK Intern",
        evidence_url: "https://jobs.ashbyhq.com/sarvam/1",
        required_skills: ["TypeScript", "WebRTC"],
        urgency: "high" as const,
        is_live_ats: true,
      },
    ];

    const firstMerge = mergeLiveNeedsIntoStartup(base, live, "2026-12-05T15:00:00Z");
    expect(firstMerge.addedCount).toBe(1);
    expect(firstMerge.startup.active_needs[0].title).toBe("Live Role: Voice SDK Intern");

    const secondMerge = mergeLiveNeedsIntoStartup(firstMerge.startup, live, "2026-12-05T15:05:00Z");
    expect(secondMerge.addedCount).toBe(0);
  });

  it("discovers new active India hiring startups from yc-oss while deduplicating existing domains", () => {
    const existingDomains = new Set(["sarvam.ai", "razorpay.com"]);
    const discovered = normalizeYcHiringCompanies(
      [
        {
          name: "Razorpay",
          website: "https://razorpay.com",
          status: "Active",
          isHiring: true,
          regions: ["India"],
          one_liner: "Duplicate should be skipped",
        },
        {
          name: "AcmeVoice India",
          website: "https://acmevoice.in",
          status: "Active",
          isHiring: true,
          regions: ["India"],
          all_locations: "Bengaluru, KA, India",
          batch: "Winter 2026",
          industries: ["AI"],
          one_liner: "Real-time AI voice workflows for Indian SMBs",
          url: "https://www.ycombinator.com/companies/acmevoice",
        },
      ],
      existingDomains,
      5
    );

    expect(discovered).toHaveLength(1);
    expect(discovered[0].startup.domain).toBe("acmevoice.in");
    expect(discovered[0].startup.city).toBe("Bengaluru");
    expect(discovered[0].founder.inferred_email_pattern).toBe("{first}@acmevoice.in");
  });

  it("ingests non-engineering startup roles (Design, Growth/GTM, Founder's Office) with accurate category fallbacks", () => {
    const needs = normalizeAtsJobs("ashby", "composio", {
      jobs: [
        {
          title: "Senior Product Designer",
          department: "Design",
          location: "Bengaluru",
        },
        {
          title: "Visual Brand Specialist",
          department: "Design",
          location: "Bengaluru",
        },
        {
          title: "Growth Marketing Lead",
          department: "Marketing",
          location: "Remote",
        },
        {
          title: "Founder's Office Associate",
          department: "Strategy",
          location: "Bengaluru",
        },
        {
          title: "Office Facilities Coordinator",
          department: "Operations",
          location: "Bengaluru",
        },
      ],
    });

    expect(needs).toHaveLength(4);
    expect(needs[0].category).toBe("design");
    expect(needs[0].required_skills).toContain("Product Design");
    expect(needs[0].required_skills).not.toContain("Product Management");
    expect(needs[1].category).toBe("design");
    expect(needs[1].required_skills).toEqual(["Product Design", "Figma"]);
    expect(needs[2].category).toBe("gtm");
    expect(needs[2].required_skills).toContain("Growth Marketing");
    expect(needs[3].category).toBe("ops_finance");
    expect(needs[3].required_skills).toContain("Founder's Office");
  });
});
