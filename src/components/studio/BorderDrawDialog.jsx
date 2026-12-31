import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ColorButton from "../ColorButton";
import { Slider } from "./StudioControls";
import { paintDrawStrokes } from "../../lib/studioAppearance.mjs";
import { photoFrameMetrics } from "../../lib/studioPhoto.mjs";

const TOOLS = [
  ["pen", "Pen"],
  ["eraser", "Eraser"],
  ["line", "Line"],
  ["arrow", "Arrow"],
  ["rect", "Box"],
  ["circle", "Oval"],
  ["star", "Star"],
];

export default function BorderDrawDialog({
  layer,
  title = "Draw on border",
  allowScopeToggle = true,
  initialStrokes = null,
  initialScope = "frame",
  onSave,
  onClose,
}) {
  const canvasRef = useRef(null);
  const dialogRef = useRef(null);
  const drawingRef = useRef(null);
  const [strokes, setStrokes] = useState(() =>
    Array.isArray(initialStrokes) ? initialStrokes : (layer?.frameDraw?.strokes || []),
  );
  const [undone, setUndone] = useState([]);
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#f68449");
  const [widthPct, setWidthPct] = useState(3);
  const [opacityPct, setOpacityPct] = useState(100);
  const [hardnessPct, setHardnessPct] = useState(100);
  const [scope, setScope] = useState(layer?.frameDraw?.scope || initialScope);
  const [previewStroke, setPreviewStroke] = useState(null);

  const w = Math.max(80, layer?.w || 600);
  const h = Math.max(80, layer?.h || 600);
  const aspect = w / h;
  const displayW = aspect >= 1 ? 420 : Math.max(180, Math.round(420 * aspect));
  const displayH = aspect >= 1 ? Math.max(180, Math.round(420 / aspect)) : 420;
  const metrics = layer?.type === "photo" ? photoFrameMetrics(layer) : { border: 0, extra: 0 };

  useEffect(() => {
    dialogRef.current?.showModal?.();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, displayW, displayH);

    // Subtle frame reference guide
    g.save();
    g.fillStyle = layer?.type === "photo" && metrics.border > 0
      ? (layer.frame === "Film" ? "#181716cc" : "#fffdf6cc")
      : "#25293888";
    g.fillRect(0, 0, displayW, displayH);
    if (layer?.type === "photo" && metrics.border > 0) {
      const sx = displayW / w;
      const sy = displayH / h;
      g.fillStyle = "#161822aa";
      g.fillRect(
        metrics.border * sx,
        metrics.border * sy,
        (w - metrics.border * 2) * sx,
        (h - metrics.border * 2 - metrics.extra) * sy,
      );
      g.strokeStyle = "#f68449aa";
      g.setLineDash([6, 4]);
      g.strokeRect(
        metrics.border * sx,
        metrics.border * sy,
        (w - metrics.border * 2) * sx,
        (h - metrics.border * 2 - metrics.extra) * sy,
      );
    }
    g.restore();

    const list = previewStroke ? [...strokes, previewStroke] : strokes;
    if (!list.length) return;
    g.save();
    g.translate(displayW / 2, displayH / 2);
    paintDrawStrokes(g, list, displayW, displayH, {
      scope: allowScopeToggle ? scope : "full",
      border: metrics.border * (displayW / w),
      extra: metrics.extra * (displayH / h),
      dpr: 1,
    });
    g.restore();
  }, [strokes, previewStroke, scope, displayW, displayH, layer, w, h, metrics.border, metrics.extra, allowScopeToggle]);

  function pointFromEvent(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const p = e.pressure && e.pressure > 0 ? Math.min(1.5, Math.max(0.25, e.pressure * 1.4)) : 1;
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(p * 100) / 100];
  }

  function onDown(e) {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = pointFromEvent(e);
    const stroke = {
      tool,
      color,
      width: widthPct / 100,
      opacity: opacityPct / 100,
      hardness: hardnessPct / 100,
      points: [pt],
    };
    drawingRef.current = stroke;
    setPreviewStroke(stroke);
  }

  function onMove(e) {
    if (!drawingRef.current) return;
    const pt = pointFromEvent(e);
    const cur = drawingRef.current;
    const nextPts = ["pen", "eraser"].includes(cur.tool)
      ? [...cur.points.slice(0, 599), pt]
      : [cur.points[0], pt];
    const next = { ...cur, points: nextPts };
    drawingRef.current = next;
    setPreviewStroke(next);
  }

  function onUp() {
    if (!drawingRef.current) return;
    const final = drawingRef.current;
    drawingRef.current = null;
    setPreviewStroke(null);
    setStrokes((prev) => [...prev, final]);
    setUndone([]);
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="ps-draw-dialog"
      aria-label={title}
      onClose={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="ps-row">
        <strong>{title}</strong>
        <div className="ps-space" />
        <button type="button" onClick={() => dialogRef.current?.close?.()}>
          Cancel
        </button>
        <button
          type="button"
          className="ps-cta"
          onClick={() => {
            onSave({ strokes, scope });
            dialogRef.current?.close?.();
          }}
        >
          Save drawing
        </button>
      </div>

      <div className="ps-row ps-wrap" role="group" aria-label="Drawing tools">
        {TOOLS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ps-row ps-wrap">
        <ColorButton label="Stroke colour" value={color} onChange={setColor} />
        <button
          type="button"
          disabled={!strokes.length}
          onClick={() => {
            const last = strokes[strokes.length - 1];
            setStrokes(strokes.slice(0, -1));
            setUndone([last, ...undone]);
          }}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={!undone.length}
          onClick={() => {
            const [first, ...rest] = undone;
            setStrokes([...strokes, first]);
            setUndone(rest);
          }}
        >
          Redo
        </button>
        <button
          type="button"
          className="is-danger"
          disabled={!strokes.length}
          onClick={() => {
            setStrokes([]);
            setUndone([]);
          }}
        >
          Clear
        </button>
      </div>

      {allowScopeToggle && layer?.type === "photo" && metrics.border > 0 && (
        <div className="ps-row" role="group" aria-label="Draw area">
          <button
            type="button"
            aria-pressed={scope === "frame"}
            onClick={() => setScope("frame")}
          >
            Frame ring only
          </button>
          <button
            type="button"
            aria-pressed={scope === "full"}
            onClick={() => setScope("full")}
          >
            Over full layer
          </button>
        </div>
      )}

      <div className="ps-draw-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={displayW}
          height={displayH}
          style={{ width: displayW, height: displayH, touchAction: "none" }}
          aria-label="Freehand border drawing canvas"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
      </div>

      <div className="ps-draw-sliders">
        <Slider label="Width" min={0.5} max={18} step={0.5} unit="%" value={widthPct} change={setWidthPct} />
        <Slider label="Opacity" min={10} max={100} unit="%" value={opacityPct} change={setOpacityPct} />
        <Slider label="Hardness" min={15} max={100} unit="%" value={hardnessPct} change={setHardnessPct} />
      </div>
    </dialog>,
    document.body,
  );
}
