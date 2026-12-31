// Keep the first entries stable for saved defaults and Studio templates.
export const accents = [
  "#f17b45",
  "#ffe9cb",
  "#e786b7",
  "#8de5bd",
  "#ff5768",
  "#ffcb55",
  "#b9a3ed",
  "#89c2ff",
  "#2fc5c5",
  "#78b556",
  "#9662e1",
  "#ff95a1",
  "#5a77df",
  "#ffffff",
  "#986046",
  "#171928",
];

import { parseColor, flattenColor } from "./studioAppearance.mjs";

export function luminance(hex) {
  const parsed = parseColor(hex);
  const rgba = parsed ? (parsed.a < 0.999 ? flattenColor(parsed) : parsed) : { r: 0, g: 0, b: 0 };
  const [r, g, b] = [rgba.r, rgba.g, rgba.b].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function lettering(bg) {
  const light = luminance(bg);
  if (light > 0.2) return "#160e0d";
  return light > 0.18 ? "#000000" : "#ffffff";
}
export function lowContrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < 4.5;
}
