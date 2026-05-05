import { model, models, Schema } from "mongoose";

const QuestionSchema = new Schema(
  {
    id: { type: Number },
    type: { type: String, enum: ["mcq", "true_false", "fill_blank"] },
    question: { type: String },
    options: [{ type: String }],
    correct_answer: { type: String },
    explanation: { type: String },
    difficulty: { type: String },
  },
  { _id: false }
);

const QuizConfigSchema = new Schema(
  {
    numQuestions: { type: Number },
    types: [{ type: String }],
    difficulty: { type: String },
    timePerQuestion: { type: Number },
  },
  { _id: false }
);

const QuizSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true },
  sourceId: { type: String, required: true },
  sourceType: { type: String, enum: ["library", "upload"], required: true },
  questions: [QuestionSchema],
  config: QuizConfigSchema,
  createdAt: { type: Date, default: Date.now },
});

export const Quiz = models.Quiz || model("Quiz", QuizSchema);
