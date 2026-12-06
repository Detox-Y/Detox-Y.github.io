import { getArchiveAccess } from "../../../archive/owner";
import { listArchiveObjects } from "../../../archive/storage";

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
    .map((work) => [
      work.key,
      work.etag,
      work.uploaded.toISOString(),
      Object.entries(work.customMetadata ?? {}).sort(([left], [right]) => left.localeCompare(right)),
    ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(inventory)),
  );
  const revision = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const imageBytes = (groups[1] ?? []).reduce((total, work) => total + work.size, 0);
  return Response.json({ revision, imageBytes }, { headers: { "Cache-Control": "no-store" } });
}
