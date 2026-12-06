import { z } from "zod";

export const AtsProviderSchema = z.enum(["ashby", "greenhouse", "lever"]);
export type AtsProvider = z.infer<typeof AtsProviderSchema>;

export const AtsSourceSchema = z.object({
  provider: AtsProviderSchema,
  slug: z.string().min(1),
  careers_url: z.string().url().optional(),
});
export type AtsSource = z.infer<typeof AtsSourceSchema>;

export const NeedCategorySchema = z.enum(["engineering", "product", "gtm", "ai_infra"]);
export type NeedCategory = z.infer<typeof NeedCategorySchema>;

export const CitySchema = z.enum(["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"]);
export type City = z.infer<typeof CitySchema>;

export const StageSchema = z.enum(["Pre-Seed", "Seed", "Series A", "Series B+"]);
export type Stage = z.infer<typeof StageSchema>;

export const MxProviderSchema = z.enum(["Google Workspace", "Microsoft 365", "Zoho", "Custom"]);
export type MxProvider = z.infer<typeof MxProviderSchema>;

export const CompanyNeedSchema = z.object({
  id: z.string().min(1),
  category: NeedCategorySchema,
  title: z.string().min(1),
  evidence_url: z.string().url(),
  required_skills: z.array(z.string().min(1)).min(1),
  urgency: z.enum(["high", "medium"]),
  is_live_ats: z.boolean().optional(),
  posted_at: z.string().optional(),
  location: z.string().optional(),
});
export type CompanyNeed = z.infer<typeof CompanyNeedSchema>;

export const RecentTriggerSchema = z.object({
  id: z.string().min(1),
  date: z.string().min(4),
  summary: z.string().min(1),
  source_url: z.string().url(),
});
export type RecentTrigger = z.infer<typeof RecentTriggerSchema>;

export const StartupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  domain: z.string().min(3),
  city: CitySchema,
  sector: z.string().min(1),
  stage: StageSchema,
  one_liner: z.string().min(1),
  tech_stack: z.array(z.string().min(1)).min(1),
  active_needs: z.array(CompanyNeedSchema).min(1),
  recent_triggers: z.array(RecentTriggerSchema).min(1),
  product_audit_hooks: z.array(z.string().min(1)).min(1),
  why_work_here: z.string().min(10),
  source_tags: z.array(z.string()).default([]),
  ats_source: AtsSourceSchema.optional(),
  last_synced_at: z.string().optional(),
  is_live_discovered: z.boolean().optional(),
});
export type Startup = z.infer<typeof StartupSchema>;

export const FounderSchema = z.object({
  id: z.string().min(1),
  startup_id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  education: z.array(z.string()),
  past_companies: z.array(z.string()),
  themes_and_interests: z.array(z.string()),
  public_hook: z.string().min(5),
  public_hook_url: z.string().url(),
  inferred_email_pattern: z
    .string()
    .min(3)
    .refine((val) => val.includes("{") && val.includes("@"), {
      message: "Must be a pattern template (e.g. {first}@domain), never a raw email address",
    }),
  mx_provider: MxProviderSchema,
  has_spf: z.boolean().default(true),
  has_dmarc: z.boolean().default(false),
  dns_checked_at: z.string().optional(),
});
export type Founder = z.infer<typeof FounderSchema>;

export const ProofOfWorkSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  metric: z.string().min(1),
  stack: z.array(z.string()),
  url: z.string().optional(),
});
export type ProofOfWork = z.infer<typeof ProofOfWorkSchema>;

export const CandidateProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  headline: z.string(),
  education: z.array(z.string()),
  past_companies: z.array(z.string()),
  skills: z.array(z.string()),
  interests: z.array(z.string()),
  proof_of_work: z.array(ProofOfWorkSchema),
  target_cities: z.array(CitySchema),
  target_stages: z.array(StageSchema),
  raw_text: z.string().optional(),
});
export type CandidateProfile = z.infer<typeof CandidateProfileSchema>;

export interface MatchFactCitation {
  fact_id: string;
  source: "company_need" | "trigger" | "audit_hook" | "candidate_proof" | "warm_commonality";
  label: string;
  detail: string;
  url?: string;
}

export interface MatchReason {
  axis: "need_fit" | "warm_commonality";
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface MatchResult {
  founder: Founder;
  startup: Startup;
  totalScore: number;
  needFitScore: number;
  warmthScore: number;
  matchedNeeds: CompanyNeed[];
  matchedSkills: string[];
  reasons: MatchReason[];
  citations: MatchFactCitation[];
}

export type EmailAngle = "company_need" | "product_audit" | "shared_context";

export interface HighlightedSpan {
  text: string;
  fact_id: string;
  label: string;
}

export interface EmailDraft {
  id: string;
  founder_id: string;
  startup_id: string;
  angle: EmailAngle;
  subject: string;
  body: string;
  fact_ids: string[];
  highlighted_spans: HighlightedSpan[];
  citations: MatchFactCitation[];
  engine_mode: "groq" | "openrouter" | "ollama" | "deterministic";
}

export interface LintIssue {
  id: string;
  severity: "error" | "warning";
  message: string;
}

export interface LintResult {
  score: number;
  passed: boolean;
  wordCount: number;
  subjectWordCount: number;
  clichesFound: string[];
  hasNeedCitation: boolean;
  hasProofCitation: boolean;
  issues: LintIssue[];
}

export type OutreachStage =
  | "Drafted"
  | "Test Sent"
  | "Follow-up Due"
  | "Replied"
  | "Bounced"
  | "Meeting Booked";

export type OAuthProvider = "simulator" | "gmail" | "outlook";

export interface ThreadMessage {
  id: string;
  sender: "candidate" | "founder_sim" | "mailer_daemon" | "self_test";
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
}

export interface OutreachRecord {
  id: string;
  founder_id: string;
  startup_id: string;
  founder_name: string;
  startup_name: string;
  startup_domain: string;
  inferred_pattern: string;
  stage: OutreachStage;
  provider: OAuthProvider;
  angle: EmailAngle;
  subject: string;
  body: string;
  fact_ids: string[];
  linter_score: number;
  safe_to_email: string;
  thread_id?: string;
  message_id?: string;
  sent_at?: string;
  follow_up_due_at?: string;
  last_synced_at?: string;
  messages: ThreadMessage[];
}

export interface LiveSyncReport {
  syncedAt: string;
  storageMode: "supabase" | "memory";
  atsBoardsChecked: number;
  newJobsIngested: number;
  newStartupsDiscovered: number;
  dnsVerifiedCount: number;
  recentUpdates: Array<{
    startupId: string;
    startupName: string;
    type: "live_job" | "new_startup" | "dns_verified";
    summary: string;
  }>;
}
