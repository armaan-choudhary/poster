export const TEXT_PRESETS_STORAGE_KEY = "poster:studio:text-presets";
export const MAX_SAVED_TEXT_PRESETS = 12;

const TEXT_STYLE_KEYS = [
  "font",
  "color",
  "box",
  "boxBg",
  "boxInk",
  "boxBorder",
  "boxRadius",
  "boxPadX",
  "boxPadY",
  "outline",
  "outlineWidth",
  "outlineStyle",
  "shadow",
  "shadowEnabled",
  "shadowColor",
  "shadowBlur",
  "shadowX",
  "shadowY",
  "curve",
  "lineHeight",
  "letterSpacing",
  "align",
  "bold",
  "italic",
  "uppercase",
  "underline",
  "strikethrough",
  "border",
  "blend",
  "opacity",
];

/**
 * Capture a reusable text style from a text layer.
 * Geometry (w, h) and sample text are included only when inserting a new layer.
 */
export function captureTextStyle(layer, options = {}) {
  const { includeLayout = false, name = "" } = options;
  const style = {};
  for (const key of TEXT_STYLE_KEYS) {
    if (layer && key in layer && layer[key] !== undefined) {
      style[key] = layer[key];
    }
  }
  const result = {
    name: String(name || "").trim().slice(0, 32) || "Saved style",
    ...style,
  };
  if (includeLayout) {
    result.w = layer?.w || 740;
    result.h = layer?.h || 140;
    result.sample = (layer?.text || "Your words").slice(0, 60);
  }
  return result;
}

/**
 * Apply a text style preset to an existing text layer.
 * Always preserves target text, position, dimensions, angle, id, and page.
 */
export function applyTextStyle(target, preset) {
  if (!target || target.type !== "text" || !preset) return target;
  const patch = {};
  for (const key of TEXT_STYLE_KEYS) {
    if (key in preset && preset[key] !== undefined) {
      patch[key] = preset[key];
    }
  }
  return {
    ...target,
    ...patch,
  };
}

export function sanitizeTextPreset(entry) {
  if (!entry || typeof entry !== "object") return null;
  const name = String(entry.name || "").trim().slice(0, 32);
  if (!name) return null;
  const clean = {
    id: typeof entry.id === "string" && entry.id ? entry.id : `tp-${Math.random().toString(36).slice(2, 10)}`,
    name,
  };
  for (const key of TEXT_STYLE_KEYS) {
    if (entry[key] !== undefined) clean[key] = entry[key];
  }
  if (Number.isFinite(entry.w) && entry.w >= 40) clean.w = Math.min(2400, entry.w);
  if (Number.isFinite(entry.h) && entry.h >= 30) clean.h = Math.min(2400, entry.h);
  if (typeof entry.sample === "string") clean.sample = entry.sample.slice(0, 60);
  return clean;
}

export function loadSavedTextStyles(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(TEXT_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.map(sanitizeTextPreset).filter(Boolean).slice(0, MAX_SAVED_TEXT_PRESETS);
  } catch {
    return [];
  }
}

export function saveTextStyle(list, preset, storage = globalThis.localStorage) {
  const clean = sanitizeTextPreset(preset);
  if (!clean) return list;
  const next = [clean, ...list.filter((item) => item.id !== clean.id)].slice(
    0,
    MAX_SAVED_TEXT_PRESETS,
  );
  try {
    storage?.setItem(TEXT_PRESETS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
  return next;
}

export function deleteTextStyle(list, id, storage = globalThis.localStorage) {
  const next = list.filter((item) => item.id !== id);
  try {
    storage?.setItem(TEXT_PRESETS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors */
  }
  return next;
}

/**
 * Compute fitted width/height for a text layer around measured bounds while preserving center.
 * Accepts an injected measureFn(layer) => { w, h } | null so it is fully unit-testable.
 */
export function computeAutoFitSize(layer, measureFn) {
  if (!layer || layer.type !== "text" || typeof measureFn !== "function") return null;
  const measured = measureFn(layer);
  if (!measured || !Number.isFinite(measured.w) || !Number.isFinite(measured.h)) {
    return null;
  }
  const defaultPadX = layer.box === "solid" || layer.box === "dark" ? 44 : 18;
  const defaultPadY = layer.box === "solid" || layer.box === "dark" ? 28 : 12;
  const padX = Number.isFinite(Number(layer.boxPadX)) ? Number(layer.boxPadX) * 2 : defaultPadX;
  const padY = Number.isFinite(Number(layer.boxPadY)) ? Number(layer.boxPadY) * 2 : defaultPadY;
  const w = Math.max(80, Math.min(2400, Math.round(measured.w + padX)));
  const h = Math.max(44, Math.min(2400, Math.round(measured.h + padY)));
  return { w, h };
}

/**
 * Clamp and validate rich text character-range runs against text length.
 */
export function normalizeTextRuns(runs, maxLen = 300) {
  if (!Array.isArray(runs)) return [];
  return runs
    .map((r) => {
      if (!r || typeof r !== "object") return null;
      const start = Math.max(0, Math.min(maxLen, Math.floor(Number(r.start) || 0)));
      const end = Math.max(0, Math.min(maxLen, Math.floor(Number(r.end) || 0)));
      if (end <= start) return null;
      const out = { start, end };
      if (typeof r.bold === "boolean") out.bold = r.bold;
      if (typeof r.italic === "boolean") out.italic = r.italic;
      if (typeof r.underline === "boolean") out.underline = r.underline;
      if (typeof r.strikethrough === "boolean") out.strikethrough = r.strikethrough;
      if (typeof r.color === "string" && r.color.trim()) out.color = r.color.trim();
      return Object.keys(out).length > 2 ? out : null;
    })
    .filter(Boolean);
}

/**
 * Append a style override run for [start, end) while preserving non-overlapping runs.
 */
export function addTextRun(runs, start, end, style = {}, maxLen = 300) {
  const s = Math.max(0, Math.min(maxLen, Math.floor(Number(start) || 0)));
  const e = Math.max(0, Math.min(maxLen, Math.floor(Number(end) || 0)));
  if (e <= s) return normalizeTextRuns(runs, maxLen);
  const next = [...normalizeTextRuns(runs, maxLen), { start: s, end: e, ...style }];
  return normalizeTextRuns(next, maxLen).slice(-24);
}

/**
 * Remove any run overlapping [start, end) (or all runs if no range given).
 */
export function clearTextRunsInRange(runs, start = null, end = null) {
  if (!Array.isArray(runs) || !runs.length) return [];
  if (start == null || end == null || end <= start) return [];
  return runs.filter((r) => r.end <= start || r.start >= end);
}
