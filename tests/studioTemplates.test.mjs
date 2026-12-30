import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_RECENT_TEMPLATES,
  compose,
  filterTemplateCatalog,
  loadTemplatePrefs,
  packs,
  recordRecentTemplate,
  templateCatalog,
  toggleFavoriteTemplate,
} from "../src/lib/postTemplates.mjs";

test("templateCatalog covers every pack with metadata", () => {
  assert.equal(templateCatalog.length, packs.length);
  for (const name of packs) {
    const entry = templateCatalog.find((t) => t.id === name);
    assert.ok(entry, `Missing catalog entry for ${name}`);
    assert.ok(entry.description.length > 5);
    assert.ok(entry.tags.length > 0);
    assert.ok(entry.recommendedRatios.length > 0);
    assert.ok(entry.palette.length >= 3);
  }
});

test("filterTemplateCatalog combines search, tag, ratio, and favorites with AND", () => {
  const bySearch = filterTemplateCatalog(templateCatalog, { query: "polaroid" });
  assert.deepEqual(bySearch.map((t) => t.id), ["Scrapbook"]);

  const combined = filterTemplateCatalog(templateCatalog, {
    tag: "playful",
    aspect: "9:16",
    onlyFavorites: true,
    favorites: ["Y2K"],
  });
  assert.deepEqual(combined.map((t) => t.id), ["Y2K"]);
});

test("template prefs validate against catalog and cap recents", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };
  let prefs = { favorites: [], recents: [] };
  prefs = toggleFavoriteTemplate(prefs, "Pixel", storage);
  assert.deepEqual(prefs.favorites, ["Pixel"]);

  mem.set(
    "poster:studio:template-prefs",
    JSON.stringify({
      favorites: ["Pixel", "RemovedTheme"],
      recents: ["Pixel", "Y2K", "Editorial", "Scrapbook", "Invalid", "Pixel"],
    }),
  );
  const loaded = loadTemplatePrefs(storage);
  assert.deepEqual(loaded.favorites, ["Pixel"]);
  assert.ok(loaded.recents.length <= MAX_RECENT_TEMPLATES);
  assert.ok(!loaded.recents.includes("Invalid"));

  const updated = recordRecentTemplate(loaded, "Editorial", storage);
  assert.equal(updated.recents[0], "Editorial");
});

test("Dump template fills slides edge-to-edge with overlaying title and stickers", () => {
  const photos = Array.from({ length: 4 }, (_, i) => `data:image/png;base64,${i}`);
  const { layers } = compose("Dump", photos, 1350, 1, true, 0);
  const photosOut = layers.filter((l) => l.type === "photo");
  assert.equal(photosOut.length, 4);
  assert.ok(photosOut.every((l) => l.frame === "None" && l.mask === "None" && !l.shadow));
  assert.equal(Math.min(...photosOut.map((l) => l.x - l.w / 2)), 0);
  assert.equal(Math.max(...photosOut.map((l) => l.x + l.w / 2)), 1080);
  assert.equal(Math.min(...photosOut.map((l) => l.y - l.h / 2)), 0);
  assert.equal(Math.max(...photosOut.map((l) => l.y + l.h / 2)), 1350);
  assert.ok(layers.some((l) => l.type === "text" && l.shadow));
  assert.ok(layers.filter((l) => l.type === "sticker").length >= 2);
});
