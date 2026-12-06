---
name: cold-email-deliverability
description: Read-only DNS MX/SPF/DMARC fingerprinting, founder email pattern ranking, catch-all domain caveats, and <2% bounce-rate safety rules.
---

# Cold-Email Deliverability & DNS/MX/SPF/DMARC Verifier Skill

## 1. Read-Only DNS Fingerprinting
Use Node.js `dns.promises.resolveMx(domain)` and `dns.promises.resolveTxt(domain)` (with optional DoH fallback) without touching SMTP Port 25:
- **Google Workspace**: MX contains `google.com`, `googlemail.com`, or `aspmx.l.google.com`
- **Microsoft 365**: MX contains `protection.outlook.com`
- **Zoho**: MX contains `zoho.com` or `zoho.in`
- **Custom**: Any other MX exchanger
- **SPF / DMARC**: TXT contains `v=spf1` and `_dmarc.<domain>` TXT contains `v=DMARC1`

## 2. 4-Tier Discovery & Verification Waterfall ($4–$8 / 1,000 Founders)
1. **Tier 1 ($0)**: Normalize domain and rank patterns (`{first}@domain`, `{first}.{last}@domain`, `{f}{last}@domain`, `{first}_{last}@domain`).
2. **Tier 2 ($0)**: Check public GitHub commit headers, team pages, and DNS MX/SPF/DMARC records.
3. **Tier 3 ($0–$3/1k)**: Self-hosted SMTP probe (`EHLO -> MAIL FROM -> RCPT TO`, no mail sent) on a clean VPS with Port 25 open + catch-all probe.
4. **Tier 4 ($3–$6/1k)**: Route only unresolved/catch-all domains (~30–40%) to specialized paid catch-all verifiers.

## 3. Bounce Protection
- Store only `inferred_email_pattern` (e.g., `{first}@domain`) during the assignment—never email real founders.
- Keep hard bounce rate `< 2%` in production by excluding unverified catch-alls from automated sequences.
