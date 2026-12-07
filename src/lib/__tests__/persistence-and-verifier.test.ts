import { beforeEach, describe, expect, it } from "vitest";
import {
  DELETE as authSessionDelete,
  GET as authSessionGet,
  POST as authSessionPost,
} from "@/app/api/auth/session/route";
import { GET as workspaceGet, PUT as workspacePut } from "@/app/api/workspace/route";
import {
  buildBaselineEmailReport,
  buildVerificationDimensions,
  resolveVerificationStatus,
} from "@/lib/email-discovery";
import { normalizeProviderVerdict } from "@/lib/email-verifier-provider";
import { rankFoundersForCandidate } from "@/lib/matcher";
import { SAMPLE_CANDIDATES } from "@/data/sample-candidates";
import startupsRaw from "@/data/startups.json";
import foundersRaw from "@/data/founders.json";
import {
  clearVerificationMemoryCacheForTest,
  getCachedVerification,
  setCachedVerification,
  VERIFICATION_TTL_MS,
} from "@/lib/verification-cache";
import {
  clearMemoryWorkspaceStoresForTest,
  getUserWorkspace,
  hashPassword,
  saveUserWorkspace,
  verifyPassword,
  type WorkspaceVaultSnapshot,
} from "@/lib/workspace-store";
import type { EmailVerificationChecks, Founder, Startup } from "@/types/domain";

const BASE_CHECKS: EmailVerificationChecks = {
  syntax_valid: true,
  is_disposable: false,
  is_role_address: false,
  domain_has_mx: true,
  mx_records: ["aspmx.l.google.com"],
  mx_provider: "Google Workspace",
  has_spf: true,
  has_dmarc: true,
  dmarc_policy: "reject",
  smtp_status: "skipped_flag_off",
  catch_all_risk: "medium",
  smtp_note: "Checked",
};

describe("Cross-Device Workspace Store, Auth Sessions, External Verifier & 30-Day Cache", () => {
  beforeEach(() => {
    clearMemoryWorkspaceStoresForTest();
    clearVerificationMemoryCacheForTest();
  });

  it("hashes and verifies passwords safely with random salts and scrypt", () => {
    const hashA = hashPassword("super-secret-123");
    const hashB = hashPassword("super-secret-123");
    expect(hashA).not.toBe(hashB);
    expect(verifyPassword("super-secret-123", hashA)).toBe(true);
    expect(verifyPassword("wrong-pass", hashA)).toBe(false);
  });

  it("issues AUTH_SESSION_COOKIE on signup/login and rejects duplicate signup or wrong password", async () => {
    const signupRes = await authSessionPost(
      new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          name: "Aarav Test",
          email: "aarav@example.com",
          password: "password123",
        }),
      })
    );
    expect(signupRes.status).toBe(200);
    const cookieHeader = signupRes.headers.get("set-cookie") || "";
    expect(cookieHeader).toContain("koda_auth_session=");

    const dupRes = await authSessionPost(
      new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          name: "Aarav Test",
          email: "aarav@example.com",
          password: "password123",
        }),
      })
    );
    expect(dupRes.status).toBe(409);

    const wrongLoginRes = await authSessionPost(
      new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: "aarav@example.com",
          password: "wrong-password",
        }),
      })
    );
    expect(wrongLoginRes.status).toBe(401);

    const okLoginRes = await authSessionPost(
      new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: "aarav@example.com",
          password: "password123",
        }),
      })
    );
    expect(okLoginRes.status).toBe(200);
    expect((await okLoginRes.json()).user.email).toBe("aarav@example.com");
  });

  it("DELETE /api/auth/session clears auth and OAuth cookies, and unauthenticated GET returns user null", async () => {
    const getRes = await authSessionGet();
    expect(getRes.status).toBe(200);
    expect((await getRes.json()).user).toBeNull();

    const delRes = await authSessionDelete();
    expect(delRes.status).toBe(200);
    const setCookies = delRes.headers.getSetCookie?.() ?? [
      delRes.headers.get("set-cookie") || "",
    ];
    const joined = setCookies.join("; ");
    expect(joined).toContain("koda_auth_session=");
    expect(joined).toContain("koda_gmail_token=");
    expect(joined).toContain("koda_outlook_token=");
  });

  it("denies unauthenticated /api/workspace calls (401) and persists deduplicated workspaces cleanly with session cookie", async () => {
    const unauthGet = await workspaceGet(new Request("http://localhost/api/workspace"));
    expect(unauthGet.status).toBe(401);
    const unauthPut = await workspacePut(
      new Request("http://localhost/api/workspace", {
        method: "PUT",
        body: JSON.stringify({}),
      })
    );
    expect(unauthPut.status).toBe(401);

    // Issue real HTTP-only session cookie via signup endpoint and reuse it cleanly
    const signupRes = await authSessionPost(
      new Request("http://localhost/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          name: "Workspace User",
          email: "aarav@example.com",
          password: "password123",
        }),
      })
    );
    const setCookie = signupRes.headers.get("set-cookie") || "";
    const sessionCookie = setCookie.split(";")[0] || "";
    expect(sessionCookie).toContain("koda_auth_session=");

    const snap: WorkspaceVaultSnapshot = {
      candidate: SAMPLE_CANDIDATES[0],
      cvEngineLabel: "Parsed CV",
      hasOnboarded: true,
      hasEvaluatedPipeline: true,
      outreachRecords: [
        {
          id: "rec_1",
          founder_id: "f_sarvam_vivek",
          startup_id: "sarvam-ai",
          founder_name: "Vivek Raghavan",
          startup_name: "Sarvam AI",
          startup_domain: "sarvam.ai",
          inferred_pattern: "{first}@sarvam.ai",
          stage: "Test Sent",
          provider: "smtp",
          angle: "company_need",
          subject: "Sub 1",
          body: "Body 1",
          fact_ids: [],
          linter_score: 90,
          safe_to_email: "aarav@gmail.com",
          messages: [],
        },
        {
          id: "rec_2",
          founder_id: "f_sarvam_vivek",
          startup_id: "sarvam-ai",
          founder_name: "Vivek Raghavan",
          startup_name: "Sarvam AI",
          startup_domain: "sarvam.ai",
          inferred_pattern: "{first}@sarvam.ai",
          stage: "Test Sent",
          provider: "smtp",
          angle: "company_need",
          subject: "Sub 2",
          body: "Body 2",
          fact_ids: [],
          linter_score: 90,
          safe_to_email: "aarav@gmail.com",
          messages: [],
        },
      ],
      campaigns: [],
      emailReports: {},
      savedDrafts: {},
      userTestEmail: "aarav@gmail.com",
      updatedAt: "2026-12-07T12:00:00.000Z",
    };

    const authedPutRes = await workspacePut(
      new Request("http://localhost/api/workspace", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          cookie: sessionCookie,
        },
        body: JSON.stringify(snap),
      })
    );
    expect(authedPutRes.status).toBe(200);

    const authedGetRes = await workspaceGet(
      new Request("http://localhost/api/workspace", {
        headers: { cookie: sessionCookie },
      })
    );
    expect(authedGetRes.status).toBe(200);
    const authedData = (await authedGetRes.json()) as { workspace: WorkspaceVaultSnapshot };
    expect(authedData.workspace.candidate.name).toBe(SAMPLE_CANDIDATES[0].name);
    expect(authedData.workspace.outreachRecords).toHaveLength(1);
    expect(authedData.workspace.outreachRecords[0]?.attempt_count).toBe(2);

    const loaded = await getUserWorkspace("aarav@example.com");
    expect(loaded.workspace?.outreachRecords).toHaveLength(1);
    await saveUserWorkspace("aarav@example.com", snap);
  });

  it("normalizes external provider verdicts and maps them to honest 6-dimension statuses", () => {
    expect(normalizeProviderVerdict("millionverifier", { result: "ok" }).verdict).toBe("verified");
    expect(normalizeProviderVerdict("zerobounce", { status: "catch-all" }).verdict).toBe("catch_all");
    expect(normalizeProviderVerdict("bounceban", { result: "deliverable" }).verdict).toBe("verified");
    expect(normalizeProviderVerdict("bounceban", { result: "undeliverable" }).verdict).toBe("invalid");
    expect(normalizeProviderVerdict("hunter", { data: { status: "accept_all" } }).verdict).toBe("catch_all");
    expect(normalizeProviderVerdict("smtp_worker", { verdict: "invalid" }).verdict).toBe("invalid");

    const verifiedStatus = resolveVerificationStatus({
      discoveryMethod: "stage_mx_pattern_prior",
      verification: BASE_CHECKS,
      isLiveChecked: true,
      providerVerdict: "verified",
    });
    expect(verifiedStatus).toBe("PROVIDER_VERIFIED");
    const verifiedDims = buildVerificationDimensions({
      domain: "sarvam.ai",
      discoveryMethod: "stage_mx_pattern_prior",
      verification: BASE_CHECKS,
      verificationStatus: verifiedStatus,
      isLiveChecked: true,
    });
    expect(verifiedDims.individual_mailbox_status).toBe("Provider verified");

    const catchAllStatus = resolveVerificationStatus({
      discoveryMethod: "stage_mx_pattern_prior",
      verification: BASE_CHECKS,
      isLiveChecked: true,
      providerVerdict: "catch_all",
    });
    expect(catchAllStatus).toBe("UNKNOWN");
    const catchAllDims = buildVerificationDimensions({
      domain: "sarvam.ai",
      discoveryMethod: "stage_mx_pattern_prior",
      verification: { ...BASE_CHECKS, catch_all_risk: "high" },
      verificationStatus: catchAllStatus,
      isLiveChecked: true,
    });
    expect(catchAllDims.individual_mailbox_status).toBe("Mailbox unconfirmed");
  });

  it("caches email verification reports for 30 days and expires cleanly after TTL", async () => {
    const match = rankFoundersForCandidate(
      SAMPLE_CANDIDATES[0],
      startupsRaw as Startup[],
      foundersRaw as Founder[]
    )[0];
    const baseline = buildBaselineEmailReport(match);
    const now = 1_700_000_000_000;

    await setCachedVerification(baseline, now, VERIFICATION_TTL_MS);

    const hit = await getCachedVerification(
      baseline.domain,
      baseline.record.email_address,
      now + 1000
    );
    expect(hit?.founder_id).toBe(baseline.founder_id);

    const expired = await getCachedVerification(
      baseline.domain,
      baseline.record.email_address,
      now + VERIFICATION_TTL_MS + 1000
    );
    expect(expired).toBeNull();
  });
});
