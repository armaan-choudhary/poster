import test from "node:test";
import assert from "node:assert/strict";
import {
  distributeLayers,
  formatDateStamp,
  groupLayers,
  moveLayerIndex,
  shuffleLook,
  ungroupLayers,
} from "../src/lib/postPhase3.mjs";

test("distributeLayers spaces 3+ layers evenly along x or y", () => {
  const layers = [
    { id: "a", x: 100, y: 100 },
    { id: "b", x: 150, y: 120 },
    { id: "c", x: 500, y: 700 },
  ];
  const hx = distributeLayers(layers, ["a", "b", "c"], "x");
  assert.deepEqual(hx.map((l) => l.x), [100, 300, 500]);
  const vy = distributeLayers(layers, ["a", "b", "c"], "y");
  assert.deepEqual(vy.map((l) => l.y), [100, 400, 700]);
});

test("groupLayers and ungroupLayers assign and clear groupId together", () => {
  const layers = [
    { id: "a" },
    { id: "b" },
    { id: "c" },
  ];
  const grouped = groupLayers(layers, ["a", "b"], "grp-1");
  assert.equal(grouped[0].groupId, "grp-1");
  assert.equal(grouped[1].groupId, "grp-1");
  assert.equal(grouped[2].groupId, undefined);

  const ungrouped = ungroupLayers(grouped, ["a"]);
  assert.equal(ungrouped[0].groupId, undefined);
  assert.equal(ungrouped[1].groupId, undefined);
});

test("moveLayerIndex reorders layers safely", () => {
  const layers = [{ id: "1" }, { id: "2" }, { id: "3" }];
  assert.deepEqual(moveLayerIndex(layers, 0, 2).map((l) => l.id), ["2", "3", "1"]);
  assert.deepEqual(moveLayerIndex(layers, 2, 0).map((l) => l.id), ["3", "1", "2"]);
});

test("formatDateStamp formats ISO timestamps in 35mm style", () => {
  assert.equal(formatDateStamp("2026-12-30T12:00:00Z"), "'26 12 30");
  assert.equal(formatDateStamp(""), "");
  assert.equal(formatDateStamp("not-a-date"), "");
});

test("shuffleLook picks a new cohesive combo and honors seedColor", () => {
  const next = shuffleLook("#f6ead6");
  assert.notEqual(next.bg.toLowerCase(), "#f6ead6");
  assert.ok(next.font && next.ink && next.accent);
  const seeded = shuffleLook("#111111", "#224466");
  assert.equal(seeded.bg, "#224466");
  assert.equal(seeded.ink, "#faf3df");
});
