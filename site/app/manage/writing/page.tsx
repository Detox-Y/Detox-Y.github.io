import type { Metadata } from "next";
import { requireArchiveOwner } from "../../archive/owner";
import { SiteFrame } from "../../site-frame";
import { listWritings } from "../../writing/storage";

export const metadata: Metadata = { title: "管理文字作品" };
export const dynamic = "force-dynamic";

export default async function ManageWritingPage() {
  const { ownerId } = await requireArchiveOwner("/manage/writing");
  const works = await listWritings(ownerId);

  return (
    <SiteFrame>
      <section className="managed-works">
        <a className="return-link" href="/manage">返回管理</a>
        <header className="page-heading heading-with-action">
          <div><h1>管理文字作品</h1></div>
          <a className="button button-primary" href="/writing/new">增加文字新作</a>
        </header>
        <ul className="managed-list">
          {works.map((work) => (
            <li key={work.slug}>
              <div className="managed-work-copy">
                <h2>{work.title}</h2>
                <time dateTime={work.date}>{work.date}</time>
              </div>
              <div className="managed-work-actions">
                <a className="button button-secondary" href={"/posts/" + work.slug}>查看</a>
                <a className="button button-secondary" href={"/manage/writing/" + work.slug + "/edit"}>编辑</a>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </SiteFrame>
  );
}
