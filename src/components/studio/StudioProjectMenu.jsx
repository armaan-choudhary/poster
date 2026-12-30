import React from "react";
import Icon from "../Icon";
import {
  formatShortcutText,
  isMacPlatform,
  toAriaKeyShortcuts,
} from "../../lib/shortcuts.mjs";

export default function StudioProjectMenu({
  project,
  height,
  count,
  layers,
  stack,
  busy,
  open,
  menuRef,
  onToggle,
  onNewPost,
  onOpenDrafts,
  onSaveSnapshot,
  onOpenShortcuts,
  onImport,
  onReset,
}) {
  const mac = isMacPlatform();
  const resetDisabled =
    busy ||
    (!layers.length &&
      count === 1 &&
      !stack.length &&
      !project.slideBg &&
      !project.overlays?.leak &&
      !project.overlays?.dust &&
      !project.overlays?.halftone &&
      (!project.texture || project.texture === "Plain"));

  return (
    <div className="ps-project-menu-wrap" ref={menuRef}>
      <button
        type="button"
        className="ps-project-btn ui-btn-ghost"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Project menu"
        onClick={onToggle}
      >
        <span className="ps-project-title">
          {project.name || (height === 1920 ? "Untitled story" : "Untitled post")}
        </span>
        <Icon name="chevronDown" size={14} className="ps-project-caret" />
      </button>
      {open && (
        <div className="ps-project-pop" role="menu" aria-label="Project menu">
          <button type="button" role="menuitem" onClick={onNewPost}>
            + New post…
          </button>
          <button type="button" role="menuitem" onClick={onOpenDrafts}>
            Drafts &amp; snapshots
          </button>
          <button
            type="button"
            role="menuitem"
            aria-keyshortcuts={toAriaKeyShortcuts("Mod+S")}
            title={`Save snapshot (${formatShortcutText("Mod+S", mac)})`}
            onClick={onSaveSnapshot}
          >
            Save snapshot
          </button>
          {onOpenShortcuts && (
            <button
              type="button"
              role="menuitem"
              aria-keyshortcuts="?"
              title="Keyboard shortcuts (?)"
              onClick={onOpenShortcuts}
            >
              Keyboard shortcuts
            </button>
          )}
          <button type="button" role="menuitem" onClick={onImport}>
            Import .poster.json
          </button>
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            disabled={resetDisabled}
            onClick={onReset}
          >
            Reset canvas
          </button>
        </div>
      )}
    </div>
  );
}
