import { model, models, Schema } from "mongoose";

const BookContentSchema = new Schema({
  board: { type: String, required: true },
  class: { type: Number, required: true, enum: [9, 10, 11, 12] },
  subject: { type: String, required: true },
  chapterNumber: { type: Number, required: true },
  chapterName: { type: String, required: true },
  content: { type: String, required: true },
  topics: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
});

BookContentSchema.index(
  { board: 1, class: 1, subject: 1, chapterNumber: 1 },
  { unique: true }
);

export const BookContent = models.BookContent || model("BookContent", BookContentSchema);
