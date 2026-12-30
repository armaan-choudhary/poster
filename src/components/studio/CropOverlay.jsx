import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadImage } from "../../lib/art";
import { photoFilters } from "../../lib/postRender";
import {
  CROP_ZOOM_MAX,
  clampCropZoom,
  computeCropPan,
  cropZoomFromDrag,
  photoFrameMetrics,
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
    const metrics = photoFrameMetrics(layer);
    if (metrics.width <= 0 || metrics.height <= 0) return;
    const iw = image.naturalWidth || image.width || 1;
    const ih = image.naturalHeight || image.height || 1;
    const fit = layer.fit === "contain" ? "contain" : "cover";
    const baseScale =
      fit === "contain"
        ? Math.min(metrics.width / iw, metrics.height / ih)
        : Math.max(metrics.width / iw, metrics.height / ih);
    const scale = (layer.zoom ?? 1) * baseScale;
    const dw = iw * scale;
    const dh = ih * scale;
    const panX = layer.panX ?? 0;
    const panY = layer.panY ?? 0;
    const imgX = -dw / 2 + ((dw - metrics.width) * panX) / 200;
    const imgY = -metrics.extra / 2 - dh / 2 + ((dh - metrics.height) * panY) / 200;
    const cssW = Math.max(1, dw * factor);
    const cssH = Math.max(1, dh * factor);
    const maxSide = 1800;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxScale = Math.min(dpr, maxSide / cssW, maxSide / cssH);
    const cw = Math.max(1, Math.round(cssW * pxScale));
    const ch = Math.max(1, Math.round(cssH * pxScale));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    const left = (layer.w / 2 + imgX) * factor;
    const top = (layer.h / 2 + imgY) * factor;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${left}px`;
    canvas.style.top = `${top}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(image, 0, 0, cw, ch);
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
  const layerRef = useRef(layer);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  layerRef.current = layer;

  function applyZoom(zoom) {
    onChange({ zoom: clampCropZoom(Math.round(zoom * 100) / 100) });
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
      gesture.current = {
        mode: "pinch",
        baseZoom: layerRef.current.zoom ?? 1,
        startDist: pair(pts).distance,
      };
      return;
    }

    const base = { ...layerRef.current };
    const handle = e.target.dataset?.cropHandle || null;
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
      const nextDist = pair([...pointers.current.values()]).distance;
      applyZoom(g.baseZoom * (nextDist / Math.max(1, g.startDist)));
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
  const canZoomOut = zoom > 1.001;
  const canZoomIn = zoom < CROP_ZOOM_MAX - 0.001;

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
      </div>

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
        <small className="ps-crop-hint">
          Drag to reposition · Corner handles or pinch to zoom
        </small>
      </div>
    </>
  );
}
