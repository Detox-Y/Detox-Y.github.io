"use client";

import { Eye, Heading2, Upload } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { RemoveWork } from "../../manage/remove-work";
import {
  writingBodyLimit,
  writingChapterCountLimit,
  writingChapteredRequestLimit,
  writingExcerptLimit,
  writingGenreLimit,
  writingRequestLimit,
  writingSubtitleLimit,
  writingTitleLimit,
} from "../fields";
import { WritingReader } from "../reader";
import {
  sectionWritingFormat,
  writingBlocks,
  writingDate,
  type WritingChapter,
  type WritingContent,
  type WritingIndexEntry,
  type WritingKind,
} from "../structure";

const emptyDraft = { title: "", subtitle: "", genre: "", excerpt: "" };

type WritingEdit = {
  slug: string;
  etag: string | null;
  date: string;
  content: WritingContent;
  draft: typeof emptyDraft;
};

export function WritingForm({ index, editing }: { index: WritingIndexEntry[]; editing?: WritingEdit }) {
  const initial = editing?.content;
  const [draft, setDraft] = useState(editing?.draft ?? emptyDraft);
  const [kind, setKind] = useState<WritingKind>(initial?.kind ?? "single");
  const [singleBody, setSingleBody] = useState(initial?.kind === "single" ? initial.body : "");
  const [format, setFormat] = useState(initial?.kind === "single" ? initial.format ?? "plain" : sectionWritingFormat);
  const [chapters, setChapters] = useState<WritingChapter[]>(initial?.kind === "chaptered" ? initial.chapters : []);
  const [chapterId, setChapterId] = useState(initial?.kind === "chaptered" ? initial.chapters[0]?.id : undefined);
  const [preview, setPreview] = useState(false);
  const [reading, setReading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const formId = useId();
  const bodyId = useId();

  const chapter = kind === "chaptered" ? chapters.find(({ id }) => id === chapterId) ?? chapters[0] : undefined;
  const body = chapter?.body ?? singleBody;

  function update(field: keyof typeof emptyDraft, value: string) {
    requestId.current = null;
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function addChapter() {
    if (chapters.length >= writingChapterCountLimit) return;
    requestId.current = null;
    const next = { id: crypto.randomUUID(), title: "", body: "" };
    setChapters((current) => [...current, next]);
    setChapterId(next.id);
  }

  function selectKind(next: WritingKind) {
    setKind(next);
    setError("");
    requestId.current = null;
    if (next === "chaptered" && chapters.length === 0) addChapter();
  }

  function updateChapter(id: string, changes: Partial<Pick<WritingChapter, "title" | "body">>) {
    requestId.current = null;
    setChapters((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  function removeChapter() {
    if (!chapter || chapters.length < 2) return;
    if ((chapter.title.trim() || chapter.body.trim()) && !window.confirm("移除这一章及其正文？")) return;
    const position = chapters.findIndex(({ id }) => id === chapter.id);
    const remaining = chapters.filter(({ id }) => id !== chapter.id);
    requestId.current = null;
    setChapters(remaining);
    setChapterId(remaining[Math.min(position, remaining.length - 1)].id);
  }

  function updateBody(value: string) {
    if (chapter) updateChapter(chapter.id, { body: value });
    else {
      requestId.current = null;
      setSingleBody(value);
    }
  }

  function setSectionHeading() {
    const input = bodyInput.current;
    if (!input) return;
    const caret = input.selectionStart;
    const previousBreak = caret === 0 ? -1 : singleBody.lastIndexOf("\n", caret - 1);
    const nextBreak = singleBody.indexOf("\n", caret);
    const start = previousBreak + 1;
    const end = nextBreak === -1 ? singleBody.length : nextBreak;
    const line = singleBody.slice(start, end);
    const heading = "## " + line.trim().replace(/^##[ \t]*/, "");
    const next = singleBody.slice(0, start) + heading + singleBody.slice(end);
    if (next.length > writingBodyLimit) return;
    updateBody(next);
    setFormat(sectionWritingFormat);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 3, start + heading.length);
    });
  }

  async function importText(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setError("");
    if (!file.name.toLowerCase().endsWith(".txt") || file.size > writingRequestLimit) {
      setError("请选择大小在 1 MB 以内的 UTF-8 文本文件（.txt）。");
      return;
    }
    setReading(true);
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (text.length > writingBodyLimit) {
        setError("正文最多 120,000 个字符。");
        return;
      }
      const fileTitle = file.name.slice(0, -4).slice(0, writingTitleLimit);
      updateBody(text);
      if (chapter) {
        if (!chapter.title.trim()) updateChapter(chapter.id, { title: fileTitle });
      } else {
        setDraft((current) => current.title.trim() ? current : { ...current, title: fileTitle });
      }
    } catch {
      setError("无法读取文件。请将文件保存为 UTF-8，或直接粘贴正文。");
    } finally {
      setReading(false);
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (publishing || reading) return;
    if (kind === "chaptered") {
      const incomplete = chapters.findIndex((item) => !item.title.trim() || !item.body.trim());
      if (incomplete !== -1) {
        setChapterId(chapters[incomplete].id);
        setError("请填写第 " + (incomplete + 1) + " 章的章节标题和正文。");
        return;
      }
    }
    requestId.current ??= crypto.randomUUID();
    const content: WritingContent = kind === "chaptered"
      ? { kind, chapters }
      : { kind, body: singleBody, format };
    const identity = editing
      ? { id: editing.slug, etag: editing.etag, editId: requestId.current }
      : { id: requestId.current };
    const payload = JSON.stringify({ ...draft, ...content, ...identity });
    const limit = kind === "chaptered" ? writingChapteredRequestLimit : writingRequestLimit;
    if (new TextEncoder().encode(payload).byteLength > limit) {
      setError("作品超过大小限制。");
      return;
    }

    setError("");
    setPublishing(true);
    try {
      const response = await fetch("/api/writing", {
        method: editing ? "PUT" : "POST",
        headers: { "content-type": "application/json", "x-archive-action": "writing" },
        body: payload,
      });
      const result = await response.json().catch(() => null) as { error?: string; work?: { slug: string } } | null;
      if (response.ok && result?.work) {
        window.location.assign("/posts/" + result.work.slug);
        return;
      }
      setError(result?.error || "保存失败，请再试一次。");
    } catch {
      setError("保存失败，请再试一次。");
    }
    setPublishing(false);
  }

  if (preview) {
    const chapterEntries = chapters.map(({ id, title }, index) => ({ id, title: title.trim() || "第 " + (index + 1) + " 章" }));
    return (
      <WritingReader
        preview
        work={{
          slug: editing?.slug,
          title: draft.title.trim() || "未命名作品",
          subtitle: draft.subtitle.trim(),
          genre: draft.genre.trim(),
          date: editing?.date || writingDate(new Date()),
        }}
        blocks={writingBlocks(body, chapter ? undefined : format)}
        chapter={chapter ? {
          id: chapter.id,
          title: chapterEntries.find(({ id }) => id === chapter.id)!.title,
          entries: chapterEntries,
        } : undefined}
        onChapterSelect={(id) => {
          setChapterId(id);
          window.scrollTo({ top: 0 });
        }}
        index={index}
        returnControl={
          <div className="preview-controls">
            <button type="button" className="button button-secondary" onClick={() => setPreview(false)}>返回编辑</button>
            <span>预览</span>
          </div>
        }
      />
    );
  }

  return (
    <section className="writing-workbench">
      <header className="workbench-header">
        <div>
          <a className="return-link" href={editing ? "/manage/writing" : "/manage"}>返回管理</a>
          <h1>{editing ? "编辑文字作品" : "增加文字新作"}</h1>
        </div>
        <div className="workbench-actions">
          {editing && (
            <RemoveWork
              kind="writing"
              id={editing.slug}
              title={editing.draft.title}
              etag={editing.etag}
              returnTo="/manage/writing"
              disabled={publishing || reading}
            />
          )}
          <button type="button" className="button button-secondary" onClick={() => setPreview(true)} disabled={publishing || reading}>
            <Eye size={17} aria-hidden="true" /> 预览
          </button>
          <button type="submit" form={formId} className="button button-primary" disabled={publishing || reading}>
            {publishing ? "正在保存…" : editing ? "保存修改" : "发布作品"}
          </button>
        </div>
      </header>

      {error && <p className="feedback" role="alert">{error}</p>}
      <form id={formId} onSubmit={publish}>
        {!editing && (
          <fieldset className="writing-kind-picker" disabled={publishing || reading}>
            <legend>作品形式</legend>
            <label>
              <input type="radio" name="writing-kind" checked={kind === "single"} onChange={() => selectKind("single")} />
              <span>单篇</span>
            </label>
            <label>
              <input type="radio" name="writing-kind" checked={kind === "chaptered"} onChange={() => selectKind("chaptered")} />
              <span>中长篇</span>
            </label>
          </fieldset>
        )}

        <fieldset className="workbench-fields" disabled={publishing || reading}>
          <div className="writing-sheet">
            <div className="writing-sheet-heading">
              <label className="form-field">
                <span>作品标题</span>
                <input className="workbench-title" name="title" value={draft.title}
                  onChange={(event) => update("title", event.target.value)} maxLength={writingTitleLimit} required />
              </label>
              <label className="form-field">
                <span>副标题 <small>选填</small></span>
                <input name="subtitle" value={draft.subtitle}
                  onChange={(event) => update("subtitle", event.target.value)} maxLength={writingSubtitleLimit} />
              </label>
            </div>

            {chapter && (
              <div className="writing-chapters">
                <div className="writing-chapter-controls">
                  <h2>章节</h2>
                  <button type="button" className="button button-secondary" onClick={addChapter} disabled={chapters.length >= writingChapterCountLimit}>新增章节</button>
                </div>
                <ul className="writing-chapter-list">
                  {chapters.map((item, index) => (
                    <li key={item.id}>
                      <button type="button" className="chapter-select" aria-pressed={item.id === chapter.id}
                        onClick={() => setChapterId(item.id)}>
                        <span>第 {index + 1} 章</span>
                        {item.title.trim() && <strong>{item.title}</strong>}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="writing-chapter-heading">
                  <label className="form-field">
                    <span>章节标题</span>
                    <input name="chapter-title" value={chapter.title}
                      onChange={(event) => updateChapter(chapter.id, { title: event.target.value })}
                      maxLength={writingTitleLimit} required />
                  </label>
                  {chapters.length > 1 && (
                    <button type="button" className="text-button" onClick={removeChapter}>移除本章</button>
                  )}
                </div>
              </div>
            )}

            <div className="writing-sheet-controls">
              <label htmlFor={bodyId}>正文</label>
              <div className="writing-tools">
                {!chapter && (
                  <button type="button" className="text-button writing-tool" onClick={setSectionHeading}>
                    <Heading2 size={17} aria-hidden="true" /> 设为章节标题
                  </button>
                )}
                <button type="button" className="text-button writing-tool" onClick={() => fileInput.current?.click()}>
                  <Upload size={16} aria-hidden="true" /> 导入 TXT
                </button>
                <input ref={fileInput} type="file" accept=".txt,text/plain" onChange={importText} hidden />
              </div>
            </div>
            <textarea id={bodyId} key={chapter?.id ?? "single"} ref={bodyInput} name="body" className="workbench-body"
              rows={18} maxLength={writingBodyLimit} value={body} onChange={(event) => updateBody(event.target.value)} required />
            <div className="writing-sheet-footer">
              <span>{body.length.toLocaleString("zh-CN")} 字符</span>
            </div>
          </div>
          <div className="writing-details">
            <h2>作品信息</h2>
            <label className="form-field">
              <span>类型 <small>选填</small></span>
              <input name="genre" value={draft.genre} onChange={(event) => update("genre", event.target.value)}
                maxLength={writingGenreLimit} placeholder="例如，短篇小说" />
            </label>
            <label className="form-field">
              <span>简介 <small>选填</small></span>
              <textarea name="excerpt" rows={4} value={draft.excerpt} onChange={(event) => update("excerpt", event.target.value)}
                maxLength={writingExcerptLimit} placeholder="留空时截取正文开头" />
            </label>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
