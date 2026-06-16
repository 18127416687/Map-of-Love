import { NextResponse } from "next/server";
import { clearAuthCookies, getMissingAuthEnv, setAuthCookies, type AuthRole } from "@/lib/server/auth";
import { verifyStoredPassword } from "@/lib/server/passwords";

export async function POST(request: Request) {
  const missing = getMissingAuthEnv();
  if (missing.length > 0) {
    return NextResponse.json({ error: `Missing auth env: ${missing.join(", ")}` }, { status: 503 });
  }

  const payload = (await request.json().catch(() => null)) as { mode?: AuthRole; password?: string } | null;
  const mode = payload?.mode;
  if ((mode !== "site" && mode !== "admin") || typeof payload?.password !== "string") {
    return NextResponse.json({ error: "Invalid login payload" }, { status: 400 });
  }

  const ok = await verifyStoredPassword(mode, payload.password);
  if (!ok) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  setAuthCookies(response, mode);
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response, "all");
  return response;
}
