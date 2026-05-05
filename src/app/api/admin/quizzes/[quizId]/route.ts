import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Quiz } from "@/models/Quiz";
import { Result } from "@/models/Result";

type RouteContext = {
  params: {
    quizId: string;
  };
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { quizId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      return NextResponse.json({ success: false, message: "Invalid quiz id" }, { status: 400 });
    }

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 });
    }

    await Promise.all([Result.deleteMany({ quizId: quiz._id }), Quiz.deleteOne({ _id: quiz._id })]);

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete quiz";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete quiz" }, { status: 500 });
  }
}
