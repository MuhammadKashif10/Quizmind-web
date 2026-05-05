import { NextRequest, NextResponse } from "next/server";

import cloudinary from "@/lib/cloudinary";
import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Upload } from "@/models/Upload";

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

export async function DELETE(request: NextRequest, context: { params: { uploadId: string } }) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const upload = await Upload.findOne({
      _id: context.params.uploadId,
      userId: user._id,
    });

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
          // Continue DB cleanup even if cloud deletion fails.
        }
      }
    }

    await Upload.deleteOne({ _id: upload._id });

    return NextResponse.json({
      success: true,
      data: { success: true },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete upload";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete upload" }, { status: 500 });
  }
}
