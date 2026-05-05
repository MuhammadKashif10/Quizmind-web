import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Upload } from "@/models/Upload";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const uploads = await Upload.find({ userId: user._id }).select("-extractedText").sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      data: { uploads },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch uploads";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch uploads" }, { status: 500 });
  }
}
