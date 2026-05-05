import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyAdmin } from "@/middleware/admin";
import { User } from "@/models/User";

export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request);
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
    const limit = Math.max(1, Number(searchParams.get("limit") ?? "20"));
    const search = (searchParams.get("search") ?? "").trim();
    const role = (searchParams.get("role") ?? "").trim();
    const blocked = searchParams.get("blocked");

    const filter: Record<string, unknown> = {};
    if (search) {
      filter.$or = [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }];
    }
    if (role) {
      filter.role = role;
    }
    if (blocked === "true" || blocked === "false") {
      filter.isBlocked = blocked === "true";
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        users,
        total,
        page,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch users";
    if (message === "Unauthorized") {
      return NextResponse.json({ success: false, message }, { status: 401 });
    }
    if (message === "Forbidden") {
      return NextResponse.json({ success: false, message }, { status: 403 });
    }
    return NextResponse.json({ success: false, message: "Failed to fetch users" }, { status: 500 });
  }
}
