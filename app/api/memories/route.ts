import { NextResponse, type NextRequest } from "next/server";
import { cities } from "@/data/cities";
import { type Memory } from "@/data/memories";
import { type LocalMemoryStore } from "@/data/progress";
import { requireAdminSession, requireSiteSession } from "@/lib/server/auth";
import { assertWritableStorageConfigured, readJsonValue, writeJsonValue } from "@/lib/server/supabase";
import { uploadImagesConcurrent } from "@/lib/server/oss";
import { getCityObjectKeySegment } from "@/lib/objectKeys";

const memoriesKey = "memories";

export async function GET(request: NextRequest) {
  const authError = requireSiteSession(request);
  if (authError) return authError;

  const memories = await readJsonValue<LocalMemoryStore>(memoriesKey, {});
  return NextResponse.json({ memories });
}

export async function PUT(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { memories?: LocalMemoryStore } | null;
  const memories = payload?.memories ?? {};
  assertWritableStorageConfigured();
  await writeJsonValue(memoriesKey, memories);
  return NextResponse.json({ memories });
}

export async function POST(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { memory?: Memory } | null;
  if (!payload?.memory?.cityId || !payload.memory.id) {
    return NextResponse.json({ error: "Invalid memory payload" }, { status: 400 });
  }

  try {
    const memories = await readJsonValue<LocalMemoryStore>(memoriesKey, {});
    const uploadedMemory = await uploadMemoryImages(payload.memory);
    const cityMemories = memories[uploadedMemory.cityId] ?? [];
    const nextMemories = {
      ...memories,
      [uploadedMemory.cityId]: [uploadedMemory, ...cityMemories],
    };

    assertWritableStorageConfigured();
    await writeJsonValue(memoriesKey, nextMemories);
    return NextResponse.json({ memories: nextMemories });
  } catch (error) {
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 502 });
  }
}

export async function PATCH(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as {
    cityId?: string;
    memoryId?: string;
    memory?: Partial<Memory>;
  } | null;
  if (!payload?.cityId || !payload.memoryId || !payload.memory) {
    return NextResponse.json({ error: "Invalid memory payload" }, { status: 400 });
  }

  try {
    const memories = await readJsonValue<LocalMemoryStore>(memoriesKey, {});
    const cityMemories = [...(memories[payload.cityId] ?? [])];
    const index = cityMemories.findIndex((memory) => memory.id === payload.memoryId);
    if (index === -1) return NextResponse.json({ error: "Memory not found" }, { status: 404 });

    cityMemories[index] = await uploadMemoryImages({ ...cityMemories[index], ...payload.memory });
    const nextMemories = { ...memories, [payload.cityId]: cityMemories };

    assertWritableStorageConfigured();
    await writeJsonValue(memoriesKey, nextMemories);
    return NextResponse.json({ memories: nextMemories });
  } catch (error) {
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 502 });
  }
}

export async function DELETE(request: NextRequest) {
  const authError = requireAdminSession(request);
  if (authError) return authError;

  const payload = (await request.json().catch(() => null)) as { cityId?: string; memoryId?: string } | null;
  if (!payload?.cityId || !payload.memoryId) {
    return NextResponse.json({ error: "Invalid memory payload" }, { status: 400 });
  }

  const memories = await readJsonValue<LocalMemoryStore>(memoriesKey, {});
  const nextCityMemories = (memories[payload.cityId] ?? []).filter((memory) => memory.id !== payload.memoryId);
  const nextMemories = { ...memories, [payload.cityId]: nextCityMemories };
  if (nextCityMemories.length === 0) delete nextMemories[payload.cityId];

  assertWritableStorageConfigured();
  await writeJsonValue(memoriesKey, nextMemories);
  return NextResponse.json({ memories: nextMemories });
}

async function uploadMemoryImages(memory: Memory): Promise<Memory> {
  const rawPhotos = memory.photos?.length ? memory.photos : [memory.image];
  const city = cities.find((item) => item.id === memory.cityId);
  const folderName = getCityObjectKeySegment(city, memory.cityId);
  const timestamp = Date.now();

  const uploadedPhotos = await uploadImagesConcurrent(
    rawPhotos.map((photo, index) => ({
      value: photo,
      pathPrefix: `memories/${folderName}`,
      fileName: `${timestamp}-${index + 1}`,
    })),
  );

  const image = memory.image.startsWith("data:image/") ? uploadedPhotos[0] : memory.image;
  return { ...memory, image, photos: uploadedPhotos };
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown upload error";
}
