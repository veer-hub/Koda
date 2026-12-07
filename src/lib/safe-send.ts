import { hasHeaderInjection } from "@/lib/security";

export interface SafeSendInput {
  requestedTo?: string;
  userTestEmail: string;
  expectedCandidateEmail?: string;
  knownFounderDomains?: string[];
  intendedFounderEmail?: string;
  founderName: string;
  startupName: string;
  startupDomain: string;
  subject: string;
  body: string;
}

export interface SafeSendPayload {
  safeAssignmentMode: boolean;
  isTestSend: boolean;
  deliveryMode: "test_send" | "actual_send";
  founderContacted: boolean;
  to: string;
  subject: string;
  body: string;
  blockedFounderDomain: boolean;
  intendedFounderTarget: {
    name: string;
    startupName: string;
    startupDomain: string;
    email?: string;
  };
}

export function isSafeAssignmentMode(): boolean {
  return process.env.SAFE_ASSIGNMENT_MODE !== "false";
}

function isSingleValidEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /[,;\s]/.test(trimmed)) return false;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(trimmed);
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
    (input.requestedTo && hasHeaderInjection(input.requestedTo)) ||
    (input.expectedCandidateEmail && hasHeaderInjection(input.expectedCandidateEmail)) ||
    (input.intendedFounderEmail && hasHeaderInjection(input.intendedFounderEmail))
  ) {
    throw new Error("Invalid newline or control character in email header fields.");
  }
  // END GUARD crlf-header-guard

  if (!isSingleValidEmail(cleanTestEmail)) {
    throw new Error("A single valid personal test email address is required for safe sending.");
  }

  const targetDomain = input.startupDomain.trim().toLowerCase().replace(/^www\./, "");
  const recipientDomain = cleanTestEmail.split("@")[1]?.toLowerCase() || "";

  const blockedDomainSet = new Set<string>(
    [targetDomain, ...(input.knownFounderDomains ?? [])]
      .map((d) => d.trim().toLowerCase().replace(/^www\./, ""))
      .filter(Boolean)
  );

  if (safeMode && blockedDomainSet.has(recipientDomain)) {
    throw new Error(
      `SAFE_ASSIGNMENT_MODE blocked send: test recipient cannot belong to founder or startup domain (${recipientDomain}).`
    );
  }

  if (
    safeMode &&
    input.intendedFounderEmail &&
    cleanTestEmail.toLowerCase() === input.intendedFounderEmail.trim().toLowerCase()
  ) {
    throw new Error(
      "SAFE_ASSIGNMENT_MODE blocked send: cannot deliver directly to intended founder address."
    );
  }

  if (
    safeMode &&
    input.expectedCandidateEmail &&
    isSingleValidEmail(input.expectedCandidateEmail) &&
    cleanTestEmail.toLowerCase() !== input.expectedCandidateEmail.trim().toLowerCase()
  ) {
    throw new Error(
      `SAFE_ASSIGNMENT_MODE blocked send: test emails must go exclusively to your confirmed candidate inbox (${input.expectedCandidateEmail.trim()}).`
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
    isTestSend: safeMode,
    deliveryMode: safeMode ? "test_send" : "actual_send",
    founderContacted: !safeMode,
    to: safeMode ? cleanTestEmail : input.requestedTo?.trim() || cleanTestEmail,
    subject: finalSubject,
    body: `${input.body.trim()}${safetyBanner}`,
    blockedFounderDomain: safeMode,
    intendedFounderTarget: {
      name: input.founderName,
      startupName: input.startupName,
      startupDomain: targetDomain,
      email: input.intendedFounderEmail,
    },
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
