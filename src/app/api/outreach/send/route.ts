import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import startupsRaw from "@/data/startups.json";
import { readOAuthToken, refreshAccessTokenIfNeeded } from "@/lib/oauth-session";
import { buildSafeTestPayload, isSafeAssignmentMode } from "@/lib/safe-send";
import { hasHeaderInjection, PRIVATE_NO_STORE_HEADERS } from "@/lib/security";
import type { OAuthProvider, Startup } from "@/types/domain";

const ALLOWED_PROVIDERS = new Set<OAuthProvider>(["simulator", "gmail", "outlook", "smtp", "resend"]);
const KNOWN_STARTUP_DOMAINS = (startupsRaw as Startup[]).map((s) => s.domain.toLowerCase());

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

    if (isSafeAssignmentMode()) {
      if (
        reqBody?.batch === true ||
        Array.isArray(reqBody?.recipients) ||
        Array.isArray(reqBody?.founderIds)
      ) {
        return NextResponse.json(
          {
            error:
              "SAFE_ASSIGNMENT_MODE blocks batch and multi-recipient sending. Only single test sends to your own inbox are permitted.",
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      if (reqBody?.sendToFounder === true) {
        return NextResponse.json(
          {
            error:
              "SAFE_ASSIGNMENT_MODE blocks direct sending to founders. Only candidate test inbox delivery is allowed.",
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      if (reqBody?.requestedTo && !reqBody?.userTestEmail) {
        return NextResponse.json(
          {
            error:
              "SAFE_ASSIGNMENT_MODE blocked direct recipient targeting. Provide your own confirmed candidate test email.",
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    const founderName = String(reqBody?.founderName || "");
    const startupName = String(reqBody?.startupName || "");
    const startupDomain = String(reqBody?.startupDomain || "");
    const subject = String(reqBody?.subject || "");
    const body = String(reqBody?.body || "");
    const requestedTestEmail = String(reqBody?.userTestEmail || "");
    const expectedCandidateEmail = reqBody?.expectedCandidateEmail
      ? String(reqBody.expectedCandidateEmail)
      : undefined;
    const intendedFounderEmail = reqBody?.intendedFounderEmail
      ? String(reqBody.intendedFounderEmail)
      : undefined;

    // GUARD crlf-header-guard (S08)
    if (
      hasHeaderInjection(subject) ||
      hasHeaderInjection(founderName) ||
      hasHeaderInjection(startupName) ||
      hasHeaderInjection(startupDomain) ||
      hasHeaderInjection(requestedTestEmail) ||
      (expectedCandidateEmail && hasHeaderInjection(expectedCandidateEmail)) ||
      (intendedFounderEmail && hasHeaderInjection(intendedFounderEmail))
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
        expectedCandidateEmail: token.email,
        knownFounderDomains: KNOWN_STARTUP_DOMAINS,
        intendedFounderEmail,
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
          realEmailSent: true,
          isTestSend: safe.isTestSend,
          deliveryMode: safe.deliveryMode,
          founderContacted: safe.founderContacted,
          intendedFounderTarget: safe.intendedFounderTarget,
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
        expectedCandidateEmail: token.email,
        knownFounderDomains: KNOWN_STARTUP_DOMAINS,
        intendedFounderEmail,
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
          realEmailSent: true,
          isTestSend: safe.isTestSend,
          deliveryMode: safe.deliveryMode,
          founderContacted: safe.founderContacted,
          intendedFounderTarget: safe.intendedFounderTarget,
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

    if (provider === "smtp") {
      const smtpUser = process.env.SMTP_USER?.trim();
      const smtpPass = process.env.SMTP_PASS?.trim();
      if (!smtpUser || !smtpPass) {
        return NextResponse.json(
          {
            error:
              "SMTP relay is not configured. Configure a transactional SMTP relay (e.g., Brevo SMTP_USER/SMTP_PASS) in .env.local, connect Gmail OAuth, or use 'Open in Mail App'.",
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const safe = buildSafeTestPayload({
        userTestEmail: requestedTestEmail,
        expectedCandidateEmail,
        knownFounderDomains: KNOWN_STARTUP_DOMAINS,
        intendedFounderEmail,
        founderName,
        startupName,
        startupDomain,
        subject,
        body,
      });

      const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
      const port = Number(process.env.SMTP_PORT || 465);
      const from = process.env.SMTP_FROM?.trim() || smtpUser;

      try {
        const transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        const info = await transporter.sendMail({
          from,
          to: safe.to,
          subject: safe.subject,
          text: safe.body,
        });

        return NextResponse.json(
          {
            provider: "smtp",
            realEmailSent: true,
            isTestSend: safe.isTestSend,
            deliveryMode: safe.deliveryMode,
            founderContacted: safe.founderContacted,
            intendedFounderTarget: safe.intendedFounderTarget,
            safeTo: safe.to,
            subject: safe.subject,
            body: safe.body,
            messageId: info.messageId || `smtp_${Date.now()}`,
            threadId: `smtp_thr_${Date.now()}`,
            sentAt: new Date().toISOString(),
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      } catch (smtpErr) {
        const errMsg = smtpErr instanceof Error ? smtpErr.message : "SMTP delivery failed.";
        return NextResponse.json(
          { error: `SMTP delivery failed: ${errMsg.slice(0, 220)}` },
          { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }

    if (provider === "resend") {
      const resendKey = process.env.RESEND_API_KEY?.trim();
      if (!resendKey) {
        return NextResponse.json(
          {
            error:
              "Resend API is not configured. Add RESEND_API_KEY in .env.local and restart the dev server, or use 'Open in Mail App'.",
          },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const safe = buildSafeTestPayload({
        userTestEmail: requestedTestEmail,
        expectedCandidateEmail,
        knownFounderDomains: KNOWN_STARTUP_DOMAINS,
        intendedFounderEmail,
        founderName,
        startupName,
        startupDomain,
        subject,
        body,
      });

      const from = process.env.RESEND_FROM_EMAIL?.trim() || "Koda Safe Test <onboarding@resend.dev>";
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [safe.to],
          subject: safe.subject,
          text: safe.body,
        }),
      });

      if (!resendRes.ok) {
        const errText = await resendRes.text();
        return NextResponse.json(
          { error: `Resend API send failed: ${errText.slice(0, 220)}` },
          { status: 502, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const sent = (await resendRes.json()) as { id?: string };
      return NextResponse.json(
        {
          provider: "resend",
          realEmailSent: true,
          isTestSend: safe.isTestSend,
          deliveryMode: safe.deliveryMode,
          founderContacted: safe.founderContacted,
          intendedFounderTarget: safe.intendedFounderTarget,
          safeTo: safe.to,
          subject: safe.subject,
          body: safe.body,
          messageId: sent.id || `resend_${Date.now()}`,
          threadId: `resend_thr_${Date.now()}`,
          sentAt: new Date().toISOString(),
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const safe = buildSafeTestPayload({
      userTestEmail: requestedTestEmail,
      expectedCandidateEmail,
      knownFounderDomains: KNOWN_STARTUP_DOMAINS,
      intendedFounderEmail,
      founderName,
      startupName,
      startupDomain,
      subject,
      body,
    });

    return NextResponse.json(
      {
        provider: "simulator",
        realEmailSent: false,
        isTestSend: safe.isTestSend,
        deliveryMode: safe.deliveryMode,
        founderContacted: safe.founderContacted,
        intendedFounderTarget: safe.intendedFounderTarget,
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
