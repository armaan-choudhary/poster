import { clamp, contrastInk, isDarkColor, pageOf } from "./postProject.mjs";
import { parseColor } from "./studioAppearance.mjs";

export const CORNER_PRESETS = [
  { id: "none", label: "None", value: 0 },
  { id: "soft", label: "Soft", value: 24 },
  { id: "round", label: "Round", value: 64 },
  { id: "pill", label: "Pill", value: "pill" },
];

export function maxCornerRadius(w, h) {
  return Math.max(0, Math.min(w || 0, h || 0) / 2);
}

export function clampCornerRadius(radius, w, h) {
  return clamp(Number(radius) || 0, 0, maxCornerRadius(w, h));
}

export function resolveCornerPreset(presetValue, w, h) {
  if (presetValue === "pill") return Math.round(maxCornerRadius(w, h));
  return Math.round(clampCornerRadius(presetValue, w, h));
}

/**
 * Replace a photo layer's source in place:
 * preserves geometry, frame, mask, radius, fit, filters, adjustments, shadow, opacity;
 * resets only crop (zoom, panX, panY, cropRotate) and example.
 */
export function replacePhotoLayer(layer, src) {
  if (!layer || layer.type !== "photo") return layer;
  return {
    ...layer,
    src,
    zoom: 1,
    panX: 0,
    panY: 0,
    cropRotate: 0,
    example: false,
  };
}

function hexToRgb(hex) {
  const c = parseColor(String(hex || "").trim());
  return c ? [c.r, c.g, c.b] : null;
}

function relLuminance([r, g, b]) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function contrastRatio(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 1;
  const l1 = relLuminance(a);
  const l2 = relLuminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function saturationOf([r, g, b]) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

function colorDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Pick readable { paper, ink, accent } roles from an extracted photo palette.
 */
export function paletteRoles(palette = []) {
  const valid = palette.filter((c) => hexToRgb(c));
  if (!valid.length) {
    return { paper: "#f6ead6", ink: "#1c1824", accent: "#f68449" };
  }
  if (valid.length === 1) {
    const paper = valid[0];
    return {
      paper,
      ink: contrastInk(paper),
      accent: isDarkColor(paper) ? "#f68449" : "#b9331b",
    };
  }

  let bestPaper = valid[0];
  let bestInk = valid[1];
  let bestContrast = -1;
  for (let i = 0; i < valid.length; i++) {
    for (let j = 0; j < valid.length; j++) {
      if (i === j) continue;
      const c = contrastRatio(valid[i], valid[j]);
      if (c > bestContrast) {
        bestContrast = c;
        bestPaper = valid[i];
        bestInk = valid[j];
      }
    }
  }
  // If palette lacks strong contrast, fall back to safe ink.
  if (bestContrast < 3.2) {
    bestInk = contrastInk(bestPaper);
  }

  const pRgb = hexToRgb(bestPaper);
  const iRgb = hexToRgb(bestInk);
  let accent = valid.find((c) => c !== bestPaper && c !== bestInk) || bestInk;
  let bestScore = -1;
  for (const c of valid) {
    const rgb = hexToRgb(c);
    const sat = saturationOf(rgb);
    const minDist = Math.min(colorDist(rgb, pRgb), colorDist(rgb, iRgb));
    const score = sat * 160 + minDist;
    if (score > bestScore && c !== bestPaper) {
      bestScore = score;
      accent = c;
    }
  }

  return { paper: bestPaper, ink: bestInk, accent };
}

/**
 * Apply a palette color to a single target role ("paper" | "text" | "accent")
 * or match the whole active slide ("match").
 */
export function applyPaletteTarget(project, paletteOrColor, options = {}) {
  const { target = "paper", slideIndex = 0 } = options;
  const count = project.count || 1;
  const isSingleSlide = count === 1;

  if (target === "match") {
    const roles = Array.isArray(paletteOrColor)
      ? paletteRoles(paletteOrColor)
      : paletteOrColor;
    const paperPatch = isSingleSlide
      ? { bg: roles.paper }
      : { slideBg: { ...(project.slideBg || {}), [slideIndex]: roles.paper } };
    return {
      ...project,
      ...paperPatch,
      layers: project.layers.map((l) => {
        if (l.hidden || l.locked) return l;
        if ((l.page ?? pageOf(l.x, count)) !== slideIndex) return l;
        if (l.type === "text" && l.box !== "solid") {
          return { ...l, color: roles.ink };
        }
        if (l.type === "scrap" && l.scrap !== "Tape") {
          return { ...l, color: roles.accent };
        }
        return l;
      }),
    };
  }

  const color = String(paletteOrColor);
  if (target === "paper") {
    return isSingleSlide
      ? { ...project, bg: color }
      : { ...project, slideBg: { ...(project.slideBg || {}), [slideIndex]: color } };
  }
  if (target === "text") {
    return {
      ...project,
      layers: project.layers.map((l) => {
        if (l.hidden || l.locked || l.type !== "text" || l.box === "solid") return l;
        if ((l.page ?? pageOf(l.x, count)) !== slideIndex) return l;
        return { ...l, color };
      }),
    };
  }
  if (target === "accent") {
    return {
      ...project,
      layers: project.layers.map((l) => {
        if (l.hidden || l.locked || l.type !== "scrap" || l.scrap === "Tape") return l;
        if ((l.page ?? pageOf(l.x, count)) !== slideIndex) return l;
        return { ...l, color };
      }),
    };
  }
  return project;
}

/**
 * Convert world-space pointer delta into the layer's rotated local coordinates.
 */
export function worldToLocalDelta(dx, dy, angleDeg = 0) {
  const rad = (-(angleDeg || 0) * Math.PI) / 180;
  return {
    x: dx * Math.cos(rad) - dy * Math.sin(rad),
    y: dx * Math.sin(rad) + dy * Math.cos(rad),
  };
}

/**
 * Compute updated panX / panY during interactive crop drag, respecting zoom and rotation.
 */
export function computeCropPan(baseLayer, dxWorld, dyWorld) {
  const local = worldToLocalDelta(dxWorld, dyWorld, baseLayer.angle || 0);
  const w = Math.max(1, baseLayer.w || 1);
  const h = Math.max(1, baseLayer.h || 1);
  const panX = clamp((baseLayer.panX ?? 0) - (local.x / w) * 100, -100, 100);
  const panY = clamp((baseLayer.panY ?? 0) - (local.y / h) * 100, -100, 100);
  return { panX: Math.round(panX * 10) / 10, panY: Math.round(panY * 10) / 10 };
}

export const CROP_ZOOM_MIN = 1;
export const CROP_ZOOM_MAX = 5;
export const CROP_ROTATE_MIN = -180;
export const CROP_ROTATE_MAX = 180;

/**
 * Compute the photo content viewport inside a photo layer's decorative frame.
 * Shared by canvas rendering and the crop overlay.
 */
export function photoFrameMetrics(layer) {
  const w = Math.max(0, Number(layer?.w) || 0);
  const h = Math.max(0, Number(layer?.h) || 0);
  const film = layer?.frame === "Film";
  const hasFrame = layer?.frame && layer.frame !== "None";
  const customWidthPct = Number(layer?.frameWidth);
  const widthFrac = Number.isFinite(customWidthPct) && customWidthPct >= 0
    ? Math.min(35, customWidthPct) / 100
    : film
      ? 0.08
      : 0.045;
  const border = hasFrame ? Math.min(w, h) * widthFrac : 0;
  const extra = layer?.frame === "Polaroid" ? border * 2.5 : 0;
  return {
    border,
    extra,
    width: Math.max(0, w - border * 2),
    height: Math.max(0, h - border * 2 - extra),
  };
}

export function clampCropZoom(zoom) {
  return clamp(Number(zoom) || CROP_ZOOM_MIN, CROP_ZOOM_MIN, CROP_ZOOM_MAX);
}

/**
 * Clamp a crop rotation to the slider range (-180..180).
 */
export function clampCropRotate(angle) {
  const n = Number(angle);
  if (!Number.isFinite(n)) return 0;
  return Math.round(clamp(n, CROP_ROTATE_MIN, CROP_ROTATE_MAX) * 10) / 10;
}

/**
 * Normalize a crop rotation into (-180, 180].
 */
export function normalizeCropRotate(angle) {
  const n = Number(angle);
  if (!Number.isFinite(n)) return 0;
  let a = ((n % 360) + 360) % 360;
  if (a > 180) a -= 360;
  const rounded = Math.round(a * 10) / 10;
  return rounded <= -180 ? 180 : rounded;
}

/**
 * Compute a photo's crop rotation from a pointer drag around the frame center.
 */
export function cropRotateFromDrag(baseRotate, startVec, currentVec) {
  const sx = startVec?.x || 0;
  const sy = startVec?.y || 0;
  const cx = currentVec?.x || 0;
  const cy = currentVec?.y || 0;
  if ((!sx && !sy) || (!cx && !cy)) return normalizeCropRotate(baseRotate);
  const cross = sx * cy - sy * cx;
  const dot = sx * cx + sy * cy;
  const delta = (Math.atan2(cross, dot) * 180) / Math.PI;
  return normalizeCropRotate((Number(baseRotate) || 0) + delta);
}

/**
 * Shared photo layout math for canvas rendering and the crop overlay preview.
 * Offsets are relative to the center of the frame's inner photo viewport.
 */
export function photoContentLayout(layer, imageWidth, imageHeight, metrics = photoFrameMetrics(layer)) {
  const iw = Math.max(1, Number(imageWidth) || 1);
  const ih = Math.max(1, Number(imageHeight) || 1);
  const fit = ["cover", "contain", "stretch", "tile"].includes(layer?.fit) ? layer.fit : "cover";
  const baseScale =
    fit === "contain"
      ? Math.min(metrics.width / iw, metrics.height / ih)
      : fit === "stretch"
        ? Math.max(metrics.width / iw, metrics.height / ih)
        : Math.max(metrics.width / iw, metrics.height / ih);
  const rawZoom = Number(layer?.zoom ?? 1);
  const zoom = Number.isFinite(rawZoom) ? rawZoom : 1;
  const scale = zoom * baseScale;
  const dw = fit === "stretch" ? metrics.width * zoom : iw * scale;
  const dh = fit === "stretch" ? metrics.height * zoom : ih * scale;
  const panX = Number(layer?.panX) || 0;
  const panY = Number(layer?.panY) || 0;
  const offsetX = ((dw - metrics.width) * panX) / 200;
  const offsetY = ((dh - metrics.height) * panY) / 200;
  const rotate = normalizeCropRotate(layer?.cropRotate ?? 0);
  return {
    ...metrics,
    fit,
    baseScale,
    zoom,
    scale,
    dw,
    dh,
    offsetX,
    offsetY,
    rotate,
    rad: (rotate * Math.PI) / 180,
  };
}

/**
 * Convert a local crop-handle drag into a photo zoom factor.
 * Drag radially outward from the frame center to zoom in, inward to zoom out.
 */
export function cropZoomFromDrag(baseZoom, startLocal, currentLocal) {
  const sx = startLocal?.x || 0;
  const sy = startLocal?.y || 0;
  const denom = sx * sx + sy * sy;
  if (denom < 1e-6) return clampCropZoom(baseZoom);
  const dx = (currentLocal?.x || 0) - sx;
  const dy = (currentLocal?.y || 0) - sy;
  const scale = 1 + (dx * sx + dy * sy) / denom;
  const zoom = clamp((Number(baseZoom) || 1) * scale, CROP_ZOOM_MIN, CROP_ZOOM_MAX);
  return Math.round(zoom * 100) / 100;
}

export const CROP_ASPECTS = [
  { id: "free", label: "Free", ratio: null },
  { id: "orig", label: "Original", ratio: "original" },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:5", label: "4:5", ratio: 4 / 5 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
];

/**
 * Resize a photo frame from a crop handle using local axes and optional aspect lock.
 */
export function computeCropResize(baseLayer, handle, dxWorld, dyWorld, aspect = null) {
  const local = worldToLocalDelta(dxWorld, dyWorld, baseLayer.angle || 0);
  let w = baseLayer.w || 100;
  let h = baseLayer.h || 100;
  const isCorner = ["nw", "ne", "sw", "se"].includes(handle);

  if (handle.includes("e")) w += local.x * 2;
  if (handle.includes("w")) w -= local.x * 2;
  if (handle.includes("s")) h += local.y * 2;
  if (handle.includes("n")) h -= local.y * 2;

  w = clamp(w, 60, 2400);
  h = clamp(h, 60, 2400);

  if (aspect && aspect > 0) {
    if (isCorner || handle === "e" || handle === "w") {
      h = clamp(w / aspect, 60, 2400);
      w = h * aspect;
    } else {
      w = clamp(h * aspect, 60, 2400);
      h = w / aspect;
    }
  }

  return { w: Math.round(w), h: Math.round(h) };
}
