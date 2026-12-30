import ColorButton from "./ColorButton";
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
      <ColorButton className="pc-custom" label={"Custom " + label.toLowerCase() + " color"}
        value={value} onChange={onChange}
        style={custom ? { background: value, color: lettering(value) } : {}}>
        {custom ? "✓" : "+"}
      </ColorButton>
    </div>
  );
}
