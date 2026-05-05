import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Upload } from "@/models/Upload";
import { Quiz } from "@/models/Quiz";
import { Result } from "@/models/Result";
import { User } from "@/models/User";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const [recentUploads, recentQuizzes, scoreStats, userData] = await Promise.all([
      Upload.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("fileName fileType wordCount createdAt"),
      Quiz.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("title questions difficulty createdAt"),
      Result.aggregate([
        { $match: { userId: user._id } },
        { $group: {
          _id: null,
          avgScore: { $avg: "$score" },
          total: { $sum: 1 },
        }},
      ]),
      User.findById(user._id).select("streak totalQuizzes"),
    ]);

    const totalUploads = await Upload.countDocuments({ userId: user._id });

    return NextResponse.json({
      success: true,
      data: {
        stats: {
          totalQuizzes: userData?.totalQuizzes ?? 0,
          totalUploads,
          averageScore: Math.round(scoreStats[0]?.avgScore ?? 0),
          currentStreak: userData?.streak ?? 0,
        },
        recentUploads: recentUploads.map((u) => ({
          uploadId: u._id.toString(),
          fileName: u.fileName,
          fileType: u.fileType,
          wordCount: u.wordCount ?? 0,
          createdAt: u.createdAt,
        })),
        recentQuizzes: recentQuizzes.map((q) => ({
          quizId: q._id.toString(),
          title: q.title,
          questionsCount: q.questions?.length ?? 0,
          difficulty: q.questions?.[0]?.difficulty ?? "medium",
          createdAt: q.createdAt,
        })),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch dashboard stats";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
