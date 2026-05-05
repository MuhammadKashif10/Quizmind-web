import axios from "axios";
import type { QuizQuestion } from "@/types";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function callGroq(payload: unknown) {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error("Missing GROQ_API_KEY in environment variables.");
  }

  const response = await axios.post(GROQ_API_URL, payload, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
  });

  return response.data;
}

export type QuizConfig = {
  numQuestions: number;
  types: Array<QuizQuestion["type"]>;
  difficulty: string;
  timePerQuestion: number;
};

function stripMarkdownCodeFence(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function parseQuestions(rawText: string): QuizQuestion[] {
  const cleaned = stripMarkdownCodeFence(rawText);
  const parsed = JSON.parse(cleaned) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error("Invalid AI response format: expected array");
  }

  const questions = parsed.map((item, index) => {
    const question = item as Partial<QuizQuestion>;
    if (
      !question ||
      typeof question.question !== "string" ||
      typeof question.correct_answer !== "string" ||
      typeof question.explanation !== "string" ||
      !Array.isArray(question.options) ||
      !["mcq", "true_false", "fill_blank"].includes(String(question.type))
    ) {
      throw new Error(`Invalid question structure at index ${index}`);
    }

    return {
      id: typeof question.id === "number" ? question.id : index + 1,
      type: question.type as QuizQuestion["type"],
      question: question.question,
      options: question.options.map((option) => String(option)),
      correct_answer: question.correct_answer,
      explanation: question.explanation,
      difficulty: typeof question.difficulty === "string" ? question.difficulty : "medium",
    };
  });

  if (questions.length === 0) {
    throw new Error("Generated questions are empty");
  }

  return questions;
}

async function generateOnce(text: string, config: QuizConfig): Promise<QuizQuestion[]> {
  const payload = {
    model: "llama3-70b-8192",
    temperature: 0.4,
    messages: [
      {
        role: "system",
        content: `Generate exactly ${config.numQuestions} questions.
Types: ${config.types.join(", ")}.
Difficulty: ${config.difficulty}.
Return ONLY valid JSON array.
Each object must have:
id, type, question, options,
correct_answer, explanation`,
      },
      {
        role: "user",
        content: `Generate quiz from: ${text}`,
      },
    ],
  };

  const response = await callGroq(payload);
  const content = (response as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]?.message
    ?.content;

  if (!content) {
    throw new Error("Groq returned an empty response");
  }

  return parseQuestions(content);
}

export async function generateQuizQuestions(text: string, config: QuizConfig): Promise<QuizQuestion[]> {
  try {
    return await generateOnce(text, config);
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.message.includes("Invalid"))) {
      return generateOnce(text, config);
    }
    throw error;
  }
}
