import { z } from "zod";

export const AtsProviderSchema = z.enum(["ashby", "greenhouse", "lever"]);
export type AtsProvider = z.infer<typeof AtsProviderSchema>;

export const AtsSourceSchema = z.object({
  provider: AtsProviderSchema,
  slug: z.string().min(1),
  careers_url: z.string().url().optional(),
});
export type AtsSource = z.infer<typeof AtsSourceSchema>;

export const NeedCategorySchema = z.enum([
  "engineering",
  "product",
  "design",
  "gtm",
  "ai_infra",
  "data",
  "ops_finance",
]);
export type NeedCategory = z.infer<typeof NeedCategorySchema>;

export type CandidateTrack =
  | "Engineering & AI"
  | "Product & Design"
  | "Growth, Sales & GTM"
  | "Data & Analytics"
  | "Finance, Risk & Ops"
  | "Founder's Office & Strategy"
  | "Other / Specialist Domain";

export const CitySchema = z.enum(["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"]);
export type City = z.infer<typeof CitySchema>;

export const StageSchema = z.enum(["Pre-Seed", "Seed", "Series A", "Series B+"]);
export type Stage = z.infer<typeof StageSchema>;

export const MxProviderSchema = z.enum(["Google Workspace", "Microsoft 365", "Zoho", "Custom"]);
export type MxProvider = z.infer<typeof MxProviderSchema>;

export const HiringSignalCategorySchema = z.enum([
  "verified_open_role",
  "public_hiring_signal",
  "product_opportunity_hypothesis",
]);
export type HiringSignalCategory = z.infer<typeof HiringSignalCategorySchema>;

export const HiringSignalStatusSchema = z.enum(["active", "closed", "unknown"]);
export type HiringSignalStatus = z.infer<typeof HiringSignalStatusSchema>;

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
  signal_category: HiringSignalCategorySchema.optional(),
  employment_type: z.string().optional(),
  last_checked_at: z.string().optional(),
  status: HiringSignalStatusSchema.optional(),
  source_description: z.string().optional(),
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
  logo_url: z.string().url().optional(),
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
  avatar_url: z.string().url().optional(),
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

export const CandidateExtractedSnapshotSchema = z.object({
  skills: z.array(z.string()),
  education: z.array(z.string()),
  past_companies: z.array(z.string()),
  proof_of_work: z.array(ProofOfWorkSchema),
  extracted_at: z.string(),
  engine: z.string().optional(),
});
export type CandidateExtractedSnapshot = z.infer<typeof CandidateExtractedSnapshotSchema>;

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
  answers: z
    .object({
      excitingProblems: z.string().optional(),
      proudBuild: z.string().optional(),
      idealRole: z.string().optional(),
    })
    .optional(),
  raw_text: z.string().optional(),
  extracted_snapshot: CandidateExtractedSnapshotSchema.optional(),
  rejected_facts: z.array(z.string()).optional(),
  confirmed_at: z.string().optional(),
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
  hasSuitableOpening: boolean;
  openingRejectionReason?: string;
  whyRelevant?: string;
  matchedDomainClusters?: string[];
  matchedNeeds: CompanyNeed[];
  matchedSkills: string[];
  missingSkills: string[];
  projectRelevanceScore: number;
  hiringSignalCategory: HiringSignalCategory;
  hasMissingSourceEvidence: boolean;
  reasons: MatchReason[];
  citations: MatchFactCitation[];
}

export type EmailDiscoveryMethod =
  | "public_page_direct"
  | "public_colleague_pattern"
  | "github_commit_pattern"
  | "stage_mx_pattern_prior";

export type EmailVerificationStatus =
  | "PUBLISHED"
  | "PROVIDER_VERIFIED"
  | "SMTP_ACCEPTED"
  | "DOMAIN_VALID"
  | "INFERRED"
  | "UNKNOWN"
  | "INVALID"
  | "REJECTED";

export type ReviewerDecision = "pending" | "approved" | "rejected";

export type EmailConfidenceLevel = "High" | "Medium" | "Low";

export type SmtpProbeStatus =
  | "port_25_restricted"
  | "skipped_safe_mode"
  | "skipped_flag_off"
  | "catch_all_detected"
  | "accepted_non_proof"
  | "rejected_550"
  | "timeout";

export interface EmailVerificationRecord {
  email_address: string;
  discovery_method: EmailDiscoveryMethod;
  verification_status: EmailVerificationStatus;
  verification_timestamp: string;
  source_url?: string;
  provider_name?: string;
  explanation: string;
  reviewer_decision: ReviewerDecision;
}

export interface EmailVerificationChecks {
  syntax_valid: boolean;
  is_disposable: boolean;
  is_role_address: boolean;
  domain_has_mx: boolean;
  mx_records: string[];
  mx_provider: MxProvider;
  has_spf: boolean;
  has_dmarc: boolean;
  dmarc_policy: "reject" | "quarantine" | "none" | "unknown";
  smtp_status: SmtpProbeStatus;
  catch_all_risk: "high" | "medium" | "low" | "unknown";
  smtp_note: string;
}

export interface EmailPatternCandidate {
  pattern: string;
  address_preview: string;
  rank: number;
  rationale: string;
}

export interface EmailEvidenceSource {
  label: string;
  method: EmailDiscoveryMethod;
  url?: string;
  snippet: string;
}

export interface EmailVerificationDimensions {
  domain_dns_status: "Domain verified" | "Domain DNS failed" | "Unchecked (baseline prior)";
  mx_record_status: string;
  pattern_discovery_method:
    | "Publicly published address"
    | "Pattern inferred (public colleague)"
    | "Pattern inferred (GitHub commit)"
    | "Pattern inferred (domain/stage prior)";
  pattern_source: string;
  individual_mailbox_status:
    | "Publicly published address"
    | "Mailbox unconfirmed"
    | "Mailbox verification failed"
    | "SMTP accepted (not guaranteed)"
    | "Provider verified";
  human_review_status:
    | "Human review pending"
    | "Human review approved"
    | "Human review rejected";
  what_was_checked: string[];
  what_remains_unknown: string[];
}

export interface EmailDiscoveryReport {
  founder_id: string;
  founder_name: string;
  startup_name: string;
  domain: string;
  primary_pattern: string;
  primary_preview: string;
  verification_status: EmailVerificationStatus;
  record: EmailVerificationRecord;
  candidates: EmailPatternCandidate[];
  discovery_method: EmailDiscoveryMethod;
  sources: EmailEvidenceSource[];
  verification: EmailVerificationChecks;
  dimensions?: EmailVerificationDimensions;
  confidence_score: number;
  confidence_level: EmailConfidenceLevel;
  confidence_rationale: string;
  recommended_fallback?: string;
  verified_at: string;
  is_live_checked: boolean;
}

export interface SavedEmailDraft {
  founder_id: string;
  angle: EmailAngle;
  subject: string;
  body: string;
  reviewed: boolean;
  updated_at: string;
}

export type EmailAngle = "company_need" | "product_audit" | "shared_context";

export type EmailTone = "peer_builder" | "technical_deep" | "warm_concise";

export type IcebreakerVector =
  | "founder_hook"
  | "product_audit"
  | "hiring_trigger"
  | "shared_world";

export interface IcebreakerOption {
  id: string;
  vector: IcebreakerVector;
  label: string;
  text: string;
  fact_id: string;
  source_snippet: string;
}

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
  tone?: EmailTone;
  subject: string;
  body: string;
  fact_ids: string[];
  highlighted_spans: HighlightedSpan[];
  citations: MatchFactCitation[];
  engine_mode: "groq" | "openai" | "gemini" | "openrouter" | "ollama" | "deterministic";
  icebreakers?: IcebreakerOption[];
  selected_icebreaker_id?: string;
  subject_variants?: string[];
  personalization_score?: number;
}

export type PersonalizationAngle =
  | "product_based"
  | "technical_contribution"
  | "founder_research"
  | "problem_solving"
  | "hiring_based";

export type EmailLengthMode = "concise" | "standard" | "detailed";

export type EmailVoiceTone =
  | "professional"
  | "conversational"
  | "confident"
  | "technical"
  | "warm"
  | "founder_to_founder";

export type EmailApproachId =
  | "direct_concise"
  | "technical_project"
  | "research_conversational";

export type EvidenceConfidence = "Verified" | "Strongly supported" | "Inferred" | "Unknown";

export type ResearchSourceType =
  | "official_website"
  | "official_careers"
  | "founder_profile"
  | "official_announcement"
  | "interview_podcast"
  | "news_publication"
  | "other_public";

export interface CandidateClaim {
  id: string;
  category:
    | "skill"
    | "project"
    | "experience"
    | "education"
    | "certification"
    | "achievement"
    | "interest"
    | "objective";
  text: string;
  source_section: string;
  source_quote: string;
  is_academic_only?: boolean;
  confidence: EvidenceConfidence;
}

export interface CandidateStructuredProject {
  id: string;
  title: string;
  contribution: string;
  metrics: string[];
  stack: string[];
  url?: string;
  is_academic_only: boolean;
  source_section: string;
}

export interface CandidateIntelligenceProfile {
  candidate_id: string;
  name: string;
  headline: string;
  technical_skills: string[];
  programming_languages: string[];
  frameworks_and_tools: string[];
  projects: CandidateStructuredProject[];
  professional_experience: string[];
  education: string[];
  certifications: string[];
  industry_interests: string[];
  demonstrable_achievements: string[];
  relevant_metrics: string[];
  career_objectives: string[];
  preferred_roles: string[];
  strongest_differentiators: string[];
  is_founder_candidate: boolean;
  claims: CandidateClaim[];
  top_5_selling_points: string[];
  top_3_technical_strengths: string[];
  most_impressive_project: CandidateStructuredProject | null;
  strongest_problem_solving_evidence: string;
  most_relevant_startup_experience: string;
}

export interface FounderResearchFinding {
  id: string;
  category:
    | "product"
    | "problem"
    | "target_market"
    | "development"
    | "launch"
    | "challenge"
    | "founder_statement"
    | "hiring_signal";
  information: string;
  source_url: string;
  source_type: ResearchSourceType;
  source_priority: number;
  date_published?: string;
  date_accessed: string;
  is_recent: boolean;
  verified_hiring: boolean;
  confidence: EvidenceConfidence;
}

export interface FounderIntelligenceProfile {
  founder_id: string;
  founder_name: string;
  founder_position: string;
  founder_is_placeholder: boolean;
  startup_id: string;
  startup_name: string;
  startup_domain: string;
  what_company_builds: string;
  problem_solved: string;
  target_users_market: string;
  recent_developments: FounderResearchFinding[];
  public_challenges_priorities: FounderResearchFinding[];
  founder_public_statements: FounderResearchFinding[];
  verified_hiring_signals: FounderResearchFinding[];
  findings: FounderResearchFinding[];
  has_sufficient_research: boolean;
}

export interface ConnectionDimensionScores {
  technical_relevance: number; // 0-25
  project_experience_relevance: number; // 0-25
  startup_product_relevance: number; // 0-20
  founder_company_research_relevance: number; // 0-15
  role_hiring_relevance: number; // 0-15
  total: number; // 0-100
}

export interface GenuineConnection {
  id: string;
  angle: PersonalizationAngle;
  title: string;
  summary: string;
  evidence_type: "direct" | "inferred";
  confidence: EvidenceConfidence;
  candidate_claim_ids: string[];
  candidate_evidence: string;
  founder_finding_ids: string[];
  founder_evidence: string;
  source_url: string;
  source_type: ResearchSourceType;
  date_published?: string;
  scores: ConnectionDimensionScores;
  why_founder_should_care: string;
  value_proposition_anchor: string;
}

export interface PersonalizationEvaluationCriterion {
  key:
    | "research_specificity"
    | "candidate_founder_connection"
    | "startup_relevance"
    | "natural_human_tone"
    | "clarity_readability"
    | "value_proposition"
    | "cta_quality";
  label: string;
  score: number;
  max_score: number;
  note: string;
}

export interface PersonalizationEvaluation {
  overall_score: number;
  status: "failed_insufficient" | "failed_fabrication" | "needs_improvement" | "good" | "strong" | "excellent";
  criteria: PersonalizationEvaluationCriterion[];
  supporting_evidence: string[];
  unsupported_claims: string[];
  hard_penalties: string[];
  suggestions: string[];
  passed_factual_gate: boolean;
  quality_gate_action: "accept" | "regenerate_angle" | "improve" | "flag_insufficient";
}

export interface AntiAiFilterFlag {
  pattern: string;
  reason: string;
  rewritten: boolean;
}

export interface AntiAiFilterResult {
  clean: boolean;
  flags: AntiAiFilterFlag[];
  rewritten_body: string;
}

export interface FactualVerificationClaim {
  id: string;
  statement: string;
  paragraph_key?: EmailParagraphKey;
  subject: "candidate" | "founder" | "startup";
  supporting_source?: string;
  source_url?: string;
  status: "verified" | "strongly_supported" | "inferred" | "unsupported";
  note: string;
}

export interface FactualVerificationReport {
  passed: boolean;
  claims: FactualVerificationClaim[];
  unsupported_claims: FactualVerificationClaim[];
  inferred_claims: FactualVerificationClaim[];
  insufficient_research: boolean;
  honest_message?: string;
}

export type EmailParagraphKey =
  | "opening"
  | "relevance_bridge"
  | "value_proposition"
  | "cta";

export interface EmailParagraphs {
  greeting: string;
  opening: string;
  relevance_bridge: string;
  value_proposition: string;
  cta: string;
  signature: string;
}

export interface EmailEvidencePanel {
  founder_insight: {
    discovered: string;
    source_label: string;
    source_url: string;
    date_published?: string;
    date_accessed: string;
    confidence: EvidenceConfidence;
  };
  personalization_connection: {
    candidate_experience: string;
    founder_detail: string;
    evidence_type: "direct" | "inferred";
    dimension_scores: ConnectionDimensionScores;
  };
  why_this_works: {
    selected_angle: PersonalizationAngle;
    selected_angle_label: string;
    reason_selected: string;
    relevance_summary: string;
    five_questions: {
      why_this_founder: string;
      why_this_startup: string;
      why_this_candidate: string;
      why_founder_cares: string;
      why_worth_replying: string;
    };
  };
  confidence: EvidenceConfidence;
}

export interface EmailVariation {
  approach: EmailApproachId;
  approach_label: string;
  angle: PersonalizationAngle;
  tone: EmailVoiceTone;
  length_mode: EmailLengthMode;
  connection: GenuineConnection;
  subject_variants: string[];
  subject: string;
  paragraphs: EmailParagraphs;
  body: string;
  word_count: number;
  evidence_panel: EmailEvidencePanel;
  anti_ai_filter: AntiAiFilterResult;
  factual_verification: FactualVerificationReport;
  evaluation: PersonalizationEvaluation;
  fact_ids: string[];
  engine_mode: "groq" | "openai" | "gemini" | "openrouter" | "ollama" | "deterministic";
}

export interface PersonalizationPipelineResult {
  candidate_intel: CandidateIntelligenceProfile;
  founder_intel: FounderIntelligenceProfile;
  connections: GenuineConnection[];
  selected_angle: PersonalizationAngle | null;
  insufficient_information: boolean;
  insufficient_message?: string;
  variations: EmailVariation[];
  active_approach: EmailApproachId;
  active_variation: EmailVariation | null;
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

export type ReplyIntent =
  | "Interested"
  | "Question"
  | "Not Now / Later"
  | "Out of Office"
  | "Not Interested"
  | "Bounce"
  | "Awaiting Reply";

export type FollowUpStepId = "day3_value" | "day7_angle" | "day14_breakup";

export type FollowUpGuardStatus =
  | "ready"
  | "auto_stopped_replied"
  | "auto_stopped_bounced"
  | "auto_stopped_optout"
  | "paused_ooo"
  | "snoozed";

export interface ThreadNote {
  id: string;
  text: string;
  created_at: string;
}

export type OAuthProvider = "simulator" | "gmail" | "outlook" | "smtp" | "resend";

export type ThreadMessageDeliveryKind =
  | "test_email_sent"
  | "actual_email_sent"
  | "simulated_reply"
  | "real_inbound_reply"
  | "drafted_followup"
  | "delivered_followup"
  | "simulated_bounce";

export interface ThreadMessage {
  id: string;
  sender: "candidate" | "founder_sim" | "mailer_daemon" | "self_test";
  from: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
  is_simulated?: boolean;
  is_draft_only?: boolean;
  delivery_kind?: ThreadMessageDeliveryKind;
}

export type OutreachTimelineEventType =
  | "test_email_sent"
  | "actual_email_sent"
  | "simulated_reply"
  | "real_inbound_reply"
  | "ai_intent_classified"
  | "drafted_followup"
  | "delivered_followup"
  | "simulated_bounce"
  | "stage_changed";

export interface OutreachTimelineEvent {
  id: string;
  type: OutreachTimelineEventType;
  label: string;
  timestamp: string;
  source: string;
  detail: string;
  is_simulated: boolean;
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
  delivery_mode?: "test_send" | "actual_send";
  real_email_sent?: boolean;
  attempt_count?: number;
  intended_founder_target?: string;
  thread_id?: string;
  message_id?: string;
  sent_at?: string;
  follow_up_due_at?: string;
  last_synced_at?: string;
  reply_intent?: ReplyIntent;
  intent_reason?: string;
  snoozed_until?: string;
  completed_followups?: FollowUpStepId[];
  internal_notes?: ThreadNote[];
  messages: ThreadMessage[];
  events?: OutreachTimelineEvent[];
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
