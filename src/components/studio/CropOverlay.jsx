import React, { useRef, useState } from "react";
import { clamp } from "../../lib/postProject.mjs";
import {
  CROP_ASPECTS,
  computeCropPan,
  computeCropResize,
} from "../../lib/studioPhoto.mjs";
import { pair } from "../../lib/studioGestures.mjs";

const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export default function CropOverlay({
  layer,
  factor,
  onChange,
  onDone,
  onCancel,
}) {
  const [aspectId, setAspectId] = useState("free");
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const origRatio = useRef(layer.w / Math.max(1, layer.h));

  function activeAspect() {
    const opt = CROP_ASPECTS.find((a) => a.id === aspectId);
    if (!opt || opt.ratio == null) return null;
    return opt.ratio === "original" ? origRatio.current : opt.ratio;
  }

  function applyAspect(id) {
    setAspectId(id);
    const opt = CROP_ASPECTS.find((a) => a.id === id);
    if (!opt || opt.ratio == null) return;
    const ratio = opt.ratio === "original" ? origRatio.current : opt.ratio;
    const area = layer.w * layer.h;
    const w = clamp(Math.sqrt(area * ratio), 60, 2400);
    const h = clamp(w / ratio, 60, 2400);
    onChange({ w: Math.round(w), h: Math.round(h), fit: "cover" });
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      gesture.current = {
        mode: "pinch",
        baseZoom: layer.zoom ?? 1,
        startDist: pair(pts).distance,
      };
      return;
    }

    const handle = e.target.dataset?.cropHandle || null;
    gesture.current = {
      mode: handle ? "resize" : "pan",
      handle,
      startX: e.clientX,
      startY: e.clientY,
      base: { ...layer },
    };
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    e.stopPropagation();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;

    if (g.mode === "pinch" && pointers.current.size >= 2) {
      const nextDist = pair([...pointers.current.values()]).distance;
      const zoom = clamp(g.baseZoom * (nextDist / Math.max(1, g.startDist)), 1, 3);
      onChange({ zoom: Math.round(zoom * 100) / 100 });
      return;
    }

    const dxWorld = (e.clientX - g.startX) / factor;
    const dyWorld = (e.clientY - g.startY) / factor;

    if (g.mode === "pan") {
      onChange(computeCropPan(g.base, dxWorld, dyWorld));
    } else if (g.mode === "resize") {
      onChange(computeCropResize(g.base, g.handle, dxWorld, dyWorld, activeAspect()));
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) gesture.current = null;
  }

  return (
    <>
      <div
        className="ps-crop-backdrop"
        aria-hidden="true"
        onPointerDown={(e) => e.stopPropagation()}
      />
      <div
        className="ps-crop-frame"
        style={{
          left: layer.x * factor,
          top: layer.y * factor,
          width: layer.w * factor,
          height: layer.h * factor,
          transform: `translate(-50%, -50%) rotate(${layer.angle || 0}deg)`,
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="ps-crop-grid" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        {HANDLES.map((h) => (
          <span
            key={h}
            className={`ps-crop-handle ps-crop-${h}`}
            data-crop-handle={h}
            aria-hidden="true"
          />
        ))}
      </div>

      <div
        className="ps-crop-bar"
        role="toolbar"
        aria-label="Crop and focus controls"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="ps-row ps-wrap" role="group" aria-label="Crop aspect ratio">
          {CROP_ASPECTS.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={aspectId === a.id}
              onClick={() => applyAspect(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="ps-row">
          <button
            type="button"
            aria-label="Zoom out photo"
            onClick={() => onChange({ zoom: clamp((layer.zoom ?? 1) - 0.15, 1, 3) })}
          >
            −
          </button>
          <small>{Math.round((layer.zoom ?? 1) * 100)}%</small>
          <button
            type="button"
            aria-label="Zoom in photo"
            onClick={() => onChange({ zoom: clamp((layer.zoom ?? 1) + 0.15, 1, 3) })}
          >
            +
          </button>
          <button
            type="button"
            onClick={() => onChange({ zoom: 1, panX: 0, panY: 0 })}
          >
            Reset
          </button>
          <div className="ps-space" />
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="ps-cta" onClick={onDone}>
            Done
          </button>
        </div>
        <small className="ps-crop-hint">Drag to reframe · Pinch to zoom</small>
      </div>
    </>
  );
}
