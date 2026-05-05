import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { Library } from "@/models/Library";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const page = Math.max(Number(searchParams.get("page") ?? 1), 1);
    const limit = Math.max(Number(searchParams.get("limit") ?? 10), 1);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { isPublic: true };
    if (category) filter.category = category;
    if (search) filter.$text = { $search: search };

    await connectToDatabase();

    const [documents, total] = await Promise.all([
      Library.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Library.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        documents,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Failed to fetch library documents" }, { status: 500 });
  }
}
