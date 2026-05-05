import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Quiz } from "@/models/Quiz";

export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.max(1, Number(searchParams.get("limit") ?? "20"));
    const difficulty = (searchParams.get("difficulty") ?? "").trim();
    const date = (searchParams.get("date") ?? "").trim();

    const filter: Record<string, unknown> = {};
    if (difficulty) {
      filter["config.difficulty"] = difficulty;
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
    const [quizzes, total] = await Promise.all([
      Quiz.find(filter)
        .populate({ path: "userId", select: "name email" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Quiz.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        quizzes,
        total,
        page,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch quizzes";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch quizzes" }, { status: 500 });
  }
}
