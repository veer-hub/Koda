"use client";

import { useMemo, useState } from "react";

export type AvatarCandidate = {
  src: string;
  kind: "profile" | "company";
};

export interface FounderProfileLink {
  url: string;
  label: string;
  platform: "github" | "x" | "linkedin" | "public";
}

function cleanHandle(raw: string): string {
  return raw.replace(/^@/, "").replace(/[^a-zA-Z0-9._-]/g, "");
}

function normalizeDomain(domain: string): string {
  return domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    .toLowerCase();
}

export function extractFounderProfileLink(publicUrl?: string): FounderProfileLink | null {
  if (!publicUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(publicUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (host === "github.com" && segments[0]) {
    return { url: publicUrl, label: "GitHub Profile", platform: "github" };
  }
  if ((host === "x.com" || host === "twitter.com") && segments[0]) {
    const blocked = new Set(["home", "search", "explore", "i", "intent", "share"]);
    if (!blocked.has(segments[0].toLowerCase())) {
      return { url: publicUrl, label: "X Profile", platform: "x" };
    }
  }
  if (host === "linkedin.com" && segments[0] === "in" && segments[1]) {
    return { url: publicUrl, label: "LinkedIn Profile", platform: "linkedin" };
  }
  return { url: publicUrl, label: "Public Profile", platform: "public" };
}

export function resolveAvatarCandidates(params: {
  founderName: string;
  publicHookUrl?: string;
  avatarUrl?: string;
  startupDomain: string;
  startupLogoUrl?: string;
}): AvatarCandidate[] {
  const candidates: AvatarCandidate[] = [];
  const seen = new Set<string>();

  const push = (src: string | undefined, kind: "profile" | "company") => {
    if (!src) return;
    const clean = src.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    candidates.push({ src: clean, kind });
  };

  push(params.avatarUrl, "profile");

  if (params.publicHookUrl) {
    try {
      const parsed = new URL(params.publicHookUrl);
      const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
      const segments = parsed.pathname.split("/").filter(Boolean);

      if (host === "github.com" && segments[0]) {
        const owner = cleanHandle(segments[0]);
        if (owner) {
          push(`https://github.com/${encodeURIComponent(owner)}.png?size=128`, "profile");
        }
      } else if ((host === "x.com" || host === "twitter.com") && segments[0]) {
        const handle = cleanHandle(segments[0]);
        const blocked = new Set(["home", "search", "explore", "i", "intent", "share"]);
        if (handle && !blocked.has(handle.toLowerCase())) {
          push(`https://unavatar.io/x/${encodeURIComponent(handle)}?fallback=false`, "profile");
        }
      } else if (host === "linkedin.com" && segments[0] === "in" && segments[1]) {
        const slug = cleanHandle(segments[1]);
        if (slug) {
          push(`https://unavatar.io/linkedin/${encodeURIComponent(slug)}?fallback=false`, "profile");
        }
      }
    } catch {
      // Invalid URL; fall through cleanly to company logos
    }
  }

  push(params.startupLogoUrl, "company");

  const cleanDomain = normalizeDomain(params.startupDomain);
  if (cleanDomain) {
    push(
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanDomain)}&sz=128`,
      "company"
    );
    push(
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(cleanDomain)}.ico`,
      "company"
    );
  }

  return candidates;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\bFounding Team\b/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase() || "KO";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface FounderAvatarProps {
  founderName: string;
  publicHookUrl?: string;
  avatarUrl?: string;
  startupName: string;
  startupDomain: string;
  startupLogoUrl?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function FounderAvatar({
  founderName,
  publicHookUrl,
  avatarUrl,
  startupName,
  startupDomain,
  startupLogoUrl,
  size = "md",
  className = "",
}: FounderAvatarProps) {
  const candidateKey = `${founderName}|${publicHookUrl ?? ""}|${avatarUrl ?? ""}|${startupDomain}|${startupLogoUrl ?? ""}`;
  const [failedState, setFailedState] = useState<{ key: string; count: number }>({
    key: "",
    count: 0,
  });

  const candidates = useMemo(
    () =>
      resolveAvatarCandidates({
        founderName,
        publicHookUrl,
        avatarUrl,
        startupDomain,
        startupLogoUrl,
      }),
    [founderName, publicHookUrl, avatarUrl, startupDomain, startupLogoUrl]
  );

  const activeIdx = failedState.key === candidateKey ? failedState.count : 0;
  const current = candidates[activeIdx];

  const sizeClass =
    size === "lg"
      ? "h-14 w-14 text-[15px]"
      : size === "sm"
        ? "h-9 w-9 text-[11px]"
        : "h-11 w-11 text-[13px]";

  const advanceCandidate = () => {
    setFailedState((prev) => ({
      key: candidateKey,
      count: (prev.key === candidateKey ? prev.count : 0) + 1,
    }));
  };

  if (!current) {
    return (
      <div
        aria-label={`${founderName} (${startupName})`}
        className={`shrink-0 rounded-xl border border-[#132b2c]/20 bg-[#132b2c] text-[#f8f4ec] font-mono-hud font-medium flex items-center justify-center shadow-xs ${sizeClass} ${className}`}
      >
        {getInitials(founderName || startupName)}
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-[#1e2421]/[0.12] bg-[#fdfbf7] shadow-xs flex items-center justify-center ${sizeClass} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={current.src}
        src={current.src}
        alt={
          current.kind === "profile"
            ? `${founderName} profile`
            : `${startupName} logo`
        }
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={advanceCandidate}
        onLoad={(e) => {
          // Reject tiny 16x16 generic globe placeholders so crisp fallback or initials appear
          if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth <= 16) {
            advanceCandidate();
          }
        }}
        className={
          current.kind === "profile"
            ? "h-full w-full object-cover"
            : "h-full w-full object-contain p-1.5"
        }
      />
    </div>
  );
}
