const LEGACY_IMAGE_ORIGIN = "https://atomopharma.app.br";

export function resolveImageUrl(src?: string | null) {
  const value = (src ?? "").trim();
  if (!value) return "";
  if (value.includes("images.unsplash.com")) return "";
  if (value.startsWith("/api/img-proxy")) return `${LEGACY_IMAGE_ORIGIN}${value}`;
  if (value.startsWith("api/img-proxy")) return `${LEGACY_IMAGE_ORIGIN}/${value}`;
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.pathname === "/api/img-proxy") {
        return `${LEGACY_IMAGE_ORIGIN}${url.pathname}${url.search}`;
      }
    } catch {
      return "";
    }
  }
  return value;
}
