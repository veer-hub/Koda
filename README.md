# Koda — Signal-Grounded Indian Startup Outreach

Koda helps internship and full-time engineering/product candidates go from CV upload to verifiable, non-spammy founder outreach in five focused steps—built with zero mandatory API keys, live public ATS job ingestion, read-only DNS MX/SPF verification, and a hard **Safe Assignment Send Guard** (`SAFE_ASSIGNMENT_MODE=true`).

## Core Capabilities

1. **Add Your Background (`/app/onboarding`)**: Upload any PDF/DOCX resume (`unpdf` / `mammoth` server parser), paste resume text, or click **Try Interactive Sample Workspace** / **Load Sample Profile** for an instant non-destructive demo. Edit extracted skills and inspect Proof-of-Work anchors in real time.
2. **Find the Right People (`/app/discover` & `/app/database`)**: Deterministic **60/40 scorer** across 48 Indian startups & 63 founder profiles, plus **Sync Live ATS Signals** (Ashby, Greenhouse, Lever public boards) and **Track Custom Startup** with live DNS MX check.
3. **Honest Email Verification & Audit Trail**: Explicitly separates MX mail provider identification (`Google Workspace`, `Microsoft 365`, `Zoho`) from confirmed mailbox existence across 8 verification statuses (`Published`, `Provider Identified`, `Pattern Inferred`, `Domain Valid`, `SMTP Accepted`, `Provider Verified`, `Unknown`, `Invalid`).
4. **Profile View & Email Personalization (`/app/dossier/[id]` & `/app/compose`)**: Concierge founder dossier with source URLs and DNS fingerprint, plus 3 grounded outreach approaches (`Direct & Concise`, `Technical & Project-Focused`, `Research-Led & Conversational`) with phrase-to-fact highlighting and anti-AI quality linting.
5. **Track Outreach (`/app/crm`)**: Outreach Inbox supporting local Safe Simulator preview as well as optional Gmail & Microsoft Outlook PKCE OAuth, 7-intent reply triage, and human-reviewed Day +3/+7/+14 Smart-Stop follow-up drafts.

## Storage & Persistence Architecture

- **Workspace Persistence (Browser Local Storage Vaults)**: Candidate profiles, saved drafts, email audit reports, campaigns, and outreach CRM records persist in browser `localStorage` per-account vaults across page refreshes, reloads, and sign-out/sign-in cycles.
- **Directory Storage (`Seeded + Live Sync` vs Optional `Supabase`)**: By default, the startup & founder directory runs from the bundled curated dataset (`src/data/startups.json` + `src/data/founders.json`) enriched in memory by live ATS/DNS sync. Configure `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (see `supabase/schema.sql`) to enable server-side Supabase PostgreSQL persistence for directory snapshots.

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
