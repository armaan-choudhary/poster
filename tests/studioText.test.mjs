import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_SAVED_TEXT_PRESETS,
  applyTextStyle,
  captureTextStyle,
  computeAutoFitSize,
  deleteTextStyle,
  loadSavedTextStyles,
  saveTextStyle,
} from "../src/lib/studioText.mjs";

test("captureTextStyle and applyTextStyle preserve target content and geometry", () => {
  const src = {
    id: "t1",
    type: "text",
    text: "SAMPLE",
    x: 100,
    y: 100,
    w: 700,
    h: 180,
    font: "Georgia",
    color: "#ff0055",
    bold: true,
    curve: 15,
  };
  const captured = captureTextStyle(src, { name: "Hero" });
  assert.equal(captured.w, undefined);
  assert.equal(captured.sample, undefined);

  const target = {
    id: "t2",
    type: "text",
    text: "Keep me",
    x: 500,
    y: 400,
    w: 400,
    h: 120,
    font: "Arial",
    color: "#000000",
  };
  const out = applyTextStyle(target, captured);
  assert.equal(out.text, "Keep me");
  assert.equal(out.x, 500);
  assert.equal(out.w, 400);
  assert.equal(out.font, "Georgia");
  assert.equal(out.bold, true);
  assert.equal(out.curve, 15);
});

test("saved text styles validate, cap at 12, and delete cleanly", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };
  let list = [];
  for (let i = 0; i < 15; i++) {
    list = saveTextStyle(list, { id: `p${i}`, name: `Style ${i}`, font: "Georgia" }, storage);
  }
  assert.equal(list.length, MAX_SAVED_TEXT_PRESETS);
  const reloaded = loadSavedTextStyles(storage);
  assert.equal(reloaded.length, MAX_SAVED_TEXT_PRESETS);

  const afterDel = deleteTextStyle(reloaded, reloaded[0].id, storage);
  assert.equal(afterDel.length, MAX_SAVED_TEXT_PRESETS - 1);
});

test("computeAutoFitSize uses injected measurement bounds", () => {
  const fit = computeAutoFitSize(
    { type: "text", text: "Hello", box: "none", w: 600, h: 120 },
    () => ({ w: 220, h: 80 }),
  );
  assert.deepEqual(fit, { w: 238, h: 92 });
});
