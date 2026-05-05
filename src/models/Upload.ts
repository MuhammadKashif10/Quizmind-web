import { model, models, Schema } from "mongoose";

const UploadSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  fileName: { type: String, required: true },
  fileType: { type: String, enum: ["pdf", "image", "text"], required: true },
  fileUrl: { type: String, default: "" },
  extractedText: { type: String, required: true },
  fileSize: { type: Number, default: 0 },
  wordCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export const Upload = models.Upload || model("Upload", UploadSchema);
