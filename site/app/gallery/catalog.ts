export const galleryCategories = {
  photo: "摄影",
  painting: "绘画",
  other: "其他图片",
} as const;

export type GalleryCategory = keyof typeof galleryCategories;

export type ImageWork = {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  uploadedAt: string;
};

export const imageFileLimit = 15 * 1024 * 1024;
export const imageFileAccept = "image/jpeg,image/png,image/webp,image/gif";

export function isGalleryCategory(value: unknown): value is GalleryCategory {
  return typeof value === "string" && Object.hasOwn(galleryCategories, value);
}

export function isWorkId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

export function imageUrl(id: string) {
  return "/api/gallery/" + id;
}

export function galleryPath(category?: GalleryCategory) {
  return category ? "/gallery/" + category : "/gallery";
}

export function imagePagePath(id: string) {
  return "/gallery/work/" + id;
}
