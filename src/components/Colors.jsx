import React from "react";
import { lettering } from "../lib/colors.mjs";
import "../styles/colors.css";

export default function Colors({ label, colors, value, onChange }) {
  const custom = !colors.includes(value);
  return (
    <div className="poster-colors" role="group" aria-label={label + " colors"}>
      <div className="pc-strip">
        {colors.map((c) => (
          <button
            type="button"
            key={c}
            title={c}
            aria-label={label + " " + c}
            aria-pressed={value === c}
            style={{ backgroundColor: c, color: lettering(c) }}
            onClick={() => onChange(c)}
          >
            {value === c ? "✓" : ""}
          </button>
        ))}
      </div>
      <label
        className="pc-custom"
        title={"Custom " + label.toLowerCase() + " color"}
        style={
          custom ? { background: value, color: lettering(value) } : undefined
        }
      >
        {custom ? "✓" : "+"}
        <input
          type="color"
          aria-label={"Custom " + label.toLowerCase() + " color"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
