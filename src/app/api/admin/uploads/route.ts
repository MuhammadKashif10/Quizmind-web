import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Upload } from "@/models/Upload";

export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.max(1, Number(searchParams.get("limit") ?? "20"));
    const fileType = (searchParams.get("fileType") ?? "").trim();
    const date = (searchParams.get("date") ?? "").trim();

    const filter: Record<string, unknown> = {};
    if (fileType) {
      filter.fileType = fileType;
    }
    if (date) {
      const day = new Date(date);
      if (!Number.isNaN(day.getTime())) {
        const nextDay = new Date(day);
        nextDay.setDate(nextDay.getDate() + 1);
        filter.createdAt = { $gte: day, $lt: nextDay };
      }
    }

    const skip = (page - 1) * limit;
    const [uploads, total] = await Promise.all([
      Upload.find(filter)
        .populate({ path: "userId", select: "name email" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Upload.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        uploads,
        total,
        page,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch uploads";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch uploads" }, { status: 500 });
  }
}
