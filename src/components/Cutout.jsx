import ColorButton from "./ColorButton";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  SHAPE_MODES,
  isShapeMode,
  normalizeSelectionBox,
  traceShapePath,
} from "../lib/cutoutShapes.mjs";
import "../styles/cutout.css";

const pad = 26;
function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function floodFill(ctx, w, h, tolerance, seeds) {
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  const queue = new Int32Array(w * h);
  const seen = new Uint8Array(w * h);
  for (const seed of seeds) {
    if (seed < 0 || seed >= w * h || seen[seed] || !data[seed * 4 + 3]) continue;
    const sr = data[seed * 4], sg = data[seed * 4 + 1], sb = data[seed * 4 + 2];
    const tolSq = 3 * tolerance * tolerance;
    let tail = 0;
    function visit(i) {
      if (seen[i]) return;
      const j = 4 * i;
      const r = data[j] - sr;
      const g = data[j + 1] - sg;
      const b = data[j + 2] - sb;
      if (r * r + g * g + b * b > tolSq) return;
      seen[i] = 1;
      queue[tail++] = i;
      data[j + 3] = 0;
    }
    visit(seed);
    for (let p = 0; p < tail; p++) {
      const i = queue[p];
      if (i % w) visit(i - 1);
      if (i % w < w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

function trim(canvas) {
  const { width: w, height: h } = canvas;
  const pixels = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  let left = w,
    top = h,
    right = -1,
    bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!pixels[(y * w + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = y;
    }
  }
  if (right < 0) return null;
  const result = surface(right - left + 1, bottom - top + 1);
  result.getContext("2d").drawImage(canvas, -left, -top);
  return result;
}

export default function Cutout({ src, onAdd, onClose }) {
  const dialog = useRef(null);
  const preview = useRef(null);
  const drag = useRef(null);
  const [image, setImage] = useState(null);
  const [mode, setMode] = useState("Auto");
  const [path, setPath] = useState(null);
  const [shapeBox, setShapeBox] = useState(null);
  const [cornerRadius, setCornerRadius] = useState(0);
  const [wandPoints, setWandPoints] = useState([]);
  const [tolerance, setTolerance] = useState(32);
  const [width, setWidth] = useState(9);
  const [color, setColor] = useState("#ffffff");
  const [feather, setFeather] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const img = new Image();
    setImage(null);
    setFailed(false);
    img.onload = () => setImage(img);
    img.onerror = () => setFailed(true);
    img.src = src;
    return () => {
      img.onload = img.onerror = null;
    };
  }, [src]);

  const imgDims = useMemo(() => {
    if (!image) return null;
    // Never upscale tiny images beyond their native resolution.
    const scale = Math.min(1, 768 / Math.max(image.naturalWidth, image.naturalHeight));
    return {
      w: Math.max(1, Math.round(image.naturalWidth * scale)),
      h: Math.max(1, Math.round(image.naturalHeight * scale)),
    };
  }, [image]);

  const activeShape = isShapeMode(mode);
  const mask = useMemo(() => {
    if (!image || !imgDims) return null;
    const { w, h } = imgDims;
    const c = surface(w, h);
    const ctx = c.getContext("2d");
    if (mode === "Lasso" && path) {
      ctx.clip(path);
    } else if (activeShape && shapeBox && shapeBox.w > 4 && shapeBox.h > 4) {
      const clipPath = new Path2D();
      traceShapePath(clipPath, mode, shapeBox, cornerRadius);
      ctx.clip(clipPath);
    }
    ctx.drawImage(image, 0, 0, w, h);
    if (mode === "Auto") {
      floodFill(ctx, w, h, tolerance, [0, w - 1, w * (h - 1), w * h - 1]);
    } else if (mode === "Tap" && wandPoints.length) {
      const seeds = wandPoints.map(([px, py]) => {
        const ix = Math.max(0, Math.min(w - 1, Math.round(px)));
        const iy = Math.max(0, Math.min(h - 1, Math.round(py)));
        return iy * w + ix;
      });
      floodFill(ctx, w, h, tolerance, seeds);
    }
    return c;
  }, [image, imgDims, mode, path, activeShape, shapeBox, cornerRadius, tolerance, wandPoints]);

  const drawing = (mode === "Lasso" && !path) || (activeShape && !shapeBox);
  const result = useMemo(() => {
    if (!mask) return null;
    const c = surface(mask.width + 2 * pad, mask.height + 2 * pad);
    const ctx = c.getContext("2d");
    if (width && !drawing) {
      for (let i = 0; i < 64; i++) {
        const angle = (i * Math.PI) / 32;
        ctx.drawImage(
          mask,
          pad + Math.round(width * Math.cos(angle)),
          pad + Math.round(width * Math.sin(angle)),
        );
      }
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
    }
    if (feather > 0 && !drawing) {
      ctx.filter = `blur(${feather * 0.4}px)`;
    }
    ctx.drawImage(mask, pad, pad);
    ctx.filter = "none";
    return { canvas: c, cropped: trim(c) };
  }, [mask, width, color, drawing, feather]);

  function redraw() {
    if (!result || !preview.current) return;
    const c = preview.current;
    c.width = result.canvas.width;
    c.height = result.canvas.height;
    c.getContext("2d").drawImage(result.canvas, 0, 0);
  }
  useEffect(redraw, [result]);

  function point(e) {
    const c = e.currentTarget;
    const rect = c.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) * c.width) / rect.width - pad,
      ((e.clientY - rect.top) * c.height) / rect.height - pad,
    ];
  }
  function start(e) {
    if (mode === "Tap" && e.button === 0) {
      const pt = point(e);
      setWandPoints((prev) => [...prev, pt]);
      return;
    }
    if (drag.current || e.button !== 0) return;
    if (activeShape && imgDims) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = point(e);
      drag.current = { id: e.pointerId, kind: "shape", start: pt, box: null };
      return;
    }
    if (!drawing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const line = new Path2D();
    line.moveTo(...point(e));
    drag.current = { id: e.pointerId, kind: "lasso", line, count: 0 };
  }
  function move(e) {
    if (drag.current?.id !== e.pointerId || !result) return;
    const ctx = e.currentTarget.getContext("2d");
    if (drag.current.kind === "shape" && imgDims) {
      const pt = point(e);
      const box = normalizeSelectionBox(drag.current.start, pt, imgDims, e.shiftKey);
      drag.current.box = box;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.drawImage(result.canvas, 0, 0);
      if (box.w > 2 && box.h > 2) {
        const previewPath = new Path2D();
        traceShapePath(previewPath, mode, box, cornerRadius);
        ctx.save();
        ctx.translate(pad, pad);
        ctx.lineWidth = 7;
        ctx.strokeStyle = "#14171f";
        ctx.stroke(previewPath);
        ctx.strokeStyle = "#ffa04a";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.stroke(previewPath);
        ctx.restore();
      }
      return;
    }
    const { line } = drag.current;
    line.lineTo(...point(e));
    drag.current.count++;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(result.canvas, 0, 0);
    ctx.save();
    ctx.translate(pad, pad);
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#14171f";
    ctx.stroke(line);
    ctx.strokeStyle = "#ffa04a";
    ctx.lineWidth = 4;
    ctx.stroke(line);
    ctx.restore();
  }
  function finish(e) {
    if (drag.current?.id !== e.pointerId) return;
    const d = drag.current;
    drag.current = null;
    redraw();
    if (d.kind === "shape") {
      if (e.type === "pointerup" && d.box && d.box.w > 6 && d.box.h > 6) {
        setShapeBox(d.box);
      }
      return;
    }
    if (d.count > 1 && e.type === "pointerup") {
      d.line.closePath();
      setPath(d.line);
    }
  }
  function select(next) {
    drag.current = null;
    const switchingShapes = isShapeMode(mode) && isShapeMode(next);
    setMode(next);
    setPath(null);
    if (!isShapeMode(next) || !switchingShapes) {
      if (!isShapeMode(next)) setShapeBox(null);
    }
    if (next !== "Tap") setWandPoints([]);
    redraw();
  }
  function reset() {
    select("Original");
    setShapeBox(null);
    setCornerRadius(0);
    setWandPoints([]);
    setWidth(0);
    setFeather(0);
    setColor("#ffffff");
    setTolerance(32);
  }
  return (
    <dialog
      ref={dialog}
      className="cutout"
      aria-label="Make a sticker"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <header>
        <strong>Make a sticker</strong>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </header>
      <div className="cutout-stage">
        {result ? (
          <canvas
            ref={preview}
            aria-label="Sticker preview"
            style={{ cursor: drawing || activeShape || mode === "Tap" ? "crosshair" : "default" }}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
          />
        ) : failed ? (
          "Couldn’t open this image."
        ) : (
          "Loading…"
        )}
      </div>
      <div className="cutout-tools">
        {["Original", "Auto", "Tap", "Lasso"].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={mode === name}
            onClick={() => select(name)}
          >
            {name === "Lasso" && path ? "Redraw" : name}
          </button>
        ))}
      </div>
      <div className="cutout-tools cutout-shapes" role="group" aria-label="Shape select tools">
        {SHAPE_MODES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={mode === name}
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {mode === "Rect" && shapeBox && (
        <label>
          Corners
          <input
            type="range"
            min="0"
            max={Math.max(1, Math.round(Math.min(shapeBox.w, shapeBox.h) / 2))}
            value={Math.min(cornerRadius, Math.round(Math.min(shapeBox.w, shapeBox.h) / 2))}
            onChange={(e) => setCornerRadius(+e.target.value)}
          />
          <output>{cornerRadius}</output>
        </label>
      )}
      {activeShape && shapeBox && (
        <div className="cutout-tools">
          <span className="cutout-hint">
            Drag to redraw · Hold Shift for {mode === "Oval" ? "circle" : "square"}.
          </span>
          <button type="button" onClick={() => setShapeBox(null)}>
            Clear
          </button>
        </div>
      )}
      {(mode === "Auto" || mode === "Tap") && (
        <label>
          Tolerance
          <input
            type="range"
            min="0"
            max="120"
            value={tolerance}
            onChange={(e) => setTolerance(+e.target.value)}
          />
          <output>{tolerance}</output>
        </label>
      )}
      {mode === "Tap" && (
        <div className="cutout-tools">
          <span>
            {wandPoints.length
              ? `${wandPoints.length} spot${wandPoints.length === 1 ? "" : "s"} removed — tap more areas.`
              : "Tap any background area to remove it."}
          </span>
          <button
            type="button"
            disabled={!wandPoints.length}
            onClick={() => setWandPoints((prev) => prev.slice(0, -1))}
          >
            Undo tap
          </button>
        </div>
      )}
      {drawing ? (
        <span>
          {activeShape
            ? `Drag a ${mode.toLowerCase()} around your subject (Shift for ${mode === "Oval" ? "circle" : "square"}).`
            : "Trace around your subject and release to close."}
        </span>
      ) : (
        <div className="cutout-tools">
          <label>
            Outline
            <input
              type="range"
              min="0"
              max="24"
              value={width}
              onChange={(e) => setWidth(+e.target.value)}
            />
            <output>{width}</output>
          </label>
          <label>
            Soft
            <input
              type="range"
              min="0"
              max="10"
              value={feather}
              onChange={(e) => setFeather(+e.target.value)}
            />
            <output>{feather}</output>
          </label>
          <ColorButton label="Outline color" value={color} onChange={setColor} />
        </div>
      )}
      {result && !result.cropped && (
        <span role="status">
          Nothing left. Adjust tolerance or redraw your selection.
        </span>
      )}
      <footer>
        <button type="button" onClick={reset}>
          Reset
        </button>
        <button
          type="button"
          className="cutout-add"
          disabled={drawing || !result?.cropped}
          onClick={() => onAdd(result.cropped.toDataURL("image/png"))}
        >
          Add sticker
        </button>
      </footer>
    </dialog>
  );
}
