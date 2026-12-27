import { wrapCaption } from "./reading.mjs";
import { cell, loadStickers, drawSticker } from "./stickers";
const ink = "#382938";
const imageCache = new Map();
export async function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  if (imageCache.size >= 120) imageCache.delete(imageCache.keys().next().value);
  imageCache.set(src, img);
  return img;
}
export function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}
export async function paint(c, p, compact = false) {
  const g = c.getContext("2d"),
    media = ["Photo", "Doodle"].includes(p.type);
  const style = p.style || {};
  const family = style.font || "Pixelify Sans";
  const face =
    family === "monospace" || family === "cursive"
      ? family
      : '"' + family + '", monospace';
  const font = "600 " + (compact ? 21 : 18) + "px " + face;
  const leading = compact ? 27 : 24;
  g.font = font;
  const fits = (str) => g.measureText(str).width <= 224;
  const lines = wrapCaption(p.text, fits);
  const limit = media ? 3 : 5;
  const clipped = compact && lines.length > limit;
  if (clipped) {
    lines.length = limit;
    const chars = Array.from(lines[limit - 1].trimEnd());
    while (chars.length && !fits(chars.join("") + "…")) chars.pop();
    lines[limit - 1] = chars.join("") + "…";
  }
  const top = media ? (compact ? 188 : 210) : p.type === "Voice" ? 138 : 62;
  const h = Math.max(
    p.type === "Note" ? 210 : 180,
    top + lines.length * leading + 34,
  );
  c.width = 520;
  c.height = h * 2;
  g.scale(2, 2);
  g.fillStyle = ink;
  g.fillRect(0, 16, 260, h - 16);
  g.fillStyle =
    style.paper ||
    {
      Note: "#ffe594",
      Voice: "#cfc0fa",
      Photo: "#fffdf3",
      Doodle: "#c1e5d3",
    }[p.type];
  g.fillRect(2, 18, 256, h - 20);
  g.fillStyle = "#352a2614";
  if (!media || p.type === "Doodle")
    for (let y = 34; y < h - 12; y += leading) g.fillRect(4, y, 252, 1);
  if (p.type === "Doodle")
    for (let x = 14; x < 250; x += leading) g.fillRect(x, 20, 1, h - 22);
  g.fillStyle = style.tape || "#e7bc7b";
  g.fillRect(89, 4, 82, 26);
  if (media) {
    const img = await loadImage(p.src);
    g.imageSmoothingEnabled = !p.demo;
    const scale = Math.min(230 / img.width, (compact ? 136 : 163) / img.height);
    g.drawImage(
      img,
      130 - (img.width * scale) / 2,
      (compact ? 98 : 113) - (img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  }
  g.fillStyle = style.ink || ink;
  g.font = font;
  if (p.type === "Voice") {
    g.font = "bold 16px monospace";
    g.fillStyle = "#242331";
    g.fillRect(10, 32, 240, 78);
    g.fillStyle = style.tape || "#d67a41";
    g.fillRect(14, 40, 232, 20);
    g.fillStyle = "#191923";
    g.fillText("▶   SIDE A", 24, 56);
    g.fillText("0:" + String(Math.ceil(p.seconds)).padStart(2, "0"), 185, 56);
    for (const x of [62, 198]) {
      g.fillStyle = "#efe4cd";
      g.fillRect(x - 14, 69, 28, 28);
      g.fillStyle = "#151422";
      g.fillRect(x - 8, 75, 16, 16);
    }
    g.fillStyle = "#706757";
    g.fillRect(92, 75, 76, 16);
    g.fillStyle = style.ink || ink;
  }
  g.font = font;
  lines.forEach((l, i) => g.fillText(l, 18, top + i * leading));
  g.font = '600 17px "Pixelify Sans", monospace';
  const author = Array.from("— " + (p.author || "anonymous"));
  if (compact && !fits(author.join(""))) {
    while (author.length && !fits(author.join("") + "…")) author.pop();
    author.push("…");
  }
  g.fillText(author.join(""), 18, h - 19, 224);
  if (style.sticker && cell(style.sticker)) {
    try {
      const atlas = await loadStickers();
      g.save();
      g.translate(228, 28);
      g.rotate(0.18);
      drawSticker(g, atlas, style.sticker, 44);
      g.restore();
    } catch {}
  }
}
export function download(cards, name, story = false) {
  const c = document.createElement("canvas"),
    g = c.getContext("2d"),
    cols = Math.ceil(Math.sqrt(cards.length));
  const cell = Math.max(...cards.map((a) => a.height)) + 50;
  const scale = story
    ? 1
    : Math.min(1, 6500 / (cell * Math.ceil(cards.length / cols)));
  c.width = story ? 1080 : cols * 580 * scale;
  c.height = story
    ? 1920
    : (cell * Math.ceil(cards.length / cols) + 140) * scale;
  g.fillStyle = "#fff7e4";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#ebd9bd";
  for (let x = 0; x < c.width; x += 36)
    for (let y = 0; y < c.height; y += 36) g.fillRect(x, y, 3, 3);
  g.scale(scale, scale);
  g.fillStyle = ink;
  g.font = "bold 42px monospace";
  g.textAlign = "center";
  g.fillText(
    "POSTER  /  @" + name,
    c.width / scale / 2,
    story ? 220 : 84,
    c.width / scale - 40,
  );
  cards.forEach((a, i) => {
    const s = story ? Math.min(1.64, 1330 / a.height) : 1;
    g.drawImage(
      a,
      story ? 540 - (a.width * s) / 2 : 30 + (i % cols) * 580,
      story ? 960 - (a.height * s) / 2 : 120 + Math.floor(i / cols) * cell,
      a.width * s,
      a.height * s,
    );
  });
  return downloadPng(c, name + (story ? "-story" : "-poster"));
}
export async function downloadPng(c, filename) {
  const blob = await new Promise((resolve) => c.toBlob(resolve));
  if (!blob) throw Error("Could not create PNG.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename + ".png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
