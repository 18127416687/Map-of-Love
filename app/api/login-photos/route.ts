import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession, requireSiteSession } from "@/lib/server/auth";
import { assertWritableStorageConfigured, readJsonValue, writeJsonValue } from "@/lib/server/supabase";
import { uploadImageWithFallback } from "@/lib/server/oss";

type LoginPhotoText = {
  city?: string;
  label?: string;
};

type LoginPhotoStore = {
  photos: Record<string, string>;
  texts: Record<string, LoginPhotoText>;
};

const loginPhotosKey = "login-photos";
const fallbackStore: LoginPhotoStore = { photos: {}, texts: {} };

export async function GET(request: NextRequest) {
  const authError = requireSiteSession(request);
  if (authError) return authError;

  const store = await readStore();
  return NextResponse.json(store);
}

export async function PATCH(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { texts?: Record<string, LoginPhotoText> } | null;
  const store = await readStore();
  const nextStore = { ...store, texts: payload?.texts ?? {} };

  assertWritableStorageConfigured();
  await writeJsonValue(loginPhotosKey, nextStore);
  return NextResponse.json(nextStore);
}

export async function PUT(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as {
    slotId?: string;
    image?: string;
    text?: LoginPhotoText;
  } | null;
  if (!payload?.slotId) {
    return NextResponse.json({ error: "Invalid login photo payload" }, { status: 400 });
  }

  const store = await readStore();
  const nextStore: LoginPhotoStore = {
    photos: { ...store.photos },
    texts: { ...store.texts },
  };

  if (typeof payload.image === "string") {
    nextStore.photos[payload.slotId] = await uploadImageWithFallback(
      payload.image,
      "login-photos",
      `${payload.slotId}-${Date.now()}`,
    );
  }
  if (payload.text) {
    nextStore.texts[payload.slotId] = normalizeText(payload.text);
  }

  assertWritableStorageConfigured();
  await writeJsonValue(loginPhotosKey, nextStore);
  return NextResponse.json(nextStore);
}

export async function DELETE(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { slotId?: string; kind?: "text" } | null;
  if (!payload?.slotId) {
    return NextResponse.json({ error: "Invalid login photo payload" }, { status: 400 });
  }

  const store = await readStore();
  const nextStore: LoginPhotoStore = {
    photos: { ...store.photos },
    texts: { ...store.texts },
  };

  if (payload.kind === "text") delete nextStore.texts[payload.slotId];
  else delete nextStore.photos[payload.slotId];

  assertWritableStorageConfigured();
  await writeJsonValue(loginPhotosKey, nextStore);
  return NextResponse.json(nextStore);
}

async function readStore() {
  return readJsonValue<LoginPhotoStore>(loginPhotosKey, fallbackStore);
}

function normalizeText(value: LoginPhotoText): LoginPhotoText {
  return {
    city: typeof value.city === "string" ? value.city : undefined,
    label: typeof value.label === "string" ? value.label : undefined,
  };
}
