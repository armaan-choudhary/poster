import { backdropStack, isDarkColor, slideBgOf, slideLayers, slugName } from "./postProject.mjs";
import { tiles } from "./wallpaper";
import { backdrop, loadBackdrop } from "./city";
import { paintThreads } from "./studioThreads.mjs";
import { materials, paintTexture, sheetURL } from "./postTexture.mjs";
import { loadStickers, drawSticker } from "./stickers.js";
import { getQrCanvas } from "./qr.js";
import { renderScore } from "./soundscape.mjs";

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
    if (layer.type === "qr" && layer.url) {
      return getQrCanvas(layer.url, {
        size: 460,
        margin: 1,
        fg: layer.fg || "#101421",
        bg: layer.bg || "#ffe9cb",
      });
    }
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
  } else if (mask === "Pill") {
    roundedRectPath(g, -x, -y, w, h, Math.min(x, y));
  } else if (mask === "Heart") {
    g.beginPath();
    const s = Math.min(w, h) / 2;
    g.moveTo(0, s * 0.85);
    g.bezierCurveTo(-s * 1.15, s * 0.15, -s * 1.1, -s * 0.85, 0, -s * 0.3);
    g.bezierCurveTo(s * 1.1, -s * 0.85, s * 1.15, s * 0.15, 0, s * 0.85);
    g.closePath();
  } else if (mask === "Star") {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      const r = i % 2 ? 0.48 : 1;
      g.lineTo(x * r * Math.sin(a), -y * r * Math.cos(a));
    }
    g.closePath();
  } else if (mask === "Blob") {
    g.beginPath();
    const pts = 10;
    for (let i = 0; i <= pts; i++) {
      const a = (tau * i) / pts;
      const wobble = 0.86 + 0.14 * Math.sin(a * 3 + 0.6);
      const px = Math.cos(a) * x * wobble;
      const py = Math.sin(a) * y * wobble;
      if (i === 0) g.moveTo(px, py);
      else {
        const pa = (tau * (i - 0.5)) / pts;
        const pw = 0.92 + 0.12 * Math.sin(pa * 3 + 0.6);
        g.quadraticCurveTo(Math.cos(pa) * x * pw, Math.sin(pa) * y * pw, px, py);
      }
    }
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
  const { w, h, frame, mask, zoom = 1, panX = 0, panY = 0, fit = "cover" } = l;
  const radius = Math.max(0, Math.min(l.radius || 0, Math.min(w, h) / 2));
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
  const skipAdj = Boolean(l.compareOriginal);
  const sat = skipAdj ? 100 : (l.saturation ?? 100);
  const warm = skipAdj ? 0 : (l.warmth ?? 0);
  const warmFilter = warm > 0
    ? `sepia(${(warm / 100) * 0.45}) saturate(${1 + (warm / 100) * 0.2})`
    : warm < 0
      ? `hue-rotate(${(warm / 100) * 18}deg) saturate(${1 + (Math.abs(warm) / 100) * 0.1})`
      : "";
  g.filter = skipAdj
    ? "none"
    : `brightness(${l.brightness ?? 100}%) contrast(${l.contrast ?? 100}%) saturate(${sat}%) ${photoFilters[l.filter] || ""} ${warmFilter}`.trim();
  g.drawImage(
    image,
    -dw / 2 + ((dw - width) * panX) / 200,
    -dh / 2 + ((dh - height) * panY) / 200,
    dw,
    dh,
  );
  g.filter = "none";
  if (!skipAdj && l.fade) {
    g.fillStyle = `rgba(246, 238, 224, ${(l.fade / 100) * 0.34})`;
    g.fillRect(-width / 2, -height / 2, width, height);
  }
  if (!skipAdj && l.vignette) {
    const r = Math.hypot(width, height) / 2;
    const vg = g.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(12,8,16,${(l.vignette / 100) * 0.72})`);
    g.fillStyle = vg;
    g.fillRect(-width / 2, -height / 2, width, height);
  }
  if (!skipAdj) grain(g, l.grain, width, height);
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

export function measureTextBounds(g, l) {
  if (!g || !l || l.type !== "text") return null;
  const raw = l.uppercase ? (l.text || "").toUpperCase() : (l.text || "");
  const lines = (raw || " ").split("\n");
  const curve = (l.curve || 0) / 100;
  const lineMul = l.lineHeight ?? 1;
  const lineHeight =
    (l.h / (lines.length + Math.abs(curve))) *
    (lines.length > 1 ? Math.max(0.75, Math.min(1.3, 1 / (lineMul * 0.25 + 0.75))) : 1);
  const stepY = lineHeight * lineMul;
  const fontSize = lineHeight * 0.88;
  const weight = l.bold ? "700 " : "";
  const italic = l.italic ? "italic " : "";
  g.save?.();
  g.font = `${italic}${weight}${fontSize}px ${fontFamily(l.font)}`;
  const spacing = l.letterSpacing || 0;
  const maxW = Math.max(
    ...lines.map((line) => measureWithSpacing(g, line || " ", spacing) || 0),
    fontSize * 0.6,
  );
  g.restore?.();
  const totalH = Math.max(
    fontSize * 1.15,
    (lines.length - 1) * stepY + fontSize * 1.15 + Math.abs(curve) * fontSize * 0.45,
  );
  return { w: maxW, h: totalH, fontSize, lines: lines.length };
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

function cassette(g, l) {
  const { w, h, title = "Voice memo", author = "Anonymous", seconds = 0, accent = "#f68449" } = l;
  const x = -w / 2, y = -h / 2;
  roundedRectPath(g, x, y, w, h, Math.min(28, h * 0.1));
  g.fillStyle = "#191c2e";
  g.fill();
  g.strokeStyle = "#4d5673";
  g.lineWidth = Math.max(4, h * 0.014);
  g.stroke();

  // Label strip
  const lx = x + w * 0.07, ly = y + h * 0.09, lw = w * 0.86, lh = h * 0.5;
  roundedRectPath(g, lx, ly, lw, lh, 12);
  g.fillStyle = "#faf3df";
  g.fill();
  g.fillStyle = accent;
  g.fillRect(lx, ly + lh * 0.72, lw, lh * 0.28);

  // Title & author
  g.fillStyle = "#1c1824";
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.font = `bold ${Math.round(h * 0.1)}px Georgia, serif`;
  g.fillText(title.slice(0, 38), lx + 20, ly + lh * 0.34, lw - 40);
  g.font = `600 ${Math.round(h * 0.068)}px monospace`;
  g.fillStyle = "#1c1824";
  const dur = seconds ? `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}` : "VOICE";
  g.fillText(`@${author}  ·  ${dur}`, lx + 20, ly + lh * 0.86, lw - 40);

  // Reels + waveform window
  const wy = y + h * 0.68;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.arc(side * w * 0.24, wy + h * 0.08, h * 0.1, 0, tau);
    g.fillStyle = "#0e101c";
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = accent;
    g.stroke();
    g.beginPath();
    g.arc(side * w * 0.24, wy + h * 0.08, h * 0.036, 0, tau);
    g.fillStyle = "#faf3df";
    g.fill();
  }
  const bars = 12;
  g.fillStyle = accent;
  for (let i = 0; i < bars; i++) {
    const bh = h * (0.04 + 0.1 * Math.abs(Math.sin(i * 1.45 + 0.7)));
    const bx = -w * 0.12 + (i * (w * 0.24)) / bars;
    g.fillRect(bx, wy + h * 0.08 - bh / 2, (w * 0.18) / bars, bh);
  }
}

function paintOverlays(g, overlays, index, count, independent, width, height) {
  if (!overlays) return;
  const s = width / 1080;
  if (overlays.leak) {
    g.save();
    g.globalCompositeOperation = "screen";
    const showLeft = independent || count === 1 || index === 0;
    const showRight = independent || count === 1 || index === count - 1;
    if (showLeft) {
      const lg = g.createRadialGradient(0, height * 0.72, 0, 0, height * 0.72, width * 0.85);
      lg.addColorStop(0, "rgba(255, 118, 55, 0.36)");
      lg.addColorStop(0.45, "rgba(255, 78, 120, 0.14)");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg;
      g.fillRect(0, 0, width, height);
    }
    if (showRight) {
      const rg = g.createRadialGradient(width, height * 0.18, 0, width, height * 0.18, width * 0.65);
      rg.addColorStop(0, "rgba(255, 185, 92, 0.28)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg;
      g.fillRect(0, 0, width, height);
    }
    g.restore();
  }
  if (overlays.halftone) {
    g.save();
    g.globalAlpha = 0.085;
    g.fillStyle = "#17141f";
    const step = Math.max(8, 18 * s);
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) {
        g.beginPath();
        g.arc(x, y, step * 0.16, 0, tau);
        g.fill();
      }
    }
    g.restore();
  }
  if (overlays.dust) {
    g.save();
    let seed = 421 + index * 97;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.fillStyle = "rgba(255, 248, 232, 0.42)";
    for (let i = 0; i < 42; i++) {
      const px = rnd() * width;
      const py = rnd() * height;
      const r = (0.8 + rnd() * 2.2) * s;
      g.beginPath();
      g.arc(px, py, r, 0, tau);
      g.fill();
    }
    g.strokeStyle = "rgba(255, 245, 224, 0.16)";
    g.lineWidth = Math.max(1, 1.4 * s);
    for (let i = 0; i < 3; i++) {
      const sx = rnd() * width;
      const sy = rnd() * height * 0.6;
      g.beginPath();
      g.moveTo(sx, sy);
      g.lineTo(sx + (rnd() - 0.5) * 28 * s, sy + (80 + rnd() * 140) * s);
      g.stroke();
    }
    g.restore();
  }
}

function scrap(g, { scrap: kind, color, w, h, ticketText, stampText, pattern = "stripes" }) {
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
    g.globalAlpha *= 0.84;
    g.fill();
    g.clip();
    g.globalAlpha *= 0.28;
    g.strokeStyle = "#fff";
    g.fillStyle = "#fff";
    if (pattern === "dots") {
      const step = Math.max(10, unit * 0.24);
      for (let iy = -y + step / 2; iy < y; iy += step)
        for (let ix = -x + step / 2; ix < x; ix += step) {
          g.beginPath();
          g.arc(ix, iy, step * 0.2, 0, tau);
          g.fill();
        }
    } else if (pattern === "grid") {
      const step = Math.max(10, unit * 0.26);
      g.lineWidth = Math.max(1.5, unit * 0.03);
      g.beginPath();
      for (let ix = -x; ix < x; ix += step) {
        g.moveTo(ix, -y);
        g.lineTo(ix, y);
      }
      for (let iy = -y; iy < y; iy += step) {
        g.moveTo(-x, iy);
        g.lineTo(x, iy);
      }
      g.stroke();
    } else if (pattern === "gingham") {
      const step = Math.max(12, unit * 0.28);
      for (let ix = -x; ix < x; ix += step * 2) g.fillRect(ix, -y, step, h);
      for (let iy = -y; iy < y; iy += step * 2) g.fillRect(-x, iy, w, step);
    } else if (pattern === "hearts") {
      const step = Math.max(16, unit * 0.42);
      g.font = `bold ${Math.round(step * 0.65)}px sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let ix = -x + step / 2; ix < x; ix += step) g.fillText("♥", ix, 0);
    } else {
      g.lineWidth = unit * 0.15;
      g.beginPath();
      for (let i = -x - h; i < x; i += unit * 0.34) {
        g.moveTo(i, y);
        g.lineTo(i + h, -y);
      }
      g.stroke();
    }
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
    else if (l.type === "cassette") cassette(b, l);
    else if (l.type === "qr") {
      if (asset) {
        const padQ = Math.min(l.w, l.h) * 0.06;
        roundedRectPath(b, -l.w / 2, -l.h / 2, l.w, l.h, Math.min(24, l.w * 0.06));
        b.fillStyle = l.bg || "#ffe9cb";
        b.fill();
        b.imageSmoothingEnabled = false;
        b.drawImage(asset, -l.w / 2 + padQ, -l.h / 2 + padQ, l.w - padQ * 2, l.h - padQ * 2);
      }
    } else if (l.src) {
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
    if (l.blend && l.blend !== "source-over") {
      g.globalCompositeOperation = l.blend;
    }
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
  paintOverlays(g, project.overlays, index, project.count, project.independent, width, canvas.height);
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

  const base = {
    ...project,
    layers: project.layers.map((l) => (l.compareOriginal ? { ...l, compareOriginal: false } : l)),
  };
  const canvas = document.createElement("canvas");
  const files = [];
  for (let step = 0; step < indices.length; step++) {
    const i = indices[step];
    onProgress?.(step + 1, indices.length);
    await renderSlide(canvas, base, i, targetWidth);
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

export async function copySlideToClipboard(project, index = 0) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Clipboard image copy isn't supported in this browser.");
  }
  const base = {
    ...project,
    layers: project.layers.map((l) => (l.compareOriginal ? { ...l, compareOriginal: false } : l)),
  };
  const canvas = document.createElement("canvas");
  await renderSlide(canvas, base, index, 1080);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not copy image.");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  return true;
}

export async function exportPrintSheet(project, { onProgress } = {}) {
  const sheetW = 2480;
  const sheetH = 3508;
  const pad = 120;
  const headerH = 160;
  const gap = 56;
  const count = project.count;
  const cols = count === 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
  const rows = Math.ceil(count / cols);
  const availW = sheetW - pad * 2 - gap * (cols - 1);
  const availH = sheetH - pad * 2 - headerH - gap * (rows - 1);
  const slideAspect = 1080 / project.height;
  const cellW = Math.min(availW / cols, (availH / rows) * slideAspect);
  const cellH = cellW / slideAspect;
  const gridW = cols * cellW + (cols - 1) * gap;
  const startX = (sheetW - gridW) / 2;
  const startY = pad + headerH;

  const canvas = document.createElement("canvas");
  canvas.width = sheetW;
  canvas.height = sheetH;
  const g = canvas.getContext("2d");
  g.fillStyle = "#faf6ee";
  g.fillRect(0, 0, sheetW, sheetH);

  g.fillStyle = "#1c1824";
  g.font = 'bold 58px "Pixelify Sans", Georgia, serif';
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(project.name || "Untitled post", pad, pad + 44, sheetW - pad * 2 - 260);
  g.font = "600 32px monospace";
  g.textAlign = "right";
  g.fillStyle = "#6c6370";
  g.fillText(`${count} ${count === 1 ? "slide" : "slides"} · contact sheet`, sheetW - pad, pad + 46);

  const tmp = document.createElement("canvas");
  for (let i = 0; i < count; i++) {
    onProgress?.(`Sheet ${i + 1}/${count}…`);
    await renderSlide(tmp, project, i, Math.min(1080, Math.ceil(cellW)));
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cellW + gap);
    const y = startY + row * (cellH + gap);

    g.drawImage(tmp, x, y, cellW, cellH);

    // Subtle corner crop marks
    g.strokeStyle = "#8a818f";
    g.lineWidth = 2;
    const m = 18;
    for (const [cx, cy, dx, dy] of [
      [x, y, -1, -1],
      [x + cellW, y, 1, -1],
      [x, y + cellH, -1, 1],
      [x + cellW, y + cellH, 1, 1],
    ]) {
      g.beginPath();
      g.moveTo(cx + dx * 6, cy);
      g.lineTo(cx + dx * (6 + m), cy);
      g.moveTo(cx, cy + dy * 6);
      g.lineTo(cx, cy + dy * (6 + m));
      g.stroke();
    }

    g.fillStyle = "#6c6370";
    g.font = "600 24px monospace";
    g.textAlign = "left";
    g.fillText(String(i + 1).padStart(2, "0"), x, y + cellH + 30);
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not encode contact sheet.");
  const filename = `${slugName(project.name, "poster")}-sheet.png`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return { filename };
}

export async function exportCarouselVideo(project, { onProgress, soundtrack = "Off" } = {}) {
  const outW = 720;
  const outH = Math.round((outW * project.height) / 1080);
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  if (!canvas.captureStream || !window.MediaRecorder) {
    throw new Error("Video export isn't supported in this browser. Try Chrome or Safari.");
  }
  const hasAudio = soundtrack && soundtrack !== "Off" && Boolean(window.AudioContext);
  const mimeType = [
    "video/mp4;codecs=avc1.42E01F" + (hasAudio ? ",mp4a.40.2" : ""),
    "video/webm;codecs=vp9" + (hasAudio ? ",opus" : ""),
    "video/webm;codecs=vp8" + (hasAudio ? ",opus" : ""),
    "video/webm",
    "video/mp4",
  ].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType) throw new Error("This browser cannot encode MP4 or WebM.");

  const slides = [];
  for (let i = 0; i < project.count; i++) {
    onProgress?.(`Rendering slide ${i + 1}/${project.count}…`);
    const sc = document.createElement("canvas");
    await renderSlide(sc, project, i, outW);
    slides.push(sc);
  }

  const g = canvas.getContext("2d", { alpha: false });
  const fps = 30;
  const holdSec = project.count === 1 ? 3.5 : 1.1;
  const panSec = 0.85;
  const segments = [];
  for (let i = 0; i < slides.length; i++) {
    segments.push({ type: "hold", i, dur: holdSec });
    if (i < slides.length - 1) segments.push({ type: "pan", i, dur: panSec });
  }
  const totalSec = segments.reduce((s, x) => s + x.dur, 0);

  const stream = canvas.captureStream(fps);
  let audioCtx = null;
  if (hasAudio) {
    try {
      audioCtx = new AudioContext();
      await audioCtx.resume();
      const seed = 42 + project.layers.length * 13 + project.count * 7;
      const wavBlob = renderScore(soundtrack, seed);
      const buf = await audioCtx.decodeAudioData(await wavBlob.arrayBuffer());
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.32, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.32, audioCtx.currentTime + Math.max(0.2, totalSec - 0.8));
      gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + totalSec);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(gain).connect(dest);
      stream.addTrack(dest.stream.getAudioTracks()[0]);
      src.start();
    } catch {
      /* Proceed silently if audio synthesis fails */
    }
  }

  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3200000 });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };

  await new Promise((resolve, reject) => {
    recorder.onerror = (e) => reject(e.error || new Error("Video encoding failed."));
    recorder.onstop = resolve;
    recorder.start(250);
    const t0 = performance.now();
    function frame() {
      const elapsed = (performance.now() - t0) / 1000;
      if (elapsed >= totalSec) {
        g.drawImage(slides.at(-1), 0, 0);
        return recorder.stop();
      }
      let cur = elapsed;
      for (const seg of segments) {
        if (cur <= seg.dur) {
          if (seg.type === "hold") {
            g.drawImage(slides[seg.i], 0, 0);
          } else {
            const p = cur / seg.dur;
            // Smooth cubic ease in-out
            const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
            const offset = e * outW;
            g.drawImage(slides[seg.i], -offset, 0);
            g.drawImage(slides[seg.i + 1], outW - offset, 0);
          }
          break;
        }
        cur -= seg.dur;
      }
      onProgress?.(`Recording ${Math.round((elapsed / totalSec) * 100)}%…`);
      requestAnimationFrame(frame);
    }
    frame();
  });

  stream.getTracks().forEach((t) => t.stop());
  audioCtx?.close?.().catch(() => {});
  const ext = mimeType.includes("mp4") ? "mp4" : "webm";
  const filename = `${slugName(project.name, "poster")}-reel.${ext}`;
  const blob = new Blob(chunks, { type: `video/${ext}` });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return { filename, size: blob.size };
}
