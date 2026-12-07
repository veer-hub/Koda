# Koda — Methodology Document

**Project:** Koda — Signal-Grounded Indian Startup Outreach  
**Repository:** [veer-hub/Koda](https://github.com/veer-hub/Koda)  
**Live Deployment:** [kodakoda.netlify.app](https://kodakoda.netlify.app)  
**Document Purpose:** Transparent breakdown of product judgment, data sourcing, email discovery economics, matching/personalization engineering, tooling, costs, trade-offs, and scale roadmap.

---

## Approach

Most cold job-search tools treat outreach as a volume problem: scrape 500 emails, inject `{first_name}` and `{company_name}` into an LLM template, and blast. Founders recognize template mail within two seconds and archive it. On the other side, students and early-career engineers have no structured way to discover which Indian startups are *actually* hiring for their exact technical stack right now, understand what bottleneck the founder cares about, or reach out without fabricating claims or risking bounced spam.

The problem as I framed it was **signal-to-truth outreach**:

> *Start from the candidate's real CV (never a pre-populated fantasy persona), find startups hiring right now for overlapping technical problems, surface an honest contact path without pretending guesses are verified, and compose a short note where every factual sentence traces back to a verifiable source.*

Going from a minimal brief to a working product meant resisting feature bloat and enforcing strict architectural invariants early:

1. **Zero-Key Operability & Mandatory Safety Guard First:** Anyone evaluating or running Koda locally or in review mode must be able to test the full pipeline with zero paid API keys—and **zero risk of accidentally emailing a real founder**. `SAFE_ASSIGNMENT_MODE=true` is baked in at the server send boundary (`src/lib/safe-send.ts` and `/api/outreach/send`), routing test sends strictly to the confirmed candidate inbox, storing intended founders strictly as metadata, and rejecting founder-domain targets, malformed recipients, and attempted batch sends (`400`). Notice banners appear across both `/app/compose` and `/app/campaigns`.
2. **Fresh Workspace + Opt-In Interactive Preview + Session-Gated Workspace:** On `/`, visitors can immediately interact with a live multi-founder workspace preview (`InteractiveShowcaseSection`) without logging in. Inside the workspace (`WorkspaceShell.tsx` + `KodaContext.tsx`), all private `/app/*` routes are session-gated behind verified `/api/auth/session` checks (or explicit synthetic `?demo=sample` mode), browser vaults never hydrate cross-account data prior to server verification, `/auth` presents an explicit account switcher instead of silently reusing a prior session, and `/app/onboarding` preserves `extracted_snapshot` separately from candidate edits/rejections (`rejected_facts` & `confirmed_at`) so generated emails cite strictly candidate-confirmed facts.
3. **Deterministic Core Before Optional AI Polish:** Resume extraction (`cv-parser.ts`), deduplicated 60/40 ranking (`matcher.ts`), 3-category hiring signal classification (`hiring-signals.ts`), genuine connection scoring (`intelligence.ts`), live 7-criterion quality evaluation (`pipeline.ts`), and canonical CRM state helpers (`crm-records.ts`) all run deterministically in TypeScript. Optional LLMs only polish phrasing under strict source-grounding and factual gates.

---

## Data sourcing

Because a trustworthy database of 48 startups beats a noisy list of 500 scraped rows, I curated the initial dataset (`src/data/startups.json` and `src/data/founders.json`) around **signal density** rather than raw company count.

### Dataset Snapshot & Geographic/ATS Breakdown
- **48 Indian Startups** and **63 Founder Profiles**:
  - **By Hub:** Bengaluru (`35`), Mumbai (`4`), Delhi NCR (`4`), Remote (`4`), Hyderabad (`1`).
  - **By Stage:** Focused primarily on Seed and Series A startups where founder inboxes are reachable and a single strong engineer materially shifts product velocity, alongside selective growth benchmarks (e.g., Razorpay).
  - **By Sector:** Voice AI (`Sarvam AI`, `Smallest.ai`), AI Agents & Gateways (`Composio`, `TrueFoundry`, `Portkey`, `Emergent`, `Supermemory`, `Maxim AI`), Open-Source DevTools (`SigNoz`, `Appsmith`, `Hasura`, `Kombai`), and high-bar Consumer/Fintech/SaaS teams.

### Selection Criteria ("Why would a builder want to work here?")
Every startup in the directory had to pass four practical checks:
1. **Shipping Velocity & Product Surface:** Building technically demanding software (sub-300ms WebRTC voice, OpenTelemetry trace engines, Kubernetes AI gateways, developer SDKs) where a candidate's GitHub/project proof-of-work creates immediate leverage.
2. **3-Category Evidence-Backed Hiring Intelligence (`src/lib/hiring-signals.ts`):** Every company signal stores `evidence_url`, `location`, `last_checked_at`, `status` (`active | closed | unknown`), `employment_type` (when listed), and `source_description`, and is classified explicitly into:
   - **Category A (`Verified Open Job Listing`)**: Live ATS job requisitions (`Ashby`, `Greenhouse`, `Lever`, or explicit live YC hiring roles).
   - **Category B (`Public Hiring Signal`)**: Official careers/job board links whose active requisition list requires live sync confirmation.
   - **Category C (`Product / Engineering Opportunity Hypothesis`)**: Product/engineering opportunities inferred from docs/repos/site surfaces—explicitly labeled as a hypothesis and never framed as an active open role.
3. **Verifiable Founder Attribution:** Every founder entry stores their real role, background nodes (education & past companies), a dated/sourced `public_hook` + `public_hook_url` (official blog, keynote, or company announcement), and a **pattern template** (`{first}@domain`, never fabricated confirmed emails).
4. **Extensibility via Live Discovery:** `Sync Live ATS Signals` pulls fresh active postings from public ATS JSON APIs and India-filtered YC hiring companies (`yc-oss.github.io`), while `Track Custom Startup` lets users add any company, validate its public domain, and fetch live DNS MX/SPF/DMARC metadata.

---

## Email-finding method

Public founder emails are rarely sitting on a landing page. Treating an MX provider (`Google Workspace`) or a pattern guess (`{first}@domain`) as a "verified email" is the single biggest credibility failure in outreach tools. Koda implements an explicit, transparent discovery waterfall (`src/lib/email-discovery-server.ts` & `src/lib/email-discovery.ts`) and strictly separates **mail-host detection** from **mailbox verification**.

### Koda's 5-Layer Discovery & Honest Audit Pipeline

1. **Direct Public Page Audit (SSRF-Guarded):** Read-only `https://` scans of `/`, `/contact`, `/about`, `/press`, and `/.well-known/security.txt`. Role addresses (`hello@`, `support@`, `careers@`, `security@`) are filtered out via `isRoleAddress()` so generic inboxes are never misattributed to a founder. Direct personal matches are graded `PUBLISHED` with exact source URL logged.
2. **Colleague & Public GitHub Commit Forensics:** When no personal address is on the website, Koda scans (a) non-role employee emails published elsewhere on company pages (`public_colleague_pattern`), and (b) public GitHub repositories matching the company domain (`scanPublicGithubPattern`) to inspect commit author email conventions (e.g., observing `abhishek@appsmith.com` or `tanmai@hasura.io` in public OSS commits).
3. **Stage & Mail-Provider Pattern Priors:** Ranks plausible patterns (`{first}@`, `{first}.{last}@`, `{f}{last}@`, `{first}_{last}@`) using startup stage (`Seed`/`Series A` vs `Series B+`) and MX host conventions.
4. **Live Read-Only DNS MX / SPF / DMARC + Optional Gated SMTP Canary Check:** Resolves live MX exchanges, `v=spf1`, and `_dmarc` policy (`reject`/`quarantine`/`none`), plus optional `ENABLE_SMTP_PROBE=true` `RCPT TO` testing paired with a random canary check (`canary-nonexistent-<ts>@domain`) to detect catch-all servers.
5. **6 Separate Verification Dimensions & 8-Status Transparency Contract:**
   Every email audit explicitly separates: `Domain DNS Status`, `MX Record Status`, `Pattern Discovery Method`, `Source of Pattern`, `Individual Mailbox Status` (`Publicly published address`, `Mailbox unconfirmed`, `Mailbox verification failed`, `SMTP accepted (not guaranteed)`, or `Provider verified`), and `Human Review Status`, accompanied by `"What was checked"` and `"What remains unknown"` explanations across the 8 statuses:
   `PUBLISHED` · `PROVIDER_VERIFIED` · `SMTP_ACCEPTED` · `DOMAIN_VALID` · `INFERRED` · `UNKNOWN` · `INVALID` · `REJECTED`.
   Confidence scores for `DOMAIN_VALID`, `INFERRED`, and `UNKNOWN` are **hard-capped at 74/100** so unconfirmed or colleague-inferred patterns never impersonate verified personal mailboxes. Unchecked baseline priors report `Unchecked (baseline prior)` rather than falsely marking `domain_has_mx: true`.

### Empirical Verification Sample (9 Real Indian Startup Founders)

Tested live with `runLiveEmailDiscovery`:

| Founder | Startup | Discovery Method | Pattern Candidate | Mail Host / DNS | Honest Verdict |
|---|---|---|---|---|---|
| Pratyush Kumar | Sarvam AI | `github_commit_pattern` (`sarvamai/sarvam-ai-cookbook`) | `pratyush@sarvam.ai` | Google Workspace · SPF pass · DMARC `quarantine` | `DOMAIN_VALID` (74/100) |
| Abhishek Nayak | Appsmith | `github_commit_pattern` (`appsmithorg/appsmith`) | `abhishek@appsmith.com` | Google Workspace · SPF pass · DMARC `quarantine` | `DOMAIN_VALID` (74/100) |
| Tanmai Gopal | Hasura | `github_commit_pattern` (`hasura/graphql-engine`) | `tanmai@hasura.io` | Google Workspace · SPF pass · DMARC `reject` | `DOMAIN_VALID` (74/100) |
| Sudarshan Kamath | Smallest.ai | `stage_mx_pattern_prior` (`security@` filtered) | `sudarshan@smallest.ai` | Google Workspace · SPF pass · DMARC `quarantine` | `DOMAIN_VALID` (72/100) |
| Soham Ganatra | Composio | `stage_mx_pattern_prior` (`security@` filtered) | `soham@composio.dev` | Google Workspace · SPF pass · DMARC `reject` | `DOMAIN_VALID` (72/100) |
| Pranay Prateek | SigNoz | `stage_mx_pattern_prior` (`hello@` filtered) | `pranay@signoz.io` | Google Workspace · SPF pass · DMARC `reject` | `DOMAIN_VALID` (72/100) |
| Dhravya Shah | Supermemory | `stage_mx_pattern_prior` | `dhravya@supermemory.ai` | Custom MX · SPF pass · DMARC `quarantine` | `DOMAIN_VALID` (72/100) |
| Rohit Agarwal | Portkey | `stage_mx_pattern_prior` | `rohit@portkey.ai` | Custom MX · SPF pass · DMARC `none` | `DOMAIN_VALID` (72/100) |
| Harshil Mathur | Razorpay | `stage_mx_pattern_prior` | `harshil@razorpay.com` | Google Workspace · SPF pass · DMARC `quarantine` | `DOMAIN_VALID` (72/100) |

### What It Costs Per 1,000 Founders

Because Koda runs public surface scans, GitHub commit forensics, and DNS/MX/SPF/DMARC checks first at **$0**, paid APIs only run on unresolved candidates or final catch-all checks:

- **Tier 1 (Free Open Forensics + DNS Filtering — 1,000 domains):** Filters invalid/disposable domains and confirms public/commit patterns for ~25–35% of dev/OSS-heavy founders -> **$0**.
- **Tier 2 (Bulk Mailbox & Catch-All Verification — 1,000 candidates):** MillionVerifier / ZeroBounce / BounceBan bulk check to isolate true catch-alls vs valid mailboxes (`~$1–$8 / 1k` depending on volume & catch-all depth) -> **~$2 – $8**.
- **Tier 3 (Waterfall Enrichment API ONLY on unresolved `UNKNOWN` subset ~450–600 founders):** Apollo / Hunter / Prospeo / FullEnrich (`~$0.015–$0.04` per resolved email) -> **~$7 – $20**.
- **Total Blended Cost per 1,000 Founders:** **~$9 – $28 per 1,000 founders** (keeping hard bounces `<2%` with verifiable discovery provenance).

---

## Matching and personalisation

### 1. Candidate-to-Startup Deterministic 60/40 Matcher (`src/lib/matcher.ts`)
Rather than black-box embeddings that rank candidates on buzzwords, Koda deduplicates startups (by ID/domain) and founders (by ID and canonical pair), dampens generic skills (`AI`, `API`, `Search`, `PDF`, `Data`, etc. at `0.45x` weight) so buzzword overlap cannot inflate scores, and splits fit into two reproducible axes totaling 100 points:
- **60 pts — Need & Domain Fit:** Computes weighted technical stack overlap, domain cluster alignment, and project proof-of-work relevance (`projectRelevanceScore / 15`) against Category A/B/C startup needs, while exposing explicit `missingSkills` and penalizing missing source evidence.
- **40 pts — Shared Context & Warmth:** Scores verifiable overlaps in past companies, universities/alumni nodes (`IIT`/`BITS`/`IIIT`/`NIT` alias-normalized in `src/lib/utils.ts`), target city corridor, and stage preference.

### 2. Multi-Stage Truthfulness, Paragraph Attribution & Live Quality Gate (`src/lib/personalization/`)
1. **Stage A (Candidate Intelligence):** Reads strictly from candidate-confirmed fields (filtering out `rejected_facts`), separates programming languages from frameworks/tools, extracts concrete quantitative metrics (`sub-300ms`, `42%`), distinguishes academic coursework from production experience, and checks whether the candidate is actually a founder.
2. **Stage B (Founder & Startup Intelligence):** Organizes public company/founder findings into a 7-tier reliability hierarchy (`official_website`..`other_public`), routes hiring intelligence strictly through `classifyHiringSignal` (so only Category A enters `verified_hiring_signals`), and sanitizes user research against prompt injection.
3. **Stage C (Genuine Connection Discovery):** Evaluates candidate-to-startup links across 5 explicit dimensions (`Technical 25` + `Project 25` + `Product 20` + `Research 15` + `Hiring 15` = 100), outputting `INSUFFICIENT_RESEARCH_MESSAGE` instead of fabricating hooks when evidence is thin.
4. **Stage D & E (Drafting + Anti-AI Filter + 7-Criterion Evaluator + Factual Verification):** Generates 3 distinct approaches across 6 tones, attaches `paragraph_key` attribution (`opening`, `relevance_bridge`, `value_proposition`, `cta`) separating `Verified` vs `Inferred` vs `Unsupported` claims and `Candidate Profile` vs `Company Research` sources, flags any skill mentioned in the email that is absent from the confirmed profile, dynamically penalizes generic openings / comma-stuffed skill lists / missing proof, and prevents marking reviewed or safe-sending until factual gates pass.

### 3. Canonical CRM Deduplication & Simulated vs Real Event Clarity (`src/lib/crm-records.ts`)
Multiple outreach attempts for the same founder merge deterministically into **one canonical `OutreachRecord`** (`attempt_count`), preserving prior history instead of creating duplicate founder rows. Every timeline message and audit event explicitly distinguishes `TEST EMAIL SENT`, `SIMULATED REPLY (NOT A REAL FOUNDER RESPONSE)`, `SIMULATED BOUNCE PREVIEW`, `REAL INBOUND REPLY (OAUTH SYNC)`, and `DRAFTED FOLLOW-UP (UNSENT)`.

---

## Tools and AI used

### Build & Engineering Tools
- **Next.js 16 (App Router + Turbopack), TypeScript, Tailwind CSS v4, Vitest:** Core full-stack application framework, strict compile-time typing, and `64` automated unit, persistence, verifier, security, and acceptance tests (`13` test suites).
- **Supabase PostgreSQL 17 + Netlify Hosting:** Live RLS-hardened 7-table schema (`0` critical/warning advisor findings) and Netlify production deployment configured via `netlify.toml` secrets-scan exclusions for public Next.js inlined variables.
- **Unpdf & Mammoth:** Free, local server-side PDF and DOCX text extraction with zero cloud OCR or third-party document SaaS fees.
- **Node DNS (`node:dns/promises`) + Google/Cloudflare DoH + GitHub Public Search API:** Free zero-key infrastructure for read-only MX/SPF/DMARC auditing (`scripts/verify-dns-mx.mjs`) and open-source commit email pattern inference.
- **Ashby, Greenhouse & Lever Public Posting APIs + `yc-oss/api`:** Free public hiring-board JSON endpoints powering live role sync without brittle HTML scraping.
- **Playwright & Antigravity Coding/Security Agents:** Used for UI/DOM inspection, accessibility deduplication checks, and running the 14-scenario local `/pre-ship-security-red-team` audit (discovering and fixing a real `160KB` ReDoS hang, SSRF vectors, CRLF/OData boundary gaps, missing CSP/cache headers, and prompt injection leaks).

### AI Models & Optional LLM Design
- **By Default (Deterministic Mode — `$0`):** The CV parser, 60/40 matcher, connection scorer, 3-approach draft composer, anti-AI linter, and factual verifier all run cleanly without any LLM API calls—guaranteeing reproducibility and zero mandatory cost.
- **Optional Prose Polish Layer:** Supports bring-your-own or server keys for **Llama 3.3 70B** via **Groq** (`llama-3.3-70b-versatile`) / **OpenRouter** (`:free` tier), **Gemini 2.5 Flash**, **OpenAI GPT-4o-mini**, or local **Ollama** (`llama3.1:8b`). Crucially, LLMs are treated strictly as an untrusted formatter behind Stage 9 Factual Verification: any invented metric or claim automatically falls back to the verified deterministic draft.

---

## Tech stack and architecture

```text
Browser Client (Next.js App Router + React 19)
├── Landing Narrative & Auth-First Links (/ -> #showcase -> /auth -> /app/onboarding)
├── WorkspaceShell Private Route Gate + Server-Verified Hydration + Full Sign-Out Vault Wipe (KodaContext.tsx -> /api/workspace)
└── Workspace (/app, /onboarding, /discover, /database, /dossier/[id], /compose, /campaigns, /crm)
          │
          ▼  (Strict Zod + Security Guards + PRIVATE_NO_STORE_HEADERS)
Next.js Node.js API Route Layer
├── POST /api/parse-cv            --> unpdf / mammoth + Linear O(N) CV Parser (ReDoS-free)
├── GET|POST /api/sync-signals    --> Ashby/Greenhouse/Lever/yc-oss Live Sync + Custom Domain Track
├── GET /api/cron/sync-signals    --> Timing-safe CRON_SECRET Protected Background Sync
├── POST /api/verify-email        --> SSRF-Guarded Public Pages + GitHub + DNS/MX + 30d Cache + Verifier Adapter
├── POST /api/discover-pipeline   --> 60/40 Matcher + Batch Live Email Audit
├── POST /api/generate-email      --> 5-Stage Grounded Personalization Pipeline + Factual Gate
├── POST /api/outreach/send       --> SAFE_ASSIGNMENT_MODE Guard -> Gmail OAuth / Outlook / SMTP / Resend / Sim
├── POST /api/outreach/sync       --> Strict OData thread_id Guard -> Gmail / Outlook Reply Polling
├── GET|DELETE /api/oauth/status  --> Redacted Provider Readiness (`smtp.user` omitted) + Safe `/app/*` Return Paths
├── GET|PUT /api/workspace        --> Authenticated User Workspace Sync (Supabase / Memory)
└── GET|POST|DELETE /api/auth/*   --> scrypt Auth + AES-256-GCM Cookies + Atomic Session/OAuth Cookie Wipe
          │
          ▼
Storage & Caching Layer (live-store.ts, workspace-store.ts, verification-cache.ts, supabase-rest.ts)
├── Default: Bundled Seed JSON (48 startups / 63 founders) + In-Memory Session Stores
└── Production Cloud: 7 RLS-Hardened Supabase Tables (`koda_startups`, `koda_founders`, `koda_sync_runs`, `koda_outreach_records`, `koda_users`, `koda_user_workspaces`, `koda_email_verifications`)
```

**Production Activation Checklist (`.env.local` & Netlify):**
1. **Cross-Device Persistence:** Run [`supabase/schema.sql`](../supabase/schema.sql) in Supabase SQL Editor and set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`, or legacy `SUPABASE_SERVICE_ROLE_KEY`), and `TOKEN_ENCRYPTION_SECRET` across the 7 RLS-hardened tables.
2. **Real Self-Test Email Delivery (`SAFE_ASSIGNMENT_MODE=true`):** Configure per-user **Google Gmail OAuth 2.0** (`GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET`, returning cleanly to `/app/compose` or `/app/crm` via `sanitizeAppReturnPath`), or an isolated transactional SMTP relay (e.g., Brevo) / `RESEND_API_KEY`, or use the Composer's zero-config **Open in Mail App** / **Download `.eml`** buttons—explicitly avoiding personal Gmail App Passwords.
3. **Real Mailbox Verification:** Set `EMAIL_VERIFIER_PROVIDER` (`bounceban` / `millionverifier` / `zerobounce` / `hunter` / `smtp_worker`) + `EMAIL_VERIFIER_API_KEY` (`SMTP_WORKER_URL`), automatically cached for `30` days in `koda_email_verifications`.
4. **Netlify Production Hosting:** Keep [`netlify.toml`](../netlify.toml) `SECRETS_SCAN_OMIT_KEYS` / `SECRETS_SCAN_OMIT_PATHS` active for public Next.js inlined variables while locking only real secrets (`TOKEN_ENCRYPTION_SECRET`, `SUPABASE_SECRET_KEY`, `GOOGLE_CLIENT_SECRET`); `/auth` dynamically resolves the runtime browser origin.

**Why these choices:**
- Keeping `src/lib/security.ts` pure JS and isolating Node DNS/network checks inside `src/lib/security-server.ts` ensures zero Node built-ins leak into React Client Components while protecting every server route against SSRF (post-DNS CIDR blocking + manual redirect checks).
- Persisting workspace state in per-account `localStorage` vaults lets candidates evaluate Koda with zero sign-up friction and zero database hosting bill, while keeping a clean seam (`live-store.ts`) for optional Supabase PostgreSQL snapshots.
- Requiring server-side `/api/auth/session` verification before hydrating `localStorage` vaults—and wiping browser vaults plus all session/OAuth cookies atomically on `DELETE /api/auth/session`—prevents cross-account state leakage across shared browsers, while per-user Gmail OAuth and isolated transactional relays avoid exposing personal developer SMTP credentials.

---

## Costs

### Current Evaluation / Local Footprint: **$0 / month**
- Hosting: Free hobby tier (Netlify/Vercel) or local `next start` (`$0`)
- CV Parsing (`unpdf`/`mammoth`), Matching, Linting & DNS Verification: Local compute (`$0`)
- ATS Signals & YC Hiring JSON: Public unauthenticated APIs (`$0`)
- LLM Polish: Optional Groq/OpenRouter/Gemini free tiers or deterministic mode (`$0`)
- Mail Sending in Review Mode: Gmail/Outlook OAuth Testing Mode + Simulator (`$0`)

### Projected Production Cost at Scale

| Scale Tier | Volume / Month | Infra (Hosting + DB + Cron/Queue) | Email Verification + Waterfall (`$9–$28/1k` founders) | Optional LLM Polish (`Groq/Gemini Flash`) | Estimated Monthly Total |
|---|---|---|---|---|---|
| **Indie / Beta** | 1,000 founders analyzed · 2,000 drafts | `$0 – $20` (Vercel/Netlify + Supabase Free/Pro) | `$9 – $28` (tier-1 free + bulk check + fallback waterfall) | `$0 – $2` | **~$9 – $50 / mo** |
| **Growth Cohort** | 10,000 founders · 25,000 drafts | `$45 – $90` (Pro hosting + Supabase + Upstash Redis rate limits & queue) | `$90 – $260` (cached domain/pattern reuse drops per-founder lookup cost over time) | `$5 – $15` | **~$140 – $365 / mo** |

*Unit-cost insight:* Startup domain patterns are **shared across founders and refreshed slowly** (~30–90 day TTL). Caching verified corporate domain patterns in PostgreSQL cuts Tier-2/Tier-3 verification spend by 50–70% once a startup cohort is indexed once.

---

## Limitations and trade-offs

1. **Unchecked vs External Provider Mailbox Verification:** Without an external verifier (`EMAIL_VERIFIER_PROVIDER` + `EMAIL_VERIFIER_API_KEY`) or a dedicated Port-25 verification worker (`SMTP_WORKER_URL`), live runs classify corporate candidates honestly as `DOMAIN_VALID` (`<= 74/100`), never `PROVIDER_VERIFIED`. When configured, external verification verdicts are cached in `koda_email_verifications` for 30 days to avoid duplicate API spend.
2. **Optional Cross-Device Supabase Auth vs Zero-Key Local Mode:** When `SUPABASE_URL` + `SUPABASE_SECRET_KEY` (`sb_secret_...`, or legacy `SUPABASE_SERVICE_ROLE_KEY`) are set, email/password accounts (`scrypt` salted hashes in `koda_users`), Google OAuth sessions, and `koda_user_workspaces` sync across devices and browsers across the 7 RLS-hardened tables via encrypted HTTP-only cookies and `GET|PUT /api/workspace`, with server-verified client hydration and atomic cookie + browser vault wipe on sign-out. When running keyless, Koda keeps seamless browser `localStorage` vaults and in-memory server sessions so evaluators face zero login walls.
3. **Staged / Human-Reviewed Follow-Ups Instead of Unattended Daemons:** Day `+3/+7/+14` follow-ups and 7-intent reply triage run in-app and via explicit inbox sync rather than unattended background cron email senders. This was a deliberate safety and trust cut so no candidate accidentally auto-spams a founder without reviewing the exact follow-up text.
4. **Capped Curated Directory + Best-Effort Public Scrapers:** `48` curated startups (`12` with live ATS boards) prioritize signal accuracy over breadth. Startups using closed Workday portals or private Notion career pages cannot be auto-synced without custom Playwright workers.
5. **Process-Local Rate Limiting & CSP Trade-off:** `checkRateLimit` in `src/lib/security.ts` is per-Node-instance in memory (needs Redis/Upstash for multi-region serverless enforcement), and CSP retains `'unsafe-inline'`/`'unsafe-eval'` for Next.js runtime hydration and Three.js shaders.

---

## Beyond the product (brownie points)

### 1. What I Would Add Next to the Reference Workflow
- **Company-Scoped Email Domain Cache & Verification Worker:** Separate a lightweight Node/Go verification worker behind a queue (with static egress IP + Port 25 + automated BounceBan/MillionVerifier catch-all waterfall) that caches domain-level pattern confidence across all users (with 30-day TTL + real bounce feedback loops updating confidence weights dynamically).
- **Real GitHub / Product Proof Auto-Fetcher for Candidates:** Let candidates paste their GitHub username or project URL so Koda verifies shipped commits, READMEs, and live Lighthouse/bundle stats automatically—making `"why you"` claims even harder for founders to doubt.
- **Warm-Path & Mutual Investor/Alumni Graph:** Cross-reference candidate `education` and `past_companies` against startup angels, early employees, and alumni so Koda surfaces the single highest-probability warm intro path alongside cold founder outreach.
- **Controlled Multi-Step Inbox Sync & Send Scheduling:** Pair existing Gmail/Outlook OAuth webhooks (Pub/Sub / Microsoft Graph delta subscriptions) with scheduled send queues inside `SAFE_ASSIGNMENT_MODE` opt-in guardrails, enforcing per-domain daily caps (`max 1–2 outreach notes/startup/month`) so the platform itself never burns an entire cohort's founder inboxes.

### 2. Engineering to Scale (`100K+` Candidates, Millions of Drafts)
- **Move from Single JSON Snapshot to Normalized PostgreSQL + Vector/Keyword Hybrid Index:** Separate `startups`, `hiring_signals`, `founder_contacts`, `domain_email_patterns`, `candidate_profiles`, and `outreach_threads` with strict Row-Level Security (RLS) per authenticated user (enabling true cross-device persistence and eliminating the single-process rate-limit limitation via Upstash Redis).
- **Event-Driven ATS & Commit Signal Ingestion:** Replace synchronous `/api/sync-signals` requests with scheduled queue workers (Inngest / BullMQ / Trigger.dev) polling Ashby/Greenhouse/Lever/YC diffs incrementally using ETag/If-Modified-Since headers so the UI reads pre-indexed fresh signals in `<30ms`.
- **Automated Quality & Security CI Gates:** Run `vitest run`, `security-red-team.test.ts` (SSRF, ReDoS, CRLF, OData, Prompt Injection), anti-AI cliché eval benchmarks, and real OAuth sandbox checks on every pull request.

### 3. Direction as Founder / Product Owner
Cold outreach platforms almost always rot into spam cannons because **incentives misalign**: SaaS pricing rewards emails sent (`$99/mo for 10,000 leads`), which destroys reply rates for everyone on the network.

As founder/product owner of Koda, I would align monetization and mechanics around **replied conversations, not volume sent**:
- **Enforce Strict Daily Quality Caps:** Hard limit of `3–5` deeply researched, factually verified founder notes per day per candidate—forcing candidates (and the ranking engine) to pick their highest-fit targets.
- **Reputation Shield for Startups:** Track domain-wide contact density so if 40 candidates already emailed Sarvam AI's founders this week, Koda flags saturation and routes new candidates toward equally aligned, under-messaged Seed startups.
- **Two-Sided Loop:** Once outbound quality proves >15–20% founder reply rates, let curated Indian startup founders opt in with a 1-line "What I actually need built right now" bounty card—turning Koda from a cold outreach tool into the highest-signal direct hiring channel for early Indian tech teams.
