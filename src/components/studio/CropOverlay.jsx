import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadImage } from "../../lib/art";
import { photoFilters } from "../../lib/postRender";
import {
  CROP_ROTATE_MAX,
  CROP_ROTATE_MIN,
  CROP_ZOOM_MAX,
  clampCropRotate,
  clampCropZoom,
  computeCropPan,
  cropRotateFromDrag,
  cropZoomFromDrag,
  normalizeCropRotate,
  photoContentLayout,
  worldToLocalDelta,
} from "../../lib/studioPhoto.mjs";
import { pair } from "../../lib/studioGestures.mjs";

const HANDLES = ["nw", "ne", "se", "sw"];

function previewFilter(layer) {
  if (layer.compareOriginal) return "none";
  const sat = layer.saturation ?? 100;
  const warm = layer.warmth ?? 0;
  const warmFilter =
    warm > 0
      ? `sepia(${(warm / 100) * 0.45}) saturate(${1 + (warm / 100) * 0.2})`
      : warm < 0
        ? `hue-rotate(${(warm / 100) * 18}deg) saturate(${1 + (Math.abs(warm) / 100) * 0.1})`
        : "";
  return `brightness(${layer.brightness ?? 100}%) contrast(${layer.contrast ?? 100}%) saturate(${sat}%) ${photoFilters[layer.filter] || ""} ${warmFilter}`.trim();
}

function CropGhost({ layer, factor, style }) {
  const canvasRef = useRef(null);
  const [image, setImage] = useState(null);

  useEffect(() => {
    let live = true;
    setImage(null);
    if (!layer.src) return;
    loadImage(layer.src)
      .then((img) => {
        if (live) setImage(img);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [layer.src]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!image) {
      canvas.width = 0;
      canvas.height = 0;
      return;
    }
    const layout = photoContentLayout(
      layer,
      image.naturalWidth || image.width || 1,
      image.naturalHeight || image.height || 1,
    );
    if (layout.width <= 0 || layout.height <= 0) return;
    const { dw, dh, offsetX, offsetY, rad, extra } = layout;
    const centerX = (layer.w / 2 + offsetX) * factor;
    const centerY = (layer.h / 2 - extra / 2 + offsetY) * factor;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    const cssW = Math.max(1, (dw * cos + dh * sin) * factor);
    const cssH = Math.max(1, (dw * sin + dh * cos) * factor);
    const maxSide = 1800;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxScale = Math.min(dpr, maxSide / cssW, maxSide / cssH);
    const cw = Math.max(1, Math.round(cssW * pxScale));
    const ch = Math.max(1, Math.round(cssH * pxScale));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    const left = centerX - cssW / 2;
    const top = centerY - cssH / 2;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);
    const drawW = dw * factor * pxScale;
    const drawH = dh * factor * pxScale;
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(rad);
    ctx.drawImage(image, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    // Cut out the live frame area so only the overflow is shown as a faded ghost.
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(
      -left * pxScale,
      -top * pxScale,
      layer.w * factor * pxScale,
      layer.h * factor * pxScale,
    );
    ctx.globalCompositeOperation = "source-over";
  }, [image, layer, factor]);

  return (
    <div className="ps-crop-ghost" style={style} aria-hidden="true">
      <canvas ref={canvasRef} style={{ filter: previewFilter(layer) }} />
    </div>
  );
}

export default function CropOverlay({
  layer,
  factor,
  onChange,
  onDone,
  onCancel,
}) {
  const frameRef = useRef(null);
  const [portalTarget, setPortalTarget] = useState(null);
  const layerRef = useRef(layer);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  layerRef.current = layer;

  useLayoutEffect(() => {
    setPortalTarget(frameRef.current?.closest?.(".ps") || document.body);
  }, []);

  function applyZoom(zoom) {
    onChange({ zoom: clampCropZoom(Math.round(zoom * 100) / 100) });
  }

  function applyRotate(angle) {
    onChange({ cropRotate: normalizeCropRotate(angle) });
  }

  function rotateBy(delta) {
    applyRotate((layerRef.current.cropRotate || 0) + delta);
  }

  function frameCenter() {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      const pairInfo = pair(pts);
      gesture.current = {
        mode: "pinch",
        baseZoom: layerRef.current.zoom ?? 1,
        baseRotate: layerRef.current.cropRotate ?? 0,
        startDist: pairInfo.distance,
        startPairAngle: pairInfo.angle,
      };
      return;
    }

    const base = { ...layerRef.current };
    const handle =
      e.target.closest?.("[data-crop-handle]")?.dataset?.cropHandle || null;
    if (handle === "rotate") {
      const center = frameCenter();
      gesture.current = {
        mode: "rotate",
        baseRotate: base.cropRotate ?? 0,
        center,
        startVec: {
          x: e.clientX - center.x,
          y: e.clientY - center.y,
        },
      };
      return;
    }
    if (handle) {
      const center = frameCenter();
      gesture.current = {
        mode: "zoom",
        handle,
        baseZoom: base.zoom ?? 1,
        center,
        startVec: worldToLocalDelta(
          e.clientX - center.x,
          e.clientY - center.y,
          base.angle || 0,
        ),
      };
      return;
    }
    gesture.current = {
      mode: "pan",
      startX: e.clientX,
      startY: e.clientY,
      base,
    };
  }

  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    e.stopPropagation();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;

    if (g.mode === "pinch" && pointers.current.size >= 2) {
      const info = pair([...pointers.current.values()]);
      const zoom = clampCropZoom(g.baseZoom * (info.distance / Math.max(1, g.startDist)));
      const turn = normalizeCropRotate(info.angle - g.startPairAngle);
      onChange({
        zoom: Math.round(zoom * 100) / 100,
        cropRotate: normalizeCropRotate(g.baseRotate + turn),
      });
      return;
    }

    if (g.mode === "rotate") {
      let next = cropRotateFromDrag(g.baseRotate, g.startVec, {
        x: e.clientX - g.center.x,
        y: e.clientY - g.center.y,
      });
      if (e.shiftKey) next = normalizeCropRotate(Math.round(next / 15) * 15);
      onChange({ cropRotate: next });
      return;
    }

    if (g.mode === "zoom") {
      const current = worldToLocalDelta(
        e.clientX - g.center.x,
        e.clientY - g.center.y,
        layerRef.current.angle || 0,
      );
      applyZoom(cropZoomFromDrag(g.baseZoom, g.startVec, current));
      return;
    }

    if (g.mode === "pan") {
      const dxWorld = (e.clientX - g.startX) / factor;
      const dyWorld = (e.clientY - g.startY) / factor;
      onChange(computeCropPan(g.base, dxWorld, dyWorld));
    }
  }

  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) {
      gesture.current = null;
      return;
    }
    if (gesture.current?.mode === "pinch") {
      const point = pointers.current.values().next().value;
      gesture.current = {
        mode: "pan",
        startX: point.x,
        startY: point.y,
        base: { ...layerRef.current },
      };
    }
  }

  const frameStyle = {
    left: layer.x * factor,
    top: layer.y * factor,
    width: layer.w * factor,
    height: layer.h * factor,
    transform: `translate(-50%, -50%) rotate(${layer.angle || 0}deg)`,
  };
  const zoom = layer.zoom ?? 1;
  const rotate = layer.cropRotate ?? 0;
  const canZoomOut = zoom > 1.001;
  const canZoomIn = zoom < CROP_ZOOM_MAX - 0.001;

  const cropBar = (
    <div
      className="ps-crop-bar"
      role="toolbar"
      aria-label="In-frame crop controls"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="ps-row">
        <span className="ps-crop-title">Crop in frame</span>
        <div className="ps-space" />
        <button
          type="button"
          aria-label="Zoom out photo"
          disabled={!canZoomOut}
          onClick={() => applyZoom(zoom - 0.15)}
        >
          −
        </button>
        <small>{Math.round(zoom * 100)}%</small>
        <button
          type="button"
          aria-label="Zoom in photo"
          disabled={!canZoomIn}
          onClick={() => applyZoom(zoom + 0.15)}
        >
          +
        </button>
        <button
          type="button"
          onClick={() => onChange({ zoom: 1, panX: 0, panY: 0, cropRotate: 0 })}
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
      <div className="ps-row ps-crop-rotate-row">
        <button
          type="button"
          aria-label="Rotate photo 90 degrees left"
          title="Rotate 90° left"
          onClick={() => rotateBy(-90)}
        >
          ↺ 90°
        </button>
        <input
          type="range"
          min={CROP_ROTATE_MIN}
          max={CROP_ROTATE_MAX}
          step="1"
          value={Math.round(rotate)}
          aria-label="Rotate photo in frame"
          onChange={(e) =>
            onChange({ cropRotate: clampCropRotate(Number(e.target.value)) })
          }
        />
        <small className="ps-crop-degrees">{Math.round(rotate)}°</small>
        <button
          type="button"
          aria-label="Rotate photo 90 degrees right"
          title="Rotate 90° right"
          onClick={() => rotateBy(90)}
        >
          ↻ 90°
        </button>
      </div>
      <small className="ps-crop-hint">
        Drag to reposition · Corner handles or pinch to zoom &amp; rotate · ↻ handle to turn
      </small>
    </div>
  );

  return (
    <>
      <div className="ps-crop-shade" style={frameStyle} aria-hidden="true" />
      <CropGhost layer={layer} factor={factor} style={frameStyle} />
      <div
        ref={frameRef}
        className="ps-crop-frame"
        style={frameStyle}
        aria-label="Crop photo inside frame"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="ps-crop-grid" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        {HANDLES.map((h) => (
          <span
            key={h}
            className={`ps-crop-handle ps-crop-${h}`}
            data-crop-handle={h}
            title="Drag to resize the photo"
            aria-hidden="true"
          />
        ))}
        <span
          className="ps-crop-handle ps-crop-rotate"
          data-crop-handle="rotate"
          title="Drag to rotate photo"
          aria-hidden="true"
        >
          ↻
        </span>
      </div>

      {portalTarget ? createPortal(cropBar, portalTarget) : cropBar}
    </>
  );
}
