import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Upload } from "@/models/Upload";

type UploadTextBody = {
  text?: string;
  title?: string;
};

function getWordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const { text, title } = (await request.json()) as UploadTextBody;

    if (!text || typeof text !== "string") {
      return NextResponse.json({ success: false, message: "Text is required" }, { status: 400 });
    }

    const normalizedText = text.trim();
    if (normalizedText.length < 50) {
      return NextResponse.json({ success: false, message: "Text must be at least 50 characters" }, { status: 400 });
    }

    const wordCount = getWordCount(normalizedText);

    await connectToDatabase();
    const upload = await Upload.create({
      userId: user._id,
      fileName: title?.trim() || "Pasted Text",
      fileType: "text",
      fileUrl: "",
      extractedText: normalizedText,
      fileSize: normalizedText.length,
      wordCount,
    });

    return NextResponse.json({
      success: true,
      data: {
        uploadId: String(upload._id),
        fileName: upload.fileName,
        fileType: upload.fileType,
        extractedText: upload.extractedText,
        wordCount: upload.wordCount,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save text content";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to save text content" }, { status: 500 });
  }
}
