import React, { useRef } from "react";
import { mapFrame } from "../lib/reading.mjs";
const paper = {
  Note: "#ffe49a",
  Photo: "#ffe9cb",
  Doodle: "#9edbc5",
  Voice: "#b9a3ed",
};
export default function Minimap({ boxes, items, view, size, jump, lines }) {
  const drag = useRef(null);
  const frame = mapFrame(boxes, view, size);
  const { scale, tx, ty, x, y, w, h } = frame;
  function navigate(e) {
    const locked = drag.current;
    if (!locked || locked.id !== e.pointerId) return;
    const { inverse, scale, tx, ty } = locked;
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
    if (e.type === "pointermove" && !locked.moved) {
      if (Math.hypot(e.clientX - locked.x, e.clientY - locked.y) < 5) return;
      locked.moved = true;
    }
    jump(
      {
        x: (point.x - tx) / scale,
        y: (point.y - ty) / scale,
      },
      !locked.moved,
    );
  }
  function start(e) {
    if (e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    // Keep a fixed mapping for this gesture even as the viewport moves.
    drag.current = {
      ...frame,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      inverse: e.currentTarget.getScreenCTM().inverse(),
    };
    navigate(e);
  }
  if (!size.width || !boxes.length) return null;
  return (
    <svg
      className="pb-map"
      viewBox="0 0 120 80"
      role="group"
      aria-label="Wall minimap"
      tabIndex={0}
      onPointerDown={start}
      onPointerMove={navigate}
      onLostPointerCapture={(e) => {
        if (e.pointerId === drag.current?.id) drag.current = null;
      }}
      onKeyDown={(e) => {
        const delta = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[e.key];
        if (delta) {
          e.preventDefault();
          jump({
            x: x + w * (0.5 + delta[0] * 0.4),
            y: y + h * (0.5 + delta[1] * 0.4),
          });
        }
      }}
    >
      <title>Tap or drag to move around the wall</title>
      <Markers {...{ lines, items, boxes, tx, ty, scale }} />
      <rect
        x={tx + x * scale}
        y={ty + y * scale}
        width={Math.max(2, w * scale)}
        height={Math.max(2, h * scale)}
        fill="#f17b4520"
        stroke="#ff8447"
        strokeWidth="1.8"
      />
    </svg>
  );
}

const Markers = React.memo(function Markers({ lines, items, boxes, tx, ty, scale }) {
  return (
    <>
      <g transform={`translate(${tx},${ty}) scale(${scale})`}>
        {lines.map((line, i) => (
          <polyline
            key={i}
            points={line.points.join(" ")}
            vectorEffect="non-scaling-stroke"
            fill="none"
            stroke={line.color}
            strokeWidth=".8"
          />
        ))}
      </g>
      {items.map((item, i) => {
        const [l, t, r, b] = boxes[i];
        return (
          <rect
            key={item.id}
            x={tx + l * scale}
            y={ty + t * scale}
            width={Math.max(2, (r - l) * scale)}
            height={Math.max(2, (b - t) * scale)}
            rx=".8"
            fill={
              item.p?.style?.paper ||
              paper[item.p?.type] ||
              item.color ||
              "#89a3cf"
            }
            stroke="#10121d"
            strokeWidth=".6"
          />
        );
      })}
    </>
  );
});
