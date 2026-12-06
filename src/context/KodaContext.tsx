"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import { rankFoundersForCandidate } from "@/lib/matcher";
import type {
  CandidateProfile,
  EmailAngle,
  Founder,
  LiveSyncReport,
  MatchResult,
  OAuthProvider,
  OutreachRecord,
  OutreachStage,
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
  isSyncingSignals: boolean;
  syncLiveSignals: () => Promise<LiveSyncReport | null>;
  trackCustomStartup: (input: CustomStartupInput) => Promise<boolean>;
  candidate: CandidateProfile;
  setCandidate: React.Dispatch<React.SetStateAction<CandidateProfile>>;
  cvEngineLabel: string;
  isParsingCv: boolean;
  hasOnboarded: boolean;
  markOnboarded: () => void;
  authUser: AuthUser | null;
  signIn: (input: { email: string; name?: string }) => void;
  signUp: (input: { name: string; email: string }) => void;
  signOut: () => void;
  campaigns: CampaignItem[];
  createCampaign: (input: Omit<CampaignItem, "id" | "createdAt">) => CampaignItem;
  toggleCampaignStatus: (id: string) => void;
  deleteCampaign: (id: string) => void;
  loadSampleCandidate: (id: string) => void;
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
  simulateThreadEvent: (recordId: string, event: "reply" | "bounce" | "meeting") => void;
  appendFollowUpToRecord: (recordId: string, followUp: { subject: string; body: string }) => void;
  seedDemoThreads: () => void;
  isSyncingReplies: boolean;
  syncInboxReplies: () => Promise<void>;
  updateRecordStage: (recordId: string, stage: OutreachStage) => void;
}

const DEFAULT_OAUTH_STATUS: OAuthStatusState = {
  safeAssignmentMode: true,
  llmConfigured: false,
  gmail: { configured: false, connected: false, email: null },
  outlook: { configured: false, connected: false, email: null },
};

const STORAGE_KEYS = {
  theme: "koda_theme_v2",
  records: "koda_outreach_records_v2",
  testEmail: "koda_test_email_v2",
  candidate: "koda_candidate_v2",
  onboarded: "koda_onboarded_v2",
  authUser: "koda_auth_user_v1",
  campaigns: "koda_campaigns_v1",
};

const KodaContext = createContext<KodaContextValue | null>(null);

export function KodaProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [activeScreen, setActiveScreen] = useState<ScreenId>(1);
  const [navigationDirection, setNavigationDirection] = useState<1 | -1>(1);

  const [startups, setStartups] = useState<Startup[]>(() => startupsRaw as Startup[]);
  const [founders, setFounders] = useState<Founder[]>(() => foundersRaw as Founder[]);
  const [lastSync, setLastSync] = useState<LiveSyncReport | null>(null);
  const [storageMode, setStorageMode] = useState<"supabase" | "memory">("memory");
  const [isSyncingSignals, setIsSyncingSignals] = useState(false);

  const [candidate, setCandidate] = useState<CandidateProfile>(() => SAMPLE_CANDIDATES[0]);
  const [cvEngineLabel, setCvEngineLabel] = useState(
    "Editable baseline — upload PDF or DOCX to personalize"
  );
  const [isParsingCv, setIsParsingCv] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);

  const [selectedFounderId, setSelectedFounderId] = useState<string>("");
  const [userTestEmail, setUserTestEmailState] = useState<string>("candidate.test@example.com");
  const [oauthStatus, setOAuthStatus] = useState<OAuthStatusState>(DEFAULT_OAUTH_STATUS);
  const [outreachRecords, setOutreachRecords] = useState<OutreachRecord[]>([]);
  const [isSyncingReplies, setIsSyncingReplies] = useState(false);

  // Hydrate persisted client preferences after mount (zero SSR hydration mismatch)
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
      const savedEmail = window.localStorage.getItem(STORAGE_KEYS.testEmail);
      if (savedEmail) {
        setUserTestEmailState(savedEmail);
      }
      const savedRecords = window.localStorage.getItem(STORAGE_KEYS.records);
      if (savedRecords) {
        const parsed = JSON.parse(savedRecords) as OutreachRecord[];
        if (Array.isArray(parsed)) setOutreachRecords(parsed);
      }
      const savedCandidate = window.localStorage.getItem(STORAGE_KEYS.candidate);
      if (savedCandidate) {
        const parsed = JSON.parse(savedCandidate) as CandidateProfile;
        if (parsed?.name) {
          setCandidate(parsed);
          setCvEngineLabel("Saved workspace profile");
        }
      }
      if (window.localStorage.getItem(STORAGE_KEYS.onboarded) === "1") {
        setHasOnboarded(true);
      }
      const savedUser = window.localStorage.getItem(STORAGE_KEYS.authUser);
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as AuthUser;
        if (parsed?.email) setAuthUser(parsed);
      }
      const savedCampaigns = window.localStorage.getItem(STORAGE_KEYS.campaigns);
      if (savedCampaigns) {
        const parsed = JSON.parse(savedCampaigns) as CampaignItem[];
        if (Array.isArray(parsed)) setCampaigns(parsed);
      }
    } catch {
      // Ignore storage access errors in strict incognito modes
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(outreachRecords));
    } catch {
      // Ignore quota issues
    }
  }, [outreachRecords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.candidate, JSON.stringify(candidate));
    } catch {
      // Ignore quota issues
    }
  }, [candidate]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.campaigns, JSON.stringify(campaigns));
    } catch {
      // Ignore quota issues
    }
  }, [campaigns]);

  const markOnboarded = useCallback(() => {
    setHasOnboarded(true);
    try {
      window.localStorage.setItem(STORAGE_KEYS.onboarded, "1");
    } catch {
      // Ignore
    }
  }, []);

  const signUp = useCallback((input: { name: string; email: string }) => {
    const cleanUser: AuthUser = {
      name: input.name.trim() || input.email.split("@")[0],
      email: input.email.trim(),
    };
    setAuthUser(cleanUser);
    setCandidate((prev) => ({
      ...prev,
      name: cleanUser.name,
      email: cleanUser.email,
    }));
    setUserTestEmailState((curr) =>
      curr === "candidate.test@example.com" ? cleanUser.email : curr
    );
    try {
      window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(cleanUser));
      window.localStorage.setItem(STORAGE_KEYS.testEmail, cleanUser.email);
    } catch {
      // Ignore
    }
  }, []);

  const signIn = useCallback((input: { email: string; name?: string }) => {
    const cleanEmail = input.email.trim();
    const cleanName = input.name?.trim() || cleanEmail.split("@")[0] || "Builder";
    const cleanUser: AuthUser = { name: cleanName, email: cleanEmail };
    setAuthUser(cleanUser);
    setUserTestEmailState((curr) =>
      curr === "candidate.test@example.com" ? cleanEmail : curr
    );
    try {
      window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(cleanUser));
    } catch {
      // Ignore
    }
  }, []);

  const signOut = useCallback(() => {
    setAuthUser(null);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.authUser);
    } catch {
      // Ignore
    }
    void fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
    toast.success("Signed out of workspace session.");
  }, []);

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

  const setUserTestEmail = useCallback((email: string) => {
    setUserTestEmailState(email);
    try {
      window.localStorage.setItem(STORAGE_KEYS.testEmail, email);
    } catch {
      // Ignore
    }
  }, []);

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
        try {
          const authRes = await fetch("/api/auth/session", { cache: "no-store" });
          if (authRes.ok && active) {
            const authData = (await authRes.json()) as {
              googleConfigured: boolean;
              user: AuthUser | null;
            };
            if (authData.user) {
              setAuthUser(authData.user);
              setUserTestEmailState((curr) =>
                curr === "candidate.test@example.com" ? authData.user!.email : curr
              );
              setCandidate((prev) =>
                prev.name === SAMPLE_CANDIDATES[0].name
                  ? { ...prev, name: authData.user!.name, email: authData.user!.email }
                  : prev
              );
            }
          }
        } catch {
          // Offline / no backend reachable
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
        toast.success("Gmail connected in Safe Test Mode.");
        setActiveScreen(5);
      } else if (oauthResult === "outlook_connected") {
        toast.success("Outlook connected in Safe Test Mode.");
        setActiveScreen(5);
      } else if (oauthResult?.includes("error")) {
        toast.error("OAuth connection did not complete. Simulator mailbox stays ready.");
      }
      if (oauthResult || authResult) {
        window.history.replaceState({}, "", window.location.pathname);
      }
    }

    return () => {
      active = false;
    };
  }, [refreshOAuthStatus]);

  const rankedMatches = useMemo(() => {
    return rankFoundersForCandidate(candidate, startups, founders);
  }, [candidate, startups, founders]);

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
    setIsSyncingSignals(true);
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
    } catch {
      toast.error("Live ATS network sync failed; retaining local verified database.");
      return null;
    } finally {
      setIsSyncingSignals(false);
    }
  }, []);

  const trackCustomStartup = useCallback(async (input: CustomStartupInput) => {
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
      setIsSyncingSignals(false);
    }
  }, []);

  const loadSampleCandidate = useCallback((id: string) => {
    const found = SAMPLE_CANDIDATES.find((c) => c.id === id) ?? SAMPLE_CANDIDATES[0];
    setCandidate(found);
    setCvEngineLabel(`Sample profile (${found.name})`);
    toast.success(`Loaded ${found.name} — rankings updated in real time.`);
  }, []);

  const parseCvFile = useCallback(async (file: File) => {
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
      setCandidate(data.profile);
      setCvEngineLabel(`Parsed ${file.name} (${data.engine})`);
      markOnboarded();
      if (data.profile?.email && !data.profile.email.includes("example.com")) {
        setUserTestEmail(data.profile.email);
      }
      toast.success(`Extracted ${data.profile.skills.length} skills & ${data.profile.proof_of_work.length} proof items.`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse CV file.");
      return false;
    } finally {
      setIsParsingCv(false);
    }
  }, [markOnboarded, setUserTestEmail]);

  const parseCvText = useCallback(async (rawText: string) => {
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
      setCandidate(data.profile);
      setCvEngineLabel(`Extracted pasted text (${data.engine})`);
      markOnboarded();
      toast.success(`Extracted ${data.profile.skills.length} skills from pasted resume.`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse resume text.");
      return false;
    } finally {
      setIsParsingCv(false);
    }
  }, [markOnboarded]);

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
      try {
        const res = await fetch("/api/outreach/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: params.provider,
            userTestEmail,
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
            },
          ],
        };

        setOutreachRecords((prev) => [newRecord, ...prev]);
        toast.success(`Safe test email delivered to ${data.safeTo} (founder NOT contacted).`);
        return newRecord;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to execute safe test send.");
        return null;
      }
    },
    [candidate.email, userTestEmail]
  );

  const simulateThreadEvent = useCallback(
    (recordId: string, event: "reply" | "bounce" | "meeting") => {
      setOutreachRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          const now = new Date().toISOString();
          if (event === "reply") {
            return {
              ...rec,
              stage: "Replied" as const,
              last_synced_at: now,
              messages: [
                ...rec.messages,
                {
                  id: `msg_reply_${Date.now()}`,
                  sender: "founder_sim" as const,
                  from: `${rec.founder_name} (Safe Simulator) <test-reply@koda.local>`,
                  to: rec.safe_to_email,
                  subject: `Re: ${rec.subject}`,
                  body: `Hey — saw your note on ${rec.startup_name}. That engineering metric looks sharp. Can you share your GitHub link and availability for a 15-min chat this week?`,
                  timestamp: now,
                },
              ],
            };
          }
          if (event === "bounce") {
            return {
              ...rec,
              stage: "Bounced" as const,
              last_synced_at: now,
              messages: [
                ...rec.messages,
                {
                  id: `msg_bounce_${Date.now()}`,
                  sender: "mailer_daemon" as const,
                  from: "Mailer-Daemon <mailer-daemon@koda.local>",
                  to: rec.safe_to_email,
                  subject: `Delivery Status Notification (Failure): ${rec.subject}`,
                  body: `550 5.1.1 Address rejected in catch-all probe. Recommended action: try fallback pattern first.last@${rec.startup_domain}.`,
                  timestamp: now,
                },
              ],
            };
          }
          return {
            ...rec,
            stage: "Meeting Booked" as const,
            last_synced_at: now,
          };
        })
      );
      toast.success(
        event === "reply"
          ? "Simulated founder reply captured."
          : event === "bounce"
          ? "Simulated 550 bounce signal logged."
          : "Marked as Meeting Booked."
      );
    },
    []
  );

  const appendFollowUpToRecord = useCallback(
    (recordId: string, followUp: { subject: string; body: string }) => {
      setOutreachRecords((prev) =>
        prev.map((rec) => {
          if (rec.id !== recordId) return rec;
          const now = new Date().toISOString();
          return {
            ...rec,
            stage: "Test Sent" as const,
            last_synced_at: now,
            messages: [
              ...rec.messages,
              {
                id: `msg_fu_${Date.now()}`,
                sender: "candidate" as const,
                from: candidate.email || userTestEmail,
                to: rec.safe_to_email,
                subject: followUp.subject,
                body: followUp.body,
                timestamp: now,
              },
            ],
          };
        })
      );
      toast.success("Day +4 value bump logged safely in thread.");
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
                  from: `${m.founder.name} (Safe Simulator) <test-reply@koda.local>`,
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

    setOutreachRecords((prev) => [...demo, ...prev]);
    toast.success("Loaded 2 realistic Safe-Test demo threads.");
  }, [rankedMatches, userTestEmail]);

  const syncInboxReplies = useCallback(async () => {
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
      isSyncingSignals,
      syncLiveSignals,
      trackCustomStartup,
      candidate,
      setCandidate,
      cvEngineLabel,
      isParsingCv,
      hasOnboarded,
      markOnboarded,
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
      seedDemoThreads,
      isSyncingReplies,
      syncInboxReplies,
      updateRecordStage,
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
      isSyncingSignals,
      syncLiveSignals,
      trackCustomStartup,
      candidate,
      cvEngineLabel,
      isParsingCv,
      hasOnboarded,
      markOnboarded,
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
      seedDemoThreads,
      isSyncingReplies,
      syncInboxReplies,
      updateRecordStage,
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
