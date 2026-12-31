import { backdropStack, isDarkColor, slideBgOf, slideLayers, slugName } from "./postProject.mjs";
import { tiles } from "./wallpaper";
import { backdrop, loadBackdrop } from "./city";
import { paintThreads } from "./studioThreads.mjs";
import { materials, paintTexture, sheetURL } from "./postTexture.mjs";
import { loadStickers, drawSticker } from "./stickers.js";
import { getQrCanvas } from "./qr.js";
import { renderScore } from "./soundscape.mjs";
import { photoContentLayout, photoFrameMetrics } from "./studioPhoto.mjs";
import {
  buildCanvasPaint,
  colorToRgbaString,
  normalizeBorder,
  normalizeCornerRadii,
  normalizeOverlays,
  normalizeTextureConfig,
  paintBorder,
  paintDrawStrokes,
  paintRect,
  resolveShadow,
  roundedRectPathMulti,
} from "./studioAppearance.mjs";

const images = new Map();
const requests = new WeakMap();
const loadedFontUrls = new Map();
const tau = Math.PI * 2;
const MAX_CACHE = 64;

function fontFamily(name) {
  const family = name || "sans-serif";
  if (["monospace", "cursive", "serif", "sans-serif"].includes(family)) return family;
  return `"${family}", sans-serif`;
}

export async function registerCustomFont(name, url) {
  if (!name || !url || typeof FontFace === "undefined" || !document?.fonts) return false;
  const key = `${name}|${url}`;
  if (loadedFontUrls.has(key)) return loadedFontUrls.get(key);
  const promise = (async () => {
    try {
      const face = new FontFace(name, `url(${url})`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      return true;
    } catch {
      return false;
    }
  })();
  loadedFontUrls.set(key, promise);
  return promise;
}

async function ensureCustomFonts(project) {
  if (!Array.isArray(project?.customFonts) || !project.customFonts.length) return;
  await Promise.allSettled(
    project.customFonts.map((f) => registerCustomFont(f?.name, f?.url)),
  );
}

function load(layer) {
  if (!layer.src) {
    if (layer.type === "qr" && layer.url) {
      return getQrCanvas(layer.url, {
        size: 460,
        margin: layer.margin ?? 1,
        fg: layer.fg || "#101421",
        bg: layer.bg || "#ffe9cb",
        ecLevel: layer.ecLevel || "M",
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
  if (r && typeof r === "object") {
    roundedRectPathMulti(g, x, y, w, h, r);
    return;
  }
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function shape(g, mask, w, h, radius = 0, customMask = null) {
  const x = w / 2,
    y = h / 2;
  if (mask === "Custom" && Array.isArray(customMask?.points) && customMask.points.length >= 3) {
    g.beginPath();
    customMask.points.forEach(([px, py], i) => {
      const lx = (px - 0.5) * w;
      const ly = (py - 0.5) * h;
      if (i === 0) g.moveTo(lx, ly);
      else g.lineTo(lx, ly);
    });
    g.closePath();
  } else if (mask === "Oval") {
    g.beginPath();
    g.ellipse(0, 0, x, y, 0, 0, tau);
    g.closePath();
  } else if (mask === "Diamond") {
    g.beginPath();
    g.moveTo(0, -y);
    g.lineTo(x, 0);
    g.lineTo(0, y);
    g.lineTo(-x, 0);
    g.closePath();
  } else if (mask === "Hex") {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6 - Math.PI / 2;
      const px = Math.cos(a) * x;
      const py = Math.sin(a) * y;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
  } else if (mask === "Arch") {
    const r = Math.min(x, y);
    g.beginPath();
    g.ellipse(0, -y + r, x, r, 0, Math.PI, tau);
    g.lineTo(x, y);
    g.lineTo(-x, y);
    g.closePath();
  } else if (mask === "ArchTall") {
    const r = Math.min(x, y * 1.15);
    g.beginPath();
    g.ellipse(0, -y + r * 0.72, x, r * 0.72, 0, Math.PI, tau);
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
  } else if (radius && typeof radius === "object") {
    roundedRectPathMulti(g, -x, -y, w, h, radius);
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

export function buildPhotoFilterString(l) {
  if (l?.compareOriginal) return "none";
  const intensity = Math.max(0, Math.min(100, l?.filterIntensity ?? 100)) / 100;
  const sat = l?.saturation ?? 100;
  const warm = l?.warmth ?? 0;
  const hue = l?.hue ?? 0;
  const blurPx = l?.blur ?? 0;
  const sharpen = l?.sharpen ?? 0;
  const sharpenBoost = sharpen > 0 ? 1 + (sharpen / 100) * 0.28 : 1;
  const warmFilter = warm > 0
    ? `sepia(${(warm / 100) * 0.45}) saturate(${1 + (warm / 100) * 0.2})`
    : warm < 0
      ? `hue-rotate(${(warm / 100) * 18}deg) saturate(${1 + (Math.abs(warm) / 100) * 0.1})`
      : "";
  const baseFilter = intensity > 0.01 ? (photoFilters[l?.filter] || "") : "";
  const parts = [
    `brightness(${l?.brightness ?? 100}%)`,
    `contrast(${(l?.contrast ?? 100) * sharpenBoost}%)`,
    `saturate(${sat}%)`,
  ];
  if (hue) parts.push(`hue-rotate(${hue}deg)`);
  if (blurPx > 0) parts.push(`blur(${blurPx}px)`);
  if (baseFilter) parts.push(baseFilter);
  if (warmFilter) parts.push(warmFilter);
  return parts.join(" ").trim();
}

function photo(g, l, image, failed = false) {
  const { w, h, frame, mask, customMask } = l;
  const effectiveRadii = l.radii
    ? normalizeCornerRadii(l.radii, w, h)
    : Math.max(0, Math.min(l.radius || 0, Math.min(w, h) / 2));
  const film = frame === "Film";
  const metrics = photoFrameMetrics(l);
  const { border, extra, width, height } = metrics;
  const innerRadii = typeof effectiveRadii === "object"
    ? {
        tl: Math.max(0, effectiveRadii.tl - border * 0.5),
        tr: Math.max(0, effectiveRadii.tr - border * 0.5),
        br: Math.max(0, effectiveRadii.br - border * 0.5),
        bl: Math.max(0, effectiveRadii.bl - border * 0.5),
      }
    : Math.max(0, effectiveRadii - border * 0.5);

  g.save();
  if (border) {
    shape(g, mask, w, h, effectiveRadii, customMask);
    const defaultFrameBg = film ? "#181716" : "#fffdf6";
    g.fillStyle = l.frameColor
      ? buildCanvasPaint(g, l.frameColor, -w / 2, -h / 2, w, h, defaultFrameBg)
      : defaultFrameBg;
    g.fill();
    g.save();
    g.clip();
    if (film) {
      g.fillStyle = l.frameAccent || "#f3e8cd";
      const step = Math.max(10, border * 0.87);
      for (let i = -h / 2 + border / 2; i < h / 2; i += step)
        for (const side of [-1, 1])
          g.fillRect(
            (side * (w - border)) / 2 - border * 0.24,
            i,
            border * 0.48,
            border * 0.32,
          );
    }
    if (l.frameStyle && l.frameStyle !== "solid") {
      paintBorder(
        g,
        {
          enabled: true,
          color: l.frameAccent || (film ? "#f3e8cd" : "#1c1824"),
          width: Math.max(2, Math.min(18, border * 0.24)),
          style: l.frameStyle,
          inset: Math.max(2, border * 0.2),
        },
        w,
        h,
        effectiveRadii,
      );
    }
    g.restore();
  }

  g.save();
  g.translate(0, -extra / 2);
  shape(g, mask, width, height, innerRadii, customMask);
  g.clip();
  if (!image) {
    g.fillStyle = failed ? "#3b2430" : "#c7c3bd";
    g.fillRect(-width / 2, -height / 2, width, height);
    g.fillStyle = failed ? "#ffd2d8" : "#28262b";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold " + Math.min(34, width / 9, height / 4) + "px monospace";
    g.fillText(failed ? "MISSING IMAGE" : "+ PHOTO", 0, 0);
  } else {
    const layout = photoContentLayout(
      l,
      image.naturalWidth || image.width || 1,
      image.naturalHeight || image.height || 1,
      metrics,
    );
    if (layout.fit === "contain") {
      g.fillStyle = l.containBg || "#17161a";
      g.fillRect(-width / 2, -height / 2, width, height);
    }
    const { dw, dh, offsetX, offsetY, rad } = layout;
    const skipAdj = Boolean(l.compareOriginal);
    const filterIntensity = skipAdj ? 0 : Math.max(0, Math.min(100, l.filterIntensity ?? 100)) / 100;

    // 1. Base image (with optional partial filter intensity blend)
    if (!skipAdj && l.filter && l.filter !== "Original" && filterIntensity < 0.99 && filterIntensity > 0) {
      g.filter = "none";
      g.save();
      g.translate(offsetX, offsetY);
      if (rad) g.rotate(rad);
      g.drawImage(image, -dw / 2, -dh / 2, dw, dh);
      g.restore();
      g.globalAlpha = filterIntensity;
    }

    g.filter = buildPhotoFilterString(l);
    g.save();
    g.translate(offsetX, offsetY);
    if (rad) g.rotate(rad);
    if (layout.fit === "tile") {
      const tw = Math.max(32, (image.naturalWidth || image.width || 120) * (l.zoom ?? 1) * 0.4);
      const th = Math.max(32, (image.naturalHeight || image.height || 120) * (l.zoom ?? 1) * 0.4);
      for (let tx = -width / 2 - tw; tx < width / 2 + tw; tx += tw) {
        for (let ty = -height / 2 - th; ty < height / 2 + th; ty += th) {
          g.drawImage(image, tx, ty, tw, th);
        }
      }
    } else {
      g.drawImage(image, -dw / 2, -dh / 2, dw, dh);
    }
    g.restore();
    g.globalAlpha = 1;
    g.filter = "none";

    // 2. Tint overlay
    if (!skipAdj && l.tint && (l.tintStrength ?? 0) > 0) {
      g.save();
      g.globalCompositeOperation = "color";
      g.globalAlpha = Math.min(1, l.tintStrength / 100);
      g.fillStyle = colorToRgbaString(l.tint) || l.tint;
      g.fillRect(-width / 2, -height / 2, width, height);
      g.restore();
    }

    // 3. Duotone gradient map approximation
    if (!skipAdj && l.duotoneA && l.duotoneB && (l.duotoneStrength ?? 0) > 0) {
      g.save();
      g.globalAlpha = Math.min(1, l.duotoneStrength / 100);
      g.globalCompositeOperation = "lighten";
      g.fillStyle = colorToRgbaString(l.duotoneA) || l.duotoneA;
      g.fillRect(-width / 2, -height / 2, width, height);
      g.globalCompositeOperation = "darken";
      g.fillStyle = colorToRgbaString(l.duotoneB) || l.duotoneB;
      g.fillRect(-width / 2, -height / 2, width, height);
      g.restore();
    }

    // 4. Fade / Vignette / Grain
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
  g.restore();

  // 5. Optional freehand border drawing strokes on photo frame or full area
  if (l.frameDraw?.strokes?.length) {
    paintDrawStrokes(g, l.frameDraw.strokes, w, h, {
      scope: l.frameDraw.scope || "frame",
      border,
      extra,
      dpr: 1,
    });
  }
  g.restore();
}

function measureWithSpacing(g, text, spacing = 0) {
  if (!spacing) return g.measureText(text).width;
  const chars = Array.from(text);
  return chars.reduce((sum, c) => sum + g.measureText(c).width, 0) + spacing * Math.max(0, chars.length - 1);
}

function resolveRunForIndex(runs, globalIndex) {
  if (!Array.isArray(runs) || !runs.length) return null;
  let match = null;
  for (const r of runs) {
    if (r && globalIndex >= r.start && globalIndex < r.end) {
      match = { ...(match || {}), ...r };
    }
  }
  return match;
}

function drawSpaced(g, text, spacing, hasOutline, opts = {}) {
  const {
    runs = null,
    lineOffset = 0,
    fontSize = 40,
    baseFont = "sans-serif",
    baseBold = false,
    baseItalic = false,
    baseColor = "#222",
    baseUnderline = false,
    baseStrike = false,
  } = opts;
  const hasRuns = Array.isArray(runs) && runs.length > 0;
  if (!spacing && !hasRuns) {
    if (hasOutline) g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
    if (baseUnderline || baseStrike) {
      const tw = g.measureText(text).width;
      const sx = g.textAlign === "left" ? 0 : g.textAlign === "right" ? -tw : -tw / 2;
      g.save();
      g.fillStyle = g.fillStyle;
      const lh = Math.max(2, fontSize * 0.065);
      if (baseUnderline) g.fillRect(sx, fontSize * 0.42, tw, lh);
      if (baseStrike) g.fillRect(sx, 0, tw, lh);
      g.restore();
    }
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((c, idx) => {
    if (hasRuns) {
      const run = resolveRunForIndex(runs, lineOffset + idx);
      const wgt = (run?.bold ?? baseBold) ? "700 " : "";
      const itl = (run?.italic ?? baseItalic) ? "italic " : "";
      g.font = `${itl}${wgt}${fontSize}px ${fontFamily(baseFont)}`;
    }
    return g.measureText(c).width;
  });
  const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
  let cursor = -total / 2;
  const prevAlign = g.textAlign;
  const prevFill = g.fillStyle;
  g.textAlign = "left";
  chars.forEach((c, i) => {
    const run = hasRuns ? resolveRunForIndex(runs, lineOffset + i) : null;
    if (hasRuns) {
      const wgt = (run?.bold ?? baseBold) ? "700 " : "";
      const itl = (run?.italic ?? baseItalic) ? "italic " : "";
      g.font = `${itl}${wgt}${fontSize}px ${fontFamily(baseFont)}`;
      g.fillStyle = run?.color ? (colorToRgbaString(run.color) || run.color) : prevFill;
    }
    if (hasOutline) g.strokeText(c, cursor, 0);
    g.fillText(c, cursor, 0);
    const lh = Math.max(2, fontSize * 0.065);
    if (run?.underline ?? baseUnderline) g.fillRect(cursor, fontSize * 0.42, widths[i] + spacing, lh);
    if (run?.strikethrough ?? baseStrike) g.fillRect(cursor, 0, widths[i] + spacing, lh);
    cursor += widths[i] + spacing;
  });
  g.fillStyle = prevFill;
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
  g.strokeStyle = outlineColor ? (colorToRgbaString(outlineColor) || outlineColor) : "transparent";
  g.lineWidth = fontSize * ((l.outlineWidth ?? 8.5) / 100);
  if (l.outlineStyle === "dashed") g.setLineDash([fontSize * 0.16, fontSize * 0.1]);
  else if (l.outlineStyle === "dotted") g.setLineDash([1, fontSize * 0.12]);
  else g.setLineDash([]);
  const align = l.align || "center";

  const showBox = box === "solid" || box === "dark" || Boolean(l.boxBg) || Boolean(l.boxBorder?.enabled);
  const defaultBoxBg = box === "solid" ? (l.color || "#f68449") : box === "dark" ? "#10121dee" : null;
  const resolvedBoxBg = l.boxBg || defaultBoxBg;
  const defaultInk = box === "solid" && !l.boxInk
    ? (isDarkColor(resolvedBoxBg || "#222") ? "#faf3df" : "#171928")
    : (l.boxInk || l.color || "#222");

  let charCursor = 0;
  lines.forEach((line, i) => {
    const lineStart = charCursor;
    charCursor += line.length + 1;
    g.save();
    g.translate(0, (i - (lines.length - 1) / 2) * stepY);
    const totalRaw = measureWithSpacing(g, line, spacing) || 1;
    const scale = Math.min(1, l.w / totalRaw);
    const renderedW = totalRaw * scale;
    const offsetX =
      curve ? 0 : align === "left" ? -l.w / 2 + renderedW / 2 : align === "right" ? l.w / 2 - renderedW / 2 : 0;

    if (showBox && (resolvedBoxBg || l.boxBorder?.enabled)) {
      const padX = Number.isFinite(Number(l.boxPadX)) ? Number(l.boxPadX) : Math.max(18, fontSize * 0.28);
      const padY = Number.isFinite(Number(l.boxPadY)) ? Number(l.boxPadY) : Math.max(10, fontSize * 0.16);
      const bw = Math.min(l.w + padX * 2, renderedW + padX * 2);
      const bh = fontSize + padY * 2;
      const br = Number.isFinite(Number(l.boxRadius)) ? Number(l.boxRadius) : Math.min(18, bh * 0.3);
      if (resolvedBoxBg) {
        g.fillStyle = buildCanvasPaint(g, resolvedBoxBg, offsetX - bw / 2, -bh / 2, bw, bh, "#10121dee");
        roundedRectPath(g, offsetX - bw / 2, -bh / 2, bw, bh, br);
        g.fill();
      }
      if (l.boxBorder?.enabled) {
        g.save();
        g.translate(offsetX, 0);
        paintBorder(g, { ...l.boxBorder, radius: br }, bw, bh);
        g.restore();
      }
    }

    const fillPaint = box === "solid" && !l.boxInk ? defaultInk : (l.boxInk || l.color || "#222");
    g.fillStyle = buildCanvasPaint(g, fillPaint, offsetX - renderedW / 2, -fontSize / 2, Math.max(10, renderedW), Math.max(10, fontSize), "#222222");

    if (!curve) {
      g.translate(offsetX, 0);
      g.scale(scale, scale);
      drawSpaced(g, line, spacing, hasOutline, {
        runs: l.runs,
        lineOffset: lineStart,
        fontSize,
        baseFont: l.font,
        baseBold: Boolean(l.bold),
        baseItalic: Boolean(l.italic),
        baseColor: fillPaint,
        baseUnderline: Boolean(l.underline),
        baseStrike: Boolean(l.strikethrough),
      });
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
  g.setLineDash([]);
}

function cassette(g, l) {
  const {
    w,
    h,
    title = "Voice memo",
    author = "Anonymous",
    seconds = 0,
    accent = "#f68449",
    bodyColor = "#191c2e",
    labelColor = "#faf3df",
    inkColor = "#1c1824",
  } = l;
  const x = -w / 2, y = -h / 2;
  roundedRectPath(g, x, y, w, h, Math.min(28, h * 0.1));
  g.fillStyle = buildCanvasPaint(g, bodyColor, x, y, w, h, "#191c2e");
  g.fill();
  g.strokeStyle = "#4d5673";
  g.lineWidth = Math.max(4, h * 0.014);
  g.stroke();

  // Label strip
  const lx = x + w * 0.07, ly = y + h * 0.09, lw = w * 0.86, lh = h * 0.5;
  roundedRectPath(g, lx, ly, lw, lh, 12);
  g.fillStyle = buildCanvasPaint(g, labelColor, lx, ly, lw, lh, "#faf3df");
  g.fill();
  g.fillStyle = buildCanvasPaint(g, accent, lx, ly + lh * 0.72, lw, lh * 0.28, "#f68449");
  g.fillRect(lx, ly + lh * 0.72, lw, lh * 0.28);

  // Title & author
  g.fillStyle = inkColor;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.font = `bold ${Math.round(h * 0.1)}px Georgia, serif`;
  g.fillText(String(title).slice(0, 38), lx + 20, ly + lh * 0.34, lw - 40);
  g.font = `600 ${Math.round(h * 0.068)}px monospace`;
  g.fillStyle = inkColor;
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
    g.fillStyle = labelColor;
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
  const ov = normalizeOverlays(overlays);
  const s = width / 1080;
  if (ov.leak.enabled) {
    g.save();
    g.globalCompositeOperation = ov.leak.blend || "screen";
    g.globalAlpha = Math.max(0, Math.min(2, ov.leak.intensity / 100));
    const scaleMul = ov.leak.scale / 100;
    const posFrac = ov.leak.position / 100;
    const showLeft = independent || count === 1 || index === 0;
    const showRight = independent || count === 1 || index === count - 1;
    if (showLeft) {
      const lg = g.createRadialGradient(0, height * posFrac, 0, 0, height * posFrac, width * 0.85 * scaleMul);
      lg.addColorStop(0, ov.leak.colorA);
      lg.addColorStop(0.45, "rgba(255, 78, 120, 0.14)");
      lg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lg;
      g.fillRect(0, 0, width, height);
    }
    if (showRight) {
      const rg = g.createRadialGradient(width, height * (1 - posFrac * 0.75), 0, width, height * (1 - posFrac * 0.75), width * 0.65 * scaleMul);
      rg.addColorStop(0, ov.leak.colorB);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg;
      g.fillRect(0, 0, width, height);
    }
    g.restore();
  }
  if (ov.halftone.enabled) {
    g.save();
    g.globalAlpha = ov.halftone.opacity / 100;
    g.fillStyle = ov.halftone.color;
    const step = Math.max(6, ov.halftone.size * s);
    if (ov.halftone.angle) {
      g.translate(width / 2, height / 2);
      g.rotate((ov.halftone.angle * Math.PI) / 180);
      g.translate(-width / 2, -height / 2);
    }
    const pad = ov.halftone.angle ? Math.hypot(width, height) * 0.35 : 0;
    for (let y = -pad + step / 2; y < height + pad; y += step) {
      for (let x = -pad + step / 2; x < width + pad; x += step) {
        g.beginPath();
        g.arc(x, y, step * 0.16, 0, tau);
        g.fill();
      }
    }
    g.restore();
  }
  if (ov.dust.enabled) {
    g.save();
    let seed = 421 + index * 97;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.globalAlpha = ov.dust.opacity / 100;
    g.fillStyle = ov.dust.color;
    for (let i = 0; i < ov.dust.density; i++) {
      const px = rnd() * width;
      const py = rnd() * height;
      const r = (0.8 + rnd() * 2.2) * s;
      g.beginPath();
      g.arc(px, py, r, 0, tau);
      g.fill();
    }
    g.globalAlpha *= 0.4;
    g.strokeStyle = ov.dust.color;
    g.lineWidth = Math.max(1, 1.4 * s);
    for (let i = 0; i < Math.max(2, Math.round(ov.dust.density / 14)); i++) {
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

function scrap(g, {
  scrap: kind,
  color,
  w,
  h,
  ticketText,
  stampText,
  pattern = "stripes",
  patternColor = "#ffffff",
  patternScale = 100,
  edgeStyle = "torn",
  scrapFont = "monospace",
}) {
  const x = w / 2,
    y = h / 2,
    unit = Math.min(w, h);
  const random = randomSequence();
  const base = color || "#f8ce69";
  const ink = isDarkColor(base) ? "#f6ead6" : "#312117";
  g.fillStyle = buildCanvasPaint(g, base, -x, -y, w, h, "#f8ce69");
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
  if (kind === "Heart") {
    shape(g, "Heart", w, h);
    g.fill();
    g.stroke();
    return;
  }
  if (kind === "Diamond") {
    shape(g, "Diamond", w, h);
    g.fill();
    g.stroke();
    return;
  }
  if (kind === "Hex") {
    shape(g, "Hex", w, h);
    g.fill();
    g.stroke();
    return;
  }
  if (kind === "Badge") {
    const pts = 16;
    for (let i = 0; i < pts; i++) {
      const a = (tau * i) / pts;
      const r = i % 2 ? 0.86 : 1;
      g.lineTo(Math.cos(a) * x * r, Math.sin(a) * y * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
    return;
  }
  if (kind === "Arrow") {
    g.scale(w / 100, h / 100);
    g.strokeStyle = buildCanvasPaint(g, base, -50, -50, 100, 100, "#f8ce69");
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
    g.globalAlpha *= 0.34;
    const pCol = colorToRgbaString(patternColor) || "#fff";
    const ps = Math.max(0.4, (patternScale || 100) / 100);
    g.strokeStyle = pCol;
    g.fillStyle = pCol;
    if (pattern === "dots") {
      const step = Math.max(10, unit * 0.24 * ps);
      for (let iy = -y + step / 2; iy < y; iy += step)
        for (let ix = -x + step / 2; ix < x; ix += step) {
          g.beginPath();
          g.arc(ix, iy, step * 0.2, 0, tau);
          g.fill();
        }
    } else if (pattern === "grid") {
      const step = Math.max(10, unit * 0.26 * ps);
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
      const step = Math.max(12, unit * 0.28 * ps);
      for (let ix = -x; ix < x; ix += step * 2) g.fillRect(ix, -y, step, h);
      for (let iy = -y; iy < y; iy += step * 2) g.fillRect(-x, iy, w, step);
    } else if (pattern === "hearts") {
      const step = Math.max(16, unit * 0.42 * ps);
      g.font = `bold ${Math.round(step * 0.65)}px sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let ix = -x + step / 2; ix < x; ix += step) g.fillText("♥", ix, 0);
    } else if (pattern === "chevron") {
      const step = Math.max(14, unit * 0.34 * ps);
      g.lineWidth = Math.max(2, unit * 0.07);
      g.beginPath();
      for (let ix = -x - step; ix < x + step; ix += step) {
        g.moveTo(ix, y);
        g.lineTo(ix + step / 2, -y * 0.2);
        g.lineTo(ix + step, y);
      }
      g.stroke();
    } else if (pattern === "waves") {
      const step = Math.max(14, unit * 0.4 * ps);
      g.lineWidth = Math.max(2, unit * 0.055);
      g.beginPath();
      for (let ix = -x; ix <= x; ix += 6) {
        const wy = Math.sin((ix / step) * tau) * y * 0.38;
        if (ix === -x) g.moveTo(ix, wy);
        else g.lineTo(ix, wy);
      }
      g.stroke();
    } else {
      g.lineWidth = unit * 0.15 * ps;
      g.beginPath();
      for (let i = -x - h; i < x; i += unit * 0.34 * ps) {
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
    g.font = `bold ${unit * 0.24}px ${fontFamily(scrapFont)}`;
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
      g.font = `bold ${unit * 0.14}px ${fontFamily(scrapFont)}`;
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
    if (edgeStyle === "straight") {
      g.rect(-x, -y, w, h);
    } else if (edgeStyle === "deckle") {
      const pts = [[-x, -y], [x, -y], [x, y], [-x, y]];
      pts.forEach(([a, b], i) => {
        const [c, d] = pts[(i + 1) % 4];
        const segs = 18;
        for (let j = 0; j < segs; j++) {
          const t = j / segs;
          const wob = Math.sin(t * 28 + i) * Math.min(6, unit * 0.02);
          g.lineTo(a + (c - a) * t + (a === c ? wob : 0), b + (d - b) * t + (b === d ? wob : 0));
        }
      });
      g.closePath();
    } else {
      shape(g, "Torn", w, h);
    }
    g.fill();
    if (edgeStyle === "double") {
      paintBorder(g, { enabled: true, color: ink, width: Math.max(3, unit * 0.018), style: "double", inset: unit * 0.04 }, w, h);
    }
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

function drawStickerWithEffects(b, l, drawFn) {
  const hasTint = Boolean(l.tint) && (l.tintOpacity ?? 0) > 0;
  const hasOutline = Boolean(l.outlineColor) && (l.outlineWidth ?? 0) > 0;
  if (!hasTint && !hasOutline) {
    drawFn(b);
    return;
  }
  const pad = Math.ceil((l.outlineWidth || 0) * 2 + 8);
  const cw = Math.max(2, Math.min(1600, Math.round(l.w + pad * 2)));
  const ch = Math.max(2, Math.min(1600, Math.round(l.h + pad * 2)));
  const off = document.createElement("canvas");
  off.width = cw;
  off.height = ch;
  const oc = off.getContext("2d");
  oc.save();
  oc.translate(cw / 2, ch / 2);
  drawFn(oc);
  if (hasTint) {
    oc.globalCompositeOperation = "source-atop";
    oc.globalAlpha = Math.min(1, (l.tintOpacity ?? 45) / 100);
    oc.fillStyle = colorToRgbaString(l.tint) || l.tint;
    oc.fillRect(-cw / 2, -ch / 2, cw, ch);
  }
  oc.restore();

  if (hasOutline) {
    const sil = document.createElement("canvas");
    sil.width = cw;
    sil.height = ch;
    const sc = sil.getContext("2d");
    sc.drawImage(off, 0, 0);
    sc.globalCompositeOperation = "source-in";
    sc.fillStyle = colorToRgbaString(l.outlineColor) || l.outlineColor;
    sc.fillRect(0, 0, cw, ch);
    const ow = Math.min(40, Number(l.outlineWidth) || 6);
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const a = (tau * i) / steps;
      b.drawImage(sil, -cw / 2 + Math.cos(a) * ow, -ch / 2 + Math.sin(a) * ow, cw, ch);
    }
  }
  b.drawImage(off, -cw / 2, -ch / 2, cw, ch);
}

// Drawing is synchronous once assets resolve, so previews can share one buffer.
let scratch;
export async function renderSlide(canvas, project, index, width = 1080, signal) {
  const request = {};
  requests.set(canvas, request);
  const start = index * 1080;
  const layers = slideLayers(project, index);
  const stack = backdropStack(project).filter((b) => b.opacity > 0);
  const texCfg = normalizeTextureConfig(project);
  const [assetResults, sheet, customTexImg, backgrounds] = await Promise.all([
    Promise.allSettled(layers.map(load)),
    materials.includes(texCfg.kind) ? load({ src: sheetURL }).catch(() => null) : null,
    texCfg.kind === "Custom" && texCfg.customSrc ? load({ src: texCfg.customSrc }).catch(() => null) : null,
    Promise.all(
      stack.map(async (entry) => {
        const {
          id,
          opacity,
          blur = 0,
          brightness = 100,
          src,
          fit = "cover",
          posX = 50,
          posY = 50,
          scale: bScale = 100,
          flipX = false,
          flipY = false,
          rotation = 0,
          tint = null,
          tintOpacity = 0,
          blend = "source-over",
        } = entry;
        if (id.startsWith("Custom:")) {
          const img = src ? await load({ src }).catch(() => null) : null;
          return { kind: "Custom", name: id, opacity, blur, brightness, tile: img, fit, posX, posY, bScale, flipX, flipY, rotation, tint, tintOpacity, blend };
        }
        const [kind, name] = id.split(":");
        if (kind === "Scene") await loadBackdrop(name).catch(() => null);
        const tile = kind === "Wall" ? await load({ src: tiles[name] }).catch(() => null) : null;
        return { kind, name, opacity, blur, brightness, tile, fit, posX, posY, bScale, flipX, flipY, rotation, tint, tintOpacity, blend };
      }),
    ),
    ensureCustomFonts(project),
  ]);
  if (signal?.aborted || requests.get(canvas) !== request) return;
  const height = Math.round((width * project.height) / 1080);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const g = canvas.getContext("2d");
  if (project.transparentBg) {
    g.clearRect(0, 0, width, canvas.height);
  } else {
    paintRect(g, slideBgOf(project, index), 0, 0, width, canvas.height, "#f6ead6");
  }

  const filmEdge = project.independent || project.count === 1
    ? "both"
    : index === 0
      ? "left"
      : index === project.count - 1
        ? "right"
        : "none";

  for (const bg of backgrounds) {
    const { kind, name, opacity, blur, brightness, tile, fit, posX, posY, bScale, flipX, flipY, rotation, tint, tintOpacity, blend } = bg;
    g.save();
    g.globalAlpha = opacity / 100;
    if (blend && blend !== "source-over") g.globalCompositeOperation = blend;
    const filters = [];
    if (blur) filters.push(`blur(${(blur * width) / 1080}px)`);
    if (brightness !== 100) filters.push(`brightness(${brightness}%)`);
    if (filters.length) g.filter = filters.join(" ");
    g.scale(width / 1080, width / 1080);

    if (rotation || flipX || flipY || bScale !== 100) {
      g.translate(540, project.height / 2);
      if (rotation) g.rotate((rotation * Math.PI) / 180);
      g.scale((flipX ? -1 : 1) * (bScale / 100), (flipY ? -1 : 1) * (bScale / 100));
      g.translate(-540, -project.height / 2);
    }

    if (kind === "Custom" && tile?.naturalWidth) {
      if (fit === "tile") {
        const tw = Math.max(40, tile.naturalWidth * 0.5);
        const th = Math.max(40, tile.naturalHeight * 0.5);
        for (let ty = 0; ty < project.height; ty += th) {
          for (let tx = 0; tx < 1080; tx += tw) {
            g.drawImage(tile, tx, ty, tw, th);
          }
        }
      } else if (fit === "stretch") {
        g.drawImage(tile, 0, 0, 1080, project.height);
      } else {
        const s = fit === "contain"
          ? Math.min(1080 / tile.naturalWidth, project.height / tile.naturalHeight)
          : Math.max(1080 / tile.naturalWidth, project.height / tile.naturalHeight);
        const dw = tile.naturalWidth * s;
        const dh = tile.naturalHeight * s;
        const dx = ((1080 - dw) * posX) / 100;
        const dy = ((project.height - dh) * posY) / 100;
        g.drawImage(tile, dx, dy, dw, dh);
      }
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
    if (tint && tintOpacity > 0) {
      g.globalAlpha = (opacity / 100) * Math.min(1, tintOpacity / 100);
      g.fillStyle = colorToRgbaString(tint) || tint;
      g.fillRect(0, 0, 1080, project.height);
    }
    g.filter = "none";
    g.restore();
  }
  paintTexture(g, project, index, width, sheet, customTexImg);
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
    else if (l.type === "drawing") {
      paintDrawStrokes(b, l.strokes || [], l.w, l.h, {
        scope: "full",
        dpr: Math.min(2, Math.max(1, scale)),
      });
    } else if (l.type === "qr") {
      if (asset) {
        const padQ = Math.min(l.w, l.h) * 0.06;
        const qrR = Number.isFinite(Number(l.radius)) ? Number(l.radius) : Math.min(24, l.w * 0.06);
        roundedRectPath(b, -l.w / 2, -l.h / 2, l.w, l.h, qrR);
        b.fillStyle = l.bg || "#ffe9cb";
        b.fill();
        b.imageSmoothingEnabled = false;
        b.drawImage(asset, -l.w / 2 + padQ, -l.h / 2 + padQ, l.w - padQ * 2, l.h - padQ * 2);
      }
    } else if (l.src) {
      drawStickerWithEffects(b, l, (ctx) => {
        if (asset) ctx.drawImage(asset, -l.w / 2, -l.h / 2, l.w, l.h);
        else {
          ctx.fillStyle = "#3b2430";
          ctx.fillRect(-l.w / 2, -l.h / 2, l.w, l.h);
        }
      });
    } else if (asset) {
      drawStickerWithEffects(b, l, (ctx) => {
        ctx.save();
        ctx.scale(1, l.h / l.w);
        drawSticker(ctx, asset, l.symbol, l.w);
        ctx.restore();
      });
    }

    // Generic layer border (Phase 2)
    if (l.border?.enabled && l.type !== "photo") {
      paintBorder(b, normalizeBorder(l.border), l.w, l.h, l.radii || l.radius || 0);
    }
    // Generic freehand border drawing on non-photo layers (Phase 7)
    if (l.type !== "photo" && l.frameDraw?.strokes?.length) {
      paintDrawStrokes(b, l.frameDraw.strokes, l.w, l.h, {
        scope: l.frameDraw.scope || "full",
        dpr: Math.min(2, Math.max(1, scale)),
      });
    }

    b.restore();
    g.save();
    g.globalAlpha = (l.opacity ?? 100) / 100;
    if (l.blend && l.blend !== "source-over") {
      g.globalCompositeOperation = l.blend;
    }
    const sh = resolveShadow(l);
    if (sh.enabled) {
      g.shadowColor = colorToRgbaString(sh.color) || sh.color;
      g.shadowBlur = sh.blur * scale;
      g.shadowOffsetX = sh.x * scale;
      g.shadowOffsetY = sh.y * scale;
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
    width: customWidth = null,
    quality = 0.94,
    transparent = false,
    filename: customBase = "",
    slideIndex = null,
    share = false,
    onProgress,
  } = options;
  const mime = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const ext = format === "jpeg" ? "jpg" : format;
  const baseName = slugName(customBase || project.name, "poster");
  const targetWidth = customWidth
    ? Math.max(240, Math.min(4320, Math.round(customWidth)))
    : scale === 2 ? 2160 : 1080;
  const indices = slideIndex != null
    ? [slideIndex]
    : Array.from({ length: project.count }, (_, i) => i);

  const base = {
    ...project,
    transparentBg: Boolean(transparent && format === "png") || Boolean(project.transparentBg && format === "png"),
    layers: project.layers.map((l) => (l.compareOriginal ? { ...l, compareOriginal: false } : l)),
  };
  const canvas = document.createElement("canvas");
  const files = [];
  for (let step = 0; step < indices.length; step++) {
    const i = indices[step];
    onProgress?.(step + 1, indices.length);
    await renderSlide(canvas, base, i, targetWidth);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, mime, format === "png" ? undefined : Math.max(0.1, Math.min(1, quality))),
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

const PAPER_DIMENSIONS = {
  a4: [2480, 3508],
  letter: [2550, 3300],
  square: [2600, 2600],
};

export async function exportPrintSheet(project, options = {}) {
  const {
    onProgress,
    paperSize = "a4",
    orientation = "portrait",
    margin = 120,
    showHeader = true,
    cols: customCols = 0,
    asPdf = false,
  } = options;
  const dims = PAPER_DIMENSIONS[paperSize] || PAPER_DIMENSIONS.a4;
  const sheetW = orientation === "landscape" ? Math.max(dims[0], dims[1]) : Math.min(dims[0], dims[1]);
  const sheetH = orientation === "landscape" ? Math.min(dims[0], dims[1]) : Math.max(dims[0], dims[1]);
  const pad = Math.max(24, Math.min(320, Number(margin) || 120));
  const headerH = showHeader ? 160 : 0;
  const gap = 56;
  const count = project.count;
  const cols = customCols >= 1 && customCols <= 6
    ? customCols
    : count === 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4;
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

  if (showHeader) {
    g.fillStyle = "#1c1824";
    g.font = 'bold 58px "Pixelify Sans", Georgia, serif';
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(project.name || "Untitled post", pad, pad + 44, sheetW - pad * 2 - 260);
    g.font = "600 32px monospace";
    g.textAlign = "right";
    g.fillStyle = "#6c6370";
    g.fillText(`${count} ${count === 1 ? "slide" : "slides"} · contact sheet`, sheetW - pad, pad + 46);
  }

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

  if (asPdf) {
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(
        `<!doctype html><html><head><title>${slugName(project.name, "poster")}</title>` +
          `<style>@page{size:${paperSize} ${orientation};margin:0}body{margin:0;display:grid;place-items:center}img{width:100vw;height:auto;max-height:100vh;object-fit:contain}</style>` +
          `</head><body><img src="${dataUrl}" onload="window.print()" /></body></html>`,
      );
      win.document.close();
      return { filename: `${slugName(project.name, "poster")}.pdf` };
    }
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

export async function exportCarouselVideo(project, options = {}) {
  const {
    onProgress,
    soundtrack = "Off",
    width: requestedWidth = 720,
    holdSec: customHold = null,
    panSec: customPan = 0.85,
    transition = "pan",
    bitrate = 3200000,
    signal = null,
  } = options;
  const outW = Math.max(360, Math.min(1440, Math.round(requestedWidth)));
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
    if (signal?.aborted) throw new Error("Video export cancelled.");
    onProgress?.(`Rendering slide ${i + 1}/${project.count}…`);
    const sc = document.createElement("canvas");
    await renderSlide(sc, project, i, outW);
    slides.push(sc);
  }

  const g = canvas.getContext("2d", { alpha: false });
  const fps = 30;
  const holdSec = customHold != null ? Math.max(0.3, Math.min(10, Number(customHold))) : (project.count === 1 ? 3.5 : 1.1);
  const panSec = transition === "cut" ? 0.01 : Math.max(0.15, Math.min(4, Number(customPan) || 0.85));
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

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: Math.max(500000, Math.min(12000000, Number(bitrate) || 3200000)),
  });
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
      if (signal?.aborted) {
        recorder.stop();
        return;
      }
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
            const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
            if (transition === "fade") {
              g.globalAlpha = 1;
              g.drawImage(slides[seg.i], 0, 0);
              g.globalAlpha = e;
              g.drawImage(slides[seg.i + 1], 0, 0);
              g.globalAlpha = 1;
            } else if (transition === "zoom") {
              g.drawImage(slides[seg.i], 0, 0);
              const zs = 0.88 + 0.12 * e;
              const zw = outW * zs;
              const zh = outH * zs;
              g.globalAlpha = e;
              g.drawImage(slides[seg.i + 1], (outW - zw) / 2, (outH - zh) / 2, zw, zh);
              g.globalAlpha = 1;
            } else if (transition === "cut") {
              g.drawImage(slides[seg.i + 1], 0, 0);
            } else {
              const offset = e * outW;
              g.drawImage(slides[seg.i], -offset, 0);
              g.drawImage(slides[seg.i + 1], outW - offset, 0);
            }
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
  if (signal?.aborted) throw new Error("Video export cancelled.");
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
