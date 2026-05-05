import { NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { Library } from "@/models/Library";

export async function GET() {
  try {
    await connectToDatabase();
    const categories = await Library.distinct("category");

    return NextResponse.json({
      success: true,
      data: { categories },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Failed to fetch categories" }, { status: 500 });
  }
}
