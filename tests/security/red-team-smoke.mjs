#!/usr/bin/env node
import assert from "node:assert/strict";

const BASE_URL = (process.env.APP_URL || "http://127.0.0.1:3099").replace(/\/$/, "");

async function check(name, fn) {
  await fn();
  console.log(`PASS ${name}`);
}

async function main() {
  await check("S01 /api/cron/sync-signals denies unauthenticated call", async () => {
    const res = await fetch(`${BASE_URL}/api/cron/sync-signals`);
    assert.ok(res.status === 401 || res.status === 503, `Expected 401/503, got ${res.status}`);
  });

  await check("S08 /api/outreach/send rejects CRLF in subject", async () => {
    const res = await fetch(`${BASE_URL}/api/outreach/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "simulator",
        userTestEmail: "smoke@test.invalid",
        founderName: "Test",
        startupName: "Acme",
        startupDomain: "acme.com",
        subject: "Hi\r\nBcc: evil@example.invalid",
        body: "Body",
      }),
    });
    assert.equal(res.status, 400);
  });

  await check("S08 /api/outreach/sync rejects malformed OData thread_id", async () => {
    const res = await fetch(`${BASE_URL}/api/outreach/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        records: [{ id: "r1", provider: "outlook", thread_id: "' or 1 eq 1 --", stage: "Test Sent" }],
      }),
    });
    assert.equal(res.status, 400);
  });

  await check("S08 /api/parse-cv rejects null byte and oversized payload cleanly", async () => {
    const res = await fetch(`${BASE_URL}/api/parse-cv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "A".repeat(120000) + "\u0000" }),
    });
    assert.equal(res.status, 400);
  });

  await check("S10 CSP & X-Content-Type-Options present and XSS markup rejected", async () => {
    const home = await fetch(`${BASE_URL}/`);
    assert.ok(home.headers.get("content-security-policy"), "Missing Content-Security-Policy");
    assert.equal(home.headers.get("x-content-type-options"), "nosniff");

    const xss = await fetch(`${BASE_URL}/api/sync-signals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "track_custom",
        name: "<img src=x onerror=alert(1)>",
        domain: "sarvam.ai",
        founderName: "Test",
      }),
    });
    assert.equal(xss.status, 400);
  });

  await check("S11 /api/verify-email blocks loopback & metadata destinations", async () => {
    for (const target of ["127.0.0.1:8099", "localhost", "169.254.169.254"]) {
      const res = await fetch(`${BASE_URL}/api/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          founderId: "f_smoke",
          founderName: "Probe",
          startupName: "Internal",
          domain: target,
        }),
      });
      assert.equal(res.status, 400, `Expected 400 for ${target}, got ${res.status}`);
    }
  });

  await check("S12 /api/oauth/status sets Cache-Control: no-store", async () => {
    const res = await fetch(`${BASE_URL}/api/oauth/status`);
    assert.ok((res.headers.get("cache-control") || "").includes("no-store"));
  });

  console.log("ALL LOCAL SECURITY SMOKE CHECKS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
