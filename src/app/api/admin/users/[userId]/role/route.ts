import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { User } from "@/models/User";

type RouteContext = {
  params: {
    userId: string;
  };
};

type UpdateRoleBody = {
  role?: "admin" | "user";
};

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const adminUser = await verifyAdmin(request);
    if (adminUser.role !== "superadmin") {
      return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
    }

    const { role } = (await request.json()) as UpdateRoleBody;
    if (role !== "admin" && role !== "user") {
      return NextResponse.json({ success: false, message: "Invalid role" }, { status: 400 });
    }

    await connectToDatabase();
    const { userId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return NextResponse.json({ success: false, message: "Invalid user id" }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    user.role = role;
    await user.save();

    const userObject = user.toObject() as Record<string, unknown>;
    delete userObject.password;

    return NextResponse.json({
      success: true,
      data: {
        user: userObject,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update role";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to update role" }, { status: 500 });
  }
}
