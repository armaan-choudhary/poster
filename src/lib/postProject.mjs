import {
  MIN_CANVAS_HEIGHT,
  MAX_CANVAS_HEIGHT,
  estimatePaintLuminance,
} from "./studioAppearance.mjs";

export const ratios = { "9:16": 1920, "4:5": 1350, "3:4": 1440, "1:1": 1080, "4:3": 810 };
export const MAX_SLIDES = 20;
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const pageOf = (x, count) => clamp(Math.floor(x / 1080), 0, count - 1);

export function clampCanvasHeight(height) {
  const n = Math.round(Number(height) || 1080);
  return clamp(n, MIN_CANVAS_HEIGHT, MAX_CANVAS_HEIGHT);
}

export function isDarkColor(color) {
  if (!color || (typeof color !== "string" && typeof color !== "object")) return true;
  if (typeof color === "string") {
    const trimmed = color.trim();
    if (!trimmed) return true;
    const hex = /^#?([a-f0-9]{6})$/i.exec(trimmed);
    if (hex) {
      const n = parseInt(hex[1], 16);
      const lum =
        0.299 * ((n >> 16) & 255) +
        0.587 * ((n >> 8) & 255) +
        0.114 * (n & 255);
      return lum < 145;
    }
  }
  const lum = estimatePaintLuminance(color);
  return lum < 145;
}

export function contrastInk(bg) {
  return isDarkColor(bg) ? "#faf3df" : "#1c1824";
}

export function slugName(name, fallback = "poster") {
  const cleaned = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export function slideBgOf(project, index = 0) {
  return project?.slideBg?.[index] || project?.bg || "#f6ead6";
}

export function resizePost(p, height) {
  const ratio = height / p.height;
  return {
    ...p,
    height,
    layers: p.layers.map((l) => ({
      ...l,
      y: l.y * ratio,
      w: (l.w * Math.min(1080, height)) / Math.min(1080, p.height),
      h: (l.h * Math.min(1080, height)) / Math.min(1080, p.height),
    })),
  };
}

export function changeMode(p, independent) {
  return {
    ...p,
    independent,
    layers: p.layers.map((l) => ({
      ...l,
      page: independent ? (l.page ?? pageOf(l.x, p.count)) : undefined,
    })),
  };
}

export function toSingleMode(p, page) {
  const target = clamp(page, 0, p.count - 1);
  const layers = p.layers
    .filter((l) => (p.independent && l.page != null ? l.page === target : pageOf(l.x, p.count) === target))
    .map((l) => ({
      ...l,
      x: l.x - target * 1080,
      page: undefined,
    }));
  const slideBg = p.slideBg?.[target] ? { 0: p.slideBg[target] } : undefined;
  return {
    ...p,
    count: 1,
    independent: false,
    bg: p.slideBg?.[target] || p.bg,
    ...(slideBg ? { slideBg } : { slideBg: undefined }),
    layers,
  };
}

export function hit(l, x, y) {
  const a = (-l.angle * Math.PI) / 180 || 0,
    dx = x - l.x,
    dy = y - l.y;
  return (
    Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= l.w / 2 &&
    Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= l.h / 2
  );
}

export function removeSlide(p, index) {
  if (p.count === 1) return p;
  const idx = clamp(index, 0, p.count - 1);
  const layers = p.layers.flatMap((l) => {
    const page = l.page ?? pageOf(l.x, p.count);
    if (page === idx) return [];
    if (page < idx) return [l];
    return [
      { ...l, x: l.x - 1080, page: p.independent ? page - 1 : undefined },
    ];
  });
  let slideBg;
  if (p.slideBg) {
    slideBg = {};
    for (const [k, v] of Object.entries(p.slideBg)) {
      const n = Number(k);
      if (n < idx) slideBg[n] = v;
      else if (n > idx) slideBg[n - 1] = v;
    }
    if (!Object.keys(slideBg).length) slideBg = undefined;
  }
  return { ...p, layers, count: p.count - 1, slideBg };
}

export function moveSlide(p, from, to) {
  const a = clamp(from, 0, p.count - 1);
  const b = clamp(to, 0, p.count - 1);
  if (a === b) return p;
  const order = Array.from({ length: p.count }, (_, i) => i);
  const [moved] = order.splice(a, 1);
  order.splice(b, 0, moved);
  const map = new Map(order.map((oldIdx, newIdx) => [oldIdx, newIdx]));
  const layers = p.layers.map((l) => {
    const oldPage = l.page ?? pageOf(l.x, p.count);
    const newPage = map.get(oldPage);
    if (newPage === oldPage) return l;
    return {
      ...l,
      x: l.x + (newPage - oldPage) * 1080,
      page: p.independent ? newPage : undefined,
    };
  });
  let slideBg;
  if (p.slideBg) {
    slideBg = {};
    for (const [k, v] of Object.entries(p.slideBg)) {
      const newPage = map.get(Number(k));
      if (newPage != null) slideBg[newPage] = v;
    }
    if (!Object.keys(slideBg).length) slideBg = undefined;
  }
  return { ...p, layers, slideBg };
}

export function insertSlide(p, at = p.count) {
  if (p.count >= MAX_SLIDES) return p;
  const idx = clamp(at, 0, p.count);
  const layers = p.layers.map((l) => {
    const page = l.page ?? pageOf(l.x, p.count);
    if (page < idx) return l;
    return {
      ...l,
      x: l.x + 1080,
      page: p.independent ? page + 1 : undefined,
    };
  });
  let slideBg;
  if (p.slideBg) {
    slideBg = {};
    for (const [k, v] of Object.entries(p.slideBg)) {
      const n = Number(k);
      slideBg[n >= idx ? n + 1 : n] = v;
    }
  }
  return { ...p, layers, count: p.count + 1, slideBg };
}

export function duplicateSlide(p, index, makeId = () => crypto.randomUUID()) {
  if (p.count >= MAX_SLIDES) return p;
  const idx = clamp(index, 0, p.count - 1);
  const shifted = insertSlide(p, idx + 1);
  const sourceLayers = p.layers.filter((l) => (l.page ?? pageOf(l.x, p.count)) === idx);
  const copies = sourceLayers.map((l) => ({
    ...l,
    id: makeId(),
    x: l.x + 1080,
    page: p.independent ? idx + 1 : undefined,
  }));
  const slideBg = p.slideBg?.[idx]
    ? { ...(shifted.slideBg || {}), [idx + 1]: p.slideBg[idx] }
    : shifted.slideBg;
  return { ...shifted, layers: [...shifted.layers, ...copies], slideBg };
}

export function safeInsets(height, useSafeZone = false) {
  if (!useSafeZone) return { top: 0, bottom: 0, left: 0, right: 0 };
  if (height === 1920) {
    return { top: 220, bottom: 300, left: 56, right: 56 };
  }
  const m = Math.round(Math.min(1080, height) * 0.045);
  return { top: m, bottom: m, left: m, right: m };
}

export function alignLayer(layer, mode, height, count = 1, margin = 48) {
  const page = layer.page ?? pageOf(layer.x, count);
  const left = page * 1080;
  const rad = ((layer.angle || 0) * Math.PI) / 180;
  const halfW = (Math.abs(Math.cos(rad)) * layer.w + Math.abs(Math.sin(rad)) * layer.h) / 2;
  const halfH = (Math.abs(Math.sin(rad)) * layer.w + Math.abs(Math.cos(rad)) * layer.h) / 2;
  const insets =
    typeof margin === "object" && margin !== null
      ? margin
      : { top: margin, bottom: margin, left: margin, right: margin };
  const xL = left + insets.left + halfW;
  const xC = left + 540;
  const xR = left + 1080 - insets.right - halfW;
  const yT = insets.top + halfH;
  const yC = (insets.top + (height - insets.bottom)) / 2;
  const yB = height - insets.bottom - halfH;
  switch (mode) {
    case "left":
      return { ...layer, x: xL };
    case "centerX":
      return { ...layer, x: xC };
    case "right":
      return { ...layer, x: xR };
    case "top":
      return { ...layer, y: yT };
    case "centerY":
      return { ...layer, y: height / 2 };
    case "bottom":
      return { ...layer, y: yB };
    case "center":
      return { ...layer, x: xC, y: yC };
    case "topLeft":
      return { ...layer, x: xL, y: yT };
    case "topRight":
      return { ...layer, x: xR, y: yT };
    case "bottomLeft":
      return { ...layer, x: xL, y: yB };
    case "bottomRight":
      return { ...layer, x: xR, y: yB };
    default:
      return layer;
  }
}

export function snapAngle(deg, step = 45, threshold = 4.5) {
  const norm = (((deg % 360) + 540) % 360) - 180;
  const nearest = Math.round(norm / step) * step;
  if (Math.abs(norm - nearest) <= threshold) {
    return { angle: nearest === -180 ? 180 : nearest, snapped: true };
  }
  return { angle: Math.round(norm), snapped: false };
}

// Keep preview invalidation and export culling identical, including the
// shadow margin and layers crossing the edges of continuous carousels.
export function slideLayers(project, index) {
  return project.layers.filter((l) =>
    !l.hidden &&
    (l.page == null || l.page === index) &&
    Math.abs(l.x - index * 1080 - 540) < 600 + Math.hypot(l.w, l.h) / 2
  );
}

export function samePreview(a, b) {
  if (a.index !== b.index || a.width !== b.width) return false;
  const p = a.project, q = b.project;
  if (p === q) return true;
  const idx = a.index ?? 0;
  if (p.bg !== q.bg || slideBgOf(p, idx) !== slideBgOf(q, idx) ||
      p.height !== q.height || p.count !== q.count ||
      p.backdrops !== q.backdrops || p.backdrop !== q.backdrop || p.backdropOpacity !== q.backdropOpacity ||
      p.independent !== q.independent || p.texture !== q.texture || p.strength !== q.strength ||
      p.textureConfig !== q.textureConfig || p.customFonts !== q.customFonts ||
      p.paletteLock !== q.paletteLock || p.transparentBg !== q.transparentBg ||
      p.threadsFront !== q.threadsFront || p.overlays !== q.overlays) return false;
  if (p.threads !== q.threads) return false;
  // A moved endpoint may change a curve crossing slides with no local layers.
  if (p.threads?.length && p.layers !== q.layers) {
    const endpoints = new Set(p.threads.flatMap(t => [t.a, t.b]));
    const old = new Map(p.layers.map(l => [l.id, l]));
    if (q.layers.some(l => endpoints.has(l.id) && old.get(l.id) !== l)) return false;
  }
  if (p.layers === q.layers) return true;
  const before = slideLayers(p, idx);
  const after = slideLayers(q, b.index ?? 0);
  return before.length === after.length && before.every((l, i) => l === after[i]);
}

export function backdropStack(p) {
  return p.backdrops ?? (p.backdrop ? [{ id: p.backdrop, opacity: p.backdropOpacity ?? 100 }] : []);
}
