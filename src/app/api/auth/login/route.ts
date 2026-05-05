import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import { User } from "@/models/User";

type LoginBody = {
  email?: string;
  password?: string;
};

export async function POST(request: NextRequest) {
  try {
    const { email, password } = (await request.json()) as LoginBody;

    if (!email?.trim() || !password?.trim()) {
      return NextResponse.json(
        { success: false, message: "Email and password are required." },
        { status: 400 },
      );
    }

    await connectToDatabase();

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    if (user.isBlocked) {
      return NextResponse.json(
        { success: false, message: "Your account has been blocked. Contact support." },
        { status: 403 },
      );
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json({ success: false, message: "Invalid credentials" }, { status: 401 });
    }

    const token = generateToken(String(user._id));
    const userObject = user.toObject() as Record<string, unknown>;
    delete userObject.password;

    return NextResponse.json({
      success: true,
      data: {
        user: userObject,
        token,
      },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Login failed" }, { status: 500 });
  }
}
