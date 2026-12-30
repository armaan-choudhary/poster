import test from "node:test";
import assert from "node:assert/strict";
import {
  applyLayerStyle,
  applyStyleToScope,
  applyThemeStyleScoped,
  clearSlidePaperOverrides,
  copyLayerStyle,
  usePaperOnAllSlides,
} from "../src/lib/studioStyles.mjs";

test("usePaperOnAllSlides promotes current slide bg and clears overrides", () => {
  const project = {
    bg: "#111111",
    slideBg: { 1: "#eeeeee", 2: "#cccccc" },
    layers: [],
  };
  const promoted = usePaperOnAllSlides(project, 1);
  assert.equal(promoted.bg, "#eeeeee");
  assert.equal(promoted.slideBg, undefined);

  const cleared = clearSlidePaperOverrides(project);
  assert.equal(cleared.bg, "#111111");
  assert.equal(cleared.slideBg, undefined);
});

test("applyThemeStyleScoped only touches active slide layers and paper when scope=slide", () => {
  const project = {
    bg: "#f6ead6",
    count: 2,
    height: 1350,
    layers: [
      { id: "t0", type: "text", x: 540, y: 200, w: 300, h: 100, text: "Slide 1", color: "#111111", font: "Arial" },
      { id: "t1", type: "text", x: 1620, y: 200, w: 300, h: 100, text: "Slide 2", color: "#111111", font: "Arial" },
    ],
  };
  const out = applyThemeStyleScoped(project, "Pixel", 0, { scope: "slide", slideIndex: 1 });
  assert.equal(out.bg, "#f6ead6");
  assert.ok(out.slideBg?.[1]);
  assert.equal(out.layers[0].font, "Arial");
  assert.equal(out.layers[1].font, "Pixelify Sans");
  assert.equal(out.layers[1].text, "Slide 2");
});

test("copyLayerStyle and applyLayerStyle preserve content, src, crop, and geometry", () => {
  const photoSrc = {
    id: "p1",
    type: "photo",
    src: "data:image/a",
    x: 100,
    y: 100,
    w: 400,
    h: 500,
    zoom: 2.2,
    panX: 30,
    frame: "Polaroid",
    radius: 24,
    filter: "Warm",
    brightness: 115,
  };
  const photoTarget = {
    id: "p2",
    type: "photo",
    src: "data:image/b",
    x: 600,
    y: 300,
    w: 300,
    h: 300,
    zoom: 1,
    panX: 0,
    frame: "None",
    radius: 0,
  };
  const style = copyLayerStyle(photoSrc);
  const applied = applyLayerStyle(photoTarget, style);
  assert.equal(applied.id, "p2");
  assert.equal(applied.src, "data:image/b");
  assert.equal(applied.x, 600);
  assert.equal(applied.w, 300);
  assert.equal(applied.zoom, 1);
  assert.equal(applied.frame, "Polaroid");
  assert.equal(applied.radius, 24);
  assert.equal(applied.filter, "Warm");
});

test("applyStyleToScope skips locked and incompatible layers and reports counts", () => {
  const layers = [
    { id: "t1", type: "text", x: 100, y: 100, text: "A", color: "#000000" },
    { id: "t2", type: "text", x: 200, y: 100, text: "B", color: "#000000", locked: true },
    { id: "p1", type: "photo", x: 300, y: 100, src: "x" },
  ];
  const style = copyLayerStyle({ type: "text", color: "#ff0000", bold: true });
  const res = applyStyleToScope(layers, style, { scope: "slide", slideIndex: 0, count: 1 });
  assert.equal(res.applied, 1);
  assert.equal(res.skipped, 2);
  assert.equal(res.layers[0].color, "#ff0000");
  assert.equal(res.layers[1].color, "#000000");
});
