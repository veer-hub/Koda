---
name: outlook-graph-oauth
description: Encapsulates Microsoft Entra multi-tenant /common PKCE OAuth 2.0, draft-then-send conversationId capture, Graph reply polling, and SAFE_ASSIGNMENT_MODE send interception.
---

# Microsoft Graph Outlook OAuth & Thread Sync Skill

## 1. Entra ID Registration & Scopes
- **Authority**: `https://login.microsoftonline.com/common/oauth2/v2.0` (supports personal `@outlook.com`/`@hotmail.com` and corporate M365 accounts).
- **Scopes**: `openid profile email offline_access User.Read Mail.Send Mail.Read`
- **Audit Note**: Unlike Google Restricted Gmail scopes, Microsoft Entra does not require a paid CASA Tier-2 audit for development/beta evaluation.

## 2. PKCE Authorization Flow
- Generate `code_verifier` (32+ random bytes base64url), `code_challenge = S256(code_verifier)`, and random `state`.
- Store `{ state, code_verifier }` in an `HttpOnly`, `SameSite=Lax` cookie.
- Exchange `code` at `POST https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Encrypt `access_token` and `refresh_token` with AES-256-GCM before persisting; never leak tokens to client bundles.

## 3. Draft-then-Send (`conversationId` Capture)
1. `POST https://graph.microsoft.com/v1.0/me/messages` -> persist `id` and `conversationId`.
2. `POST https://graph.microsoft.com/v1.0/me/messages/{id}/send`.

## 4. Reply & Bounce Polling
- Query `GET https://graph.microsoft.com/v1.0/me/messages?$filter=conversationId eq '{conversationId}'&$select=id,from,receivedDateTime,subject,bodyPreview`.
- Flag `mailer-daemon`/`postmaster` as `Bounced`; flag replies where `from != userEmail` as `Replied`.

## 5. Mandatory Safety Guard (`SAFE_ASSIGNMENT_MODE`)
When `SAFE_ASSIGNMENT_MODE !== "false"`, server handlers MUST strip founder emails from `toRecipients` and send strictly to the authenticated user's own email with `[TEST SEND | Target: <Founder> @ <Startup>]`.
