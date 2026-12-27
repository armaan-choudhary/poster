import React, { useLayoutEffect, useRef, useState } from "react";
import { hasInk, paintStroke } from "../lib/doodle.mjs";
import Colors from "./Colors";
import "../styles/doodle.css";

const inks = [
  "#382938",
  "#e55545",
  "#f99035",
  "#ffca35",
  "#34845c",
  "#16aca2",
  "#386ab9",
  "#8552be",
  "#e74c93",
  "#9f5d3c",
  "#11121a",
  "#ffffff",
  "#8de5bd",
  "#79c8ff",
  "#c597fc",
  "#ffc2d6",
];
const tools = {
  Pen: "m4 16 12-12 4 4-12 12H4z M13 7l4 4",
  Marker: "M4 17 14 3l7 5-10 13z M6 14l7 5 M3 21h6",
  Line: "M5 19 19 5 M3 17h4v4H3z M17 3h4v4h-4z",
  Box: "M3 5h18v14H3z",
  Oval: "M21 12a9 8 0 1 1-18 0 9 8 0 1 1 18 0",
  Erase: "M9 20H7l-5-5L14 3l8 8-9 9H9z M7 10l8 8 M11 20h10",
};
const sizes = { Pen: 6, Marker: 28, Line: 5, Box: 5, Oval: 5, Erase: 30 };
const W = 600,
  H = 360;

export default function Doodle({ media, set, paper }) {
  const canvas = useRef(),
    dialog = useRef(),
    stroke = useRef(null);
  const history = useRef({ past: [], future: [] }).current;
  const [tool, select] = useState("Pen");
  const [widths, setWidths] = useState(sizes);
  const [alphas, setAlphas] = useState({ Marker: 45 });
  const [color, ink] = useState(inks[0]);
  const [grid, showGrid] = useState(false);
  const [expanded, expand] = useState(false);
  const [filled, fill] = useState(false);
  const [painting, busy] = useState(false);
  const size = widths[tool],
    opacity = alphas[tool] ?? 100;
  const shape = tool === "Box" || tool === "Oval";
  const ctx = () =>
    canvas.current.getContext("2d", { willReadFrequently: true });
  const snapshot = () => ctx().getImageData(0, 0, W, H);
  const saved = useRef();

  useLayoutEffect(() => {
    if (expanded) dialog.current.showModal();
    if (saved.current) ctx().putImageData(saved.current, 0, 0);
    else if (media.src) {
      const img = new Image();
      img.onload = () => ctx().drawImage(img, 0, 0, W, H);
      img.src = media.src;
      return () => {
        img.onload = null;
      };
    }
  }, [expanded]);

  function toggleSize() {
    if (stroke.current) return;
    saved.current = snapshot();
    expand(!expanded);
  }
  function save() {
    set(
      hasInk(snapshot().data)
        ? { src: canvas.current.toDataURL("image/png") }
        : {},
    );
  }
  function remember(previous) {
    history.past.push(previous);
    if (history.past.length > 20) history.past.shift();
    history.future.length = 0;
    save();
  }
  function travel(redo) {
    const from = redo ? history.future : history.past;
    if (!from.length || stroke.current) return;
    (redo ? history.past : history.future).push(snapshot());
    ctx().putImageData(from.pop(), 0, 0);
    save();
  }
  function clear() {
    const before = snapshot();
    ctx().clearRect(0, 0, W, H);
    remember(before);
  }
  function point(e) {
    const b = canvas.current.getBoundingClientRect();
    return [
      ((e.clientX - b.left) * W) / b.width,
      ((e.clientY - b.top) * H) / b.height,
    ];
  }
  function start(e) {
    if (stroke.current || e.button !== 0 || !e.isPrimary) return;
    canvas.current.setPointerCapture(e.pointerId);
    const s = (stroke.current = {
      id: e.pointerId,
      tool,
      color,
      size,
      opacity,
      filled,
      points: [point(e)],
      before: snapshot(),
    });
    busy(true);
    paintStroke(ctx(), s);
  }
  function move(e) {
    const s = stroke.current;
    if (s?.id !== e.pointerId) return;
    const p = point(e),
      last = s.points.at(-1);
    if (Math.hypot(last[0] - p[0], last[1] - p[1]) < 0.6) return;
    if (["Line", "Box", "Oval"].includes(s.tool)) s.points[1] = p;
    else s.points.push(p);
    const g = ctx();
    g.putImageData(s.before, 0, 0);
    paintStroke(g, s);
  }
  function finish(e) {
    const s = stroke.current;
    if (s?.id !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    stroke.current = null;
    busy(false);
    if (e.type === "pointercancel") ctx().putImageData(s.before, 0, 0);
    else remember(s.before);
  }

  const pad = (
    <div className="doodle-pad">
      <div className="dp-head">
        <button
          type="button"
          aria-pressed={grid}
          onClick={() => showGrid(!grid)}
        >
          Grid
        </button>
        <button
          type="button"
          disabled={painting || !history.past.length}
          onClick={() => travel(false)}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={painting || !history.future.length}
          onClick={() => travel(true)}
        >
          Redo
        </button>
        <button type="button" disabled={painting || !media.src} onClick={clear}>
          Clear
        </button>
        <button type="button" disabled={painting} onClick={toggleSize}>
          {expanded ? "Done" : "Expand"}
        </button>
      </div>
      <canvas
        width={W}
        height={H}
        ref={canvas}
        aria-label="Doodle canvas"
        className={grid ? "dp-grid" : ""}
        style={{ backgroundColor: paper }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      />
      <div className="dp-tools" role="group" aria-label="Drawing tools">
        {Object.entries(tools).map(([name, path]) => (
          <button
            type="button"
            key={name}
            aria-pressed={tool === name}
            onClick={() => select(name)}
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
            {name}
          </button>
        ))}
      </div>
      <Colors
        label="Brush"
        colors={inks}
        value={color}
        onChange={(c) => {
          ink(c);
          if (tool === "Erase") select("Pen");
        }}
      />
      <div className="dp-range">
        <label>
          <span>
            Size <output>{size}px</output>
          </span>
          <input
            type="range"
            aria-label="Brush size"
            min="1"
            max="60"
            value={size}
            onChange={(e) =>
              setWidths({ ...widths, [tool]: Number(e.target.value) })
            }
          />
        </label>
        <label>
          <span>
            Opacity <output>{opacity}%</output>
          </span>
          <input
            type="range"
            aria-label="Opacity"
            min="5"
            max="100"
            value={opacity}
            onChange={(e) =>
              setAlphas({ ...alphas, [tool]: Number(e.target.value) })
            }
          />
        </label>
        {shape && (
          <button
            type="button"
            aria-pressed={filled}
            onClick={() => fill(!filled)}
          >
            Fill
          </button>
        )}
      </div>
    </div>
  );
  return expanded ? (
    <dialog
      ref={dialog}
      className="dp-focus"
      aria-label="Doodle editor"
      onCancel={(e) => {
        e.preventDefault();
        toggleSize();
      }}
    >
      {pad}
    </dialog>
  ) : (
    pad
  );
}
