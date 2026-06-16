import OSS from "ali-oss";
import {
  createQiniuUploadToken,
  getQiniuPublicUrl,
  getQiniuUploadUrl,
  getUploadErrorMessage,
  isQiniuConfig,
  normalizeObjectStorageConfig,
  type ObjectStorageConfig,
  type AliyunOssConfig,
  type QiniuOssConfig,
} from "../objectStorage";

export type OssConfig = ObjectStorageConfig;

let cachedClient: OSS | null = null;
let lastConfigKey = "";

export function getOssClientSync(config: AliyunOssConfig): OSS {
  const configKey = `${config.region}|${config.bucket}|${config.accessKeyId}`;
  if (cachedClient && lastConfigKey === configKey) return cachedClient;

  cachedClient = new OSS({
    region: config.region,
    accessKeyId: config.accessKeyId,
    accessKeySecret: config.accessKeySecret,
    bucket: config.bucket,
    secure: true,
  });
  lastConfigKey = configKey;
  return cachedClient;
}

export async function getStoredOssConfig(): Promise<OssConfig | null> {
  if (typeof window === "undefined") return null;

  try {
    const stored = localStorage.getItem("mapofus:oss-config");
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return normalizeObjectStorageConfig(parsed);
  } catch {
    // ignore
  }
  return null;
}

export async function saveOssConfig(config: OssConfig | null): Promise<void> {
  if (typeof window === "undefined") return;

  if (!config) {
    localStorage.removeItem("mapofus:oss-config");
  } else {
    localStorage.setItem("mapofus:oss-config", JSON.stringify(config));
  }
  cachedClient = null;
  lastConfigKey = "";
}

export async function ossGetJson<T>(key: string, fallback: T): Promise<T> {
  const config = await getStoredOssConfig();
  if (!config) return fallback;

  try {
    if (isQiniuConfig(config)) {
      const url = getQiniuPublicUrl(config, `data/${key}.json`);
      const cacheBusterUrl = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
      const response = await fetch(cacheBusterUrl, { cache: "no-store" });
      if (response.ok) {
        return (await response.json()) as T;
      }
      return fallback;
    }

    const client = getOssClientSync(config);
    const url = client.signatureUrl(`data/${key}.json`, { expires: 60 });
    
    // Add a cache-busting query parameter to absolutely ensure no disk cache is used
    const cacheBusterUrl = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
    
    const response = await fetch(cacheBusterUrl, { cache: "no-store" });
    if (response.ok) {
      return (await response.json()) as T;
    }
  } catch {
    // file might not exist or network error
  }
  return fallback;
}

export async function ossPutJson<T>(key: string, value: T): Promise<void> {
  const config = await getStoredOssConfig();
  if (!config) throw new Error("OSS not configured");

  if (isQiniuConfig(config)) {
    const data = JSON.stringify(value, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    await qiniuPutBlob(config, `data/${key}.json`, blob, "application/json");
    return;
  }

  const client = getOssClientSync(config);
  const data = JSON.stringify(value, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  await client.put(`data/${key}.json`, blob, {
    mime: "application/json",
    headers: {
      "Cache-Control": "no-cache",
    },
  });
}

export async function ossPutImage(
  path: string,
  dataUrl: string,
): Promise<string> {
  const config = await getStoredOssConfig();
  if (!config) return dataUrl;

  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return dataUrl;

  const [, mimeType] = match;
  if (isQiniuConfig(config)) {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return qiniuPutBlob(config, path, blob, mimeType);
  }

  const client = getOssClientSync(config);
  // Convert data URL to Blob via fetch (Buffer not available in browser/WebView)
  const response = await fetch(dataUrl);
  const blob = await response.blob();

  const result = await client.put(path, blob, {
    mime: mimeType,
    headers: {
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });

  return result.url;
}

export async function ossDelete(key: string): Promise<void> {
  const config = await getStoredOssConfig();
  if (!config) return;
  if (isQiniuConfig(config)) return;

  const client = getOssClientSync(config);
  await client.delete(key);
}

async function qiniuPutBlob(
  config: QiniuOssConfig,
  key: string,
  blob: Blob,
  mimeType: string,
): Promise<string> {
  const cleanKey = key.replace(/^\/+/, "");
  const uploadBlob = blob.type ? blob : new Blob([blob], { type: mimeType });
  const formData = new FormData();
  formData.set("token", createQiniuUploadToken(config, cleanKey));
  formData.set("key", cleanKey);
  formData.set("file", uploadBlob, cleanKey.split("/").at(-1) || "file");

  const response = await fetch(getQiniuUploadUrl(config), {
    method: "POST",
    body: formData,
  });
  if (!response.ok) {
    throw new Error(await getUploadErrorMessage("qiniu", response));
  }

  return getQiniuPublicUrl(config, cleanKey);
}
