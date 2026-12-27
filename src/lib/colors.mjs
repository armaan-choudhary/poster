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

export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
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
