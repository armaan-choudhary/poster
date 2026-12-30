import React, { useRef } from "react";

export default function SheetGrip({ expanded, expand, collapse }) {
  const origin = useRef(null);
  return (
    <button
      type="button"
      className="sheet-grip"
      aria-label={expanded ? "Shrink tools" : "Expand tools"}
      aria-expanded={expanded}
      onPointerDown={e => {
        if (!e.isPrimary) return;
        origin.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerCancel={() => { origin.current = null; }}
      onPointerUp={e => {
        if (origin.current == null || !e.isPrimary) return;
        const dy = e.clientY - origin.current;
        origin.current = null;
        if (dy < -22) expand(true);
        else if (dy > 22) expanded ? expand(false) : collapse();
        else expand(!expanded);
      }}
      onClick={e => { if (!e.detail) expand(!expanded); }}
    />
  );
}
