import { NextResponse } from "next/server";
import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/db";
import { Library } from "@/models/Library";

export async function GET(_request: Request, context: { params: { docId: string } }) {
  try {
    const { docId } = context.params;
    if (!mongoose.Types.ObjectId.isValid(docId)) {
      return NextResponse.json({ success: false, message: "Invalid document id" }, { status: 400 });
    }

    await connectToDatabase();
    const document = await Library.findById(docId);

    if (!document) {
      return NextResponse.json({ success: false, message: "Document not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: { document },
    });
  } catch {
    return NextResponse.json({ success: false, message: "Failed to fetch document" }, { status: 500 });
  }
}
