import { NextResponse } from "next/server";
import { GMAIL_COOKIE, OUTLOOK_COOKIE, readOAuthToken } from "@/lib/oauth-session";
import { isSafeAssignmentMode } from "@/lib/safe-send";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";

export async function GET() {
  const gmailToken = await readOAuthToken("gmail");
  const outlookToken = await readOAuthToken("outlook");

  // GUARD private-cache-headers (S12)
  return NextResponse.json(
    {
      safeAssignmentMode: isSafeAssignmentMode(),
      llmConfigured: Boolean(
        process.env.GROQ_API_KEY?.trim() ||
          process.env.OPENROUTER_API_KEY?.trim() ||
          process.env.OLLAMA_BASE_URL?.trim()
      ),
      gmail: {
        configured: Boolean(
          process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
        ),
        connected: Boolean(gmailToken),
        email: gmailToken?.email ?? null,
      },
      outlook: {
        configured: Boolean(
          process.env.MICROSOFT_CLIENT_ID?.trim() && process.env.MICROSOFT_CLIENT_SECRET?.trim()
        ),
        connected: Boolean(outlookToken),
        email: outlookToken?.email ?? null,
      },
    },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
  // END GUARD private-cache-headers
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const provider = searchParams.get("provider");
  const res = NextResponse.json(
    { disconnected: provider || "all" },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );

  if (!provider || provider === "gmail") {
    res.cookies.delete(GMAIL_COOKIE);
  }
  if (!provider || provider === "outlook") {
    res.cookies.delete(OUTLOOK_COOKIE);
  }
  return res;
}
