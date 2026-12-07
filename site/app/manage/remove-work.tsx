"use client";

import { useId, useRef, useState } from "react";
import { imageUrl } from "../gallery/catalog";

type RemoveWorkProps = {
  id: string;
  title: string;
  returnTo?: string;
  disabled?: boolean;
} & ({ kind: "image" } | { kind: "writing"; etag: string | null });

export function RemoveWork(props: RemoveWorkProps) {
  const { id, title, returnTo, disabled } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const writing = props.kind === "writing";
  const verb = writing ? "删除" : "移除";
  const failure = "暂时无法" + verb + "作品，请再试一次。";

  async function remove() {
    if (removing || disabled) return;
    setRemoving(true);
    setError("");
    try {
      const response = await fetch(writing ? "/api/writing" : imageUrl(id), {
        method: "DELETE",
        headers: writing
          ? { "x-archive-action": "writing", "content-type": "application/json" }
          : { "x-archive-action": "gallery" },
        body: writing ? JSON.stringify({ id, etag: props.etag }) : undefined,
      });
      if (response.ok) {
        if (returnTo) window.location.replace(returnTo);
        else window.location.reload();
        return;
      }
      const reason = await response.json().catch(() => null) as { error?: string } | null;
      setError(reason?.error || failure);
    } catch {
      setError(failure);
    }
    setRemoving(false);
  }

  return (
    <>
      <button
        className="button button-secondary"
        type="button"
        aria-label={title ? verb + "作品「" + title + "」" : undefined}
        disabled={disabled}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >{verb}作品</button>
      <dialog
        ref={dialog}
        className="dialog management-dialog"
        aria-labelledby={headingId}
        onCancel={(event) => { if (removing) event.preventDefault(); }}
      >
        <h2 id={headingId}>{writing ? "删除这篇作品？" : "移除这张图片？"}</h2>
        <p>{title ? "「" + title + "」" : "这张图片"}{writing ? "的正文和章节将一并删除。" : "将从图片作品中移除。"}</p>
        {error && <p className="feedback" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-secondary" disabled={removing} onClick={() => dialog.current?.close()}>取消</button>
          <button type="button" className="button button-danger" disabled={removing || disabled} onClick={remove}>
            {removing ? "正在" + verb + "…" : "确认" + verb}
          </button>
        </div>
      </dialog>
    </>
  );
}
