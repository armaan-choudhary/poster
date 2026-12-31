import test from "node:test";
import assert from "node:assert/strict";
import { photoFrameMetrics, photoContentLayout, autoLayoutSlidePhotos, createPhotoDumpLayers, distributeAllPhotosIntoSlides, scatterRandomStickers } from "../src/lib/studioPhoto.mjs";
import { copyLayerStyle, applyLayerStyle, applyStyleToScope } from "../src/lib/studioStyles.mjs";
import { pruneThreads, toggleThread } from "../src/lib/studioThreads.mjs";
import { captureSnapshot, restoreSnapshot, createVibePreset, applyVibePreset } from "../src/lib/postStudioExtras.mjs";
import { captureTextStyle, applyTextStyle, computeAutoFitSize, addTextRun, clearTextRunsInRange, normalizeTextRuns } from "../src/lib/studioText.mjs";
import { SHAPE_MODES, traceShapePath } from "../src/lib/cutoutShapes.mjs";
import { layerDisplayName } from "../src/lib/studioLayers.mjs";
import { clampCanvasHeight } from "../src/lib/postProject.mjs";

test("photoFrameMetrics supports custom frameWidth while preserving legacy presets", () => {
  const legacyWhite = photoFrameMetrics({ w: 500, h: 500, frame: "White" });
  assert.equal(legacyWhite.border, 22.5);
  assert.equal(legacyWhite.extra, 0);

  const legacyFilm = photoFrameMetrics({ w: 500, h: 500, frame: "Film" });
  assert.equal(legacyFilm.border, 40);

  const customPolaroid = photoFrameMetrics({ w: 500, h: 500, frame: "Polaroid", frameWidth: 10 });
  assert.equal(customPolaroid.border, 50);
  assert.equal(customPolaroid.extra, 125);
  assert.equal(customPolaroid.width, 400);
  assert.equal(customPolaroid.height, 275);
});

test("photoContentLayout handles stretch and tile fit modes alongside cover/contain", () => {
  const stretch = photoContentLayout({ w: 400, h: 200, fit: "stretch", frame: "None" }, 100, 100);
  assert.equal(stretch.fit, "stretch");
  assert.equal(stretch.dw, 400);
  assert.equal(stretch.dh, 200);

  const tile = photoContentLayout({ w: 400, h: 200, fit: "tile", frame: "None" }, 100, 100);
  assert.equal(tile.fit, "tile");
});

test("copyLayerStyle propagates new shadow, blend, border, frame, and cassette/qr fields", () => {
  const src = {
    id: "p1",
    type: "photo",
    x: 200,
    y: 200,
    w: 400,
    h: 400,
    src: "data:image/png;base64,AAA",
    frame: "Polaroid",
    frameColor: "#ff000080",
    frameWidth: 8,
    frameStyle: "sketch",
    blend: "multiply",
    shadowEnabled: true,
    shadowColor: "#00000066",
    shadowBlur: 32,
    radii: { tl: 20, tr: 0, br: 20, bl: 0 },
  };
  const clip = copyLayerStyle(src);
  const dst = applyLayerStyle({ id: "p2", type: "photo", x: 600, y: 600, w: 300, h: 300, src: "keep" }, clip);
  assert.equal(dst.id, "p2");
  assert.equal(dst.src, "keep");
  assert.equal(dst.frameColor, "#ff000080");
  assert.equal(dst.frameStyle, "sketch");
  assert.equal(dst.blend, "multiply");
  assert.equal(dst.shadowBlur, 32);
  assert.deepEqual(dst.radii, { tl: 20, tr: 0, br: 20, bl: 0 });

  const scoped = applyStyleToScope(
    [src, { id: "p2", type: "photo", x: 500, y: 500, w: 200, h: 200 }, { id: "t1", type: "text", x: 500, y: 500, w: 200, h: 80 }],
    clip,
    { scope: "type" },
  );
  assert.equal(scoped.applied, 2);
});

test("pruneThreads keeps explicit cross-slide threads and legacy same-slide pruning", () => {
  const crossState = {
    layers: [
      { id: "a", page: 0 },
      { id: "b", page: 1 },
    ],
    threads: toggleThread([], "a", "b", "#f68449", { crossSlide: true, arrow: "end", sag: 0.4 }),
  };
  assert.equal(pruneThreads(crossState).threads.length, 1);

  const legacyState = {
    layers: [
      { id: "a", page: 0 },
      { id: "b", page: 1 },
    ],
    threads: toggleThread([], "a", "b", "#f68449"),
  };
  assert.equal(pruneThreads(legacyState).threads.length, 0);
  assert.equal(pruneThreads(legacyState, { allowCrossSlide: true }).threads.length, 1);
});

test("captureSnapshot and restoreSnapshot round-trip backdrops, threadsFront, textureConfig, and customFonts", () => {
  const project = {
    bg: "linear-gradient(90deg, #fff, #000)",
    count: 2,
    height: 1350,
    texture: "Grid",
    textureConfig: { kind: "Grid", color: "#ff0000", spacing: 40 },
    backdrops: [{ id: "Film", opacity: 80, tint: "#f68449", tintOpacity: 20 }],
    threadsFront: true,
    customFonts: [{ name: "TestFont", url: "https://example.com/test.woff2" }],
    layers: [{ id: "l1", type: "drawing", strokes: [{ tool: "pen", color: "#fff", width: 0.03, points: [[0.1, 0.1], [0.9, 0.9]] }] }],
  };
  const snap = captureSnapshot(project, "Full");
  const restored = restoreSnapshot({ bg: "#fff", layers: [] }, snap);
  assert.equal(restored.bg, project.bg);
  assert.equal(restored.threadsFront, true);
  assert.deepEqual(restored.textureConfig, project.textureConfig);
  assert.deepEqual(restored.customFonts, project.customFonts);
  assert.equal(restored.layers[0].type, "drawing");
  assert.equal(layerDisplayName(restored.layers[0]), "Drawing");
});

test("createVibePreset and applyVibePreset carry photo frames, gradients, and textureConfig", () => {
  const p = {
    bg: "radial-gradient(circle at 50% 50%, #fff, #f68449)",
    texture: "Dots",
    strength: 45,
    textureConfig: { kind: "Dots", color: "#1c1824", spacing: 36 },
    layers: [
      { id: "t1", type: "text", text: "Hello", font: "Georgia", color: "#1c1824" },
      { id: "p1", type: "photo", frame: "Polaroid", frameColor: "#faf3df", frameWidth: 7, frameStyle: "double" },
    ],
  };
  const vibe = createVibePreset(p, "Warm");
  const target = {
    bg: "#000",
    layers: [
      { id: "t2", type: "text", text: "Keep me" },
      { id: "p2", type: "photo", frame: "None" },
    ],
  };
  const applied = applyVibePreset(target, vibe);
  assert.equal(applied.bg, p.bg);
  assert.equal(applied.layers[0].text, "Keep me");
  assert.equal(applied.layers[0].font, "Georgia");
  assert.equal(applied.layers[1].frame, "Polaroid");
  assert.equal(applied.layers[1].frameStyle, "double");
});

test("captureTextStyle preserves box styling and underline/strikethrough; auto-fit respects boxPadX/Y", () => {
  const t = {
    type: "text",
    font: "Georgia",
    color: "linear-gradient(90deg, #ff0000, #0000ff)",
    boxBg: "#10121d",
    boxInk: "#ffffff",
    boxPadX: 30,
    boxPadY: 20,
    underline: true,
    strikethrough: true,
  };
  const style = captureTextStyle(t, { name: "Fancy" });
  const target = applyTextStyle({ type: "text", text: "Stay" }, style);
  assert.equal(target.text, "Stay");
  assert.equal(target.boxBg, "#10121d");
  assert.equal(target.underline, true);
  assert.equal(target.strikethrough, true);

  const fitted = computeAutoFitSize(t, () => ({ w: 200, h: 60 }));
  assert.equal(fitted.w, 260);
  assert.equal(fitted.h, 100);
});

test("clampCanvasHeight enforces safe bounds", () => {
  assert.equal(clampCanvasHeight(100), 360);
  assert.equal(clampCanvasHeight(1600), 1600);
  assert.equal(clampCanvasHeight(5000), 2880);
});

test("rich text runs helpers normalize, add, and clear ranges safely", () => {
  const r1 = addTextRun([], 0, 5, { bold: true, color: "#ff0000" }, 20);
  assert.deepEqual(r1, [{ start: 0, end: 5, bold: true, color: "#ff0000" }]);
  const r2 = addTextRun(r1, 10, 50, { italic: true }, 20);
  assert.equal(r2.length, 2);
  assert.equal(r2[1].end, 20);
  assert.deepEqual(clearTextRunsInRange(r2, 0, 6), [{ start: 10, end: 20, italic: true }]);
  assert.deepEqual(clearTextRunsInRange(r2), []);
  assert.deepEqual(normalizeTextRuns([{ start: 5, end: 2, bold: true }], 20), []);
});

test("cutoutShapes includes Triangle, Diamond, Arch, Blob, and Arrow", () => {
  for (const mode of ["Triangle", "Diamond", "Arch", "Blob", "Arrow"]) {
    assert.ok(SHAPE_MODES.includes(mode), `missing ${mode}`);
    const calls = [];
    const target = new Proxy({}, { get: (_, k) => (...args) => calls.push([k, ...args]) });
    traceShapePath(target, mode, { x: 0, y: 0, w: 100, h: 100 });
    assert.ok(calls.some((c) => c[0] === "closePath"), `${mode} should close path`);
  }
});

test("autoLayoutSlidePhotos randomises only unlocked visible photos on target slide", () => {
  const layers = [
    { id: "p1", type: "photo", src: "a.jpg", x: 300, y: 400, w: 300, h: 300, angle: 0, frame: "Polaroid", filter: "Warm", page: 0 },
    { id: "p2", type: "photo", src: "b.jpg", x: 600, y: 400, w: 300, h: 300, angle: 0, frame: "Film", filter: "Mono", page: 0 },
    { id: "p3", type: "photo", src: "c.jpg", x: 400, y: 800, w: 300, h: 300, angle: 0, frame: "White", page: 0 },
    { id: "p-locked", type: "photo", src: "lock.jpg", x: 500, y: 500, w: 200, h: 200, angle: 0, locked: true, page: 0 },
    { id: "p-hidden", type: "photo", src: "hide.jpg", x: 500, y: 500, w: 200, h: 200, angle: 0, hidden: true, page: 0 },
    { id: "p-other", type: "photo", src: "other.jpg", x: 1500, y: 500, w: 300, h: 300, angle: 2, page: 1 },
    { id: "t1", type: "text", text: "Keep me", x: 540, y: 120, w: 700, h: 100, angle: 0, page: 0 },
    { id: "s1", type: "sticker", symbol: "Heart", x: 900, y: 180, w: 120, h: 120, angle: 5, page: 0 },
  ];

  const r1 = autoLayoutSlidePhotos(layers, { slideIndex: 0, count: 2, height: 1350, seed: 42 });
  assert.equal(r1.moved, 3);

  const byId = new Map(r1.layers.map((l) => [l.id, l]));
  // Untouched layers stay strictly equal
  assert.strictEqual(byId.get("p-locked"), layers[3]);
  assert.strictEqual(byId.get("p-hidden"), layers[4]);
  assert.strictEqual(byId.get("p-other"), layers[5]);
  assert.strictEqual(byId.get("t1"), layers[6]);
  assert.strictEqual(byId.get("s1"), layers[7]);

  // Moved photos keep src, frame, and filter and stay inside slide 0 bounds
  assert.equal(byId.get("p1").src, "a.jpg");
  assert.equal(byId.get("p1").frame, "Polaroid");
  assert.equal(byId.get("p1").filter, "Warm");
  for (const id of ["p1", "p2", "p3"]) {
    const p = byId.get(id);
    assert.ok(p.x >= 0 && p.x <= 1080, `${id}.x=${p.x}`);
    assert.ok(p.y >= 0 && p.y <= 1350, `${id}.y=${p.y}`);
    assert.ok(p.w >= 80 && p.h >= 80);
  }

  // Different seeds produce different arrangements
  const r2 = autoLayoutSlidePhotos(layers, { slideIndex: 0, count: 2, height: 1350, seed: 9999 });
  assert.notDeepEqual(
    r1.layers.slice(0, 3).map((l) => [l.x, l.y, l.w, l.h, l.angle]),
    r2.layers.slice(0, 3).map((l) => [l.x, l.y, l.w, l.h, l.angle]),
  );
});

test("scatterRandomStickers adds tapes and accents inside the target slide without touching existing layers", () => {
  const existing = [
    { id: "p1", type: "photo", x: 540, y: 600, w: 500, h: 500, angle: 4, page: 0 },
    { id: "p2", type: "photo", x: 1620, y: 600, w: 500, h: 500, angle: 0, page: 1 },
  ];
  let seq = 0;
  const res = scatterRandomStickers(existing, {
    slideIndex: 1,
    count: 2,
    height: 1350,
    independent: true,
    amount: 4,
    seed: 12345,
    makeId: () => `rand-${++seq}`,
  });
  assert.equal(res.added.length, 4);
  assert.equal(res.layers.length, 6);
  assert.strictEqual(res.layers[0], existing[0]);
  assert.strictEqual(res.layers[1], existing[1]);
  assert.ok(res.added.some((l) => l.type === "scrap" && l.scrap === "Tape"));
  for (const item of res.added) {
    assert.equal(item.page, 1);
    assert.equal(item.randomDecor, true);
    assert.ok(item.x >= 1080 && item.x <= 2160, `x=${item.x}`);
    assert.ok(item.y >= 0 && item.y <= 1350, `y=${item.y}`);
  }
});

test("distributeAllPhotosIntoSlides shuffles all photos into fixed non-overlapping grid slides", () => {
  const photos = Array.from({ length: 10 }, (_, i) => ({
    id: `p${i}`,
    type: "photo",
    src: `img-${i}.jpg`,
    x: 540,
    y: 540,
    w: 300,
    h: 300,
    angle: 12,
    frame: "White",
  }));
  const text = { id: "t1", type: "text", text: "Title", x: 540, y: 100, w: 600, h: 80, angle: 0 };
  const locked = { id: "lock", type: "photo", src: "keep.jpg", x: 200, y: 200, w: 200, h: 200, angle: 5, locked: true };

  const r1 = distributeAllPhotosIntoSlides([...photos, text, locked], {
    perSlide: 4,
    height: 1350,
    independent: true,
    seed: 77,
  });
  assert.equal(r1.moved, 10);
  assert.equal(r1.slidesUsed, 3);
  assert.equal(r1.count, 3);

  const byPage = [0, 1, 2].map((p) =>
    r1.layers.filter((l) => l.type === "photo" && !l.locked && l.page === p),
  );
  assert.deepEqual(byPage.map((arr) => arr.length), [4, 4, 2]);
  for (const [s, group] of byPage.entries()) {
    for (const p of group) {
      assert.equal(p.angle, 0);
      assert.equal(p.frame, "White");
      assert.ok(p.x - p.w / 2 >= s * 1080 && p.x + p.w / 2 <= (s + 1) * 1080);
      assert.ok(p.y - p.h / 2 >= 0 && p.y + p.h / 2 <= 1350);
    }
  }
  assert.strictEqual(r1.layers.find((l) => l.id === "t1"), text);
  assert.strictEqual(r1.layers.find((l) => l.id === "lock"), locked);

  const r2 = distributeAllPhotosIntoSlides(photos, {
    perSlide: 4,
    height: 1350,
    independent: true,
    seed: 99999,
  });
  assert.notDeepEqual(
    r1.layers.filter((l) => l.type === "photo" && !l.locked).map((l) => [l.page, l.x, l.y]),
    r2.layers.map((l) => [l.page, l.x, l.y]),
  );
});

test("createPhotoDumpLayers supports fixed grid slides and scatter pile mode", () => {
  const srcs = Array.from({ length: 6 }, (_, i) => `dump-${i}.jpg`);
  let seq = 0;
  const grid = createPhotoDumpLayers(srcs, {
    mode: "grid",
    slideIndex: 1,
    count: 2,
    height: 1350,
    independent: true,
    perSlide: 4,
    frame: "Polaroid",
    shuffle: false,
    makeId: () => `g-${++seq}`,
  });
  assert.equal(grid.layers.length, 6);
  assert.equal(grid.slidesUsed, 2);
  assert.equal(grid.count, 3);
  assert.equal(grid.layers[0].page, 1);
  assert.equal(grid.layers[4].page, 2);
  assert.equal(grid.layers[0].frame, "Polaroid");
  assert.equal(grid.layers[0].src, "dump-0.jpg");

  const scatter = createPhotoDumpLayers(srcs.slice(0, 3), {
    mode: "scatter",
    slideIndex: 0,
    count: 1,
    height: 1080,
    independent: false,
    frame: "White",
    seed: 55,
    makeId: () => `s-${++seq}`,
  });
  assert.equal(scatter.layers.length, 3);
  assert.equal(scatter.count, 1);
  for (const l of scatter.layers) {
    assert.ok(l.x >= 0 && l.x <= 1080);
    assert.ok(l.y >= 0 && l.y <= 1080);
    assert.equal(l.frame, "White");
  }
});
