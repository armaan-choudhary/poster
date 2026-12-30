import test from "node:test";
import assert from "node:assert/strict";
import {
  applyVibePreset,
  autoSeamAccents,
  buildCaption,
  buildRecapCarousel,
  createVibePreset,
  extractPaletteFromPixels,
  findSpacingGuides,
  parseProject,
  serializeProject,
} from "../src/lib/postStudioExtras.mjs";

test("extractPaletteFromPixels returns dominant distinct hex colors", () => {
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    255, 0, 0, 255,
    0, 0, 255, 255,
    0, 0, 255, 255,
    255, 255, 0, 255,
    0, 0, 0, 0, // transparent ignored
  ]);
  const palette = extractPaletteFromPixels(rgba, 3);
  assert.ok(palette.length >= 2);
  assert.ok(palette.every((c) => /^#[0-9a-f]{6}$/.test(c)));
});

test("buildCaption credits unique non-anonymous authors and summarizes slides", () => {
  const project = {
    name: "Weekend trip",
    count: 3,
    layers: [
      { type: "photo", src: "a" },
      { type: "text", text: "Best Saturday" },
    ],
  };
  const posts = [
    { author: "Maya" },
    { author: "Anonymous" },
    { author: "Leo" },
    { author: "Maya" },
  ];
  const { caption, altText } = buildCaption(project, posts, "armaan");
  assert.ok(caption.includes("Weekend trip"));
  assert.ok(caption.includes("Maya, Leo"));
  assert.ok(!caption.includes("Anonymous"));
  assert.ok(caption.includes("@armaan"));
  assert.ok(altText.includes("3-slide carousel"));
});

test("autoSeamAccents places bridging layers across interior seams", () => {
  const base = { count: 3, height: 1080, independent: false, layers: [] };
  let n = 0;
  const out = autoSeamAccents(base, "#f68449", () => "seam-" + ++n);
  assert.equal(out.layers.length, 2);
  assert.deepEqual(out.layers.map((l) => l.x), [1080, 2160]);
  assert.ok(out.layers.every((l) => l.autoSeam));
});

test("buildRecapCarousel creates cover, memory, cassette, and QR invite slides", () => {
  const posts = [
    { type: "Note", text: "Hello", author: "Sam", style: { paper: "#fff8ed", ink: "#111" } },
    { type: "Voice", text: "Late night", author: "Ria", seconds: 12 },
  ];
  let n = 0;
  const recap = buildRecapCarousel(posts, "armaan", "https://example.com/w/armaan?guest=1", 1350, () => "r-" + ++n);
  assert.equal(recap.count, 3);
  assert.ok(recap.layers.some((l) => l.type === "cassette" && l.page === 1));
  assert.ok(recap.layers.some((l) => l.type === "qr" && l.page === 2));
});

test("serializeProject and parseProject round-trip safely and reject garbage", () => {
  const draft = {
    id: "abc",
    name: "My Draft",
    bg: "#171928",
    height: 1350,
    count: 2,
    independent: true,
    layers: [{ id: "1", type: "text", x: 100, y: 100, w: 200, h: 80, text: "Hi" }],
    custom: [],
  };
  const parsed = parseProject(serializeProject(draft));
  assert.equal(parsed.name, "My Draft");
  assert.equal(parsed.height, 1350);
  assert.equal(parsed.count, 2);
  assert.equal(parsed.layers.length, 1);
  assert.notEqual(parsed.id, "abc");
  assert.throws(() => parseProject('{"bad":true}'));
});

test("findSpacingGuides snaps to sibling centers and edges on the same slide", () => {
  const active = { id: "a", x: 204, y: 500, w: 100, h: 100, page: 0 };
  const peers = [
    { id: "b", x: 200, y: 300, w: 100, h: 100, page: 0 },
    { id: "c", x: 900, y: 505, w: 100, h: 100, page: 0 },
    { id: "d", x: 205, y: 500, w: 100, h: 100, page: 1 }, // different slide
  ];
  const g = findSpacingGuides(active, peers, 2, 10, 1080);
  assert.equal(g.snapX, 200);
  assert.equal(g.guideX, 200);
  assert.equal(g.snapY, 505);
  assert.equal(g.guideY, 505);

  // Edge snap: active left edge (54 - 50 = 4) snaps flush to slide left edge (0)
  const edge = findSpacingGuides({ id: "e", x: 54, y: 540, w: 100, h: 100, page: 0 }, [], 1, 14, 1080);
  assert.equal(edge.snapX, 50);
  assert.equal(edge.guideX, 0);

  // Sibling right edge (300) aligns to active left edge (305 - 50 = 255 -> no, 355 - 50 = 305)
  const sib = findSpacingGuides(
    { id: "f", x: 355, y: 400, w: 100, h: 100, page: 0 },
    [{ id: "p", x: 200, y: 400, w: 200, h: 100, page: 0 }],
    1,
    14,
    1080,
  );
  assert.equal(sib.snapX, 350);
  assert.equal(sib.guideX, 300);
});

test("createVibePreset and applyVibePreset preserve layer text while updating theme", () => {
  const src = {
    bg: "#272049",
    texture: "Dots",
    strength: 70,
    overlays: { leak: true },
    layers: [
      { id: "t1", type: "text", font: "Georgia", color: "#fff5b7", text: "Hello" },
      { id: "s1", type: "scrap", scrap: "Star", color: "#95fcdc" },
    ],
  };
  const preset = createVibePreset(src, "Night");
  const target = {
    bg: "#ffffff",
    texture: "Plain",
    layers: [
      { id: "t2", type: "text", font: "Arial", color: "#000000", text: "World" },
      { id: "s2", type: "scrap", scrap: "Stamp", color: "#ff0000" },
    ],
  };
  const applied = applyVibePreset(target, preset);
  assert.equal(applied.bg, "#272049");
  assert.equal(applied.texture, "Dots");
  assert.equal(applied.overlays.leak, true);
  assert.equal(applied.layers[0].text, "World");
  assert.equal(applied.layers[0].font, "Georgia");
  assert.equal(applied.layers[0].color, "#fff5b7");
  assert.equal(applied.layers[1].color, "#95fcdc");
});
