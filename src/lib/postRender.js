import { backdropStack } from "./postProject.mjs";
import { tiles } from "./wallpaper";
import { backdrop, loadBackdrop } from "./city";
import { paintThreads } from "./studioThreads.mjs";
import { slideLayers } from "./postProject.mjs";
import { materials, paintTexture, sheetURL } from "./postTexture.mjs";
import { loadStickers, drawSticker } from "./stickers.js";

const images = new Map();
const requests = new WeakMap();
const tau = Math.PI * 2;

function load(layer) {
  if (!layer.src) {
    if (layer.type === "sticker") return loadStickers();
    if (layer.type === "text" && layer.font)
      return document.fonts
        .load(`100px ${layer.font}`, layer.text || "A")
        .catch(() => null);
    return null;
  }
  const { src } = layer;
  let pending = images.get(src);
  if (!pending) {
    const image = new Image();
    image.src = src;
    pending = image
      .decode()
      .then(() => image)
      .catch((error) => {
        images.delete(src);
        throw error;
      });
  }
  images.delete(src);
  images.set(src, pending);
  if (images.size > 24) images.delete(images.keys().next().value);
  return pending;
}

function randomSequence() {
  let seed = 91;
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

let noise;
function grain(g, amount, w, h) {
  if (!amount) return;
  if (!noise) {
    noise = document.createElement("canvas");
    noise.width = noise.height = 256;
    const ctx = noise.getContext("2d");
    const pixels = ctx.createImageData(256, 256);
    const random = randomSequence();
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data.fill(random() * 255, i, i + 3);
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  g.save();
  g.scale(2, 2);
  g.globalAlpha *= amount / 320;
  g.fillStyle = g.createPattern(noise, "repeat");
  g.fillRect(-w / 4, -h / 4, w / 2, h / 2);
  g.restore();
}

function shape(g, mask, w, h) {
  const x = w / 2,
    y = h / 2;
  g.beginPath();
  if (mask === "Oval") g.ellipse(0, 0, x, y, 0, 0, tau);
  else if (mask === "Arch") {
    const radius = Math.min(x, y);
    g.ellipse(0, -y + radius, x, radius, 0, Math.PI, tau);
    g.lineTo(x, y);
    g.lineTo(-x, y);
  } else if (mask === "Torn") {
    const random = randomSequence();
    const points = [
      [-x, -y],
      [x, -y],
      [x, y],
      [-x, y],
    ];
    points.forEach(([a, b], i) => {
      const [c, d] = points[(i + 1) % 4];
      const n = Math.ceil(Math.hypot(c - a, d - b) / 9);
      for (let j = 0; j < n; j++) {
        const edge = random() * Math.min(14, x / 8, y / 8);
        g.lineTo(
          a + ((c - a) * j) / n - (a === c ? Math.sign(a) * edge : 0),
          b + ((d - b) * j) / n - (b === d ? Math.sign(b) * edge : 0),
        );
      }
    });
  } else g.rect(-x, -y, w, h);
  g.closePath();
}

const filters = {
  Mono: "grayscale(1)",
  Warm: "sepia(.32) saturate(1.35)",
  Cool: "sepia(.22) hue-rotate(165deg) saturate(1.22)",
  Vintage: "sepia(.48) contrast(.84) saturate(.8)",
};

function photo(g, l, image) {
  const { w, h, frame, mask, zoom = 1, panX = 0, panY = 0 } = l;
  const film = frame === "Film";
  const border =
    frame && frame !== "None" ? Math.min(w, h) * (film ? 0.08 : 0.045) : 0;
  const extra = frame === "Polaroid" ? border * 2.5 : 0;
  if (border) {
    shape(g, mask, w, h);
    g.fillStyle = film ? "#181716" : "#fffdf6";
    g.fill();
    g.clip();
    if (film) {
      g.fillStyle = "#f3e8cd";
      for (let i = -h / 2 + border / 2; i < h / 2; i += border * 0.87)
        for (const side of [-1, 1])
          g.fillRect(
            (side * (w - border)) / 2 - border * 0.24,
            i,
            border * 0.48,
            border * 0.32,
          );
    }
  }
  g.translate(0, -extra / 2);
  const width = w - border * 2,
    height = h - border * 2 - extra;
  shape(g, mask, width, height);
  g.clip();
  if (!image) {
    g.fillStyle = "#c7c3bd";
    g.fillRect(-width / 2, -height / 2, width, height);
    g.fillStyle = "#28262b";
    g.textAlign = "center";
    g.font = "bold " + Math.min(36, width / 9, height / 4) + "px monospace";
    g.fillText("+ PHOTO", 0, 0);
    return;
  }
  const scale =
    zoom * Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const dw = image.naturalWidth * scale,
    dh = image.naturalHeight * scale;
  g.filter =
    `brightness(${l.brightness ?? 100}%) contrast(${l.contrast ?? 100}%) ${filters[l.filter] || ""}`.trim();
  g.drawImage(
    image,
    -dw / 2 + ((dw - width) * panX) / 200,
    -dh / 2 + ((dh - height) * panY) / 200,
    dw,
    dh,
  );
  g.filter = "none";
  grain(g, l.grain, width, height);
}

function lettering(g, l) {
  const lines = (l.text || "").split("\n");
  const curve = (l.curve || 0) / 100;
  const lineHeight = l.h / (lines.length + Math.abs(curve));
  g.font = `${lineHeight * 0.88}px ${l.font || "sans-serif"}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = l.color || "#222";
  g.lineJoin = "round";
  g.strokeStyle = l.outline || "transparent";
  g.lineWidth = lineHeight * 0.075;
  function paint(text) {
    if (l.outline) g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
  }
  lines.forEach((line, i) => {
    g.save();
    g.translate(0, (i - (lines.length - 1) / 2) * lineHeight);
    if (!curve) {
      const scale = Math.min(1, l.w / (g.measureText(line).width || 1));
      g.scale(scale, scale);
      paint(line);
    } else {
      const chars = Array.from(line);
      const widths = chars.map((c) => g.measureText(c).width);
      const total = widths.reduce((a, b) => a + b, 0) || 1;
      const scale = Math.min(1, l.w / total);
      const rise = curve * Math.min(lineHeight, total * scale * 0.27);
      let cursor = 0;
      chars.forEach((char, j) => {
        const t = (cursor + widths[j] / 2) / total - 0.5;
        g.save();
        g.translate(t * total * scale, rise * (4 * t * t - 0.5));
        g.rotate(Math.atan((8 * t * rise) / (total * scale)));
        g.scale(scale, scale);
        paint(char);
        g.restore();
        cursor += widths[j];
      });
    }
    g.restore();
  });
}

function scrap(g, { scrap, color, w, h }) {
  const x = w / 2,
    y = h / 2,
    unit = Math.min(w, h);
  const random = randomSequence();
  g.fillStyle = color || "#f8ce69";
  g.strokeStyle = "#312117";
  g.lineWidth = unit * 0.014;
  g.beginPath();
  if (scrap === "Star") {
    for (const size of [1, 0.81]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10,
          r = size * (i % 2 ? 0.46 : 1);
        g.lineTo(x * r * Math.sin(a), -y * r * Math.cos(a));
      }
      g.closePath();
      if (size === 1) g.fill();
    }
    g.setLineDash([unit * 0.04, unit * 0.02]);
    g.stroke();
    return;
  }
  if (scrap === "Arrow") {
    g.scale(w / 100, h / 100);
    g.strokeStyle = g.fillStyle;
    g.lineWidth = 6;
    g.lineCap = g.lineJoin = "round";
    g.moveTo(-46, 39);
    g.bezierCurveTo(-30, -48, 1, 25, 43, -39);
    g.moveTo(21, -42);
    g.lineTo(45, -41);
    g.lineTo(42, -10);
    g.stroke();
    return;
  }
  if (scrap === "Tape") {
    for (const side of [1, -1])
      for (let j = 0; j <= 16; j++)
        g.lineTo(
          side * (x - random() * unit * 0.09),
          side * ((h * j) / 16 - y),
        );
    g.globalAlpha *= 0.8;
    g.fill();
    g.clip();
    g.globalAlpha *= 0.18;
    g.strokeStyle = "#fff";
    g.lineWidth = unit * 0.15;
    g.beginPath();
    for (let i = -x - h; i < x; i += unit * 0.34) {
      g.moveTo(i, y);
      g.lineTo(i + h, -y);
    }
    g.stroke();
  } else if (scrap === "Ticket") {
    g.rect(-x, -y, w, h);
    for (const side of [-1, 1]) {
      g.moveTo(side * x, -unit * 0.1);
      g.arc(side * x, 0, unit * 0.1, -Math.PI / 2, Math.PI / 2, side === 1);
    }
    g.fill("evenodd");
    g.strokeRect(-x * 0.86, -y * 0.82, w * 0.86, h * 0.82);
    g.setLineDash([unit * 0.05, unit * 0.04]);
    g.beginPath();
    g.moveTo(x * 0.44, -y);
    g.lineTo(x * 0.44, y);
    g.stroke();
    g.fillStyle = "#312117";
    g.font = `bold ${unit * 0.26}px monospace`;
    g.textAlign = "center";
    g.fillText("ADMIT ONE", -x * 0.2, unit * 0.08, w * 0.54);
    for (let j = -y * 0.63; j < y * 0.63; j += unit * 0.047)
      g.fillRect(x * 0.53, j, w * 0.12, unit * (0.01 + random() * 0.025));
  } else if (scrap === "Stamp") {
    const r = unit * 0.036;
    g.rect(-x, -y, w, h);
    for (const side of [-1, 1]) {
      for (let i = -x + r * 1.6; i < x; i += r * 2.7) {
        g.moveTo(i - r, side * y);
        g.arc(i, side * y, r, Math.PI, tau, side < 0);
      }
      for (let j = -y + r * 1.6; j < y; j += r * 2.7) {
        g.moveTo(side * x, j - r);
        g.arc(side * x, j, r, -Math.PI / 2, Math.PI / 2, side > 0);
      }
    }
    g.fill("evenodd");
    g.strokeRect(-x * 0.83, -y * 0.83, w * 0.83, h * 0.83);
    g.beginPath();
    g.arc(0, -y * 0.13, unit * 0.19, 0, tau);
    g.stroke();
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(-x * 0.66, y * (0.36 + i * 0.13));
      g.bezierCurveTo(
        -x * 0.22,
        y * (0.08 + i * 0.13),
        x * 0.22,
        y * (0.62 + i * 0.13),
        x * 0.66,
        y * (0.36 + i * 0.13),
      );
      g.stroke();
    }
  } else {
    shape(g, "Torn", w, h);
    g.fill();
    g.clip();
    g.globalAlpha *= 0.24;
    g.lineWidth = unit * 0.004;
    g.beginPath();
    for (let j = -y * 0.68; j < y; j += unit * 0.11) {
      g.moveTo(-x, j);
      g.lineTo(x, j);
    }
    g.moveTo(-x * 0.72, -y);
    g.lineTo(-x * 0.72, y);
    g.stroke();
  }
}

// Drawing is synchronous once assets resolve, so previews can share one buffer.
let scratch;
export async function renderSlide(canvas, project, index, width = 1080, signal) {
  const request = {};
  requests.set(canvas, request);
  const start = index * 1080;
  const layers = slideLayers(project, index);
  const stack = backdropStack(project).filter(b => b.opacity > 0);
  const [assets, sheet, backgrounds] = await Promise.all([
    Promise.all(layers.map(load)),
    materials.includes(project.texture) ? load({ src: sheetURL }) : null,
    Promise.all(stack.map(async ({id, opacity}) => {
      const [kind, name] = id.split(":");
      if (kind === "Scene") await loadBackdrop(name);
      const tile = kind === "Wall" ? await load({src: tiles[name]}) : null;
      return {kind, name, opacity, tile};
    })),
  ]);
  if (signal?.aborted || requests.get(canvas) !== request) return;
  const height = Math.round((width * project.height) / 1080);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const g = canvas.getContext("2d");
  g.fillStyle = project.bg;
  g.fillRect(0, 0, width, canvas.height);
  for (const {kind, name, opacity, tile} of backgrounds) {
    g.save();
    g.globalAlpha = opacity / 100;
    g.scale(width / 1080, width / 1080);
    if (tile?.naturalWidth && tile.naturalHeight) {
      g.imageSmoothingEnabled = false;
      const tileHeight = 360 * tile.naturalHeight / tile.naturalWidth;
      for (let y = 0; y < project.height; y += tileHeight)
        for (let x = 0; x < 1080; x += 360)
          g.drawImage(tile, x, y, 360, tileHeight);
    } else {
      // Mirror alternate scenes at shared edges of a continuous carousel.
      if (kind === "Scene" && !project.independent && index % 2) {
        g.translate(1080, 0);
        g.scale(-1, 1);
      }
      backdrop(g, project.height, name || kind);
    }
    g.restore();
  }
  paintTexture(g, project, index, width, sheet);
  paintThreads(g, project, index, width / 1080);
  // Leave room for shadows from neighboring slides.
  const buffer = (scratch ??= document.createElement("canvas"));
  const scale = width / 1080,
    pad = Math.ceil(60 * scale);
  if (buffer.width !== canvas.width + 2 * pad)
    buffer.width = canvas.width + 2 * pad;
  if (buffer.height !== canvas.height + 2 * pad)
    buffer.height = canvas.height + 2 * pad;
  const b = buffer.getContext("2d");
  b.imageSmoothingQuality = "high";
  layers.forEach((l, i) => {
    b.clearRect(0, 0, buffer.width, buffer.height);
    b.save();
    b.translate(pad + (l.x - start) * scale, pad + l.y * scale);
    b.scale(scale, scale);
    b.rotate(((l.angle || 0) * Math.PI) / 180);
    if (l.flip) b.scale(-1, 1);
    if (l.type === "photo") photo(b, l, assets[i]);
    else if (l.type === "text") lettering(b, l);
    else if (l.type === "scrap") scrap(b, l);
    else if (l.src) b.drawImage(assets[i], -l.w / 2, -l.h / 2, l.w, l.h);
    else {
      b.scale(1, l.h / l.w);
      drawSticker(b, assets[i], l.symbol, l.w);
    }
    b.restore();
    g.save();
    g.globalAlpha = (l.opacity ?? 100) / 100;
    if (l.shadow) {
      g.shadowColor = "rgba(25,15,9,.38)";
      g.shadowBlur = 21 * scale;
      g.shadowOffsetY = 12 * scale;
      g.shadowOffsetX = 5 * scale;
    }
    g.drawImage(buffer, -pad, -pad);
    g.restore();
  });
  if (scale >= 1) scratch = null;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let j = 0; j < 8; j++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});

async function zip(files) {
  const parts = [],
    directory = [];
  let offset = 0,
    size = 0;
  for (const { name, blob } of files) {
    const filename = new TextEncoder().encode(name);
    let crc = -1;
    for (const byte of new Uint8Array(await blob.arrayBuffer()))
      crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(12, 33, true);
    header.setUint32(14, ~crc, true);
    header.setUint32(18, blob.size, true);
    header.setUint32(22, blob.size, true);
    header.setUint16(26, filename.length, true);
    parts.push(header, filename, blob);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6, 26).set(new Uint8Array(header.buffer, 4));
    entry.setUint32(42, offset, true);
    directory.push(entry, filename);
    offset += 30 + filename.length + blob.size;
    size += 46 + filename.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

export async function exportSlides(project) {
  const canvas = document.createElement("canvas");
  const files = [];
  for (let i = 0; i < project.count; i++) {
    await renderSlide(canvas, project, i);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("Could not encode slide " + (i + 1));
    files.push({ name: `poster-${String(i + 1).padStart(2, "0")}.png`, blob });
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    files.length === 1 ? files[0].blob : await zip(files),
  );
  link.download = files.length === 1 ? files[0].name : "poster-carousel.zip";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
