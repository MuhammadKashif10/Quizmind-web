import { NextRequest } from "next/server";

import { verifyAndGetUser } from "@/middleware/auth";

export async function verifyAdmin(request: NextRequest) {
  const user = await verifyAndGetUser(request);

  if (user.role !== "admin" && user.role !== "superadmin") {
    throw new Error("Forbidden");
  }

  return user;
}
