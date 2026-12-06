import type { CandidateProfile, City, ProofOfWork, Stage } from "@/types/domain";
import { normalizeToken } from "@/lib/utils";

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Next.js",
  "React",
  "Tailwind CSS",
  "Node.js",
  "Python",
  "Go",
  "Rust",
  "Java",
  "PostgreSQL",
  "ClickHouse",
  "Redis",
  "Docker",
  "Kubernetes",
  "WebRTC",
  "WebSockets",
  "OAuth 2.0",
  "REST API",
  "GraphQL",
  "Playwright",
  "LLM Agents",
  "LLM",
  "OpenTelemetry",
  "Observability",
  "Streaming",
  "Audio",
  "PDF",
  "Performance",
  "Accessibility",
  "Supabase",
  "Cloudflare Workers",
  "Vector Search",
  "Search",
  "WebGL",
  "PyTorch",
  "FastAPI",
  "Django",
];

const KNOWN_INTERESTS = [
  "AI Agents",
  "Voice AI",
  "Developer Tools",
  "DevTools",
  "Fintech",
  "Fintech APIs",
  "Indic LLMs",
  "Open Source",
  "Observability",
  "Low-Latency Systems",
  "Agentic Coding",
  "Product Design",
  "Consumer AI",
  "Hiring Tech",
  "Security Automation",
];

const EDUCATION_PATTERNS = [
  /\b(IIT\s+(?:Bombay|Delhi|Madras|Kanpur|Kharagpur|Roorkee|Guwahati|Jodhpur|Hyderabad|BHU|Indore))\b/gi,
  /\b(BITS\s+Pilani(?:\s+(?:Goa|Hyderabad))?)\b/gi,
  /\b(IIIT\s+(?:Hyderabad|Delhi|Allahabad|Bangalore))\b/gi,
  /\b(NIT\s+(?:Surathkal|Trichy|Warangal|Calicut|Surat|Rourkela|Allahabad))\b/gi,
  /\b(IIM\s+(?:Ahmedabad|Bangalore|Calcutta|Lucknow))\b/gi,
  /\b(Stanford University|Carnegie Mellon University|UC Berkeley|ETH Zurich|University of Pennsylvania|SRM University|Delhi University)\b/gi,
];

const COMPANY_PATTERNS = [
  "Razorpay",
  "Postman",
  "Rippling",
  "Flipkart",
  "Google",
  "Microsoft",
  "Amazon",
  "Meta",
  "Freshworks",
  "Zoho",
  "Atlassian",
  "Uber",
  "Swiggy",
  "Zomato",
  "CRED",
  "Groww",
  "BrowserStack",
  "Hasura",
  "Appsmith",
  "AI4Bharat",
  "Cloudflare",
  "Rubrik",
  "Dunzo",
  "Meesho",
  "PhonePe",
  "Sarvam AI",
  "ClearTax",
  "Nutanix",
];

function uniqueMatches(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const normalizedText = ` ${normalizeToken(text)} `;
  const found: string[] = [];

  for (const skill of KNOWN_SKILLS) {
    const skillLower = skill.toLowerCase();
    const escaped = skillLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (regex.test(lower) || normalizedText.includes(` ${normalizeToken(skill)} `)) {
      found.push(skill);
    }
  }

  return uniqueMatches(found);
}

export function extractEducationFromText(text: string): string[] {
  const found: string[] = [];
  for (const pattern of EDUCATION_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) found.push(...matches);
  }
  if (/\bB\.?Tech\b|\bB\.?E\.?\b/i.test(text) && found.length === 0) {
    found.push("B.Tech Computer Science");
  }
  return uniqueMatches(found);
}

export function extractCompaniesFromText(text: string): string[] {
  const found: string[] = [];
  for (const company of COMPANY_PATTERNS) {
    const escaped = company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(text)) {
      found.push(company);
    }
  }
  return uniqueMatches(found);
}

export function extractInterestsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found = KNOWN_INTERESTS.filter((interest) => lower.includes(interest.toLowerCase()));
  return uniqueMatches(found);
}

export function extractProofOfWorkFromText(text: string, fallbackSkills: string[]): ProofOfWork[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s•\-*]+/, "").trim())
    .filter((l) => l.length >= 20 && l.length <= 240);

  const metricRegex =
    /(\d+%|\d+\s*ms|\d+x|\d+\+|\$\d+|latency|throughput|users|stars|accuracy|benchmark|shipped|built|reduced|cut)/i;
  const projects: ProofOfWork[] = [];

  for (const line of lines) {
    if (metricRegex.test(line)) {
      const colonIdx = line.indexOf(":");
      const dashIdx = line.indexOf(" - ");
      let title = "Shipped Project";
      let metric = line;

      if (colonIdx > 3 && colonIdx < 48) {
        title = line.slice(0, colonIdx).trim();
        metric = line.slice(colonIdx + 1).trim();
      } else if (dashIdx > 3 && dashIdx < 48) {
        title = line.slice(0, dashIdx).trim();
        metric = line.slice(dashIdx + 3).trim();
      } else {
        title = line.split(/\s+/).slice(0, 5).join(" ");
      }

      const stack = extractSkillsFromText(line);
      projects.push({
        id: `pow_cv_${projects.length + 1}`,
        title,
        metric,
        stack: stack.length > 0 ? stack : fallbackSkills.slice(0, 4),
      });
    }
    if (projects.length >= 4) break;
  }

  return projects;
}

export function parseCvTextDeterministic(rawText: string): CandidateProfile {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const firstLine = lines[0] || "Candidate Profile";
  const inferredName =
    firstLine.length <= 45 && !firstLine.includes("@") && !/resume|curriculum/i.test(firstLine)
      ? firstLine.replace(/[^a-zA-Z\s.]/g, "").trim() || "Candidate Profile"
      : "Candidate Profile";

  const skills = extractSkillsFromText(rawText);
  const education = extractEducationFromText(rawText);
  const past_companies = extractCompaniesFromText(rawText);
  const interests = extractInterestsFromText(rawText);
  const proof_of_work = extractProofOfWorkFromText(rawText, skills);

  const detectedCities: City[] = [];
  if (/bengaluru|bangalore/i.test(rawText)) detectedCities.push("Bengaluru");
  if (/mumbai/i.test(rawText)) detectedCities.push("Mumbai");
  if (/delhi|ncr|gurgaon|gurugram|noida/i.test(rawText)) detectedCities.push("Delhi NCR");
  if (/hyderabad/i.test(rawText)) detectedCities.push("Hyderabad");
  if (/remote/i.test(rawText) || detectedCities.length === 0) detectedCities.push("Remote");

  const defaultStages: Stage[] = ["Seed", "Series A", "Series B+"];

  return {
    id: `cand_${Date.now()}`,
    name: inferredName,
    email: emailMatch ? emailMatch[0] : "",
    headline:
      skills.length > 0
        ? `Builder • ${skills.slice(0, 5).join(", ")}`
        : "Full-Stack & AI Product Builder",
    education,
    past_companies,
    skills,
    interests: interests.length > 0 ? interests : ["AI Agents", "Developer Tools"],
    proof_of_work,
    target_cities: detectedCities.length > 0 ? detectedCities : ["Bengaluru", "Remote"],
    target_stages: defaultStages,
    raw_text: rawText.slice(0, 8000),
  };
}
