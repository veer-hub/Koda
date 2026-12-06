# Security Regression Rerun Runbook

1. **Fast Unit & Route-Handler Regression Suite (zero network / zero credentials)**:
   ```powershell
   npm test
   ```
   Runs `src/lib/__tests__/security-red-team.test.ts` covering `S01`, `S05`, `S08` (ReDoS, CRLF, OData), `S09`, `S10`, `S11`, `S12`, and `S14`.

2. **Live Local Server Smoke Verification** (run strictly against an isolated local build, never production):
   ```powershell
   npm run build
   $env:SAFE_ASSIGNMENT_MODE='true'; npx next start -H 127.0.0.1 -p 3099
   ```
   In a second terminal:
   ```powershell
   $env:APP_URL='http://127.0.0.1:3099'; node tests/security/red-team-smoke.mjs
   ```
