import { NextResponse } from "next/server";
import { readAuthSession } from "@/lib/oauth-session";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";
import {
  getUserWorkspace,
  saveUserWorkspace,
  type WorkspaceVaultSnapshot,
} from "@/lib/workspace-store";

const MAX_WORKSPACE_BYTES = 512 * 1024;

export async function GET(req: Request) {
  const session = await readAuthSession(req);
  if (!session?.email) {
    return NextResponse.json(
      { error: "Authentication required to load server workspace." },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const result = await getUserWorkspace(session.email);
  return NextResponse.json(
    {
      storage: result.storage,
      workspace: result.workspace,
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}

export async function PUT(req: Request) {
  const session = await readAuthSession(req);
  if (!session?.email) {
    return NextResponse.json(
      { error: "Authentication required to save server workspace." },
      { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  try {
    const rawText = await req.text();
    if (rawText.length > MAX_WORKSPACE_BYTES) {
      return NextResponse.json(
        { error: "Workspace snapshot exceeds 512 KB limit." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const parsed = JSON.parse(rawText) as Partial<WorkspaceVaultSnapshot>;
    if (!parsed || typeof parsed !== "object" || !parsed.candidate) {
      return NextResponse.json(
        { error: "Valid candidate workspace snapshot is required." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const snapshot: WorkspaceVaultSnapshot = {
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
        typeof parsed.userTestEmail === "string" ? parsed.userTestEmail : session.email,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };

    const saved = await saveUserWorkspace(session.email, snapshot);
    return NextResponse.json(
      {
        ok: true,
        storage: saved.storage,
        updatedAt: saved.workspace.updatedAt,
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid workspace JSON payload." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
