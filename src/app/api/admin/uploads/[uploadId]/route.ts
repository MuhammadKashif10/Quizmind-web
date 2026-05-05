import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import cloudinary from "@/lib/cloudinary";
import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Upload } from "@/models/Upload";

type RouteContext = {
  params: {
    uploadId: string;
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

    const { uploadId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(uploadId)) {
      return NextResponse.json({ success: false, message: "Invalid upload id" }, { status: 400 });
    }

    const upload = await Upload.findById(uploadId);
    if (!upload) {
      return NextResponse.json({ success: false, message: "Upload not found" }, { status: 404 });
    }

    if (upload.fileUrl) {
      const publicId = extractPublicId(upload.fileUrl);
      if (publicId) {
        const resourceType = upload.fileType === "pdf" ? "raw" : "image";
        try {
          await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        } catch {
          // Continue DB deletion if cloud deletion fails.
        }
      }
    }

    await Upload.deleteOne({ _id: upload._id });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete upload";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete upload" }, { status: 500 });
  }
}
