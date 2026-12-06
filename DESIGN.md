# Koda — High-Craft Visual Design System & Architecture Contract

Grounded directly in our live visual audit of `mpped.com`, `design-taste-frontend`, `impeccable`, `emil-design-eng`, and `apple-design`.

## 1. Visual World & Aesthetic Polarity

**Koda** pairs an **editorial serif marketing/onboarding voice** ("concierge intelligence, trustworthy research feel") with a **razor-clean neutral workspace** and a single high-saturation **Electric Cobalt (`#0032ff`)** accent. Zero generic purple/indigo templates, zero cluttered SaaS gradients.

- **Light Mode (Default Workspace):**
  - App Canvas: `#f3f5f8` (cool slate-tinted off-white)
  - Paper Surface / Cards: `#ffffff`
  - Muted Surface / Controls: `#eef1f5`, secondary button `#e4e8ee` (`hover: #d8dee6`)
  - Hairline Borders: `1px solid #e6e9ee` (strong `#cfd5dd`)
  - Atmospheric Frame Backdrop (used strictly around preview/onboarding showcase containers): soft diagonal mesh `#c5d8ff -> #e5e6fa -> #f5dccb`
  - Night Footer / High-Contrast Band: `#0b1330`
- **Dark Mode (`data-theme="dark"` on `<html>`):**
  - App Canvas: `#090a0d`
  - Elevated Surface / Cards: `#13151a` (`hover: #1a1d24`)
  - Hairline Borders: `1px solid rgba(255, 255, 255, 0.08)` (strong `rgba(255, 255, 255, 0.14)`)
  - Soft Cobalt Accent: `#7fa2ff` (primary CTA `#0032ff` with `#ffffff` ink)
- **Primary Accent & Grounding Wash:**
  - Primary Accent: `#0032ff` (`hover: #0028cc`)
  - Soft Grounding Tint: `#e9edff` (used **strictly** to highlight active table rows with a `3px` left `#0032ff` bar AND to highlight fact-grounded personalization spans inside the email composer)
- **Typography Inks:**
  - Strong Ink: `#14171c` (dark mode `#f4f6fa`)
  - Muted Ink: `#5f6672` (dark mode `#9ca3af`)
  - Faint Ink: `#99a0ab`
- **Semantic Status Tones:**
  - Live / Verified / Replied: `#0d7a43` ink on `#e8f7ef` surface (`1px solid #b7e4cc`)
  - Info / Safe Mode: `#0057b8` ink on `#e6effa` surface
  - Warning / Follow-up Due: `#805406` ink on `#fff5df` surface
  - Danger / Bounced: `#b34752` ink on `#fbecef` surface

---

## 2. Three-Font Editorial-Meets-Precision Hierarchy

1. **Editorial Display (`--font-serif`):** `EB Garamond` (`400`, `500`, `600`), negative tracking (`-0.02em` to `-0.03em`), tight leading (`1.08`). Used for page titles, onboarding headlines, and hero metrics.
2. **Product Interface (`--font-sans`):** `Instrument Sans` (fallback `system-ui`), crisp weights `400/500/600`, `font-variant-numeric: tabular-nums` on all scores, ranks, dates, and word counts.
3. **Email Composer Canvas (`--font-email`):** Native recipient-style clean sans (`12pt`, line-height `1.6`) so drafts look indistinguishable from real Gmail/Outlook messages rather than "app cards."
4. **Code / Pattern / IDs (`--font-mono`):** `JetBrains Mono` / `Geist Mono` for email patterns (`{first}@sarvam.ai`), DNS records, and `fact_ids`.

---

## 3. Elevation, Radii & Motion Physics

- **Radii:** Controls & inputs `8px` (`sm`), buttons & rows `10px` (`md`), workspace cards `14px` (`lg`), showcase containers `24px`.
- **Float Shadows:**
  - Card subtle: `0 1px 2px rgb(20 23 28 / 6%), 0 8px 24px -16px rgb(20 23 28 / 22%)`
  - Showcase / Modal float: `0 1px 2px rgb(20 23 28 / 6%), 0 24px 56px -24px rgb(20 23 28 / 34%)`
- **Motion Rules (`emil-design-eng` + `apple-design`):**
  - Custom curves: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
  - Every button has `:active { transform: scale(0.97); transition: transform 120ms var(--ease-out); }`.
  - Popovers/menus enter from `scale(0.96)` + `opacity: 0` with `transform-origin` anchored to trigger (never `scale(0)`).
  - Zero animation on rapid table row navigation; drawer transitions stay `<= 280ms`.
  - Strict `@media (prefers-reduced-motion: reduce)` fallback and zero cumulative layout shift (`CLS = 0`).

---

## 4. Five-Screen Product Blueprint (Mapped Spirit + Indian Startup Real-Time Sync)

| Screen | Surface Mode | Signature Layout & Craft Details |
|---|---|---|
| **1. Add Your Background** | **Onboard / Operate** | Atmospheric gradient showcase framing a centered floating upload card (`Drag & drop PDF` via `unpdf` + raw bio paste + 1-click Sample Personas) paired side-by-side with a **"What Koda read"** floating extraction card showing live parsed facts & Proof-of-Work chips. |
| **2. Find the Right People** | **Operate** | Clean top **Live Signal Sync** strip (`Sync Live ATS & YC Jobs`, `+ Track Custom Startup`, last synced timestamp) above a dense `mpped.com`-inspired ranked directory table (`Rank \| Founder \| Role \| Startup \| City \| Live Need & Match`). Active row gets `#0032ff` left bar + `#e9edff` wash; expandable inline breakdown shows `60% Need Fit + 40% Warmth`. |
| **3. Profile View (Dossier)** | **Read + Operate** | Concierge dossier with vertical hairline experience/need timeline, **Live ATS Openings** (`LIVE` green dot + posted date + direct careers link), 90-day triggers, product audit hooks, founder public hook, and Read-Only **DNS/MX Deliverability Card**. |
| **4. Review & Send Emails** | **Operate (Split Pane)** | `mpped.com` signature two-pane layout: **Left** native-font email composer with **inline `#e9edff` highlighted grounded sentences** + Proof-of-Work attachment pill + Safe Test Recipient lock + `Send Safe Test`; **Right** sticky recipient dossier card + toggleable `fact_ids` + Live Pre-Send Linter (`<=115w`, `0` AI clichés). |
| **5. Track Outreach** | **Operate** | Pipeline KPI strip + CRM table + slide-over **Thread Drawer** (`--ease-drawer`) showing real `[TEST SEND]` headers, live Gmail/Outlook OAuth status cards, `Sync Replies`, instant *Simulate Reply / Bounce*, and Day +4 follow-up generator. |
