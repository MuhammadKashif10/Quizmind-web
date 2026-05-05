import { NextRequest, NextResponse } from "next/server";

import { verifyAndGetUser } from "@/middleware/auth";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAndGetUser(request);
    const userObject = user.toObject() as Record<string, unknown>;
    delete userObject.password;

    return NextResponse.json({
      success: true,
      data: { user: userObject },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch profile" }, { status: 500 });
  }
}
