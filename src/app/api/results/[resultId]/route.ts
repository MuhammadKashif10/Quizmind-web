import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAndGetUser } from "@/middleware/auth";
import { Result } from "@/models/Result";

type RouteContext = {
  params: {
    resultId: string;
  };
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await verifyAndGetUser(request);
    const { resultId } = context.params;

    if (!mongoose.Types.ObjectId.isValid(resultId)) {
      return NextResponse.json({ success: false, message: "Invalid result id" }, { status: 400 });
    }

    await connectToDatabase();
    const result = await Result.findById(resultId);

    if (!result) {
      return NextResponse.json({ success: false, message: "Result not found" }, { status: 404 });
    }

    if (String(result.userId) !== String(user._id)) {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({
      success: true,
      data: {
        result,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch result";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch result" }, { status: 500 });
  }
}
