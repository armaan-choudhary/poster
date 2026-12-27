import { lettering } from "./colors.mjs";
import { paint, loadImage, downloadPng } from "./art";
import { drawSticker, loadStickers } from "./stickers";
import { boardCards } from "./boardLayout.mjs";

// Preserve the compact wall view, including objects outside the current viewport.
export async function downloadBoard({ posts, layout, theme }, bg, handle, cards) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  const [atlas, wallpaper] = await Promise.all([
    loadStickers(),
    loadImage(bg),
    document.fonts.ready,
  ]);
  const labelFont = '700 20px "Pixelify Sans", monospace';
  g.font = labelFont;
  const items = [
    ...(await Promise.all(
      (cards ?? boardCards(posts, layout.positions)).map(async (item) => {
        const image = document.createElement("canvas");
        await paint(image, item.p, true);
        return {
          ...item,
          image,
          w: 240,
          h: (240 * image.height) / image.width,
        };
      }),
    )),
    ...layout.stickers.map((s) => ({ ...s, w: 88, h: 88 })),
    ...(layout.labels || []).map((l) => ({
      ...l,
      w: g.measureText(l.text || "Label").width + 42,
      h: 47,
    })),
  ];
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  function include(x, y) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  const centers = new Map();
  for (const item of items) {
    const { x, y, w, h, angle, scale, id } = item;
    const cx = x + w / 2,
      cy = y + h / 2,
      rad = (angle * Math.PI) / 180;
    centers.set(id, [cx, cy]);
    const a = (Math.abs(Math.cos(rad)) * scale) / 2,
      b = (Math.abs(Math.sin(rad)) * scale) / 2;
    include(cx - w * a - h * b, cy - h * a - w * b);
    include(cx + w * a + h * b, cy + h * a + w * b);
  }
  for (const line of layout.lines || [])
    for (const point of line.points) include(...point);
  const width = right - left + 128,
    height = bottom - top + 128;
  const zoom = Math.min(3, 4096 / width, 4096 / height);
  canvas.width = Math.ceil(width * zoom);
  canvas.height = Math.ceil(height * zoom);
  g.scale(zoom, zoom);
  g.translate(64 - left, 64 - top);
  const pattern = g.createPattern(wallpaper, "repeat");
  const tileScale = 384 / wallpaper.naturalWidth;
  pattern.setTransform(new DOMMatrix().scale(tileScale));
  g.fillStyle = pattern;
  g.fillRect(left - 64, top - 64, width, height);
  g.fillStyle = `rgba(5,7,17,${(theme?.dim ?? 20) / 100})`;
  g.fillRect(left - 64, top - 64, width, height);
  g.lineWidth = 4;
  g.lineCap = g.lineJoin = "round";
  for (const { a, b, color } of layout.threads || []) {
    if (!centers.has(a) || !centers.has(b)) continue;
    const [x, y] = centers.get(a),
      [u, v] = centers.get(b);
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo((x + u) / 2, (y + v) / 2 + 60, u, v);
    g.stroke();
  }
  for (const item of items.sort((a, b) => a.z - b.z)) {
    const { w, h, scale, angle, image, symbol } = item;
    g.save();
    g.translate(...centers.get(item.id));
    g.rotate((angle * Math.PI) / 180);
    g.scale(scale, scale);
    g.shadowColor = "#09071277";
    g.shadowOffsetX = 4 * zoom;
    g.shadowOffsetY = 6 * zoom;
    if (image) g.drawImage(image, -w / 2, -h / 2, w, h);
    else if (symbol) drawSticker(g, atlas, symbol, w);
    else {
      g.fillStyle = item.color || "#f17b45";
      g.fillRect(-w / 2, -h / 2, w, h);
      g.shadowColor = "transparent";
      g.strokeStyle = "#10121d";
      g.strokeRect(-w / 2, -h / 2, w, h);
      g.fillStyle = lettering(item.color || "#f17b45");
      g.font = labelFont;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(item.text || "Label", 0, 0);
    }
    g.restore();
  }
  for (const { points, color } of layout.lines || []) {
    if (!points.length) continue;
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(...points[0]);
    for (const p of points) g.lineTo(...p);
    g.stroke();
  }
  await downloadPng(canvas, handle + "-wall");
}
