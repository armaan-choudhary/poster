import React from "react";

export default function StudioBar({
  post = false,
  switchMode,
  close,
  undo,
  redo,
  children,
  title = "Studio",
}) {
  return (
    <div className="studio-bar">
      <div className="studio-history">
        <button aria-label="Close studio" onClick={close}>
          ×
        </button>
        <button aria-label="Undo" disabled={!undo} onClick={undo}>
          ↶
        </button>
        <button aria-label="Redo" disabled={!redo} onClick={redo}>
          ↷
        </button>
        <strong>{title}</strong>
      </div>
      <div className="studio-switch" role="group" aria-label="Studio mode">
        {["Story", "Post"].map((name, i) => (
          <button
            key={name}
            aria-pressed={post === Boolean(i)}
            onClick={() => switchMode(Boolean(i))}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="studio-actions">{children}</div>
    </div>
  );
}
