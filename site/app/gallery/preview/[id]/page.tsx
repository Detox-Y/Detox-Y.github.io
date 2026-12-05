import { notFound } from "next/navigation";
import { SiteFrame } from "../../../site-frame";
import { homePreviews } from "../../home-previews";

type PreviewProps = { params: Promise<{ id: string }> };

export default async function HomeImagePreview({ params }: PreviewProps) {
  const { id } = await params;
  const image = homePreviews.find((item) => item.id === id);
  if (!image) notFound();

  return (
    <SiteFrame current="/gallery">
      <article className="image-reader">
        <a className="return-link" href="/">返回首页</a>
        <header className="page-heading">
          <h1>{image.title}</h1>
          <p>首页预览</p>
        </header>
        <figure className="image-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.src} alt={image.title} fetchPriority="high" />
        </figure>
      </article>
    </SiteFrame>
  );
}
