import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Quiz } from "@/models/Quiz";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.max(1, Number(searchParams.get("limit") ?? "10"));
    const skip = (page - 1) * limit;

    await connectToDatabase();

    const [quizzes, total] = await Promise.all([
      Quiz.find({ userId: user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Quiz.countDocuments({ userId: user._id }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        quizzes,
        total,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch quizzes";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch quizzes" }, { status: 500 });
  }
}
