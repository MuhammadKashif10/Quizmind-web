import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Result } from "@/models/Result";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    await connectToDatabase();

    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - 6);

    const dailyStats = await Result.aggregate([
      {
        $match: {
          userId: user._id,
          completedAt: { $gte: startDate },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$completedAt" },
            month: { $month: "$completedAt" },
            day: { $dayOfMonth: "$completedAt" },
          },
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1, "_id.day": 1 } },
    ]);

    const dailyMap = new Map<string, { count: number; avgScore: number }>();
    for (const item of dailyStats) {
      const key = `${item._id.year}-${String(item._id.month).padStart(2, "0")}-${String(item._id.day).padStart(2, "0")}`;
      dailyMap.set(key, {
        count: item.count,
        avgScore: item.avgScore,
      });
    }

    const daily = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(startDate);
      date.setUTCDate(startDate.getUTCDate() + index);
      const key = date.toISOString().slice(0, 10);
      const stat = dailyMap.get(key);

      return {
        day: DAY_LABELS[date.getUTCDay()],
        count: stat?.count ?? 0,
        avgScore: stat?.avgScore ?? 0,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        daily,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch weekly progress";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch weekly progress" }, { status: 500 });
  }
}
