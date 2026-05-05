import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Result } from "@/models/Result";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const categories = await Result.aggregate([
      { $match: { userId: user._id } },
      {
        $lookup: {
          from: "quizzes",
          localField: "quizId",
          foreignField: "_id",
          as: "quiz",
        },
      },
      { $unwind: "$quiz" },
      {
        $group: {
          _id: "$quiz.sourceType",
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
        },
      },
      { $project: { _id: 0, category: "$_id", count: 1, avgScore: 1 } },
      { $sort: { count: -1 } },
    ]);

    return NextResponse.json({
      success: true,
      data: {
        categories,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch category progress";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch category progress" }, { status: 500 });
  }
}
