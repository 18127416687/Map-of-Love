export const isProtocolLessExternalImageUrl = (src: string) =>
  /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?::\d+)?\/.+/i.test(src);

const isQiniuHttpOnlyTestDomain = (src: string) =>
  /^https:\/\/[^/]+\.clouddn\.com(\/|$)/i.test(src);

export const normalizeImageSrcForBrowser = (src: string) => {
  if (isProtocolLessExternalImageUrl(src)) return `http://${src}`;
  if (isQiniuHttpOnlyTestDomain(src)) return src.replace(/^https:\/\//i, "http://");
  return src;
};

export const isBrowserImageUrl = (url?: string | null): url is string =>
  typeof url === "string" &&
  (url.startsWith("data:image/") ||
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    isProtocolLessExternalImageUrl(url));
