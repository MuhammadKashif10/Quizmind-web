import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Library } from "@/models/Library";
import { Quiz } from "@/models/Quiz";
import { Upload } from "@/models/Upload";
import { User } from "@/models/User";

function getStartOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function getStartOfYesterday(startOfToday: Date): Date {
  const start = new Date(startOfToday);
  start.setDate(start.getDate() - 1);
  return start;
}

function calculateTrend(today: number, yesterday: number): number {
  if (yesterday === 0) {
    return today === 0 ? 0 : 100;
  }
  return Number((((today - yesterday) / yesterday) * 100).toFixed(2));
}

export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const startOfToday = getStartOfToday();
    const startOfYesterday = getStartOfYesterday(startOfToday);

    const [
      totalUsers,
      newUsersToday,
      newUsersYesterday,
      totalQuizzes,
      quizzesToday,
      quizzesYesterday,
      totalUploads,
      totalBooks,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: startOfToday } }),
      User.countDocuments({ createdAt: { $gte: startOfYesterday, $lt: startOfToday } }),
      Quiz.countDocuments(),
      Quiz.countDocuments({ createdAt: { $gte: startOfToday } }),
      Quiz.countDocuments({ createdAt: { $gte: startOfYesterday, $lt: startOfToday } }),
      Upload.countDocuments(),
      Library.countDocuments(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalUsers,
        newUsersToday,
        totalQuizzes,
        quizzesToday,
        totalUploads,
        totalBooks,
        trends: {
          newUsersToday: calculateTrend(newUsersToday, newUsersYesterday),
          quizzesToday: calculateTrend(quizzesToday, quizzesYesterday),
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch admin stats";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch admin stats" }, { status: 500 });
  }
}
