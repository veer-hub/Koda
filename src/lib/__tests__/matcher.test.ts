import { describe, expect, it } from "vitest";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { parseCvTextDeterministic } from "@/lib/cv-parser";
import {
  assessCatalogCoverage,
  detectCandidateFunctionalTrack,
  rankFoundersForCandidate,
} from "@/lib/matcher";
import type { CandidateProfile, Founder, Startup } from "@/types/domain";

const startups = startupsRaw as Startup[];
const founders = foundersRaw as Founder[];

describe("2-Axis Explainable Match Ranker", () => {
  it("ranks founders between 0 and 100 sorted descending with explicit 60/40 breakdowns and fact_ids", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const ranked = rankFoundersForCandidate(candidate, startups, founders);

    expect(ranked.length).toBe(founders.length);
    for (let i = 0; i < ranked.length; i++) {
      const m = ranked[i];
      expect(m.totalScore).toBeGreaterThanOrEqual(0);
      expect(m.totalScore).toBeLessThanOrEqual(100);
      expect(m.needFitScore).toBeLessThanOrEqual(60);
      expect(m.warmthScore).toBeLessThanOrEqual(40);
      expect(m.totalScore).toBe(m.needFitScore + m.warmthScore);
      expect(m.citations.some((c) => c.source === "company_need")).toBe(true);
      expect(m.citations.some((c) => c.source === "candidate_proof")).toBe(true);

      if (i > 0) {
        expect(ranked[i - 1].totalScore).toBeGreaterThanOrEqual(m.totalScore);
      }
    }

    const top5StartupIds = ranked.slice(0, 5).map((r) => r.startup.id);
    expect(
      top5StartupIds.some((id) => ["composio", "sarvam-ai", "smallest-ai", "emergent"].includes(id))
    ).toBe(true);
  });

  it("prioritizes live ATS roles in matchedNeeds when present", () => {
    const candidate = SAMPLE_CANDIDATES[0];
    const customStartups: Startup[] = [
      {
        ...(startups[0] as Startup),
        active_needs: [
          ...(startups[0] as Startup).active_needs,
          {
            id: "live_role_test",
            category: "engineering",
            title: "Live Role: WebRTC Streaming Engineer",
            evidence_url: "https://jobs.ashbyhq.com/sarvam/123",
            required_skills: ["WebRTC", "TypeScript", "Next.js"],
            urgency: "high",
            is_live_ats: true,
          },
        ],
      },
    ];
    const sarvamFounders = founders.filter((f) => f.startup_id === customStartups[0].id);
    const ranked = rankFoundersForCandidate(candidate, customStartups, sarvamFounders);

    expect(ranked[0].matchedNeeds[0].id).toBe("live_role_test");
  });

  it("matches non-engineering Product/Design and Growth/GTM tracks against matching startup needs", () => {
    const designCandidate: CandidateProfile = {
      id: "cand_design",
      name: "Meera Nair",
      email: "meera@example.com",
      headline: "Product Designer & Design Systems Lead",
      education: ["NID Ahmedabad"],
      past_companies: ["Razorpay"],
      skills: ["Figma", "Product Design", "Design Systems", "User Research", "Prototyping"],
      interests: ["Product Design", "Design Systems"],
      proof_of_work: [
        {
          id: "pow_d1",
          title: "Unified Checkout Design System",
          metric: "Reduced mobile drop-off by 18% after Figma prototyping & user research",
          stack: ["Figma", "Design Systems"],
        },
      ],
      target_cities: ["Bengaluru"],
      target_stages: ["Seed", "Series A", "Series B+"],
    };

    const customStartup: Startup = {
      ...(startups[0] as Startup),
      active_needs: [
        {
          id: "need_design_1",
          category: "design",
          title: "Live Role: Senior Product Designer",
          evidence_url: "https://jobs.ashbyhq.com/sarvam/design",
          required_skills: ["Figma", "Product Design", "Design Systems"],
          urgency: "high",
          is_live_ats: true,
        },
      ],
    };
    const sarvamFounders = founders.filter((f) => f.startup_id === customStartup.id);
    const ranked = rankFoundersForCandidate(designCandidate, [customStartup], sarvamFounders);

    expect(detectCandidateFunctionalTrack(designCandidate).track).toBe("Product & Design");
    expect(ranked[0].hasSuitableOpening).toBe(true);
    expect(ranked[0].matchedDomainClusters).toContain("Product & Design Systems");
    expect(assessCatalogCoverage(designCandidate, ranked).hasCoverageGap).toBe(false);
  });

  it("keeps scores honestly low and flags a catalog coverage gap for specialist non-tech domains", () => {
    const mechCandidate: CandidateProfile = {
      id: "cand_mech",
      name: "Rohan Verma",
      email: "rohan.mech@example.com",
      headline: "Senior Mechanical CAD & Robotics Manufacturing Engineer",
      education: ["IIT Roorkee"],
      past_companies: ["Tata Motors"],
      skills: ["Mechanical Engineering", "CAD", "SolidWorks"],
      interests: ["Hardware Manufacturing"],
      proof_of_work: [
        {
          id: "pow_m1",
          title: "Battery Pack Thermal Enclosure",
          metric: "Modeled CNC aluminum chassis in SolidWorks & CAD",
          stack: ["CAD", "SolidWorks"],
        },
      ],
      target_cities: ["Bengaluru"],
      target_stages: ["Seed", "Series A"],
    };

    const ranked = rankFoundersForCandidate(mechCandidate, startups, founders);
    const coverage = assessCatalogCoverage(mechCandidate, ranked);

    expect(coverage.candidateTrack).toBe("Other / Specialist Domain");
    expect(coverage.isTechAligned).toBe(false);
    expect(coverage.hasCoverageGap).toBe(true);
    expect(coverage.suitableCount).toBe(0);
    expect(ranked[0].totalScore).toBeLessThan(45);
  });

  it("parses and matches a BBA Finance / FP&A / Consulting student to business/finance needs instead of tech coding roles", () => {
    const bbaResume = `
NAVYA GUPTA
+91 9058449807 guptanavya2710@gmail.com
EDUCATION
Bachelor of Business Administration (BBA) with Minor in Data Science
2023-2026 Delhi Technological University (formerly Delhi College of Engineering), New Delhi

INTERNSHIPS
1. Finance Intern, Chartered Accountant (CA) Firm, Saurabh Agarwal and Co., Dehradun, Uttarakhand
• Conducted audit assignments performing bank reconciliations, fixed asset verification and GST/TDS compliance checks.
• Supported bookkeeping and journal entry documentation using Tally and prepared audit reports.
2. Finance Planning and Analysis (FP&A) Intern, Indus Towers Limited, Noida, Uttar Pradesh
• Supported CapEx and OpEx planning, budget monitoring, variance analysis, and forecasting analysis with estimated annual savings of up to ₹12 crore.
• Utilized ERP tools (SAP, Oracle) and Power BI alongside Excel VLOOKUP, XLOOKUP, Pivot Tables for financial reporting.
3. Consulting Project Intern - Thinkle x Next Horizon Consulting
• Developed a targeted go to market strategy aimed at student outreach, data analysis, and value chain mapping.

TECHNICAL AND SOFT SKILLS
MS Office Suite (Excel, PowerPoint, Word), Power BI, Tableau, Python, SQL, SPSS, Canva, Financial Modeling, Financial Statement Analysis
    `.trim();

    const parsed = parseCvTextDeterministic(bbaResume);
    const ranked = rankFoundersForCandidate(parsed, startups, founders);
    const trackInfo = detectCandidateFunctionalTrack(parsed);
    const coverage = assessCatalogCoverage(parsed, ranked);

    expect(trackInfo.track).toBe("Finance, Risk & Ops");
    expect(parsed.headline).not.toMatch(/Full-Stack & AI Product Builder/i);
    expect(parsed.headline).toMatch(/Finance, FP&A & Ops/i);
    expect(parsed.skills).toEqual(
      expect.arrayContaining([
        "FP&A",
        "GST Compliance",
        "Auditing",
        "Bank Reconciliation",
        "Financial Modeling",
        "Power BI",
        "SQL",
      ])
    );

    expect(coverage.hasCoverageGap).toBe(false);
    expect(ranked[0].hasSuitableOpening).toBe(true);
    expect(["clear", "razorpay", "cashfree", "cred", "zepto", "smallcase", "sprinto", "scrut-automation", "okcredit", "groww"]).toContain(
      ranked[0].startup.id
    );
    expect(ranked[0].matchedNeeds.length).toBeGreaterThan(0);
    for (const need of ranked[0].matchedNeeds) {
      expect(["ops_finance", "data", "gtm"]).toContain(need.category);
    }

    const sarvamEntry = ranked.find((r) => r.startup.id === "sarvam-ai");
    expect(sarvamEntry?.hasSuitableOpening).toBe(false);
  });

  it("classifies Clinical/Biotech and Corporate Law resumes as outside specialist domains with honest coverage gaps and matches Product Designers to design needs", () => {
    const bioProfile = parseCvTextDeterministic(`
Dr. Kavya Rao
kavya@example.com
EDUCATION
Manipal Institute of Technology
EXPERIENCE
Clinical Safety Intern at Cipla
• Conducted pharmacovigilance and clinical trials adverse-event reconciliation using SAS.
SKILLS
Pharmacovigilance, Clinical Trials, SAS
    `.trim());
    const bioRanked = rankFoundersForCandidate(bioProfile, startups, founders);
    const bioCoverage = assessCatalogCoverage(bioProfile, bioRanked);
    expect(bioCoverage.candidateTrack).toBe("Other / Specialist Domain");
    expect(bioCoverage.isTechAligned).toBe(false);
    expect(bioCoverage.hasCoverageGap).toBe(true);
    expect(bioCoverage.suitableCount).toBe(0);
    expect(bioRanked[0].totalScore).toBeLessThan(45);

    const lawProfile = parseCvTextDeterministic(`
Arjun Khanna
arjun.law@example.com
EDUCATION
LLB, NLU Delhi
EXPERIENCE
Legal Intern at Trilegal
• Drafted M&A shareholder agreements and conducted contract drafting diligence for growth equity rounds.
SKILLS
Contract Drafting, M&A, Corporate Law
    `.trim());
    const lawRanked = rankFoundersForCandidate(lawProfile, startups, founders);
    const lawCoverage = assessCatalogCoverage(lawProfile, lawRanked);
    expect(lawCoverage.candidateTrack).toBe("Other / Specialist Domain");
    expect(lawCoverage.hasCoverageGap).toBe(true);
    expect(lawCoverage.suitableCount).toBe(0);

    const designerProfile = parseCvTextDeterministic(`
Ananya Sen
ananya@example.com
EDUCATION
NID Ahmedabad
EXPERIENCE
Product Design Intern at Studio Lotus
• Designed design systems and prototypes in Figma and Adobe XD across mobile onboarding flows.
SKILLS
Figma, Product Design, Design Systems, User Research, Prototyping, UI/UX
    `.trim());
    const designRanked = rankFoundersForCandidate(designerProfile, startups, founders);
    const designCoverage = assessCatalogCoverage(designerProfile, designRanked);
    expect(designCoverage.candidateTrack).toBe("Product & Design");
    expect(designCoverage.hasCoverageGap).toBe(false);
    expect(["cred", "plane-so", "kombai", "smallcase", "rocket-new", "appsmith"]).toContain(
      designRanked[0].startup.id
    );
    expect(designRanked[0].matchedNeeds.some((n) => n.category === "design" || n.category === "product")).toBe(true);
  });
});
