# Koda — Signal-Grounded Indian Startup Outreach

Koda helps internship and full-time engineering and product candidates turn a raw CV into verifiable, evidence-grounded founder outreach across India's startup ecosystem—with zero mandatory API keys, live public ATS role ingestion, multi-layer email discovery with honest verification statuses, anti-cliché message personalization, and a hard **Safe Assignment Send Guard** (`SAFE_ASSIGNMENT_MODE=true`).

> **Live Deployment:** [kodakoda.netlify.app](https://kodakoda.netlify.app) · **Companion Methodology Document:** Read the full engineering and product write-up in [`docs/METHODOLOGY.md`](./docs/METHODOLOGY.md) (or open the formatted Word/Google Docs-ready upload [`docs/Koda_Methodology_Doc.docx`](./docs/Koda_Methodology_Doc.docx)).

---

## Core Workflow

1. **Add & Confirm Your Background (`/app/onboarding`)**: Upload a PDF (`unpdf`) or DOCX (`mammoth`) resume, paste raw text, or click **Load Sample Profile to Preview** for a 1-click non-destructive demo. The parser extracts skills, education, past teams, and quantified proof-of-work bullets using a linear-time deterministic extractor (`src/lib/cv-parser.ts`), preserves `extracted_snapshot`, and provides an explicit **Review & Confirm Extracted Profile** gate (including rejecting inaccurate extracted facts) before any draft cites them.
2. **Find the Right Founders (`/app/discover` & `/app/database`)**: Deterministic **60/40 scorer** (`60 pts` active need + skill/proof overlap with generic-skill inflation damping; `40 pts` shared alumni/company/city/stage warmth) across **48 curated Indian startups & 63 founder profiles** with canonical startup/founder deduplication, explicit `missingSkills`, and **3-Category Hiring Intelligence** (`A · Verified Open Job Listing`, `B · Public Hiring Signal`, `C · Product / Engineering Opportunity Hypothesis`), enriched via **Sync Live ATS Signals** and **Track Custom Startup**.
3. **Profile View & 6-Dimension Email Verification (`/app/dossier/[id]` & `/app/discover`)**: Concierge dossier displaying startup hiring signals with clickable source URLs, status/last-checked timestamps, and a 6-dimension email verification audit (`Domain DNS Status`, `MX Record Status`, `Pattern Discovery Method`, `Source of Pattern`, `Individual Mailbox Status`, `Human Review Status`) plus explicit **"What was checked"** and **"What remains unknown"** panels.
4. **Multi-Stage Email Personalization (`/app/compose`)**: Builds 3 distinct outreach approaches (`Direct & Concise`, `Technical & Project-Focused`, `Research-Led & Conversational`) across 6 voice tones, runs a live 7-criterion quality evaluator (penalizing generic openings, keyword stuffing, missing proof, and weak CTAs) and a paragraph-tagged factual verification gate that rejects unconfirmed candidate skills or unverified hiring assumptions.
5. **Canonical Outreach CRM & Smart-Stop Sequences (`/app/crm` & `/app/campaigns`)**: Merges multiple outreach attempts per founder into **one canonical contact record**, explicitly distinguishes `TEST EMAIL SENT`, `SIMULATED REPLY (NOT A REAL FOUNDER RESPONSE)`, `REAL INBOUND REPLY (OAUTH SYNC)`, and `DRAFTED FOLLOW-UP (UNSENT)` with a timestamped event history log, and enforces `SAFE_ASSIGNMENT_MODE` notice across both Composer and Campaigns.

---

## "I cannot find founder emails publicly. What do I do?"

Public startup directories, AngelList/Wellfound profiles, and company "About" pages rarely list a founder's direct corporate inbox—usually exposing only role addresses (`hello@`, `support@`, `careers@`, `security@`) or contact forms. Treating a domain mail provider (e.g., *Google Workspace*) or an untested guess as a "verified email" causes high bounce rates and hurts sender reputation.

Koda attacks this problem directly without pretending guesses are certainties:

### 1. Multi-Layer Discovery & Verification Waterfall

Implemented in [`src/lib/email-discovery-server.ts`](./src/lib/email-discovery-server.ts) and [`src/lib/email-discovery.ts`](./src/lib/email-discovery.ts):

1. **Layer 1 — Public Company Surface Extraction (SSRF-Hardened):** Performs bounded, read-only `https://` fetches across `/`, `/contact`, `/about`, `/press`, and `/.well-known/security.txt` (via `safeExternalFetch`). Automatically filters out generic role addresses (`isRoleAddress`) so `security@` or `hello@` is never mistaken for a founder's direct inbox.
2. **Layer 2 — Public Colleague & Open-Source Commit Forensics:** If the founder's personal email is unpublished, Koda checks (a) published non-role employee emails on public company pages to infer the corporate pattern, and (b) public GitHub repositories associated with the company domain (`scanPublicGithubPattern`) to extract real commit author email formats (e.g., `{first}@domain` vs `{first}.{last}@domain`).
3. **Layer 3 — Stage & Mail-Host Pattern Priors:** Ranks candidates (`{first}@domain`, `{first}.{last}@domain`, `{f}{last}@domain`, `{first}_{last}@domain`) conditioned on startup size/stage (`Seed`/`Series A` teams favor `{first}@`; `Series B+` and Microsoft 365 orgs favor `{first}.{last}@`) and MX host.
4. **Layer 4 — Live Read-Only DNS MX / SPF / DMARC + Optional Gated SMTP Canary Probe:** Resolves live MX exchanges, SPF (`v=spf1`), and DMARC policy (`_dmarc.domain`) via Node DNS + DNS-over-HTTPS fallback ([`scripts/verify-dns-mx.mjs`](./scripts/verify-dns-mx.mjs)). When `ENABLE_SMTP_PROBE=true` in an environment allowing TCP Port 25, Koda probes `RCPT TO:<candidate>` **plus** a randomized nonexistent canary (`canary-nonexistent-<ts>@domain`) so catch-all servers are explicitly flagged rather than mislabeled as valid.
5. **Layer 5 — 8-Status Honesty Contract, 6 Verification Dimensions & Human Gate:** Records an explicit 6-dimension breakdown (`Domain DNS Status`, `MX Record Status`, `Pattern Discovery Method`, `Source of Pattern`, `Individual Mailbox Status`, `Human Review Status`) alongside `"What was checked"` / `"What remains unknown"` explanations and the 8 audit statuses:
   - `PUBLISHED` · `PROVIDER_VERIFIED` · `SMTP_ACCEPTED` · `DOMAIN_VALID` · `INFERRED` · `UNKNOWN` · `INVALID` · `REJECTED`
   - **Core Rule:** *A mail provider (`Google Workspace`, `Microsoft 365`, `Zoho`) or DNS `DOMAIN_VALID` check proves domain routing only—never that an individual founder's mailbox exists.*

### 2. Observed Results Across a 9-Founder Live Sample

Running `runLiveEmailDiscovery` read-only against 9 Indian startup founders in Koda's dataset produced the following real empirical distribution:

| Founder | Startup (`Domain`) | Discovery Method Observed | Candidate Format | Mail Provider | SPF / DMARC | Honest Status (Score) |
|---|---|---|---|---|---|---|
| Pratyush Kumar | Sarvam AI (`sarvam.ai`) | Public GitHub commit (`sarvamai/sarvam-ai-cookbook`) | `{first}@sarvam.ai` | Google Workspace | SPF pass / `quarantine` | `DOMAIN_VALID` (74/100 · mailbox unconfirmed) |
| Abhishek Nayak | Appsmith (`appsmith.com`) | Public GitHub commit (`appsmithorg/appsmith`) | `{first}@appsmith.com` | Google Workspace | SPF pass / `quarantine` | `DOMAIN_VALID` (74/100 · mailbox unconfirmed) |
| Tanmai Gopal | Hasura (`hasura.io`) | Public GitHub commit (`hasura/graphql-engine`) | `{first}@hasura.io` | Google Workspace | SPF pass / `reject` | `DOMAIN_VALID` (74/100 · mailbox unconfirmed) |
| Sudarshan Kamath | Smallest.ai (`smallest.ai`) | Stage/MX prior (`security@smallest.ai` filtered out) | `{first}@smallest.ai` | Google Workspace | SPF pass / `quarantine` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |
| Soham Ganatra | Composio (`composio.dev`) | Stage/MX prior (`security@composio.dev` filtered out) | `{first}@composio.dev` | Google Workspace | SPF pass / `reject` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |
| Pranay Prateek | SigNoz (`signoz.io`) | Stage/MX prior (`hello@signoz.io` filtered out) | `{first}@signoz.io` | Google Workspace | SPF pass / `reject` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |
| Dhravya Shah | Supermemory (`supermemory.ai`) | Stage/MX prior (no personal email published) | `{first}@supermemory.ai` | Custom MX | SPF pass / `quarantine` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |
| Rohit Agarwal | Portkey (`portkey.ai`) | Stage/MX prior (no personal email published) | `{first}@portkey.ai` | Custom MX | SPF pass / `none` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |
| Harshil Mathur | Razorpay (`razorpay.com`) | Stage/MX prior (no personal email published) | `{first}@razorpay.com` | Google Workspace | SPF pass / `quarantine` | `DOMAIN_VALID` (72/100 · mailbox unconfirmed) |

**What this empirical sample proved:** For developer-facing startups with active public repos (`3/9`: Sarvam AI, Appsmith, Hasura), GitHub commit metadata surfaced the corporate local-part convention with zero paid APIs. For the remaining `6/9`, websites exposed only role aliases (`security@`, `hello@`) or zero addresses. All `9/9` domains passed live DNS routing checks (`SPF=true`), yet none exposed a directly verified personal founder mailbox without paid verification or SMTP/OAuth bounce feedback—which is why Koda scores them conservatively (`72–74/100`, capped below `80`) and marks them `DOMAIN_VALID (Mailbox Unconfirmed)`.

### 3. Real Walls Hit & Scaling Economics (Per 1,000 Founders)

When pushing beyond manual/free public lookups toward 1,000+ founders, four hard technical walls appear:

1. **Catch-All Mail Gateways:** Most Indian startup domains hosted on Google Workspace or Microsoft 365 accept `RCPT TO` for arbitrary addresses or silently drop unauthenticated probes, turning direct SMTP checks into `UNKNOWN`.
2. **TCP Port 25 Blocking:** Cloud serverless platforms (Vercel, Netlify, AWS Lambda) and residential ISPs block outbound Port 25 to prevent spam, requiring a dedicated static-IP verification worker or bulk API.
3. **Unauthenticated API Quotas:** GitHub's public Search API is capped at 10 unauthenticated requests/minute; scaling beyond ~50 founders/run requires authenticated GitHub tokens or cached org-repo graphs.
4. **Founder Aliases vs. Employee Patterns:** Early founders sometimes use initials (`pk@`) or personal Gmail aliases before company email existed.

**Earned Fallback & Waterfall Cost per 1,000 Founders:**
Because Tiers 1–4 eliminate invalid/dead domains and resolve public commit/page formats at **$0**, a paid lookup is only needed on the unresolved subset:

| Tier | Operation | Coverage | Est. Cost / 1,000 Founders |
|---|---|---|---|
| **Tier 1 (Free)** | Public page scan + role filtering + GitHub commit pattern + DNS MX/SPF/DMARC | 1,000 domains checked; ~25–35% pattern-confirmed | **$0** |
| **Tier 2 (Verification)** | Bulk SMTP + catch-all verification API (e.g., MillionVerifier / BounceBan / ZeroBounce) | Validates candidate patterns (`~$1–$8 / 1k` checks) | **~$2 – $8** |
| **Tier 3 (Paid Waterfall)** | Enrichment waterfall (e.g., Hunter / Apollo / Prospeo / FullEnrich) triggered *only* for unresolved `UNKNOWN` founders (~450–600 of 1,000) | Covers hard/alias founder inboxes (`~$0.015–$0.04` per found email) | **~$7 – $20** |
| **Blended Production Cost** | **Free public forensics first, paid verification/waterfall only on fallbacks** | **Keeps bounce risk `<2%` with full provenance** | **~$9 – $28 / 1,000 founders** |

---

## Storage & Persistence Architecture

- **Workspace Persistence (`Browser Vaults` + Optional `Supabase` Cross-Device Sync):** Candidate profiles, saved drafts, email discovery reports, campaigns, and canonical outreach CRM records cache locally in per-account `localStorage` vaults (`koda_vault_v1:<email>`) AND synchronize via authenticated HTTP-only session cookies (`POST /api/auth/session`, `GET|PUT /api/workspace`) into `koda_users` and `koda_user_workspaces` when Supabase is configured. Browser vaults only hydrate *after* server-side `GET /api/auth/session` verification and are wiped on sign-out or unauthenticated visits so prior accounts never bleed across sessions.
- **Production-Hardened 7-Table PostgreSQL 17 Schema ([`supabase/schema.sql`](./supabase/schema.sql)):** Covers `koda_startups`, `koda_founders`, `koda_sync_runs`, `koda_outreach_records`, `koda_users`, `koda_user_workspaces`, and `koda_email_verifications` with Row Level Security (`rls_enabled = true`) on all 7 tables, least-privilege role grants (`anon`/`authenticated` restricted to read-only `SELECT` on catalog tables and revoked on all 5 private/server-only tables), lowercase email/domain `CHECK` constraints, and `search_path = ''` `updated_at` triggers. Supports both modern `SUPABASE_SECRET_KEY` (`sb_secret_...`, preferred) and legacy `SUPABASE_SERVICE_ROLE_KEY` ([`src/lib/supabase-rest.ts`](./src/lib/supabase-rest.ts)).
- **Directory & Email Verification Cache:** Startup/founder directories (`koda_startups`, `koda_founders`) and **30-day TTL email verification verdicts** (`koda_email_verifications`) run keyless in memory by default and persist automatically to Supabase when configured. Supports plug-in external mailbox verification (`EMAIL_VERIFIER_PROVIDER=millionverifier|zerobounce|bounceban|hunter|smtp_worker` + `EMAIL_VERIFIER_API_KEY` or `SMTP_WORKER_URL`) so catch-all and Port-25 blocked environments can confirm `PROVIDER_VERIFIED` mailboxes without re-billing on repeat lookups.

---

## Security & Safety Posture

- **Hard Safe Assignment Send Guard:** `SAFE_ASSIGNMENT_MODE` defaults to `true` (`process.env.SAFE_ASSIGNMENT_MODE !== "false"`). Across the Safe Simulator, SMTP (`nodemailer`), Resend API, Gmail OAuth, and Outlook Graph routes (`/api/outreach/send`), outbound sends deliver exclusively to the candidate's own confirmed test inbox, store intended founder targets strictly as metadata, and return HTTP `400` on founder addresses, any known startup domain, malformed emails, mismatched candidate addresses, `sendToFounder: true`, and batch/multi-recipient (`batch: true`, `recipients[]`, `founderIds[]`) requests.
- **Session Isolation & Private Route Gate:**
  - `DELETE /api/auth/session` atomically clears `koda_auth_session`, `koda_gmail_token`, and `koda_outlook_token` ([`src/app/api/auth/session/route.ts`](./src/app/api/auth/session/route.ts)), while `KodaContext` wipes browser workspace vaults on sign-out or unauthenticated load.
  - `WorkspaceShell` (`src/components/workspace/WorkspaceShell.tsx`) gates all private `/app/*` routes behind verified server sessions or explicit synthetic `?demo=sample` mode (keeping `/app/database` public) and redirects unauthenticated visits to `/auth?mode=login&next=...`.
  - Landing workspace CTAs (`Begin Onboarding Flow ↗`, footer workspace links) route through `/auth` with validated `/app/*` `next` paths, and `/auth` displays an explicit **"Currently signed in as ..."** switcher (**Continue to Workspace** / **Sign Out & Switch Account**) instead of silently dropping users into the last session.
- **Credential Hygiene & OAuth Return-Path Hardening:**
  - `GET /api/oauth/status` ([`src/app/api/oauth/status/route.ts`](./src/app/api/oauth/status/route.ts)) redacts `smtp.user` from client responses, returning only `{ configured, host }`.
  - Gmail OAuth ([`src/lib/oauth-session.ts`](./src/lib/oauth-session.ts), `/api/oauth/gmail/start`, `/api/oauth/gmail/callback`) enforces `sanitizeAppReturnPath()` (strict `/app/...` allowlist) so connecting Gmail returns directly to the active `/app/compose` draft or `/app/crm` view.
- **Pre-Ship Security Hardening:**
  - Strict public-hostname validation, post-DNS private/loopback/link-local/metadata CIDR blocking (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, `::1`, `::ffff:127.0.0.1`), and manual redirect checks (`src/lib/security.ts`, `src/lib/security-server.ts`).
  - Linear-time `@`-index email parser eliminating ReDoS (`src/lib/cv-parser.ts`), 100 KB / null-byte / file-extension bounds on `/api/parse-cv`, CRLF injection guards on email headers, and OData character allowlist validation on `/api/outreach/sync`.
  - Fail-closed `CRON_SECRET` timing-safe bearer auth on `/api/cron/sync-signals` (`503`/`401`), CSP + `X-Content-Type-Options: nosniff` + `X-Frame-Options: DENY` headers (`next.config.ts`), `Cache-Control: no-store, private` on API responses, and HTML-comment/override prompt-injection sanitization.
- **Automated Quality, Acceptance & Security Regression Suites:** Run `npm test` (13 Vitest suites / `64` tests covering unit behavior, `/pre-ship-security-red-team` regressions in `security-red-team.test.ts`, cross-device auth/workspace persistence, atomic cookie sign-out, & 30-day verifier cache in `persistence-and-verifier.test.ts`, and all 15 `A`–`O` acceptance criteria in `acceptance-suite.test.ts`) plus live local smoke checks (`tests/security/README.md`).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), TypeScript (strict), React 19
- **Styling & UI Motion:** Tailwind CSS v4, GSAP, Motion (Framer Motion), Lenis, Three.js / `@react-three/fiber`
- **Parsing, Mail & Validation:** `unpdf`, `mammoth`, `nodemailer`, Zod, Vitest
- **Integrations (All Optional):** Groq / OpenRouter / Gemini / OpenAI / Ollama (LLM prose polish), SMTP / Resend / Gmail & Microsoft Outlook PKCE OAuth 2.0, MillionVerifier / ZeroBounce / BounceBan / Hunter (`30-day` cache), Supabase PostgreSQL

---

## Production Setup Guide (Supabase Cloud Sync, Real Test Email & Mailbox Verification)

Koda runs keyless by default. To enable cross-device sync, real test emails in your inbox, and external mailbox verification (removing Port-25 blocks & catch-all ambiguity):

### Step 1: Enable Cross-Device Workspace & Auth Sync (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run** (creates all 7 RLS-hardened tables: `koda_startups`, `koda_founders`, `koda_sync_runs`, `koda_outreach_records`, `koda_users`, `koda_user_workspaces`, and `koda_email_verifications`).
3. Copy **Project URL** and your **`SUPABASE_SECRET_KEY`** (`sb_secret_...`, preferred) or legacy `service_role` key (Project Settings → API Keys).
4. Add to `.env.local` in `c:\Proofr`:
   ```env
   TOKEN_ENCRYPTION_SECRET=replace-with-a-long-random-secret
   SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_your-supabase-secret-key
   # Legacy fallback also supported: SUPABASE_SERVICE_ROLE_KEY=...
   ```
5. Restart the app and sign up/in at `/auth`. Look at `/app/database` — the top badge will switch to `WORKSPACE: SUPABASE CLOUD SYNC`.

### Step 2: Enable Real Self-Test Email Delivery (`SAFE_ASSIGNMENT_MODE=true`)
- **Zero-Config Option:** Click **Open in Mail App (Send Self-Test)** or **Download `.eml`** inside `/app/compose` to send via your local email client immediately.
- **Option A — Per-User Google Gmail OAuth 2.0 (Recommended for Multi-Evaluator Testing):**
  1. In Google Auth Platform / Google Cloud Console, enable **Gmail API**, add scopes (`openid`, `email`, `profile`, `https://www.googleapis.com/auth/gmail.send`, `https://www.googleapis.com/auth/gmail.readonly`), and register authorized redirect URIs `<origin>/api/auth/google/callback` and `<origin>/api/oauth/gmail/callback`.
  2. Add to `.env.local`:
     ```env
     SAFE_ASSIGNMENT_MODE=true
     GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
     GOOGLE_CLIENT_SECRET=your-google-client-secret
     ```
  3. Any evaluator can connect *their own* Gmail inside `/app/compose` and receive `[KODA TEST]` emails directly in their own inbox without sharing personal developer credentials.
- **Option B — Isolated Transactional SMTP Relay or Resend API:**
  - Configure an isolated relay such as Brevo (`SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) or set `RESEND_API_KEY=re_...` in `.env.local`. *(Never use a personal Google App Password.)*
- Restart `npm run dev` — **Gmail OAuth**, **SMTP Email**, or **Resend API** will show a green ready status inside `/app/compose`.

### Step 3: Enable Real Mailbox Verification (Bypasses Port 25 & Catch-Alls)
1. Sign up for an API key at **BounceBan** (best catch-all accuracy for Google Workspace/M365), **MillionVerifier**, **ZeroBounce**, or **Hunter**.
2. Add to `.env.local`:
   ```env
   EMAIL_VERIFIER_PROVIDER=bounceban
   EMAIL_VERIFIER_API_KEY=your-verifier-api-key
   ```
   *(Or deploy your own Port-25 SMTP probe service and set `SMTP_WORKER_URL` + `SMTP_WORKER_SECRET`.)*
3. Live checks in `/app/discover` and `/app/database` will now resolve `PROVIDER_VERIFIED` (`verified`), `INVALID` (`undeliverable`), or `UNKNOWN` (`catch_all`), and cache verdicts for **30 days** in `koda_email_verifications` so repeat checks cost `$0`.

### Step 4: Netlify Production Deployment (`netlify.toml`)
- [`netlify.toml`](./netlify.toml) configures `SECRETS_SCAN_OMIT_KEYS` (`NEXT_PUBLIC_APP_URL,NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,SUPABASE_URL,GOOGLE_CLIENT_ID,SAFE_ASSIGNMENT_MODE`) and `SECRETS_SCAN_OMIT_PATHS` (`.pre-ship-red-team/**`) so Netlify's build-output secret scanner does not block public Next.js inlined variables, while keeping `TOKEN_ENCRYPTION_SECRET`, `SUPABASE_SECRET_KEY`, and `GOOGLE_CLIENT_SECRET` strictly marked secret.
- `/auth` dynamically detects the runtime browser origin (`window.location.origin`) for OAuth setup notices across both local and production Netlify hosts.

---

## Local Development & Verification

```powershell
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To inspect domain DNS MX/SPF/DMARC directly from the CLI:

```powershell
npm run data:verify-dns
```
