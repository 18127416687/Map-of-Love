export type ObjectStorageProvider = "aliyun" | "qiniu";

export interface AliyunOssConfig {
  provider: "aliyun";
  region: string;
  accessKeyId: string;
  accessKeySecret: string;
  bucket: string;
  publicBaseUrl?: string;
}

export interface QiniuOssConfig {
  provider: "qiniu";
  region: string;
  accessKeyId: string;
  accessKeySecret: string;
  bucket: string;
  publicDomain: string;
  uploadDomain?: string;
}

export type ObjectStorageConfig = AliyunOssConfig | QiniuOssConfig;

type RawConfig = Partial<Record<keyof AliyunOssConfig | keyof QiniuOssConfig, unknown>>;

const requiredBaseFields = ["region", "accessKeyId", "accessKeySecret", "bucket"] as const;

const asTrimmedString = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const hasBaseFields = (config: Record<string, string>) =>
  requiredBaseFields.every((field) => Boolean(config[field]));

export function normalizeObjectStorageConfig(value: unknown): ObjectStorageConfig | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;

  const raw = value as RawConfig;
  const provider = raw.provider === "qiniu" ? "qiniu" : "aliyun";
  const base = {
    region: asTrimmedString(raw.region),
    accessKeyId: asTrimmedString(raw.accessKeyId),
    accessKeySecret: asTrimmedString(raw.accessKeySecret),
    bucket: asTrimmedString(raw.bucket),
  };

  if (!hasBaseFields(base)) return null;

  if (provider === "qiniu") {
    const publicDomain = asTrimmedString(raw.publicDomain);
    if (!publicDomain) return null;

    const uploadDomain = asTrimmedString(raw.uploadDomain);
    return {
      provider,
      ...base,
      publicDomain: normalizeDomain(publicDomain),
      ...(uploadDomain ? { uploadDomain: normalizeDomain(uploadDomain) } : {}),
    };
  }

  const publicBaseUrl = asTrimmedString(raw.publicBaseUrl);
  return {
    provider,
    ...base,
    ...(publicBaseUrl ? { publicBaseUrl: normalizeDomain(publicBaseUrl) } : {}),
  };
}

export function normalizeDomain(value: string): string {
  const domain = value.trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(domain)) return domain;
  return `http://${domain}`;
}

export function getObjectStorageProviderLabel(provider: ObjectStorageProvider): string {
  return provider === "qiniu" ? "七牛云 Kodo" : "阿里云 OSS";
}

export function isQiniuConfig(config: ObjectStorageConfig): config is QiniuOssConfig {
  return config.provider === "qiniu";
}

export function shouldFallbackAfterObjectStorageUploadError(config: ObjectStorageConfig | null): boolean {
  return config === null;
}

export async function getUploadErrorMessage(provider: ObjectStorageProvider, response: Response): Promise<string> {
  const details = await response.text().catch(() => "");
  const cleanDetails = details.trim().replace(/\s+/g, " ").slice(0, 240);
  return `${getObjectStorageProviderLabel(provider)} upload failed (${response.status}${response.statusText ? ` ${response.statusText}` : ""})${cleanDetails ? `: ${cleanDetails}` : ""}`;
}

export function getQiniuUploadUrl(config: QiniuOssConfig): string {
  return config.uploadDomain || `https://up-${config.region}.qiniup.com`;
}

export function getQiniuPublicUrl(config: QiniuOssConfig, key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  return `${normalizeDomain(config.publicDomain)}/${encodedKey}`;
}

export function createQiniuUploadToken(
  config: QiniuOssConfig,
  key: string,
  deadline = Math.floor(Date.now() / 1000) + 3600,
): string {
  const encodedPolicy = base64UrlEncodeUtf8(
    JSON.stringify({
      scope: `${config.bucket}:${key}`,
      deadline,
    }),
  );
  const encodedSign = base64UrlEncodeBytes(hmacSha1(config.accessKeySecret, encodedPolicy));
  return `${config.accessKeyId}:${encodedSign}:${encodedPolicy}`;
}

function base64UrlEncodeUtf8(value: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(value));
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");

  return base64.replaceAll("+", "-").replaceAll("/", "_");
}

function hmacSha1(key: string, message: string): Uint8Array {
  const blockSize = 64;
  let keyBytes = toUint8Array(new TextEncoder().encode(key));
  if (keyBytes.length > blockSize) keyBytes = sha1(keyBytes);

  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);

  const outerKeyPad = new Uint8Array(blockSize);
  const innerKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    outerKeyPad[i] = paddedKey[i] ^ 0x5c;
    innerKeyPad[i] = paddedKey[i] ^ 0x36;
  }

  const messageBytes = toUint8Array(new TextEncoder().encode(message));
  const inner = concatBytes(innerKeyPad, messageBytes);
  return sha1(concatBytes(outerKeyPad, sha1(inner)));
}

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  const result = new Uint8Array(left.length + right.length);
  result.set(left);
  result.set(right, left.length);
  return result;
}

function toUint8Array(value: Uint8Array): Uint8Array {
  return new Uint8Array(value);
}

function sha1(bytes: Uint8Array): Uint8Array {
  const words: number[] = [];
  const bitLength = bytes.length * 8;
  const bitLengthHigh = Math.floor(bitLength / 0x100000000);
  const bitLengthLow = bitLength >>> 0;
  const paddedLength = (((bytes.length + 8) >> 6) + 1) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  padded[padded.length - 8] = (bitLengthHigh >>> 24) & 0xff;
  padded[padded.length - 7] = (bitLengthHigh >>> 16) & 0xff;
  padded[padded.length - 6] = (bitLengthHigh >>> 8) & 0xff;
  padded[padded.length - 5] = bitLengthHigh & 0xff;
  padded[padded.length - 4] = (bitLengthLow >>> 24) & 0xff;
  padded[padded.length - 3] = (bitLengthLow >>> 16) & 0xff;
  padded[padded.length - 2] = (bitLengthLow >>> 8) & 0xff;
  padded[padded.length - 1] = bitLengthLow & 0xff;

  for (let i = 0; i < padded.length; i += 4) {
    words.push(
      (padded[i] << 24) |
        (padded[i + 1] << 16) |
        (padded[i + 2] << 8) |
        padded[i + 3],
    );
  }

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;

  for (let i = 0; i < words.length; i += 16) {
    const w = words.slice(i, i + 16);
    for (let j = 16; j < 80; j++) {
      w[j] = rotateLeft(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let j = 0; j < 80; j++) {
      const [f, k] =
        j < 20
          ? [(b & c) | (~b & d), 0x5a827999]
          : j < 40
            ? [b ^ c ^ d, 0x6ed9eba1]
            : j < 60
              ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc]
              : [b ^ c ^ d, 0xca62c1d6];
      const temp = (rotateLeft(a, 5) + f + e + k + w[j]) | 0;
      e = d;
      d = c;
      c = rotateLeft(b, 30);
      b = a;
      a = temp;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  const digest = new Uint8Array(20);
  [h0, h1, h2, h3, h4].forEach((word, index) => {
    digest[index * 4] = (word >>> 24) & 0xff;
    digest[index * 4 + 1] = (word >>> 16) & 0xff;
    digest[index * 4 + 2] = (word >>> 8) & 0xff;
    digest[index * 4 + 3] = word & 0xff;
  });
  return digest;
}

function rotateLeft(value: number, bits: number): number {
  return (value << bits) | (value >>> (32 - bits));
}
