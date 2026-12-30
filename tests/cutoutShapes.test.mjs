import test from "node:test";
import assert from "node:assert/strict";
import {
  SHAPE_MODES,
  clampShapeRadius,
  isShapeMode,
  normalizeSelectionBox,
  traceShapePath,
} from "../src/lib/cutoutShapes.mjs";

function makeRecorder() {
  const ops = [];
  const rec = {
    ops,
    moveTo: (...a) => ops.push(["moveTo", ...a]),
    lineTo: (...a) => ops.push(["lineTo", ...a]),
    quadraticCurveTo: (...a) => ops.push(["quadraticCurveTo", ...a]),
    bezierCurveTo: (...a) => ops.push(["bezierCurveTo", ...a]),
    ellipse: (...a) => ops.push(["ellipse", ...a]),
    closePath: () => ops.push(["closePath"]),
  };
  return rec;
}

test("normalizeSelectionBox handles reverse drags, clamping, and Shift lock", () => {
  const box = normalizeSelectionBox([300, 400], [100, 150], { w: 500, h: 500 }, false);
  assert.deepEqual(box, { x: 100, y: 150, w: 200, h: 250 });

  const clamped = normalizeSelectionBox([-20, 10], [600, 450], { w: 500, h: 400 }, false);
  assert.deepEqual(clamped, { x: 0, y: 10, w: 500, h: 390 });

  const locked = normalizeSelectionBox([100, 100], [320, 220], { w: 500, h: 500 }, true);
  assert.equal(locked.w, 120);
  assert.equal(locked.h, 120);
});

test("clampShapeRadius caps radius to half shorter side", () => {
  assert.equal(clampShapeRadius(100, 120, 80), 40);
  assert.equal(clampShapeRadius(-10, 120, 80), 0);
  assert.equal(clampShapeRadius(20, 120, 80), 20);
});

test("traceShapePath emits closed paths for every sticker shape mode", () => {
  assert.ok(SHAPE_MODES.includes("Rect"));
  assert.ok(SHAPE_MODES.includes("Oval"));
  assert.ok(SHAPE_MODES.includes("Pill"));
  assert.ok(isShapeMode("Oval"));
  assert.equal(isShapeMode("Lasso"), false);

  for (const shape of SHAPE_MODES) {
    const rec = makeRecorder();
    traceShapePath(rec, shape, { x: 10, y: 20, w: 200, h: 100 }, 16);
    assert.ok(rec.ops.length > 0, `Empty path for ${shape}`);
    assert.equal(rec.ops.at(-1)[0], "closePath");
  }

  const oval = makeRecorder();
  traceShapePath(oval, "Oval", { x: 0, y: 0, w: 200, h: 100 });
  assert.equal(oval.ops[0][0], "ellipse");
  assert.equal(oval.ops[0][3], 100);
  assert.equal(oval.ops[0][4], 50);

  const pill = makeRecorder();
  traceShapePath(pill, "Pill", { x: 0, y: 0, w: 200, h: 100 });
  assert.equal(pill.ops.filter((o) => o[0] === "quadraticCurveTo").length, 4);
});
