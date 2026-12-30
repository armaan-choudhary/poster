import React, { useEffect, useRef } from "react";
import { layerDisplayName } from "../../lib/studioLayers.mjs";
import Icon from "../Icon";

export default function LayerActionSheet({
  layer,
  canBringForward,
  canSendBackward,
  returnFocusRef,
  onClose,
  onEdit,
  onDuplicate,
  onBringForward,
  onSendBackward,
  onToggleLock,
  onToggleHide,
  onDelete,
}) {
  const sheetRef = useRef(null);

  useEffect(() => {
    const first = sheetRef.current?.querySelector("button:not(:disabled)");
    first?.focus();

    function onKey(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const items = [
        ...sheetRef.current.querySelectorAll("button:not(:disabled)"),
      ].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const a = items[0];
      const b = items.at(-1);
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        b.focus();
      } else if (!e.shiftKey && document.activeElement === b) {
        e.preventDefault();
        a.focus();
      }
    }

    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      returnFocusRef?.current?.focus?.();
    };
  }, [onClose, returnFocusRef]);

  if (!layer) return null;
  const title = layerDisplayName(layer);

  return (
    <div
      className="ps-sheet-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        className="ps-action-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${title}`}
      >
        <div className="ps-action-sheet-head">
          <strong>{title}</strong>
          <button type="button" aria-label="Close actions" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="ps-action-sheet-list">
          <button type="button" onClick={() => { onClose(); onEdit(); }}>
            <Icon name="draw" size={17} /> Edit
          </button>
          <button type="button" onClick={() => { onClose(); onDuplicate(); }}>
            <Icon name="duplicate" size={17} /> Duplicate
          </button>
          <button
            type="button"
            disabled={!canBringForward}
            onClick={() => { onClose(); onBringForward(); }}
          >
            <Icon name="layers" size={17} /> Bring forward
          </button>
          <button
            type="button"
            disabled={!canSendBackward}
            onClick={() => { onClose(); onSendBackward(); }}
          >
            <Icon name="layers" size={17} /> Send backward
          </button>
          <button type="button" onClick={() => { onClose(); onToggleLock(); }}>
            <Icon name={layer.locked ? "unlock" : "lock"} size={17} />{" "}
            {layer.locked ? "Unlock" : "Lock"}
          </button>
          <button type="button" onClick={() => { onClose(); onToggleHide(); }}>
            <Icon name={layer.hidden ? "eye" : "eyeOff"} size={17} />{" "}
            {layer.hidden ? "Show" : "Hide"}
          </button>
          <button
            type="button"
            className="is-danger"
            onClick={() => { onClose(); onDelete(); }}
          >
            <Icon name="trash" size={17} /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}
