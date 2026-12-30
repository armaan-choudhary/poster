import { sceneUrls } from "../../lib/city";
import { compose } from "../../lib/postTemplates.mjs";

export const uid = () => crypto.randomUUID();
export const sample = [sceneUrls.Rain, sceneUrls.Sunset, sceneUrls.Train];
export const fontList = [
  "Pixelify Sans",
  "Georgia",
  "Arial",
  "monospace",
  "cursive",
  "Impact",
];

export const blank = () => ({
  id: uid(),
  name: "Untitled post",
  bg: "#f6ead6",
  height: 1080,
  count: 1,
  layers: [],
  independent: false,
  custom: [],
});

export function starter() {
  const initial = compose("Scrapbook", sample, 1080, 1, false);
  return {
    ...blank(),
    ...initial,
    layers: initial.layers.map((l) => ({ ...l, example: l.type === "photo" })),
    demo: true,
  };
}

export const pages = (n) => Array.from({ length: n }, (_, i) => i);

export const tools = [
  "Design",
  "Photos",
  "Text",
  "Stickers",
  "Draw",
  "Threads",
  "Layers",
];

export const scrapSizes = {
  Tape: [390, 110],
  Ticket: [440, 208],
  Stamp: [230, 270],
  Paper: [490, 375],
  Arrow: [360, 155],
  Star: [240, 240],
};

export function relativeTime(ts) {
  if (!ts) return "";
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export async function readPhoto(file) {
  if (/heic|heif/i.test(file.type || file.name)) {
    throw new Error("HEIC photos aren't supported here. Export as JPEG or PNG first.");
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas"),
      s = Math.min(1, 2160 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    if (file.type === "image/png") return c.toDataURL("image/png");
    const webp = c.toDataURL("image/webp", 0.92);
    // Avoid huge uncompressed PNG fallback on browsers lacking WebP encoding.
    if (webp.startsWith("data:image/webp")) return webp;
    return c.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(url);
  }
}
