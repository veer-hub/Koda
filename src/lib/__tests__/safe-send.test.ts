import { describe, expect, it } from "vitest";
import { buildSafeTestPayload } from "@/lib/safe-send";

describe("SAFE_ASSIGNMENT_MODE Server Guard", () => {
  it("strips any requested founder email and routes strictly to userTestEmail with TEST SEND prefix", () => {
    const payload = buildSafeTestPayload({
      requestedTo: "vivek@sarvam.ai",
      userTestEmail: "aarav.test@gmail.com",
      founderName: "Vivek Raghavan",
      startupName: "Sarvam AI",
      startupDomain: "sarvam.ai",
      subject: "Sub-300ms WebRTC audio for Sarvam",
      body: "Hi Vivek, quick test note.",
    });

    expect(payload.safeAssignmentMode).toBe(true);
    expect(payload.to).toBe("aarav.test@gmail.com");
    expect(payload.to).not.toContain("sarvam.ai");
    expect(payload.subject).toContain("[TEST SEND | Target: Vivek Raghavan @ Sarvam AI]");
  });

  it("throws if userTestEmail shares the startup domain", () => {
    expect(() =>
      buildSafeTestPayload({
        userTestEmail: "someone@sarvam.ai",
        founderName: "Vivek Raghavan",
        startupName: "Sarvam AI",
        startupDomain: "sarvam.ai",
        subject: "Test",
        body: "Test body",
      })
    ).toThrow(/SAFE_ASSIGNMENT_MODE blocked send/);
  });
});
