import test from "node:test";
import assert from "node:assert/strict";
import {
  wrapCaption,
  initialCamera,
  fitCamera,
  mapFrame,
  edgeHints,
} from "../src/lib/reading.mjs";

test("wrap whole words, preserve breaks and keep long tokens inside the card", () => {
  const lines = wrapCaption(
    "we missed the train\n\n12345678901",
    (s) => s.length <= 10,
  );
  assert.deepEqual(lines, ["we missed", "the train", "", "1234567890", "1"]);
});
test("Fit all includes both small, separated notes on mobile and desktop", () => {
  const boxes = [
    [0, 65, 146, 218],
    [318, 0, 468, 253],
  ];
  for (const width of [320, 390, 500, 1180]) {
    const height = 800;
    const view = fitCamera(boxes, width, height);
    assert.ok(view.x >= 19 && view.x + 468 * view.z <= width - 19);
    assert.deepEqual(edgeHints(boxes, view, { width, height }), []);
  }
});
test("arrows count memories and target the nearest one on each side", () => {
  const boxes = [
    [800, 140, 900, 240],
    [500, 140, 600, 240],
    [-110, 320, -10, 420],
    [150, -230, 210, -100],
    [150, 980, 210, 1100],
    [80, 250, 240, 400],
  ];
  const hints = edgeHints(
    boxes,
    { x: 0, y: 0, z: 1 },
    { width: 390, height: 800 },
  );
  assert.deepEqual(
    hints.map((h) => [h.side, h.count]),
    [
      ["right", 2],
      ["left", 1],
      ["up", 1],
      ["down", 1],
    ],
  );
  assert.deepEqual(hints[0].target, { x: 550, y: 190 });
});
test("panning and zooming update hints without flagging visible cards", () => {
  const boxes = [[0, 0, 100, 100]];
  const size = { width: 390, height: 800 };
  assert.equal(edgeHints(boxes, { x: -200, y: 0, z: 2 }, size)[0].side, "left");
  assert.deepEqual(edgeHints(boxes, { x: 95, y: 300, z: 2 }, size), []);
});
test("load stays at 100 percent and avoids an empty gap between clusters", () => {
  for (const boxes of [
    [],
    [[10, 10, 120, 90]],
    [
      [0, 0, 120, 200],
      [2000, 50, 2250, 220],
    ],
  ]) {
    const camera = initialCamera(boxes, 390, 720);
    assert.equal(camera.z, 1);
    if (boxes.length)
      assert.ok(
        edgeHints(boxes, camera, { width: 390, height: 720 }).length <
          boxes.length,
      );
  }
});
test("map includes distant cards and the moving viewport at every zoom", () => {
  const boxes = [
    [-600, 10, -420, 110],
    [1700, 820, 1900, 1090],
  ];
  for (const z of [0.5, 1, 4]) {
    const { x, y, w, h, tx, ty, scale } = mapFrame(
      boxes,
      { x: 123, y: -925, z },
      { width: 390, height: 720 },
    );
    for (const [l, t, r, b] of [...boxes, [x, y, x + w, y + h]]) {
      assert.ok(l * scale + tx >= 5 && r * scale + tx <= 115);
      assert.ok(t * scale + ty >= 5 && b * scale + ty <= 75);
    }
    assert.equal(w, 390 / z);
    assert.equal(h, 720 / z);
  }
});
