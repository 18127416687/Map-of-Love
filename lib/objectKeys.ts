type CityKeySource = {
  id?: string;
  name?: string;
  nameEn?: string;
};

export function toObjectKeySegment(value: string | null | undefined, fallback = "item"): string {
  const normalized = normalizeAsciiSegment(value);
  if (normalized) return normalized;

  return normalizeAsciiSegment(fallback) || "item";
}

export function getCityObjectKeySegment(city: CityKeySource | null | undefined, fallback = "city"): string {
  return toObjectKeySegment(city?.id || city?.nameEn || city?.name, fallback);
}

function normalizeAsciiSegment(value: string | null | undefined): string {
  if (!value) return "";

  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}
