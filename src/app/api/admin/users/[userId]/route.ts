import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { Quiz } from "@/models/Quiz";
import { Result } from "@/models/Result";
import { Upload } from "@/models/Upload";
import { User } from "@/models/User";

type RouteContext = {
  params: {
    userId: string;
  };
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { userId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user id" }, { status: 400 });
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    const [totalQuizzes, totalUploads] = await Promise.all([
      Quiz.countDocuments({ userId: user._id }),
      Upload.countDocuments({ userId: user._id }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        user,
        totalQuizzes,
        totalUploads,
        lastActive: user.lastActiveDate || null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch user details";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch user details" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { userId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user id" }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    await Promise.all([
      Upload.deleteMany({ userId: user._id }),
      Quiz.deleteMany({ userId: user._id }),
      Result.deleteMany({ userId: user._id }),
      User.deleteOne({ _id: user._id }),
    ]);

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete user";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to delete user" }, { status: 500 });
  }
}
