import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession, requireSiteSession } from "@/lib/server/auth";
import { assertWritableStorageConfigured, readJsonValue, writeJsonValue } from "@/lib/server/supabase";

type RouteContext = {
  params: Promise<{ key: string }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const authError = requireSiteSession(request);
  if (authError) return authError;

  const { key } = await context.params;
  const value = await readJsonValue<unknown>(settingKey(key), null);
  return NextResponse.json({ value });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const { key } = await context.params;
  const payload = (await request.json().catch(() => null)) as { value?: unknown } | null;
  assertWritableStorageConfigured();
  const value = await writeJsonValue(settingKey(key), payload?.value ?? null);
  return NextResponse.json({ value });
}

function settingKey(key: string) {
  return `settings:${key}`;
}
