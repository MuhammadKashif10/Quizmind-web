import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Quiz } from "@/models/Quiz";
import { Result } from "@/models/Result";
import { User } from "@/models/User";

type ResultAnswer = {
  questionId?: number;
  userAnswer?: string;
  correctAnswer?: string;
  isCorrect?: boolean;
  timeTaken?: number;
};

type SaveResultBody = {
  quizId?: string;
  score?: number;
  totalQuestions?: number;
  correctAnswers?: number;
  wrongAnswers?: number;
  skipped?: number;
  timeTaken?: number;
  answers?: ResultAnswer[];
};

function getDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getYesterdayString(today: Date): string {
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return getDateString(yesterday);
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const body = (await request.json()) as SaveResultBody;

    const { quizId, score, totalQuestions, correctAnswers, wrongAnswers, skipped, timeTaken, answers } = body;
    if (
      !quizId ||
      !mongoose.Types.ObjectId.isValid(quizId) ||
      typeof score !== "number" ||
      typeof totalQuestions !== "number" ||
      typeof correctAnswers !== "number" ||
      typeof wrongAnswers !== "number" ||
      typeof skipped !== "number" ||
      typeof timeTaken !== "number" ||
      !Array.isArray(answers)
    ) {
      return NextResponse.json({ success: false, message: "Invalid request body" }, { status: 400 });
    }

    await connectToDatabase();

    const quiz = await Quiz.findById(quizId);
    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 });
    }

    const result = await Result.create({
      userId: user._id,
      quizId,
      score,
      totalQuestions,
      correctAnswers,
      wrongAnswers,
      skipped,
      timeTaken,
      answers,
    });

    const dbUser = await User.findById(user._id);
    if (!dbUser) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const today = new Date();
    const todayString = getDateString(today);
    const yesterdayString = getYesterdayString(today);

    let streak = 1;
    if (dbUser.lastActiveDate === todayString) {
      streak = dbUser.streak ?? 0;
    } else if (dbUser.lastActiveDate === yesterdayString) {
      streak = (dbUser.streak ?? 0) + 1;
    }

    dbUser.streak = streak;
    dbUser.lastActiveDate = todayString;
    dbUser.totalQuizzes = (dbUser.totalQuizzes ?? 0) + 1;
    await dbUser.save();

    return NextResponse.json({
      success: true,
      data: {
        resultId: String(result._id),
        streak: dbUser.streak,
        totalQuizzes: dbUser.totalQuizzes,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save result";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to save result" }, { status: 500 });
  }
}
