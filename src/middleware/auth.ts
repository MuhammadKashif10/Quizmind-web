import { NextRequest } from "next/server";

import { connectToDatabase } from "@/lib/db";
import { verifyToken } from "@/lib/jwt";
import { User } from "@/models/User";

export function getTokenFromHeaders(request: NextRequest): string {
  const authHeader = request.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Unauthorized");
  }

  return authHeader.replace("Bearer ", "").trim();
}

export async function verifyAndGetUser(request: NextRequest) {
  const token = getTokenFromHeaders(request);
  const payload = verifyToken(token);

  await connectToDatabase();
  const user = await User.findById(payload.userId);

  if (!user) {
    throw new Error("Unauthorized");
  }

  return user;
}
