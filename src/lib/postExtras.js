import { loadImage } from "./art";
import { extractPaletteFromPixels } from "./postStudioExtras.mjs";

export async function extractImagePalette(src, count = 5) {
  const img = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 48;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, 48, 48);
  const pixels = g.getImageData(0, 0, 48, 48).data;
  return extractPaletteFromPixels(pixels, count);
}

/**
 * Splits a wide panorama image into `slices` seamless 1080×height photo layers.
 */
export async function splitPanorama(src, slices = 3, height = 1080, makeId = () => crypto.randomUUID()) {
  const img = await loadImage(src);
  const totalW = img.naturalWidth;
  const totalH = img.naturalHeight;
  const targetRatio = (1080 * slices) / height;
  const imgRatio = totalW / totalH;

  let cropW = totalW;
  let cropH = totalH;
  let sx0 = 0;
  let sy0 = 0;
  if (imgRatio > targetRatio) {
    cropW = totalH * targetRatio;
    sx0 = (totalW - cropW) / 2;
  } else {
    cropH = totalW / targetRatio;
    sy0 = (totalH - cropH) / 2;
  }

  const sliceW = cropW / slices;
  const layers = [];
  for (let i = 0; i < slices; i++) {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = height;
    c.getContext("2d").drawImage(
      img,
      sx0 + i * sliceW,
      sy0,
      sliceW,
      cropH,
      0,
      0,
      1080,
      height,
    );
    layers.push({
      id: makeId(),
      type: "photo",
      src: c.toDataURL("image/jpeg", 0.92),
      x: i * 1080 + 540,
      y: height / 2,
      w: 1080,
      h: height,
      angle: 0,
      opacity: 100,
      shadow: false,
      frame: "None",
      mask: "None",
      zoom: 1,
      brightness: 100,
      contrast: 100,
    });
  }
  return layers;
}

const VIBES_KEY = "poster-custom-vibes";
export function loadVibes() {
  try {
    const raw = localStorage.getItem(VIBES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
export function saveVibes(list) {
  try {
    localStorage.setItem(VIBES_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    /* ignore quota errors */
  }
}
