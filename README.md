# Koda — Signal-Grounded Indian Startup Outreach

Koda helps internship and full-time engineering/product candidates go from CV upload to verifiable, non-spammy founder outreach in five focused steps—built with zero mandatory API keys, live public ATS job ingestion, read-only DNS MX/SPF verification, and a hard **Safe Assignment Send Guard** (`SAFE_ASSIGNMENT_MODE=true`).

## Core Capabilities

1. **Add Your Background (`/`)**: Upload any PDF resume (`unpdf` server parser), paste resume text, or load a 1-click candidate persona. Edit extracted skills and inspect verified Proof-of-Work anchors in real time.
2. **Find the Right People**: Deterministic **60/40 scorer** (60 pts active hiring need + skill/proof overlap; 40 pts alumni/ex-company/city/stage warmth) across 48 Indian startups & 63 founders, plus **Sync Live ATS Signals** (Ashby, Greenhouse, Lever public boards) and **Track Custom Startup** with live DNS MX check.
3. **Profile View (Dossier)**: Concierge founder dossier with vertical hiring-need timeline, clickable evidence links, product audit observations, and read-only DNS MX/SPF/DMARC deliverability fingerprint.
4. **Review & Send Emails**: 3 grounded outreach angles (`Company Need`, `Product Audit`, `Shared Context`) with interactive phrase-to-fact highlighting, live Pre-Send Quality Linter (word count, cliché blocker, required citations), proof-of-work injection, RFC-822 `.eml` export, and Safe Test Send.
5. **Track Outreach**: Pipeline CRM (`Drafted -> Test Sent -> Follow-up Due -> Replied / Bounced / Meeting Booked`) supporting the zero-key Safe Simulator as well as optional Gmail & Microsoft Outlook PKCE OAuth, reply/bounce simulation, and Day +4 value-bump generation.

## Zero-Key Safety & Setup

- **Runs with zero `.env` configuration**: Clone, install, and run locally or in incognito without providing OpenAI, Anthropic, Google, Microsoft, or Supabase keys.
- **Hard Safety Guard**: `SAFE_ASSIGNMENT_MODE` defaults to `true` (`process.env.SAFE_ASSIGNMENT_MODE !== "false"`). Every outbound send—across Safe Simulator, Gmail OAuth, and Outlook Graph—is rewritten to route strictly to the user's own test inbox and explicitly rejects founder domain addresses. Real founders are **never** emailed.
- **Optional Enhancements (`.env.local`)**: Copy `.env.example` to `.env.local` only if you want optional Groq/OpenRouter/Ollama phrasing, Gmail/Outlook OAuth live mailbox testing, or Supabase PostgreSQL persistence (`supabase/schema.sql`).

## Local Development

```powershell
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
