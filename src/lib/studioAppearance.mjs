/**
 * Shared appearance schema, colour/paint/gradient engine, stroke/border primitives,
 * freehand vector stroke rendering, overlay/texture normalization, and v1->v2 migration.
 *
 * Pure Node-testable module: never touches DOM/window directly except when called
 * with a CanvasRenderingContext2D or explicit storage adapter.
 *
 * Rendering parity checklist (every customisation must flow through renderSlide):
 * - Studio preview (StudioStage / StudioPreview)
 * - renderSlide(canvas, project, index, width, signal)
 * - exportSlides (PNG, JPEG, WebP, 1x/2x/custom, transparent, ZIP)
 * - copySlideToClipboard
 * - exportPrintSheet / PDF print
 * - exportCarouselVideo
 * - pin-to-wall
 * - DraftsPanel / TemplateBrowser thumbnail previews
 */

export const SCHEMA_VERSION = 2;

export const RENDER_PARITY_SURFACES = [
  "studio-preview",
  "renderSlide",
  "exportSlides",
  "copySlideToClipboard",
  "exportPrintSheet",
  "exportCarouselVideo",
  "pinToWall",
  "thumbnailPreviews",
];

export const MIN_CANVAS_HEIGHT = 360;
export const MAX_CANVAS_HEIGHT = 2880;

export const DEFAULT_SHADOW = Object.freeze({
  enabled: false,
  color: "rgba(25,15,9,0.38)",
  blur: 21,
  x: 5,
  y: 12,
});

export const BORDER_STYLES = ["solid", "double", "dashed", "dotted", "sketch"];

export const ALL_BLEND_MODES = [
  "source-over",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
];

export const BLEND_MODE_LABELS = {
  "source-over": "Normal",
  multiply: "Multiply",
  screen: "Screen",
  overlay: "Overlay",
  darken: "Darken",
  lighten: "Lighten",
  "color-dodge": "Color dodge",
  "color-burn": "Color burn",
  "hard-light": "Hard light",
  "soft-light": "Soft light",
  difference: "Difference",
  exclusion: "Exclusion",
  hue: "Hue",
  saturation: "Saturation",
  color: "Color",
  luminosity: "Luminosity",
};

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const MAX_GRADIENT_CACHE = 128;
const gradientCache = new Map();

function byteHex(n) {
  return clampNum(Math.round(n), 0, 255).toString(16).padStart(2, "0");
}

function splitTopLevelCommas(str) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/**
 * Parse a CSS colour string into { r, g, b, a } with r,g,b in [0..255] and a in [0..1].
 * Supports #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl(), hsla(), transparent.
 */
export function parseColor(input) {
  if (!input || typeof input !== "string") return null;
  const s = input.trim().toLowerCase();
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };

  let m = /^#([a-f0-9]{3,8})$/i.exec(s);
  if (m) {
    const h = m[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    if (h.length === 4) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: Math.round((parseInt(h[3] + h[3], 16) / 255) * 1000) / 1000,
      };
    }
    if (h.length === 6) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: 1,
      };
    }
    if (h.length === 8) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: Math.round((parseInt(h.slice(6, 8), 16) / 255) * 1000) / 1000,
      };
    }
    return null;
  }

  m = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+%?))?\s*\)$/.exec(s);
  if (!m) {
    m = /^rgba?\(\s*([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)$/.exec(s);
  }
  if (m) {
    const aRaw = m[4];
    const a = aRaw == null ? 1 : aRaw.endsWith("%") ? parseFloat(aRaw) / 100 : parseFloat(aRaw);
    return {
      r: clampNum(Math.round(parseFloat(m[1])), 0, 255),
      g: clampNum(Math.round(parseFloat(m[2])), 0, 255),
      b: clampNum(Math.round(parseFloat(m[3])), 0, 255),
      a: clampNum(Number.isFinite(a) ? Math.round(a * 1000) / 1000 : 1, 0, 1),
    };
  }

  m = /^hsla?\(\s*([-0-9.]+)(?:deg)?\s*[,\s]\s*([0-9.]+)%\s*[,\s]\s*([0-9.]+)%(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/.exec(s);
  if (m) {
    const h = ((parseFloat(m[1]) % 360) + 360) % 360;
    const sat = clampNum(parseFloat(m[2]), 0, 100);
    const l = clampNum(parseFloat(m[3]), 0, 100);
    const aRaw = m[4];
    const a = aRaw == null ? 1 : aRaw.endsWith("%") ? parseFloat(aRaw) / 100 : parseFloat(aRaw);
    const { r, g, b } = hslToRgb(h, sat, l);
    return { r, g, b, a: clampNum(Number.isFinite(a) ? Math.round(a * 1000) / 1000 : 1, 0, 1) };
  }

  return null;
}

export function hslToRgb(h, s, l) {
  const sn = clampNum(s, 0, 100) / 100;
  const ln = clampNum(l, 0, 100) / 100;
  const hn = ((h % 360) + 360) % 360;
  const k = (n) => (n + hn / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => Math.round(255 * (ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return { r: f(0), g: f(8), b: f(4) };
}

export function rgbToHsl(r, g, b) {
  const rn = clampNum(r, 0, 255) / 255;
  const gn = clampNum(g, 0, 255) / 255;
  const bn = clampNum(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h =
      max === rn
        ? ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
        : max === gn
          ? ((bn - rn) / d + 2) / 6
          : ((rn - gn) / d + 4) / 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

export function colorToHex(input, includeAlpha = true) {
  const rgba = typeof input === "string" ? parseColor(input) : input;
  if (!rgba) return null;
  const base = `#${byteHex(rgba.r)}${byteHex(rgba.g)}${byteHex(rgba.b)}`;
  const a = clampNum(rgba.a ?? 1, 0, 1);
  if (!includeAlpha || a >= 0.999) return base;
  return base + byteHex(a * 255);
}

export function colorToHex6(input, fallback = "#f6ead6") {
  return colorToHex(input, false) || fallback;
}

export function colorToRgbaString(input) {
  const rgba = typeof input === "string" ? parseColor(input) : input;
  if (!rgba) return null;
  const a = clampNum(Math.round((rgba.a ?? 1) * 1000) / 1000, 0, 1);
  if (a >= 0.999) return colorToHex(rgba, false);
  return `rgba(${Math.round(rgba.r)}, ${Math.round(rgba.g)}, ${Math.round(rgba.b)}, ${a})`;
}

export function normalizeColor(input, fallback = "#f6ead6", allowAlpha = true) {
  const rgba = parseColor(input);
  if (!rgba) return fallback;
  if (!allowAlpha || (rgba.a ?? 1) >= 0.999) return colorToHex(rgba, false);
  return colorToHex(rgba, true);
}

export function colorAlpha(input) {
  const rgba = parseColor(input);
  return rgba ? rgba.a : 1;
}

/**
 * Strip alpha by compositing onto a matte colour (default warm paper).
 */
export function flattenColor(rgba, matte = { r: 246, g: 234, b: 214 }) {
  const a = clampNum(rgba?.a ?? 1, 0, 1);
  return {
    r: Math.round(rgba.r * a + matte.r * (1 - a)),
    g: Math.round(rgba.g * a + matte.g * (1 - a)),
    b: Math.round(rgba.b * a + matte.b * (1 - a)),
    a: 1,
  };
}

/**
 * Parse a gradient descriptor object or CSS gradient string (linear/radial/conic).
 * Returns normalized descriptor:
 * { type: "linear"|"radial"|"conic", angle: number, cx: 0..1, cy: 0..1, stops: [{ color, pos: 0..1 }] }
 */
export function parseGradient(input) {
  if (!input) return null;
  if (typeof input === "object" && input.type && Array.isArray(input.stops)) {
    const type = ["linear", "radial", "conic"].includes(input.type) ? input.type : "linear";
    const stops = input.stops
      .map((s) => {
        const col = typeof s?.color === "string" ? s.color.trim() : "";
        if (!parseColor(col)) return null;
        return {
          color: normalizeColor(col, "#000000", true),
          pos: clampNum(Number.isFinite(Number(s.pos)) ? Number(s.pos) : 0, 0, 1),
        };
      })
      .filter(Boolean);
    if (!stops.length) return null;
    stops.sort((a, b) => a.pos - b.pos);
    return {
      type,
      angle: Number.isFinite(Number(input.angle)) ? Number(input.angle) : 180,
      cx: clampNum(Number.isFinite(Number(input.cx)) ? Number(input.cx) : 0.5, 0, 1),
      cy: clampNum(Number.isFinite(Number(input.cy)) ? Number(input.cy) : 0.5, 0, 1),
      stops,
    };
  }
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (gradientCache.has(trimmed)) return gradientCache.get(trimmed);

  const match = /^(linear|radial|conic)-gradient\(([\s\S]+)\)$/i.exec(trimmed);
  if (!match) return null;
  const type = match[1].toLowerCase();
  const parts = splitTopLevelCommas(match[2]);
  if (!parts.length) return null;

  let angle = 180;
  let cx = 0.5;
  let cy = 0.5;
  const first = parts[0].toLowerCase();

  if (type === "linear") {
    if (/^-?[0-9.]+deg$/.test(first)) {
      angle = parseFloat(parts.shift()) || 0;
    } else if (/^to\s+/.test(first)) {
      const dir = parts.shift().toLowerCase();
      if (dir.includes("right") && dir.includes("bottom")) angle = 135;
      else if (dir.includes("left") && dir.includes("bottom")) angle = 225;
      else if (dir.includes("right") && dir.includes("top")) angle = 45;
      else if (dir.includes("left") && dir.includes("top")) angle = 315;
      else if (dir.includes("right")) angle = 90;
      else if (dir.includes("left")) angle = 270;
      else if (dir.includes("top")) angle = 0;
      else angle = 180;
    }
  } else if (type === "radial") {
    if (first.includes("at ") || first.startsWith("circle") || first.startsWith("ellipse")) {
      const header = parts.shift();
      const atMatch = /at\s+([0-9.]+)%\s+([0-9.]+)%/i.exec(header);
      if (atMatch) {
        cx = clampNum(parseFloat(atMatch[1]) / 100, 0, 1);
        cy = clampNum(parseFloat(atMatch[2]) / 100, 0, 1);
      }
    }
  } else if (type === "conic") {
    if (first.startsWith("from ") || first.includes("at ")) {
      const header = parts.shift();
      const fromMatch = /from\s+(-?[0-9.]+)deg/i.exec(header);
      if (fromMatch) angle = parseFloat(fromMatch[1]) || 0;
      const atMatch = /at\s+([0-9.]+)%\s+([0-9.]+)%/i.exec(header);
      if (atMatch) {
        cx = clampNum(parseFloat(atMatch[1]) / 100, 0, 1);
        cy = clampNum(parseFloat(atMatch[2]) / 100, 0, 1);
      }
    }
  }

  const rawStops = parts.map((part) => {
    const posMatch = /^(.*?)\s+(-?[0-9.]+)%?\s*$/.exec(part);
    if (posMatch && parseColor(posMatch[1])) {
      return {
        color: normalizeColor(posMatch[1], "#000000", true),
        pos: clampNum(parseFloat(posMatch[2]) / (part.trim().endsWith("%") ? 100 : 1), 0, 1),
      };
    }
    if (parseColor(part)) {
      return { color: normalizeColor(part, "#000000", true), pos: null };
    }
    return null;
  }).filter(Boolean);

  if (!rawStops.length) return null;
  const stops = rawStops.map((st, i) => ({
    color: st.color,
    pos: st.pos != null ? st.pos : rawStops.length === 1 ? 0 : i / (rawStops.length - 1),
  }));
  stops.sort((a, b) => a.pos - b.pos);

  const result = { type, angle, cx, cy, stops };
  if (gradientCache.size >= MAX_GRADIENT_CACHE) {
    gradientCache.delete(gradientCache.keys().next().value);
  }
  gradientCache.set(trimmed, result);
  return result;
}

export function isGradientPaint(paint) {
  if (!paint) return false;
  if (typeof paint === "object") return Boolean(paint.type && Array.isArray(paint.stops));
  return typeof paint === "string" && /^(linear|radial|conic)-gradient\(/i.test(paint.trim());
}

/**
 * Serialize a gradient descriptor back to CSS string.
 */
export function gradientToCss(input) {
  const grad = parseGradient(input);
  if (!grad) return typeof input === "string" ? input : "#f6ead6";
  const stopsStr = grad.stops
    .map((st) => `${colorToRgbaString(st.color) || st.color} ${Math.round(st.pos * 100)}%`)
    .join(", ");
  if (grad.type === "radial") {
    return `radial-gradient(circle at ${Math.round(grad.cx * 100)}% ${Math.round(grad.cy * 100)}%, ${stopsStr})`;
  }
  if (grad.type === "conic") {
    return `conic-gradient(from ${Math.round(grad.angle)}deg at ${Math.round(grad.cx * 100)}% ${Math.round(grad.cy * 100)}%, ${stopsStr})`;
  }
  return `linear-gradient(${Math.round(grad.angle)}deg, ${stopsStr})`;
}

/**
 * Return CSS string for any paint (solid colour or gradient).
 */
export function paintToCss(paint, fallback = "#f6ead6") {
  if (!paint) return fallback;
  if (typeof paint === "string") {
    if (isGradientPaint(paint)) return gradientToCss(paint);
    return colorToRgbaString(paint) || paint;
  }
  if (isGradientPaint(paint)) return gradientToCss(paint);
  return fallback;
}

/**
 * Return representative solid colour (useful for pickers that require a hex fallback).
 */
export function paintPrimaryColor(paint, fallback = "#f6ead6") {
  const grad = parseGradient(paint);
  if (grad?.stops?.length) return grad.stops[0].color;
  if (typeof paint === "string" && parseColor(paint)) return normalizeColor(paint, fallback, true);
  return fallback;
}

/**
 * Extract all RGB stops of a paint (1 for solid, N for gradient).
 */
export function paintColors(paint) {
  const grad = parseGradient(paint);
  if (grad) return grad.stops.map((s) => parseColor(s.color)).filter(Boolean);
  const col = parseColor(paint);
  return col ? [col] : [];
}

/**
 * Estimate perceptual luminance (0..255) for any paint, respecting alpha & gradients.
 */
export function estimatePaintLuminance(paint, matte = { r: 246, g: 234, b: 214 }) {
  const cols = paintColors(paint);
  if (!cols.length) return 128;
  const sum = cols.reduce((acc, c) => {
    const flat = c.a < 0.999 ? flattenColor(c, matte) : c;
    return acc + (0.299 * flat.r + 0.587 * flat.g + 0.114 * flat.b);
  }, 0);
  return sum / cols.length;
}

/**
 * Create a CanvasGradient or colour string for filling/stroking a rectangle [x, y, w, h].
 */
export function buildCanvasPaint(g, paint, x = 0, y = 0, w = 100, h = 100, fallback = "#f6ead6") {
  const grad = parseGradient(paint);
  if (!grad) {
    if (typeof paint === "string" && parseColor(paint)) return colorToRgbaString(paint);
    return fallback;
  }
  const cx = x + w * grad.cx;
  const cy = y + h * grad.cy;
  let cg;
  if (grad.type === "radial") {
    const radius = Math.max(1, Math.hypot(w, h) * 0.55);
    cg = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
  } else if (grad.type === "conic" && typeof g.createConicGradient === "function") {
    cg = g.createConicGradient(((grad.angle - 90) * Math.PI) / 180, cx, cy);
  } else {
    const rad = ((grad.angle - 90) * Math.PI) / 180;
    const len = Math.abs(w * Math.cos(rad)) / 2 + Math.abs(h * Math.sin(rad)) / 2;
    const midX = x + w / 2;
    const midY = y + h / 2;
    cg = g.createLinearGradient(
      midX - Math.cos(rad) * len,
      midY - Math.sin(rad) * len,
      midX + Math.cos(rad) * len,
      midY + Math.sin(rad) * len,
    );
  }
  for (const st of grad.stops) {
    try {
      cg.addColorStop(clampNum(st.pos, 0, 1), colorToRgbaString(st.color) || st.color);
    } catch {
      cg.addColorStop(clampNum(st.pos, 0, 1), fallback);
    }
  }
  return cg;
}

/**
 * Shared paint filler for any rectangular region.
 */
export function paintRect(g, paint, x, y, w, h, fallback = "#f6ead6") {
  g.fillStyle = buildCanvasPaint(g, paint, x, y, w, h, fallback);
  g.fillRect(x, y, w, h);
}

/**
 * Normalize legacy shadow boolean and extended shadow fields into one descriptor.
 */
export function resolveShadow(layer) {
  const legacyEnabled = Boolean(layer?.shadow);
  const explicitEnabled = layer?.shadowEnabled;
  const enabled = explicitEnabled !== undefined ? Boolean(explicitEnabled) : legacyEnabled;
  return {
    enabled,
    color: typeof layer?.shadowColor === "string" && parseColor(layer.shadowColor)
      ? layer.shadowColor
      : DEFAULT_SHADOW.color,
    blur: Number.isFinite(Number(layer?.shadowBlur)) ? clampNum(Number(layer.shadowBlur), 0, 120) : DEFAULT_SHADOW.blur,
    x: Number.isFinite(Number(layer?.shadowX)) ? clampNum(Number(layer.shadowX), -120, 120) : DEFAULT_SHADOW.x,
    y: Number.isFinite(Number(layer?.shadowY)) ? clampNum(Number(layer.shadowY), -120, 120) : DEFAULT_SHADOW.y,
  };
}

/**
 * Normalize per-corner radii descriptor: accepts single number OR { tl, tr, br, bl }.
 */
export function normalizeCornerRadii(layerOrRadius, w = 100, h = 100) {
  const cap = Math.max(0, Math.min(w, h) / 2);
  if (layerOrRadius && typeof layerOrRadius === "object") {
    const base = Number(layerOrRadius.radius) || 0;
    const rc = layerOrRadius.radii || layerOrRadius;
    const tl = clampNum(Number.isFinite(Number(rc.tl)) ? Number(rc.tl) : base, 0, cap);
    const tr = clampNum(Number.isFinite(Number(rc.tr)) ? Number(rc.tr) : base, 0, cap);
    const br = clampNum(Number.isFinite(Number(rc.br)) ? Number(rc.br) : base, 0, cap);
    const bl = clampNum(Number.isFinite(Number(rc.bl)) ? Number(rc.bl) : base, 0, cap);
    return { tl, tr, br, bl };
  }
  const r = clampNum(Number(layerOrRadius) || 0, 0, cap);
  return { tl: r, tr: r, br: r, bl: r };
}

/**
 * Trace a rectangle with uniform or independent per-corner radii.
 */
export function roundedRectPathMulti(g, x, y, w, h, radii) {
  const { tl, tr, br, bl } = typeof radii === "object" && radii !== null
    ? normalizeCornerRadii(radii, w, h)
    : normalizeCornerRadii(radii || 0, w, h);
  g.beginPath();
  g.moveTo(x + tl, y);
  g.lineTo(x + w - tr, y);
  g.arcTo(x + w, y, x + w, y + tr, tr);
  g.lineTo(x + w, y + h - br);
  g.arcTo(x + w, y + h, x + w - br, y + h, br);
  g.lineTo(x + bl, y + h);
  g.arcTo(x, y + h, x, y + h - bl, bl);
  g.lineTo(x, y + tl);
  g.arcTo(x, y, x + tl, y, tl);
  g.closePath();
}

/**
 * Normalize a generic stroke/border config.
 */
export function normalizeBorder(border) {
  if (!border || typeof border !== "object") {
    return { enabled: false, color: "#1c1824", width: 4, style: "solid", radius: 0, inset: 0 };
  }
  return {
    enabled: Boolean(border.enabled),
    color: border.color || "#1c1824",
    width: clampNum(Number(border.width) || 4, 0, 80),
    style: BORDER_STYLES.includes(border.style) ? border.style : "solid",
    radius: Math.max(0, Number(border.radius) || 0),
    inset: clampNum(Number(border.inset) || 0, -40, 120),
    dash: Number.isFinite(Number(border.dash)) ? Math.max(1, Number(border.dash)) : null,
    gap: Number.isFinite(Number(border.gap)) ? Math.max(1, Number(border.gap)) : null,
  };
}

/**
 * Paint a generic border/stroke around the currently-centered rect (-w/2, -h/2, w, h).
 * Supports solid, double, dashed, dotted, and sketch styles + solid/gradient paint + per-corner radii.
 */
export function paintBorder(g, border, w, h, radiiOverride = null) {
  const b = normalizeBorder(border);
  if (!b.enabled || b.width <= 0) return;
  const inset = b.inset || 0;
  const bw = Math.max(2, w - inset * 2);
  const bh = Math.max(2, h - inset * 2);
  const x = -bw / 2;
  const y = -bh / 2;
  const radii = radiiOverride != null
    ? normalizeCornerRadii(radiiOverride, bw, bh)
    : normalizeCornerRadii(b.radius, bw, bh);

  g.save();
  g.strokeStyle = buildCanvasPaint(g, b.color, x, y, bw, bh, "#1c1824");
  g.lineWidth = b.width;
  g.lineJoin = b.style === "dotted" ? "round" : "miter";
  g.lineCap = b.style === "dotted" ? "round" : "butt";

  if (b.style === "dashed") {
    g.setLineDash([b.dash ?? Math.max(6, b.width * 3), b.gap ?? Math.max(4, b.width * 1.8)]);
    roundedRectPathMulti(g, x, y, bw, bh, radii);
    g.stroke();
  } else if (b.style === "dotted") {
    g.setLineDash([Math.max(0.5, b.width * 0.15), b.gap ?? Math.max(4, b.width * 2.1)]);
    roundedRectPathMulti(g, x, y, bw, bh, radii);
    g.stroke();
  } else if (b.style === "double") {
    const outerW = Math.max(1, b.width * 0.42);
    const gap = Math.max(2, b.width * 0.52);
    g.lineWidth = outerW;
    roundedRectPathMulti(g, x, y, bw, bh, radii);
    g.stroke();
    const iw = Math.max(2, bw - gap * 2);
    const ih = Math.max(2, bh - gap * 2);
    roundedRectPathMulti(g, -iw / 2, -ih / 2, iw, ih, {
      tl: Math.max(0, radii.tl - gap),
      tr: Math.max(0, radii.tr - gap),
      br: Math.max(0, radii.br - gap),
      bl: Math.max(0, radii.bl - gap),
    });
    g.stroke();
  } else if (b.style === "sketch") {
    let seed = Math.round(w * 7 + h * 13 + b.width * 3) || 42;
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const jitter = Math.max(1.5, Math.min(7, b.width * 0.48));
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let pass = 0; pass < 2; pass++) {
      g.lineWidth = pass === 0 ? b.width * 0.72 : b.width * 0.44;
      g.globalAlpha *= pass === 0 ? 0.92 : 0.65;
      const corners = [
        [x + radii.tl, y],
        [x + bw - radii.tr, y],
        [x + bw, y + bh - radii.br],
        [x + radii.bl, y + bh],
      ];
      g.beginPath();
      corners.forEach(([ax, ay], i) => {
        const [bx, by] = corners[(i + 1) % 4];
        const segs = Math.max(4, Math.ceil(Math.hypot(bx - ax, by - ay) / 28));
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const px = ax + (bx - ax) * t + (rnd() - 0.5) * jitter;
          const py = ay + (by - ay) * t + (rnd() - 0.5) * jitter;
          if (i === 0 && s === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
      });
      g.closePath();
      g.stroke();
    }
  } else {
    roundedRectPathMulti(g, x, y, bw, bh, radii);
    g.stroke();
  }
  g.restore();
}

/**
 * Clamp & sanitize a freehand stroke point list (normalized [0..1] coords in layer space).
 */
export function sanitizeStroke(stroke, maxPoints = 600) {
  if (!stroke || !Array.isArray(stroke.points) || !stroke.points.length) return null;
  const pts = stroke.points
    .slice(0, maxPoints)
    .map((p) => {
      if (Array.isArray(p)) return [clampNum(Number(p[0]) || 0, -0.2, 1.2), clampNum(Number(p[1]) || 0, -0.2, 1.2), p[2] != null ? clampNum(Number(p[2]), 0.1, 1.5) : 1];
      if (p && typeof p === "object") return [clampNum(Number(p.x) || 0, -0.2, 1.2), clampNum(Number(p.y) || 0, -0.2, 1.2), p.p != null ? clampNum(Number(p.p), 0.1, 1.5) : 1];
      return null;
    })
    .filter(Boolean);
  if (!pts.length) return null;
  return {
    tool: ["pen", "eraser", "line", "rect", "circle", "arrow", "triangle", "diamond", "star"].includes(stroke.tool) ? stroke.tool : "pen",
    color: typeof stroke.color === "string" && parseColor(stroke.color) ? stroke.color : "#f68449",
    width: clampNum(Number(stroke.width) || 0.025, 0.002, 0.25),
    opacity: clampNum(Number(stroke.opacity ?? 1), 0.05, 1),
    hardness: clampNum(Number(stroke.hardness ?? 1), 0.1, 1),
    fill: Boolean(stroke.fill),
    points: pts,
  };
}

/**
 * Paint normalized vector strokes onto a canvas context in the local rect (-w/2, -h/2, w, h).
 * Uses an isolated offscreen buffer so eraser strokes remove only drawn ink without punching
 * through the photo/layer underneath.
 */
export function paintDrawStrokes(g, strokes, w, h, options = {}) {
  if (!Array.isArray(strokes) || !strokes.length || w <= 0 || h <= 0) return;
  const { scope = "full", border = 0, extra = 0, createCanvas } = options;
  const makeCanvas = createCanvas || (typeof document !== "undefined" ? (cw, ch) => {
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    return c;
  } : null);

  const dpr = Math.min(2, Math.max(1, options.dpr || 1));
  const bw = Math.max(1, Math.min(2400, Math.round(w * dpr)));
  const bh = Math.max(1, Math.min(2400, Math.round(h * dpr)));
  const buf = makeCanvas ? makeCanvas(bw, bh) : null;
  const ctx = buf ? buf.getContext("2d") : g;
  if (!ctx) return;

  const scaleX = buf ? bw / w : 1;
  const scaleY = buf ? bh / h : 1;
  const unit = Math.min(w, h);

  ctx.save();
  if (buf) ctx.scale(scaleX, scaleY);
  else ctx.translate(-w / 2, -h / 2);

  for (const raw of strokes) {
    const s = sanitizeStroke(raw);
    if (!s || !s.points.length) continue;
    ctx.save();
    ctx.globalAlpha = s.tool === "eraser" ? 1 : s.opacity;
    ctx.globalCompositeOperation = s.tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = colorToRgbaString(s.color) || s.color;
    ctx.fillStyle = colorToRgbaString(s.color) || s.color;
    ctx.lineWidth = Math.max(1, s.width * unit);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (s.hardness < 0.99 && s.tool !== "eraser") {
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = (1 - s.hardness) * ctx.lineWidth * 1.4;
    }

    const p0 = s.points[0];
    const pN = s.points[s.points.length - 1];
    const x0 = p0[0] * w;
    const y0 = p0[1] * h;
    const x1 = pN[0] * w;
    const y1 = pN[1] * h;

    ctx.beginPath();
    if (s.tool === "line") {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (s.tool === "arrow") {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const head = Math.max(8, ctx.lineWidth * 3.2);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(ang - 0.5), y1 - head * Math.sin(ang - 0.5));
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - head * Math.cos(ang + 0.5), y1 - head * Math.sin(ang + 0.5));
      ctx.stroke();
    } else if (s.tool === "rect") {
      const rx = Math.min(x0, x1);
      const ry = Math.min(y0, y1);
      const rw = Math.abs(x1 - x0);
      const rh = Math.abs(y1 - y0);
      if (s.fill) ctx.fillRect(rx, ry, rw, rh);
      else ctx.strokeRect(rx, ry, rw, rh);
    } else if (s.tool === "circle") {
      ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      if (s.fill) ctx.fill();
      else ctx.stroke();
    } else if (s.tool === "triangle") {
      ctx.moveTo((x0 + x1) / 2, Math.min(y0, y1));
      ctx.lineTo(Math.max(x0, x1), Math.max(y0, y1));
      ctx.lineTo(Math.min(x0, x1), Math.max(y0, y1));
      ctx.closePath();
      if (s.fill) ctx.fill();
      else ctx.stroke();
    } else if (s.tool === "diamond") {
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      ctx.moveTo(mx, Math.min(y0, y1));
      ctx.lineTo(Math.max(x0, x1), my);
      ctx.lineTo(mx, Math.max(y0, y1));
      ctx.lineTo(Math.min(x0, x1), my);
      ctx.closePath();
      if (s.fill) ctx.fill();
      else ctx.stroke();
    } else if (s.tool === "star") {
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      const rx = Math.abs(x1 - x0) / 2;
      const ry = Math.abs(y1 - y0) / 2;
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
        const r = i % 2 ? 0.45 : 1;
        const px = mx + Math.cos(a) * rx * r;
        const py = my + Math.sin(a) * ry * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (s.fill) ctx.fill();
      else ctx.stroke();
    } else if (s.points.length === 1) {
      ctx.arc(x0, y0, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(x0, y0);
      for (let i = 1; i < s.points.length - 1; i++) {
        const mx = ((s.points[i][0] + s.points[i + 1][0]) / 2) * w;
        const my = ((s.points[i][1] + s.points[i + 1][1]) / 2) * h;
        ctx.quadraticCurveTo(s.points[i][0] * w, s.points[i][1] * h, mx, my);
      }
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // If restricted to frame ring, punch out the inner viewport.
  if (scope === "frame" && border > 0 && buf) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
    ctx.fillRect(border, border, Math.max(0, w - border * 2), Math.max(0, h - border * 2 - extra));
    ctx.globalCompositeOperation = "source-over";
  }

  ctx.restore();
  if (buf) g.drawImage(buf, -w / 2, -h / 2, w, h);
}

/**
 * Normalize overlay config objects while staying 100% compatible with legacy booleans.
 */
export function normalizeOverlays(overlays) {
  const src = overlays && typeof overlays === "object" ? overlays : {};
  const leakRaw = src.leak;
  const dustRaw = src.dust;
  const halfRaw = src.halftone;
  return {
    leak: typeof leakRaw === "object" && leakRaw !== null
      ? {
          enabled: leakRaw.enabled !== false,
          colorA: leakRaw.colorA || "rgba(255, 118, 55, 0.36)",
          colorB: leakRaw.colorB || "rgba(255, 185, 92, 0.28)",
          intensity: clampNum(Number(leakRaw.intensity ?? 100), 0, 200),
          position: clampNum(Number(leakRaw.position ?? 72), 0, 100),
          scale: clampNum(Number(leakRaw.scale ?? 100), 30, 200),
          blend: ALL_BLEND_MODES.includes(leakRaw.blend) ? leakRaw.blend : "screen",
        }
      : {
          enabled: Boolean(leakRaw),
          colorA: "rgba(255, 118, 55, 0.36)",
          colorB: "rgba(255, 185, 92, 0.28)",
          intensity: 100,
          position: 72,
          scale: 100,
          blend: "screen",
        },
    dust: typeof dustRaw === "object" && dustRaw !== null
      ? {
          enabled: dustRaw.enabled !== false,
          color: dustRaw.color || "#fff8e8",
          density: clampNum(Number(dustRaw.density ?? 42), 5, 200),
          opacity: clampNum(Number(dustRaw.opacity ?? 42), 0, 100),
        }
      : {
          enabled: Boolean(dustRaw),
          color: "#fff8e8",
          density: 42,
          opacity: 42,
        },
    halftone: typeof halfRaw === "object" && halfRaw !== null
      ? {
          enabled: halfRaw.enabled !== false,
          color: halfRaw.color || "#17141f",
          size: clampNum(Number(halfRaw.size ?? 18), 6, 60),
          angle: Number.isFinite(Number(halfRaw.angle)) ? Number(halfRaw.angle) : 0,
          opacity: clampNum(Number(halfRaw.opacity ?? 9), 1, 80),
        }
      : {
          enabled: Boolean(halfRaw),
          color: "#17141f",
          size: 18,
          angle: 0,
          opacity: 9,
        },
  };
}

/**
 * Normalize texture config while preserving legacy project.texture & project.strength.
 */
export function normalizeTextureConfig(project) {
  const raw = project?.textureConfig && typeof project.textureConfig === "object"
    ? project.textureConfig
    : {};
  const kind = raw.kind || project?.texture || "Plain";
  return {
    kind,
    strength: clampNum(Number(raw.strength ?? project?.strength ?? 55), 0, 100),
    color: raw.color || null,
    secondaryColor: raw.secondaryColor || null,
    scale: clampNum(Number(raw.scale ?? 100), 25, 300),
    spacing: clampNum(Number(raw.spacing ?? 54), 16, 160),
    rotation: Number.isFinite(Number(raw.rotation)) ? Number(raw.rotation) : 0,
    blend: ALL_BLEND_MODES.includes(raw.blend) ? raw.blend : "source-over",
    customSrc: typeof raw.customSrc === "string" ? raw.customSrc : null,
  };
}

/**
 * Non-destructively migrate any layer from v1 to the extended appearance schema.
 * Always preserves unknown fields, geometry, ids, and legacy fields.
 */
export function migrateLayer(layer) {
  if (!layer || typeof layer !== "object") return layer;
  return {
    ...layer,
    opacity: layer.opacity ?? 100,
    blend: layer.blend || "source-over",
    shadow: Boolean(layer.shadow),
  };
}

/**
 * Non-destructively migrate a project from legacy/v1 to SCHEMA_VERSION (v2).
 * Unknown fields are always preserved.
 */
export function migrateProject(raw) {
  if (!raw || typeof raw !== "object") return raw;
  const height = clampNum(
    Math.round(Number(raw.height) || 1080),
    MIN_CANVAS_HEIGHT,
    MAX_CANVAS_HEIGHT,
  );
  return {
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    bg: typeof raw.bg === "string" && raw.bg.trim() ? raw.bg : "#f6ead6",
    height,
    texture: raw.texture || "Plain",
    strength: raw.strength ?? 55,
    layers: Array.isArray(raw.layers) ? raw.layers.map(migrateLayer) : [],
    customFonts: Array.isArray(raw.customFonts) ? raw.customFonts : raw.customFonts,
  };
}

/**
 * Personal library storage helper (gradients, borders, textures, palettes, templates).
 */
export function loadLocalLibrary(key, max = 30, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, max) : [];
  } catch {
    return [];
  }
}

export function saveLocalLibrary(key, list, max = 30, storage = globalThis.localStorage) {
  const trimmed = Array.isArray(list) ? list.slice(0, max) : [];
  try {
    storage?.setItem(key, JSON.stringify(trimmed));
    return { ok: true, items: trimmed };
  } catch {
    return { ok: false, error: "Storage limit reached.", items: trimmed };
  }
}

export const LIBRARY_KEYS = {
  gradients: "poster:studio:gradients",
  borders: "poster:studio:borders",
  textures: "poster:studio:textures",
  palettes: "poster:studio:palettes",
  templates: "poster:studio:custom-templates",
};
