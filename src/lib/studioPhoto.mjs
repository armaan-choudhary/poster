import { MAX_SLIDES, clamp, contrastInk, isDarkColor, pageOf } from "./postProject.mjs";
import { parseColor } from "./studioAppearance.mjs";
import { stickers } from "./stickerNames.mjs";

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

/**
 * Pure seeded PRNG (Mulberry32) for deterministic, unit-testable photo auto layouts.
 */
function seededRandom(seed) {
  let s = (Number(seed) >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPhotoSlots(count, slideLeft, height, rng) {
  const padX = Math.round(1080 * 0.065);
  const padY = Math.round(height * 0.07);
  const gap = Math.round(Math.min(1080, height) * 0.03);
  const innerW = 1080 - padX * 2;
  const innerH = height - padY * 2;
  const cx = slideLeft + 540;
  const cy = height / 2;
  const jitterAngle = (maxDeg = 7) => Math.round((rng() * 2 - 1) * maxDeg);

  if (count === 1) {
    const pick = Math.floor(rng() * 3);
    if (pick === 0) {
      return [{ x: cx, y: cy, w: innerW * 0.92, h: innerH * 0.86, angle: jitterAngle(4) }];
    }
    if (pick === 1) {
      return [{ x: cx, y: cy, w: innerW * 0.78, h: innerH * 0.74, angle: jitterAngle(8) }];
    }
    return [{ x: cx + (rng() - 0.5) * 40, y: cy, w: innerW * 0.98, h: innerH * 0.62, angle: jitterAngle(3) }];
  }

  if (count === 2) {
    const pick = Math.floor(rng() * 3);
    if (pick === 0) {
      // Side by side
      const cw = (innerW - gap) / 2;
      const ch = Math.min(innerH * 0.82, cw * 1.32);
      return [
        { x: slideLeft + padX + cw / 2, y: cy + (rng() - 0.5) * innerH * 0.14, w: cw, h: ch, angle: jitterAngle(6) },
        { x: slideLeft + padX + cw + gap + cw / 2, y: cy + (rng() - 0.5) * innerH * 0.14, w: cw, h: ch, angle: jitterAngle(6) },
      ];
    }
    if (pick === 1) {
      // Stacked vertically
      const ch = (innerH - gap) / 2;
      const cw = innerW * 0.9;
      return [
        { x: cx + (rng() - 0.5) * 44, y: padY + ch / 2, w: cw, h: ch, angle: jitterAngle(5) },
        { x: cx + (rng() - 0.5) * 44, y: padY + ch + gap + ch / 2, w: cw, h: ch, angle: jitterAngle(5) },
      ];
    }
    // Diagonal overlap pair
    const cw = innerW * 0.62;
    const ch = innerH * 0.56;
    return [
      { x: slideLeft + padX + cw / 2 + 12, y: padY + ch / 2 + 12, w: cw, h: ch, angle: -4 - Math.round(rng() * 5) },
      { x: slideLeft + 1080 - padX - cw / 2 - 12, y: height - padY - ch / 2 - 12, w: cw, h: ch, angle: 4 + Math.round(rng() * 5) },
    ];
  }

  if (count === 3) {
    const pick = Math.floor(rng() * 3);
    if (pick === 0) {
      // Big left + 2 stacked right
      const lw = innerW * 0.54;
      const rw = innerW - lw - gap;
      const rh = (innerH - gap) / 2;
      return [
        { x: slideLeft + padX + lw / 2, y: cy, w: lw, h: innerH * 0.9, angle: jitterAngle(5) },
        { x: slideLeft + padX + lw + gap + rw / 2, y: padY + rh / 2, w: rw, h: rh, angle: jitterAngle(6) },
        { x: slideLeft + padX + lw + gap + rw / 2, y: padY + rh + gap + rh / 2, w: rw, h: rh, angle: jitterAngle(6) },
      ];
    }
    if (pick === 1) {
      // 2 stacked left + big right
      const rw = innerW * 0.54;
      const lw = innerW - rw - gap;
      const lh = (innerH - gap) / 2;
      return [
        { x: slideLeft + padX + lw / 2, y: padY + lh / 2, w: lw, h: lh, angle: jitterAngle(6) },
        { x: slideLeft + padX + lw / 2, y: padY + lh + gap + lh / 2, w: lw, h: lh, angle: jitterAngle(6) },
        { x: slideLeft + padX + lw + gap + rw / 2, y: cy, w: rw, h: innerH * 0.9, angle: jitterAngle(5) },
      ];
    }
    // Hero top + 2 bottom
    const th = innerH * 0.52;
    const bh = innerH - th - gap;
    const bw = (innerW - gap) / 2;
    return [
      { x: cx, y: padY + th / 2, w: innerW * 0.94, h: th, angle: jitterAngle(4) },
      { x: slideLeft + padX + bw / 2, y: padY + th + gap + bh / 2, w: bw, h: bh, angle: jitterAngle(6) },
      { x: slideLeft + padX + bw + gap + bw / 2, y: padY + th + gap + bh / 2, w: bw, h: bh, angle: jitterAngle(6) },
    ];
  }

  if (count === 4 && rng() > 0.45) {
    // 1 hero top + 3 row bottom
    const th = innerH * 0.56;
    const bh = innerH - th - gap;
    const bw = (innerW - gap * 2) / 3;
    return [
      { x: cx, y: padY + th / 2, w: innerW * 0.95, h: th, angle: jitterAngle(4) },
      ...[0, 1, 2].map((i) => ({
        x: slideLeft + padX + bw / 2 + i * (bw + gap),
        y: padY + th + gap + bh / 2,
        w: bw,
        h: bh,
        angle: jitterAngle(6),
      })),
    ];
  }

  // Balanced dynamic grid for 4+ photos (fills neatly within the current slide bounds)
  const cols = count <= 4 ? 2 : count <= 9 ? (height >= 1300 ? 2 : 3) : 3;
  const rows = Math.ceil(count / cols);
  const cellW = (innerW - gap * (cols - 1)) / cols;
  const cellH = (innerH - gap * (rows - 1)) / rows;
  const slots = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const inRow = r === rows - 1 ? count - r * cols : cols;
    const c = i % cols;
    const rowWidth = inRow * cellW + (inRow - 1) * gap;
    const rowStart = slideLeft + 540 - rowWidth / 2;
    const jx = (rng() - 0.5) * Math.min(24, gap * 0.6);
    const jy = (rng() - 0.5) * Math.min(24, gap * 0.6);
    const scaleVar = 0.9 + rng() * 0.12;
    slots.push({
      x: rowStart + c * (cellW + gap) + cellW / 2 + jx,
      y: padY + r * (cellH + gap) + cellH / 2 + jy,
      w: cellW * scaleVar,
      h: cellH * scaleVar,
      angle: jitterAngle(count <= 6 ? 7 : 5),
    });
  }
  return slots;
}

/**
 * Randomise the layout (x, y, w, h, angle) of only unlocked, visible photo layers
 * on a single target slide. All other layers, slides, photo sources, and styling
 * properties (frame, mask, filter, adjustments, shadow, opacity, blend) stay untouched.
 */
export function autoLayoutSlidePhotos(layers = [], options = {}) {
  const {
    slideIndex = 0,
    count = 1,
    height = 1080,
    seed = Date.now(),
  } = options;

  const targetIds = layers
    .filter((l) =>
      l &&
      l.type === "photo" &&
      !l.hidden &&
      !l.locked &&
      (l.page ?? pageOf(l.x, count)) === slideIndex,
    )
    .map((l) => l.id);

  if (!targetIds.length) {
    return { layers, moved: 0 };
  }

  const rng = seededRandom(seed);
  // Fisher-Yates shuffle so photos trade positions each time Auto layout runs.
  const shuffledIds = [...targetIds];
  for (let i = shuffledIds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
  }

  const slots = buildPhotoSlots(shuffledIds.length, slideIndex * 1080, height, rng);
  const slotById = new Map(shuffledIds.map((id, idx) => [id, slots[idx]]));

  const nextLayers = layers.map((l) => {
    const slot = slotById.get(l.id);
    if (!slot) return l;
    return {
      ...l,
      x: Math.round(slot.x),
      y: Math.round(slot.y),
      w: Math.max(80, Math.round(slot.w)),
      h: Math.max(80, Math.round(slot.h)),
      angle: slot.angle,
    };
  });

  return { layers: nextLayers, moved: targetIds.length };
}

const TAPE_COLORS = ["#f8e9ad", "#f7d5d7", "#cedbd0", "#c8ebff", "#e6d8ff", "#ffe1c6", "#f4c9a8"];
const TAPE_PATTERNS = ["stripes", "dots", "grid", "gingham", "hearts", "chevron", "waves"];
const ACCENT_COLORS = ["#f68449", "#e55545", "#ffcb55", "#9edbc5", "#89c2ff", "#b9a3ed", "#ff7094", "#f4d3b8"];
const STAMP_LABELS = ["2026", "LOVE", "MEMO", "SAVE", "FILM", "DAY 1", "NOTES", "TRIP"];
const TICKET_LABELS = ["ADMIT ONE", "VIP PASS", "CORE MEM", "GOOD TIMES", "NO. 042", "KEEP"];

/**
 * Scatter random tapes, scraps (stamp/ticket/star/arrow), and built-in stickers
 * onto a single slide. Places tapes near photo edges/corners when photos exist
 * and keeps all accents inside slide bounds.
 */
export function scatterRandomStickers(layers = [], options = {}) {
  const {
    slideIndex = 0,
    count = 1,
    height = 1080,
    independent = false,
    seed = Date.now(),
    amount = 4,
    makeId = () => crypto.randomUUID(),
  } = options;

  const rng = seededRandom(seed);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const slideLeft = slideIndex * 1080;
  const pageProp = independent ? { page: slideIndex } : {};

  const slidePhotos = layers.filter(
    (l) =>
      l &&
      l.type === "photo" &&
      !l.hidden &&
      (l.page ?? pageOf(l.x, count)) === slideIndex,
  );

  const added = [];
  const total = Math.max(1, Math.min(8, Math.round(amount)));

  // 1. Place 1-2 washi tapes on photo corners/top edges (or upper corners if no photos)
  const tapeCount = slidePhotos.length ? Math.min(2, total, slidePhotos.length) : 1;
  const photoPool = [...slidePhotos];
  for (let i = 0; i < tapeCount; i++) {
    const color = pick(TAPE_COLORS);
    const pattern = pick(TAPE_PATTERNS);
    const w = Math.round(180 + rng() * 90);
    const h = Math.round(44 + rng() * 14);
    let x;
    let y;
    let angle;

    if (photoPool.length) {
      const idx = Math.floor(rng() * photoPool.length);
      const photo = photoPool.splice(idx, 1)[0];
      const rad = ((photo.angle || 0) * Math.PI) / 180;
      const topSide = rng() > 0.25 ? -1 : 1;
      const along = (rng() - 0.5) * 0.28 * (photo.w || 300);
      const offsetY = topSide * ((photo.h || 300) / 2);
      x = photo.x + along * Math.cos(rad) - offsetY * Math.sin(rad);
      y = photo.y + along * Math.sin(rad) + offsetY * Math.cos(rad);
      angle = Math.round((photo.angle || 0) + (rng() - 0.5) * 18);
    } else {
      x = slideLeft + 180 + rng() * 720;
      y = 90 + rng() * Math.max(120, height - 180);
      angle = Math.round((rng() - 0.5) * 32);
    }

    added.push({
      id: makeId(),
      type: "scrap",
      scrap: "Tape",
      randomDecor: true,
      x: Math.round(clamp(x, slideLeft + 70, slideLeft + 1010)),
      y: Math.round(clamp(y, 40, height - 40)),
      w,
      h,
      angle,
      opacity: Math.round(80 + rng() * 16),
      shadow: false,
      color,
      pattern,
      patternColor: "#ffffff",
      ...pageProp,
    });
  }

  // 2. Sprinkle remaining accents (mix of built-in pixel stickers and scraps) around slide edges
  const remaining = total - added.length;
  const edgeAnchors = [
    [0.13, 0.14],
    [0.87, 0.15],
    [0.14, 0.85],
    [0.86, 0.84],
    [0.5, 0.12],
    [0.5, 0.88],
    [0.12, 0.5],
    [0.88, 0.5],
  ];
  for (let i = edgeAnchors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [edgeAnchors[i], edgeAnchors[j]] = [edgeAnchors[j], edgeAnchors[i]];
  }

  for (let i = 0; i < remaining; i++) {
    const [fx, fy] = edgeAnchors[i % edgeAnchors.length];
    const x = Math.round(clamp(slideLeft + fx * 1080 + (rng() - 0.5) * 110, slideLeft + 80, slideLeft + 1000));
    const y = Math.round(clamp(fy * height + (rng() - 0.5) * 90, 80, height - 80));
    const angle = Math.round((rng() - 0.5) * 34);
    const kindRoll = rng();

    if (kindRoll < 0.52 && stickers.length) {
      const symbol = pick(stickers);
      const size = Math.round(130 + rng() * 90);
      added.push({
        id: makeId(),
        type: "sticker",
        symbol,
        randomDecor: true,
        x,
        y,
        w: size,
        h: size,
        angle,
        opacity: 100,
        shadow: true,
        ...pageProp,
      });
    } else {
      const scrapKind = pick(["Star", "Stamp", "Ticket", "Arrow", "Heart", "Badge"]);
      const color = pick(ACCENT_COLORS);
      const baseDims = {
        Star: [140, 140],
        Heart: [130, 130],
        Badge: [148, 148],
        Stamp: [145, 170],
        Ticket: [240, 114],
        Arrow: [170, 78],
      }[scrapKind] || [140, 140];
      const sc = 0.85 + rng() * 0.3;
      added.push({
        id: makeId(),
        type: "scrap",
        scrap: scrapKind,
        randomDecor: true,
        x,
        y,
        w: Math.round(baseDims[0] * sc),
        h: Math.round(baseDims[1] * sc),
        angle,
        opacity: 98,
        shadow: scrapKind !== "Arrow",
        color,
        ...(scrapKind === "Stamp" ? { stampText: pick(STAMP_LABELS) } : {}),
        ...(scrapKind === "Ticket" ? { ticketText: pick(TICKET_LABELS) } : {}),
        ...pageProp,
      });
    }
  }

  return { layers: [...layers, ...added], added };
}

function buildFixedGridSlots(n, slideLeft, height) {
  const padX = Math.round(1080 * 0.055);
  const padY = Math.round(height * 0.06);
  const gap = Math.round(Math.min(1080, height) * 0.025);
  const innerW = 1080 - padX * 2;
  const innerH = height - padY * 2;

  const cols =
    n === 1 ? 1
    : n === 2 ? (height >= 1200 ? 1 : 2)
    : n === 3 ? (height >= 1450 ? 1 : 2)
    : n === 4 ? 2
    : n <= 6 ? (height >= 1250 ? 2 : 3)
    : 3;
  const rows = Math.ceil(n / cols);
  const cellW = (innerW - gap * (cols - 1)) / cols;
  const cellH = (innerH - gap * (rows - 1)) / rows;

  const slots = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const c = i % cols;
    const rowW = inRow * cellW + (inRow - 1) * gap;
    const startX = slideLeft + 540 - rowW / 2;
    slots.push({
      x: Math.round(startX + c * (cellW + gap) + cellW / 2),
      y: Math.round(padY + r * (cellH + gap) + cellH / 2),
      w: Math.max(80, Math.round(cellW)),
      h: Math.max(80, Math.round(cellH)),
      angle: 0,
    });
  }
  return slots;
}

/**
 * Randomly shuffle ALL unlocked, visible photo layers across the project into
 * fixed, non-overlapping grid slides with `perSlide` photos per slide.
 * Leaves non-photo layers, locked/hidden photos, and all photo styling intact.
 */
export function distributeAllPhotosIntoSlides(layers = [], options = {}) {
  const {
    perSlide = 4,
    height = 1080,
    independent = false,
    seed = Date.now(),
  } = options;

  const targetPhotos = layers.filter(
    (l) => l && l.type === "photo" && !l.hidden && !l.locked,
  );
  if (!targetPhotos.length) {
    return { layers, moved: 0, count: 1, slidesUsed: 0 };
  }

  const size = clamp(Math.round(Number(perSlide) || 4), 1, 12);
  const rng = seededRandom(seed);
  const shuffled = [...targetPhotos];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const maxPhotos = MAX_SLIDES * size;
  const placed = shuffled.slice(0, maxPhotos);
  const slidesUsed = clamp(Math.ceil(placed.length / size), 1, MAX_SLIDES);
  const assignments = new Map();

  for (let s = 0; s < slidesUsed; s++) {
    const chunk = placed.slice(s * size, (s + 1) * size);
    const slots = buildFixedGridSlots(chunk.length, s * 1080, height);
    chunk.forEach((photo, idx) => {
      assignments.set(photo.id, {
        ...slots[idx],
        page: independent ? s : undefined,
      });
    });
  }

  const nextLayers = layers.map((l) => {
    const slot = assignments.get(l.id);
    if (!slot) return l;
    return {
      ...l,
      x: slot.x,
      y: slot.y,
      w: slot.w,
      h: slot.h,
      angle: 0,
      page: slot.page,
    };
  });

  return { layers: nextLayers, moved: placed.length, count: slidesUsed, slidesUsed };
}

/**
 * Turn an array of image sources into positioned photo layers for a group photo dump.
 * - mode "grid": lays photos into fixed non-overlapping grid slides (`perSlide` per slide),
 *   appending starting after `existingCount` or starting at slide `startSlide`.
 * - mode "scatter": fans/piles photos playfully on `slideIndex` with slight tilts.
 */
export function createPhotoDumpLayers(sources = [], options = {}) {
  const cleanSources = sources.filter((s) => typeof s === "string" && s.trim());
  if (!cleanSources.length) return { layers: [], count: options.count || 1, slidesUsed: 0 };

  const {
    mode = "grid",
    slideIndex = 0,
    count = 1,
    height = 1080,
    independent = false,
    perSlide = 4,
    frame = "Polaroid",
    shuffle = true,
    seed = Date.now(),
    makeId = () => crypto.randomUUID(),
  } = options;

  const rng = seededRandom(seed);
  const ordered = [...cleanSources];
  if (shuffle && ordered.length > 1) {
    for (let i = ordered.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    }
  }

  const baseStyle = {
    type: "photo",
    frame: frame || "None",
    mask: "None",
    opacity: 100,
    shadow: frame && frame !== "None",
    zoom: 1,
    brightness: 100,
    contrast: 100,
    saturation: 100,
  };

  if (mode === "scatter") {
    const slideLeft = slideIndex * 1080;
    const baseW = Math.round(Math.min(540, Math.max(260, 740 - ordered.length * 24)));
    const baseH = Math.round(Math.min(height * 0.54, baseW * 1.15));
    const added = ordered.map((src, i) => {
      const spreadX = (rng() - 0.5) * Math.max(180, 1080 - baseW - 140);
      const spreadY = (rng() - 0.5) * Math.max(160, height - baseH - 160);
      const angle = Math.round((rng() - 0.5) * 20);
      return {
        ...baseStyle,
        id: makeId(),
        src,
        x: Math.round(clamp(slideLeft + 540 + spreadX, slideLeft + baseW / 2 + 24, slideLeft + 1080 - baseW / 2 - 24)),
        y: Math.round(clamp(height / 2 + spreadY, baseH / 2 + 24, height - baseH / 2 - 24)),
        w: baseW,
        h: baseH,
        angle,
        page: independent ? slideIndex : undefined,
      };
    });
    return { layers: added, count: Math.max(count, slideIndex + 1), slidesUsed: 1 };
  }

  const size = clamp(Math.round(Number(perSlide) || 4), 1, 12);
  const startSlide = clamp(slideIndex, 0, MAX_SLIDES - 1);
  const maxAvailableSlides = Math.max(1, MAX_SLIDES - startSlide);
  const capped = ordered.slice(0, maxAvailableSlides * size);
  const slidesUsed = clamp(Math.ceil(capped.length / size), 1, maxAvailableSlides);
  const nextCount = clamp(Math.max(count, startSlide + slidesUsed), 1, MAX_SLIDES);

  const added = [];
  for (let s = 0; s < slidesUsed; s++) {
    const targetSlide = startSlide + s;
    const chunk = capped.slice(s * size, (s + 1) * size);
    const slots = buildFixedGridSlots(chunk.length, targetSlide * 1080, height);
    chunk.forEach((src, idx) => {
      added.push({
        ...baseStyle,
        id: makeId(),
        src,
        x: slots[idx].x,
        y: slots[idx].y,
        w: slots[idx].w,
        h: slots[idx].h,
        angle: 0,
        page: independent ? targetSlide : undefined,
      });
    });
  }

  return { layers: added, count: nextCount, slidesUsed };
}
