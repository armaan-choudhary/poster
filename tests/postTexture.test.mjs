import test from "node:test";
import assert from "node:assert/strict";
import { materials, paintTexture } from "../src/lib/postTexture.mjs";

function render(texture, index = 0, strength = 60) {
  const calls = [];
  const g = {
    save() {},
    restore() {},
    translate() {},
    scale(x, y) {
      calls.push([x, y]);
    },
    drawImage() {},
  };
  paintTexture(g, { texture, height: 1080, strength }, index, 1080, {
    naturalWidth: 896,
  });
  return calls;
}
test("plain and zero-strength paper preserve the base colour", () => {
  assert.deepEqual(render("Plain"), []);
  assert.deepEqual(render("Linen", 0, 0), []);
});
test("material samples on either side of each slide boundary mirror each other", () => {
  for (const name of materials) {
    const a = render(name),
      b = render(name, 1);
    assert.equal(a.at(-1)[0], -b[1][0]);
    assert.deepEqual(a, render(name, 2));
  }
});
