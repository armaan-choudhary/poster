import { backdropStack, isDarkColor, slideBgOf, slideLayers, slugName } from "./postProject.mjs";
import { tiles } from "./wallpaper";
import { backdrop, loadBackdrop } from "./city";
import { paintThreads } from "./studioThreads.mjs";
import { materials, paintTexture, sheetURL } from "./postTexture.mjs";
import { loadStickers, drawSticker } from "./stickers.js";

const images = new Map();
const requests = new WeakMap();
const tau = Math.PI * 2;
const MAX_CACHE = 64;

function fontFamily(name) {
  const family = name || "sans-serif";
  if (["monospace", "cursive", "serif", "sans-serif"].includes(family)) return family;
  return `"${family}", sans-serif`;
}

function load(layer) {
  if (!layer.src) {
    if (layer.type === "sticker") return loadStickers();
    if (layer.type === "text" && layer.font) {
      const weight = layer.bold ? "bold " : "";
      const italic = layer.italic ? "italic " : "";
      return document.fonts
        .load(`${italic}${weight}100px ${fontFamily(layer.font)}`, layer.text || "A")
        .catch(() => null);
    }
    return null;
  }
  const { src } = layer;
  let pending = images.get(src);
  if (!pending) {
    const image = new Image();
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) {
      image.crossOrigin = "anonymous";
    }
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
  if (images.size > MAX_CACHE) images.delete(images.keys().next().value);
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

function roundedRectPath(g, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function shape(g, mask, w, h, radius = 0) {
  const x = w / 2,
    y = h / 2;
  if (mask === "Oval") {
    g.beginPath();
    g.ellipse(0, 0, x, y, 0, 0, tau);
    g.closePath();
  } else if (mask === "Arch") {
    const r = Math.min(x, y);
    g.beginPath();
    g.ellipse(0, -y + r, x, r, 0, Math.PI, tau);
    g.lineTo(x, y);
    g.lineTo(-x, y);
    g.closePath();
  } else if (mask === "Torn") {
    g.beginPath();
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
    g.closePath();
  } else if (radius > 0) {
    roundedRectPath(g, -x, -y, w, h, radius);
  } else {
    g.beginPath();
    g.rect(-x, -y, w, h);
    g.closePath();
  }
}

export const photoFilters = {
  Original: "",
  Mono: "grayscale(1)",
  "B&W High": "grayscale(1) contrast(1.38) brightness(1.04)",
  Warm: "sepia(.32) saturate(1.35)",
  Golden: "sepia(.42) saturate(1.5) brightness(1.06) contrast(1.05)",
  Cool: "sepia(.22) hue-rotate(165deg) saturate(1.22)",
  Vintage: "sepia(.48) contrast(.84) saturate(.8)",
  Disposable: "contrast(1.16) saturate(1.28) sepia(.18) hue-rotate(-6deg)",
  Fade: "contrast(.82) brightness(1.08) saturate(.86)",
};

function paintBackground(g, bg, width, height) {
  if (typeof bg === "string" && bg.startsWith("linear-gradient(")) {
    const inner = bg.slice("linear-gradient(".length, -1);
    const parts = inner.split(",").map((s) => s.trim());
    let angle = 180;
    if (parts[0].endsWith("deg")) angle = parseFloat(parts.shift()) || 180;
    const rad = ((angle - 90) * Math.PI) / 180;
    const cx = width / 2, cy = height / 2;
    const len = Math.abs(width * Math.cos(rad)) / 2 + Math.abs(height * Math.sin(rad)) / 2;
    const grad = g.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len,
    );
    parts.forEach((color, i) => grad.addColorStop(parts.length === 1 ? 0 : i / (parts.length - 1), color));
    g.fillStyle = grad;
  } else {
    g.fillStyle = bg || "#f6ead6";
  }
  g.fillRect(0, 0, width, height);
}

function photo(g, l, image, failed = false) {
  const { w, h, frame, mask, zoom = 1, panX = 0, panY = 0, radius = 0, fit = "cover" } = l;
  const film = frame === "Film";
  const border =
    frame && frame !== "None" ? Math.min(w, h) * (film ? 0.08 : 0.045) : 0;
  const extra = frame === "Polaroid" ? border * 2.5 : 0;
  if (border) {
    shape(g, mask, w, h, radius);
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
  shape(g, mask, width, height, Math.max(0, radius - border * 0.5));
  g.clip();
  if (!image) {
    g.fillStyle = failed ? "#3b2430" : "#c7c3bd";
    g.fillRect(-width / 2, -height / 2, width, height);
    g.fillStyle = failed ? "#ffd2d8" : "#28262b";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold " + Math.min(34, width / 9, height / 4) + "px monospace";
    g.fillText(failed ? "MISSING IMAGE" : "+ PHOTO", 0, 0);
    return;
  }
  if (fit === "contain") {
    g.fillStyle = "#17161a";
    g.fillRect(-width / 2, -height / 2, width, height);
  }
  const baseScale = fit === "contain"
    ? Math.min(width / image.naturalWidth, height / image.naturalHeight)
    : Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const scale = zoom * baseScale;
  const dw = image.naturalWidth * scale,
    dh = image.naturalHeight * scale;
  const sat = l.saturation ?? 100;
  const warm = l.warmth ?? 0;
  const warmFilter = warm > 0
    ? `sepia(${(warm / 100) * 0.45}) saturate(${1 + (warm / 100) * 0.2})`
    : warm < 0
      ? `hue-rotate(${(warm / 100) * 18}deg) saturate(${1 + (Math.abs(warm) / 100) * 0.1})`
      : "";
  g.filter =
    `brightness(${l.brightness ?? 100}%) contrast(${l.contrast ?? 100}%) saturate(${sat}%) ${photoFilters[l.filter] || ""} ${warmFilter}`.trim();
  g.drawImage(
    image,
    -dw / 2 + ((dw - width) * panX) / 200,
    -dh / 2 + ((dh - height) * panY) / 200,
    dw,
    dh,
  );
  g.filter = "none";
  if (l.fade) {
    g.fillStyle = `rgba(246, 238, 224, ${(l.fade / 100) * 0.34})`;
    g.fillRect(-width / 2, -height / 2, width, height);
  }
  if (l.vignette) {
    const r = Math.hypot(width, height) / 2;
    const vg = g.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(12,8,16,${(l.vignette / 100) * 0.72})`);
    g.fillStyle = vg;
    g.fillRect(-width / 2, -height / 2, width, height);
  }
  grain(g, l.grain, width, height);
}

function measureWithSpacing(g, text, spacing = 0) {
  if (!spacing) return g.measureText(text).width;
  const chars = Array.from(text);
  return chars.reduce((sum, c) => sum + g.measureText(c).width, 0) + spacing * Math.max(0, chars.length - 1);
}

function drawSpaced(g, text, spacing, hasOutline, fillOnly = false) {
  if (!spacing) {
    if (hasOutline && !fillOnly) g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((c) => g.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  let cursor = -total / 2;
  const prevAlign = g.textAlign;
  g.textAlign = "left";
  chars.forEach((c, i) => {
    if (hasOutline && !fillOnly) g.strokeText(c, cursor, 0);
    g.fillText(c, cursor, 0);
    cursor += widths[i] + spacing;
  });
  g.textAlign = prevAlign;
}

function lettering(g, l) {
  const raw = l.uppercase ? (l.text || "").toUpperCase() : (l.text || "");
  const lines = raw.split("\n");
  const curve = (l.curve || 0) / 100;
  const lineMul = l.lineHeight ?? 1;
  const lineHeight = (l.h / (lines.length + Math.abs(curve))) * (lines.length > 1 ? Math.max(0.75, Math.min(1.3, 1 / (lineMul * 0.25 + 0.75))) : 1);
  const stepY = lineHeight * lineMul;
  const fontSize = lineHeight * 0.88;
  const weight = l.bold ? "700 " : "";
  const italic = l.italic ? "italic " : "";
  g.font = `${italic}${weight}${fontSize}px ${fontFamily(l.font)}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  const spacing = l.letterSpacing || 0;
  const box = l.box || "none";
  const outlineColor = box === "outline"
    ? (l.outline || (isDarkColor(l.color || "#222") ? "#faf3df" : "#141521"))
    : l.outline;
  const hasOutline = Boolean(outlineColor) && box !== "solid" && box !== "dark";
  g.strokeStyle = outlineColor || "transparent";
  g.lineWidth = fontSize * ((l.outlineWidth ?? 8.5) / 100);
  const align = l.align || "center";

  lines.forEach((line, i) => {
    g.save();
    g.translate(0, (i - (lines.length - 1) / 2) * stepY);
    const totalRaw = measureWithSpacing(g, line, spacing) || 1;
    const scale = Math.min(1, l.w / totalRaw);
    const renderedW = totalRaw * scale;
    const offsetX =
      curve ? 0 : align === "left" ? -l.w / 2 + renderedW / 2 : align === "right" ? l.w / 2 - renderedW / 2 : 0;

    if (box === "solid" || box === "dark") {
      const padX = Math.max(18, fontSize * 0.28);
      const padY = Math.max(10, fontSize * 0.16);
      const bw = Math.min(l.w + padX * 2, renderedW + padX * 2);
      const bh = fontSize + padY * 2;
      g.fillStyle = box === "solid" ? (l.color || "#f68449") : "#10121dee";
      roundedRectPath(g, offsetX - bw / 2, -bh / 2, bw, bh, Math.min(18, bh * 0.3));
      g.fill();
    }

    g.fillStyle = box === "solid"
      ? (isDarkColor(l.color || "#222") ? "#faf3df" : "#171928")
      : (l.color || "#222");

    if (!curve) {
      g.translate(offsetX, 0);
      g.scale(scale, scale);
      drawSpaced(g, line, spacing, hasOutline);
    } else {
      const chars = Array.from(line);
      const widths = chars.map((c) => g.measureText(c).width);
      const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1) || 1;
      const cScale = Math.min(1, l.w / total);
      const rise = curve * Math.min(lineHeight, total * cScale * 0.27);
      let cursor = 0;
      chars.forEach((char, j) => {
        const t = (cursor + widths[j] / 2) / total - 0.5;
        g.save();
        g.translate(t * total * cScale, rise * (4 * t * t - 0.5));
        g.rotate(Math.atan((8 * t * rise) / (total * cScale)));
        g.scale(cScale, cScale);
        if (hasOutline) g.strokeText(char, 0, 0);
        g.fillText(char, 0, 0);
        g.restore();
        cursor += widths[j] + spacing;
      });
    }
    g.restore();
  });
}

function scrap(g, { scrap: kind, color, w, h, ticketText, stampText }) {
  const x = w / 2,
    y = h / 2,
    unit = Math.min(w, h);
  const random = randomSequence();
  const base = color || "#f8ce69";
  const ink = isDarkColor(base) ? "#f6ead6" : "#312117";
  g.fillStyle = base;
  g.strokeStyle = ink;
  g.lineWidth = unit * 0.014;
  g.beginPath();
  if (kind === "Star") {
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
  if (kind === "Arrow") {
    g.scale(w / 100, h / 100);
    g.strokeStyle = base;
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
  if (kind === "Tape") {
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
  } else if (kind === "Ticket") {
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
    g.fillStyle = ink;
    g.font = `bold ${unit * 0.24}px monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText((ticketText || "ADMIT ONE").toUpperCase(), -x * 0.2, 0, w * 0.56);
    for (let j = -y * 0.63; j < y * 0.63; j += unit * 0.047)
      g.fillRect(x * 0.53, j, w * 0.12, unit * (0.01 + random() * 0.025));
  } else if (kind === "Stamp") {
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
    if (stampText) {
      g.fillStyle = ink;
      g.font = `bold ${unit * 0.14}px monospace`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(stampText.toUpperCase(), 0, -y * 0.13, unit * 0.34);
    }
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

export function drawScrapPreview(canvas, kind, color = "#ed7147") {
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(canvas.width / 2, canvas.height / 2);
  const w = kind === "Tape" ? canvas.width * 0.86 : kind === "Stamp" ? canvas.height * 0.68 : canvas.width * 0.78;
  const h = kind === "Tape" ? canvas.height * 0.38 : kind === "Ticket" ? canvas.height * 0.56 : canvas.height * 0.76;
  scrap(g, { scrap: kind, color, w, h });
  g.restore();
}

// Drawing is synchronous once assets resolve, so previews can share one buffer.
let scratch;
export async function renderSlide(canvas, project, index, width = 1080, signal) {
  const request = {};
  requests.set(canvas, request);
  const start = index * 1080;
  const layers = slideLayers(project, index);
  const stack = backdropStack(project).filter((b) => b.opacity > 0);
  const [assetResults, sheet, backgrounds] = await Promise.all([
    Promise.allSettled(layers.map(load)),
    materials.includes(project.texture) ? load({ src: sheetURL }).catch(() => null) : null,
    Promise.all(
      stack.map(async (entry) => {
        const { id, opacity, blur = 0, brightness = 100, src } = entry;
        if (id.startsWith("Custom:")) {
          const img = src ? await load({ src }).catch(() => null) : null;
          return { kind: "Custom", name: id, opacity, blur, brightness, tile: img };
        }
        const [kind, name] = id.split(":");
        if (kind === "Scene") await loadBackdrop(name).catch(() => null);
        const tile = kind === "Wall" ? await load({ src: tiles[name] }).catch(() => null) : null;
        return { kind, name, opacity, blur, brightness, tile };
      }),
    ),
  ]);
  if (signal?.aborted || requests.get(canvas) !== request) return;
  const height = Math.round((width * project.height) / 1080);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const g = canvas.getContext("2d");
  paintBackground(g, slideBgOf(project, index), width, canvas.height);

  const filmEdge = project.independent || project.count === 1
    ? "both"
    : index === 0
      ? "left"
      : index === project.count - 1
        ? "right"
        : "none";

  for (const { kind, name, opacity, blur, brightness, tile } of backgrounds) {
    g.save();
    g.globalAlpha = opacity / 100;
    const filters = [];
    if (blur) filters.push(`blur(${(blur * width) / 1080}px)`);
    if (brightness !== 100) filters.push(`brightness(${brightness}%)`);
    if (filters.length) g.filter = filters.join(" ");
    g.scale(width / 1080, width / 1080);
    if (kind === "Custom" && tile?.naturalWidth) {
      const s = Math.max(1080 / tile.naturalWidth, project.height / tile.naturalHeight);
      const dw = tile.naturalWidth * s, dh = tile.naturalHeight * s;
      g.drawImage(tile, (1080 - dw) / 2, (project.height - dh) / 2, dw, dh);
    } else if (tile?.naturalWidth && tile.naturalHeight) {
      g.imageSmoothingEnabled = false;
      const tileHeight = (360 * tile.naturalHeight) / tile.naturalWidth;
      for (let y = 0; y < project.height; y += tileHeight)
        for (let x = 0; x < 1080; x += 360)
          g.drawImage(tile, x, y, 360, tileHeight);
    } else {
      // Mirror alternate scenes at shared edges of a continuous carousel.
      if (kind === "Scene" && !project.independent && index % 2) {
        g.translate(1080, 0);
        g.scale(-1, 1);
      }
      backdrop(g, project.height, name || kind, kind === "Film" ? filmEdge : "both");
    }
    g.filter = "none";
    g.restore();
  }
  paintTexture(g, project, index, width, sheet);
  if (!project.threadsFront) paintThreads(g, project, index, width / 1080);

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
    const res = assetResults[i];
    const asset = res.status === "fulfilled" ? res.value : null;
    const failed = res.status === "rejected";
    b.clearRect(0, 0, buffer.width, buffer.height);
    b.save();
    b.translate(pad + (l.x - start) * scale, pad + l.y * scale);
    b.scale(scale, scale);
    b.rotate(((l.angle || 0) * Math.PI) / 180);
    const keepReadable = l.type === "text" || (l.type === "scrap" && (l.scrap === "Ticket" || l.scrap === "Stamp"));
    if (!keepReadable && (l.flip || l.flipY)) {
      b.scale(l.flip ? -1 : 1, l.flipY ? -1 : 1);
    }
    if (l.type === "photo") photo(b, l, asset, failed);
    else if (l.type === "text") lettering(b, l);
    else if (l.type === "scrap") scrap(b, l);
    else if (l.src) {
      if (asset) b.drawImage(asset, -l.w / 2, -l.h / 2, l.w, l.h);
      else {
        b.fillStyle = "#3b2430";
        b.fillRect(-l.w / 2, -l.h / 2, l.w, l.h);
      }
    } else if (asset) {
      b.scale(1, l.h / l.w);
      drawSticker(b, asset, l.symbol, l.w);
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
  if (project.threadsFront) paintThreads(g, project, index, width / 1080);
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

export async function exportSlides(project, options = {}) {
  const {
    format = "png",
    scale = 1,
    slideIndex = null,
    share = false,
    onProgress,
  } = options;
  const mime = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const ext = format === "jpeg" ? "jpg" : format;
  const baseName = slugName(project.name, "poster");
  const targetWidth = scale === 2 ? 2160 : 1080;
  const indices = slideIndex != null
    ? [slideIndex]
    : Array.from({ length: project.count }, (_, i) => i);

  const canvas = document.createElement("canvas");
  const files = [];
  for (let step = 0; step < indices.length; step++) {
    const i = indices[step];
    onProgress?.(step + 1, indices.length);
    await renderSlide(canvas, project, i, targetWidth);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, mime, format === "png" ? undefined : 0.94),
    );
    if (!blob) throw new Error("Could not encode slide " + (i + 1));
    files.push({
      name: `${baseName}-${String(i + 1).padStart(2, "0")}.${ext}`,
      blob,
      type: mime,
    });
  }

  if (share && navigator.canShare) {
    const shareFiles = files.map((f) => new File([f.blob], f.name, { type: f.type }));
    if (navigator.canShare({ files: shareFiles })) {
      try {
        await navigator.share({ files: shareFiles, title: project.name || "Poster" });
        return { shared: true, count: files.length, filename: files[0].name };
      } catch (err) {
        if (err.name === "AbortError") return { shared: false, cancelled: true };
      }
    }
  }

  const filename = files.length === 1 ? files[0].name : `${baseName}-carousel.zip`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    files.length === 1 ? files[0].blob : await zip(files),
  );
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return { shared: false, count: files.length, filename };
}
