import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { generateToken } from "@/lib/jwt";
import { User } from "@/models/User";

type RegisterBody = {
  name?: string;
  email?: string;
  password?: string;
};

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = (await request.json()) as RegisterBody;

    if (!name?.trim() || !email?.trim() || !password?.trim()) {
      return NextResponse.json(
        { success: false, message: "Name, email and password are required." },
        { status: 400 },
      );
    }

    await connectToDatabase();

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return NextResponse.json({ success: false, message: "Email already registered" }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    const token = generateToken(String(user._id));
    const userObject = user.toObject() as Record<string, unknown>;
    delete userObject.password;

    return NextResponse.json(
      {
        success: true,
        data: {
          user: userObject,
          token,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ success: false, message: "Registration failed" }, { status: 500 });
  }
}
