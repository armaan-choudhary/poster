import React from "react";
import Icon from "./Icon";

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
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Close studio"
          title="Back"
          onClick={close}
        >
          <Icon name="close" size={18} />
        </button>
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Undo"
          title="Undo"
          disabled={!undo}
          onClick={undo}
        >
          <Icon name="undo" size={17} />
        </button>
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Redo"
          title="Redo"
          disabled={!redo}
          onClick={redo}
        >
          <Icon name="redo" size={17} />
        </button>
        <button
          type="button"
          className="studio-icon-btn studio-focus ui-btn-ghost"
          title={focus ? "Show tools" : "Focus on canvas"}
          aria-label={focus ? "Show tools" : "Focus on canvas"}
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
        >
          <Icon name={focus ? "exitFullscreen" : "fullscreen"} size={17} />
        </button>
        {projectMenu || <strong>{title}</strong>}
      </div>
      <div className="studio-actions" onClickCapture={() => setFocus(false)}>
        {children}
      </div>
    </div>
  );
}
