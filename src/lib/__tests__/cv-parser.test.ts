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

  it("extracts unlisted skills, universities, employers, and deliverables across Design and Clinical/Bio domains without tech hallucinations", () => {
    const designResume = `
Ananya Sen
ananya.sen@example.com
EDUCATION
B.Des Communication Design, NID Ahmedabad (2022-2026)
EXPERIENCE
Product Design Intern at Studio Lotus (May 2025 - Jul 2025)
• Redesigned onboarding journeys using Adobe XD, Figma, and Lottie motion graphics, lifting completion rate across usability tests.
SKILLS
Adobe XD, Figma, Lottie, Motion Graphics, User Research, Prototyping
    `.trim();

    const parsedDesign = parseCvTextDeterministic(designResume);
    expect(parsedDesign.education).toContain("NID Ahmedabad");
    expect(parsedDesign.past_companies).toContain("Studio Lotus");
    expect(parsedDesign.skills).toEqual(
      expect.arrayContaining(["Adobe XD", "Figma", "Lottie", "Motion Graphics", "User Research"])
    );
    expect(parsedDesign.headline).toMatch(/Product & Design/i);
    expect(parsedDesign.proof_of_work.length).toBeGreaterThanOrEqual(1);

    const biotechResume = `
Dr. Kavya Rao
kavya.rao@example.com
EDUCATION
B.Pharm Pharmaceutical Sciences, Manipal Institute of Technology (2020-2024)
EXPERIENCE
Clinical Safety Associate at Cipla (Aug 2024 - Present)
• Conducted pharmacovigilance case reviews and clinical trials safety reporting across patient cohorts using SAS.
SKILLS
Pharmacovigilance, Clinical Trials, SAS, Regulatory Submissions
    `.trim();

    const parsedBio = parseCvTextDeterministic(biotechResume);
    expect(parsedBio.education).toContain("Manipal Institute of Technology");
    expect(parsedBio.past_companies).toContain("Cipla");
    expect(parsedBio.skills).toEqual(
      expect.arrayContaining(["Pharmacovigilance", "Clinical Trials", "SAS", "Regulatory Submissions"])
    );
    expect(parsedBio.headline).toMatch(/Healthcare & Life Sciences/i);
    expect(parsedBio.headline).not.toMatch(/Full-Stack|Software & AI/i);
    expect(parsedBio.interests).not.toContain("AI Agents");
    expect(parsedBio.proof_of_work.length).toBeGreaterThanOrEqual(1);
  });
});
