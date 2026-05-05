import { model, models, Schema, type InferSchemaType } from "mongoose";

const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  avatar: { type: String, default: "" },
  role: {
    type: String,
    enum: ["user", "admin", "superadmin"],
    default: "user",
  },
  isVerified: { type: Boolean, default: true },
  isBlocked: { type: Boolean, default: false },
  resetOTP: { type: String, default: null },
  resetOTPExpiry: { type: Date, default: null },
  streak: { type: Number, default: 0 },
  lastActiveDate: { type: String, default: "" },
  totalQuizzes: { type: Number, default: 0 },
  totalScore: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

export type UserDocument = InferSchemaType<typeof UserSchema> & { _id: string };
export const User = models.User || model("User", UserSchema);
