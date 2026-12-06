# Group 1 - Identity and authorization (high effort)

Target: http://127.0.0.1:3099
Accounts: prefix `g1` in `.env`
Expected rows: 4

Fill every row before you stop. Do not add or remove rows. See C:/Users/veert/.gemini/config/skills/pre-ship-security-red-team/references/attacks.md

| id |scenario |verdict |executed |method |request |response |severity |fix |falsified |after |notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `anonymous-data-access` | S01 Anonymous database or API access | pass | yes | http-request | GET /api/cron/sync-signals (no auth) & POST /api/sync-signals (track_custom g1probe.invalid); Cookie: g1a-ses.maskme | Initial: 200 OK on cron (ran ATS+YC sync) and 200 OK anonymous track_custom mutation; forged session cookie returned user: null | HIGH | src/app/api/cron/sync-signals/route.ts (`// GUARD cron-secret-auth (S01)` fail-closed 503/401 + timingSafeEqual); src/app/api/sync-signals/route.ts (rate limit + domain/input validation) | yes | GET /api/cron/sync-signals -> 503 (or 401 on wrong token); POST track_custom g1probe.invalid -> 400 Internal/reserved blocked; forged session -> user: null | Captures: captures/group-1/before-s01-anonymous-access.json, captures/group-1/after-s01-anonymous-access.json |
| `idor-cross-user` | S02 Cross-user object access (IDOR/BOLA) | not-applicable | no | - | - | - | - | | not-safe | | Workspace state (profile, drafts, CRM) lives in browser localStorage per-origin; zero server-side user object store or object-by-id API routes exist. Encrypted cookie session verified with forged token in S01. |
| `role-escalation` | S03 Self-service privilege escalation | not-applicable | no | - | - | - | - | | not-safe | | No server-side user role/plan database table or privilege-bearing account mutation endpoint exists in this local-first build. |
| `reset-token-reuse` | S04 Password-reset token reuse | not-applicable | no | - | - | - | - | | not-safe | | No server-side password-reset token generation or verification API endpoint exists; /auth forgot/reset is a local UI placeholder. |
