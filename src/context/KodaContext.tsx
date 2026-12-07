"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { LOADER_CYCLE_MS, waitForFullAnimationCycle } from "@/components/motion/KodaLoaders";
import {
  deduplicateOutreachRecords,
  recordFollowUpDraftEvent,
  recordSimulatedReplyEvent,
  upsertCanonicalOutreachRecord,
} from "@/lib/crm-records";
import { applyReviewerDecision, buildBaselineEmailReport } from "@/lib/email-discovery";
import type {
  CandidateProfile,
  EmailAngle,
  EmailDiscoveryReport,
  FollowUpStepId,
  Founder,
  LiveSyncReport,
  MatchResult,
  OAuthProvider,
  OutreachRecord,
  OutreachStage,
  ReviewerDecision,
  SavedEmailDraft,
  Startup,
} from "@/types/domain";

export type ScreenId = 1 | 2 | 3 | 4 | 5;
export type ThemeMode = "light" | "dark";

export interface AuthUser {
  name: string;
  email: string;
  avatar?: string;
  provider?: "google" | "email";
}

export interface CampaignItem {
  id: string;
  name: string;
  angle: EmailAngle;
  targetCities: Startup["city"][];
  founderIds: string[];
  status: "Active" | "Draft" | "Paused";
  createdAt: string;
}

export interface OAuthStatusState {
  safeAssignmentMode: boolean;
  llmConfigured: boolean;
  gmail: { configured: boolean; connected: boolean; email: string | null };
  outlook: { configured: boolean; connected: boolean; email: string | null };
  smtp?: { configured: boolean; host: string };
  resend?: { configured: boolean };
  emailVerifier?: { configured: boolean; provider: string | null };
  workspaceStorage?: "supabase" | "memory";
}

export interface CustomStartupInput {
  name: string;
  domain: string;
  city: Startup["city"];
  sector: string;
  stage?: Startup["stage"];
  one_liner?: string;
  founderName: string;
  founderRole?: string;
  atsProvider?: "ashby" | "greenhouse" | "lever";
  atsSlug?: string;
}

interface KodaContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  activeScreen: ScreenId;
  navigationDirection: 1 | -1;
  navigateTo: (screen: ScreenId, founderId?: string) => void;
  startups: Startup[];
  founders: Founder[];
  lastSync: LiveSyncReport | null;
  storageMode: "supabase" | "memory";
  workspaceStorageMode: "supabase" | "memory" | "local";
  authChecked: boolean;
  isDemoMode: boolean;
  isSyncingSignals: boolean;
  syncLiveSignals: () => Promise<LiveSyncReport | null>;
  trackCustomStartup: (input: CustomStartupInput) => Promise<boolean>;
  candidate: CandidateProfile;
  setCandidate: React.Dispatch<React.SetStateAction<CandidateProfile>>;
  cvEngineLabel: string;
  isParsingCv: boolean;
  hasOnboarded: boolean;
  markOnboarded: () => void;
  hasEvaluatedPipeline: boolean;
  isRunningPipeline: boolean;
  pipelineError: string | null;
  verifyError: string | null;
  syncError: string | null;
  runDiscoveryPipeline: (profileOverride?: CandidateProfile) => Promise<boolean>;
  resetWorkspace: () => void;
  authUser: AuthUser | null;
  signIn: (input: { email: string; name?: string }) => void;
  signUp: (input: { name: string; email: string }) => void;
  signOut: () => void;
  campaigns: CampaignItem[];
  createCampaign: (input: Omit<CampaignItem, "id" | "createdAt">) => CampaignItem;
  toggleCampaignStatus: (id: string) => void;
  deleteCampaign: (id: string) => void;
  loadSampleCandidate: (id?: string) => void;
  parseCvFile: (file: File) => Promise<boolean>;
  parseCvText: (rawText: string) => Promise<boolean>;
  rankedMatches: MatchResult[];
  selectedFounderId: string;
  setSelectedFounderId: (id: string) => void;
  selectedMatch: MatchResult | undefined;
  userTestEmail: string;
  setUserTestEmail: (email: string) => void;
  oauthStatus: OAuthStatusState;
  refreshOAuthStatus: () => Promise<void>;
  disconnectOAuth: (provider: "gmail" | "outlook") => Promise<void>;
  outreachRecords: OutreachRecord[];
  sendSafeOutreach: (params: {
    match: MatchResult;
    provider: OAuthProvider;
    angle: EmailAngle;
    subject: string;
    body: string;
    factIds: string[];
    linterScore: number;
  }) => Promise<OutreachRecord | null>;
  simulateThreadEvent: (
    recordId: string,
    event:
      | "reply"
      | "interested"
      | "question"
      | "not_now"
      | "ooo"
      | "not_interested"
      | "bounce"
      | "meeting"
  ) => void;
  appendFollowUpToRecord: (
    recordId: string,
    followUp: { subject: string; body: string },
    stepId?: FollowUpStepId
  ) => void;
  addThreadNote: (recordId: string, text: string) => void;
  snoozeThread: (recordId: string, days: number | null) => void;
  sendThreadReply: (recordId: string, body: string) => void;
  seedDemoThreads: () => void;
  isSyncingReplies: boolean;
  syncInboxReplies: () => Promise<void>;
  updateRecordStage: (recordId: string, stage: OutreachStage) => void;
  emailReports: Record<string, EmailDiscoveryReport>;
  isVerifyingEmails: boolean;
  verifyFounderEmail: (match: MatchResult) => Promise<EmailDiscoveryReport | null>;
  verifyTopSample: (matches: MatchResult[]) => Promise<void>;
  setEmailReviewerDecision: (founderId: string, decision: ReviewerDecision) => void;
  savedDrafts: Record<string, SavedEmailDraft>;
  saveEmailDraft: (draft: Omit<SavedEmailDraft, "updated_at">) => void;
  toggleDraftReviewed: (founderId: string) => void;
}

const EMPTY_CANDIDATE: CandidateProfile = {
  id: "cand_user",
  name: "",
  email: "",
  headline: "",
  education: [],
  past_companies: [],
  skills: [],
  interests: [],
  proof_of_work: [],
  target_cities: ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"],
  target_stages: ["Pre-Seed", "Seed", "Series A"],
  answers: { excitingProblems: "", proudBuild: "", idealRole: "" },
};

const SAMPLE_DEMO_CANDIDATE: CandidateProfile = {
  id: "cand_sample_demo",
  name: "Sample Builder (Preview)",
  email: "builder.preview@example.invalid",
  headline: "Full-Stack TypeScript, Next.js & Real-Time AI Infrastructure",
  education: ["B.Tech Computer Science"],
  past_companies: ["Early-Stage Product Engineering"],
  skills: [
    "TypeScript",
    "Next.js",
    "React",
    "Python",
    "WebRTC",
    "WebSockets",
    "LLM Agents",
    "PostgreSQL",
  ],
  interests: ["Voice AI", "Developer Tools", "AI Agents", "Fintech Infrastructure"],
  proof_of_work: [
    {
      id: "pow_sample_01",
      title: "Low-Latency Streaming Pipeline",
      metric:
        "Cut real-time audio & event streaming latency by 42% (480ms -> 275ms) using TypeScript + WebSockets",
      stack: ["TypeScript", "Next.js", "WebRTC", "WebSockets"],
    },
    {
      id: "pow_sample_02",
      title: "Agent Tool Telemetry Runner",
      metric:
        "Benchmarked multi-step tool calling across 120 regression prompts with zero silent schema failures",
      stack: ["Python", "PostgreSQL", "LLM Agents"],
    },
  ],
  target_cities: ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"],
  target_stages: ["Pre-Seed", "Seed", "Series A", "Series B+"],
  answers: {
    excitingProblems: "Low-latency voice agents, developer tooling, and reliable observability",
    proudBuild: "Built a sub-300ms WebRTC + Next.js streaming pipeline with automated latency checks",
    idealRole: "Founding / Full-Stack AI Engineer at Seed or Series A",
  },
};

const VAULT_PREFIX = "koda_vault_v1:";

interface WorkspaceVaultSnapshot {
  candidate: CandidateProfile;
  cvEngineLabel: string;
  hasOnboarded: boolean;
  hasEvaluatedPipeline: boolean;
  outreachRecords: OutreachRecord[];
  campaigns: CampaignItem[];
  emailReports: Record<string, EmailDiscoveryReport>;
  savedDrafts: Record<string, SavedEmailDraft>;
  userTestEmail: string;
  updatedAt: string;
}

function getVaultKey(email?: string | null): string {
  const norm = email?.trim().toLowerCase();
  return `${VAULT_PREFIX}${norm || "guest"}`;
}

function readWorkspaceVault(email?: string | null): WorkspaceVaultSnapshot | null {
  try {
    const raw = window.localStorage.getItem(getVaultKey(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceVaultSnapshot>;
    if (!parsed || typeof parsed !== "object" || !parsed.candidate) return null;
    return {
      candidate: parsed.candidate,
      cvEngineLabel:
        typeof parsed.cvEngineLabel === "string"
          ? parsed.cvEngineLabel
          : "Saved workspace profile",
      hasOnboarded: Boolean(parsed.hasOnboarded),
      hasEvaluatedPipeline: Boolean(parsed.hasEvaluatedPipeline),
      outreachRecords: Array.isArray(parsed.outreachRecords) ? parsed.outreachRecords : [],
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      emailReports:
        parsed.emailReports && typeof parsed.emailReports === "object" ? parsed.emailReports : {},
      savedDrafts:
        parsed.savedDrafts && typeof parsed.savedDrafts === "object" ? parsed.savedDrafts : {},
      userTestEmail:
        typeof parsed.userTestEmail === "string" ? parsed.userTestEmail : "candidate.test@example.com",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeWorkspaceVault(email: string | null | undefined, snap: WorkspaceVaultSnapshot): void {
  try {
    window.localStorage.setItem(getVaultKey(email), JSON.stringify(snap));
  } catch {
    // Ignore storage quota issues
  }
}

const DEFAULT_OAUTH_STATUS: OAuthStatusState = {
  safeAssignmentMode: true,
  llmConfigured: false,
  gmail: { configured: false, connected: false, email: null },
  outlook: { configured: false, connected: false, email: null },
  smtp: { configured: false, host: "smtp-relay.brevo.com" },
  resend: { configured: false },
  emailVerifier: { configured: false, provider: null },
  workspaceStorage: "memory",
};

const STORAGE_KEYS = {
  theme: "koda_theme_v2",
  records: "koda_outreach_records_v3",
  testEmail: "koda_test_email_v3",
  candidate: "koda_candidate_v3",
  onboarded: "koda_onboarded_v3",
  authUser: "koda_auth_user_v1",
  campaigns: "koda_campaigns_v3",
  emailReports: "koda_email_reports_v3",
  evaluated: "koda_evaluated_v3",
  savedDrafts: "koda_saved_drafts_v3",
};

const LEGACY_STORAGE_KEYS = [
  "koda_candidate_v1",
  "koda_candidate_v2",
  "koda_onboarded_v2",
  "koda_outreach_records_v1",
  "koda_outreach_records_v2",
  "koda_test_email_v2",
  "koda_evaluated_v1",
  "koda_email_reports_v1",
  "koda_saved_drafts_v1",
  "koda_campaigns_v1",
];

function isLegacySampleCandidate(
  profile: Partial<CandidateProfile> | null | undefined
): boolean {
  if (!profile) return false;
  if (
    profile.id === "cand_aarav" ||
    profile.id === "cand_ananya" ||
    profile.id === "cand_rohan"
  ) {
    return true;
  }
  const email = profile.email?.trim().toLowerCase() ?? "";
  if (email === "aarav.mehta.test@example.com" || email.endsWith(".test@example.com")) {
    return true;
  }
  if (
    Array.isArray(profile.proof_of_work) &&
    profile.proof_of_work.some(
      (item) => item.id?.startsWith("pow_aarav_") || item.title?.includes("OpusFrame")
    )
  ) {
    return true;
  }
  return false;
}

const DEMO_SESSION_KEY = "koda_demo_mode";

function clearBrowserWorkspaceStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      if (k.startsWith(VAULT_PREFIX) || (k.startsWith("koda_") && k !== STORAGE_KEYS.theme)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Ignore storage access errors
  }
}

const KodaContext = createContext<KodaContextValue | null>(null);

export function KodaProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [activeScreen, setActiveScreen] = useState<ScreenId>(1);
  const [navigationDirection, setNavigationDirection] = useState<1 | -1>(1);

  const [startups, setStartups] = useState<Startup[]>(() => startupsRaw as Startup[]);
  const [founders, setFounders] = useState<Founder[]>(() => foundersRaw as Founder[]);
  const [lastSync, setLastSync] = useState<LiveSyncReport | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "memory">("memory");
  const [workspaceStorageMode, setWorkspaceStorageMode] = useState<"supabase" | "memory" | "local">("local");
  const [isSyncingSignals, setIsSyncingSignals] = useState(false);

  const [candidate, setCandidate] = useState<CandidateProfile>(() => EMPTY_CANDIDATE);
  const [cvEngineLabel, setCvEngineLabel] = useState(
    "Fresh profile — upload your PDF/DOCX resume or fill in your background"
  );
  const [isParsingCv, setIsParsingCv] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [hasEvaluatedPipeline, setHasEvaluatedPipeline] = useState(false);
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);

  const [selectedFounderId, setSelectedFounderId] = useState<string>("");
  const [userTestEmail, setUserTestEmailState] = useState<string>("candidate.test@example.com");
  const [oauthStatus, setOAuthStatus] = useState<OAuthStatusState>(DEFAULT_OAUTH_STATUS);
  const [outreachRecords, setOutreachRecords] = useState<OutreachRecord[]>([]);
  const [isSyncingReplies, setIsSyncingReplies] = useState(false);
  const [emailReports, setEmailReports] = useState<Record<string, EmailDiscoveryReport>>({});
  const [isVerifyingEmails, setIsVerifyingEmails] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<Record<string, SavedEmailDraft>>({});
  const hasHydratedRef = useRef(false);
  const remoteSyncReadyRef = useRef(false);

  // Hydrate theme + capture explicit demo query param on mount without loading stale user accounts
  useEffect(() => {
    try {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        window.localStorage.removeItem(legacyKey);
      }
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
      const params = new URLSearchParams(window.location.search);
      if (params.get("demo") === "sample") {
        window.sessionStorage.setItem(DEMO_SESSION_KEY, "1");
      }
    } catch {
      // Ignore storage access errors in strict incognito modes
    } finally {
      hasHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!hasHydratedRef.current || !authUser?.email || isDemoMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(outreachRecords));
    } catch {
      // Ignore quota issues
    }
  }, [authUser, isDemoMode, outreachRecords]);

  useEffect(() => {
    if (!hasHydratedRef.current || !authUser?.email || isDemoMode || isLegacySampleCandidate(candidate)) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.candidate, JSON.stringify(candidate));
    } catch {
      // Ignore quota issues
    }
  }, [authUser, isDemoMode, candidate]);

  useEffect(() => {
    if (!hasHydratedRef.current || !authUser?.email || isDemoMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.campaigns, JSON.stringify(campaigns));
    } catch {
      // Ignore quota issues
    }
  }, [authUser, isDemoMode, campaigns]);

  useEffect(() => {
    if (!hasHydratedRef.current || !authUser?.email || isDemoMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.emailReports, JSON.stringify(emailReports));
    } catch {
      // Ignore quota issues
    }
  }, [authUser, isDemoMode, emailReports]);

  useEffect(() => {
    if (!hasHydratedRef.current || !authUser?.email || isDemoMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.savedDrafts, JSON.stringify(savedDrafts));
    } catch {
      // Ignore quota issues
    }
  }, [authUser, isDemoMode, savedDrafts]);

  // Continuously mirror workspace data ONLY for server-authenticated accounts
  useEffect(() => {
    if (
      !hasHydratedRef.current ||
      !authUser?.email ||
      isDemoMode ||
      isLegacySampleCandidate(candidate)
    ) {
      return;
    }
    writeWorkspaceVault(authUser.email, {
      candidate,
      cvEngineLabel,
      hasOnboarded,
      hasEvaluatedPipeline,
      outreachRecords,
      campaigns,
      emailReports,
      savedDrafts,
      userTestEmail,
      updatedAt: new Date().toISOString(),
    });

    if (!remoteSyncReadyRef.current) return;
    const timer = window.setTimeout(() => {
      void fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate,
          cvEngineLabel,
          hasOnboarded,
          hasEvaluatedPipeline,
          outreachRecords,
          campaigns,
          emailReports,
          savedDrafts,
          userTestEmail,
          updatedAt: new Date().toISOString(),
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { storage?: "supabase" | "memory" };
          if (data.storage) setWorkspaceStorageMode(data.storage);
        })
        .catch(() => undefined);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    authUser,
    isDemoMode,
    candidate,
    cvEngineLabel,
    hasOnboarded,
    hasEvaluatedPipeline,
    outreachRecords,
    campaigns,
    emailReports,
    savedDrafts,
    userTestEmail,
  ]);

  const applyVaultSnapshot = useCallback((snap: WorkspaceVaultSnapshot) => {
    setCandidate(snap.candidate);
    setCvEngineLabel(snap.cvEngineLabel);
    setHasOnboarded(snap.hasOnboarded);
    setHasEvaluatedPipeline(snap.hasEvaluatedPipeline);
    setOutreachRecords(deduplicateOutreachRecords(snap.outreachRecords));
    setCampaigns(snap.campaigns);
    setEmailReports(snap.emailReports);
    setSavedDrafts(snap.savedDrafts);
    setUserTestEmailState(snap.userTestEmail);
    try {
      window.localStorage.setItem(STORAGE_KEYS.candidate, JSON.stringify(snap.candidate));
      window.localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(snap.outreachRecords));
      window.localStorage.setItem(STORAGE_KEYS.campaigns, JSON.stringify(snap.campaigns));
      window.localStorage.setItem(STORAGE_KEYS.emailReports, JSON.stringify(snap.emailReports));
      window.localStorage.setItem(STORAGE_KEYS.savedDrafts, JSON.stringify(snap.savedDrafts));
      window.localStorage.setItem(STORAGE_KEYS.testEmail, snap.userTestEmail);
      if (snap.hasOnboarded) window.localStorage.setItem(STORAGE_KEYS.onboarded, "1");
      else window.localStorage.removeItem(STORAGE_KEYS.onboarded);
      if (snap.hasEvaluatedPipeline) window.localStorage.setItem(STORAGE_KEYS.evaluated, "1");
      else window.localStorage.removeItem(STORAGE_KEYS.evaluated);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const markOnboarded = useCallback(() => {
    setHasOnboarded(true);
    if (!authUser?.email || isDemoMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.onboarded, "1");
    } catch {
      // Ignore
    }
  }, [authUser, isDemoMode]);

  const signUp = useCallback(
    (input: { name: string; email: string }) => {
      const cleanUser: AuthUser = {
        name: input.name.trim() || input.email.split("@")[0],
        email: input.email.trim(),
      };
      const existingVault = readWorkspaceVault(cleanUser.email);
      setAuthUser(cleanUser);
      try {
        window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(cleanUser));
      } catch {
        // Ignore
      }
      if (existingVault) {
        applyVaultSnapshot(existingVault);
        return;
      }
      const freshProfile: CandidateProfile = {
        ...EMPTY_CANDIDATE,
        name: cleanUser.name,
        email: cleanUser.email,
      };
      const initialSnap: WorkspaceVaultSnapshot = {
        candidate: freshProfile,
        cvEngineLabel: "Fresh profile — upload your PDF/DOCX resume or fill in your background",
        hasOnboarded: false,
        hasEvaluatedPipeline: false,
        outreachRecords: [],
        campaigns: [],
        emailReports: {},
        savedDrafts: {},
        userTestEmail: cleanUser.email,
        updatedAt: new Date().toISOString(),
      };
      applyVaultSnapshot(initialSnap);
      writeWorkspaceVault(cleanUser.email, initialSnap);
    },
    [applyVaultSnapshot]
  );

  const signIn = useCallback(
    (input: { email: string; name?: string }) => {
      const cleanEmail = input.email.trim();
      const cleanName = input.name?.trim() || cleanEmail.split("@")[0] || "Builder";
      const cleanUser: AuthUser = { name: cleanName, email: cleanEmail };
      setAuthUser(cleanUser);
      try {
        window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(cleanUser));
      } catch {
        // Ignore
      }
      const existingVault = readWorkspaceVault(cleanEmail);
      if (existingVault) {
        applyVaultSnapshot(existingVault);
      } else {
        setUserTestEmailState((curr) =>
          curr === "candidate.test@example.com" ? cleanEmail : curr
        );
      }
    },
    [applyVaultSnapshot]
  );

  const resetWorkspaceStateToEmpty = useCallback(() => {
    setCandidate(EMPTY_CANDIDATE);
    setCvEngineLabel("Fresh profile — upload your PDF/DOCX resume or fill in your background");
    setHasOnboarded(false);
    setHasEvaluatedPipeline(false);
    setPipelineError(null);
    setVerifyError(null);
    setSyncError(null);
    setEmailReports({});
    setOutreachRecords([]);
    setSavedDrafts({});
    setCampaigns([]);
    setUserTestEmailState("candidate.test@example.com");
  }, []);

  const signOut = useCallback(() => {
    const signingOutEmail = authUser?.email;
    if (signingOutEmail && !isDemoMode) {
      void fetch("/api/workspace", {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate,
          cvEngineLabel,
          hasOnboarded,
          hasEvaluatedPipeline,
          outreachRecords,
          campaigns,
          emailReports,
          savedDrafts,
          userTestEmail,
          updatedAt: new Date().toISOString(),
        }),
      }).catch(() => undefined);
    }
    remoteSyncReadyRef.current = false;
    setAuthUser(null);
    setIsDemoMode(false);
    clearBrowserWorkspaceStorage();
    resetWorkspaceStateToEmpty();
    void fetch("/api/auth/session", { method: "DELETE" })
      .catch(() => undefined)
      .finally(() => {
        if (typeof window !== "undefined") {
          window.location.assign("/auth?mode=login");
        }
      });
  }, [
    authUser,
    isDemoMode,
    candidate,
    cvEngineLabel,
    emailReports,
    hasEvaluatedPipeline,
    hasOnboarded,
    outreachRecords,
    campaigns,
    savedDrafts,
    userTestEmail,
    resetWorkspaceStateToEmpty,
  ]);

  const createCampaign = useCallback((input: Omit<CampaignItem, "id" | "createdAt">) => {
    const next: CampaignItem = {
      ...input,
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setCampaigns((prev) => [next, ...prev]);
    toast.success(`Created campaign "${next.name}".`);
    return next;
  }, []);

  const toggleCampaignStatus = useCallback((id: string) => {
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: c.status === "Active" ? "Paused" : "Active" }
          : c
      )
    );
  }, []);

  const deleteCampaign = useCallback((id: string) => {
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    toast.success("Campaign removed.");
  }, []);

  const setUserTestEmail = useCallback(
    (email: string) => {
      setUserTestEmailState(email);
      if (!authUser?.email || isDemoMode) return;
      try {
        window.localStorage.setItem(STORAGE_KEYS.testEmail, email);
      } catch {
        // Ignore
      }
    },
    [authUser, isDemoMode]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const refreshOAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/oauth/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as OAuthStatusState;
      setOAuthStatus(data);
      if (data.gmail.connected && data.gmail.email) {
        setUserTestEmailState((curr) =>
          curr === "candidate.test@example.com" ? data.gmail.email! : curr
        );
      } else if (data.outlook.connected && data.outlook.email) {
        setUserTestEmailState((curr) =>
          curr === "candidate.test@example.com" ? data.outlook.email! : curr
        );
      }
    } catch {
      // Offline / no backend reachable
    }
  }, []);

  // Hydrate initial live store + OAuth status + surface query feedback from OAuth callbacks
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/sync-signals", { cache: "no-store" });
        if (res.ok && active) {
          const data = (await res.json()) as {
            startups: Startup[];
            founders: Founder[];
            lastSync: LiveSyncReport | null;
            storageMode: "supabase" | "memory";
          };
          if (Array.isArray(data.startups) && data.startups.length > 0) {
            setStartups(data.startups);
          }
          if (Array.isArray(data.founders) && data.founders.length > 0) {
            setFounders(data.founders);
          }
          setLastSync(data.lastSync);
          setStorageMode(data.storageMode);
        }
      } catch {
        // Fallback to static bundle silently
      }
      if (active) {
        await refreshOAuthStatus();
        let hasVerifiedUser = false;
        try {
          const authRes = await fetch("/api/auth/session", { cache: "no-store" });
          if (authRes.ok && active) {
            const authData = (await authRes.json()) as {
              googleConfigured: boolean;
              workspaceStorage?: "supabase" | "memory";
              user: AuthUser | null;
            };
            if (authData.user) {
              hasVerifiedUser = true;
              try {
                window.sessionStorage.removeItem(DEMO_SESSION_KEY);
              } catch {
                // Ignore
              }
              setIsDemoMode(false);
              setAuthUser(authData.user);
              try {
                window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(authData.user));
              } catch {
                // Ignore
              }
              setUserTestEmailState((curr) =>
                curr === "candidate.test@example.com" ? authData.user!.email : curr
              );

              try {
                const wsRes = await fetch("/api/workspace", { cache: "no-store" });
                if (wsRes.ok && active) {
                  const wsData = (await wsRes.json()) as {
                    storage?: "supabase" | "memory";
                    workspace?: WorkspaceVaultSnapshot | null;
                  };
                  if (wsData.storage) setWorkspaceStorageMode(wsData.storage);
                  const localSnap = readWorkspaceVault(authData.user.email);
                  const remoteSnap = wsData.workspace;
                  if (remoteSnap) {
                    const remoteTs = new Date(remoteSnap.updatedAt || 0).getTime();
                    const localTs = new Date(localSnap?.updatedAt || 0).getTime();
                    if (!localSnap || remoteTs >= localTs) {
                      applyVaultSnapshot(remoteSnap);
                    }
                  } else if (localSnap) {
                    applyVaultSnapshot(localSnap);
                    void fetch("/api/workspace", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(localSnap),
                    }).catch(() => undefined);
                  } else {
                    setCandidate({
                      ...EMPTY_CANDIDATE,
                      name: authData.user.name,
                      email: authData.user.email,
                    });
                  }
                }
              } catch {
                setCandidate((prev) =>
                  !prev.name
                    ? { ...prev, name: authData.user!.name, email: authData.user!.email }
                    : prev
                );
              }
            } else {
              // Server session is unauthenticated: never leak a previous user's local storage
              setAuthUser(null);
              const wantsDemo =
                typeof window !== "undefined" &&
                (new URLSearchParams(window.location.search).get("demo") === "sample" ||
                  window.sessionStorage.getItem(DEMO_SESSION_KEY) === "1");

              if (wantsDemo) {
                try {
                  window.sessionStorage.setItem(DEMO_SESSION_KEY, "1");
                } catch {
                  // Ignore
                }
                setIsDemoMode(true);
                setCandidate(SAMPLE_DEMO_CANDIDATE);
                setHasOnboarded(true);
                setHasEvaluatedPipeline(true);
                setCvEngineLabel("Interactive Sample Demo Profile (upload your own CV anytime)");
              } else {
                clearBrowserWorkspaceStorage();
                resetWorkspaceStateToEmpty();
                setIsDemoMode(false);
              }
            }
          }
        } catch {
          // Offline / no backend reachable: fail closed cleanly
          setAuthUser(null);
          clearBrowserWorkspaceStorage();
          resetWorkspaceStateToEmpty();
        } finally {
          remoteSyncReadyRef.current = hasVerifiedUser;
          if (active) setAuthChecked(true);
        }
      }
    })();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const oauthResult = params.get("oauth");
      const authResult = params.get("auth");
      if (authResult === "google_connected") {
        toast.success("Signed in with Google.");
      }
      if (oauthResult === "gmail_connected") {
        toast.success("Gmail connected cleanly.");
        setActiveScreen(5);
      } else if (oauthResult === "outlook_connected") {
        toast.success("Outlook connected cleanly.");
        setActiveScreen(5);
      } else if (oauthResult?.includes("error")) {
        toast.error("OAuth connection did not complete.");
      }
      if (oauthResult || authResult) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }

    return () => {
      active = false;
    };
  }, [applyVaultSnapshot, refreshOAuthStatus, resetWorkspaceStateToEmpty]);

  const rankedMatches = useMemo(() => {
    if (!hasEvaluatedPipeline) return [];
    return rankFoundersForCandidate(candidate, startups, founders);
  }, [hasEvaluatedPipeline, candidate, startups, founders]);

  const effectiveSelectedFounderId = useMemo(() => {
    if (selectedFounderId && rankedMatches.some((m) => m.founder.id === selectedFounderId)) {
      return selectedFounderId;
    }
    return rankedMatches[0]?.founder.id ?? "";
  }, [selectedFounderId, rankedMatches]);

  const selectedMatch = useMemo(() => {
    return rankedMatches.find((m) => m.founder.id === effectiveSelectedFounderId) ?? rankedMatches[0];
  }, [rankedMatches, effectiveSelectedFounderId]);

  const navigateTo = useCallback(
    (screen: ScreenId, founderId?: string) => {
      if (founderId) {
        setSelectedFounderId(founderId);
      }
      setNavigationDirection(screen >= activeScreen ? 1 : -1);
      setActiveScreen(screen);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [activeScreen]
  );

  const syncLiveSignals = useCallback(async () => {
    const startedAt = Date.now();
    setIsSyncingSignals(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/sync-signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      if (!res.ok) {
        throw new Error("Sync endpoint returned an error.");
      }
      const data = (await res.json()) as {
        report: LiveSyncReport;
        startups: Startup[];
        founders: Founder[];
      };
      setStartups(data.startups);
      setFounders(data.founders);
      setLastSync(data.report);
      setStorageMode(data.report.storageMode);
      toast.success(
        `Synced ${data.report.atsBoardsChecked} ATS boards: ${data.report.newJobsIngested} live openings, ${data.report.newStartupsDiscovered} new startups.`
      );
      return data.report;
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Live ATS sync failed (${err.message}). Retaining existing directory.`
          : "Live ATS network sync failed; retaining local verified database.";
      setSyncError(msg);
      toast.error(msg);
      return null;
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.researchScanner);
      setIsSyncingSignals(false);
    }
  }, []);

  const trackCustomStartup = useCallback(async (input: CustomStartupInput) => {
    const startedAt = Date.now();
    setIsSyncingSignals(true);
    try {
      const res = await fetch("/api/sync-signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "track_custom", ...input }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not track startup.");
      }
      setStartups(data.startups);
      setFounders(data.founders);
      if (data.added?.founder?.id) {
        setSelectedFounderId(data.added.founder.id);
      }
      toast.success(
        `${input.name} verified (DNS MX: ${data.added?.founder?.mx_provider || "checked"}) and added to rankings.`
      );
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to track startup.");
      return false;
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.researchScanner);
      setIsSyncingSignals(false);
    }
  }, []);

  const loadSampleCandidate = useCallback(() => {
    setCandidate(SAMPLE_DEMO_CANDIDATE);
    setHasOnboarded(true);
    setHasEvaluatedPipeline(true);
    setCvEngineLabel("Interactive Sample Demo Profile (upload your own CV anytime)");
    if (!authUser?.email) {
      setIsDemoMode(true);
      try {
        window.sessionStorage.setItem(DEMO_SESSION_KEY, "1");
      } catch {
        // Ignore
      }
    }
    toast.success("Loaded interactive sample workspace. Upload your own CV anytime to replace it.");
  }, [authUser]);

  const parseCvFile = useCallback(async (file: File) => {
    const startedAt = Date.now();
    setIsParsingCv(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parse-cv", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not parse uploaded CV.");
      }
      const parsedProfile = data.profile as CandidateProfile;
      const profileWithSnapshot: CandidateProfile = {
        ...parsedProfile,
        extracted_snapshot: {
          skills: [...(parsedProfile.skills ?? [])],
          education: [...(parsedProfile.education ?? [])],
          past_companies: [...(parsedProfile.past_companies ?? [])],
          proof_of_work: [...(parsedProfile.proof_of_work ?? [])],
          extracted_at: new Date().toISOString(),
          engine: String(data.engine || "parser"),
        },
        rejected_facts: [],
        confirmed_at: undefined,
      };
      setCandidate(profileWithSnapshot);
      setCvEngineLabel(`Parsed ${file.name} (${data.engine}) — Review & confirm extracted facts below`);
      markOnboarded();
      if (parsedProfile?.email && !parsedProfile.email.includes("example.com")) {
        setUserTestEmail(parsedProfile.email);
      }
      toast.success(`Extracted ${parsedProfile.skills.length} skills & ${parsedProfile.proof_of_work.length} proof items. Please review before confirming.`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse CV file.");
      return false;
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.organicMorph);
      setIsParsingCv(false);
    }
  }, [markOnboarded, setUserTestEmail]);

  const parseCvText = useCallback(async (rawText: string) => {
    const startedAt = Date.now();
    setIsParsingCv(true);
    try {
      const res = await fetch("/api/parse-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not extract profile from text.");
      }
      const parsedProfile = data.profile as CandidateProfile;
      const profileWithSnapshot: CandidateProfile = {
        ...parsedProfile,
        extracted_snapshot: {
          skills: [...(parsedProfile.skills ?? [])],
          education: [...(parsedProfile.education ?? [])],
          past_companies: [...(parsedProfile.past_companies ?? [])],
          proof_of_work: [...(parsedProfile.proof_of_work ?? [])],
          extracted_at: new Date().toISOString(),
          engine: String(data.engine || "parser"),
        },
        rejected_facts: [],
        confirmed_at: undefined,
      };
      setCandidate(profileWithSnapshot);
      setCvEngineLabel(`Extracted pasted text (${data.engine}) — Review & confirm extracted facts below`);
      markOnboarded();
      if (parsedProfile?.email && !parsedProfile.email.includes("example.com")) {
        setUserTestEmail(parsedProfile.email);
      }
      toast.success(`Extracted ${parsedProfile.skills.length} skills from pasted resume. Please review before confirming.`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse resume text.");
      return false;
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.organicMorph);
      setIsParsingCv(false);
    }
  }, [markOnboarded, setUserTestEmail]);

  const disconnectOAuth = useCallback(
    async (provider: "gmail" | "outlook") => {
      try {
        await fetch(`/api/oauth/status?provider=${provider}`, { method: "DELETE" });
        await refreshOAuthStatus();
        toast.success(`Disconnected ${provider === "gmail" ? "Gmail" : "Outlook"}.`);
      } catch {
        toast.error("Failed to disconnect mailbox.");
      }
    },
    [refreshOAuthStatus]
  );

  const sendSafeOutreach = useCallback(
    async (params: {
      match: MatchResult;
      provider: OAuthProvider;
      angle: EmailAngle;
      subject: string;
      body: string;
      factIds: string[];
      linterScore: number;
    }): Promise<OutreachRecord | null> => {
      const rawConfirmed = authUser?.email?.trim() || candidate.email?.trim() || "";
      const isPlaceholderEmail =
        !rawConfirmed ||
        rawConfirmed.endsWith("example.com") ||
        rawConfirmed.endsWith("example.invalid");
      const expectedCandidateEmail = isPlaceholderEmail ? undefined : rawConfirmed;

      try {
        const res = await fetch("/api/outreach/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: params.provider,
            userTestEmail,
            expectedCandidateEmail,
            founderName: params.match.founder.name,
            startupName: params.match.startup.name,
            startupDomain: params.match.startup.domain,
            subject: params.subject,
            body: params.body,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Safe send failed.");
        }

        const sentAt = data.sentAt || new Date().toISOString();
        const followUpDue = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
        const isRealEmailSent = Boolean(data.realEmailSent);
        const newRecord: OutreachRecord = {
          id: `out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          founder_id: params.match.founder.id,
          startup_id: params.match.startup.id,
          founder_name: params.match.founder.name,
          startup_name: params.match.startup.name,
          startup_domain: params.match.startup.domain,
          inferred_pattern: params.match.founder.inferred_email_pattern,
          stage: "Test Sent",
          provider: params.provider,
          angle: params.angle,
          subject: data.subject,
          body: data.body,
          fact_ids: params.factIds,
          linter_score: params.linterScore,
          safe_to_email: data.safeTo,
          delivery_mode: data.deliveryMode || "test_send",
          real_email_sent: isRealEmailSent,
          intended_founder_target: `${params.match.founder.name} @ ${params.match.startup.name} (metadata only)`,
          thread_id: data.threadId,
          message_id: data.messageId,
          sent_at: sentAt,
          follow_up_due_at: followUpDue,
          last_synced_at: sentAt,
          messages: [
            {
              id: data.messageId || `msg_${Date.now()}`,
              sender: "candidate",
              from: candidate.email || userTestEmail,
              to: data.safeTo,
              subject: data.subject,
              body: data.body,
              timestamp: sentAt,
              is_simulated: false,
              delivery_kind: "test_email_sent",
            },
          ],
          events: [
            {
              id: `evt_send_${Date.now()}`,
              type: "test_email_sent",
              label: isRealEmailSent
                ? `Real Test Email Sent to Candidate Inbox (${data.safeTo}) via ${params.provider.toUpperCase()}`
                : `Logged in Local Simulator Outbox Only (${data.safeTo} — No External Email Sent)`,
              timestamp: sentAt,
              source: `${params.provider} (SAFE_ASSIGNMENT_MODE)`,
              detail: `Intended founder (${params.match.founder.name} @ ${params.match.startup.name}) stored as metadata only — NOT emailed.`,
              is_simulated: false,
            },
          ],
        };

        let mergedExisting = false;
        let canonicalResult = newRecord;
        setOutreachRecords((prev) => {
          const upserted = upsertCanonicalOutreachRecord(prev, newRecord);
          mergedExisting = upserted.merged;
          canonicalResult = upserted.canonical;
          return upserted.records;
        });

        if (isRealEmailSent) {
          toast.success(
            mergedExisting
              ? `Real test email delivered to ${data.safeTo} (${params.provider.toUpperCase()}) & merged into canonical contact.`
              : `Real test email delivered to ${data.safeTo} via ${params.provider.toUpperCase()}. Real founders are never contacted.`
          );
        } else {
          toast.info(
            `Logged in Local Outbox & CRM only — no external email sent. Configure SMTP/Resend/OAuth or use "Open in Mail App" to receive a real email.`
          );
        }
        return canonicalResult;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to send copy to your inbox.");
        return null;
      }
    },
    [authUser?.email, candidate.email, userTestEmail]
  );

  const simulateThreadEvent = useCallback(
    (
      recordId: string,
      event:
        | "reply"
        | "interested"
        | "question"
        | "not_now"
        | "ooo"
        | "not_interested"
        | "bounce"
        | "meeting"
    ) => {
      setOutreachRecords((prev) =>
        prev.map((rec) => (rec.id === recordId ? recordSimulatedReplyEvent(rec, event) : rec))
      );

      const toastLabels: Record<string, string> = {
        reply: "Simulated reply logged & classified (Preview — not a real founder response).",
        interested: "Simulated interested reply logged — Smart Stop triggered.",
        question: "Simulated question classified in Outreach Inbox.",
        not_now: "Simulated deferment classified — snooze suggested.",
        ooo: "Simulated Out-of-Office detected — sequence paused.",
        not_interested: "Simulated opt-out logged — follow-ups halted.",
        bounce: "Simulated 550 bounce captured — follow-ups halted.",
        meeting: "Marked as Meeting Booked.",
      };
      toast.success(toastLabels[event] || "Thread updated.");
    },
    []
  );

  const appendFollowUpToRecord = useCallback(
    (recordId: string, followUp: { subject: string; body: string }, stepId?: FollowUpStepId) => {
      setOutreachRecords((prev) =>
        prev.map((rec) =>
          rec.id === recordId
            ? recordFollowUpDraftEvent(rec, followUp, stepId, "draft")
            : rec
        )
      );
      toast.success("Drafted follow-up saved in thread (not sent to founder).");
    },
    []
  );

  const addThreadNote = useCallback((recordId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setOutreachRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              internal_notes: [
                ...(rec.internal_notes ?? []),
                { id: `note_${Date.now()}`, text: clean, created_at: new Date().toISOString() },
              ],
            }
          : rec
      )
    );
    toast.success("Saved internal thread note.");
  }, []);

  const snoozeThread = useCallback((recordId: string, days: number | null) => {
    const until =
      days && days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString() : undefined;
    setOutreachRecords((prev) =>
      prev.map((rec) =>
        rec.id === recordId ? { ...rec, snoozed_until: until } : rec
      )
    );
    toast.success(days ? `Thread snoozed for ${days} day(s).` : "Snooze cleared.");
  }, []);

  const sendThreadReply = useCallback(
    (recordId: string, bodyText: string) => {
      const clean = bodyText.trim();
      if (!clean) return;
      setOutreachRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          const now = new Date().toISOString();
          return {
            ...rec,
            last_synced_at: now,
            messages: [
              ...rec.messages,
              {
                id: `msg_reply_out_${Date.now()}`,
                sender: "candidate" as const,
                from: candidate.email || userTestEmail,
                to: rec.safe_to_email,
                subject: rec.subject.startsWith("Re:") ? rec.subject : `Re: ${rec.subject}`,
                body: clean,
                timestamp: now,
              },
            ],
          };
        })
      );
      toast.success("Logged reply cleanly in conversation thread.");
    },
    [candidate.email, userTestEmail]
  );

  const updateRecordStage = useCallback((recordId: string, stage: OutreachStage) => {
    setOutreachRecords((prev) =>
      prev.map((rec) => (rec.id === recordId ? { ...rec, stage } : rec))
    );
  }, []);

  const seedDemoThreads = useCallback(() => {
    const topMatches = rankedMatches.slice(0, 2);
    if (topMatches.length === 0) return;

    const now = Date.now();
    const demo: OutreachRecord[] = topMatches.map((m, idx) => {
      const sentIso = new Date(now - (idx === 0 ? 1 : 5) * 24 * 60 * 60 * 1000).toISOString();
      const dueIso = new Date(now + (idx === 0 ? 3 : -1) * 24 * 60 * 60 * 1000).toISOString();
      const needTitle = m.matchedNeeds[0]?.title ?? m.startup.active_needs[0]?.title ?? "Engineering";
      const subject = `[TEST SEND | Target: ${m.founder.name} @ ${m.startup.name}] ${needTitle.slice(0, 32)}`;
      const body = `Hi ${m.founder.name.split(" ")[0]}, saw ${m.startup.name}'s opening for ${needTitle}. Shipped a fast production project aligned with ${m.matchedSkills.slice(0, 2).join(" & ") || "your stack"}—happy to send a 2-min walkthrough.`;

      return {
        id: `demo_${m.founder.id}_${idx}`,
        founder_id: m.founder.id,
        startup_id: m.startup.id,
        founder_name: m.founder.name,
        startup_name: m.startup.name,
        startup_domain: m.startup.domain,
        inferred_pattern: m.founder.inferred_email_pattern,
        stage: idx === 0 ? "Replied" : "Follow-up Due",
        provider: "simulator",
        angle: idx === 0 ? "company_need" : "product_audit",
        subject,
        body,
        fact_ids: m.citations.slice(0, 2).map((c) => c.fact_id),
        linter_score: 96,
        safe_to_email: userTestEmail,
        thread_id: `sim_thread_${m.founder.id}`,
        message_id: `sim_msg_${m.founder.id}`,
        sent_at: sentIso,
        follow_up_due_at: dueIso,
        last_synced_at: new Date().toISOString(),
        messages:
          idx === 0
            ? [
                {
                  id: `m1_${idx}`,
                  sender: "candidate",
                  from: userTestEmail,
                  to: userTestEmail,
                  subject,
                  body,
                  timestamp: sentIso,
                },
                {
                  id: `m2_${idx}`,
                  sender: "founder_sim",
                  from: `${m.founder.name} (Preview Reply) <test-reply@koda.local>`,
                  to: userTestEmail,
                  subject: `Re: ${subject}`,
                  body: `Thanks for keeping this concise. Mind sharing the repo or Loom? We're reviewing full-stack interns this week.`,
                  timestamp: new Date(now - 6 * 60 * 60 * 1000).toISOString(),
                },
              ]
            : [
                {
                  id: `m1_${idx}`,
                  sender: "candidate",
                  from: userTestEmail,
                  to: userTestEmail,
                  subject,
                  body,
                  timestamp: sentIso,
                },
              ],
      };
    });

    setOutreachRecords((prev) => {
      let next = prev;
      for (let i = demo.length - 1; i >= 0; i -= 1) {
        const enriched: OutreachRecord = {
          ...demo[i],
          delivery_mode: "test_send",
          intended_founder_target: `${demo[i].founder_name} @ ${demo[i].startup_name} (preview metadata only)`,
          messages: demo[i].messages.map((m) => ({
            ...m,
            is_simulated: m.sender === "founder_sim",
            delivery_kind: m.sender === "founder_sim" ? "simulated_reply" : "test_email_sent",
          })),
        };
        next = upsertCanonicalOutreachRecord(next, enriched).records;
      }
      return next;
    });
    toast.success("Loaded 2 realistic preview outreach threads.");
  }, [rankedMatches, userTestEmail]);

  const runDiscoveryPipeline = useCallback(
    async (profileOverride?: CandidateProfile): Promise<boolean> => {
      const profile = profileOverride ?? candidate;
      setIsRunningPipeline(true);
      setPipelineError(null);
      try {
        const res = await fetch("/api/discover-pipeline", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ candidate: profile }),
        });
        const data = (await res.json()) as {
          verifications?: Record<string, EmailDiscoveryReport>;
          summary?: {
            startupsScanned: number;
            suitableStartupsCount: number;
            foundersMatched: number;
            liveEmailsChecked: number;
          };
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Discovery pipeline failed.");
        }
        if (data.verifications) {
          setEmailReports((prev) => ({ ...prev, ...data.verifications }));
        }
        setHasEvaluatedPipeline(true);
        setHasOnboarded(true);
        if (authUser?.email && !isDemoMode) {
          try {
            window.localStorage.setItem(STORAGE_KEYS.evaluated, "1");
            window.localStorage.setItem(STORAGE_KEYS.onboarded, "1");
          } catch {
            // Ignore
          }
        }
        const sum = data.summary;
        toast.success(
          sum
            ? `Pipeline complete: ${sum.suitableStartupsCount} suitable startups · ${sum.foundersMatched} matched founders · ${sum.liveEmailsChecked} live DNS checks.`
            : "Discovery pipeline completed."
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not run discovery pipeline.";
        setPipelineError(msg);
        toast.error(msg);
        return false;
      } finally {
        setIsRunningPipeline(false);
      }
    },
    [authUser?.email, candidate, isDemoMode]
  );

  const resetWorkspace = useCallback(() => {
    resetWorkspaceStateToEmpty();
    try {
      window.localStorage.removeItem(STORAGE_KEYS.evaluated);
      window.localStorage.removeItem(STORAGE_KEYS.onboarded);
      window.localStorage.removeItem(STORAGE_KEYS.candidate);
      window.localStorage.removeItem(STORAGE_KEYS.emailReports);
      window.localStorage.removeItem(STORAGE_KEYS.records);
      window.localStorage.removeItem(STORAGE_KEYS.savedDrafts);
      window.localStorage.removeItem(STORAGE_KEYS.campaigns);
    } catch {
      // Ignore
    }
    toast.success("Workspace reset to a clean state.");
  }, [resetWorkspaceStateToEmpty]);

  const setEmailReviewerDecision = useCallback(
    (founderId: string, decision: ReviewerDecision) => {
      const match = rankFoundersForCandidate(candidate, startups, founders).find(
        (m) => m.founder.id === founderId
      );
      setEmailReports((prev) => {
        const current = prev[founderId] ?? (match ? buildBaselineEmailReport(match) : null);
        if (!current) return prev;
        return {
          ...prev,
          [founderId]: applyReviewerDecision(current, decision),
        };
      });
      toast.success(
        decision === "rejected"
          ? "Address marked REJECTED by reviewer."
          : decision === "approved"
            ? "Evidence approved for outreach review."
            : "Reviewer decision reset to pending."
      );
    },
    [candidate, startups, founders]
  );

  const saveEmailDraft = useCallback((draft: Omit<SavedEmailDraft, "updated_at">) => {
    const next: SavedEmailDraft = {
      ...draft,
      updated_at: new Date().toISOString(),
    };
    setSavedDrafts((prev) => ({ ...prev, [draft.founder_id]: next }));
    toast.success("Draft saved to your workspace.");
  }, []);

  const toggleDraftReviewed = useCallback((founderId: string) => {
    setSavedDrafts((prev) => {
      const existing = prev[founderId];
      if (!existing) return prev;
      const nextState = !existing.reviewed;
      toast.success(nextState ? "Marked draft as reviewed." : "Marked draft as unreviewed.");
      return {
        ...prev,
        [founderId]: {
          ...existing,
          reviewed: nextState,
          updated_at: new Date().toISOString(),
        },
      };
    });
  }, []);

  const verifyFounderEmail = useCallback(
    async (match: MatchResult): Promise<EmailDiscoveryReport | null> => {
      const startedAt = Date.now();
      setIsVerifyingEmails(true);
      setVerifyError(null);
      try {
        const res = await fetch("/api/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            founderId: match.founder.id,
            founderName: match.founder.name,
            startupName: match.startup.name,
            domain: match.startup.domain,
            stage: match.startup.stage,
            publicHookUrl: match.founder.public_hook_url,
            fallbackPattern: match.founder.inferred_email_pattern,
          }),
        });
        const data = (await res.json()) as { reports?: EmailDiscoveryReport[]; error?: string };
        if (!res.ok || !data.reports?.[0]) {
          throw new Error(data.error || "Verification request failed.");
        }
        const report = data.reports[0];
        setEmailReports((prev) => ({ ...prev, [report.founder_id]: report }));
        toast.success(
          `${match.startup.name}: ${report.confidence_level} confidence (${report.confidence_score}/100) via ${report.discovery_method.replace(/_/g, " ")}`
        );
        return report;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Live verification failed.";
        setVerifyError(msg);
        toast.error(msg);
        return null;
      } finally {
        await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.discoveryPath);
        setIsVerifyingEmails(false);
      }
    },
    []
  );

  const verifyTopSample = useCallback(async (matches: MatchResult[]) => {
    const batch = matches.slice(0, 5);
    if (batch.length === 0) return;
    const startedAt = Date.now();
    setIsVerifyingEmails(true);
    setVerifyError(null);
    try {
      const res = await fetch("/api/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targets: batch.map((m) => ({
            founderId: m.founder.id,
            founderName: m.founder.name,
            startupName: m.startup.name,
            domain: m.startup.domain,
            stage: m.startup.stage,
            publicHookUrl: m.founder.public_hook_url,
            fallbackPattern: m.founder.inferred_email_pattern,
          })),
        }),
      });
      const data = (await res.json()) as { reports?: EmailDiscoveryReport[]; error?: string };
      if (!res.ok || !Array.isArray(data.reports)) {
        throw new Error(data.error || "Batch verification failed.");
      }
      setEmailReports((prev) => {
        const next = { ...prev };
        for (const r of data.reports!) {
          next[r.founder_id] = r;
        }
        return next;
      });
      toast.success(
        `Live DNS + public pattern verification complete across ${data.reports.length} founders.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Live sample verification failed.";
      setVerifyError(msg);
      toast.error(msg);
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.discoveryPath);
      setIsVerifyingEmails(false);
    }
  }, []);

  const syncInboxReplies = useCallback(async () => {
    const startedAt = Date.now();
    setIsSyncingReplies(true);
    try {
      const res = await fetch("/api/outreach/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          records: outreachRecords.map((r) => ({
            id: r.id,
            provider: r.provider,
            thread_id: r.thread_id,
            message_id: r.message_id,
            stage: r.stage,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Inbox sync failed.");

      if (Array.isArray(data.updates) && data.updates.length > 0) {
        const updateMap = new Map<string, { stage: OutreachStage; syncedAt: string }>(
          data.updates.map((u: { id: string; stage: OutreachStage; syncedAt: string }) => [u.id, u])
        );
        setOutreachRecords((prev) =>
          prev.map((rec) => {
            const u = updateMap.get(rec.id);
            return u ? { ...rec, stage: u.stage, last_synced_at: u.syncedAt } : rec;
          })
        );
        toast.success(`Synced ${data.updates.length} live mailbox thread(s).`);
      } else {
        toast.success("All simulator & OAuth threads are up to date.");
      }
    } catch {
      toast.error("Could not poll OAuth threads.");
    } finally {
      await waitForFullAnimationCycle(startedAt, LOADER_CYCLE_MS.sculpturalSpinnerSm);
      setIsSyncingReplies(false);
    }
  }, [outreachRecords]);

  const value = useMemo<KodaContextValue>(
    () => ({
      theme,
      toggleTheme,
      activeScreen,
      navigationDirection,
      navigateTo,
      startups,
      founders,
      lastSync,
      storageMode,
      workspaceStorageMode,
      authChecked,
      isDemoMode,
      isSyncingSignals,
      syncLiveSignals,
      trackCustomStartup,
      candidate,
      setCandidate,
      cvEngineLabel,
      isParsingCv,
      hasOnboarded,
      markOnboarded,
      hasEvaluatedPipeline,
      isRunningPipeline,
      pipelineError,
      verifyError,
      syncError,
      runDiscoveryPipeline,
      resetWorkspace,
      authUser,
      signIn,
      signUp,
      signOut,
      campaigns,
      createCampaign,
      toggleCampaignStatus,
      deleteCampaign,
      loadSampleCandidate,
      parseCvFile,
      parseCvText,
      rankedMatches,
      selectedFounderId: effectiveSelectedFounderId,
      setSelectedFounderId,
      selectedMatch,
      userTestEmail,
      setUserTestEmail,
      oauthStatus,
      refreshOAuthStatus,
      disconnectOAuth,
      outreachRecords,
      sendSafeOutreach,
      simulateThreadEvent,
      appendFollowUpToRecord,
      addThreadNote,
      snoozeThread,
      sendThreadReply,
      seedDemoThreads,
      isSyncingReplies,
      syncInboxReplies,
      updateRecordStage,
      emailReports,
      isVerifyingEmails,
      verifyFounderEmail,
      verifyTopSample,
      setEmailReviewerDecision,
      savedDrafts,
      saveEmailDraft,
      toggleDraftReviewed,
    }),
    [
      theme,
      toggleTheme,
      activeScreen,
      navigationDirection,
      navigateTo,
      startups,
      founders,
      lastSync,
      storageMode,
      workspaceStorageMode,
      authChecked,
      isDemoMode,
      isSyncingSignals,
      syncLiveSignals,
      trackCustomStartup,
      candidate,
      cvEngineLabel,
      isParsingCv,
      hasOnboarded,
      markOnboarded,
      hasEvaluatedPipeline,
      isRunningPipeline,
      pipelineError,
      verifyError,
      syncError,
      runDiscoveryPipeline,
      resetWorkspace,
      authUser,
      signIn,
      signUp,
      signOut,
      campaigns,
      createCampaign,
      toggleCampaignStatus,
      deleteCampaign,
      loadSampleCandidate,
      parseCvFile,
      parseCvText,
      rankedMatches,
      effectiveSelectedFounderId,
      selectedMatch,
      userTestEmail,
      setUserTestEmail,
      oauthStatus,
      refreshOAuthStatus,
      disconnectOAuth,
      outreachRecords,
      sendSafeOutreach,
      simulateThreadEvent,
      appendFollowUpToRecord,
      addThreadNote,
      snoozeThread,
      sendThreadReply,
      seedDemoThreads,
      isSyncingReplies,
      syncInboxReplies,
      updateRecordStage,
      emailReports,
      isVerifyingEmails,
      verifyFounderEmail,
      verifyTopSample,
      setEmailReviewerDecision,
      savedDrafts,
      saveEmailDraft,
      toggleDraftReviewed,
    ]
  );

  return <KodaContext.Provider value={value}>{children}</KodaContext.Provider>;
}

export function useKoda() {
  const ctx = useContext(KodaContext);
  if (!ctx) {
    throw new Error("useKoda must be used inside KodaProvider");
  }
  return ctx;
}
