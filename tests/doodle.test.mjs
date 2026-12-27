import test from "node:test";
import assert from "node:assert/strict";
import { paintStroke, hasInk } from "../src/lib/doodle.mjs";
import { accents, lowContrast, lettering } from "../src/lib/colors.mjs";

test("contrast fix works for presets and midtone custom paper", () => {
  for (const bg of [...accents, "#777777", "#797979", "#7c7c7c"]) {
    assert.equal(lowContrast(bg, bg), true);
    assert.equal(lowContrast(lettering(bg), bg), false);
  }
});

test("empty doodles are detected by alpha, including after erasing", () => {
  assert.equal(hasInk([255, 255, 255, 0]), false);
  assert.equal(hasInk([0, 0, 0, 0, 0, 0, 0, 1]), true);
});

function draw(tool, options = {}) {
  const calls = [];
  const ctx = { save() {}, restore() {}, beginPath() {} };
  for (const op of ["ellipse", "rect", "arc", "fill", "stroke", "moveTo", "lineTo", "quadraticCurveTo"]) {
    ctx[op] = (...args) => calls.push([op, ...args]);
  }
  paintStroke(ctx, {
    points: [[18, 22], [8, 11], [2, 4]],
    color: "#abcdef", size: 8, opacity: 45, tool, ...options,
  });
  return { ctx, calls };
}

test("translucent marker draws one path and eraser removes alpha", () => {
  const { ctx, calls } = draw("Marker");
  assert.equal(ctx.globalAlpha, 0.45);
  assert.equal(ctx.lineCap, "square");
  assert.equal(calls.filter(([op]) => op === "stroke").length, 1);
  assert.equal(draw("Erase").ctx.globalCompositeOperation, "destination-out");
  assert.deepEqual(draw("Marker", { points: [[10, 10]] }).calls, [
    ["rect", 6, 6, 8, 8], ["fill"],
  ]);
});

test("shapes support reverse drags and lines ignore intermediate points", () => {
  const oval = draw("Oval", { filled: true }).calls;
  assert.deepEqual(oval[0].slice(0, 5), ["ellipse", 10, 13, 8, 9]);
  assert.deepEqual(oval[1], ["fill"]);
  assert.deepEqual(draw("Box").calls, [["rect", 18, 22, -16, -18], ["stroke"]]);
  assert.deepEqual(draw("Line").calls, [["moveTo", 18, 22], ["lineTo", 2, 4], ["stroke"]]);
});
