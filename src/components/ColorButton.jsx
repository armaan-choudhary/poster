import React, { useRef, useState, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import {
  colorToHex,
  colorToRgbaString,
  hslToRgb,
  normalizeColor,
  parseColor,
  rgbToHsl,
} from "../lib/studioAppearance.mjs";
import "../styles/colors.css";

export function hexToHsl(hex) {
  const c = parseColor(hex);
  if (!c) return [24, 80, 60];
  return rgbToHsl(c.r, c.g, c.b);
}

export function hslToHex(h, s, l, a = 1) {
  const { r, g, b } = hslToRgb(h, s, l);
  return colorToHex({ r, g, b, a }, a < 0.999);
}

export default function ColorButton({
  value,
  label,
  onChange,
  className = "color-chip",
  style,
  allowAlpha = true,
  children,
}) {
  const [open, setOpen] = useState(false);
  const bg = style ?? { background: colorToRgbaString(value) || value };
  return (
    <>
      <button
        type="button"
        className={className + " color-checker"}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        style={bg}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <ColorEditor
            value={value}
            label={label}
            allowAlpha={allowAlpha}
            onChange={onChange}
            dismiss={() => setOpen(false)}
          />,
          document.body,
        )}
    </>
  );
}

const quickSwatches = [
  "#faf3df",
  "#fff8ed",
  "#171928",
  "#f68449",
  "#e55545",
  "#f6cb69",
  "#9edbc5",
  "#89c2ff",
  "#b9a3ed",
  "#ff7094",
];

function ColorEditor({ value, label, allowAlpha = true, onChange, dismiss }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    dialog.current?.showModal?.();
  }, []);
  const initialParsed = parseColor(value) || { r: 246, g: 132, b: 73, a: 1 };
  const [text, setText] = useState(() => normalizeColor(value, "#f68449", allowAlpha));
  const [[h, s, l], setHsl] = useState(() =>
    rgbToHsl(initialParsed.r, initialParsed.g, initialParsed.b),
  );
  const [alpha, setAlpha] = useState(() =>
    allowAlpha ? Math.round((initialParsed.a ?? 1) * 100) : 100,
  );
  const parsed = parseColor(text);
  const valid = Boolean(parsed);

  function input(next) {
    setText(next);
    const p = parseColor(next);
    if (p) {
      setHsl(rgbToHsl(p.r, p.g, p.b));
      if (allowAlpha) setAlpha(Math.round((p.a ?? 1) * 100));
    }
  }

  function apply() {
    if (!valid) return;
    const out = normalizeColor(text, value, allowAlpha);
    dialog.current?.close?.();
    if (out.toLowerCase() !== String(value || "").toLowerCase()) onChange(out);
  }

  const previewCss = valid
    ? colorToRgbaString({ ...parsed, a: allowAlpha ? parsed.a : 1 })
    : colorToRgbaString(value) || value;
  const opaqueHex = hslToHex(h, s, l, 1);

  return (
    <dialog
      ref={dialog}
      className="color-editor"
      aria-label={label + " picker"}
      onCancel={(e) => e.stopPropagation()}
      onClose={dismiss}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && e.target.type === "text") apply();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <strong>{label}</strong>
      <div className="color-swatches" role="group" aria-label="Quick swatches">
        {quickSwatches.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={"Choose " + c}
            aria-pressed={text.toLowerCase() === c}
            style={{ background: c }}
            onClick={() => input(allowAlpha && alpha < 100 ? colorToHex({ ...parseColor(c), a: alpha / 100 }, true) : c)}
          />
        ))}
        {allowAlpha && (
          <button
            type="button"
            aria-label="Choose transparent"
            aria-pressed={valid && parsed.a === 0}
            className="color-checker-swatch"
            onClick={() => input("#00000000")}
          >
            ∅
          </button>
        )}
      </div>
      <div className="color-value">
        <i className="color-checker">
          <span style={{ background: previewCss }} />
        </i>
        {typeof window !== "undefined" && window.EyeDropper && (
          <button
            type="button"
            aria-label="Sample screen colour"
            onClick={async () => {
              try {
                const { sRGBHex } = await new window.EyeDropper().open();
                input(sRGBHex);
              } catch {
                /* User dismissed the eyedropper. */
              }
            }}
          >
            ⌖
          </button>
        )}
        <input
          aria-label="Hex or RGBA color"
          type="text"
          maxLength={32}
          value={text}
          aria-invalid={!valid}
          onChange={(e) => input(e.target.value)}
        />
      </div>
      {["Hue", "Saturation", "Lightness"].map((name, i) => (
        <label key={name}>
          {name}
          <input
            type="range"
            min="0"
            max={i ? 100 : 360}
            value={[h, s, l][i]}
            style={{
              background: [
                "linear-gradient(90deg,red,yellow,lime,cyan,blue,magenta,red)",
                `linear-gradient(90deg,#888,hsl(${h} 100% 50%))`,
                `linear-gradient(90deg,#000,hsl(${h} ${s}% 50%),#fff)`,
              ][i],
            }}
            onChange={(e) => {
              const next = [h, s, l];
              next[i] = Number(e.target.value);
              setHsl(next);
              setText(hslToHex(...next, allowAlpha ? alpha / 100 : 1));
            }}
          />
        </label>
      ))}
      {allowAlpha && (
        <label>
          Alpha
          <input
            type="range"
            min="0"
            max="100"
            aria-label="Alpha transparency"
            value={alpha}
            style={{
              background: `linear-gradient(90deg, transparent, ${opaqueHex}), repeating-conic-gradient(#555 0% 25%, #888 0% 50%) 0 0 / 10px 10px`,
            }}
            onChange={(e) => {
              const a = Number(e.target.value);
              setAlpha(a);
              setText(hslToHex(h, s, l, a / 100));
            }}
          />
          <output>{alpha}%</output>
        </label>
      )}
      <div className="color-actions">
        <button type="button" onClick={() => dialog.current?.close?.()}>
          Cancel
        </button>
        <button type="button" className="hot" disabled={!valid} onClick={apply}>
          Apply
        </button>
      </div>
    </dialog>
  );
}
