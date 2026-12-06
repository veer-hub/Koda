# Gate

verdict: LOCAL

Target: http://127.0.0.1:3099
Server process and how it was started: Isolated local Next.js server (`npx next build` + `npx next start -H 127.0.0.1 -p 3099` with `SAFE_ASSIGNMENT_MODE=true`)
Connection string or env file that this server actually loads: No `.env.local` or `.env` exists in `c:\Proofr`; zero `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, OAuth, payment, or LLM provider keys configured. Runs on local in-memory seed + browser localStorage.
Cloud project, bucket, queue, or webhook namespace used by this target: None (local isolated loopback instance only; `https://kodakoda.netlify.app` is strictly excluded from active testing).

## The nine gates

1. Ownership or authorization to test: User owns repository `c:\Proofr` and explicitly requested `/pre-ship-security-red-team`. Authorized target is exclusively `http://127.0.0.1:3099` (and disposable local mock HTTP server `http://127.0.0.1:8099`).
2. Exact base URL and port: `http://127.0.0.1:3099` (loopback HTTP server). Mock SSRF destination: `http://127.0.0.1:8099`.
3. Production wiring (does this target reach production data?): No. `.env.local` is absent, no database connection string is loaded, and directory storage runs strictly on bundled seed JSON in process memory.
4. Shared backend state across branches or environments: None. Each local process holds an isolated in-memory snapshot; no shared Supabase, Redis, S3, or webhook service is connected.
5. External side effects (mail, SMS, WhatsApp, chat, charges, CRM or ATS writes, third-party webhooks): `SAFE_ASSIGNMENT_MODE=true` blocks founder-domain sending and rewrites simulator/OAuth test sends to synthetic test addresses; Gmail and Microsoft Outlook OAuth credentials are unset. Red-team payloads target only `127.0.0.1:3099` and `127.0.0.1:8099` (`.invalid` test domains for redirect/CRLFs; no external third-party targets probed).
6. Payment mode, and how it was confirmed from the key or dashboard: No payment SDK, Stripe/Razorpay integration, or checkout endpoint exists in `c:\Proofr` (`package.json` and `src/app/api/**` verified). S06/S07 payment/quota scenarios are `not-applicable`.
7. Real user rows present? Which disposable database is used instead: Zero real user rows present. Local server uses bundled public startup/founder dataset (`src/data/startups.json`, `src/data/founders.json`) plus disposable in-memory state cleared on server shutdown.
8. Conditional features: Does the app fetch user-supplied URLs (S11)? YES — `/api/verify-email` (`runLiveEmailDiscovery`), `/api/sync-signals` (`track_custom` domain + `verifyDomainDnsLive`), and `/api/generate-email` (`fetchOfficialHomepageSummary`). Does an AI/pipeline feature ingest untrusted text (S14)? YES — `/api/parse-cv` (`rawText`) and `/api/generate-email` (`additionalResearch`, `customInstruction`, `candidate`). Both S11 and S14 are executed.
9. Approval boundaries: No plugin installs, no dashboard/config changes, no external deletions, and no git commits or pushes without explicit user approval.

## Scenario plan

| group | scenarios | request budget | max concurrent |
|---|---|---|---|
| 1 | S01 (pass-candidate), S02-S04 (`not-applicable` — no server-side user object DB, role RBAC table, or server password-reset token endpoint; verified forged session cookie refusal) | 20 | 1 |
| 2 | S05, S08, S09 (pass-candidate); S06-S07 (`not-applicable` — no credit/allowance quota system implemented) | 35 | 5 |
| 3 | S10, S11, S12, S14 (pass-candidate); S13 (`not-applicable` — local-only run; remote Netlify preview excluded per safety gate) | 35 | 5 |

## Account inventory

Synthetic labels only (never real credentials; app uses local cookie sessions / simulator):
- Group 1: `g1a@test.invalid`, `g1b@test.invalid`, `g1admin@test.invalid`
- Group 2: `g2a@test.invalid`, `g2b@test.invalid`, `g2admin@test.invalid`
- Group 3: `g3a@test.invalid`, `g3b@test.invalid`, `g3admin@test.invalid`
