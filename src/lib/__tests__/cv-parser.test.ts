import { describe, expect, it } from "vitest";
import { parseCvTextDeterministic } from "@/lib/cv-parser";

describe("Deterministic CV Parser", () => {
  it("extracts education, past companies, skills, interests, and proof-of-work metrics", () => {
    const sampleResume = `
Rohan Kulkarni
rohan.kulkarni@example.com
Education: B.Tech Computer Science, IIT Bombay (2023-2027)
Experience: Software Engineering Intern at Rippling, Contributor at AI4Bharat
Skills: TypeScript, Next.js, React, Python, WebRTC, PostgreSQL, OAuth 2.0, Playwright
Interests: AI Agents, Voice AI, Developer Tools, Open Source
Projects:
- OpusStream: Built a sub-300ms WebRTC audio pipeline in Next.js & TypeScript, cutting buffering latency by 42% (480ms -> 275ms).
- GuardRailCI: Shipped Playwright visual layout-shift checks catching 14 regressions across Bengaluru startup demos.
    `.trim();

    const parsed = parseCvTextDeterministic(sampleResume);

    expect(parsed.name).toBe("Rohan Kulkarni");
    expect(parsed.email).toBe("rohan.kulkarni@example.com");
    expect(parsed.education).toContain("IIT Bombay");
    expect(parsed.past_companies).toEqual(expect.arrayContaining(["Rippling", "AI4Bharat"]));
    expect(parsed.skills).toEqual(
      expect.arrayContaining(["TypeScript", "Next.js", "React", "WebRTC", "PostgreSQL"])
    );
    expect(parsed.interests).toEqual(
      expect.arrayContaining(["AI Agents", "Voice AI", "Developer Tools"])
    );
    expect(parsed.proof_of_work.length).toBeGreaterThanOrEqual(2);
    expect(parsed.target_cities).toContain("Bengaluru");
  });
});
