"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Compass,
  Database,
  FileText,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PenLine,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { KodaLogo } from "@/components/brand/KodaLogo";
import { SculpturalSpinner } from "@/components/motion/KodaLoaders";
import { useKoda } from "@/context/KodaContext";

const WORKSPACE_NAV = [
  { href: "/app", label: "Overview", Icon: LayoutDashboard },
  { href: "/app/onboarding", label: "Onboarding & CV", Icon: FileText },
  { href: "/app/discover", label: "Founder Discovery", Icon: Compass },
  { href: "/app/database", label: "Startup Database", Icon: Database },
  { href: "/app/compose", label: "AI Composer", Icon: PenLine },
  { href: "/app/campaigns", label: "Campaigns", Icon: Layers },
  { href: "/app/crm", label: "Outreach CRM", Icon: Inbox },
];

const ROUTE_TITLES: Record<string, { kicker: string; title: string }> = {
  "/app": { kicker: "STUDIO WORKSPACE", title: "Outreach Overview" },
  "/app/onboarding": { kicker: "STEP 01 · RESUME & CONTEXT", title: "CV Parser & Profile" },
  "/app/discover": { kicker: "STEP 02 · DOMAIN & ROLE FIT", title: "Founder Discovery" },
  "/app/database": { kicker: "INDIA STARTUP DIRECTORY", title: "Startup Database" },
  "/app/compose": { kicker: "STEP 03 · GROUNDED OUTREACH", title: "Personalised Composer" },
  "/app/campaigns": { kicker: "BATCH ORCHESTRATION", title: "Outreach Campaigns" },
  "/app/crm": { kicker: "STEP 04 · OUTREACH TRACKER", title: "Outreach Tracker" },
};

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    rankedMatches,
    isSyncingSignals,
    syncLiveSignals,
    authUser,
    authChecked,
    isDemoMode,
    signOut,
  } = useKoda();

  const isPublicCatalog = pathname === "/app/database";
  const requiresAuth = !isPublicCatalog && !isDemoMode;

  useEffect(() => {
    if (authChecked && requiresAuth && !authUser) {
      router.replace(`/auth?mode=login&next=${encodeURIComponent(pathname)}`);
    }
  }, [authChecked, requiresAuth, authUser, pathname, router]);

  if (requiresAuth && (!authChecked || !authUser)) {
    return (
      <div className="min-h-screen bg-[#f8f4ec] text-[#1e2421] flex items-center justify-center p-6">
        <div className="koda-ivory-surface rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          <SculpturalSpinner size="md" />
          <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b]">
            SESSION SECURITY CHECK
          </div>
          <h2 className="text-[20px] font-light tracking-[-0.02em] text-[#1e2421]">
            {authChecked ? "Redirecting to sign in..." : "Verifying workspace session..."}
          </h2>
          <p className="text-[13px] text-[#4e5852]">
            Private candidate profiles and outreach history require an authenticated session.
          </p>
        </div>
      </div>
    );
  }

  const headerMeta = pathname.startsWith("/app/dossier/")
    ? { kicker: "DEEP RESEARCH DOSSIER", title: "Founder & Startup Dossier" }
    : ROUTE_TITLES[pathname] ?? { kicker: "KODA STUDIO", title: "Workspace" };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#132b2c] text-[#f8f4ec] p-5">
      <div className="space-y-7">
        <div className="flex items-center justify-between">
          <Link href="/" onClick={() => setMobileOpen(false)}>
            <KodaLogo variant="mark-with-name" tone="dark" size="md" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-[#cbd7cf] hover:text-[#f8f4ec]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-1.5">
          {WORKSPACE_NAV.map((item) => {
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname.startsWith(item.href) ||
                  (item.href === "/app/discover" && pathname.startsWith("/app/dossier"));
            const Icon = item.Icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-[#c65d3b] text-[#fdfbf7] shadow-[0_10px_24px_-10px_rgba(198,93,59,0.7)]"
                    : "text-[#cbd7cf] hover:bg-[#f8f4ec]/[0.07] hover:text-[#f8f4ec]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4 pt-5 border-t border-[#f8f4ec]/[0.12]">
        <div className="rounded-xl bg-[#f8f4ec]/[0.06] border border-[#f8f4ec]/[0.1] p-3.5 space-y-2 overflow-hidden">
          <div className="flex items-center gap-1.5 min-w-0 font-mono-hud text-[9.5px] uppercase tracking-[0.04em] text-[#a8bba3]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#e79d83] shrink-0" />
            <span className="truncate">
              {rankedMatches.length > 0 ? "PIPELINE ACTIVE · REVIEW GATE" : "FRESH WORKSPACE · UPLOAD CV"}
            </span>
          </div>
          <div className="text-[12px] text-[#cbd7cf]">
            {rankedMatches.length > 0
              ? `${rankedMatches.length} matches evaluated from CV`
              : "Upload CV to run startup discovery"}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[12.5px]">
          {authUser ? (
            <div className="min-w-0 flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2.5 min-w-0">
                {authUser.avatar && (
                  <Image
                    src={authUser.avatar}
                    alt={authUser.name}
                    width={32}
                    height={32}
                    unoptimized
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full object-cover ring-1 ring-[#f8f4ec]/25 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="truncate font-medium text-[#f8f4ec]">{authUser.name}</div>
                  <div className="truncate font-mono-hud text-[10px] text-[#8ba19b]">
                    {authUser.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                title="Sign out"
                className="shrink-0 p-2 rounded-lg text-[#cbd7cf] hover:text-[#f8f4ec] hover:bg-[#f8f4ec]/[0.08] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth?mode=login"
              className="text-[#e79d83] hover:text-[#fdfbf7] font-medium transition-colors"
            >
              Sign in / Create account →
            </Link>
          )}
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[12px] text-[#8ba19b] hover:text-[#f8f4ec] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Landing</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#1e2421] flex">
      {/* Persistent Desktop Left Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-[#132b2c]/55 backdrop-blur-sm"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-2xl">
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Main Warm Cream Workspace Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-[#1e2421]/[0.1] bg-[#f8f4ec]/90 backdrop-blur-xl px-5 sm:px-8 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#1e2421]/[0.14] bg-[#fdfbf7] text-[#1e2421]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-mono-hud text-[10px] uppercase tracking-[0.2em] text-[#1f5e5b] truncate">
                {headerMeta.kicker}
              </div>
              <h1 className="text-[17px] sm:text-[19px] font-medium tracking-[-0.02em] text-[#1e2421] truncate">
                {headerMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void syncLiveSignals()}
              disabled={isSyncingSignals}
              className="inline-flex items-center gap-2 rounded-full border border-[#1e2421]/[0.16] bg-[#fdfbf7] hover:border-[#1f5e5b]/50 px-3.5 py-2 text-[12.5px] font-medium text-[#1e2421] transition-colors cursor-pointer disabled:opacity-70"
            >
              {isSyncingSignals ? (
                <SculpturalSpinner size="sm" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-[#1f5e5b]" />
              )}
              <span className="hidden sm:inline">
                {isSyncingSignals ? "Syncing ATS..." : "Sync Live ATS"}
              </span>
            </button>

            <Link
              href="/app/compose"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#c65d3b] hover:bg-[#ad4c2d] px-4 py-2 text-[12.5px] font-medium text-[#fdfbf7] shadow-sm transition-colors"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>New Draft</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto space-y-5">
          {isDemoMode && !authUser && (
            <div className="rounded-xl border border-[#1f5e5b]/25 bg-[#dce5d8]/55 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#132b2c]">
              <span>
                <strong>Interactive Sample Preview</strong> (synthetic demo profile — no private account data loaded).
              </span>
              <Link
                href="/auth?mode=signup&next=%2Fapp%2Fonboarding"
                className="font-medium text-[#c65d3b] hover:underline"
              >
                Create Account &amp; Upload Your CV →
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
