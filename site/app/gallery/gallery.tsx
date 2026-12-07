"use client";

import { X } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { galleryCategories, imageUrl, type GalleryCategory, type ImageWork } from "./catalog";

type GalleryProps = {
  initialWorks: ImageWork[];
  canManage: boolean;
  category?: GalleryCategory;
};

export function Gallery({ initialWorks, canManage, category }: GalleryProps) {
  const [works, setWorks] = useState(initialWorks);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removing, setRemoving] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const viewer = useRef<HTMLDialogElement>(null);

  const selectedIndex = works.findIndex((work) => work.id === selectedId);
  const selected = works[selectedIndex];

  function viewWork(id: string) {
    setSelectedId(id);
    setConfirmRemove(false);
    setRemoveError("");
    viewer.current?.showModal();
  }

  function moveViewer(direction: number) {
    const target = works[selectedIndex + direction];
    if (target && !removing && !confirmRemove) setSelectedId(target.id);
  }

  function navigateViewer(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      moveViewer(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  async function removeWork() {
    if (!selected || removing) return;
    const work = selected;
    setRemoveError("");
    setRemoving(true);
    try {
      const response = await fetch(imageUrl(work.id), {
        method: "DELETE",
        headers: { "x-archive-action": "gallery" },
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: string } | null;
        setRemoveError(result?.error || "移除失败，请再试一次。");
        return;
      }
      viewer.current?.close();
      setWorks((current) => current.filter((item) => item.id !== work.id));
      setAnnouncement(work.title ? "已移除「" + work.title + "」。" : "已移除这张图片。");
    } catch {
      setRemoveError("移除失败，请再试一次。");
    } finally {
      setRemoving(false);
    }
  }

  if (works.length === 0) {
    return (
      <div className="gallery-empty">
        <div className="empty-art" aria-hidden="true"><span /><span /></div>
        <h2>{category ? "这个分类还没有作品" : "还没有图片作品"}</h2>
      </div>
    );
  }

  return (
    <>
      <p className="visually-hidden" role="status">{announcement}</p>
      <ul className="works-grid">
        {works.map((work) => (
          <li key={work.id}>
            <button type="button" className="work-card" onClick={() => viewWork(work.id)}>
              <span className="work-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(work.id)} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="work-caption">
                {work.title && <strong>{work.title}</strong>}
                <span>{galleryCategories[work.category]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={viewer}
        className="dialog viewer-dialog"
        aria-labelledby={selected?.title ? "viewer-heading" : undefined}
        aria-label={selected?.title ? undefined : "图片预览"}
        onKeyDown={navigateViewer}
        onCancel={(event) => { if (removing) event.preventDefault(); }}
        onClose={() => { setSelectedId(null); setConfirmRemove(false); }}
      >
        <div className="dialog-heading">
          {selected?.title && <h2 id="viewer-heading">{selected.title}</h2>}
          <button
            type="button"
            className="icon-button"
            aria-label="关闭预览"
            disabled={removing}
            onClick={() => viewer.current?.close()}
          ><X size={20} aria-hidden="true" /></button>
        </div>
        {selected && (
          <>
            <div className="viewer-image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(selected.id)} alt={selected.title || "图片作品"} />
            </div>
            <div className="viewer-detail">
              <p className="entry-genre">{galleryCategories[selected.category]}</p>
              {selected.caption && <p className="viewer-caption">{selected.caption}</p>}
            </div>
            <div className="viewer-controls">
              <div className="viewer-navigation" role="group" aria-label="切换作品">
                {works.length > 1 && (
                  <>
                    <button type="button" className="button button-secondary" disabled={selectedIndex === 0 || confirmRemove} onClick={() => moveViewer(-1)}>上一张</button>
                    <button type="button" className="button button-secondary" disabled={selectedIndex === works.length - 1 || confirmRemove} onClick={() => moveViewer(1)}>下一张</button>
                  </>
                )}
              </div>
              {canManage && !confirmRemove && (
                <button type="button" className="text-button" onClick={() => setConfirmRemove(true)}>移除作品</button>
              )}
            </div>
            {confirmRemove && (
              <div className="remove-confirmation">
                <p>{selected.title ? "确定移除「" + selected.title + "」？" : "确定移除这张图片？"}</p>
                {removeError && <p className="feedback" role="alert">{removeError}</p>}
                <div className="dialog-actions">
                  <button type="button" className="button button-secondary" disabled={removing} onClick={() => { setConfirmRemove(false); setRemoveError(""); }}>取消</button>
                  <button type="button" className="button button-danger" disabled={removing} onClick={removeWork}>{removing ? "正在移除…" : "确认移除"}</button>
                </div>
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
