import { getArchiveAccess } from "../../../archive/owner";
import { archiveBucket } from "../../../archive/storage";
import { isWorkId } from "../../../gallery/catalog";
import { galleryKey } from "../../../gallery/storage";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const [{ id }, { ownerId }] = await Promise.all([params, getArchiveAccess()]);
  if (!ownerId || !isWorkId(id)) return new Response(null, { status: 404 });

  try {
    const object = await archiveBucket().get(galleryKey(ownerId, id));
    if (!object) return new Response(null, { status: 404 });

    const headers = new Headers({
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
      etag: object.httpEtag,
    });
    object.writeHttpMetadata(headers);
    if (request.headers.get("if-none-match") === object.httpEtag) {
      await object.body.cancel();
      return new Response(null, { status: 304, headers });
    }
    headers.set("content-length", String(object.size));
    return new Response(object.body, { headers });
  } catch (error) {
    console.error("Could not read gallery image.", error);
    return new Response(null, { status: 503 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const [{ id }, { user, ownerId, canManage }] = await Promise.all([params, getArchiveAccess()]);
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  if (!canManage || !ownerId || request.headers.get("x-archive-action") !== "gallery") {
    return Response.json({ error: "只有站点作者可以移除作品。" }, { status: 403 });
  }
  if (!isWorkId(id)) return Response.json({ error: "无法移除图片。" }, { status: 400 });

  try {
    await archiveBucket().delete(galleryKey(ownerId, id));
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Could not remove gallery image.", error);
    return Response.json({ error: "暂时无法移除图片，请再试一次。" }, { status: 503 });
  }
}
