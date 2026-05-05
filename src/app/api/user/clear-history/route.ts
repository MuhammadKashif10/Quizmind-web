import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ message: "Phase 2: route not implemented yet." }, { status: 501 });
}
