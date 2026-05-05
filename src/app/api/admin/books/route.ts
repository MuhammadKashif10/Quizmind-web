import * as pdfParse from "pdf-parse";
import { NextRequest, NextResponse } from "next/server";

import cloudinary from "@/lib/cloudinary";
import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Library } from "@/models/Library";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function parsePositiveInt(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const page = parsePositiveInt(searchParams.get("page"), DEFAULT_PAGE);
    const limit = Math.min(parsePositiveInt(searchParams.get("limit"), DEFAULT_LIMIT), MAX_LIMIT);
    const skip = (page - 1) * limit;

    const [books, total] = await Promise.all([
      Library.find(
        {},
        {
          title: 1,
          subject: 1,
          class: 1,
          board: 1,
          pageCount: 1,
          createdAt: 1,
          fileUrl: 1,
          description: 1,
        },
      )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Library.countDocuments({}),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        books,
        total,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch books";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch books" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminUser = await verifyAdmin(request);
    const formData = await request.formData();
    const title = formData.get("title");
    const subject = formData.get("subject");
    const classValue = formData.get("class");
    const boardValue = formData.get("board");
    const descriptionValue = formData.get("description");
    const file = formData.get("file");

    const normalizedTitle = typeof title === "string" ? title.trim() : "";
    const normalizedSubject = typeof subject === "string" ? subject.trim() : "";
    const normalizedBoard = typeof boardValue === "string" && boardValue.trim() ? boardValue.trim() : "Punjab Board";
    const normalizedDescription = typeof descriptionValue === "string" ? descriptionValue.trim() : "";
    const parsedClass = typeof classValue === "string" ? Number.parseInt(classValue, 10) : Number.NaN;

    if (!normalizedTitle || !normalizedSubject || !Number.isFinite(parsedClass) || !(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "Title, subject, class, and PDF file are required" },
        { status: 400 },
      );
    }

    if (![9, 10, 11, 12].includes(parsedClass)) {
      return NextResponse.json(
        { success: false, message: "Class must be one of 9, 10, 11, or 12" },
        { status: 400 },
      );
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { success: false, message: "Invalid file type. Only PDF files are allowed." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const parser = pdfParse as unknown as (buf: Buffer) => Promise<{ text?: string; numpages?: number }>;
    const parsed = await parser(buffer);
    const extractedText = parsed.text?.trim() ?? "";
    const pageCount = parsed.numpages ?? 0;
    const base64 = buffer.toString("base64");

    const uploadResult = await cloudinary.uploader.upload(`data:application/pdf;base64,${base64}`, {
      folder: "quizmind/books",
      resource_type: "raw",
      format: "pdf",
      public_id: stripExtension(file.name),
    });

    await connectToDatabase();
    const book = await Library.create({
      title: normalizedTitle,
      subject: normalizedSubject,
      class: parsedClass,
      board: normalizedBoard,
      category: "General Knowledge",
      description: normalizedDescription,
      fileUrl: uploadResult.secure_url,
      extractedText,
      pageCount,
      isPublic: true,
      uploadedBy: adminUser._id,
      createdAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      data: {
        bookId: String(book._id),
        title: book.title,
        subject: book.subject,
        class: book.class,
        fileUrl: book.fileUrl,
        pageCount: book.pageCount,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add book";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to add book" }, { status: 500 });
  }
}
