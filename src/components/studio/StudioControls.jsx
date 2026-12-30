import React, { useEffect, useRef } from "react";
import { drawScrapPreview } from "../../lib/postRender";

export const quickColors = [
  "#faf3df",
  "#1c1824",
  "#f68449",
  "#e63946",
  "#f4d35e",
  "#2a9d8f",
  "#95fcdc",
  "#457b9d",
  "#b9a3ed",
  "#ff9ccc",
];

export function ScrapIcon({ kind, color = "#ed7147" }) {
  const ref = useRef();
  useEffect(() => {
    if (ref.current) drawScrapPreview(ref.current, kind, color);
  }, [kind, color]);
  return <canvas ref={ref} width="84" height="56" aria-hidden="true" />;
}

export function Slider({ label, value, min = 0, max = 100, step = 1, unit = "", change }) {
  return (
    <label className="ps-range">
      <span>{label}</span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
      <output>
        {step < 1 ? Number(value).toFixed(2) : Math.round(value)}
        {unit}
      </output>
    </label>
  );
}

export function Choice({ label, value, values, change }) {
  return (
    <label className="ps-choice">
      <span>{label}</span>
      <select value={value} onChange={(e) => change(e.target.value)}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}

export function Fold({ title, badge, defaultOpen = false, children }) {
  return (
    <details className="ps-fold" open={defaultOpen || undefined}>
      <summary>
        <span>{title}</span>
        {badge ? <small>{badge}</small> : null}
      </summary>
      <div className="ps-fold-body">{children}</div>
    </details>
  );
}

export function SwatchRow({ label, value, onChange, colors = quickColors }) {
  return (
    <div className="ps-swatches" role="group" aria-label={label + " swatches"}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`${label} ${c}`}
          aria-pressed={(value || "").toLowerCase() === c.toLowerCase()}
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}
