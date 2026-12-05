import { archiveBucket, listArchiveObjects } from "../archive/storage";
import { isGalleryCategory, type ImageWork } from "./catalog";

function galleryPrefix(ownerId: string) {
  return "gallery/" + encodeURIComponent(ownerId) + "/";
}

export function galleryKey(ownerId: string, id: string) {
  return galleryPrefix(ownerId) + id;
}

export function readImageWork(object: R2Object): ImageWork {
  const metadata = object.customMetadata;
  return {
    id: object.key.slice(object.key.lastIndexOf("/") + 1),
    title: metadata?.title || "未命名作品",
    caption: metadata?.caption || "",
    category: isGalleryCategory(metadata?.category) ? metadata.category : "other",
    uploadedAt: object.uploaded.toISOString(),
  };
}

export async function listImageWorks(ownerId: string | null) {
  if (!ownerId) return [];
  const objects = await listArchiveObjects(galleryPrefix(ownerId));
  return objects.map(readImageWork).sort((left, right) =>
    right.uploadedAt.localeCompare(left.uploadedAt) || right.id.localeCompare(left.id),
  );
}

export async function findImageWork(ownerId: string | null, id: string) {
  if (!ownerId) return null;
  const object = await archiveBucket().head(galleryKey(ownerId, id));
  return object ? readImageWork(object) : null;
}
