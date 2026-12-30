import { clamp, pageOf, safeInsets } from "./postProject.mjs";

export const SNAP_STORAGE_KEY = "poster:studio:snap";
export const GRID_SIZES = [8, 16, 24, 32];
export const SNAP_STRENGTHS = {
  small: 6,
  medium: 12,
  large: 20,
};

export const DEFAULT_SNAP_SETTINGS = {
  smartGuides: true,
  gridSnap: false,
  gridSize: 16,
  strength: "medium",
};

export function loadSnapSettings(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SNAP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SNAP_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      smartGuides: typeof parsed.smartGuides === "boolean" ? parsed.smartGuides : true,
      gridSnap: typeof parsed.gridSnap === "boolean" ? parsed.gridSnap : false,
      gridSize: GRID_SIZES.includes(parsed.gridSize) ? parsed.gridSize : 16,
      strength: Object.hasOwn(SNAP_STRENGTHS, parsed.strength) ? parsed.strength : "medium",
    };
  } catch {
    return { ...DEFAULT_SNAP_SETTINGS };
  }
}

export function saveSnapSettings(settings, storage = globalThis.localStorage) {
  const clean = {
    smartGuides: Boolean(settings?.smartGuides),
    gridSnap: Boolean(settings?.gridSnap),
    gridSize: GRID_SIZES.includes(settings?.gridSize) ? settings.gridSize : 16,
    strength: Object.hasOwn(SNAP_STRENGTHS, settings?.strength) ? settings.strength : "medium",
  };
  try {
    storage?.setItem(SNAP_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* ignore storage failures */
  }
  return clean;
}

/**
 * Axis-aligned bounding box of a (possibly rotated) layer.
 */
export function boundsOf(layer) {
  const rad = ((layer.angle || 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  const w = c * (layer.w || 0) + s * (layer.h || 0);
  const h = s * (layer.w || 0) + c * (layer.h || 0);
  const cx = layer.x || 0;
  const cy = layer.y || 0;
  return {
    left: cx - w / 2,
    right: cx + w / 2,
    top: cy - h / 2,
    bottom: cy + h / 2,
    cx,
    cy,
    w,
    h,
  };
}

export function unionBounds(items) {
  if (!items.length) return null;
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const item of items) {
    const b = boundsOf(item);
    if (b.left < left) left = b.left;
    if (b.right > right) right = b.right;
    if (b.top < top) top = b.top;
    if (b.bottom > bottom) bottom = b.bottom;
  }
  return {
    left,
    right,
    top,
    bottom,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
    w: right - left,
    h: bottom - top,
  };
}

function slideRefBounds(page, height, useSafeZone = false) {
  const insets = safeInsets(height, useSafeZone);
  const left = page * 1080 + insets.left;
  const right = page * 1080 + 1080 - insets.right;
  const top = insets.top;
  const bottom = height - insets.bottom;
  return {
    left,
    right,
    top,
    bottom,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
    w: right - left,
    h: bottom - top,
  };
}

/**
 * Align one or more layers to slide, selection bounds, or a key layer.
 * Skips locked layers and preserves styling/content.
 */
export function alignLayers(layers, ids, mode, options = {}) {
  const {
    height = 1350,
    count = 1,
    safeZone = false,
    reference = "auto", // "auto" | "bounds" | "key" | "slide"
    keyId = null,
    margin = null,
  } = options;
  const idSet = new Set(ids);
  const selected = layers.filter((l) => idSet.has(l.id));
  if (!selected.length) return layers;

  const movable = selected.filter((l) => !l.locked);
  if (!movable.length) return layers;

  const keyLayer = keyId ? layers.find((l) => l.id === keyId) : selected[0];
  const refPage = keyLayer ? (keyLayer.page ?? pageOf(keyLayer.x, count)) : 0;

  let ref;
  const effectiveRef =
    reference === "auto" ? (selected.length > 1 ? "bounds" : "slide") : reference;

  if (effectiveRef === "slide") {
    if (margin != null) {
      const ins =
        typeof margin === "object"
          ? margin
          : { top: margin, bottom: margin, left: margin, right: margin };
      const left = refPage * 1080 + ins.left;
      const right = refPage * 1080 + 1080 - ins.right;
      const top = ins.top;
      const bottom = height - ins.bottom;
      ref = {
        left,
        right,
        top,
        bottom,
        cx: (left + right) / 2,
        cy: (top + bottom) / 2,
        w: right - left,
        h: bottom - top,
      };
    } else {
      ref = slideRefBounds(refPage, height, safeZone);
    }
  } else if (effectiveRef === "key" && keyLayer) {
    ref = boundsOf(keyLayer);
  } else {
    ref = unionBounds(selected);
  }

  const updates = new Map();
  for (const l of movable) {
    if (effectiveRef === "key" && keyLayer && l.id === keyLayer.id && selected.length > 1) {
      continue;
    }
    const b = boundsOf(l);
    let nx = l.x;
    let ny = l.y;
    switch (mode) {
      case "left":
        nx = ref.left + b.w / 2;
        break;
      case "centerX":
        nx = ref.cx;
        break;
      case "right":
        nx = ref.right - b.w / 2;
        break;
      case "top":
        ny = ref.top + b.h / 2;
        break;
      case "centerY":
        ny = ref.cy;
        break;
      case "bottom":
        ny = ref.bottom - b.h / 2;
        break;
      case "center":
        nx = ref.cx;
        ny = ref.cy;
        break;
      case "topLeft":
        nx = ref.left + b.w / 2;
        ny = ref.top + b.h / 2;
        break;
      case "topRight":
        nx = ref.right - b.w / 2;
        ny = ref.top + b.h / 2;
        break;
      case "bottomLeft":
        nx = ref.left + b.w / 2;
        ny = ref.bottom - b.h / 2;
        break;
      case "bottomRight":
        nx = ref.right - b.w / 2;
        ny = ref.bottom - b.h / 2;
        break;
      default:
        continue;
    }
    updates.set(l.id, { ...l, x: nx, y: ny });
  }
  if (!updates.size) return layers;
  return layers.map((l) => updates.get(l.id) || l);
}

/**
 * Distribute 3+ layers by equal centers OR equal gaps between rotated AABBs.
 */
export function distributeLayersAdvanced(layers, ids, axis = "x", mode = "centers") {
  const idSet = new Set(ids);
  const targets = layers
    .filter((l) => idSet.has(l.id) && !l.locked)
    .map((l) => ({ layer: l, b: boundsOf(l) }));
  if (targets.length < 3) return layers;

  const isX = axis === "x";
  targets.sort((a, b) => (isX ? a.b.cx - b.b.cx : a.b.cy - b.b.cy));

  const updates = new Map();
  if (mode === "gaps") {
    const startEdge = isX ? targets[0].b.left : targets[0].b.top;
    const endEdge = isX ? targets.at(-1).b.right : targets.at(-1).b.bottom;
    const totalSize = targets.reduce((sum, t) => sum + (isX ? t.b.w : t.b.h), 0);
    const gap = (endEdge - startEdge - totalSize) / (targets.length - 1);
    let cursor = startEdge;
    for (const t of targets) {
      const size = isX ? t.b.w : t.b.h;
      const center = cursor + size / 2;
      updates.set(t.layer.id, {
        ...t.layer,
        [axis]: center,
      });
      cursor += size + gap;
    }
  } else {
    const start = isX ? targets[0].b.cx : targets[0].b.cy;
    const end = isX ? targets.at(-1).b.cx : targets.at(-1).b.cy;
    const step = (end - start) / (targets.length - 1);
    targets.forEach((t, i) => {
      updates.set(t.layer.id, {
        ...t.layer,
        [axis]: start + step * i,
      });
    });
  }

  return layers.map((l) => updates.get(l.id) || l);
}

/**
 * Compute snapping adjustment and all matching guide lines + equal-spacing brackets.
 */
export function snapMove(movingBounds, peers, options = {}) {
  const {
    count = 1,
    height = 1350,
    safeZone = false,
    smartGuides = true,
    gridSnap = false,
    gridSize = 16,
    strength = "medium",
    factor = 1,
    bypass = false,
    excludeIds = null,
  } = options;

  if (bypass || (!smartGuides && !gridSnap)) {
    return { dx: 0, dy: 0, lines: [], spacing: [] };
  }

  const pxThresh = SNAP_STRENGTHS[strength] ?? SNAP_STRENGTHS.medium;
  const threshold = Math.max(2, pxThresh / Math.max(0.15, factor));
  const exclude = excludeIds ? new Set(excludeIds) : null;
  const activePage = pageOf(movingBounds.cx, count);
  const pageLeft = activePage * 1080;

  let dx = 0;
  let dy = 0;
  const lines = [];
  const spacing = [];

  let matchedSmartX = false;
  let matchedSmartY = false;

  if (smartGuides) {
    const xTargets = [
      { value: pageLeft, kind: "edge" },
      { value: pageLeft + 540, kind: "center" },
      { value: pageLeft + 1080, kind: "edge" },
    ];
    const yTargets = [
      { value: 0, kind: "edge" },
      { value: height / 2, kind: "center" },
      { value: height, kind: "edge" },
    ];

    if (safeZone) {
      const ins = safeInsets(height, true);
      xTargets.push(
        { value: pageLeft + ins.left, kind: "safe" },
        { value: pageLeft + 1080 - ins.right, kind: "safe" },
      );
      yTargets.push(
        { value: ins.top, kind: "safe" },
        { value: height - ins.bottom, kind: "safe" },
      );
    }

    const visiblePeers = [];
    for (const p of peers || []) {
      if (p.hidden) continue;
      if (exclude?.has(p.id)) continue;
      const pPage = p.page ?? pageOf(p.x, count);
      if (pPage !== activePage) continue;
      const pb = boundsOf(p);
      visiblePeers.push({ layer: p, b: pb });
      xTargets.push(
        { value: pb.left, kind: "peer" },
        { value: pb.cx, kind: "peer" },
        { value: pb.right, kind: "peer" },
      );
      yTargets.push(
        { value: pb.top, kind: "peer" },
        { value: pb.cy, kind: "peer" },
        { value: pb.bottom, kind: "peer" },
      );
    }

    const xAnchors = [movingBounds.left, movingBounds.cx, movingBounds.right];
    const yAnchors = [movingBounds.top, movingBounds.cy, movingBounds.bottom];

    let bestDx = Infinity;
    let bestAbsX = threshold + 0.001;
    for (const a of xAnchors) {
      for (const t of xTargets) {
        const diff = t.value - a;
        if (Math.abs(diff) < bestAbsX) {
          bestAbsX = Math.abs(diff);
          bestDx = diff;
        }
      }
    }
    if (bestDx !== Infinity) {
      dx = bestDx;
      matchedSmartX = true;
      const snappedX = [
        movingBounds.left + dx,
        movingBounds.cx + dx,
        movingBounds.right + dx,
      ];
      const seen = new Set();
      for (const a of snappedX) {
        for (const t of xTargets) {
          if (Math.abs(t.value - a) < 0.75) {
            const key = Math.round(t.value * 2) / 2;
            if (!seen.has(key)) {
              seen.add(key);
              lines.push({ axis: "x", value: t.value, kind: t.kind });
            }
          }
        }
      }
    }

    let bestDy = Infinity;
    let bestAbsY = threshold + 0.001;
    for (const a of yAnchors) {
      for (const t of yTargets) {
        const diff = t.value - a;
        if (Math.abs(diff) < bestAbsY) {
          bestAbsY = Math.abs(diff);
          bestDy = diff;
        }
      }
    }
    if (bestDy !== Infinity) {
      dy = bestDy;
      matchedSmartY = true;
      const snappedY = [
        movingBounds.top + dy,
        movingBounds.cy + dy,
        movingBounds.bottom + dy,
      ];
      const seen = new Set();
      for (const a of snappedY) {
        for (const t of yTargets) {
          if (Math.abs(t.value - a) < 0.75) {
            const key = Math.round(t.value * 2) / 2;
            if (!seen.has(key)) {
              seen.add(key);
              lines.push({ axis: "y", value: t.value, kind: t.kind });
            }
          }
        }
      }
    }

    // Equal-spacing brackets for 3+ layers (moving box + 2+ peers overlapping orthogonally).
    const moved = {
      left: movingBounds.left + dx,
      right: movingBounds.right + dx,
      top: movingBounds.top + dy,
      bottom: movingBounds.bottom + dy,
      cx: movingBounds.cx + dx,
      cy: movingBounds.cy + dy,
      w: movingBounds.w,
      h: movingBounds.h,
    };
    spacing.push(...findEqualSpacingBrackets(moved, visiblePeers, threshold));
  }

  // Grid snap fallback: smart guides take priority when matched.
  if (gridSnap && gridSize > 0) {
    if (!matchedSmartX) {
      const snappedLeft = Math.round((movingBounds.left - pageLeft) / gridSize) * gridSize + pageLeft;
      const gdx = snappedLeft - movingBounds.left;
      if (Math.abs(gdx) <= Math.max(threshold, gridSize / 2)) {
        dx = gdx;
      }
    }
    if (!matchedSmartY) {
      const snappedTop = Math.round(movingBounds.top / gridSize) * gridSize;
      const gdy = snappedTop - movingBounds.top;
      if (Math.abs(gdy) <= Math.max(threshold, gridSize / 2)) {
        dy = gdy;
      }
    }
  }

  return { dx, dy, lines, spacing };
}

function findEqualSpacingBrackets(moved, visiblePeers, threshold) {
  const brackets = [];
  if (visiblePeers.length < 2) return brackets;

  const overlapsY = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 10;
  const overlapsX = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 10;

  // Horizontal equal spacing: peerA -> moved -> peerB
  const rowPeers = visiblePeers.map((p) => p.b).filter((pb) => overlapsY(moved, pb));
  const leftPeers = rowPeers.filter((pb) => pb.right <= moved.left + 1);
  const rightPeers = rowPeers.filter((pb) => pb.left >= moved.right - 1);
  if (leftPeers.length && rightPeers.length) {
    const lp = leftPeers.reduce((a, b) => (a.right > b.right ? a : b));
    const rp = rightPeers.reduce((a, b) => (a.left < b.left ? a : b));
    const gapL = moved.left - lp.right;
    const gapR = rp.left - moved.right;
    if (gapL > 4 && gapR > 4 && Math.abs(gapL - gapR) <= Math.max(4, threshold * 0.45)) {
      const y = moved.cy;
      const g = Math.round((gapL + gapR) / 2);
      brackets.push(
        { axis: "x", from: lp.right, to: moved.left, pos: y, gap: g },
        { axis: "x", from: moved.right, to: rp.left, pos: y, gap: g },
      );
    }
  }

  // Vertical equal spacing: peerA -> moved -> peerB
  const colPeers = visiblePeers.map((p) => p.b).filter((pb) => overlapsX(moved, pb));
  const topPeers = colPeers.filter((pb) => pb.bottom <= moved.top + 1);
  const botPeers = colPeers.filter((pb) => pb.top >= moved.bottom - 1);
  if (topPeers.length && botPeers.length) {
    const tp = topPeers.reduce((a, b) => (a.bottom > b.bottom ? a : b));
    const bp = botPeers.reduce((a, b) => (a.top < b.top ? a : b));
    const gapT = moved.top - tp.bottom;
    const gapB = bp.top - moved.bottom;
    if (gapT > 4 && gapB > 4 && Math.abs(gapT - gapB) <= Math.max(4, threshold * 0.45)) {
      const x = moved.cx;
      const g = Math.round((gapT + gapB) / 2);
      brackets.push(
        { axis: "y", from: tp.bottom, to: moved.top, pos: x, gap: g },
        { axis: "y", from: moved.bottom, to: bp.top, pos: x, gap: g },
      );
    }
  }

  return brackets;
}

export function clampLayerDelta(layer, dx, dy, count, height) {
  const left = (layer.page ?? 0) * 1080;
  const right = layer.page == null ? count * 1080 - 1 : left + 1079;
  return {
    x: clamp(layer.x + dx, left + 1, right),
    y: clamp(layer.y + dy, 0, height),
  };
}
