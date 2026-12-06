import { hasHeaderInjection } from "@/lib/security";

export interface SafeSendInput {
  requestedTo?: string;
  userTestEmail: string;
  founderName: string;
  startupName: string;
  startupDomain: string;
  subject: string;
  body: string;
}

export interface SafeSendPayload {
  safeAssignmentMode: boolean;
  to: string;
  subject: string;
  body: string;
  blockedFounderDomain: boolean;
}

export function isSafeAssignmentMode(): boolean {
  return process.env.SAFE_ASSIGNMENT_MODE !== "false";
}

export function buildSafeTestPayload(input: SafeSendInput): SafeSendPayload {
  const safeMode = isSafeAssignmentMode();
  const cleanTestEmail = input.userTestEmail.trim();

  // GUARD crlf-header-guard (S08)
  if (
    hasHeaderInjection(cleanTestEmail) ||
    hasHeaderInjection(input.subject) ||
    hasHeaderInjection(input.founderName) ||
    hasHeaderInjection(input.startupName) ||
    hasHeaderInjection(input.startupDomain) ||
    (input.requestedTo && hasHeaderInjection(input.requestedTo))
  ) {
    throw new Error("Invalid newline or control character in email header fields.");
  }
  // END GUARD crlf-header-guard

  if (!cleanTestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTestEmail)) {
    throw new Error("A valid personal test email address is required for safe sending.");
  }

  const targetDomain = input.startupDomain.trim().toLowerCase();
  const recipientDomain = cleanTestEmail.split("@")[1]?.toLowerCase() || "";

  if (safeMode && targetDomain && recipientDomain === targetDomain) {
    throw new Error(
      `SAFE_ASSIGNMENT_MODE blocked send: test recipient cannot belong to founder domain (${targetDomain}).`
    );
  }

  const cleanSubject = input.subject.trim();
  const prefix = `[TEST SEND | Target: ${input.founderName} @ ${input.startupName}]`;
  const finalSubject = safeMode
    ? cleanSubject.startsWith("[TEST SEND")
      ? cleanSubject
      : `${prefix} ${cleanSubject}`
    : cleanSubject;

  const safetyBanner = safeMode
    ? `\n\n---\n[Koda Assignment Safety Guard] Safe Test Send routed strictly to ${cleanTestEmail}. Intended target founder (${input.founderName} @ ${input.startupName}) was NOT emailed.`
    : "";

  return {
    safeAssignmentMode: safeMode,
    to: safeMode ? cleanTestEmail : input.requestedTo?.trim() || cleanTestEmail,
    subject: finalSubject,
    body: `${input.body.trim()}${safetyBanner}`,
    blockedFounderDomain: safeMode,
  };
}

export function buildEmlDownloadContent(payload: SafeSendPayload, fromEmail = "candidate@koda.local"): string {
  const dateHeader = new Date().toUTCString();
  return [
    `From: ${fromEmail}`,
    `To: ${payload.to}`,
    `Subject: ${payload.subject}`,
    `Date: ${dateHeader}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=UTF-8`,
    ``,
    payload.body,
  ].join("\r\n");
}
