import { pageOf } from "./postProject.mjs";
import { moveLayerIndex } from "./postPhase3.mjs";

export const MAX_LAYER_NAME = 60;

export function normalizeLayerName(name) {
  const trimmed = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LAYER_NAME);
  return trimmed || undefined;
}

export function layerDisplayName(layer) {
  if (!layer) return "Layer";
  if (layer.name && String(layer.name).trim()) {
    return String(layer.name).trim();
  }
  if (layer.type === "text" && layer.text) {
    const snippet = String(layer.text).replace(/\s+/g, " ").trim();
    if (snippet) return snippet.length > 36 ? snippet.slice(0, 35) + "…" : snippet;
  }
  if (layer.symbol) return String(layer.symbol);
  if (layer.scrap) return String(layer.scrap);
  if (layer.type === "photo") return layer.example ? "Photo slot" : "Photo";
  if (layer.type === "text") return "Text";
  if (layer.type === "sticker") return "Sticker";
  if (layer.type === "scrap") return "Scrap";
  if (layer.type === "drawing") return "Drawing";
  if (layer.type === "cassette") return "Cassette";
  if (layer.type === "qr") return "QR code";
  return layer.type || "Layer";
}

export function autoLayerLabel(layer) {
  if (!layer) return "";
  if (layer.type === "text" && layer.text) return String(layer.text);
  return layer.symbol || layer.scrap || layer.type || "";
}

/**
 * Filter layers by search query, type filter, and slide scope.
 * Preserves original layer order (bottom-to-top).
 */
export function filterLayers(layers, options = {}) {
  const {
    query = "",
    type = "all", // "all" | "photo" | "text" | "sticker" | "scrap"
    scope = "all", // "all" | "slide"
    slideIndex = 0,
    count = 1,
  } = options;
  const q = String(query || "").trim().toLowerCase();

  return layers.filter((l) => {
    if (scope === "slide") {
      const p = l.page ?? pageOf(l.x, count);
      if (p !== slideIndex) return false;
    }
    if (type !== "all" && l.type !== type) return false;
    if (!q) return true;
    const fields = [
      l.name || "",
      autoLayerLabel(l),
      l.text || "",
      l.symbol || "",
      l.scrap || "",
      l.type || "",
    ];
    return fields.some((f) => f.toLowerCase().includes(q));
  });
}

/**
 * Build display rows in reverse z-order (top layer first), collapsing shared groupIds
 * behind a group header row when collapsed.
 */
export function buildLayerRows(layers, filtered, collapsedGroups = new Set()) {
  const indexById = new Map(layers.map((l, i) => [l.id, i]));
  const reversed = [...filtered].reverse();
  const rows = [];
  const emittedGroups = new Set();

  // Gather group membership from filtered list.
  const membersByGroup = new Map();
  for (const l of reversed) {
    if (!l.groupId) continue;
    if (!membersByGroup.has(l.groupId)) membersByGroup.set(l.groupId, []);
    membersByGroup.get(l.groupId).push(l);
  }

  for (const l of reversed) {
    if (l.groupId && (membersByGroup.get(l.groupId)?.length || 0) > 1) {
      if (!emittedGroups.has(l.groupId)) {
        emittedGroups.add(l.groupId);
        const members = membersByGroup.get(l.groupId);
        const collapsed = collapsedGroups.has(l.groupId);
        rows.push({
          kind: "group",
          id: `group:${l.groupId}`,
          groupId: l.groupId,
          members,
          collapsed,
          allHidden: members.every((m) => !!m.hidden),
          allLocked: members.every((m) => !!m.locked),
        });
        if (!collapsed) {
          for (const m of members) {
            rows.push({
              kind: "layer",
              id: m.id,
              layer: m,
              index: indexById.get(m.id) ?? -1,
              inGroup: true,
            });
          }
        }
      }
      continue;
    }
    rows.push({
      kind: "layer",
      id: l.id,
      layer: l,
      index: indexById.get(l.id) ?? -1,
      inGroup: false,
    });
  }

  return rows;
}

export function selectAllVisible(layers) {
  return layers.filter((l) => !l.hidden).map((l) => l.id);
}

export function selectAllOnSlide(layers, slideIndex, count = 1) {
  return layers
    .filter((l) => (l.page ?? pageOf(l.x, count)) === slideIndex)
    .map((l) => l.id);
}

export function selectMatchingType(layers, type) {
  return layers.filter((l) => l.type === type).map((l) => l.id);
}

/**
 * Select a contiguous range of IDs based on the current display row order.
 */
export function selectRange(orderedIds, anchorId, targetId) {
  const a = orderedIds.indexOf(anchorId);
  const b = orderedIds.indexOf(targetId);
  if (a < 0 || b < 0) return targetId ? [targetId] : [];
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  return orderedIds.slice(lo, hi + 1);
}

export function setLayersHidden(layers, ids, hidden) {
  const idSet = new Set(ids);
  return layers.map((l) => (idSet.has(l.id) ? { ...l, hidden: Boolean(hidden) } : l));
}

export function setLayersLocked(layers, ids, locked) {
  const idSet = new Set(ids);
  return layers.map((l) => (idSet.has(l.id) ? { ...l, locked: Boolean(locked) } : l));
}

export function deleteLayersById(layers, ids) {
  const idSet = new Set(ids);
  return layers.filter((l) => !idSet.has(l.id));
}

/**
 * Reorder a layer by its real index in project.layers (matching canvas z-order).
 */
export function reorderLayers(layers, fromIdx, toIdx) {
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return layers;
  if (fromIdx >= layers.length || toIdx >= layers.length) return layers;
  return moveLayerIndex(layers, fromIdx, toIdx);
}
