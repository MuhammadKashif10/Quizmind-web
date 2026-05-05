import * as pdfParse from "pdf-parse";
import { NextRequest, NextResponse } from "next/server";

import cloudinary from "@/lib/cloudinary";
import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Upload } from "@/models/Upload";

function getWordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "PDF file is required" }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { success: false, message: "Invalid file type. Only PDF files are allowed." },
        { status: 400 },
      );
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ success: false, message: "File too large. Maximum size is 10MB." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const parser = pdfParse as unknown as (buf: Buffer) => Promise<{ text?: string }>;
    const parsed = await parser(buffer);
    const extractedText = parsed.text?.trim() ?? "";
    const base64 = buffer.toString("base64");

    const uploadResult = await cloudinary.uploader.upload(`data:application/pdf;base64,${base64}`, {
      folder: "quizmind/pdfs",
      resource_type: "raw",
      format: "pdf",
      public_id: stripExtension(file.name),
    });

    const wordCount = getWordCount(extractedText);

    await connectToDatabase();
    const upload = await Upload.create({
      userId: user._id,
      fileName: file.name,
      fileType: "pdf",
      fileUrl: uploadResult.secure_url,
      extractedText,
      fileSize: file.size,
      wordCount,
    });

    return NextResponse.json({
      success: true,
      data: {
        uploadId: String(upload._id),
        fileName: upload.fileName,
        fileType: upload.fileType,
        fileUrl: upload.fileUrl,
        extractedText: upload.extractedText,
        wordCount: upload.wordCount,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to upload PDF";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to upload PDF" }, { status: 500 });
  }
}
