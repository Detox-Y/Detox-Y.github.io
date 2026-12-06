import { getArchiveAccess } from "../../archive/owner";
import { archiveBucket } from "../../archive/storage";
import { isWorkId } from "../../gallery/catalog";
import {
  writingBodyLimit,
  writingChapterCountLimit,
  writingChapteredRequestLimit,
  writingExcerptLimit,
  writingGenreLimit,
  writingRequestLimit,
  writingSubtitleLimit,
  writingTitleLimit,
} from "../../writing/fields";
import { deletePublishedWriting, isPublishedWritingSlug, isWritingDeleted, readPublishedWriting, readWritingSummary, writingKey } from "../../writing/storage";
import { normalizeWritingBody, sectionWritingFormat, type WritingChapter, type WritingContent } from "../../writing/structure";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return saveWriting(request, false);
}

export function PUT(request: Request) {
  return saveWriting(request, true);
}

export async function DELETE(request: Request) {
  const { user, ownerId, canManage } = await getArchiveAccess();
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  if (!canManage || !ownerId || request.headers.get("x-archive-action") !== "writing") {
    return Response.json({ error: "只有站点作者可以删除作品。" }, { status: 403 });
  }

  const data: unknown = await request.json().catch(() => null);
  if (!data || typeof data !== "object") {
    return Response.json({ error: "无法识别要删除的作品。" }, { status: 400 });
  }
  const { id, etag } = data as Record<string, unknown>;
  if (!isPublishedWritingSlug(id) || (etag !== null && typeof etag !== "string")) {
    return Response.json({ error: "无法识别作品版本，请刷新页面。" }, { status: 400 });
  }

  try {
    const result = await deletePublishedWriting(ownerId, id, etag);
    if (result === "missing") return Response.json({ error: "找不到这篇作品。" }, { status: 404 });
    if (result === "conflict") {
      return Response.json({ error: "作品已在另一个页面更新。请刷新页面后再删除。" }, { status: 409 });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Could not delete article.", error);
    return Response.json({ error: "暂时无法删除作品，请再试一次。" }, { status: 503 });
  }
}

function parseContent(data: Record<string, unknown>): WritingContent | null {
  if (data.kind === "chaptered") {
    if (!Array.isArray(data.chapters) || !data.chapters.length || data.chapters.length > writingChapterCountLimit) return null;
    const chapters: WritingChapter[] = [];
    const ids = new Set<string>();
    for (const item of data.chapters) {
      if (!item || typeof item !== "object") return null;
      const { id, title, body } = item as Record<string, unknown>;
      if (!isWorkId(id) || ids.has(id) || typeof title !== "string" || !title.trim() || title.length > writingTitleLimit
        || typeof body !== "string" || !body.trim() || body.length > writingBodyLimit) return null;
      chapters.push({ id, title: title.trim(), body: normalizeWritingBody(body) });
      ids.add(id);
    }
    return { kind: "chaptered", chapters };
  }

  if (data.kind !== undefined && data.kind !== "single") return null;
  const body = data.body;
  if (typeof body !== "string" || !body.trim() || body.length > writingBodyLimit) return null;
  return {
    kind: "single",
    body: normalizeWritingBody(body),
    format: data.format === sectionWritingFormat ? sectionWritingFormat : "plain",
  };
}

async function saveWriting(request: Request, isEdit: boolean) {
  const { user, ownerId, canManage } = await getArchiveAccess();
  if (!user) return Response.json({ error: "请先登录。" }, { status: 401 });
  if (!canManage || !ownerId || request.headers.get("x-archive-action") !== "writing") {
    return Response.json({ error: "只有站点作者可以保存文章。" }, { status: 403 });
  }
  const requestSize = Number(request.headers.get("content-length"));
  if (requestSize > writingChapteredRequestLimit) {
    return Response.json({ error: "作品超过大小限制。" }, { status: 413 });
  }

  let data: unknown;
  try {
    data = await request.json();
  } catch {
    return Response.json({ error: "无法读取文章，请再试一次。" }, { status: 400 });
  }
  if (!data || typeof data !== "object") {
    return Response.json({ error: "请填写标题和正文。" }, { status: 400 });
  }
  const fields = data as Record<string, unknown>;
  const { id, title, subtitle, genre, excerpt, etag, editId } = fields;
  if (!isPublishedWritingSlug(id) || (!isEdit && !isWorkId(id)) || typeof title !== "string" || !title.trim()) {
    return Response.json({ error: "请填写作品标题。" }, { status: 400 });
  }
  if (isEdit && (!isWorkId(editId) || (etag !== null && typeof etag !== "string"))) {
    return Response.json({ error: "无法识别作品版本，请重新打开编辑页。" }, { status: 400 });
  }
  if (title.length > writingTitleLimit
    || (typeof subtitle === "string" && subtitle.length > writingSubtitleLimit)
    || (typeof genre === "string" && genre.length > writingGenreLimit)
    || (typeof excerpt === "string" && excerpt.length > writingExcerptLimit)) {
    return Response.json({ error: "请检查标题、副标题、类型和简介的长度。" }, { status: 400 });
  }
  const content = parseContent(fields);
  if (!content) {
    const error = fields.kind === "chaptered"
      ? "请检查各章的标题和正文。每章正文最多 120,000 个字符。"
      : "请填写正文，正文最多 120,000 个字符。";
    return Response.json({ error }, { status: 400 });
  }
  if (content.kind === "single" && requestSize > writingRequestLimit) {
    return Response.json({ error: "单篇作品超过大小限制。" }, { status: 413 });
  }
  const excerptText = content.kind === "chaptered"
    ? content.chapters[0].body
    : content.format === sectionWritingFormat ? content.body.replace(/^##[ \t]+/gm, "") : content.body;
  const snippet = excerptText.trim().replace(/\s+/g, " ");
  const summary = typeof excerpt === "string" ? excerpt.trim() : "";

  try {
    const current = isEdit ? await readPublishedWriting(ownerId, id) : null;
    if (isEdit && !current) return Response.json({ error: "找不到这篇作品。" }, { status: 404 });
    if (current && current.editId === editId && editId) return Response.json({ work: current.work });
    if (current && current.etag !== etag) return editConflict();
    if (current && current.content.kind !== content.kind) {
      return Response.json({ error: "作品类型已确定，请重新打开编辑页。" }, { status: 400 });
    }

    const metadata: Record<string, string> = {
      title: title.trim(),
      subtitle: typeof subtitle === "string" ? subtitle.trim() : "",
      kind: content.kind,
      genre: typeof genre === "string" ? genre.trim() : "",
      excerpt: summary || (snippet.length > 132 ? snippet.slice(0, 132) + "…" : snippet),
    };
    if (content.kind === "single" && content.format) metadata.format = content.format;
    if (current && typeof editId === "string") {
      metadata.editId = editId;
      metadata.date = current.work.date;
      metadata.addedAt = current.work.addedAt;
      if (current.work.status) metadata.status = current.work.status;
    }

    let storedBody: string;
    if (content.kind === "chaptered") {
      metadata.encoding = "json";
      storedBody = JSON.stringify({ chapters: content.chapters, editId });
    } else if (current) {
      metadata.encoding = "json";
      storedBody = JSON.stringify({ body: content.body, editId });
    } else {
      storedBody = content.body;
    }

    const bucket = archiveBucket();
    const key = writingKey(ownerId, id);
    const stored = await bucket.put(key, storedBody, {
      httpMetadata: { contentType: metadata.encoding ? "application/json" : "text/plain; charset=utf-8" },
      customMetadata: metadata,
      onlyIf: current?.etag ? { etagMatches: current.etag } : { etagDoesNotMatch: "*" },
    });
    if (stored) return Response.json({ work: readWritingSummary(stored) }, { status: isEdit ? 200 : 201 });
    const updated = await bucket.head(key);
    if (updated && isWritingDeleted(updated)) {
      return Response.json({ error: "这篇作品已删除。" }, { status: 409 });
    }
    if (isEdit && updated?.customMetadata?.editId !== editId) return editConflict();
    if (!updated) throw new Error("Published article is missing.");
    return Response.json({ work: readWritingSummary(updated) });
  } catch (error) {
    console.error("Could not save article.", error);
    return Response.json({ error: "暂时无法保存，请再试一次。" }, { status: 503 });
  }
}

function editConflict() {
  return Response.json({ error: "这篇作品在另一个页面更新过。请复制当前修改，再重新打开编辑页。" }, { status: 409 });
}
