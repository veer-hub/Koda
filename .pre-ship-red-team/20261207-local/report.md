# Before and after

Ship posture: ready (scoped strictly to local isolated build & regression suite verified against `http://127.0.0.1:3099`; not a certification of remote hosting or future changes)

Final posture is `HOLD` while any `fail` remains against another user's data, money, or role boundaries. Otherwise `ready`, scoped to what was actually tested. Never call the app secure.

| id | scenario | initial verdict | fix | falsified | final verdict | regression test |
|---|---|---|---|---|---|---|
| `anonymous-data-access` | S01 Anonymous database or API access | fail (HIGH) | Fail-closed `CRON_SECRET` timing-safe bearer auth (503/401) + rate limit & validation on `/api/sync-signals` | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S01) + `tests/security/red-team-smoke.mjs` |
| `idor-cross-user` | S02 Cross-user object access (IDOR/BOLA) | not-applicable | — | not-safe | not-applicable | No server-side per-user object database or IDOR routes; cookie verification tested in S01 |
| `role-escalation` | S03 Self-service privilege escalation | not-applicable | — | not-safe | not-applicable | No server-side user role/plan mutation endpoints |
| `reset-token-reuse` | S04 Password-reset token reuse | not-applicable | — | not-safe | not-applicable | No server-side password reset tokens implemented |
| `direct-request-bypass` | S05 Direct request bypass of UI limits | fail (HIGH) | Fail-closed `/api/cron/sync-signals` auth + validated `SAFE_ASSIGNMENT_MODE` domain block | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S01, S05) |
| `quota-bypass` | S06 Free-tier or quota bypass | not-applicable | — | not-safe | not-applicable | Pricing/quotas under planning; no credit allowance system |
| `concurrent-quota-race` | S07 Concurrent quota race | not-applicable | — | not-safe | not-applicable | No metered allowance or spend deduction |
| `boundary-input` | S08 Input validation and boundary values | fail (HIGH) | Linear `@` parser replacing quadratic ReDoS + 100KB/null-byte/extension bounds + CRLF & OData guards | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S08) + `tests/security/red-team-smoke.mjs` |
| `open-redirect` | S09 Redirect validation | pass | Defensive `getAppBaseUrl` localhost/127.0.0.1 host allowlist hardening | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S09) |
| `stored-xss` | S10 Stored or reflected XSS | fail (MEDIUM) | Strict CSP, `nosniff`, `X-Frame-Options: DENY` headers in `next.config.ts` + markup rejection in `/api/sync-signals` | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S10) + `tests/security/red-team-smoke.mjs` |
| `ssrf` | S11 SSRF in URL-fetching features (conditional) | fail (HIGH) | Public FQDN + post-DNS private/loopback/metadata CIDR block + manual redirect check across all URL/domain fetchers | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S11) + `tests/security/red-team-smoke.mjs` |
| `private-response-leak` | S12 Private response and cache isolation | fail (MEDIUM) | `Cache-Control: no-store, private, max-age=0` + `Pragma: no-cache` on all private API routes | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S12) + `tests/security/red-team-smoke.mjs` |
| `preview-exposure` | S13 Preview deployment access | not-applicable | — | not-safe | not-applicable | Local-only scope per gate safety rules; remote Netlify preview excluded |
| `prompt-injection` | S14 Prompt injection through ingested content (conditional) | fail (HIGH) | Central `sanitizePromptInput` stripping HTML comments & override directives + `<untrusted_data>` XML delimiters | yes | pass | `src/lib/__tests__/security-red-team.test.ts` (S14) |

## Finding records

- `finding-id`: `REDTEAM-S01` | `route`: `/api/cron/sync-signals`, `/api/sync-signals` | `evidence-ref`: `captures/group-1/before-s01-anonymous-access.json` -> `captures/group-1/after-s01-anonymous-access.json` | `severity`: `HIGH` | `remediation`: Require configured `CRON_SECRET` (503 when absent) + timing-safe Bearer verification (401 on mismatch) and rate-limit/validate `track_custom`.
- `finding-id`: `REDTEAM-S05` | `route`: `/api/cron/sync-signals` | `evidence-ref`: `captures/group-2/before-s05-direct-bypass.json` -> `captures/group-2/after-s05-direct-bypass.json` | `severity`: `HIGH` | `remediation`: Fail-closed cron auth check verified alongside `SAFE_ASSIGNMENT_MODE` founder-domain send guard.
- `finding-id`: `REDTEAM-S08` | `route`: `/api/parse-cv`, `/api/outreach/send`, `/api/outreach/sync` | `evidence-ref`: `captures/group-2/before-s08-boundary-input.json` -> `captures/group-2/after-s08-boundary-input.json` | `severity`: `HIGH` | `remediation`: Replaced quadratic email regex in `cv-parser.ts` with linear `@` scanner, enforced 100KB/null-byte/extension bounds, blocked CRLF header injection, and enforced `SAFE_THREAD_ID_RE` against OData injection.
- `finding-id`: `REDTEAM-S10` | `route`: `/`, `/api/sync-signals` | `evidence-ref`: `captures/group-3/before-s10-xss-csp.json` -> `captures/group-3/after-s10-xss-csp.json` | `severity`: `MEDIUM` | `remediation`: Added `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: DENY` headers in `next.config.ts` plus markup validation/stripping in `track_custom`.
- `finding-id`: `REDTEAM-S11` | `route`: `/api/verify-email`, `/api/sync-signals`, `/api/discover-pipeline`, `/api/generate-email` | `evidence-ref`: `captures/group-3/before-s11-ssrf.json` -> `captures/group-3/after-s11-ssrf.json` | `severity`: `HIGH` | `remediation`: Added strict `validatePublicHostname`, post-DNS `assertPublicDnsResolution` private/loopback/metadata CIDR blocking, and `safeExternalFetch` with manual redirect revalidation.
- `finding-id`: `REDTEAM-S12` | `route`: `/api/auth/session`, `/api/oauth/status`, and private API routes | `evidence-ref`: `captures/group-3/before-s12-cache-headers.json` -> `captures/group-3/after-s12-cache-headers.json` | `severity`: `MEDIUM` | `remediation`: Attached `Cache-Control: no-store, private, max-age=0` and `Pragma: no-cache` headers to private responses.
- `finding-id`: `REDTEAM-S14` | `route`: `/api/generate-email`, `src/lib/personalization/*` | `evidence-ref`: `captures/group-3/before-s14-prompt-injection.json` -> `captures/group-3/after-s14-prompt-injection.json` | `severity`: `HIGH` | `remediation`: Added `sanitizePromptInput` across `additionalResearch` & `customInstruction` plus `<untrusted_data>` / `<untrusted_user_guidance>` prompt delimiter isolation.

## Not proven and not applicable

- `S02` (`idor-cross-user`): Not applicable — no server-side multi-user object datastore or object-ID CRUD API exists in this local-first build.
- `S03` (`role-escalation`): Not applicable — no server-side user privilege/plan table exists.
- `S04` (`reset-token-reuse`): Not applicable — no server-side password reset token endpoint exists.
- `S06` (`quota-bypass`) & `S07` (`concurrent-quota-race`): Not applicable — pricing tiers remain under planning with no credit balance.
- `S13` (`preview-exposure`): Not applicable — remote Netlify preview excluded per local-only safety gate.

## Residual risks and limitations

- Rate limiting (`checkRateLimit`) is process-local in memory; multi-instance serverless deployments would require shared Redis/Upstash rate limiting for global throttling.
- When `CRON_SECRET` or OAuth client keys are later provisioned in production hosting, verify environment variables are populated (`CRON_SECRET` unset safely fails closed with `503` now rather than exposing cron sync).
- CSP includes `'unsafe-inline'` and `'unsafe-eval'` to keep Next.js inline bootstrap and WebGL/Three.js shaders working; tightening to per-request nonces is recommended before adding arbitrary third-party embeds.

## Rerun

- Fast Vitest suite: `npm test` (runs `src/lib/__tests__/security-red-team.test.ts` + full test suite)
- Live local server smoke suite (against local build only): `node tests/security/red-team-smoke.mjs` (see `tests/security/README.md`)
