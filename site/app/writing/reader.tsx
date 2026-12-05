"use client";

import { PanelRightClose, PanelRightOpen } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { writingChapterPath, type WritingBlock, type WritingIndexEntry } from "./structure";

type ReaderWork = {
  slug?: string;
  title: string;
  subtitle?: string;
  genre?: string;
  date?: string;
  status?: string;
};

type ReaderChapter = {
  id: string;
  title: string;
  entries: { id: string; title: string }[];
};

type WritingReaderProps = {
  work: ReaderWork;
  blocks: WritingBlock[];
  index: WritingIndexEntry[];
  note?: string;
  chapter?: ReaderChapter;
  onChapterSelect?: (id: string) => void;
  preview?: boolean;
  returnControl?: ReactNode;
};

export function WritingReader({ work, blocks, index, note, chapter, onChapterSelect, preview, returnControl }: WritingReaderProps) {
  const [reading, setReading] = useState(false);
  const indexId = useId();
  const headingId = useId();
  const sections = blocks.filter((block) => block.kind === "section");
  const subtitle = work.subtitle?.trim();
  const workInIndex = index.some(({ slug }) => slug === work.slug);
  const slug = work.slug;
  const chapterLinks = chapter && (
    <ul className="reader-chapters" aria-label="章节">
      {chapter.entries.map((entry) => (
        <li key={entry.id}>
          {entry.id === chapter.id
            ? <span aria-current="page">{entry.title}</span>
            : onChapterSelect
              ? <button type="button" onClick={() => onChapterSelect(entry.id)}>{entry.title}</button>
              : slug && <a href={writingChapterPath(slug, entry.id)}>{entry.title}</a>}
        </li>
      ))}
    </ul>
  );

  return (
    <article className="writing-reader" aria-labelledby={headingId} data-reading={reading}>
      <div className="reader-toolbar">
        {returnControl || <a className="return-link" href="/writing">返回文字仓库</a>}
        <button
          className="button button-secondary reader-toggle"
          type="button"
          aria-controls={indexId}
          aria-expanded={!reading}
          onClick={() => setReading(!reading)}
        >
          {reading ? <PanelRightOpen size={17} aria-hidden="true" /> : <PanelRightClose size={17} aria-hidden="true" />}
          {reading ? "展开索引" : "隐藏索引"}
        </button>
      </div>
      <div className="reader-layout">
        <div className="reader-copy">
          <header className="reader-header">
            {work.genre && <p className="entry-genre">{work.genre}</p>}
            <h1 id={headingId}>{work.title}</h1>
            {subtitle && <p className="reader-subtitle">{subtitle}</p>}
            {(work.date || work.status) && (
              <p className="reader-meta">
                {work.date && <time dateTime={work.date}>{work.date}</time>}
                {work.status && <span>{work.status}</span>}
              </p>
            )}
          </header>
          <div className="reader-body">
            {chapter && <h2 className="reader-chapter-title">{chapter.title}</h2>}
            {blocks.map((block, position) => (
              block.kind === "section"
                ? <h2 id={block.id} key={block.id} className="reader-section">{block.text}</h2>
                : <div className="published-prose" key={position}>{block.text}</div>
            ))}
            {note && <p className="reader-note">{note}</p>}
          </div>
        </div>

        <aside id={indexId} className="reader-index" aria-hidden={reading} inert={reading}>
          <div className="reader-index-content">
            <h2>作品索引</h2>
            {sections.length > 0 && (
              <nav aria-label="本文目录" className="reader-index-group">
                <p className="reader-index-label">本文目录</p>
                <ul>
                  {sections.map((section) => (
                    <li key={section.id}><a href={"#" + section.id}>{section.text}</a></li>
                  ))}
                </ul>
              </nav>
            )}
            <nav aria-label="文字作品" className="reader-index-group">
              {sections.length > 0 && <p className="reader-index-label">文字作品</p>}
              <ul>
                {!workInIndex && <li><span aria-current="true">{work.title}</span>{chapterLinks}</li>}
                {index.map((entry) => (
                  <li key={entry.slug}>
                    {entry.slug === slug ? (
                      <>
                        <span aria-current={chapter ? "true" : "page"}>{work.title}</span>
                        {chapterLinks}
                      </>
                    ) : preview ? (
                      <a href={"/posts/" + entry.slug} target="_blank" rel="noreferrer">{entry.title}</a>
                    ) : (
                      <a href={"/posts/" + entry.slug}>{entry.title}</a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>
      </div>
    </article>
  );
}
