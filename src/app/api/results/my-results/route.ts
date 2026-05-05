import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Result } from "@/models/Result";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const results = await Result.find({ userId: user._id })
      .populate({ path: "quizId", select: "title" })
      .sort({ completedAt: -1 });

    return NextResponse.json({
      success: true,
      data: {
        results,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch results";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch results" }, { status: 500 });
  }
}
