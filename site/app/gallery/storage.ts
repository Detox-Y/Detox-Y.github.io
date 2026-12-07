import { env } from "cloudflare:workers";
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
  const id = object.key.slice(object.key.lastIndexOf("/") + 1);
  const savedTitle = metadata?.title?.trim() ?? "";
  // Match the known legacy upload by both ID and its saved filename.
  const title = env.ARCHIVE_LEGACY_IMAGE_TITLE === id + ":" + savedTitle ? "" : savedTitle;
  return {
    id,
    title,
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
