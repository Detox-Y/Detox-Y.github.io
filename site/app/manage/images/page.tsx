import type { Metadata } from "next";
import { requireArchiveOwner } from "../../archive/owner";
import { galleryCategories, imagePagePath, imageUrl } from "../../gallery/catalog";
import { listImageWorks } from "../../gallery/storage";
import { SiteFrame } from "../../site-frame";
import { RemoveWork } from "../remove-work";

export const metadata: Metadata = { title: "管理图片作品" };
export const dynamic = "force-dynamic";

export default async function ManageImagesPage() {
  const { ownerId } = await requireArchiveOwner("/manage/images");
  const works = await listImageWorks(ownerId);

  return (
    <SiteFrame>
      <section className="managed-works">
        <a className="return-link" href="/manage">返回管理</a>
        <header className="page-heading heading-with-action">
          <div><h1>管理图片作品</h1></div>
          <a className="button button-primary" href="/gallery/new">上传新图片</a>
        </header>
        {works.length === 0 ? (
          <p className="managed-empty">还没有已上传的图片。</p>
        ) : (
          <ul className="managed-list">
            {works.map((work) => (
              <li key={work.id}>
                <div className="managed-image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(work.id)} alt="" width={76} height={62} loading="lazy" />
                  <div className="managed-work-copy">
                    {work.title && <h2>{work.title}</h2>}
                    <p>{galleryCategories[work.category]}</p>
                  </div>
                </div>
                <div className="managed-work-actions">
                  <a className="button button-secondary" href={imagePagePath(work.id)}>查看</a>
                  <RemoveWork kind="image" id={work.id} title={work.title} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SiteFrame>
  );
}
