import React, { useState } from "react";
import ColorButton from "../ColorButton";
import { Slider } from "./StudioControls";
import {
  LIBRARY_KEYS,
  gradientToCss,
  loadLocalLibrary,
  parseGradient,
  saveLocalLibrary,
} from "../../lib/studioAppearance.mjs";

const DEFAULT_GRAD = {
  type: "linear",
  angle: 135,
  cx: 0.5,
  cy: 0.5,
  stops: [
    { color: "#f6ead6", pos: 0 },
    { color: "#f68449", pos: 1 },
  ],
};

export default function GradientEditor({
  value,
  onChange,
  label = "Gradient",
  showLibrary = true,
}) {
  const grad = parseGradient(value) || DEFAULT_GRAD;
  const [lib, setLib] = useState(() =>
    showLibrary ? loadLocalLibrary(LIBRARY_KEYS.gradients, 24) : [],
  );

  function commit(next) {
    onChange(gradientToCss(next));
  }

  function updateStop(idx, patch) {
    const stops = grad.stops.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    commit({ ...grad, stops });
  }

  function addStop() {
    if (grad.stops.length >= 8) return;
    const stops = [...grad.stops, { color: "#b9a3ed", pos: 0.5 }].sort(
      (a, b) => a.pos - b.pos,
    );
    commit({ ...grad, stops });
  }

  function removeStop(idx) {
    if (grad.stops.length <= 2) return;
    commit({ ...grad, stops: grad.stops.filter((_, i) => i !== idx) });
  }

  function moveStop(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= grad.stops.length) return;
    const stops = [...grad.stops];
    const tmpColor = stops[idx].color;
    stops[idx] = { ...stops[idx], color: stops[target].color };
    stops[target] = { ...stops[target], color: tmpColor };
    commit({ ...grad, stops });
  }

  function saveToLibrary() {
    const name = window.prompt("Name this gradient:", "Custom gradient");
    if (!name) return;
    const css = gradientToCss(grad);
    const entry = {
      id: "gr-" + Math.random().toString(36).slice(2, 9),
      name: name.trim().slice(0, 32) || "Custom gradient",
      value: css,
    };
    const res = saveLocalLibrary(LIBRARY_KEYS.gradients, [entry, ...lib], 24);
    setLib(res.items);
  }

  function renameSaved(id, currentName) {
    const nextName = window.prompt("Rename gradient:", currentName);
    if (!nextName) return;
    const res = saveLocalLibrary(
      LIBRARY_KEYS.gradients,
      lib.map((x) => (x.id === id ? { ...x, name: nextName.trim().slice(0, 32) } : x)),
      24,
    );
    setLib(res.items);
  }

  function deleteSaved(id) {
    const res = saveLocalLibrary(
      LIBRARY_KEYS.gradients,
      lib.filter((x) => x.id !== id),
      24,
    );
    setLib(res.items);
  }

  const previewCss = gradientToCss(grad);

  return (
    <div className="ps-grad-editor" role="group" aria-label={label + " editor"}>
      <div className="ps-grad-preview" aria-hidden="true">
        <span style={{ background: previewCss }} />
      </div>
      <div className="ps-row" role="group" aria-label="Gradient type">
        {["linear", "radial", "conic"].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={grad.type === t}
            onClick={() => commit({ ...grad, type: t })}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      {grad.type !== "radial" && (
        <Slider
          label="Angle"
          min={0}
          max={360}
          unit="°"
          value={grad.angle}
          change={(angle) => commit({ ...grad, angle })}
        />
      )}
      {grad.type !== "linear" && (
        <>
          <Slider
            label="Center X"
            min={0}
            max={100}
            unit="%"
            value={Math.round(grad.cx * 100)}
            change={(v) => commit({ ...grad, cx: v / 100 })}
          />
          <Slider
            label="Center Y"
            min={0}
            max={100}
            unit="%"
            value={Math.round(grad.cy * 100)}
            change={(v) => commit({ ...grad, cy: v / 100 })}
          />
        </>
      )}
      {grad.stops.map((st, idx) => (
        <div className="ps-grad-stop" key={idx}>
          <ColorButton
            label={`Stop ${idx + 1} colour`}
            value={st.color}
            onChange={(color) => updateStop(idx, { color })}
          />
          <input
            type="range"
            min={0}
            max={100}
            aria-label={`Stop ${idx + 1} position`}
            value={Math.round(st.pos * 100)}
            onChange={(e) => updateStop(idx, { pos: Number(e.target.value) / 100 })}
          />
          <small>{Math.round(st.pos * 100)}%</small>
          <button
            type="button"
            className="ps-mini-btn"
            aria-label={`Swap stop ${idx + 1} earlier`}
            disabled={idx === 0}
            onClick={() => moveStop(idx, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="ps-mini-btn"
            aria-label={`Swap stop ${idx + 1} later`}
            disabled={idx === grad.stops.length - 1}
            onClick={() => moveStop(idx, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="ps-mini-btn is-danger"
            aria-label={`Remove stop ${idx + 1}`}
            disabled={grad.stops.length <= 2}
            onClick={() => removeStop(idx)}
          >
            ×
          </button>
        </div>
      ))}
      <div className="ps-row">
        <button type="button" disabled={grad.stops.length >= 8} onClick={addStop}>
          + Stop
        </button>
        {showLibrary && (
          <button type="button" onClick={saveToLibrary}>
            Save gradient
          </button>
        )}
      </div>
      {showLibrary && lib.length > 0 && (
        <div className="ps-grad-lib" role="group" aria-label="Saved gradients">
          <small>Saved gradients</small>
          {lib.map((item) => (
            <div className="ps-grad-lib-item" key={item.id}>
              <button
                type="button"
                aria-pressed={value === item.value}
                onClick={() => onChange(item.value)}
              >
                <i style={{ background: item.value }} aria-hidden="true" />
                <span>{item.name}</span>
              </button>
              <button
                type="button"
                className="ps-mini-btn"
                aria-label={`Rename ${item.name}`}
                onClick={() => renameSaved(item.id, item.name)}
              >
                ✎
              </button>
              <button
                type="button"
                className="ps-mini-btn is-danger"
                aria-label={`Delete ${item.name}`}
                onClick={() => deleteSaved(item.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
