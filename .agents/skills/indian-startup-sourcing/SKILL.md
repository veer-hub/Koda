---
name: indian-startup-sourcing
description: ToS-compliant extraction of Indian startup profiles, active_needs, recent_triggers, and product_audit_hooks from open public APIs and datasets.
---

# Indian Startup Needs & Trigger Research Skill

## 1. ToS-Compliant Sources Only
- **Company Universe**: `yc-oss/api` (`https://yc-oss.github.io/api/companies/all.json`, MIT) filtered for India.
- **Funding & Stage Signals**: `fliarbi/indian-startup-funding` (`CC-BY-NC-4.0`, attributed) + public Indian tech press articles with explicit `source_url`.
- **Live Hiring & `active_needs`**: Official unauthenticated ATS job-board APIs (Greenhouse, Ashby, Lever) + GitHub Public Org API + official `/careers`, `/about`, `/blog` pages.
- **Forbidden**: No scraping behind auth walls (LinkedIn, Crunchbase Pro, Tracxn, Wellfound login walls).

## 2. Required Schema Fields
Each startup record requires:
- `active_needs[]`: concrete bottlenecks with `id`, `category`, `title`, `evidence_url`, `required_skills[]`, `urgency`.
- `recent_triggers[]`: dated milestones with `date`, `summary`, `source_url`.
- `product_audit_hooks[]`: specific, verifiable UX/SDK/API observations.
- `why_work_here`: authentic personal thesis for why a founding intern would join.
