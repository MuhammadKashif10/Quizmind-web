import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import cloudinary from "@/lib/cloudinary";
import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Library } from "@/models/Library";

type RouteContext = {
  params: {
    bookId: string;
  };
};

function extractPublicId(fileUrl: string): string | null {
  try {
    const url = new URL(fileUrl);
    const pathParts = url.pathname.split("/");
    const versionIndex = pathParts.findIndex((part) => /^v\d+$/.test(part));
    if (versionIndex === -1 || versionIndex + 1 >= pathParts.length) {
      return null;
    }

    const publicIdWithExt = pathParts.slice(versionIndex + 1).join("/");
    return publicIdWithExt.replace(/\.[^/.]+$/, "");
  } catch {
    return null;
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { bookId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(bookId)) {
      return NextResponse.json({ success: false, message: "Invalid book id" }, { status: 400 });
    }

    const book = await Library.findById(bookId);
    if (!book) {
      return NextResponse.json({ success: false, message: "Book not found" }, { status: 404 });
    }

    if (book.fileUrl && book.fileUrl !== "manual-entry") {
      const publicId = extractPublicId(book.fileUrl);
      if (publicId) {
        try {
          await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
        } catch {
          // Continue DB deletion if cloud deletion fails.
        }
      }
    }

    await Library.deleteOne({ _id: book._id });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete book";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete book" }, { status: 500 });
  }
}
