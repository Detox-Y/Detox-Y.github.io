import { env } from "cloudflare:workers";

export function archiveBucket() {
  if (!env.BUCKET) throw new Error("Archive storage binding is missing.");
  return env.BUCKET;
}

export async function listArchiveObjects(prefix: string) {
  const bucket = archiveBucket();
  const objects: R2Object[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, include: ["customMetadata"], cursor });
    objects.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return objects;
}
