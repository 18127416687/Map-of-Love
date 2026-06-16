import { NextResponse, type NextRequest } from "next/server";
import { cities } from "@/data/cities";
import { requireAdminSession, requireSiteSession } from "@/lib/server/auth";
import { assertWritableStorageConfigured, readJsonValue, writeJsonValue } from "@/lib/server/supabase";
import { uploadImageWithFallback } from "@/lib/server/oss";
import { getCityObjectKeySegment } from "@/lib/objectKeys";

const cityAssetsKey = "city-assets";

export async function GET(request: NextRequest) {
  const authError = requireSiteSession(request);
  if (authError) return authError;

  const assets = await readJsonValue<Record<string, string>>(cityAssetsKey, {});
  return NextResponse.json({ assets });
}

export async function PATCH(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { assets?: Record<string, string> } | null;
  const assets = payload?.assets ?? {};
  assertWritableStorageConfigured();
  await writeJsonValue(cityAssetsKey, assets);
  return NextResponse.json({ assets });
}

export async function PUT(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { cityId?: string; image?: string } | null;
  if (!payload?.cityId || typeof payload.image !== "string") {
    return NextResponse.json({ error: "Invalid city asset payload" }, { status: 400 });
  }

  const assets = await readJsonValue<Record<string, string>>(cityAssetsKey, {});
  const city = cities.find((item) => item.id === payload.cityId);
  const folderName = getCityObjectKeySegment(city, payload.cityId);
  const finalImage = await uploadImageWithFallback(payload.image, "assets", `${folderName}-${Date.now()}`);
  const nextAssets = { ...assets, [payload.cityId]: finalImage };

  assertWritableStorageConfigured();
  await writeJsonValue(cityAssetsKey, nextAssets);
  return NextResponse.json({ assets: nextAssets });
}

export async function DELETE(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { cityId?: string } | null;
  if (!payload?.cityId) {
    return NextResponse.json({ error: "Invalid city asset payload" }, { status: 400 });
  }

  const assets = await readJsonValue<Record<string, string>>(cityAssetsKey, {});
  const nextAssets = { ...assets };
  delete nextAssets[payload.cityId];

  assertWritableStorageConfigured();
  await writeJsonValue(cityAssetsKey, nextAssets);
  return NextResponse.json({ assets: nextAssets });
}
