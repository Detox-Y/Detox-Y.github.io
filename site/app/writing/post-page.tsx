import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getArchiveAccess } from "../archive/owner";
import { SiteFrame } from "../site-frame";
import { WritingReader } from "./reader";
import { isPublishedWritingSlug, readPublishedWriting, readWritingIndex } from "./storage";
import { writingBlocks } from "./structure";
import { getWriting } from "./works";

const loadArticle = cache(async (slug: string) => {
  if (!isPublishedWritingSlug(slug)) return null;
  try {
    const { ownerId } = await getArchiveAccess();
    return await readPublishedWriting(ownerId, slug);
  } catch (error) {
    if (!getWriting(slug)) throw error;
    return readPublishedWriting(null, slug);
  }
});

export async function postMetadata(slug: string, chapterId?: string): Promise<Metadata> {
  const article = await loadArticle(slug);
  if (!article) return {};

  if (chapterId && article.content.kind === "chaptered") {
    const chapter = article.content.chapters.find(({ id }) => id === chapterId);
    if (chapter) return { title: chapter.title + " · " + article.work.title, description: article.work.excerpt };
  }

  return { title: article.work.title, description: article.work.excerpt };
}

export async function WritingPostPage({ slug, chapterId }: { slug: string; chapterId?: string }) {
  const article = await loadArticle(slug);
  if (!article) notFound();

  const { work, content, note } = article;
  const chapter = content.kind === "chaptered"
    ? chapterId ? content.chapters.find(({ id }) => id === chapterId) : content.chapters[0]
    : undefined;
  if ((chapterId || content.kind === "chaptered") && !chapter) notFound();

  const blocks = content.kind === "single" ? writingBlocks(content.body, content.format) : writingBlocks(chapter?.body ?? "");
  const chapterIndex = content.kind === "chaptered" && chapter ? {
    id: chapter.id,
    title: chapter.title,
    entries: content.chapters.map(({ id, title }) => ({ id, title })),
  } : undefined;

  return (
    <SiteFrame current="/writing">
      <WritingReader work={work} blocks={blocks} index={await readWritingIndex()} note={note} chapter={chapterIndex} />
    </SiteFrame>
  );
}
