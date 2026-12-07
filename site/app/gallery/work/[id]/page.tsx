import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getArchiveAccess } from "../../../archive/owner";
import { RemoveWork } from "../../../manage/remove-work";
import { SiteFrame } from "../../../site-frame";
import { galleryCategories, galleryPath, imageUrl, isWorkId } from "../../catalog";
import { findImageWork } from "../../storage";

export const dynamic = "force-dynamic";

type ImagePageProps = { params: Promise<{ id: string }> };

const getWork = cache(async (id: string) => {
  if (!isWorkId(id)) return null;
  const { ownerId } = await getArchiveAccess();
  return findImageWork(ownerId, id);
});

export async function generateMetadata({ params }: ImagePageProps): Promise<Metadata> {
  const work = await getWork((await params).id);
  return work ? { title: work.title || "图片作品", description: work.caption } : {};
}

export default async function ImagePage({ params }: ImagePageProps) {
  const work = await getWork((await params).id);
  if (!work) notFound();
  const { canManage } = await getArchiveAccess();
  const category = galleryCategories[work.category];

  return (
    <SiteFrame current="/gallery">
      <article className="image-reader">
        <a className="return-link" href={galleryPath(work.category)}>返回{category}</a>
        {(work.title || canManage) && (
          <header className={canManage ? "page-heading heading-with-action" : "page-heading"}>
            {work.title && <h1>{work.title}</h1>}
            {canManage && <RemoveWork kind="image" id={work.id} title={work.title} returnTo="/manage/images" />}
          </header>
        )}
        <figure className="image-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl(work.id)} alt={work.title || "图片作品"} fetchPriority="high" />
          {work.caption && <figcaption>{work.caption}</figcaption>}
        </figure>
      </article>
    </SiteFrame>
  );
}
