import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { postMetadata, WritingPostPage } from "../../writing/post-page";

export const dynamic = "force-dynamic";

type ArticleProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ArticleProps): Promise<Metadata> {
  return postMetadata((await params).slug);
}

export default async function ArticlePage({ params }: ArticleProps) {
  const { slug } = await params;
  if (slug === "Article1" || slug === "article1") redirect("/posts/article1.html");
  return <WritingPostPage slug={slug} />;
}
