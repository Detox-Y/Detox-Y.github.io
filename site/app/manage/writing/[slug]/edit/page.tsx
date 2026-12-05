import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireArchiveOwner } from "../../../../archive/owner";
import { SiteFrame } from "../../../../site-frame";
import { WritingForm } from "../../../../writing/new/writing-form";
import { readPublishedWriting, readWritingIndex } from "../../../../writing/storage";

export const metadata: Metadata = { title: "编辑文字作品" };
export const dynamic = "force-dynamic";

type EditWritingProps = { params: Promise<{ slug: string }> };

export default async function EditWritingPage({ params }: EditWritingProps) {
  const { slug } = await params;
  const returnTo = "/manage/writing/" + encodeURIComponent(slug) + "/edit";
  const { ownerId } = await requireArchiveOwner(returnTo);
  const article = await readPublishedWriting(ownerId, slug);
  if (!article) notFound();

  return (
    <SiteFrame current="/writing">
      <WritingForm
        index={await readWritingIndex()}
        editing={{
          slug,
          etag: article.etag,
          date: article.work.date,
          content: article.content,
          draft: {
            title: article.work.title,
            subtitle: article.work.subtitle || "",
            genre: article.work.genre,
            excerpt: article.work.excerpt,
          },
        }}
      />
    </SiteFrame>
  );
}
