import React, { useRef, useState, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import "../styles/colors.css";

export function hexToHsl(hex) {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex);
  if (!m) return [24, 80, 60];
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0,
    s = 0;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h =
      max === r
        ? ((g - b) / d + (g < b ? 6 : 0)) / 6
        : max === g
          ? ((b - r) / d + 2) / 6
          : ((r - g) / d + 4) / 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}
export function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) =>
    Math.round(
      255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))),
    )
      .toString(16)
      .padStart(2, "0");
  return "#" + f(0) + f(8) + f(4);
}
export default function ColorButton({ value, label, onChange, className = "color-chip", style, children }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-label={label} title={label}
      aria-haspopup="dialog" style={style ?? {background: value}}
      onClick={() => setOpen(true)}>{children}</button>
    {open && createPortal(
      <ColorEditor value={value} label={label} onChange={onChange} dismiss={() => setOpen(false)} />,
      document.body)}
  </>;
}

const quickSwatches = [
  "#faf3df", "#fff8ed", "#171928", "#f68449", "#e55545",
  "#f6cb69", "#9edbc5", "#89c2ff", "#b9a3ed", "#ff7094",
];

function ColorEditor({ value, label, onChange, dismiss }) {
  const dialog = useRef(null);
  useLayoutEffect(() => { dialog.current.showModal(); }, []);
  const [hex, setHex] = useState(value);
  const [[h,s,l], setHsl] = useState(() => hexToHsl(value));
  const valid = /^#[0-9a-f]{6}$/i.test(hex);
  function input(next) {
    setHex(next);
    if (/^#[0-9a-f]{6}$/i.test(next)) setHsl(hexToHsl(next));
  }
  function apply() {
    if (!valid) return;
    dialog.current.close();
    if (hex.toLowerCase() !== value.toLowerCase()) onChange(hex.toLowerCase());
  }
  return (
      <dialog ref={dialog} className="color-editor" aria-label={label + " picker"}
        onCancel={e => e.stopPropagation()} onClose={dismiss}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === "Enter" && e.target.type === "text") apply();
        }}
        onClick={e => e.stopPropagation()}>
        <strong>{label}</strong>
        <div className="color-swatches" role="group" aria-label="Quick swatches">
          {quickSwatches.map(c => (
            <button key={c} type="button" aria-label={"Choose " + c}
              aria-pressed={hex.toLowerCase() === c}
              style={{background: c}}
              onClick={() => input(c)} />
          ))}
        </div>
        <div className="color-value">
          <i style={{background: valid ? hex : value}} />
          {window.EyeDropper && <button type="button" aria-label="Sample screen colour"
            onClick={async () => {
              try {
                const { sRGBHex } = await new window.EyeDropper().open();
                input(sRGBHex);
              } catch { /* User dismissed the eyedropper. */ }
            }}>⌖</button>}
          <input aria-label="Hex color" type="text" maxLength={7} value={hex}
            aria-invalid={!valid} onChange={e => input(e.target.value)} />
        </div>
        {["Hue", "Saturation", "Lightness"].map((name, i) => (
          <label key={name}>{name}
            <input type="range" min="0" max={i ? 100 : 360} value={[h,s,l][i]}
              style={{background: [
                "linear-gradient(90deg,red,yellow,lime,cyan,blue,magenta,red)",
                "linear-gradient(90deg,#888,hsl("+h+" 100% 50%))",
                "linear-gradient(90deg,#000,hsl("+h+" "+s+"% 50%),#fff)"
              ][i]}}
              onChange={e => {
                const next = [h,s,l];
                next[i] = Number(e.target.value);
                setHsl(next);
                setHex(hslToHex(...next));
              }} />
          </label>
        ))}
        <div className="color-actions">
          <button type="button" onClick={() => dialog.current.close()}>Cancel</button>
          <button type="button" className="hot" disabled={!valid} onClick={apply}>Apply</button>
        </div>
      </dialog>
  );
}
