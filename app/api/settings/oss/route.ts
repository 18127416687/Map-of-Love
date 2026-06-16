import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/server/auth";
import { getOssConfig, setOssConfig } from "@/lib/server/oss";
import {
  createObjectStorageFormState,
  getObjectStorageConfigForSave,
  type ObjectStorageFormValues,
} from "@/lib/objectStorageForm";
import { assertWritableStorageConfigured } from "@/lib/server/supabase";

export async function GET(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const config = await getOssConfig();
  return NextResponse.json({ config: config ? createObjectStorageFormState(config) : null });
}

export async function POST(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as ObjectStorageFormValues | null;
  const storedConfig = await getOssConfig();
  const config = payload ? getObjectStorageConfigForSave(payload, storedConfig) : null;

  assertWritableStorageConfigured();
  await setOssConfig(config);
  return NextResponse.json({ config: config ? createObjectStorageFormState(config) : null });
}
