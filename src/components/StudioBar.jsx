import React from "react";
import UiIcon from "./UiIcon";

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
          <UiIcon name="fullscreen" size={16} />
        </button>
        {projectMenu || <strong>{title}</strong>}
      </div>
      <div className="studio-actions" onClickCapture={() => setFocus(false)}>{children}</div>
    </div>
  );
}
