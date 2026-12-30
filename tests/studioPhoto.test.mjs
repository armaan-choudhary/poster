import test from "node:test";
import assert from "node:assert/strict";
import {
  CROP_ZOOM_MAX,
  applyPaletteTarget,
  clampCornerRadius,
  clampCropZoom,
  computeCropPan,
  computeCropResize,
  cropZoomFromDrag,
  paletteRoles,
  photoFrameMetrics,
  replacePhotoLayer,
  resolveCornerPreset,
} from "../src/lib/studioPhoto.mjs";

test("replacePhotoLayer preserves styling/geometry and resets crop only", () => {
  const layer = {
    id: "p1",
    type: "photo",
    src: "old",
    x: 300,
    y: 400,
    w: 500,
    h: 600,
    frame: "Polaroid",
    mask: "Arch",
    radius: 32,
    brightness: 120,
    zoom: 2.1,
    panX: 40,
    panY: -25,
    example: true,
  };
  const next = replacePhotoLayer(layer, "new");
  assert.equal(next.src, "new");
  assert.equal(next.frame, "Polaroid");
  assert.equal(next.radius, 32);
  assert.equal(next.brightness, 120);
  assert.equal(next.zoom, 1);
  assert.equal(next.panX, 0);
  assert.equal(next.panY, 0);
  assert.equal(next.example, false);
});

test("corner radius clamps to min(w,h)/2 including pill preset", () => {
  assert.equal(clampCornerRadius(200, 120, 80), 40);
  assert.equal(resolveCornerPreset("pill", 200, 100), 50);
  assert.equal(resolveCornerPreset(24, 200, 100), 24);
});

test("paletteRoles selects high-contrast paper/ink and distinct accent", () => {
  const roles = paletteRoles(["#111111", "#f8f4e8", "#e63946", "#222222"]);
  assert.ok(roles.paper && roles.ink && roles.accent);
  assert.notEqual(roles.paper, roles.ink);
});

test("applyPaletteTarget respects slide scope and skips Tape and solid text", () => {
  const project = {
    bg: "#ffffff",
    count: 2,
    layers: [
      { id: "t1", type: "text", x: 100, color: "#000000", box: "none" },
      { id: "t2", type: "text", x: 100, color: "#000000", box: "solid" },
      { id: "s1", type: "scrap", x: 100, scrap: "Tape", color: "#f8e9ad" },
      { id: "s2", type: "scrap", x: 100, scrap: "Star", color: "#cccccc" },
    ],
  };
  const out = applyPaletteTarget(project, { paper: "#222222", ink: "#fafafa", accent: "#ff6600" }, { target: "match", slideIndex: 0 });
  assert.equal(out.slideBg[0], "#222222");
  assert.equal(out.layers[0].color, "#fafafa");
  assert.equal(out.layers[1].color, "#000000"); // solid box skipped
  assert.equal(out.layers[2].color, "#f8e9ad"); // Tape skipped
  assert.equal(out.layers[3].color, "#ff6600");
});

test("computeCropPan and computeCropResize handle rotated local axes and aspect lock", () => {
  const panned = computeCropPan({ w: 200, h: 100, angle: 0, panX: 0, panY: 0 }, 50, 0);
  assert.equal(panned.panX, -25);

  const resized = computeCropResize({ w: 200, h: 200, angle: 0 }, "se", 50, 20, 1);
  assert.equal(resized.w, resized.h);
  assert.equal(resized.w, 300);
});

test("in-frame crop zoom drag scales photo, reverses, and clamps", () => {
  const start = { x: 100, y: 100 };
  assert.equal(cropZoomFromDrag(2, start, { x: 150, y: 150 }), 3);
  assert.equal(cropZoomFromDrag(2, start, { x: 50, y: 50 }), 1);
  assert.equal(cropZoomFromDrag(2, start, { x: 600, y: 600 }), CROP_ZOOM_MAX);
  assert.equal(cropZoomFromDrag(2, start, { x: 0, y: 0 }), 1);
  assert.equal(clampCropZoom(99), CROP_ZOOM_MAX);
});

test("photoFrameMetrics matches Polaroid inner content viewport", () => {
  const m = photoFrameMetrics({ w: 500, h: 600, frame: "Polaroid" });
  assert.equal(m.border, 22.5);
  assert.equal(m.extra, 56.25);
  assert.equal(m.width, 455);
  assert.equal(m.height, 498.75);
  const plain = photoFrameMetrics({ w: 500, h: 600, frame: "None" });
  assert.equal(plain.border, 0);
  assert.equal(plain.width, 500);
  assert.equal(plain.height, 600);
});
