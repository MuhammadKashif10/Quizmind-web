import Tesseract from "tesseract.js";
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

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/jpg"]);

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: "Image file is required" }, { status: 400 });
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, message: "Invalid file type. Only JPEG, PNG, and JPG images are allowed." },
        { status: 400 },
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, message: "File too large. Maximum size is 5MB." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ocrResult = await Tesseract.recognize(buffer, "eng");
    const extractedText = ocrResult.data.text?.trim() ?? "";
    const base64 = buffer.toString("base64");
    const mimeType = file.type || "image/jpeg";

    const uploadResult = await cloudinary.uploader.upload(`data:${mimeType};base64,${base64}`, {
      folder: "quizmind/images",
      resource_type: "image",
      public_id: stripExtension(file.name),
    });

    const wordCount = getWordCount(extractedText);

    await connectToDatabase();
    const upload = await Upload.create({
      userId: user._id,
      fileName: file.name,
      fileType: "image",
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
    const message = error instanceof Error ? error.message : "Failed to upload image";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to upload image" }, { status: 500 });
  }
}
