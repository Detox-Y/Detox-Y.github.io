import { BookOpen, ImagePlus, Images, NotebookPen } from "lucide-react";
import type { Metadata } from "next";
import { requireArchiveOwner } from "../archive/owner";
import { SiteFrame } from "../site-frame";

export const metadata: Metadata = { title: "管理" };
export const dynamic = "force-dynamic";

export default async function ManagePage() {
  await requireArchiveOwner("/manage");

  return (
    <SiteFrame>
      <section className="author-dashboard">
        <header className="page-heading"><h1>管理</h1></header>
        <section className="manage-section" aria-labelledby="new-works">
          <h2 id="new-works">新增作品</h2>
          <div className="author-choices">
            <a className="author-choice" href="/writing/new">
              <NotebookPen size={23} aria-hidden="true" />
              <h3>增加文字新作</h3>
            </a>
            <a className="author-choice" href="/gallery/new">
              <ImagePlus size={23} aria-hidden="true" />
              <h3>上传新图片</h3>
            </a>
          </div>
        </section>
        <section className="manage-section" aria-labelledby="existing-works">
          <h2 id="existing-works">已有作品</h2>
          <div className="author-choices">
            <a className="author-choice" href="/manage/writing">
              <BookOpen size={23} aria-hidden="true" />
              <h3>管理文字作品</h3>
            </a>
            <a className="author-choice" href="/manage/images">
              <Images size={23} aria-hidden="true" />
              <h3>管理图片作品</h3>
            </a>
          </div>
        </section>
      </section>
    </SiteFrame>
  );
}
