import { NextResponse } from "next/server";
import { readOAuthToken, refreshAccessTokenIfNeeded } from "@/lib/oauth-session";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";
import type { OutreachRecord, OutreachStage } from "@/types/domain";

interface SyncRequestItem {
  id: string;
  provider: "simulator" | "gmail" | "outlook";
  thread_id?: string;
  message_id?: string;
  stage: OutreachStage;
}

const SAFE_THREAD_ID_RE = /^[A-Za-z0-9_=+-]{1,200}$/;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawRecords = body?.records;

    // GUARD odata-thread-id-guard (S08)
    if (!Array.isArray(rawRecords) || rawRecords.length > 50) {
      return NextResponse.json(
        { error: "records must be an array of at most 50 items." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const records = rawRecords as SyncRequestItem[];
    for (const rec of records) {
      if (rec?.thread_id !== undefined && !SAFE_THREAD_ID_RE.test(String(rec.thread_id))) {
        return NextResponse.json(
          { error: "Invalid thread_id format." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
    }
    // END GUARD odata-thread-id-guard

    const gmailStored = await readOAuthToken("gmail");
    const outlookStored = await readOAuthToken("outlook");
    const gmailToken = gmailStored ? await refreshAccessTokenIfNeeded(gmailStored) : null;
    const outlookToken = outlookStored ? await refreshAccessTokenIfNeeded(outlookStored) : null;

    const updates: Array<{
      id: string;
      stage: OutreachStage;
      snippet?: string;
      syncedAt: string;
    }> = [];

    for (const rec of records) {
      if (rec.provider === "gmail" && gmailToken && rec.thread_id) {
        const res = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(
            rec.thread_id
          )}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
          { headers: { Authorization: `Bearer ${gmailToken.access_token}` } }
        );
        if (res.ok) {
          const thread = (await res.json()) as {
            messages?: Array<{
              id: string;
              snippet?: string;
              payload?: { headers?: Array<{ name: string; value: string }> };
            }>;
          };
          const msgs = thread.messages || [];
          const hasBounce = msgs.some((m) => {
            const from =
              m.payload?.headers?.find((h) => h.name.toLowerCase() === "from")?.value || "";
            return /mailer-daemon|postmaster/i.test(from);
          });
          const hasReply = msgs.length > 1 && msgs.some((m) => m.id !== rec.message_id);

          updates.push({
            id: rec.id,
            stage: hasBounce ? "Bounced" : hasReply ? "Replied" : rec.stage,
            snippet: msgs[msgs.length - 1]?.snippet,
            syncedAt: new Date().toISOString(),
          });
        }
      } else if (rec.provider === "outlook" && outlookToken && rec.thread_id) {
        const filter = encodeURIComponent(`conversationId eq '${rec.thread_id}'`);
        const res = await fetch(
          `https://graph.microsoft.com/v1.0/me/messages?$filter=${filter}&$select=id,from,receivedDateTime,subject,bodyPreview`,
          { headers: { Authorization: `Bearer ${outlookToken.access_token}` } }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            value?: Array<{
              id: string;
              bodyPreview?: string;
              from?: { emailAddress?: { address?: string } };
            }>;
          };
          const msgs = data.value || [];
          const hasBounce = msgs.some((m) =>
            /mailer-daemon|postmaster/i.test(m.from?.emailAddress?.address || "")
          );
          const hasReply = msgs.length > 1 && msgs.some((m) => m.id !== rec.message_id);

          updates.push({
            id: rec.id,
            stage: hasBounce ? "Bounced" : hasReply ? "Replied" : rec.stage,
            snippet: msgs[msgs.length - 1]?.bodyPreview,
            syncedAt: new Date().toISOString(),
          });
        }
      }
    }

    return NextResponse.json(
      {
        syncedCount: updates.length,
        updates,
        timestamp: new Date().toISOString(),
      } as {
        syncedCount: number;
        updates: Array<{ id: string; stage: OutreachRecord["stage"]; snippet?: string; syncedAt: string }>;
        timestamp: string;
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("Inbox sync error:", err);
    return NextResponse.json(
      { error: "Failed to sync replies." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
