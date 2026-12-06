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

  it("ignores summary bios, unwraps PDF line wraps, and scopes tech stacks per project", () => {
    const wrappedPdfResume = `
Veer Tiwari
veer@example.com

SUMMARY
B.Tech Computer Science and Engineering student (2027) focused on applied
AI/ML and full-stack engineering. Built CropGuard v3, a
parameter-efficient DINOv2-LoRA vision framework achieving 78.84% test
accuracy on a leakage-free field benchmark. Developing

PROJECTS
CropGuard v3 — Plant Disease Vision Framework | PyTorch, DINOv2, LoRA   2025
• Built a parameter-efficient DINOv2-LoRA vision framework achieving 78.84% test
accuracy on a leakage-free field benchmark.
• Achieved 78.84% held-out test accuracy (macro-F1 0.7842) on 1,588 unseen field
images, training ~4.2M of 304M parameters on a
single T4 GPU.

Multilingual Cloud Chatbot | AWS Lex, AWS Translate, AWS Lambda
• Built a cloud chatbot that translates user text into seven languages in real time
using Lex for conversation, Translate for multilingual
translation.

SKILLS
TypeScript, JavaScript, React, Python, PyTorch, AWS
    `.trim();

    const parsed = parseCvTextDeterministic(wrappedPdfResume);
    const titles = parsed.proof_of_work.map((p) => p.title);

    expect(titles.some((t) => /B\.Tech|parameter-efficient|Achieved/i.test(t))).toBe(false);
    expect(parsed.proof_of_work).toHaveLength(2);

    const cropGuard = parsed.proof_of_work[0];
    expect(cropGuard.title).toContain("CropGuard v3");
    expect(cropGuard.metric).toContain("single T4 GPU.");
    expect(cropGuard.stack).toEqual(expect.arrayContaining(["PyTorch", "DINOv2", "LoRA"]));
    expect(cropGuard.stack).not.toContain("TypeScript");
    expect(cropGuard.stack).not.toContain("React");

    const chatbot = parsed.proof_of_work[1];
    expect(chatbot.title).toBe("Multilingual Cloud Chatbot");
    expect(chatbot.metric).toContain("multilingual translation.");
    expect(chatbot.stack).toEqual(
      expect.arrayContaining(["AWS Lex", "AWS Translate", "AWS Lambda"])
    );
    expect(chatbot.stack).not.toContain("TypeScript");
  });

  it("synthesizes clean noun-phrase titles for standalone wrapped project bullets", () => {
    const standaloneBulletResume = `
PROJECTS
• Built a cloud chatbot that translates user text into seven languages in real time
using Lex for conversation, Translate for multilingual
translation.
    `.trim();

    const parsed = parseCvTextDeterministic(standaloneBulletResume);
    expect(parsed.proof_of_work).toHaveLength(1);
    expect(parsed.proof_of_work[0].title).toBe("Cloud Chatbot");
    expect(parsed.proof_of_work[0].metric).toContain("multilingual translation.");
    expect(parsed.proof_of_work[0].stack).toEqual(
      expect.arrayContaining(["AWS Lex", "AWS Translate"])
    );
  });
});
