import test from "node:test";
import assert from "node:assert/strict";
import { photoFrameMetrics, photoContentLayout } from "../src/lib/studioPhoto.mjs";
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
