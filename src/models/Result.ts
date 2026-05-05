import { model, models, Schema } from "mongoose";

const AnswerSchema = new Schema(
  {
    questionId: { type: Number },
    userAnswer: { type: String },
    correctAnswer: { type: String },
    isCorrect: { type: Boolean },
    timeTaken: { type: Number },
  },
  { _id: false }
);

const ResultSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  quizId: { type: Schema.Types.ObjectId, ref: "Quiz", required: true },
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  correctAnswers: { type: Number, required: true },
  wrongAnswers: { type: Number, required: true },
  skipped: { type: Number, default: 0 },
  timeTaken: { type: Number, required: true },
  answers: [AnswerSchema],
  completedAt: { type: Date, default: Date.now },
});

ResultSchema.index({ userId: 1, completedAt: -1 });

export const Result = models.Result || model("Result", ResultSchema);
