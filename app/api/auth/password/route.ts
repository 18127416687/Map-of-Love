import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/server/auth";
import { writePassword } from "@/lib/server/passwords";
import { assertWritableStorageConfigured } from "@/lib/server/supabase";

export async function POST(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as {
    target?: "site" | "admin";
    newPassword?: string;
  } | null;

  if (
    (payload?.target !== "site" && payload?.target !== "admin") ||
    typeof payload.newPassword !== "string" ||
    !payload.newPassword.trim()
  ) {
    return NextResponse.json({ error: "Invalid password payload" }, { status: 400 });
  }

  assertWritableStorageConfigured();
  await writePassword(payload.target, payload.newPassword);
  return NextResponse.json({ ok: true });
}
