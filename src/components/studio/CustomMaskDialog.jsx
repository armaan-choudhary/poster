import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const PRESETS = {
  Triangle: [[0.5, 0.05], [0.95, 0.92], [0.05, 0.92]],
  Diamond: [[0.5, 0.04], [0.96, 0.5], [0.5, 0.96], [0.04, 0.5]],
  Octagon: [
    [0.3, 0.04], [0.7, 0.04], [0.96, 0.3], [0.96, 0.7],
    [0.7, 0.96], [0.3, 0.96], [0.04, 0.7], [0.04, 0.3],
  ],
  Arch: [
    [0.06, 0.96], [0.06, 0.42], [0.16, 0.18], [0.32, 0.07],
    [0.5, 0.04], [0.68, 0.07], [0.84, 0.18], [0.94, 0.42], [0.94, 0.96],
  ],
};

export default function CustomMaskDialog({ layer, onSave, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const dragIdxRef = useRef(-1);
  const [points, setPoints] = useState(() =>
    Array.isArray(layer?.customMask?.points) && layer.customMask.points.length >= 3
      ? layer.customMask.points.map(([x, y]) => [x, y])
      : PRESETS.Diamond.map(([x, y]) => [x, y]),
  );
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [img, setImg] = useState(null);

  const w = Math.max(80, layer?.w || 500);
  const h = Math.max(80, layer?.h || 500);
  const aspect = w / h;
  const dw = aspect >= 1 ? 380 : Math.max(180, Math.round(380 * aspect));
  const dh = aspect >= 1 ? Math.max(180, Math.round(380 / aspect)) : 380;

  useEffect(() => {
    dialogRef.current?.showModal?.();
  }, []);

  useEffect(() => {
    if (!layer?.src) return;
    let live = true;
    const im = new Image();
    im.onload = () => {
      if (live) setImg(im);
    };
    im.src = layer.src;
    return () => {
      live = false;
    };
  }, [layer?.src]);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const g = c.getContext("2d");
    g.clearRect(0, 0, dw, dh);

    if (img) {
      g.save();
      g.globalAlpha = 0.3;
      g.drawImage(img, 0, 0, dw, dh);
      g.restore();
    } else {
      g.fillStyle = "#2b3042";
      g.fillRect(0, 0, dw, dh);
    }

    if (points.length >= 3) {
      g.save();
      g.beginPath();
      points.forEach(([px, py], i) => {
        if (i === 0) g.moveTo(px * dw, py * dh);
        else g.lineTo(px * dw, py * dh);
      });
      g.closePath();
      g.clip();
      if (img) g.drawImage(img, 0, 0, dw, dh);
      else {
        g.fillStyle = "#f6844944";
        g.fillRect(0, 0, dw, dh);
      }
      g.restore();
    }

    if (points.length >= 2) {
      g.save();
      g.beginPath();
      points.forEach(([px, py], i) => {
        if (i === 0) g.moveTo(px * dw, py * dh);
        else g.lineTo(px * dw, py * dh);
      });
      if (points.length >= 3) g.closePath();
      g.strokeStyle = "#f68449";
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
    }

    points.forEach(([px, py], i) => {
      g.beginPath();
      g.arc(px * dw, py * dh, i === selectedIdx ? 8 : 6, 0, Math.PI * 2);
      g.fillStyle = i === selectedIdx ? "#ffe9cb" : "#f68449";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "#171928";
      g.stroke();
    });
  }, [points, img, dw, dh, selectedIdx]);

  function normCoords(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
  }

  function findVertex(nx, ny) {
    const hitR = 14 / Math.min(dw, dh);
    for (let i = 0; i < points.length; i++) {
      if (Math.hypot(points[i][0] - nx, points[i][1] - ny) <= hitR) return i;
    }
    return -1;
  }

  function onDown(e) {
    e.preventDefault();
    const [nx, ny] = normCoords(e);
    const hit = findVertex(nx, ny);
    if (hit >= 0) {
      dragIdxRef.current = hit;
      setSelectedIdx(hit);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }
    if (points.length >= 24) return;
    setPoints((prev) => {
      const next = [...prev, [nx, ny]];
      setSelectedIdx(next.length - 1);
      return next;
    });
  }

  function onMove(e) {
    if (dragIdxRef.current < 0) return;
    const [nx, ny] = normCoords(e);
    const idx = dragIdxRef.current;
    setPoints((prev) => prev.map((pt, i) => (i === idx ? [nx, ny] : pt)));
  }

  function onUp() {
    dragIdxRef.current = -1;
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="ps-draw-dialog"
      aria-label="Custom polygon mask editor"
      onClose={onClose}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="ps-row">
        <strong>Custom mask</strong>
        <div className="ps-space" />
        <button type="button" onClick={() => dialogRef.current?.close?.()}>
          Cancel
        </button>
        <button
          type="button"
          className="ps-cta"
          disabled={points.length < 3}
          onClick={() => {
            onSave({ points });
            dialogRef.current?.close?.();
          }}
        >
          Apply mask
        </button>
      </div>

      <small>Click empty area to add a vertex · drag points to reshape.</small>

      <div className="ps-row ps-wrap" role="group" aria-label="Mask starter shapes">
        {Object.entries(PRESETS).map(([name, pts]) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setPoints(pts.map(([x, y]) => [x, y]));
              setSelectedIdx(-1);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="ps-row ps-wrap">
        <button
          type="button"
          disabled={selectedIdx < 0 || points.length <= 3}
          onClick={() => {
            if (selectedIdx < 0 || points.length <= 3) return;
            setPoints(points.filter((_, i) => i !== selectedIdx));
            setSelectedIdx(-1);
          }}
        >
          Remove vertex
        </button>
        <button
          type="button"
          disabled={!points.length}
          onClick={() => {
            setPoints(points.slice(0, -1));
            setSelectedIdx(-1);
          }}
        >
          Undo last
        </button>
        <button
          type="button"
          className="is-danger"
          onClick={() => {
            setPoints([]);
            setSelectedIdx(-1);
          }}
        >
          Clear
        </button>
        <div className="ps-space" />
        <small>{points.length} pts</small>
      </div>

      <div className="ps-draw-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={dw}
          height={dh}
          style={{ width: dw, height: dh, touchAction: "none" }}
          aria-label="Polygon mask vertex editor"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
      </div>
    </dialog>,
    document.body,
  );
}
