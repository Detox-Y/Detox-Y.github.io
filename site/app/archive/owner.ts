import { env } from "cloudflare:workers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { chatGPTSignInPath, getChatGPTUser } from "../chatgpt-auth";
import { archiveBucket } from "./storage";

const ownerRecordKey = "archive/owner";

export const getArchiveAccess = cache(async () => {
  const bucket = archiveBucket();
  const [user, record] = await Promise.all([getChatGPTUser(), bucket.head(ownerRecordKey)]);
  let ownerId = record?.customMetadata?.userId ?? null;

  // Only the email of the Site owner can establish the durable Site-scoped identity.
  const ownerEmail = env.ARCHIVE_OWNER_EMAIL?.trim().toLowerCase();
  if (!record && user && ownerEmail && user.email.toLowerCase() === ownerEmail) {
    const created = await bucket.put(ownerRecordKey, "", {
      customMetadata: { userId: user.userId },
      onlyIf: { etagDoesNotMatch: "*" },
    });
    const saved = created ?? (await bucket.head(ownerRecordKey));
    ownerId = saved?.customMetadata?.userId ?? null;
  }

  return { user, ownerId, canManage: ownerId !== null && user?.userId === ownerId };
});

export async function requireArchiveOwner(returnTo: string) {
  const access = await getArchiveAccess();
  if (!access.user) redirect(chatGPTSignInPath(returnTo));
  if (!access.canManage || !access.ownerId) notFound();
  return { ...access, ownerId: access.ownerId };
}
