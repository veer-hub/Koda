import { NextResponse } from "next/server";
import { readOAuthToken, refreshAccessTokenIfNeeded } from "@/lib/oauth-session";
import { buildSafeTestPayload } from "@/lib/safe-send";
import { hasHeaderInjection, PRIVATE_NO_STORE_HEADERS } from "@/lib/security";
import type { OAuthProvider } from "@/types/domain";

const ALLOWED_PROVIDERS = new Set<OAuthProvider>(["simulator", "gmail", "outlook"]);

function encodeMimeBase64Url(params: { to: string; subject: string; body: string }): string {
  const mime = [
    `To: ${params.to}`,
    `Subject: ${params.subject}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `MIME-Version: 1.0`,
    ``,
    params.body,
  ].join("\r\n");

  return Buffer.from(mime, "utf8").toString("base64url");
}

export async function POST(req: Request) {
  try {
    const reqBody = await req.json();
    const rawProvider = String(reqBody?.provider || "simulator");
    if (!ALLOWED_PROVIDERS.has(rawProvider as OAuthProvider)) {
      return NextResponse.json(
        { error: "Unsupported outreach provider." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    const provider = rawProvider as OAuthProvider;
    const founderName = String(reqBody?.founderName || "");
    const startupName = String(reqBody?.startupName || "");
    const startupDomain = String(reqBody?.startupDomain || "");
    const subject = String(reqBody?.subject || "");
    const body = String(reqBody?.body || "");
    const requestedTestEmail = String(reqBody?.userTestEmail || "");

    // GUARD crlf-header-guard (S08)
    if (
      hasHeaderInjection(subject) ||
      hasHeaderInjection(founderName) ||
      hasHeaderInjection(startupName) ||
      hasHeaderInjection(startupDomain) ||
      hasHeaderInjection(requestedTestEmail)
    ) {
      return NextResponse.json(
        { error: "Control characters or header line breaks are not allowed." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (subject.length > 200 || body.length > 10_000) {
      return NextResponse.json(
        { error: "Subject or body exceeds maximum permitted length." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    // END GUARD crlf-header-guard

    if (provider === "gmail") {
      const stored = await readOAuthToken("gmail");
      if (!stored) {
        return NextResponse.json(
          { error: "Gmail is not connected. Use Safe Test Mailbox or connect Gmail first." },
          { status: 401 }
        );
      }
      const token = await refreshAccessTokenIfNeeded(stored);
      const safe = buildSafeTestPayload({
        userTestEmail: token.email,
        founderName,
        startupName,
        startupDomain,
        subject,
        body,
      });

      const raw = encodeMimeBase64Url({
        to: safe.to,
        subject: safe.subject,
        body: safe.body,
      });

      const sendRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
      });

      if (!sendRes.ok) {
        const errText = await sendRes.text();
        return NextResponse.json(
          { error: `Gmail API send failed: ${errText.slice(0, 200)}` },
          { status: 502 }
        );
      }

      const sent = (await sendRes.json()) as { id: string; threadId: string };
      return NextResponse.json(
        {
          provider: "gmail",
          safeTo: safe.to,
          subject: safe.subject,
          body: safe.body,
          messageId: sent.id,
          threadId: sent.threadId,
          sentAt: new Date().toISOString(),
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    if (provider === "outlook") {
      const stored = await readOAuthToken("outlook");
      if (!stored) {
        return NextResponse.json(
          { error: "Outlook is not connected. Use Safe Test Mailbox or connect Outlook first." },
          { status: 401 }
        );
      }
      const token = await refreshAccessTokenIfNeeded(stored);
      const safe = buildSafeTestPayload({
        userTestEmail: token.email,
        founderName,
        startupName,
        startupDomain,
        subject,
        body,
      });

      const draftRes = await fetch("https://graph.microsoft.com/v1.0/me/messages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject: safe.subject,
          body: { contentType: "Text", content: safe.body },
          toRecipients: [{ emailAddress: { address: safe.to } }],
        }),
      });

      if (!draftRes.ok) {
        const errText = await draftRes.text();
        return NextResponse.json(
          { error: `Outlook draft creation failed: ${errText.slice(0, 200)}` },
          { status: 502 }
        );
      }

      const draft = (await draftRes.json()) as { id: string; conversationId: string };

      const sendRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(draft.id)}/send`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token.access_token}` },
        }
      );

      if (!sendRes.ok) {
        const errText = await sendRes.text();
        return NextResponse.json(
          { error: `Outlook send failed: ${errText.slice(0, 200)}` },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          provider: "outlook",
          safeTo: safe.to,
          subject: safe.subject,
          body: safe.body,
          messageId: draft.id,
          threadId: draft.conversationId,
          sentAt: new Date().toISOString(),
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const safe = buildSafeTestPayload({
      userTestEmail: requestedTestEmail || "candidate.test@example.com",
      founderName,
      startupName,
      startupDomain,
      subject,
      body,
    });

    return NextResponse.json(
      {
        provider: "simulator",
        safeTo: safe.to,
        subject: safe.subject,
        body: safe.body,
        messageId: `sim_msg_${Date.now()}`,
        threadId: `sim_thr_${Date.now()}`,
        sentAt: new Date().toISOString(),
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Safe send failed.";
    return NextResponse.json(
      { error: message },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
