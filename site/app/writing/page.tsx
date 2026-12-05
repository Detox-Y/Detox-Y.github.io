import type { Metadata } from "next";
import { getArchiveAccess } from "../archive/owner";
import { SiteFrame } from "../site-frame";
import { listWritings, type WritingSummary } from "./storage";

export const metadata: Metadata = {
  title: "文字仓库",
  description: "一些不想忘掉的故事开头、世界观设定和奇怪脑洞。",
};

export const dynamic = "force-dynamic";

export default async function WritingPage() {
  let works: WritingSummary[];
  let canManage = false;
  let readError = false;
  try {
    const access = await getArchiveAccess();
    canManage = access.canManage;
    works = await listWritings(access.ownerId);
  } catch (error) {
    console.error("Could not read writing archive.", error);
    works = await listWritings(null);
    readError = true;
  }

  return (
    <SiteFrame current="/writing">
      <header className="page-heading heading-with-action">
        <div>
          <h1>文字仓库</h1>
          <p>一些不想忘掉的故事开头、世界观设定和奇怪脑洞。<br />完结的、未完结的，什么都有。</p>
        </div>
        {canManage && <a className="button button-primary" href="/writing/new">增加文字新作</a>}
      </header>
      {readError && <p className="feedback" role="alert">暂时无法读取新收录的文章，请刷新页面。</p>}
      <div className="writing-list">
        {works.map((work) => (
          <article key={work.slug} className="writing-entry">
            <a className="writing-link" href={"/posts/" + work.slug}>
              <time dateTime={work.date}>{work.date.replaceAll("-", ".")}</time>
              <div className="writing-copy">
                {work.genre && <p className="entry-genre">{work.genre}</p>}
                <h2>{work.title}</h2>
                <p className="excerpt">{work.excerpt}</p>
              </div>
              {work.status && <span className="entry-status">{work.status}</span>}
            </a>
          </article>
        ))}
      </div>
    </SiteFrame>
  );
}
