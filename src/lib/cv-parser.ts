import type { CandidateProfile, City, ProofOfWork, Stage } from "@/types/domain";
import { normalizeToken } from "@/lib/utils";

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "Next.js",
  "React",
  "React Native",
  "Tailwind CSS",
  "Node.js",
  "Python",
  "Go",
  "Rust",
  "Java",
  "C++",
  "C#",
  "Kotlin",
  "Swift",
  "SQL",
  "Solidity",
  "Flutter",
  "Vue",
  "Angular",
  "Svelte",
  "Express",
  "FastAPI",
  "Django",
  "Flask",
  "Spring Boot",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "ClickHouse",
  "Redis",
  "Prisma",
  "Elasticsearch",
  "Firebase",
  "Supabase",
  "Docker",
  "Kubernetes",
  "Terraform",
  "Linux",
  "CI/CD",
  "GitHub Actions",
  "Nginx",
  "gRPC",
  "Kafka",
  "RabbitMQ",
  "WebRTC",
  "WebSockets",
  "OAuth 2.0",
  "REST API",
  "GraphQL",
  "Playwright",
  "Cypress",
  "Jest",
  "Vitest",
  "PyTorch",
  "TensorFlow",
  "Keras",
  "Scikit-learn",
  "Hugging Face",
  "Transformers",
  "DINOv2",
  "LoRA",
  "QLoRA",
  "Fine-tuning",
  "Computer Vision",
  "OpenCV",
  "YOLO",
  "ONNX",
  "TensorRT",
  "CUDA",
  "LangChain",
  "LangGraph",
  "LlamaIndex",
  "RAG",
  "LLM Agents",
  "LLM",
  "NLP",
  "Deep Learning",
  "Machine Learning",
  "OpenAI API",
  "Gemini API",
  "Anthropic",
  "Groq",
  "Whisper",
  "vLLM",
  "Pinecone",
  "Qdrant",
  "FAISS",
  "ChromaDB",
  "Weights & Biases",
  "MLflow",
  "Pandas",
  "NumPy",
  "SciPy",
  "AWS",
  "AWS Lex",
  "AWS Translate",
  "AWS Polly",
  "AWS Lambda",
  "AWS Bedrock",
  "AWS S3",
  "AWS EC2",
  "AWS DynamoDB",
  "AWS SageMaker",
  "GCP",
  "Azure",
  "Vercel",
  "Cloudflare Workers",
  "OpenTelemetry",
  "Prometheus",
  "Grafana",
  "Observability",
  "Streaming",
  "Audio",
  "PDF",
  "Performance",
  "Accessibility",
  "Vector Search",
  "Search",
  "WebGL",
  "Three.js",
  "Product Management",
  "Product Design",
  "UI/UX",
  "Figma",
  "Design Systems",
  "User Research",
  "Wireframing",
  "Prototyping",
  "Roadmapping",
  "A/B Testing",
  "Framer",
  "Growth Marketing",
  "Performance Marketing",
  "SEO",
  "Content Marketing",
  "B2B Sales",
  "Enterprise Sales",
  "Account Management",
  "Cold Outbound",
  "Demand Generation",
  "Partnerships",
  "Customer Success",
  "HubSpot",
  "Salesforce",
  "CRM",
  "Copywriting",
  "Brand Strategy",
  "Social Media",
  "Data Analytics",
  "Business Intelligence",
  "Tableau",
  "Power BI",
  "Looker",
  "Mixpanel",
  "Amplitude",
  "Excel",
  "dbt",
  "Snowflake",
  "BigQuery",
  "Statistics",
  "Financial Modeling",
  "Accounting",
  "Corporate Finance",
  "FP&A",
  "Risk Management",
  "Compliance",
  "SOC 2",
  "Legal",
  "Contract Negotiation",
  "Operations",
  "Supply Chain",
  "Procurement",
  "Founder's Office",
  "Strategy",
  "Venture Capital",
  "Consulting",
  "Project Management",
  "Biotechnology",
  "Clinical Research",
  "Bioinformatics",
  "Mechanical Engineering",
  "CAD",
  "SolidWorks",
  "Hardware",
  "Embedded Systems",
  "Healthcare",
  "Public Policy",
  "Journalism",
  "Architecture",
  "Tally",
  "SAP",
  "Oracle ERP",
  "GST Compliance",
  "TDS",
  "Auditing",
  "Bank Reconciliation",
  "Budgeting",
  "Variance Analysis",
  "Go-To-Market Strategy",
  "Financial Statement Analysis",
  "SPSS",
  "Canva",
  "PowerPoint",
  "Pivot Tables",
];

const SKILL_ALIASES: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: "Scikit-learn", patterns: [/\bscikit-?learn\b/i, /\bsklearn\b/i] },
  { canonical: "Hugging Face", patterns: [/\bhugging\s*face\b/i] },
  { canonical: "PostgreSQL", patterns: [/\bpostgres(?:ql)?\b/i] },
  { canonical: "MongoDB", patterns: [/\bmongo(?:db)?\b/i] },
  { canonical: "Kubernetes", patterns: [/\bk8s\b/i, /\bkubernetes\b/i] },
  { canonical: "AWS Lex", patterns: [/\b(?:aws|amazon)\s+lex\b/i] },
  { canonical: "AWS Translate", patterns: [/\b(?:aws|amazon)\s+translate\b/i] },
  { canonical: "AWS Polly", patterns: [/\b(?:aws|amazon)\s+polly\b/i] },
  { canonical: "AWS Lambda", patterns: [/\b(?:aws|amazon)\s+lambda\b/i] },
  { canonical: "AWS S3", patterns: [/\b(?:aws|amazon)\s+s3\b/i] },
  { canonical: "AWS EC2", patterns: [/\b(?:aws|amazon)\s+ec2\b/i] },
  { canonical: "AWS DynamoDB", patterns: [/\b(?:aws|amazon)\s+dynamodb\b/i, /\bdynamodb\b/i] },
  { canonical: "AWS Bedrock", patterns: [/\b(?:aws|amazon)\s+bedrock\b/i] },
  { canonical: "AWS SageMaker", patterns: [/\b(?:aws|amazon)\s+sagemaker\b/i, /\bsagemaker\b/i] },
  { canonical: "C++", patterns: [/(?:^|[\s,/(|])c\+\+(?=$|[\s,/)|.])/i] },
  { canonical: "C#", patterns: [/(?:^|[\s,/(|])c#(?=$|[\s,/)|.])/i] },
  { canonical: "Go", patterns: [/\bGolang\b/i, /(?:^|[\s,/(|])Go(?=$|[\s,/)|.])/] },
  { canonical: "UI/UX", patterns: [/\bui\s*\/\s*ux\b/i, /\bux\s+design\b/i, /\bui\s+design\b/i] },
  { canonical: "Product Management", patterns: [/\bproduct\s+manager\b/i, /\bproduct\s+management\b/i] },
  { canonical: "FP&A", patterns: [/\bfp\s*&\s*a\b/i, /\bfinance planning and analysis\b/i] },
  { canonical: "SOC 2", patterns: [/\bsoc\s*2\b/i] },
  { canonical: "Founder's Office", patterns: [/\bfounder'?s\s+office\b/i, /\bchief\s+of\s+staff\b/i] },
  { canonical: "GST Compliance", patterns: [/\bgst\b/i] },
  { canonical: "TDS", patterns: [/\btds\b/i] },
  { canonical: "Auditing", patterns: [/\baudit(?:ing|s)?\b/i] },
  { canonical: "Bank Reconciliation", patterns: [/\breconciliation/i] },
  { canonical: "Go-To-Market Strategy", patterns: [/\bgo[\s-]*to[\s-]*market\b/i, /\bgtm\b/i] },
  { canonical: "Budgeting", patterns: [/\bbudget(?:ing|s)?\b/i] },
  { canonical: "Oracle ERP", patterns: [/\boracle\b/i] },
  { canonical: "Pivot Tables", patterns: [/\bpivot\s*tables?\b/i] },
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
  "Computer Vision",
  "Applied AI",
  "Machine Learning",
  "Cloud Engineering",
  "Full-Stack Engineering",
  "Multilingual AI",
  "Edge AI",
  "Growth & GTM",
  "B2B Sales",
  "Brand & Marketing",
  "Design Systems",
  "Data Analytics",
  "Corporate Finance",
  "Strategy & Operations",
  "Founder's Office",
  "Healthcare & Biotech",
  "Climate & Hardware",
];

const EDUCATION_PATTERNS = [
  /\b(IIT\s+(?:Bombay|Delhi|Madras|Kanpur|Kharagpur|Roorkee|Guwahati|Jodhpur|Hyderabad|BHU|Indore))\b/gi,
  /\b(BITS\s+Pilani(?:\s+(?:Goa|Hyderabad))?)\b/gi,
  /\b(IIIT\s+(?:Hyderabad|Delhi|Allahabad|Bangalore))\b/gi,
  /\b(NIT\s+(?:Surathkal|Trichy|Warangal|Calicut|Surat|Rourkela|Allahabad))\b/gi,
  /\b(IIM\s+(?:Ahmedabad|Bangalore|Calcutta|Lucknow))\b/gi,
  /\b(Delhi\s+Technological\s+University(?:\s*\([^)]+\))?|DTU|NSUT|SRCC|Shri\s+Ram\s+College\s+of\s+Commerce|NMIMS|Symbiosis|Christ\s+University|Ashoka\s+University|St\.?\s*Stephen'?s\s+College)\b/gi,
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

type ResumeSectionType =
  | "header"
  | "summary"
  | "education"
  | "skills"
  | "projects"
  | "publications"
  | "experience"
  | "achievements"
  | "certifications"
  | "other";

interface ResumeSection {
  type: ResumeSectionType;
  heading: string;
  lines: string[];
}

interface ProjectBlock {
  header?: string;
  explicitStackLine?: string;
  bullets: string[];
  sectionType: ResumeSectionType;
}

const BULLET_PREFIX_RE = /^(?:[•●▪▫◦‣⁃]|[-–—*]\s+|\d+[.)]\s+)/;
const DANGLING_END_WORD_RE =
  /\b(?:a|an|the|of|in|on|for|to|with|by|and|or|using|via|at|as|that|which|into|from|across|under|over|between|through)$/i;
const TRAILING_TITLE_STOPWORD_RE =
  /\s+\b(?:a|an|the|that|which|for|of|with|using|via|in|on|to|and|or|by|into|from|at|as)$/i;
const TERMINAL_PUNCT_RE = /[.!?]["')\]]*$/;
const ACTION_VERB_START_RE =
  /^(?:Built|Rebuilt|Achieved|Developed|Created|Implemented|Engineered|Designed|Redesigned|Trained|Led|Worked|Used|Shipped|Reduced|Improved|Optimized|Automated|Deployed|Maintained|Collaborated|Researched|Analyzed|Analysed|Integrated|Managed|Architected|Launched|Constructed|Conducted|Prepared|Supported|Assisted|Provided|Evaluated|Reviewed|Executed|Negotiated|Drafted|Delivered|Coordinated|Spearheaded|Streamlined|Formulated|Authored|Published|Modeled|Modelled|Established|Tested|Validated|Audited|Examined|Verified)\b/i;
const BIO_OR_DEGREE_NOISE_RE =
  /\b(?:B\.?Tech|M\.?Tech|B\.?E\.?|B\.?Sc|M\.?Sc|CGPA|GPA|student\s*\(?\d{4}\)?|focused\s+on\s+applied|passionate\s+about|seeking\s+(?:an?|full-time|intern)|looking\s+for)\b/i;
const SKILL_CATEGORY_LINE_RE =
  /^(?:Languages|Programming\s+Languages|Frameworks|Libraries|Databases|Tools|Developer\s+Tools|Cloud|Coursework|Relevant\s+Coursework|Soft\s+Skills|Technical\s+Skills)\s*:/i;
const QUANT_METRIC_RE =
  /(\d+(?:\.\d+)?\s*(?:%|x\b|ms\b|fps\b|mb\b|gb\b|k\b|m\b|hrs?\b|hours?\b|crore\b|lakh\b)|₹\s*\d+|\bmacro-?f1\b|\bf1\b|\baccuracy\b|\blatency\b|\bthroughput\b|\bparameters\b|\bunseen\b|\blanguages\b|\breduction\b|\busers\b|\brequests\b|\bregressions\b|\bpipeline\b|\bbenchmark\b|\bshipped\b|\bbuilt\b|\breduced\b|\bcut\b|\btrained\b|\bdeployed\b|\bsavings\b|\brevenue\b|\breconciliation\b|\baudit\b|\bcapex\b|\bopex\b|\bbudget\b|\bforecasting\b|\bpercentile\b|\bmembers\b|\bapplications\b|\bdelegates\b|\bclients\b)/i;
const STRICT_QUANT_RE =
  /(\d+(?:\.\d+)?\s*(?:%|x\b|ms\b|fps\b|k\b|m\b|crore\b|lakh\b)|₹\s*\d+|\bmacro-?f1\b|\bf1\b|\baccuracy\b|\blatency\b|\bthroughput\b|\bparameters\b|\bunseen\b|\blanguages\b|\bregressions\b|\busers\b|\brequests\b|\bsavings\b|\brevenue\b|\breconciliation\b|\bpercentile\b|\bmembers\b|\bapplications\b)/i;

const CANONICAL_SKILL_LOOKUP = new Map(KNOWN_SKILLS.map((s) => [s.toLowerCase(), s]));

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

const FREEFORM_SKILL_NOISE_RE =
  /^(?:communication|team\s*work|teamwork|leadership|hardworking|problem\s*solving|time\s*management|adaptability|critical\s*thinking|interpersonal|soft\s*skills?|ms\s*office(?:\s*suite)?|word|english|hindi|languages?|tools?|skills?|other)$/i;

export function extractSkillsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const normalizedText = ` ${normalizeToken(text)} `;
  const found: string[] = [];

  for (const alias of SKILL_ALIASES) {
    if (alias.patterns.some((p) => p.test(text))) {
      found.push(alias.canonical);
    }
  }

  for (const skill of KNOWN_SKILLS) {
    if (skill === "Go" || skill === "C++" || skill === "C#") continue;
    const skillLower = skill.toLowerCase();
    const escaped = skillLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (regex.test(lower) || normalizedText.includes(` ${normalizeToken(skill)} `)) {
      found.push(skill);
    }
  }

  // Contextual AWS shorthand resolution ("Lex for conversation, Translate for multilingual...")
  const hasCloudOrAwsContext =
    /\b(?:aws|amazon|cloud|chatbot|serverless|lex|translate|polly|lambda|s3|ec2|dynamodb)\b/i.test(
      text
    );
  if (hasCloudOrAwsContext) {
    if (/(?:^|[\s,/(|])Lex(?=$|[\s,/)|.,;])/.test(text)) found.push("AWS Lex");
    if (/(?:^|[\s,/(|])Translate(?=$|[\s,/)|.,;])/.test(text)) found.push("AWS Translate");
    if (/(?:^|[\s,/(|])Polly(?=$|[\s,/)|.,;])/.test(text)) found.push("AWS Polly");
    if (/(?:^|[\s,/(|])Lambda(?=$|[\s,/)|.,;])/.test(text)) found.push("AWS Lambda");
  }

  // Universal skill-section parser: extracts unlisted tools & domain competencies from ANY field
  const sections = segmentResumeSections(normalizeResumeText(text));
  for (const sec of sections) {
    if (sec.type !== "skills") continue;
    for (const rawLine of sec.lines) {
      if (!rawLine) continue;
      const strippedLine = rawLine
        .replace(/^(?:[A-Za-z][A-Za-z\s&/]{2,28}):\s*/i, "")
        .replace(/MS\s+Office\s+Suite\s*\(([^)]+)\)/gi, "$1");
      const commaParts = strippedLine.split(/[,|;•●]+/);
      for (const part of commaParts) {
        const trimmedPart = part.replace(/^[()\[\]\s]+|[()\[\]\s.]+$/g, "").trim();
        if (!trimmedPart) continue;
        if (CANONICAL_SKILL_LOOKUP.has(trimmedPart.toLowerCase())) {
          found.push(CANONICAL_SKILL_LOOKUP.get(trimmedPart.toLowerCase())!);
          continue;
        }
        const slashParts = trimmedPart.includes("/") ? trimmedPart.split("/") : [trimmedPart];
        for (const sub of slashParts) {
          const clean = sub.replace(/\s+/g, " ").trim();
          if (
            !clean ||
            clean.length < 2 ||
            clean.length > 36 ||
            !/[A-Za-z]/.test(clean) ||
            /^\d+(?:\.\d+)?$/.test(clean) ||
            clean.split(/\s+/).length > 4 ||
            FREEFORM_SKILL_NOISE_RE.test(clean)
          ) {
            continue;
          }
          const canonical = CANONICAL_SKILL_LOOKUP.get(clean.toLowerCase());
          found.push(canonical ?? clean);
        }
      }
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

  // Universal education-section parser for any college/university worldwide
  const sections = segmentResumeSections(normalizeResumeText(text));
  for (const sec of sections) {
    if (sec.type !== "education") continue;
    for (const line of sec.lines) {
      if (!line || /\b(?:class\s*(?:x|xii|10|12)\b|cbse\b|icse\b|matriculation|senior secondary)/i.test(line)) {
        continue;
      }
      const instMatch = line.match(
        /\b((?:NLU|AIIMS|NID|NIFT|IISc|IIM|IIT|BITS|NIT|IIIT)\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?|[A-Z][A-Za-z.&'\s-]{1,52}?\b(?:University|Institute|College|Academy|School of [A-Za-z\s]+)\b(?:\s+of\s+[A-Z][A-Za-z]+|\s+[A-Z][A-Za-z]+){0,2})/
      );
      if (instMatch?.[1]) {
        const cleaned = instMatch[1]
          .replace(/^(?:Education|Degree|B\.?Tech|M\.?Tech|BBA|B\.?Com|B\.?A\.?|B\.?Des|MBA|LLB|MBBS|B\.?Pharm)\s*[:-]?\s*/i, "")
          .trim();
        if (cleaned.length >= 4 && cleaned.length <= 72) {
          found.push(cleaned);
        }
      }
    }
  }

  const fullDegreeMatch = text.match(
    /\b((?:B\.?Tech|M\.?Tech|B\.?E\.?|B\.?Sc|M\.?Sc|BBA|B\.?B\.?A\.?|B\.?Com|B\.?A\.?|B\.?Des|M\.?Des|LL\.?B|LL\.?M|MBBS|B\.?Pharm|M\.?Pharm|MBA|M\.?B\.?A\.?|PGDM|Ph\.?D|Bachelor\s+of\s+[A-Za-z\s]{4,36})\s*(?:\([^)]+\)\s*)?(?:(?:in|with)\s+[A-Za-z&,\s]{2,40})?)(?=\s*(?:student|\(\d{4}\)|20\d{2}|focused|,|\||$|\n))/i
  );
  if (fullDegreeMatch && found.length === 0) {
    found.push(fullDegreeMatch[1].trim());
  } else if (/\bB\.?Tech\b|\bB\.?E\.?\b/i.test(text) && found.length === 0) {
    found.push("B.Tech Computer Science");
  }
  return uniqueMatches(found);
}

const NON_COMPANY_TITLE_RE =
  /\b(?:intern|analyst|associate|manager|engineer|developer|designer|consultant|fellow|lead|coordinator|head|president|officer|executive|representative|volunteer|researcher|tutor|assistant|department|present|current|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i;

export function extractCompaniesFromText(text: string): string[] {
  const found: string[] = [];
  for (const company of COMPANY_PATTERNS) {
    const escaped = company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(text)) {
      found.push(company);
    }
  }

  // Universal experience-section header extraction ("Role at Acme", "Role - Acme", "Role, Acme, City")
  const sections = segmentResumeSections(normalizeResumeText(text));
  for (const sec of sections) {
    if (sec.type !== "experience") continue;
    for (const rawLine of sec.lines) {
      const line = rawLine.replace(BULLET_PREFIX_RE, "").trim();
      if (!line || line.length > 130 || TERMINAL_PUNCT_RE.test(line)) continue;

      const atOrDash = line.match(
        /\b(?:at|@)\s+([A-Z][A-Za-z0-9.&'()\s-]{1,45}?)(?=\s*(?:[,|(—–]|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{4}|Present)\b|$))/
      );
      if (atOrDash?.[1]) {
        const candidateCo = atOrDash[1].trim();
        if (
          candidateCo.length >= 2 &&
          candidateCo.length <= 48 &&
          candidateCo.split(/\s+/).length <= 5 &&
          !NON_COMPANY_TITLE_RE.test(candidateCo)
        ) {
          found.push(candidateCo);
          continue;
        }
      }

      const sepSplit = line
        .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}.*$/i, "")
        .split(/\s*[—–\-|,]\s*/);
      if (sepSplit.length >= 2) {
        for (const seg of sepSplit) {
          const cleanSeg = seg.replace(/\([^)]*\)/g, "").trim();
          if (
            cleanSeg.length >= 2 &&
            cleanSeg.length <= 45 &&
            /^[A-Z]/.test(cleanSeg) &&
            cleanSeg.split(/\s+/).length <= 5 &&
            !NON_COMPANY_TITLE_RE.test(cleanSeg)
          ) {
            found.push(cleanSeg);
            break;
          }
        }
      }
    }
  }

  return uniqueMatches(found);
}

export function extractInterestsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found = KNOWN_INTERESTS.filter((interest) => lower.includes(interest.toLowerCase()));
  return uniqueMatches(found);
}

function normalizeResumeText(rawText: string): string {
  return rawText
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b\u200c\u200d\ufeff]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00ad\s*\n\s*/g, "")
    .replace(/([a-z]{2,})-\n([a-z]{2,})/g, "$1$2")
    .replace(/([.!?])\s+([•●▪▫◦‣⁃])\s+/g, "$1\n$2 ")
    .replace(/[ \t]+\n/g, "\n");
}

function classifyHeading(candidate: string): ResumeSectionType | null {
  const cleaned = candidate
    .replace(/^[\s•●▪▫◦‣⁃\-_*#|]+/, "")
    .replace(/[:\-–—_|\s]+$/, "")
    .trim();
  if (!cleaned || cleaned.length > 48) return null;

  if (/^(?:summary|professional summary|executive summary|profile|about(?: me)?|career objective|objective)$/i.test(cleaned)) {
    return "summary";
  }
  if (/^(?:education|academic background|academics|academic qualifications|qualifications)$/i.test(cleaned)) {
    return "education";
  }
  if (/^(?:skills|technical skills|technical and soft skills|skills & tools|skills & competencies|key skills|core competencies|areas of expertise|domain expertise|tech stack|technologies|tools & technologies|tools & software|programming languages)$/i.test(cleaned)) {
    return "skills";
  }
  if (/^(?:projects|key projects|selected projects|technical projects|personal projects|academic projects|featured projects|notable projects|engineering projects|side projects|open source(?:\s+projects)?|portfolio|case studies|selected work|design projects|research projects)$/i.test(cleaned)) {
    return "projects";
  }
  if (/^(?:publications|research|research & publications|papers|research work)$/i.test(cleaned)) {
    return "publications";
  }
  if (/^(?:experience|work experience|professional experience|internships?|employment(?: history)?|work history|positions of responsibility|leadership|leadership experience|clinical experience|consulting experience|work & internships)$/i.test(cleaned)) {
    return "experience";
  }
  if (/^(?:achievements|honors(?: & awards)?|awards|hackathons?|competitions|accomplishments|academic achievements|extra-?curricular(?: activities(?: (?:&|and) achievements?)?)?)$/i.test(cleaned)) {
    return "achievements";
  }
  if (/^(?:certifications?|licenses?(?: & certifications?)?|courses?)$/i.test(cleaned)) {
    return "certifications";
  }
  return null;
}

function segmentResumeSections(normalizedText: string): ResumeSection[] {
  const rawLines = normalizedText.split("\n").map((l) => l.replace(/\s+/g, " ").trim());
  const sections: ResumeSection[] = [{ type: "header", heading: "", lines: [] }];

  for (const line of rawLines) {
    if (!line) {
      sections[sections.length - 1].lines.push("");
      continue;
    }

    const standaloneType = classifyHeading(line);
    if (standaloneType) {
      sections.push({ type: standaloneType, heading: line, lines: [] });
      continue;
    }

    const inlineMatch = line.match(/^([A-Za-z][A-Za-z\s&/]{2,28}):\s*(.+)$/);
    if (inlineMatch) {
      const inlineType = classifyHeading(inlineMatch[1]);
      if (inlineType) {
        sections.push({ type: inlineType, heading: inlineMatch[1], lines: [inlineMatch[2].trim()] });
        continue;
      }
    }

    sections[sections.length - 1].lines.push(line);
  }

  return sections;
}

function hasProjectHeaderShape(line: string): boolean {
  if (!line || BULLET_PREFIX_RE.test(line) || line.length > 125) return false;
  if (/\s\|\s/.test(line)) return true;
  if (
    /^[A-Z0-9]/.test(line) &&
    /(?:\b(?:19|20)\d{2}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4}\b|\bPresent\b)/i.test(
      line
    ) &&
    !TERMINAL_PUNCT_RE.test(line)
  ) {
    return true;
  }
  if (
    /^[A-Z0-9]/.test(line) &&
    /\b(?:GitHub|Live|Demo|Paper|Code)\b/i.test(line) &&
    (/\|/.test(line) || /\([^)]{2,50}\)/.test(line))
  ) {
    return true;
  }
  return false;
}

function unwrapSectionLines(lines: string[]): Array<{ text: string; isBullet: boolean }> {
  const out: Array<{ text: string; isBullet: boolean; endsParagraph: boolean }> = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw) {
      if (out.length > 0) {
        out[out.length - 1].endsParagraph = true;
      }
      continue;
    }

    const isBullet = BULLET_PREFIX_RE.test(raw);
    const cleaned = raw.replace(BULLET_PREFIX_RE, "").trim();
    if (!cleaned) continue;

    if (isBullet) {
      out.push({ text: cleaned, isBullet: true, endsParagraph: false });
      continue;
    }

    const prev = out[out.length - 1];
    if (!prev) {
      out.push({ text: cleaned, isBullet: false, endsParagraph: false });
      continue;
    }

    const prevText = prev.text;
    const prevEndsSentence = TERMINAL_PUNCT_RE.test(prevText);
    const prevDanglingPunct = /[,;:\-(]$/.test(prevText);
    const prevDanglingWord = DANGLING_END_WORD_RE.test(prevText);
    const currStartsContinuation = /^[a-z0-9)%+,/]/.test(cleaned);
    const prevIsHeader = !prev.isBullet && hasProjectHeaderShape(prevText);
    const currIsHeader = hasProjectHeaderShape(cleaned);
    const currIsStackLabel = /^(?:tech\s*stack|stack|tools|technologies)\s*:/i.test(cleaned);

    const shouldMerge =
      !prevEndsSentence &&
      !currIsStackLabel &&
      !prevIsHeader &&
      !currIsHeader &&
      (!prev.endsParagraph || prevDanglingPunct || prevDanglingWord || currStartsContinuation) &&
      (prevDanglingPunct || prevDanglingWord || currStartsContinuation || prevText.length < 130);

    if (shouldMerge) {
      prev.text = `${prevText} ${cleaned}`.replace(/\s+/g, " ").trim();
      prev.endsParagraph = false;
    } else {
      out.push({ text: cleaned, isBullet: false, endsParagraph: false });
    }
  }

  return out.map(({ text, isBullet }) => ({ text, isBullet }));
}

function isNonProjectNoise(text: string): boolean {
  const clean = text.trim();
  if (!clean || clean.length < 18) return true;
  if (SKILL_CATEGORY_LINE_RE.test(clean)) return true;
  if (BIO_OR_DEGREE_NOISE_RE.test(clean) && !hasProjectHeaderShape(clean)) return true;
  return false;
}

function cleanHeaderTitle(header: string): string {
  let title = header.split("|")[0].trim();
  // Strip trailing year / date ranges like "2025", "Jan 2024 - Present", "(2025)"
  title = title
    .replace(
      /\s*(?:\(?\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4}\s*(?:[-–—]\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}))?\s*\)?|\(?\s*(?:19|20)\d{2}\s*(?:[-–—]\s*(?:Present|Current|(?:19|20)\d{2}))?\s*\)?)\s*$/i,
      ""
    )
    .trim();
  // Strip trailing parenthetical links or pure skill lists
  title = title
    .replace(/\s*\((?:GitHub|Live|Demo|Link|Code|Paper|Python|PyTorch|AWS[^)]*)\)\s*$/i, "")
    .trim();
  if (title.length > 68) {
    const dashSplit = title.split(/\s+[—–-]\s+/);
    if (dashSplit[0] && dashSplit[0].trim().length >= 4 && dashSplit[0].trim().length <= 55) {
      title = dashSplit[0].trim();
    }
  }
  return title.slice(0, 72).trim() || "Shipped Project";
}

function toCleanTitleCase(phrase: string): string {
  const lowerWords = new Set(["a", "an", "the", "of", "in", "on", "for", "to", "with", "and", "or", "via"]);
  return phrase
    .split(/\s+/)
    .map((word, idx) => {
      if (!word) return word;
      if (/[A-Z]{2,}|\d/.test(word)) return word;
      const lower = word.toLowerCase();
      if (idx > 0 && lowerWords.has(lower)) return lower;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function synthesizeBulletTitle(bullet: string): string {
  const trimmed = bullet.trim();

  // Named project right after an action verb (e.g. "Built CropGuard v3, a ...")
  const namedMatch = trimmed.match(
    /^(?:Built|Developed|Created|Engineered|Designed|Implemented|Shipped|Architected|Launched)\s+([A-Z][A-Za-z0-9.+-]*(?:\s+v\d+(?:\.\d+)?)?)(?=\s*[,—–:-]|\s+(?:a|an|for|using|with|that|which)\b)/
  );
  if (
    namedMatch &&
    namedMatch[1] &&
    !/^(?:The|An?|End|Real|Full|High|Low|Fast|Multi|Open|Custom|Cloud|Deep|Smart|Auto)\b/.test(
      namedMatch[1]
    )
  ) {
    return namedMatch[1].trim();
  }

  // Strip leading action verb + article and stop cleanly before subordinate clause
  let core = trimmed
    .replace(
      /^(?:Built|Developed|Created|Engineered|Designed|Implemented|Shipped|Architected|Trained|Launched|Constructed|Achieved|Reduced|Improved|Cut)\s+(?:a|an|the)?\s*/i,
      ""
    )
    .trim();

  const clauseBoundary = core.search(
    /\s+(?:that|which|using|via|with|to|for|achieving|reducing|cutting|improving|enabling|supporting|capable|by|on|in|where)\b|[,;.]|\s+[—–-]\s+/i
  );
  if (clauseBoundary > 3) {
    core = core.slice(0, clauseBoundary).trim();
  }

  let prevLen = -1;
  while (core.length !== prevLen) {
    prevLen = core.length;
    core = core.replace(TRAILING_TITLE_STOPWORD_RE, "").trim();
  }

  const words = core.split(/\s+/).filter(Boolean);
  if (words.length >= 1 && words.length <= 6 && core.length <= 56) {
    return toCleanTitleCase(core);
  }
  if (words.length > 6) {
    return toCleanTitleCase(words.slice(0, 5).join(" "));
  }
  return "Shipped Project";
}

function extractExplicitStackTokens(block: ProjectBlock): string[] {
  const candidates: string[] = [];
  if (block.header) {
    const pipeParts = block.header.split("|").slice(1);
    for (const part of pipeParts) {
      candidates.push(...part.split(/[,/•&]/));
    }
    const parenMatches = block.header.match(/\(([^)]{2,90})\)/g) ?? [];
    for (const paren of parenMatches) {
      const inner = paren.slice(1, -1);
      if (inner.includes(",") || inner.includes("/")) {
        candidates.push(...inner.split(/[,/•&]/));
      }
    }
  }
  if (block.explicitStackLine) {
    const afterColon = block.explicitStackLine.replace(
      /^(?:tech\s*stack|stack|tools|technologies)\s*:\s*/i,
      ""
    );
    candidates.push(...afterColon.split(/[,/•|]/));
  }

  const clean: string[] = [];
  for (const raw of candidates) {
    const token = raw.replace(/\s+/g, " ").trim();
    if (!token || token.length < 2 || token.length > 32) continue;
    if (
      /^(?:\d{4}(?:\s*[-–—]\s*(?:\d{4}|Present|Current))?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{4}.*|Present|Current|GitHub|GitLab|Live|Demo|Link|Paper|Code|Repo|Deployed)$/i.test(
        token
      )
    ) {
      continue;
    }
    const canonical = CANONICAL_SKILL_LOOKUP.get(token.toLowerCase());
    clean.push(canonical ?? token);
  }

  return uniqueMatches(clean);
}

function scoreBulletImpact(bullet: string): number {
  let score = 0;
  if (STRICT_QUANT_RE.test(bullet)) score += 5;
  else if (QUANT_METRIC_RE.test(bullet)) score += 3;
  if (ACTION_VERB_START_RE.test(bullet)) score += 2;
  if (extractSkillsFromText(bullet).length > 0) score += 2;
  if (bullet.length >= 45 && bullet.length <= 240) score += 1;
  return score;
}

function formatMetricSummary(bullets: string[]): string {
  if (bullets.length === 0) return "";
  const ranked = [...bullets].sort((a, b) => scoreBulletImpact(b) - scoreBulletImpact(a));
  const best = ranked[0].trim();
  const second = ranked[1]?.trim();

  let combined = best;
  if (second && best.length + second.length + 1 <= 300 && scoreBulletImpact(second) >= 4) {
    const firstWithPunct = TERMINAL_PUNCT_RE.test(best) ? best : `${best}.`;
    combined = `${firstWithPunct} ${second}`;
  }

  if (combined.length > 320) {
    const sentenceEnd = combined.slice(0, 320).lastIndexOf(". ");
    if (sentenceEnd >= 60) {
      return combined.slice(0, sentenceEnd + 1).trim();
    }
  }
  return combined;
}

function extractProofFromSection(section: ResumeSection): ProofOfWork[] {
  const items = unwrapSectionLines(section.lines);
  const blocks: ProjectBlock[] = [];
  let currentBlock: ProjectBlock | null = null;

  const flushBlock = () => {
    if (currentBlock) {
      if (currentBlock.bullets.length === 0 && currentBlock.header) {
        // Narrative line without bullet children -> evaluate as standalone bullet
        if (!isNonProjectNoise(currentBlock.header)) {
          blocks.push({
            bullets: [currentBlock.header],
            explicitStackLine: currentBlock.explicitStackLine,
            sectionType: currentBlock.sectionType,
          });
        }
      } else if (currentBlock.bullets.length > 0) {
        blocks.push(currentBlock);
      }
      currentBlock = null;
    }
  };

  for (const item of items) {
    const line = item.text;
    if (/^(?:tech\s*stack|stack|tools|technologies)\s*:/i.test(line)) {
      if (currentBlock) {
        currentBlock.explicitStackLine = line;
      }
      continue;
    }

    if (item.isBullet) {
      if (isNonProjectNoise(line)) continue;

      // Check inline project format: "OpusStream: Built a sub-300ms..." or "CropGuard v3 — ..."
      const inlineProj = line.match(/^([^:—–\n]{2,55}?)(?::|\s+[—–-]\s+)\s*(.{15,})$/);
      if (
        inlineProj &&
        inlineProj[1].split(/\s+/).length <= 6 &&
        !ACTION_VERB_START_RE.test(inlineProj[1].trim()) &&
        !/%/.test(inlineProj[1]) &&
        !BIO_OR_DEGREE_NOISE_RE.test(inlineProj[1])
      ) {
        flushBlock();
        blocks.push({
          header: inlineProj[1].trim(),
          bullets: [inlineProj[2].trim()],
          sectionType: section.type,
        });
        continue;
      }

      if (currentBlock) {
        currentBlock.bullets.push(line);
      } else {
        // Standalone un-headed bullet inside a Projects/Experience list
        blocks.push({
          bullets: [line],
          sectionType: section.type,
        });
      }
      continue;
    }

    // Non-bullet line
    if (isNonProjectNoise(line)) {
      flushBlock();
      continue;
    }

    const looksLikeNarrativeParagraph =
      line.length > 105 && !hasProjectHeaderShape(line) && TERMINAL_PUNCT_RE.test(line);

    if (looksLikeNarrativeParagraph) {
      flushBlock();
      blocks.push({
        bullets: [line],
        sectionType: section.type,
      });
    } else {
      flushBlock();
      currentBlock = {
        header: line,
        bullets: [],
        sectionType: section.type,
      };
    }
  }
  flushBlock();

  const out: ProofOfWork[] = [];
  for (const block of blocks) {
    const combinedText = [block.header ?? "", ...block.bullets].join(" ");
    if (isNonProjectNoise(combinedText)) continue;

    // Require quantitative or descriptive experience-deliverable signal across any domain
    const hasSignal =
      block.sectionType === "projects" ||
      block.sectionType === "publications" ||
      QUANT_METRIC_RE.test(combinedText) ||
      (block.sectionType === "experience" &&
        Boolean(block.header) &&
        block.bullets.some((b) => b.length >= 38 && ACTION_VERB_START_RE.test(b.trim())));
    if (!hasSignal) continue;

    const metric = formatMetricSummary(block.bullets);
    if (!metric || metric.length < 18) continue;

    const title = block.header
      ? cleanHeaderTitle(block.header)
      : synthesizeBulletTitle(metric);

    const explicitTokens = extractExplicitStackTokens(block);
    const extractedSkills = extractSkillsFromText(
      [block.header ?? "", block.explicitStackLine ?? "", ...block.bullets].join(" ")
    );
    const stack = uniqueMatches([...explicitTokens, ...extractedSkills]).slice(0, 6);

    out.push({
      id: `pow_cv_${out.length + 1}`,
      title,
      metric,
      stack,
    });
  }

  return out;
}

function titleTokenOverlap(a: string, b: string): number {
  const stop = new Set(["the", "a", "an", "for", "and", "or", "in", "of", "on", "v1", "v2", "v3"]);
  const tokensA = new Set(
    normalizeToken(a)
      .split(/\s+/)
      .filter((t) => t.length > 1 && !stop.has(t))
  );
  const tokensB = new Set(
    normalizeToken(b)
      .split(/\s+/)
      .filter((t) => t.length > 1 && !stop.has(t))
  );
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

export function extractProofOfWorkFromText(
  text: string,
  _fallbackSkills: string[] = []
): ProofOfWork[] {
  void _fallbackSkills;
  const normalized = normalizeResumeText(text);
  const sections = segmentResumeSections(normalized);

  const priorityOrder: ResumeSectionType[] = [
    "projects",
    "publications",
    "experience",
    "achievements",
  ];

  const candidates: ProofOfWork[] = [];
  for (const targetType of priorityOrder) {
    for (const sec of sections) {
      if (sec.type === targetType) {
        candidates.push(...extractProofFromSection(sec));
      }
    }
  }

  // Fallback only if zero project/publication/experience/achievement sections existed in text
  const hadStructuredWorkSection = sections.some((s) => priorityOrder.includes(s.type));
  if (!hadStructuredWorkSection) {
    for (const sec of sections) {
      if (sec.type === "header" || sec.type === "other") {
        candidates.push(...extractProofFromSection(sec));
      }
    }
  }

  const deduped: ProofOfWork[] = [];
  const seenNumbers = new Set<string>();

  for (const item of candidates) {
    const isDuplicateTitle = deduped.some(
      (existing) => titleTokenOverlap(existing.title, item.title) >= 0.6
    );
    if (isDuplicateTitle) continue;

    const distinctiveMetricNums =
      item.metric.match(/\b\d{2,}(?:\.\d+)?%|\b\d+(?:\.\d+)?ms\b|\b\d{1,3},\d{3}\b/gi) ?? [];
    const overlapsDistinctMetric =
      distinctiveMetricNums.length > 0 &&
      distinctiveMetricNums.some((num) => seenNumbers.has(num.toLowerCase()));
    if (overlapsDistinctMetric) continue;

    distinctiveMetricNums.forEach((num) => seenNumbers.add(num.toLowerCase()));
    deduped.push({
      ...item,
      id: `pow_cv_${deduped.length + 1}`,
    });

    if (deduped.length >= 6) break;
  }

  return deduped;
}

// GUARD redos-email-regex (S08)
function extractFirstEmailLinear(text: string): string {
  const localCharRe = /^[A-Za-z0-9._%+-]$/;
  const domainCharRe = /^[A-Za-z0-9.-]$/;
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const at = text.indexOf("@", searchFrom);
    if (at === -1) return "";
    let start = at - 1;
    let stepsLeft = 0;
    while (start >= 0 && stepsLeft < 64 && localCharRe.test(text[start])) {
      start -= 1;
      stepsLeft += 1;
    }
    const local = text.slice(start + 1, at);
    let end = at + 1;
    let stepsRight = 0;
    while (end < text.length && stepsRight < 253 && domainCharRe.test(text[end])) {
      end += 1;
      stepsRight += 1;
    }
    const domain = text.slice(at + 1, end);
    if (
      local.length >= 1 &&
      domain.length >= 4 &&
      domain.includes(".") &&
      /\.[A-Za-z]{2,24}$/.test(domain)
    ) {
      return `${local}@${domain}`;
    }
    searchFrom = at + 1;
  }
  return "";
}
// END GUARD redos-email-regex

function inferResumeProfileMeta(
  rawText: string,
  skills: string[]
): { trackLabel: string; headlineSkills: string[]; defaultInterests: string[] } {
  const lower = rawText.toLowerCase();

  const buckets = [
    {
      key: "finance",
      label: "Finance, FP&A & Ops",
      re: /\b(bba|b\.com|mba|fp&a|finance planning|financial modeling|financial statement|gst|tds|audit|tally|sap|oracle|reconciliation|capex|opex|budget|variance|accounting|tax|itr|chartered accountant)\b/gi,
      priorityRe: /\b(fp&a|financial|gst|tds|audit|tally|sap|oracle|reconciliation|budget|variance|accounting|compliance|operations|strategy|founder'?s office|excel|power bi|tableau|sql)\b/i,
      interests: ["Corporate Finance", "Fintech", "Strategy & Operations"],
    },
    {
      key: "gtm",
      label: "Growth, Strategy & GTM",
      re: /\b(go[- ]?to[- ]?market|gtm|growth marketing|performance marketing|seo|content marketing|b2b sales|enterprise sales|outbound|partnerships|customer success|brand marketing|consulting|crm|hubspot|salesforce)\b/gi,
      priorityRe: /\b(go-to-market|growth|marketing|seo|content|sales|partnerships|customer success|consulting|strategy|crm|power bi|tableau|canva|sql)\b/i,
      interests: ["Growth & GTM", "B2B Sales", "Brand & Marketing"],
    },
    {
      key: "design",
      label: "Product & Design",
      re: /\b(figma|adobe xd|sketch|motion graphics|lottie|product design|ui\/ux|user research|design systems|wireframing|prototyping|framer)\b/gi,
      priorityRe: /\b(figma|adobe xd|product design|ui\/ux|user research|design systems|wireframing|prototyping|motion graphics|lottie|framer)\b/i,
      interests: ["Product Design", "Design Systems"],
    },
    {
      key: "data",
      label: "Data & Business Analytics",
      re: /\b(data analytics|business intelligence|tableau|power bi|looker|mixpanel|amplitude|dbt|snowflake|bigquery|predictive modelling|spss|stata|statistics|sql)\b/gi,
      priorityRe: /\b(sql|power bi|tableau|data analytics|business intelligence|spss|stata|excel|python|statistics)\b/i,
      interests: ["Data Analytics", "Fintech"],
    },
    {
      key: "hr_people",
      label: "People Ops & Talent",
      re: /\b(talent acquisition|recruiting|hrbp|human resources|workday|people operations|employee engagement|onboarding)\b/gi,
      priorityRe: /\b(talent acquisition|recruiting|hrbp|workday|operations|strategy)\b/i,
      interests: ["Hiring Tech", "Strategy & Operations"],
    },
    {
      key: "legal_policy",
      label: "Legal, Risk & Policy",
      re: /\b(corporate law|m&a|contract drafting|llb|llm|legal research|intellectual property|public policy|litigation|regulatory)\b/gi,
      priorityRe: /\b(contract drafting|m&a|corporate law|compliance|legal|public policy)\b/i,
      interests: [],
    },
    {
      key: "healthcare_bio",
      label: "Healthcare & Life Sciences",
      re: /\b(pharmacovigilance|clinical trials?|clinical research|biotechnology|bioinformatics|mbbs|b\.?pharm|molecular biology|sas)\b/gi,
      priorityRe: /\b(pharmacovigilance|clinical trials|clinical research|biotechnology|bioinformatics|sas)\b/i,
      interests: ["Healthcare & Biotech"],
    },
    {
      key: "hardware_core",
      label: "Hardware & Core Engineering",
      re: /\b(autocad|solidworks|ansys|matlab|revit|cad|mechanical engineering|civil engineering|embedded systems|pcb|vlsi)\b/gi,
      priorityRe: /\b(autocad|solidworks|ansys|matlab|revit|cad|hardware|embedded systems)\b/i,
      interests: ["Climate & Hardware"],
    },
    {
      key: "content_media",
      label: "Content, Media & Brand",
      re: /\b(premiere pro|after effects|filmmaking|journalism|copywriting|video editing|editorial|podcast)\b/gi,
      priorityRe: /\b(premiere pro|after effects|copywriting|brand strategy|journalism|content marketing)\b/i,
      interests: ["Brand & Marketing"],
    },
    {
      key: "engineering",
      label: "Software & AI Builder",
      re: /\b(typescript|javascript|react|next\.?js|node\.?js|pytorch|tensorflow|kubernetes|docker|webrtc|websockets|langchain|rag|golang|rust|software engineer|full[- ]?stack|backend|frontend)\b/gi,
      priorityRe: /\b(typescript|next\.?js|react|python|pytorch|go|rust|node\.?js|docker|kubernetes|webrtc|websockets|rag|llm)\b/i,
      interests: ["AI Agents", "Developer Tools"],
    },
  ];

  let bestBucket = buckets[buckets.length - 1];
  let bestCount = 0;
  for (const bucket of buckets) {
    const count = (lower.match(bucket.re) ?? []).length;
    if (count > bestCount) {
      bestCount = count;
      bestBucket = bucket;
    }
  }

  if (bestCount === 0) {
    return {
      trackLabel: skills.length > 0 ? "Candidate Profile" : "Early-Career Candidate",
      headlineSkills: skills.slice(0, 5),
      defaultInterests: [],
    };
  }

  const prioritized = skills.filter((s) => bestBucket.priorityRe.test(s));
  const remaining = skills.filter((s) => !bestBucket.priorityRe.test(s));
  const headlineSkills = [...prioritized, ...remaining].slice(0, 5);

  return {
    trackLabel: bestBucket.label,
    headlineSkills,
    defaultInterests: bestBucket.interests,
  };
}

export function parseCvTextDeterministic(rawText: string): CandidateProfile {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const email = extractFirstEmailLinear(rawText);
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
  const profileMeta = inferResumeProfileMeta(rawText, skills);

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
    email,
    headline:
      profileMeta.headlineSkills.length > 0
        ? `${profileMeta.trackLabel} • ${profileMeta.headlineSkills.join(", ")}`
        : profileMeta.trackLabel,
    education,
    past_companies,
    skills,
    interests: interests.length > 0 ? interests : profileMeta.defaultInterests,
    proof_of_work,
    target_cities: detectedCities.length > 0 ? detectedCities : ["Bengaluru", "Remote"],
    target_stages: defaultStages,
    raw_text: rawText.slice(0, 8000),
  };
}
