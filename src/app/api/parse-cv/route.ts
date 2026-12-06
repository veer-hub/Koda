import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import { parseCvTextDeterministic } from "@/lib/cv-parser";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let engine = "text-deterministic";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const fallbackText = String(formData.get("text") || "");

      if (file && file instanceof File) {
        if (file.size > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Uploaded CV file exceeds 5 MB limit." },
            { status: 400 }
          );
        }
        const lowerName = file.name.toLowerCase();
        if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await extractText(new Uint8Array(arrayBuffer), { mergePages: true });
          rawText = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
          engine = "unpdf-deterministic";
        } else if (
          file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
          lowerName.endsWith(".docx")
        ) {
          const arrayBuffer = await file.arrayBuffer();
          const docxRes = await mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) });
          rawText = docxRes.value || "";
          engine = "mammoth-docx-deterministic";
        } else {
          rawText = await file.text();
          engine = "text-deterministic";
        }
      }

      if (!rawText.trim() && fallbackText.trim()) {
        rawText = fallbackText;
      }
    } else {
      const body = await req.json();
      rawText = String(body?.text || "");
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        {
          error:
            "No readable text found in CV. Paste resume text or upload a text-based PDF/DOCX.",
        },
        { status: 400 }
      );
    }

    const profile = parseCvTextDeterministic(rawText);
    return NextResponse.json({ profile, engine });
  } catch (err) {
    console.error("CV parse error:", err);
    return NextResponse.json(
      { error: "Failed to parse CV cleanly. Try pasting raw resume text." },
      { status: 500 }
    );
  }
}
