import { clamp, isDarkColor } from "./postProject.mjs";

export function distributeLayers(layers, ids, axis = "x") {
  const idSet = new Set(ids);
  const targets = layers
    .filter((l) => idSet.has(l.id))
    .sort((a, b) => a[axis] - b[axis]);
  if (targets.length < 3) return layers;
  const start = targets[0][axis];
  const end = targets.at(-1)[axis];
  const step = (end - start) / (targets.length - 1);
  const nextPos = new Map(targets.map((l, i) => [l.id, start + step * i]));
  return layers.map((l) =>
    nextPos.has(l.id) ? { ...l, [axis]: nextPos.get(l.id) } : l,
  );
}

export function groupLayers(layers, ids, groupId) {
  const idSet = new Set(ids);
  if (idSet.size < 2) return layers;
  return layers.map((l) => (idSet.has(l.id) ? { ...l, groupId } : l));
}

export function ungroupLayers(layers, ids) {
  const idSet = new Set(ids);
  const groups = new Set(layers.filter((l) => idSet.has(l.id) && l.groupId).map((l) => l.groupId));
  return layers.map((l) =>
    idSet.has(l.id) || (l.groupId && groups.has(l.groupId))
      ? { ...l, groupId: undefined }
      : l,
  );
}

export function moveLayerIndex(layers, fromIdx, toIdx) {
  const a = clamp(fromIdx, 0, layers.length - 1);
  const b = clamp(toIdx, 0, layers.length - 1);
  if (a === b) return layers;
  const copy = layers.slice();
  const [moved] = copy.splice(a, 1);
  copy.splice(b, 0, moved);
  return copy;
}

export function formatDateStamp(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `'${yy} ${mm} ${dd}`;
}

const lookCombos = [
  { bg: "#f6ead6", texture: "Crumple", strength: 48, font: "Georgia", accent: "#c8553d", overlays: { leak: false, dust: true, halftone: false } },
  { bg: "#272049", texture: "Dots", strength: 40, font: "Pixelify Sans", accent: "#95fcdc", overlays: { leak: true, dust: false, halftone: false } },
  { bg: "#eedfc3", texture: "Kraft", strength: 62, font: "cursive", accent: "#97482b", overlays: { leak: true, dust: true, halftone: false } },
  { bg: "#171717", texture: "Plain", strength: 0, font: "Georgia", accent: "#f68449", overlays: { leak: true, dust: true, halftone: false } },
  { bg: "#cedbd0", texture: "Linen", strength: 58, font: "monospace", accent: "#2f6b53", overlays: { leak: false, dust: false, halftone: true } },
  { bg: "#f7d5d7", texture: "Grid", strength: 36, font: "Arial", accent: "#a83362", overlays: { leak: false, dust: true, halftone: false } },
  { bg: "#c8ebff", texture: "Ruled", strength: 42, font: "Pixelify Sans", accent: "#332269", overlays: { leak: false, dust: false, halftone: true } },
  { bg: "#162e2d", texture: "Grunge", strength: 50, font: "monospace", accent: "#dbff69", overlays: { leak: true, dust: true, halftone: false } },
];

export function shuffleLook(currentBg = "", seedColor = null) {
  const choices = lookCombos.filter((c) => c.bg.toLowerCase() !== currentBg.toLowerCase());
  const pick = choices[Math.floor(Math.random() * choices.length)] || lookCombos[0];
  const bg = seedColor || pick.bg;
  return {
    bg,
    slideBg: undefined,
    texture: pick.texture,
    strength: pick.strength,
    overlays: { ...pick.overlays },
    font: pick.font,
    ink: isDarkColor(bg) ? "#faf3df" : "#1c1824",
    accent: pick.accent,
  };
}
