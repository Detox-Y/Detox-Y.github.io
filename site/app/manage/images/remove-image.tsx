"use client";

import { useId, useRef, useState } from "react";
import { imageUrl } from "../../gallery/catalog";

export function RemoveImage({ id, title }: { id: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setRemoving(true);
    setError("");
    try {
      const response = await fetch(imageUrl(id), {
        method: "DELETE",
        headers: { "x-archive-action": "gallery" },
      });
      if (response.ok) {
        window.location.reload();
        return;
      }
      const reason = await response.json().catch(() => null) as { error?: string } | null;
      setError(reason?.error || "暂时无法移除图片，请再试一次。");
    } catch {
      setError("暂时无法移除图片，请再试一次。");
    }
    setRemoving(false);
  }

  return (
    <>
      <button className="button button-secondary" type="button" onClick={() => {
        setError("");
        dialog.current?.showModal();
      }}>移除</button>
      <dialog
        ref={dialog}
        className="dialog management-dialog"
        aria-labelledby={headingId}
        onCancel={(event) => { if (removing) event.preventDefault(); }}
      >
        <h2 id={headingId}>移除这张图片？</h2>
        <p>「{title}」将从图片作品中移除。</p>
        {error && <p className="feedback" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-secondary" disabled={removing} onClick={() => dialog.current?.close()}>取消</button>
          <button type="button" className="button button-danger" disabled={removing} onClick={remove}>
            {removing ? "正在移除…" : "确认移除"}
          </button>
        </div>
      </dialog>
    </>
  );
}
