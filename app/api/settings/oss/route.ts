import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/server/auth";
import { getOssConfig } from "@/lib/server/oss";

export async function GET(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const config = await getOssConfig();

  return NextResponse.json({
    configured: Boolean(config),
    provider: config?.provider ?? "aliyun",
    region: config?.region ?? null,
    bucket: config?.bucket ?? null,
    publicBaseUrl: process.env.ALIYUN_OSS_PUBLIC_BASE_URL?.trim() || null,
  });
}

export async function POST() {
  return NextResponse.json(
    { error: "Object storage credentials must be configured on the server." },
    { status: 405 },
  );
}
