import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import { parseCvTextDeterministic } from "@/lib/cv-parser";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/security";

export const runtime = "nodejs";

const MAX_CV_TEXT_CHARS = 100_000;
const ALLOWED_CV_EXT_RE = /\.(?:pdf|docx|txt)$/i;

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let engine = "text-structured";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const fallbackText = String(formData.get("text") || "");

      if (file && file instanceof File) {
        // GUARD parse-cv-bounds (S08)
        if (!ALLOWED_CV_EXT_RE.test(file.name.toLowerCase())) {
          return NextResponse.json(
            { error: "Unsupported file type. Upload a PDF, DOCX, or TXT file." },
            { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        // END GUARD parse-cv-bounds
        if (file.size > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Uploaded CV file exceeds 5 MB limit." },
            { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        const lowerName = file.name.toLowerCase();
        if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await extractText(new Uint8Array(arrayBuffer), { mergePages: false });
          rawText = Array.isArray(result.text) ? result.text.join("\n\n") : String(result.text || "");
          engine = "unpdf-structured";
        } else if (
          file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
          lowerName.endsWith(".docx")
        ) {
          const arrayBuffer = await file.arrayBuffer();
          const docxRes = await mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) });
          rawText = docxRes.value || "";
          engine = "mammoth-docx-structured";
        } else {
          rawText = await file.text();
          engine = "text-structured";
        }
      }

      if (!rawText.trim() && fallbackText.trim()) {
        rawText = fallbackText;
      }
    } else {
      const body = await req.json();
      rawText = String(body?.text || "");
    }

    // GUARD parse-cv-bounds (S08)
    if (rawText.includes("\u0000")) {
      return NextResponse.json(
        { error: "Invalid null byte detected in CV text." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    if (rawText.length > MAX_CV_TEXT_CHARS) {
      return NextResponse.json(
        { error: `CV text exceeds maximum length (${MAX_CV_TEXT_CHARS} characters).` },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }
    // END GUARD parse-cv-bounds

    if (!rawText.trim()) {
      return NextResponse.json(
        {
          error:
            "No readable text found in CV. Paste resume text or upload a text-based PDF/DOCX.",
        },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const profile = parseCvTextDeterministic(rawText);
    return NextResponse.json({ profile, engine }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err) {
    console.error("CV parse error:", err);
    return NextResponse.json(
      { error: "Failed to parse CV cleanly. Try pasting raw resume text." },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
