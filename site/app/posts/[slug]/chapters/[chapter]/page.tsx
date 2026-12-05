import type { Metadata } from "next";
import { postMetadata, WritingPostPage } from "../../../../writing/post-page";

export const dynamic = "force-dynamic";

type ChapterProps = { params: Promise<{ slug: string; chapter: string }> };

export async function generateMetadata({ params }: ChapterProps): Promise<Metadata> {
  const { slug, chapter } = await params;
  return postMetadata(slug, chapter);
}

export default async function ChapterPage({ params }: ChapterProps) {
  const { slug, chapter } = await params;
  return <WritingPostPage slug={slug} chapterId={chapter} />;
}
