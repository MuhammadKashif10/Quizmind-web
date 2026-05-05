import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Quiz } from "@/models/Quiz";

type RouteContext = {
  params: {
    quizId: string;
  };
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await verifyAndGetUser(request);
    const { quizId } = context.params;

    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      return NextResponse.json({ success: false, message: "Invalid quiz id" }, { status: 400 });
    }

    await connectToDatabase();
    const quiz = await Quiz.findById(quizId);

    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 });
    }

    if (String(quiz.userId) !== String(user._id)) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      data: {
        quiz,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch quiz";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch quiz" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await verifyAndGetUser(request);
    const { quizId } = context.params;

    if (!mongoose.Types.ObjectId.isValid(quizId)) {
      return NextResponse.json({ success: false, message: "Invalid quiz id" }, { status: 400 });
    }

    await connectToDatabase();
    const quiz = await Quiz.findById(quizId);

    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 });
    }

    if (String(quiz.userId) !== String(user._id)) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    await Quiz.deleteOne({ _id: quiz._id });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete quiz";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete quiz" }, { status: 500 });
  }
}
