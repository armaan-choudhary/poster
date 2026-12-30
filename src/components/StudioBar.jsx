import React from "react";

export default function StudioBar({
  close,
  undo,
  redo,
  children,
  title = "Studio",
  projectMenu = null,
}) {
  const [focus, setFocus] = React.useState(false);
  return (
    <div className="studio-bar" data-focus={focus}>
      <div className="studio-history">
        <button aria-label="Close studio" title="Back" onClick={close}>
          ×
        </button>
        <button aria-label="Undo" disabled={!undo} onClick={undo}>
          ↶
        </button>
        <button aria-label="Redo" disabled={!redo} onClick={redo}>
          ↷
        </button>
        <button
          type="button"
          className="studio-focus"
          title={focus ? "Show tools" : "Focus on canvas"}
          aria-label={focus ? "Show tools" : "Focus on canvas"}
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d={focus ? "M7 2v5H2m11-5v5h5M2 13h5v5m6 0v-5h5" : "M2 8V2h6m4 0h6v6M2 12v6h6m4 0h6v-6"} />
          </svg>
        </button>
        {projectMenu || <strong>{title}</strong>}
      </div>
      <div className="studio-actions" onClickCapture={() => setFocus(false)}>{children}</div>
    </div>
  );
}
