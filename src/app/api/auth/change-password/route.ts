import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

import { User } from "@/models/User";
import { verifyAndGetUser } from "@/middleware/auth";

type ChangePasswordBody = {
  oldPassword?: string;
  newPassword?: string;
};

export async function POST(request: NextRequest) {
  try {
    const { oldPassword, newPassword } = (await request.json()) as ChangePasswordBody;
    if (!oldPassword?.trim() || !newPassword?.trim()) {
      return NextResponse.json(
        { success: false, message: "Old password and new password are required." },
        { status: 400 },
      );
    }

    const authUser = await verifyAndGetUser(request);
    const user = await User.findById(authUser._id);

    if (!user) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    const isValid = await bcrypt.compare(oldPassword, user.password);
    if (!isValid) {
      return NextResponse.json({ success: false, message: "Current password is incorrect" }, { status: 401 });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return NextResponse.json({
      success: true,
      data: { success: true },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to change password";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to change password" }, { status: 500 });
  }
}
