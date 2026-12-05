import type { Metadata } from "next";
import { requireArchiveOwner } from "../../archive/owner";
import { SiteFrame } from "../../site-frame";
import { galleryPath, isGalleryCategory } from "../catalog";
import { UploadImage } from "./upload-image";

export const metadata: Metadata = { title: "上传图片作品" };
export const dynamic = "force-dynamic";

type UploadPageProps = { searchParams: Promise<{ category?: string | string[] }> };

export default async function UploadPage({ searchParams }: UploadPageProps) {
  const { category } = await searchParams;
  const selected = isGalleryCategory(category) ? category : undefined;
  const returnPath = selected ? "/gallery/new?category=" + selected : "/gallery/new";
  await requireArchiveOwner(returnPath);

  return (
    <SiteFrame current="/gallery">
      <section className="author-page">
        <a className="return-link" href={galleryPath(selected)}>返回图片作品</a>
        <header className="page-heading"><h1>上传图片作品</h1></header>
        <UploadImage category={selected ?? "photo"} />
      </section>
    </SiteFrame>
  );
}
