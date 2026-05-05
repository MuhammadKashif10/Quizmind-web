import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Result } from "@/models/Result";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const [stats] = await Result.aggregate([
      { $match: { userId: user._id } },
      {
        $group: {
          _id: null,
          totalQuizzes: { $sum: 1 },
          averageScore: { $avg: "$score" },
          bestScore: { $max: "$score" },
          totalQuestionsAnswered: { $sum: "$totalQuestions" },
        },
      },
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalQuizzes: stats?.totalQuizzes ?? 0,
        averageScore: stats?.averageScore ?? 0,
        bestScore: stats?.bestScore ?? 0,
        currentStreak: user.streak ?? 0,
        totalQuestionsAnswered: stats?.totalQuestionsAnswered ?? 0,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch progress stats";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch progress stats" }, { status: 500 });
  }
}
