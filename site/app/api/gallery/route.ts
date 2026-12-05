import { getArchiveAccess } from "../../archive/owner";
import { archiveBucket } from "../../archive/storage";
import { imageFileLimit, isGalleryCategory, isWorkId } from "../../gallery/catalog";
import { galleryKey, readImageWork } from "../../gallery/storage";

export const dynamic = "force-dynamic";

function detectImageType(bytes: Uint8Array): string | null {
  const startsWith = (prefix: number[]) => prefix.every((byte, index) => bytes[index] === byte);
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) return "image/png";
  const header = new TextDecoder().decode(bytes);
  if (header.startsWith("GIF87a") || header.startsWith("GIF89a")) return "image/gif";
  if (startsWith([82, 73, 70, 70]) && new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export async function POST(request: Request) {
  const { user, ownerId, canManage } = await getArchiveAccess();
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  // Browsers cannot send this header in a cross-origin form submission.
  if (!canManage || !ownerId || request.headers.get("x-archive-action") !== "gallery") {
    return Response.json({ error: "只有站点作者可以上传作品。" }, { status: 403 });
  }

  const tooLarge = () => Response.json({ error: "图片大小需在 15 MB 以内。" }, { status: 413 });
  if (Number(request.headers.get("content-length")) > imageFileLimit + 64 * 1024) {
    return tooLarge();
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "无法读取上传的图片，请重新选择。" }, { status: 400 });
  }
  const file = form.get("image");
  const id = form.get("id");
  const category = form.get("category");
  if (!isWorkId(id) || !isGalleryCategory(category) || !(file instanceof File) || file.size === 0) {
    return Response.json({ error: "请选择图片和分类。" }, { status: 400 });
  }
  if (file.size > imageFileLimit) return tooLarge();

  const givenTitle = form.get("title");
  const givenCaption = form.get("caption");
  const filename = file.name.replace(/\.[^.]+$/, "").trim();
  const title = (typeof givenTitle === "string" ? givenTitle.trim() : "")
    || filename.slice(0, 100) || "未命名作品";
  const caption = typeof givenCaption === "string" ? givenCaption.trim() : "";
  if (title.length > 100 || caption.length > 300) {
    return Response.json({ error: "标题限 100 字，说明限 300 字。" }, { status: 400 });
  }

  const data = await file.arrayBuffer();
  const contentType = detectImageType(new Uint8Array(data, 0, Math.min(12, data.byteLength)));
  if (!contentType) {
    return Response.json({ error: "请选择 JPG、PNG、WebP 或 GIF 图片。" }, { status: 415 });
  }

  try {
    const bucket = archiveBucket();
    const key = galleryKey(ownerId, id);
    const stored = await bucket.put(key, data, {
      httpMetadata: { contentType },
      customMetadata: { title, caption, category },
      onlyIf: { etagDoesNotMatch: "*" },
    });
    const work = stored ?? await bucket.head(key);
    if (!work) throw new Error("Uploaded image is missing.");
    return Response.json({ work: readImageWork(work) }, { status: stored ? 201 : 200 });
  } catch (error) {
    console.error("Could not store gallery image.", error);
    return Response.json({ error: "暂时无法保存图片，请再试一次。" }, { status: 503 });
  }
}
