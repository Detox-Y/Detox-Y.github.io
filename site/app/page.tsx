import { getArchiveAccess } from "./archive/owner";
import { imagePagePath, imageUrl } from "./gallery/catalog";
import { homePreviewPath, homePreviews } from "./gallery/home-previews";
import { listImageWorks } from "./gallery/storage";
import { SiteFrame } from "./site-frame";
import { listWritings } from "./writing/storage";

export const dynamic = "force-dynamic";

async function recentWorks() {
  const ownerId = await getArchiveAccess().then((access) => access.ownerId).catch((error: unknown) => {
    console.error("Could not read archive identity.", error);
    return undefined;
  });
  if (ownerId === undefined) return { text: [], images: [] };
  const [text, images] = await Promise.all([
    listWritings(ownerId).catch((error: unknown) => {
      console.error("Could not read recent articles.", error);
      return [];
    }),
    listImageWorks(ownerId).catch((error: unknown) => {
      console.error("Could not read recent images.", error);
      return [];
    }),
  ]);
  return { text: text.slice(0, 3), images: images.slice(0, 3) };
}

export default async function Home() {
  const recent = await recentWorks();
  const previews = recent.images.length
    ? recent.images.map((work) => ({
        title: work.title,
        href: imagePagePath(work.id),
        src: imageUrl(work.id),
      }))
    : homePreviews.map((image) => ({ title: image.title, href: homePreviewPath(image.id), src: image.src }));

  return (
    <SiteFrame current="/">
      <section className="home-hero">
        <div className="hero-copy">
          <div className="hero-rule" aria-hidden="true" />
          <h1>作品档案</h1>
          <p>写下的、拍下的、画下的，都放在这里。</p>
          <div className="hero-links">
            <a className="button button-primary" href="/writing">浏览文字</a>
            <a className="button button-secondary" href="/gallery">浏览图片</a>
          </div>
        </div>
        <div className="hero-art">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/archive-cover.webp" alt="" width="1440" height="960" fetchPriority="high" />
        </div>
      </section>

      <div className="home-index">
        <section aria-labelledby="writing-index">
          <div className="index-heading">
            <h2 id="writing-index">文字仓库</h2>
            <a href="/writing">全部文字</a>
          </div>
          {recent.text.length > 0 && (
            <ul className="index-list">
              {recent.text.map((work) => (
                <li key={work.slug}>
                  <a href={"/posts/" + work.slug}>
                    <span>{work.title}</span>
                    <time dateTime={work.date}>{work.date.replaceAll("-", ".")}</time>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        {previews.length > 0 && (
          <ul className="home-preview-grid" aria-label={recent.images.length ? "最新图片" : "首页图片预览"}>
            {previews.map((image) => (
              <li key={image.href}>
                <a href={image.href} className="image-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.src} alt={image.title || "图片作品"} width="320" height="240" loading="lazy" decoding="async" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SiteFrame>
  );
}
