/** Client-side checks that match Reonix HqPhotoRules (type and 15 MB cap). */
export const SITE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;

export const SITE_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

const EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

const MIME_FOR_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export function siteImageExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function siteImageError(file: { name: string; size: number; type?: string }): string | null {
  if (file.size <= 0) return "Boş dosya kabul edilmez.";
  if (file.size > SITE_IMAGE_MAX_BYTES) return "Her görsel en fazla 15 MB olabilir.";
  const ext = siteImageExtension(file.name);
  if (!EXTENSIONS.has(ext)) return "Yalnız jpeg, png veya webp kabul edilir.";
  const type = (file.type ?? "").toLowerCase();
  if (type && type !== "application/octet-stream") {
    if (!type.startsWith("image/") || MIME_FOR_EXT[ext] !== type) {
      return "Dosya içeriği uzantısıyla uyuşmuyor.";
    }
  }
  return null;
}
