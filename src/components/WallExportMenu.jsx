import React, { useState, useRef, useEffect } from "react";

export default function WallExportMenu({
  hasPosts,
  hasStickers,
  onExportStickersPoster,
  onExportGrid,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="pb-export-wrap" ref={wrapRef}>
      <button
        type="button"
        aria-label="Export wall"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Export wall"
        disabled={!hasPosts && !hasStickers}
        onClick={() => setOpen((v) => !v)}
      >
        ↓
      </button>
      {open && (
        <div className="pb-export-menu" role="menu" aria-label="Wall exports">
          {hasStickers && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onExportStickersPoster();
              }}
            >
              Wall poster with stickers
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={!hasPosts}
            onClick={() => {
              setOpen(false);
              onExportGrid();
            }}
          >
            {hasStickers ? "Memories grid" : "Wall poster"}
          </button>
        </div>
      )}
    </div>
  );
}
