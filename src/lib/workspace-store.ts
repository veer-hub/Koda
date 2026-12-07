import crypto from "node:crypto";
import { buildSupabaseServerHeaders, getSupabaseServerConfig } from "@/lib/supabase-rest";
import { deduplicateOutreachRecords } from "@/lib/crm-records";
import type {
  CandidateProfile,
  EmailAngle,
  EmailDiscoveryReport,
  OutreachRecord,
  SavedEmailDraft,
  Startup,
} from "@/types/domain";

export interface ServerCampaignItem {
  id: string;
  name: string;
  angle: EmailAngle;
  targetCities: Startup["city"][];
  founderIds: string[];
  status: "Active" | "Draft" | "Paused";
  createdAt: string;
}

export interface WorkspaceVaultSnapshot {
  candidate: CandidateProfile;
  cvEngineLabel: string;
  hasOnboarded: boolean;
  hasEvaluatedPipeline: boolean;
  outreachRecords: OutreachRecord[];
  campaigns: ServerCampaignItem[];
  emailReports: Record<string, EmailDiscoveryReport>;
  savedDrafts: Record<string, SavedEmailDraft>;
  userTestEmail: string;
  updatedAt: string;
}

interface StoredUser {
  email: string;
  name: string;
  password_hash: string;
  provider: "email" | "google";
}

const memoryUsers = new Map<string, StoredUser>();
const memoryWorkspaces = new Map<string, WorkspaceVaultSnapshot>();

export function getWorkspaceStorageMode(): "supabase" | "memory" {
  return getSupabaseServerConfig() ? "supabase" : "memory";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, "hex");
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

async function fetchSupabaseUser(email: string): Promise<StoredUser | null> {
  const sb = getSupabaseServerConfig();
  if (!sb) return memoryUsers.get(email) ?? null;

  const res = await fetch(
    `${sb.url}/rest/v1/koda_users?email=eq.${encodeURIComponent(email)}&select=email,name,password_hash,provider&limit=1`,
    {
      headers: buildSupabaseServerHeaders(sb.key),
      cache: "no-store",
    }
  );
  if (!res.ok) {
    return memoryUsers.get(email) ?? null;
  }
  const rows = (await res.json()) as StoredUser[];
  return rows[0] ?? null;
}

async function saveSupabaseUser(user: StoredUser): Promise<void> {
  memoryUsers.set(user.email, user);
  const sb = getSupabaseServerConfig();
  if (!sb) return;

  const res = await fetch(`${sb.url}/rest/v1/koda_users`, {
    method: "POST",
    headers: buildSupabaseServerHeaders(sb.key, {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    }),
    body: JSON.stringify({
      email: user.email,
      name: user.name,
      password_hash: user.password_hash,
      provider: user.provider,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error("Could not persist user account to Supabase.");
  }
}

export async function createOrVerifyUser(input: {
  action: "signup" | "login";
  email: string;
  password: string;
  name?: string;
}): Promise<
  | { ok: true; user: { name: string; email: string; provider: "email" } }
  | { ok: false; status: number; error: string }
> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await fetchSupabaseUser(normalizedEmail);

  if (input.action === "signup") {
    if (existing) {
      return {
        ok: false,
        status: 409,
        error: "An account with this email already exists. Please log in.",
      };
    }
    const cleanName = input.name?.trim() || normalizedEmail.split("@")[0] || "Builder";
    const newUser: StoredUser = {
      email: normalizedEmail,
      name: cleanName,
      password_hash: hashPassword(input.password),
      provider: "email",
    };
    await saveSupabaseUser(newUser);
    return {
      ok: true,
      user: { name: newUser.name, email: newUser.email, provider: "email" },
    };
  }

  // login
  if (!existing) {
    return {
      ok: false,
      status: 401,
      error: "Account not found for this email. Switch to Create Account or sign in with Google.",
    };
  }

  if (!verifyPassword(input.password, existing.password_hash)) {
    return {
      ok: false,
      status: 401,
      error: "Incorrect password. Please try again.",
    };
  }

  return {
    ok: true,
    user: { name: existing.name, email: existing.email, provider: "email" },
  };
}

export async function getUserWorkspace(userEmail: string): Promise<{
  storage: "supabase" | "memory";
  workspace: WorkspaceVaultSnapshot | null;
}> {
  const email = userEmail.trim().toLowerCase();
  const sb = getSupabaseServerConfig();
  if (!sb) {
    return {
      storage: "memory",
      workspace: memoryWorkspaces.get(email) ?? null,
    };
  }

  try {
    const res = await fetch(
      `${sb.url}/rest/v1/koda_user_workspaces?user_email=eq.${encodeURIComponent(email)}&select=payload,updated_at&limit=1`,
      {
        headers: buildSupabaseServerHeaders(sb.key),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return { storage: "memory", workspace: memoryWorkspaces.get(email) ?? null };
    }
    const rows = (await res.json()) as Array<{ payload?: WorkspaceVaultSnapshot }>;
    const payload = rows[0]?.payload ?? null;
    if (payload) {
      memoryWorkspaces.set(email, payload);
    }
    return { storage: "supabase", workspace: payload };
  } catch {
    return { storage: "memory", workspace: memoryWorkspaces.get(email) ?? null };
  }
}

export async function saveUserWorkspace(
  userEmail: string,
  rawSnapshot: WorkspaceVaultSnapshot
): Promise<{
  storage: "supabase" | "memory";
  workspace: WorkspaceVaultSnapshot;
}> {
  const email = userEmail.trim().toLowerCase();
  const normalized: WorkspaceVaultSnapshot = {
    ...rawSnapshot,
    outreachRecords: deduplicateOutreachRecords(rawSnapshot.outreachRecords ?? []),
    updatedAt: rawSnapshot.updatedAt || new Date().toISOString(),
  };

  memoryWorkspaces.set(email, normalized);

  const sb = getSupabaseServerConfig();
  if (!sb) {
    return { storage: "memory", workspace: normalized };
  }

  try {
    const res = await fetch(`${sb.url}/rest/v1/koda_user_workspaces`, {
      method: "POST",
      headers: buildSupabaseServerHeaders(sb.key, {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      }),
      body: JSON.stringify({
        user_email: email,
        payload: normalized,
        updated_at: normalized.updatedAt,
      }),
    });
    if (!res.ok) {
      return { storage: "memory", workspace: normalized };
    }
    return { storage: "supabase", workspace: normalized };
  } catch {
    return { storage: "memory", workspace: normalized };
  }
}

export function clearMemoryWorkspaceStoresForTest(): void {
  memoryUsers.clear();
  memoryWorkspaces.clear();
}
