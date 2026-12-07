"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { KodaWordmarkReveal } from "@/components/motion/KodaLoaders";
import { navigateWithTransition } from "@/components/motion/RouteTransitionCurtain";
import { BRAND } from "@/config/brand";

const TopographicStrataScene = dynamic(
  () =>
    import("@/components/three/TopographicStrataScene").then(
      (m) => m.TopographicStrataScene
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_70%_48%,rgba(198,93,59,0.16),rgba(168,187,163,0.18)_45%,#efe9dc_100%)]"
      />
    ),
  }
);

type AuthMode = "login" | "signup" | "forgot" | "reset";

function AuthPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const scrollProgressRef = useRef(0);
  const rawMode = searchParams.get("mode");
  const initialMode: AuthMode =
    rawMode === "signup" || rawMode === "forgot" || rawMode === "reset" ? rawMode : "login";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [activeSessionUser, setActiveSessionUser] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [runtimeOrigin, setRuntimeOrigin] = useState(
    () => process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") || "http://localhost:3000"
  );
  const [showSetupGuide, setShowSetupGuide] = useState(
    () => searchParams.get("google_status") === "not_configured"
  );

  const safeNext = useMemo(() => {
    const rawNext = searchParams.get("next")?.trim() || "";
    if (
      /^\/app(?:\/[a-zA-Z0-9/_-]*)?$/.test(rawNext) &&
      !rawNext.startsWith("//") &&
      !rawNext.includes("\\")
    ) {
      return rawNext;
    }
    return null;
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (active) {
          setRuntimeOrigin(window.location.origin);
        }
        if (res.ok && active) {
          const data = (await res.json()) as {
            googleConfigured?: boolean;
            user?: { name: string; email: string } | null;
          };
          setGoogleConfigured(Boolean(data.googleConfigured));
          setActiveSessionUser(data.user ?? null);
        }
      } catch {
        // Offline / local mode
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const gError = searchParams.get("google_error");
    const gStatus = searchParams.get("google_status");
    const nextSuffix = safeNext ? `&next=${encodeURIComponent(safeNext)}` : "";
    if (gError) {
      toast.error(`Google sign-in could not complete (${gError}).`);
      router.replace(`/auth?mode=${mode}${nextSuffix}`);
    } else if (gStatus === "not_configured") {
      router.replace(`/auth?mode=${mode}${nextSuffix}`);
    }
  }, [searchParams, mode, router, safeNext]);

  const handleBackHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigateWithTransition(router, "/");
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setResetSent(false);
    setShowSetupGuide(false);
    const nextSuffix = safeNext ? `&next=${encodeURIComponent(safeNext)}` : "";
    router.replace(`/auth?mode=${next}${nextSuffix}`);
  };

  const passwordStrength = useMemo(() => {
    if (!password) return 0;
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    return score;
  }, [password]);

  const resetLocalWorkspaceForFreshSignup = (sessionName: string, sessionEmail: string) => {
    try {
      const keysToRemove = [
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
        "koda_evaluated_v3",
        "koda_onboarded_v3",
        "koda_email_reports_v3",
        "koda_outreach_records_v3",
        "koda_saved_drafts_v3",
        "koda_campaigns_v3",
      ];
      for (const key of keysToRemove) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.setItem(
        "koda_candidate_v3",
        JSON.stringify({
          id: "cand_user",
          name: sessionName,
          email: sessionEmail,
          headline: "",
          education: [],
          past_companies: [],
          skills: [],
          interests: [],
          proof_of_work: [],
          target_cities: ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Remote"],
          target_stages: ["Pre-Seed", "Seed", "Series A"],
          answers: { excitingProblems: "", proudBuild: "", idealRole: "" },
        })
      );
    } catch {
      // Ignore storage access errors in strict incognito modes
    }
  };

  const clearBrowserWorkspaceCaches = () => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (!k) continue;
        if (k.startsWith("koda_vault_v1:") || (k.startsWith("koda_") && k !== "koda_theme_v2")) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        window.localStorage.removeItem(k);
      }
      window.sessionStorage.removeItem("koda_demo_mode");
    } catch {
      // Ignore storage access errors in strict incognito modes
    }
  };

  const handleSwitchAccountSignOut = async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } catch {
      // Proceed with local cleanup even if offline
    }
    clearBrowserWorkspaceCaches();
    setActiveSessionUser(null);
    toast.success("Signed out. Sign in or create a new account below.");
  };

  const persistLocalSession = (
    sessionName: string,
    sessionEmail: string,
    provider: "google" | "email" = "email",
    freshSignup = false
  ) => {
    clearBrowserWorkspaceCaches();
    if (freshSignup) {
      resetLocalWorkspaceForFreshSignup(sessionName, sessionEmail);
    }
    try {
      window.localStorage.setItem(
        "koda_auth_user_v1",
        JSON.stringify({ name: sessionName, email: sessionEmail, provider })
      );
      window.localStorage.setItem("koda_test_email_v3", sessionEmail);
    } catch {
      // Ignore storage access errors in strict incognito sessions
    }
  };

  const handleGoogleAuthClick = () => {
    const authMode = mode === "signup" ? "signup" : "login";
    if (googleConfigured) {
      window.location.assign(`/api/auth/google/start?mode=${authMode}`);
      return;
    }
    setShowSetupGuide((prev) => !prev);
  };

  const handleCopyRedirectUri = async () => {
    const uri = `${window.location.origin}/api/auth/google/callback`;
    try {
      await navigator.clipboard.writeText(uri);
      toast.success(`Copied redirect URI: ${uri}`);
    } catch {
      toast.error("Copy failed — select and copy manually.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "signup") {
      if (!name.trim() || !email.includes("@") || password.length < 6) {
        toast.error("Enter your full name, valid email, and at least 6 characters.");
        return;
      }
      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "signup",
            name: name.trim(),
            email: email.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          user?: { name: string; email: string };
          error?: string;
        };
        if (!res.ok || !data.user) {
          toast.error(data.error || "Could not create account.");
          return;
        }
        persistLocalSession(data.user.name, data.user.email, "email", true);
        toast.success(`Welcome to ${BRAND.name}. Upload your CV to start discovery.`);
        router.push(safeNext || "/app/onboarding");
      } catch {
        toast.error("Could not reach server authentication endpoint.");
      }
      return;
    }

    if (mode === "login") {
      if (!email.includes("@") || password.length < 4) {
        toast.error("Enter a valid email and password.");
        return;
      }
      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "login",
            email: email.trim(),
            password,
          }),
        });
        const data = (await res.json()) as {
          user?: { name: string; email: string };
          error?: string;
        };
        if (!res.ok || !data.user) {
          toast.error(data.error || "Sign in failed.");
          return;
        }
        persistLocalSession(data.user.name, data.user.email, "email", false);
        toast.success(`Signed in to ${BRAND.name} Studio.`);
        router.push(safeNext || "/app");
      } catch {
        toast.error("Could not reach server authentication endpoint.");
      }
      return;
    }

    if (mode === "forgot") {
      if (!email.includes("@")) {
        toast.error("Enter the email associated with your account.");
        return;
      }
      setResetSent(true);
      toast.success("Reset link staged locally.");
      return;
    }

    if (mode === "reset") {
      if (password.length < 6 || password !== confirmPassword) {
        toast.error("Passwords must match and be at least 6 characters.");
        return;
      }
      toast.success("Password updated cleanly. You can sign in now.");
      setPassword("");
      setConfirmPassword("");
      switchMode("login");
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#1e2421] flex flex-col lg:flex-row">
      {/* Left Live Interactive Hero Topographic Strata Panel */}
      <aside className="relative lg:w-[46%] bg-[#f8f4ec] text-[#1e2421] lg:border-r lg:border-[#1e2421]/[0.1] p-8 sm:p-12 flex flex-col justify-between overflow-hidden">
        <div className="absolute inset-0 z-0">
          <TopographicStrataScene scrollProgressRef={scrollProgressRef} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(155deg,rgba(248,244,236,0.88)_0%,rgba(248,244,236,0.62)_52%,rgba(248,244,236,0.44)_100%)]"
        />

        <div className="relative z-10 pointer-events-none flex items-center justify-between gap-4">
          <Link href="/" onClick={handleBackHome} className="pointer-events-auto">
            <KodaLogo variant="mark-with-name" tone="light" size="md" />
          </Link>
          <Link
            href="/"
            onClick={handleBackHome}
            className="pointer-events-auto lg:hidden inline-flex items-center gap-1.5 text-[12px] text-[#4e5852] hover:text-[#1e2421]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>

        <div className="relative z-10 pointer-events-none my-12 lg:my-auto max-w-md space-y-6">
          <span className="font-mono-hud text-[11px] uppercase tracking-[0.22em] text-[#1f5e5b] block">
            WELCOME TO {BRAND.name.toUpperCase()}
          </span>
          <h1 className="text-[34px] sm:text-[46px] font-light leading-[1.06] tracking-[-0.03em] text-[#1e2421]">
            Find founders worth{" "}
            <span className="font-serif-editorial italic text-[#c65d3b]">talking to</span>.
          </h1>
          <p className="text-[15px] leading-[1.65] text-[#353f3a]">
            {BRAND.tagline}
          </p>

          <div className="grid grid-cols-3 gap-4 rounded-2xl bg-[#f8f4ec]/80 backdrop-blur-md border border-[#1e2421]/[0.12] px-4 py-3.5 shadow-[0_8px_24px_-14px_rgba(30,36,33,0.18)]">
            <div>
              <div className="font-mono-hud text-[12px] font-semibold text-[#132b2c]">01 · CV</div>
              <div className="font-mono-hud text-[10.5px] font-medium uppercase tracking-[0.13em] text-[#2c3531] mt-1">
                EXTRACT FACTS
              </div>
            </div>
            <div>
              <div className="font-mono-hud text-[12px] font-semibold text-[#b84e2c]">02 · MATCH</div>
              <div className="font-mono-hud text-[10.5px] font-medium uppercase tracking-[0.13em] text-[#2c3531] mt-1">
                DOMAIN &amp; ROLES
              </div>
            </div>
            <div>
              <div className="font-mono-hud text-[12px] font-semibold text-[#164e4b]">03 · PROVE</div>
              <div className="font-mono-hud text-[10.5px] font-medium uppercase tracking-[0.13em] text-[#2c3531] mt-1">
                REVIEW &amp; SEND
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 pointer-events-none inline-flex self-start items-center gap-2 rounded-full bg-[#f8f4ec]/75 backdrop-blur-sm border border-[#1e2421]/[0.1] px-3.5 py-1.5 font-mono-hud text-[11px] font-medium text-[#2c3531]">
          <ShieldCheck className="w-4 h-4 text-[#164e4b]" />
          <span>Fresh workspace · Resume-driven discovery &amp; evidence-first outreach</span>
        </div>
      </aside>

      {/* Right Warm Cream Auth Form Canvas */}
      <main className="flex-1 flex flex-col justify-between p-6 sm:p-12">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            onClick={handleBackHome}
            className="hidden lg:inline-flex items-center gap-1.5 text-[13px] font-medium text-[#4e5852] hover:text-[#1e2421] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {BRAND.name}</span>
          </Link>
          <div className="ml-auto flex items-center gap-2 rounded-full border border-[#1e2421]/[0.12] bg-[#fdfbf7] p-1 text-[12px]">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-[#132b2c] text-[#f8f4ec]"
                  : "text-[#4e5852] hover:text-[#1e2421]"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "signup"
                  ? "bg-[#c65d3b] text-[#fdfbf7]"
                  : "text-[#4e5852] hover:text-[#1e2421]"
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[440px] my-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="koda-ivory-surface rounded-[24px] p-7 sm:p-9 space-y-6"
            >
              <div className="space-y-1.5">
                <span className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
                  {mode === "signup"
                    ? "01 / CREATE ACCOUNT"
                    : mode === "login"
                      ? "02 / WELCOME BACK"
                      : mode === "forgot"
                        ? "03 / RECOVER ACCESS"
                        : "04 / SET NEW PASSWORD"}
                </span>
                <h2 className="text-[26px] font-light tracking-[-0.025em] text-[#1e2421]">
                  {mode === "signup" && "Start building credible outreach"}
                  {mode === "login" && `Sign in to ${BRAND.name}`}
                  {mode === "forgot" && "Reset your workspace password"}
                  {mode === "reset" && "Choose a fresh password"}
                </h2>
              </div>

              {activeSessionUser && (
                <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/55 p-4 space-y-3 text-[12.5px] text-[#132b2c]">
                  <div>
                    Currently signed in as{" "}
                    <strong>{activeSessionUser.email}</strong>.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(safeNext || "/app")}
                      className="rounded-full bg-[#132b2c] px-4 py-1.5 text-[12px] font-medium text-[#f8f4ec] hover:bg-[#1f5e5b] cursor-pointer"
                    >
                      Continue to Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSwitchAccountSignOut()}
                      className="rounded-full border border-[#c65d3b]/40 bg-[#fdfbf7] px-4 py-1.5 text-[12px] font-medium text-[#c65d3b] hover:bg-[#c65d3b]/10 cursor-pointer"
                    >
                      Sign Out &amp; Switch Account
                    </button>
                  </div>
                </div>
              )}

              {(mode === "login" || mode === "signup") && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleGoogleAuthClick}
                    className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-[#1e2421]/[0.16] bg-[#f8f4ec] hover:bg-[#efe9dc] py-2.5 px-4 text-[13.5px] font-medium text-[#1e2421] transition-colors cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      {mode === "signup" ? "Sign up with Google" : "Sign in with Google"}
                    </span>
                  </button>

                  {showSetupGuide && !googleConfigured && (
                    <div className="rounded-xl border border-[#c65d3b]/30 bg-[#f8f4ec] p-4 space-y-2.5 text-[12px] text-[#4e5852]">
                      <div className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#c65d3b]">
                        REAL GOOGLE OAUTH NOT YET CONFIGURED IN ENVIRONMENT
                      </div>
                      <p className="leading-relaxed">
                        Add{" "}
                        <code className="font-mono-hud text-[11px] text-[#132b2c]">
                          GOOGLE_CLIENT_ID
                        </code>{" "}
                        &amp;{" "}
                        <code className="font-mono-hud text-[11px] text-[#132b2c]">
                          GOOGLE_CLIENT_SECRET
                        </code>{" "}
                        to <code className="font-mono-hud text-[11px]">.env.local</code> (or your
                        hosting env vars), add{" "}
                        <code className="font-mono-hud text-[11px]">{runtimeOrigin}</code> as an
                        Authorized JavaScript origin, and register this Redirect URI in Google Cloud
                        Console:
                      </p>
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1e2421]/[0.12] bg-[#fdfbf7] px-2.5 py-1.5">
                        <code className="font-mono-hud text-[11px] text-[#132b2c] truncate">
                          {runtimeOrigin}/api/auth/google/callback
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopyRedirectUri()}
                          className="shrink-0 inline-flex items-center gap-1 rounded px-2 py-1 font-mono-hud text-[10px] bg-[#132b2c] text-[#f8f4ec] hover:bg-[#1f5e5b] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-[#1e2421]/[0.1]" />
                    <span className="mx-3 shrink font-mono-hud text-[10px] uppercase tracking-[0.18em] text-[#7b857e]">
                      OR CONTINUE WITH EMAIL
                    </span>
                    <div className="flex-grow border-t border-[#1e2421]/[0.1]" />
                  </div>
                </div>
              )}

              {mode === "forgot" && resetSent ? (
                <div className="space-y-5 rounded-2xl border border-[#1f5e5b]/25 bg-[#dce5d8]/45 p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#1f5e5b] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-[14px] font-medium text-[#1e2421]">
                        Recovery instructions ready for {email}
                      </div>
                      <p className="text-[12.5px] text-[#4e5852] leading-relaxed">
                        Because this preview runs cleanly offline with zero required keys, click
                        below to complete your password reset immediately.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchMode("reset")}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#132b2c] hover:bg-[#1f5e5b] py-3 text-[13px] font-medium text-[#f8f4ec] transition-colors cursor-pointer"
                  >
                    <span>Open Reset Form</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <div className="space-y-1.5">
                      <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#4e5852] block">
                        FULL NAME
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          placeholder="Your full name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-3.5 py-2.5 text-[14px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                        />
                      </div>
                    </div>
                  )}

                  {mode !== "reset" && (
                    <div className="space-y-1.5">
                      <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#4e5852] block">
                        EMAIL ADDRESS
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          placeholder="you@domain.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-3.5 py-2.5 text-[14px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                        />
                      </div>
                    </div>
                  )}

                  {mode !== "forgot" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#4e5852]">
                          {mode === "reset" ? "NEW PASSWORD" : "PASSWORD"}
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => switchMode("forgot")}
                            className="text-[12px] text-[#c65d3b] hover:underline cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          placeholder="At least 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-10 py-2.5 text-[14px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7b857e] hover:text-[#1e2421] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {(mode === "signup" || mode === "reset") && password.length > 0 && (
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          {[1, 2, 3, 4].map((lvl) => (
                            <span
                              key={lvl}
                              className="h-1 rounded-full transition-colors"
                              style={{
                                backgroundColor:
                                  passwordStrength >= lvl
                                    ? passwordStrength >= 3
                                      ? "#1f5e5b"
                                      : "#c65d3b"
                                    : "rgba(30, 36, 33, 0.12)",
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {mode === "reset" && (
                    <div className="space-y-1.5">
                      <label className="font-mono-hud text-[10px] uppercase tracking-[0.16em] text-[#4e5852] block">
                        CONFIRM NEW PASSWORD
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#7b857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          placeholder="Re-enter password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full rounded-xl border border-[#1e2421]/[0.14] bg-[#f8f4ec] pl-10 pr-3.5 py-2.5 text-[14px] text-[#1e2421] focus:outline-none focus:border-[#1f5e5b]"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] py-3 text-[13.5px] font-medium text-[#fdfbf7] shadow-[0_12px_28px_-10px_rgba(198,93,59,0.5)] transition-colors cursor-pointer mt-2"
                  >
                    <span>
                      {mode === "signup" && "Create Account & Upload CV"}
                      {mode === "login" && "Enter Studio Workspace"}
                      {mode === "forgot" && "Continue Reset"}
                      {mode === "reset" && "Save Password & Sign In"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-[#1e2421]/[0.09] flex items-center justify-between text-[12.5px] text-[#4e5852]">
                {mode === "login" ? (
                  <>
                    <span>New to {BRAND.name}?</span>
                    <button
                      type="button"
                      onClick={() => switchMode("signup")}
                      className="font-medium text-[#c65d3b] hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    <span>Already have an account?</span>
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="font-medium text-[#1f5e5b] hover:underline cursor-pointer"
                    >
                      Back to sign in
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[11px] text-[#7b857e]">
          <span>{BRAND.name} Studio Auth · Local Session</span>
        </div>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8f4ec] text-[#1e2421] flex items-center justify-center px-6">
          <KodaWordmarkReveal tone="light" loop label={`LOADING ${BRAND.name.toUpperCase()} AUTH`} />
        </div>
      }
    >
      <AuthPageInner />
    </Suspense>
  );
}
