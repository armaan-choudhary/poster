import React, { useEffect, useState } from "react";
import Colors from "./Colors";
import { accents } from "../lib/colors.mjs";
import { removeThread, toggleThread, updateThread } from "../lib/studioThreads.mjs";

export function useThreads(state, edit, enabled) {
  const [start, pick] = useState(null);
  const [color, ink] = useState(accents[0]);
  const [lineStyle, setLineStyle] = useState("solid");
  const [lineWidth, setLineWidth] = useState(8);
  const [sag, setSag] = useState(0.28);
  const [arrow, setArrow] = useState("none");
  const layers = state.layers.filter((l) => !l.qr && !l.hidden);
  const first = layers.find((l) => l.id === start);
  const threads = state.threads || [];
  useEffect(() => {
    if (!enabled) pick(null);
  }, [enabled]);
  function tap(l) {
    if (!l || l.qr || l.hidden || first === l) return pick(null);
    if (!first) return pick(l.id);
    const crossSlide = first.page != null && l.page != null && first.page !== l.page;
    edit({
      threads: toggleThread(threads, first.id, l.id, color, {
        style: lineStyle,
        width: lineWidth,
        sag,
        arrow,
        crossSlide,
      }),
    });
    pick(null);
  }
  function removeOne(t) {
    edit({ threads: removeThread(threads, t.a, t.b) });
  }
  function patchOne(t, patch) {
    edit({ threads: updateThread(threads, t.a, t.b, patch) });
  }
  function toggleFront() {
    edit({ threadsFront: !state.threadsFront });
  }
  return {
    layers,
    allLayers: state.layers,
    first,
    tap,
    color,
    ink,
    lineStyle,
    setLineStyle,
    lineWidth,
    setLineWidth,
    sag,
    setSag,
    arrow,
    setArrow,
    threads,
    threadsFront: !!state.threadsFront,
    toggleFront,
    removeOne,
    patchOne,
    edit,
  };
}

function labelOf(l, idx) {
  if (!l) return "Layer";
  const text = l.text || l.symbol || l.sticker || l.post?.author || l.scrap || l.type || "Photo";
  return `${idx + 1} · ${String(text).slice(0, 16)}`;
}

export default function StudioThreads({ model }) {
  const {
    layers,
    allLayers = layers,
    first,
    tap,
    color,
    ink,
    lineStyle = "solid",
    setLineStyle,
    lineWidth = 8,
    setLineWidth,
    sag = 0.28,
    setSag,
    arrow = "none",
    setArrow,
    threads,
    threadsFront = false,
    toggleFront,
    removeOne,
    patchOne,
    edit,
  } = model;

  return (
    <div className="studio-threads">
      <Colors label="Thread" colors={accents} value={color} onChange={ink} />
      {setLineStyle && (
        <div className="ps-row" role="group" aria-label="Thread style">
          {["solid", "dashed", "dotted"].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={lineStyle === s}
              onClick={() => setLineStyle(s)}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      )}
      <div className="ps-row" role="group" aria-label="Thread arrows">
        {[
          ["none", "Plain"],
          ["end", "Arrow →"],
          ["both", "↔ Both"],
        ].map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            aria-pressed={arrow === id}
            onClick={() => setArrow?.(id)}
          >
            {lbl}
          </button>
        ))}
      </div>
      {setLineWidth && (
        <label className="ps-range">
          Width
          <input
            type="range"
            min="3"
            max="22"
            value={lineWidth}
            onChange={(e) => setLineWidth(+e.target.value)}
          />
          <output>{lineWidth}px</output>
        </label>
      )}
      {setSag && (
        <label className="ps-range">
          Sag
          <input
            type="range"
            min="-50"
            max="80"
            value={Math.round(sag * 100)}
            onChange={(e) => setSag(+e.target.value / 100)}
          />
          <output>{Math.round(sag * 100)}%</output>
        </label>
      )}
      {toggleFront && (
        <button type="button" aria-pressed={threadsFront} onClick={toggleFront}>
          {threadsFront ? "Threads on top of layers" : "Threads behind layers"}
        </button>
      )}
      <small aria-live="polite">
        {layers.length < 2
          ? "Add at least two visible layers to connect them."
          : first
            ? "Layer " + (layers.indexOf(first) + 1) + " selected. Pick any other layer (cross-slide supported)."
            : "Tap two layers to connect them. Repeat to detach."}
      </small>
      <div className="thread-targets">
        {layers.map((l, i) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l === first}
            onClick={() => tap(l)}
          >
            {labelOf(l, i)}
          </button>
        ))}
      </div>
      {threads.length > 0 && (
        <div className="thread-list" role="group" aria-label="Active threads">
          {threads.map((t, i) => {
            const ia = allLayers.findIndex((l) => l.id === t.a);
            const ib = allLayers.findIndex((l) => l.id === t.b);
            return (
              <div className="thread-item" key={t.a + "-" + t.b + "-" + i}>
                <button
                  type="button"
                  className="thread-dot"
                  aria-label="Apply current thread color and style"
                  title="Apply current color & style"
                  style={{ background: t.color }}
                  onClick={() =>
                    patchOne?.(t, { color, style: lineStyle, width: lineWidth, sag, arrow })
                  }
                />
                <span>
                  {labelOf(allLayers[ia], ia)} → {labelOf(allLayers[ib], ib)}
                </span>
                <button
                  type="button"
                  className="thread-del"
                  aria-label="Remove thread"
                  onClick={() => removeOne?.(t)}
                >
                  ×
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              tap(null);
              edit({ threads: [] });
            }}
          >
            Clear threads ({threads.length})
          </button>
        </div>
      )}
    </div>
  );
}
