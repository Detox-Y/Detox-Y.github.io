"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  galleryCategories,
  galleryPath,
  imageFileAccept,
  imageFileLimit,
  imagePagePath,
  type GalleryCategory,
  type ImageWork,
} from "../catalog";

export function UploadImage({ category }: { category: GalleryCategory }) {
  const uploadId = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    if (!(file instanceof File) || !file.size) {
      setError("请先选择一张图片。");
      return;
    }
    if (file.size > imageFileLimit) {
      setError("图片大小需在 15 MB 以内。");
      return;
    }

    uploadId.current ??= crypto.randomUUID();
    form.set("id", uploadId.current);
    setError("");
    setUploading(true);
    try {
      const response = await fetch("/api/gallery", {
        method: "POST",
        headers: { "x-archive-action": "gallery" },
        body: form,
      });
      const result = await response.json().catch(() => null) as { error?: string; work?: ImageWork } | null;
      if (response.ok && result?.work) {
        window.location.assign(imagePagePath(result.work.id));
        return;
      }
      setError(result?.error || "上传失败，请再试一次。");
    } catch {
      setError("上传失败，请再试一次。");
    }
    setUploading(false);
  }

  return (
    <form className="author-form" onSubmit={upload} onChange={() => { uploadId.current = null; }}>
      <fieldset className="upload-fields" disabled={uploading}>
        <label className="form-field">
          <span>图片文件</span>
          <input type="file" name="image" accept={imageFileAccept} required aria-describedby="file-hint" />
          <small id="file-hint">JPG、PNG、WebP 或 GIF，单张最多 15 MB。</small>
        </label>
        <label className="form-field">
          <span>分类</span>
          <select name="category" defaultValue={category}>
            {Object.entries(galleryCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="form-field">
          <span>作品标题</span>
          <input name="title" maxLength={100} placeholder="留空时使用文件名" />
        </label>
        <label className="form-field">
          <span>作品说明 <small>选填</small></span>
          <textarea name="caption" rows={4} maxLength={300} />
        </label>
      </fieldset>
      {error && <p className="feedback" role="alert">{error}</p>}
      <div className="dialog-actions">
        <a href={galleryPath(category)} className="button button-secondary">返回图库</a>
        <button type="submit" className="button button-primary" disabled={uploading}>{uploading ? "正在上传…" : "上传作品"}</button>
      </div>
    </form>
  );
}
