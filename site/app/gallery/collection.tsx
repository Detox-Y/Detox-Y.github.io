import { ImagePlus } from "lucide-react";
import { getArchiveAccess } from "../archive/owner";
import { SiteFrame } from "../site-frame";
import { galleryCategories, galleryPath, type GalleryCategory, type ImageWork } from "./catalog";
import { Gallery } from "./gallery";
import { listImageWorks } from "./storage";

const sections = Object.entries(galleryCategories) as [GalleryCategory, string][];

export async function Collection({ category }: { category?: GalleryCategory }) {
  const title = category ? galleryCategories[category] : "图片作品";
  let works: ImageWork[] = [];
  let canManage = false;
  let readError = false;
  try {
    const access = await getArchiveAccess();
    canManage = access.canManage;
    const items = await listImageWorks(access.ownerId);
    works = category ? items.filter((work) => work.category === category) : items;
  } catch (error) {
    console.error("Could not read gallery.", error);
    readError = true;
  }

  return (
    <SiteFrame current="/gallery">
      <header className="page-heading">
        <h1>{title}</h1>
        {!category && <p>摄影、绘画与其他图像。</p>}
      </header>
      <section className="gallery" aria-label={title + "图库"}>
        <div className="gallery-controls">
          <nav className="gallery-filters" aria-label="图片分类">
            <a href="/gallery" aria-current={category ? undefined : "page"}>全部</a>
            {sections.map(([value, label]) => (
              <a key={value} href={galleryPath(value)} aria-current={category === value ? "page" : undefined}>
                {label}
              </a>
            ))}
          </nav>
          {canManage && (
            <a className="button button-primary upload-button" href={category ? "/gallery/new?category=" + category : "/gallery/new"}>
              <ImagePlus size={17} aria-hidden="true" /> 上传作品
            </a>
          )}
        </div>
        {readError ? (
          <p className="feedback" role="alert">暂时无法读取作品，请刷新页面。</p>
        ) : (
          <Gallery key={category ?? "all"} initialWorks={works} canManage={canManage} category={category} />
        )}
      </section>
    </SiteFrame>
  );
}
