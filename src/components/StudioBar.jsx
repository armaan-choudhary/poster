import React from "react";
import Icon from "./Icon";
import {
  formatShortcutText,
  isMacPlatform,
  toAriaKeyShortcuts,
} from "../lib/shortcuts.mjs";

export default function StudioBar({
  close,
  undo,
  redo,
  children,
  title = "Studio",
  projectMenu = null,
  focus: focusProp,
  onToggleFocus,
  onSetFocus,
}) {
  const [localFocus, setLocalFocus] = React.useState(false);
  const controlled = typeof focusProp === "boolean";
  const focus = controlled ? focusProp : localFocus;
  const setFocus = (next) => {
    if (controlled) {
      if (typeof next === "function") onToggleFocus?.();
      else onSetFocus?.(next);
    } else {
      setLocalFocus(next);
    }
  };
  const mac = isMacPlatform();
  return (
    <div className="studio-bar" data-focus={focus}>
      <div className="studio-history">
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Close studio"
          aria-keyshortcuts="Escape"
          title="Back (Esc)"
          onClick={close}
        >
          <Icon name="close" size={18} />
        </button>
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Undo"
          aria-keyshortcuts={toAriaKeyShortcuts("Mod+Z")}
          title={`Undo (${formatShortcutText("Mod+Z", mac)})`}
          disabled={!undo}
          onClick={undo}
        >
          <Icon name="undo" size={17} />
        </button>
        <button
          type="button"
          className="studio-icon-btn ui-btn-ghost"
          aria-label="Redo"
          aria-keyshortcuts={toAriaKeyShortcuts(["Mod+Shift+Z", "Mod+Y"])}
          title={`Redo (${formatShortcutText("Mod+Shift+Z", mac)})`}
          disabled={!redo}
          onClick={redo}
        >
          <Icon name="redo" size={17} />
        </button>
        <button
          type="button"
          className="studio-icon-btn studio-focus ui-btn-ghost"
          title={focus ? "Show tools (F)" : "Focus on canvas (F)"}
          aria-label={focus ? "Show tools" : "Focus on canvas"}
          aria-keyshortcuts="f"
          aria-pressed={focus}
          onClick={() => (onToggleFocus ? onToggleFocus() : setFocus(!focus))}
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
