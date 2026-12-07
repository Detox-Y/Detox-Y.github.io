import { getArchiveAccess } from "../../../archive/owner";
import { listArchiveObjects } from "../../../archive/storage";
import { readImageWork } from "../../../gallery/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const { ownerId } = await getArchiveAccess();
  const ownerPrefix = ownerId ? encodeURIComponent(ownerId) + "/" : null;
  const groups = ownerPrefix
    ? await Promise.all([
        listArchiveObjects("writing/" + ownerPrefix),
        listArchiveObjects("gallery/" + ownerPrefix),
      ])
    : [];
  const inventory = groups.flat()
    .sort((left, right) => left.key.localeCompare(right.key))
    .map((work) => {
      const metadata = work.key.startsWith("gallery/")
        ? { ...work.customMetadata, title: readImageWork(work).title }
        : work.customMetadata ?? {};
      return [
        work.key,
        work.etag,
        work.uploaded.toISOString(),
        Object.entries(metadata).sort(([left], [right]) => left.localeCompare(right)),
      ];
    });
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(inventory)),
  );
  const revision = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const imageBytes = (groups[1] ?? []).reduce((total, work) => total + work.size, 0);
  return Response.json({ revision, imageBytes }, { headers: { "Cache-Control": "no-store" } });
}
