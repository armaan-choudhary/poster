import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_LAYER_NAME,
  buildLayerRows,
  filterLayers,
  layerDisplayName,
  normalizeLayerName,
  reorderLayers,
  selectRange,
} from "../src/lib/studioLayers.mjs";
import { parseProject, serializeProject } from "../src/lib/postStudioExtras.mjs";

test("normalizeLayerName trims, caps at 60, and clears blanks", () => {
  assert.equal(normalizeLayerName("   "), undefined);
  assert.equal(normalizeLayerName("  Hello   world "), "Hello world");
  assert.equal(normalizeLayerName("a".repeat(80)).length, MAX_LAYER_NAME);
});

test("layerDisplayName prefers custom name over text/symbol/type fallback", () => {
  assert.equal(layerDisplayName({ name: "Hero", type: "text", text: "Big title" }), "Hero");
  assert.equal(layerDisplayName({ type: "text", text: "Big title" }), "Big title");
  assert.equal(layerDisplayName({ type: "sticker", symbol: "Star" }), "Star");
  assert.equal(layerDisplayName({ type: "photo", example: true }), "Photo slot");
});

test("filterLayers filters by search, type, and slide scope", () => {
  const layers = [
    { id: "1", type: "text", x: 200, text: "Summer vibe", name: "Headline" },
    { id: "2", type: "photo", x: 300 },
    { id: "3", type: "text", x: 1400, text: "Winter note" },
  ];
  assert.equal(filterLayers(layers, { query: "headline" }).length, 1);
  assert.equal(filterLayers(layers, { type: "photo" }).length, 1);
  assert.equal(filterLayers(layers, { scope: "slide", slideIndex: 1, count: 2 }).length, 1);
});

test("buildLayerRows groups shared groupIds and respects collapse state", () => {
  const layers = [
    { id: "a", type: "photo", groupId: "g1" },
    { id: "b", type: "text", groupId: "g1" },
    { id: "c", type: "sticker" },
  ];
  const expanded = buildLayerRows(layers, layers, new Set());
  assert.equal(expanded.filter((r) => r.kind === "group").length, 1);
  assert.equal(expanded.filter((r) => r.kind === "layer").length, 3);

  const collapsed = buildLayerRows(layers, layers, new Set(["g1"]));
  assert.equal(collapsed.filter((r) => r.kind === "group").length, 1);
  assert.equal(collapsed.filter((r) => r.kind === "layer").length, 1);
});

test("selectRange and reorderLayers operate cleanly", () => {
  assert.deepEqual(selectRange(["d", "c", "b", "a"], "c", "a"), ["c", "b", "a"]);
  const moved = reorderLayers([{ id: "1" }, { id: "2" }, { id: "3" }], 0, 2);
  assert.deepEqual(moved.map((l) => l.id), ["2", "3", "1"]);
});

test("JSON export/import round-trips custom layer.name and layer.autoFit", () => {
  const project = {
    id: "p1",
    name: "Backup test",
    bg: "#f6ead6",
    height: 1350,
    count: 1,
    layers: [
      { id: "t1", type: "text", x: 540, y: 400, w: 600, h: 120, text: "Hi", name: "Main headline", autoFit: true },
    ],
  };
  const parsed = parseProject(serializeProject(project));
  assert.equal(parsed.layers[0].name, "Main headline");
  assert.equal(parsed.layers[0].autoFit, true);
});
