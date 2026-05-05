import { NextRequest, NextResponse } from "next/server";

import { verifyAndGetUser } from "@/middleware/auth";

export async function POST(request: NextRequest) {
  try {
    await verifyAndGetUser(request);
    return NextResponse.json({
      success: true,
      data: { success: true },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unauthorized";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    return NextResponse.json({ success: false, message: "Logout failed" }, { status: 500 });
  }
}
