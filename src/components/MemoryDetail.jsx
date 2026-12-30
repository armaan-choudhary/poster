import React, { useEffect, useRef } from "react";
import { formatDate } from "../lib/art";
import {
  isEditableTarget,
  isTopDialog,
  matchesKey,
} from "../lib/shortcuts.mjs";
import Cassette from "./Cassette";
import { Sticker } from "./Sticker";
import { Copy } from "./Menus";

export default function MemoryDetail({
  memory,
  posts,
  favorites,
  wallVisible,
  Card,
  readerStyle,
  onMediaError,
  onClose,
  onSelect,
  onSaveStory,
  onReply,
  onToggleFavorite,
  onTogglePublish,
  onDelete,
}) {
  const ref = useRef(null);
  const copyBtnRef = useRef(null);
  const index = memory ? posts.findIndex((p) => p.id === memory.id) : -1;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    return () => {
      if (d.open) d.close();
    };
  }, [memory?.id]);

  useEffect(() => {
    if (!memory || index < 0) return;
    function onKey(e) {
      if (e.defaultPrevented) return;
      if (!isTopDialog(ref.current)) return;
      if (isEditableTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowRight" && index < posts.length - 1) {
        e.preventDefault();
        onSelect(posts[index + 1]);
      } else if (e.key === "ArrowLeft" && index > 0) {
        e.preventDefault();
        onSelect(posts[index - 1]);
      } else if (matchesKey(e, { key: "s", ignoreRepeat: true })) {
        e.preventDefault();
        onToggleFavorite(memory.id);
      } else if (matchesKey(e, { key: "r", ignoreRepeat: true })) {
        e.preventDefault();
        onReply();
      } else if (matchesKey(e, { key: "c", ignoreRepeat: true })) {
        if (memory.text) {
          e.preventDefault();
          copyBtnRef.current?.click();
        }
      } else if (matchesKey(e, { key: "p", ignoreRepeat: true })) {
        if (wallVisible) {
          e.preventDefault();
          onTogglePublish(memory);
        }
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        !e.repeat
      ) {
        e.preventDefault();
        onDelete(memory);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    memory,
    index,
    posts,
    wallVisible,
    onSelect,
    onToggleFavorite,
    onReply,
    onTogglePublish,
    onDelete,
  ]);

  if (!memory) return null;
  const starred = favorites.has(memory.id);

  return (
    <dialog
      className="menu memory-drawer"
      ref={ref}
      aria-labelledby="memory-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <div className="menu-bar">
        <h2 id="memory-detail-title">{memory.type}</h2>
        <button type="button" aria-label="Close memory detail" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="menu-body">
        {index >= 0 && posts.length > 1 && (
          <div className="reader-nav">
            <button
              type="button"
              disabled={index <= 0}
              onClick={() => onSelect(posts[index - 1])}
            >
              ← Prev
            </button>
            <span>
              {index + 1} / {posts.length}
            </span>
            <button
              type="button"
              disabled={index >= posts.length - 1}
              onClick={() => onSelect(posts[index + 1])}
            >
              Next →
            </button>
          </div>
        )}

        <Card p={memory} className="preview" hidden onError={onMediaError} />

        <article
          className={"reader reader-" + memory.type.toLowerCase()}
          style={readerStyle(memory)}
        >
          {memory.style?.sticker && (
            <Sticker symbol={memory.style.sticker} className="reader-sticker" />
          )}
          <div className="reader-meta">
            <strong>{memory.author || "Anonymous"}</strong>
            {memory.created && <time>{formatDate(memory.created)}</time>}
          </div>
          {["Photo", "Doodle"].includes(memory.type) && (
            <img src={memory.src} alt={memory.type} />
          )}
          {memory.text && <p dir="auto">{memory.text}</p>}
        </article>

        {memory.type === "Voice" && (
          <Cassette
            src={memory.src}
            tape={memory.style?.tape}
            seconds={memory.seconds}
          />
        )}

        <div className="memory-drawer-actions">
          <button
            type="button"
            className="hot"
            aria-keyshortcuts="r"
            title="Reply in Studio (R)"
            onClick={onReply}
          >
            Reply in Studio
          </button>
          <button
            type="button"
            aria-pressed={starred}
            aria-keyshortcuts="s"
            title={starred ? "Unstar memory (S)" : "Star memory (S)"}
            onClick={() => onToggleFavorite(memory.id)}
          >
            {starred ? "★ Starred" : "☆ Star"}
          </button>
          {memory.text && (
            <Copy
              value={memory.text}
              buttonRef={copyBtnRef}
              ariaKeyShortcuts="c"
              title="Copy text (C)"
            >
              Copy text
            </Copy>
          )}
          {wallVisible && (
            <button
              type="button"
              aria-keyshortcuts="p"
              title={
                memory.published
                  ? "Hide from public (P)"
                  : "Show publicly (P)"
              }
              onClick={() => onTogglePublish(memory)}
            >
              {memory.published ? "Hide from public" : "Show publicly"}
            </button>
          )}
          <button
            type="button"
            className="danger"
            aria-keyshortcuts="Delete Backspace"
            title="Delete memory (Del)"
            onClick={() => onDelete(memory)}
          >
            Delete
          </button>
        </div>

        <details className="memory-drawer-more">
          <summary>More / Export ▾</summary>
          <div className="memory-drawer-more-body">
            <button type="button" onClick={onSaveStory}>
              Save story PNG
            </button>
          </div>
        </details>
      </div>
    </dialog>
  );
}
