import { model, models, Schema } from "mongoose";

const LibrarySchema = new Schema({
  title: { type: String, required: true },
  subject: { type: String, default: "" },
  class: {
    type: Number,
    enum: [9, 10, 11, 12],
    default: null,
  },
  board: {
    type: String,
    default: "Punjab Board",
  },
  category: {
    type: String,
    enum: [
      "Science",
      "History",
      "Math",
      "Literature",
      "Technology",
      "Business",
      "Medicine",
      "Law",
      "General Knowledge",
    ],
    required: true,
  },
  description: { type: String, default: "" },
  fileUrl: { type: String, required: true },
  coverImage: { type: String, default: "" },
  pageCount: { type: Number, default: 0 },
  extractedText: { type: String, required: true },
  isPublic: { type: Boolean, default: true },
  uploadedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  createdAt: { type: Date, default: Date.now },
});

LibrarySchema.index({ category: 1 });
LibrarySchema.index({ title: "text", description: "text" });

export const Library = models.Library || model("Library", LibrarySchema);
