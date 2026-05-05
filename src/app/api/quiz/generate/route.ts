import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { summarizeContent } from "@/lib/gemini";
import { generateQuizQuestions } from "@/lib/groq";
import { verifyAndGetUser } from "@/middleware/auth";
import { Library } from "@/models/Library";
import { Quiz } from "@/models/Quiz";
import { Upload } from "@/models/Upload";
import type { QuizQuestion } from "@/types";

type GenerateQuizBody = {
  uploadId?: string;
  sourceType?: "upload" | "library";
  numQuestions?: number | string;
  types?: Array<QuizQuestion["type"]>;
  difficulty?: string;
  timePerQuestion?: number;
};

function buildQuizTitle(sourceType: "upload" | "library", sourceTitle: string): string {
  return `${sourceType === "library" ? "Library" : "Upload"} Quiz - ${sourceTitle}`.slice(0, 120);
}

function isValidConfig(body: GenerateQuizBody): body is Required<Omit<GenerateQuizBody, "numQuestions">> & { numQuestions: number | string } {
  const questionCount = Number(body.numQuestions);
  const timePerQuestion = Number(body.timePerQuestion);
  return Boolean(
    body.uploadId &&
      body.sourceType &&
      Number.isInteger(questionCount) &&
      questionCount > 0 &&
      Array.isArray(body.types) &&
      body.types.length > 0 &&
      typeof body.difficulty === "string" &&
      Number.isInteger(timePerQuestion) &&
      timePerQuestion > 0,
  );
}

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const body = (await request.json()) as GenerateQuizBody;
    const {
      uploadId,
      sourceType,
      numQuestions,
    } = body;

    if (!uploadId || !sourceType || !numQuestions) {
      return NextResponse.json({ success: false, message: "Missing required fields" }, { status: 400 });
    }

    if (!isValidConfig(body)) {
      return NextResponse.json({ success: false, message: "Invalid request body" }, { status: 400 });
    }

    const { types, difficulty, timePerQuestion } = body;
    const questionCount = Number(numQuestions) || 10;

    if (!mongoose.Types.ObjectId.isValid(uploadId)) {
      return NextResponse.json({ success: false, message: "Invalid source id" }, { status: 400 });
    }

    await connectToDatabase();

    let extractedText = "";
    let sourceTitle = "Untitled";

    if (sourceType === "upload") {
      const upload = await Upload.findById(uploadId);
      if (!upload) {
        return NextResponse.json({ success: false, message: "Source not found" }, { status: 404 });
      }
      extractedText = upload.extractedText;
      sourceTitle = upload.fileName;
    } else {
      const libraryDoc = await Library.findById(uploadId);
      if (!libraryDoc) {
        return NextResponse.json({ success: false, message: "Source not found" }, { status: 404 });
      }
      extractedText = libraryDoc.extractedText;
      sourceTitle = libraryDoc.title;
    }

    if (!extractedText?.trim()) {
      return NextResponse.json({ success: false, message: "Source content is empty" }, { status: 400 });
    }

    const summary = await summarizeContent(extractedText);

    let questions: QuizQuestion[];
    try {
      questions = await generateQuizQuestions(summary, {
        numQuestions: questionCount,
        types,
        difficulty,
        timePerQuestion,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to generate quiz questions";
      return NextResponse.json({ success: false, message: `Groq API failed: ${message}` }, { status: 500 });
    }

    if (!questions.length) {
      return NextResponse.json({ success: false, message: "Empty questions array generated" }, { status: 500 });
    }

    const quiz = await Quiz.create({
      userId: user._id,
      title: buildQuizTitle(sourceType, sourceTitle),
      sourceId: uploadId,
      sourceType,
      questions,
      config: {
        numQuestions: questionCount,
        types,
        difficulty,
        timePerQuestion,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        quizId: String(quiz._id),
        questions: quiz.questions,
        title: quiz.title,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate quiz";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to generate quiz" }, { status: 500 });
  }
}
