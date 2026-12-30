import React, { useEffect, useMemo, useRef, useState } from "react";
import "../styles/cutout.css";

const pad = 26;
function surface(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

// Only clear pixels connected to a corner, keeping enclosed colors intact.
function removeBackground(ctx, w, h, tolerance) {
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  const queue = new Int32Array(w * h);
  const seen = new Uint8Array(w * h);
  for (const seed of [0, w - 1, w * (h - 1), w * h - 1]) {
    if (seen[seed] || !data[seed * 4 + 3]) continue;
    let tail = 0;
    function visit(i) {
      if (seen[i]) return;
      const j = 4 * i,
        k = 4 * seed;
      const r = data[j] - data[k];
      const g = data[j + 1] - data[k + 1];
      const b = data[j + 2] - data[k + 2];
      if (r * r + g * g + b * b > 3 * tolerance * tolerance) return;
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
  const [tolerance, setTolerance] = useState(32);
  const [width, setWidth] = useState(9);
  const [color, setColor] = useState("#ffffff");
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

  const mask = useMemo(() => {
    if (!image) return null;
    const scale = 768 / Math.max(image.naturalWidth, image.naturalHeight);
    const w = Math.max(1, Math.round(image.naturalWidth * scale));
    const h = Math.max(1, Math.round(image.naturalHeight * scale));
    const c = surface(w, h);
    const ctx = c.getContext("2d");
    if (mode === "Lasso" && path) ctx.clip(path);
    ctx.drawImage(image, 0, 0, w, h);
    if (mode === "Auto") removeBackground(ctx, w, h, tolerance);
    return c;
  }, [image, mode, path, tolerance]);

  const drawing = mode === "Lasso" && !path;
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
    ctx.drawImage(mask, pad, pad);
    return { canvas: c, cropped: trim(c) };
  }, [mask, width, color, drawing]);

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
    if (!drawing || drag.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const line = new Path2D();
    line.moveTo(...point(e));
    drag.current = { id: e.pointerId, line, count: 0 };
  }
  function move(e) {
    if (drag.current?.id !== e.pointerId) return;
    const { line } = drag.current;
    line.lineTo(...point(e));
    drag.current.count++;
    const ctx = e.currentTarget.getContext("2d");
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
    const { line, count } = drag.current;
    drag.current = null;
    redraw();
    if (count > 1 && e.type === "pointerup") {
      line.closePath();
      setPath(line);
    }
  }
  function select(next) {
    drag.current = null;
    setMode(next);
    setPath(null);
    redraw();
  }
  function reset() {
    select("Original");
    setWidth(0);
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
            style={{ cursor: drawing ? "crosshair" : "default" }}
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
        {["Original", "Auto", "Lasso"].map((name) => (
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
      {mode === "Auto" && (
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
      {drawing ? (
        <span>Trace around your subject and release to close.</span>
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
          <input
            type="color"
            aria-label="Outline color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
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
