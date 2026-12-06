import { getArchiveAccess } from "../archive/owner";
import { archiveBucket, listArchiveObjects } from "../archive/storage";
import { isWorkId } from "../gallery/catalog";
import { sectionWritingFormat, writingDate, type WritingChapter, type WritingContent, type WritingIndexEntry } from "./structure";
import { archivedConvenienceStoreBody, getWriting, writings } from "./works";

export type WritingSummary = {
  slug: string;
  title: string;
  subtitle?: string;
  genre: string;
  date: string;
  excerpt: string;
  addedAt: string;
  status?: string;
};

type WritingRecord = {
  work: WritingSummary;
  etag: string | null;
};

type PublishedWriting = WritingRecord & {
  content: WritingContent;
  note?: string;
  editId?: string;
};

function writingPrefix(ownerId: string) {
  return "writing/" + encodeURIComponent(ownerId) + "/";
}

export function writingKey(ownerId: string, slug: string) {
  return writingPrefix(ownerId) + slug;
}

export function isPublishedWritingSlug(slug: unknown): slug is string {
  return typeof slug === "string" && (isWorkId(slug) || Boolean(getWriting(slug)));
}

export function isWritingDeleted(object: R2Object) {
  return object.customMetadata?.deleted === "true";
}

export function readWritingSummary(object: R2Object): WritingSummary {
  const metadata = object.customMetadata;
  return {
    slug: object.key.slice(object.key.lastIndexOf("/") + 1),
    title: metadata?.title || "无题",
    subtitle: metadata?.subtitle?.trim() || undefined,
    genre: metadata?.genre || "",
    date: metadata?.date || writingDate(object.uploaded),
    excerpt: metadata?.excerpt || "",
    addedAt: metadata?.addedAt || object.uploaded.toISOString(),
    status: metadata?.status || undefined,
  };
}

export async function listWritingRecords(ownerId: string | null): Promise<WritingRecord[]> {
  const entries = new Map<string, WritingRecord>();
  for (const work of writings) {
    entries.set(work.slug, { work: { ...work, addedAt: work.date }, etag: null });
  }
  if (ownerId) {
    const objects = await listArchiveObjects(writingPrefix(ownerId));
    for (const object of objects) {
      const work = readWritingSummary(object);
      if (!isPublishedWritingSlug(work.slug)) continue;
      if (isWritingDeleted(object)) entries.delete(work.slug);
      else entries.set(work.slug, { work, etag: object.etag });
    }
  }
  return [...entries.values()].sort(({ work: left }, { work: right }) =>
    right.addedAt.localeCompare(left.addedAt) || right.slug.localeCompare(left.slug)
  );
}

export async function listWritings(ownerId: string | null): Promise<WritingSummary[]> {
  return (await listWritingRecords(ownerId)).map(({ work }) => work);
}

export async function deletePublishedWriting(ownerId: string, slug: string, etag: string | null) {
  const bucket = archiveBucket();
  const key = writingKey(ownerId, slug);
  const current = await bucket.head(key);
  if (current && isWritingDeleted(current)) return "deleted";
  if (!current && !getWriting(slug)) return "missing";
  if ((current?.etag ?? null) !== etag) return "conflict";

  // Leave a marker for migrated articles and retried first-time uploads.
  const deleted = await bucket.put(key, "", {
    customMetadata: { deleted: "true" },
    onlyIf: current ? { etagMatches: current.etag } : { etagDoesNotMatch: "*" },
  });
  if (deleted) return "deleted";
  const latest = await bucket.head(key);
  return latest && isWritingDeleted(latest) ? "deleted" : "conflict";
}

export async function readPublishedWriting(ownerId: string | null, slug: string): Promise<PublishedWriting | null> {
  if (!isPublishedWritingSlug(slug)) return null;

  const object = ownerId ? await archiveBucket().get(writingKey(ownerId, slug)) : null;
  if (object) {
    if (isWritingDeleted(object)) {
      await object.body.cancel();
      return null;
    }
    const metadata = object.customMetadata;
    const text = await object.text();
    // Saved edits include their revision in the object bytes so metadata-only
    // edits also produce a new ETag for the next conditional write.
    const content: WritingContent = metadata?.kind === "chaptered"
      ? { kind: "chaptered", chapters: (JSON.parse(text) as { chapters: WritingChapter[] }).chapters }
      : {
          kind: "single",
          body: metadata?.encoding === "json" ? (JSON.parse(text) as { body: string }).body : text,
          format: metadata?.format,
        };
    return { work: readWritingSummary(object), content, etag: object.etag, editId: metadata?.editId };
  }

  const original = getWriting(slug);
  if (!original) return null;
  return {
    work: { ...original, addedAt: original.date },
    content: { kind: "single", body: archivedConvenienceStoreBody, format: sectionWritingFormat },
    note: "旧站收录至此。",
    etag: null,
  };
}

export async function readWritingIndex(): Promise<WritingIndexEntry[]> {
  try {
    const { ownerId } = await getArchiveAccess();
    const works = await listWritings(ownerId);
    return works.map(({ slug, title }) => ({ slug, title }));
  } catch (error) {
    console.error("Could not read writing index.", error);
    return [];
  }
}
