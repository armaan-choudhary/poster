import { pageOf, slideBgOf } from "./postProject.mjs";
import { applyThemeStyle } from "./postTemplates.mjs";

/**
 * Promote the current slide's effective paper to project.bg and clear all slide overrides.
 */
export function usePaperOnAllSlides(project, slideIndex = 0) {
  const bg = slideBgOf(project, slideIndex);
  return {
    ...project,
    bg,
    slideBg: undefined,
  };
}

/**
 * Remove all per-slide paper overrides so every slide inherits project.bg.
 */
export function clearSlidePaperOverrides(project) {
  if (!project.slideBg) return project;
  return {
    ...project,
    slideBg: undefined,
  };
}

export function countSlidePaperOverrides(project) {
  return project?.slideBg ? Object.keys(project.slideBg).length : 0;
}

/**
 * Apply theme styling to either the entire project ("all") or only the active slide ("slide").
 */
export function applyThemeStyleScoped(project, pack, variant = 0, options = {}) {
  const { scope = "all", slideIndex = 0 } = options;
  if (scope !== "slide") {
    return applyThemeStyle(project, pack, variant);
  }
  const themed = applyThemeStyle(project, pack, variant);
  const nextSlideBg = { ...(project.slideBg || {}), [slideIndex]: themed.bg };
  const themedById = new Map(themed.layers.map((l) => [l.id, l]));
  return {
    ...project,
    slideBg: nextSlideBg,
    layers: project.layers.map((l) => {
      const p = l.page ?? pageOf(l.x, project.count);
      if (p !== slideIndex || l.locked) return l;
      return themedById.get(l.id) || l;
    }),
  };
}

const SHARED_EFFECT_FIELDS = [
  "shadow",
  "shadowEnabled",
  "shadowColor",
  "shadowBlur",
  "shadowX",
  "shadowY",
  "opacity",
  "blend",
  "border",
  "frameDraw",
];

const TEXT_STYLE_FIELDS = [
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
  "curve",
  "lineHeight",
  "letterSpacing",
  "align",
  "bold",
  "italic",
  "uppercase",
  "underline",
  "strikethrough",
  ...SHARED_EFFECT_FIELDS,
];

const PHOTO_STYLE_FIELDS = [
  "frame",
  "frameColor",
  "frameWidth",
  "frameStyle",
  "frameAccent",
  "mask",
  "customMask",
  "radius",
  "radii",
  "fit",
  "filter",
  "filterIntensity",
  "brightness",
  "contrast",
  "saturation",
  "warmth",
  "hue",
  "tint",
  "tintStrength",
  "duotoneA",
  "duotoneB",
  "duotoneStrength",
  "blur",
  "sharpen",
  "fade",
  "vignette",
  "grain",
  ...SHARED_EFFECT_FIELDS,
];

const SCRAP_STYLE_FIELDS = [
  "color",
  "pattern",
  "patternColor",
  "patternScale",
  "edgeStyle",
  "scrapFont",
  ...SHARED_EFFECT_FIELDS,
];

const STICKER_STYLE_FIELDS = [
  "tint",
  "tintOpacity",
  "outlineColor",
  "outlineWidth",
  ...SHARED_EFFECT_FIELDS,
];

const CASSETTE_STYLE_FIELDS = [
  "accent",
  "bodyColor",
  "labelColor",
  "inkColor",
  ...SHARED_EFFECT_FIELDS,
];

const QR_STYLE_FIELDS = [
  "fg",
  "bg",
  "margin",
  "radius",
  "ecLevel",
  ...SHARED_EFFECT_FIELDS,
];

const DRAWING_STYLE_FIELDS = [
  ...SHARED_EFFECT_FIELDS,
];

const FIELDS_BY_TYPE = {
  text: TEXT_STYLE_FIELDS,
  photo: PHOTO_STYLE_FIELDS,
  scrap: SCRAP_STYLE_FIELDS,
  sticker: STICKER_STYLE_FIELDS,
  cassette: CASSETTE_STYLE_FIELDS,
  qr: QR_STYLE_FIELDS,
  drawing: DRAWING_STYLE_FIELDS,
};

/**
 * Capture formatting-only properties from a layer, tagged by layer type.
 * Never copies id, geometry, page, text content, source image, crop/pan, or ticket/stamp text.
 */
export function copyLayerStyle(layer) {
  if (!layer) return null;
  const fields = FIELDS_BY_TYPE[layer.type];
  if (!fields) {
    return {
      type: layer.type,
      props: {
        shadow: layer.shadow,
        opacity: layer.opacity,
      },
    };
  }
  const props = {};
  for (const key of fields) {
    if (key in layer) {
      props[key] = layer[key];
    }
  }
  return { type: layer.type, props };
}

/**
 * Apply a copied style to a single target layer if compatible.
 * Preserves target id, geometry, page, content, src, crop, and ticket/stamp text.
 */
export function applyLayerStyle(target, style) {
  if (!target || !style || target.type !== style.type) return target;
  return {
    ...target,
    ...style.props,
  };
}

/**
 * Apply a copied style across a scope: "selected" | "slide" | "all".
 * Skips locked and incompatible-type layers; returns updated layers + counts.
 */
export function applyStyleToScope(layers, style, options = {}) {
  const {
    scope = "selected",
    selectedIds = [],
    slideIndex = 0,
    count = 1,
  } = options;
  if (!style) return { layers, applied: 0, skipped: 0 };

  const idSet = new Set(selectedIds);
  let applied = 0;
  let skipped = 0;

  const next = layers.map((l) => {
    const p = l.page ?? pageOf(l.x, count);
    const inScope =
      scope === "all"
        ? true
        : scope === "type"
          ? l.type === style.type
          : scope === "slide"
            ? p === slideIndex
            : idSet.has(l.id);
    if (!inScope) return l;
    if (l.locked || l.type !== style.type) {
      skipped++;
      return l;
    }
    applied++;
    return applyLayerStyle(l, style);
  });

  return { layers: next, applied, skipped };
}
