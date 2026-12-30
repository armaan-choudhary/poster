import test from "node:test";
import assert from "node:assert/strict";
import {
  alignLayers,
  boundsOf,
  distributeLayersAdvanced,
  loadSnapSettings,
  saveSnapSettings,
  snapMove,
} from "../src/lib/studioAlign.mjs";

test("boundsOf computes rotated axis-aligned bounding box", () => {
  const b = boundsOf({ x: 200, y: 150, w: 100, h: 40, angle: 90 });
  assert.ok(Math.abs(b.w - 40) < 0.01);
  assert.ok(Math.abs(b.h - 100) < 0.01);
  assert.ok(Math.abs(b.left - 180) < 0.01);
  assert.ok(Math.abs(b.bottom - 200) < 0.01);
});

test("alignLayers handles slide, bounds, key-layer, and skips locked", () => {
  const layers = [
    { id: "a", x: 100, y: 200, w: 100, h: 100, angle: 0 },
    { id: "b", x: 400, y: 300, w: 100, h: 100, angle: 0 },
    { id: "c", x: 700, y: 500, w: 100, h: 100, angle: 0, locked: true },
  ];

  // Bounds align left
  const leftAligned = alignLayers(layers, ["a", "b", "c"], "left", { reference: "bounds" });
  assert.equal(leftAligned[0].x, 100);
  assert.equal(leftAligned[1].x, 100);
  assert.equal(leftAligned[2].x, 700); // locked skipped

  // Key layer align centerX to "b"
  const keyAligned = alignLayers(layers, ["a", "b"], "centerX", {
    reference: "key",
    keyId: "b",
  });
  assert.equal(keyAligned[0].x, 400);
  assert.equal(keyAligned[1].x, 400);

  // Single layer align to slide
  const slideAligned = alignLayers(layers, ["a"], "center", {
    height: 1000,
    count: 1,
    reference: "slide",
  });
  assert.equal(slideAligned[0].x, 540);
  assert.equal(slideAligned[0].y, 500);
});

test("distributeLayersAdvanced spaces equal gaps even with different widths", () => {
  const layers = [
    { id: "a", x: 100, y: 100, w: 100, h: 50, angle: 0 }, // 50..150
    { id: "b", x: 250, y: 100, w: 200, h: 50, angle: 0 }, // 150..350
    { id: "c", x: 600, y: 100, w: 100, h: 50, angle: 0 }, // 550..650
  ];
  // Total span = 50..650 = 600; total width = 400; equal gap = 100
  const out = distributeLayersAdvanced(layers, ["a", "b", "c"], "x", "gaps");
  assert.equal(out[0].x, 100); // 50..150
  assert.equal(out[1].x, 350); // 250..450
  assert.equal(out[2].x, 600); // 550..650
});

test("snapMove snaps to smart guides before grid and honors bypass", () => {
  const moving = boundsOf({ x: 536, y: 103, w: 100, h: 100, angle: 0 });
  const res = snapMove(moving, [], {
    count: 1,
    height: 1000,
    smartGuides: true,
    gridSnap: true,
    gridSize: 16,
    strength: "medium",
    factor: 1,
  });
  assert.equal(res.dx, 4); // snaps cx 536 -> 540
  assert.ok(res.lines.some((l) => l.axis === "x" && l.value === 540));

  const bypassed = snapMove(moving, [], {
    count: 1,
    height: 1000,
    smartGuides: true,
    gridSnap: true,
    bypass: true,
  });
  assert.equal(bypassed.dx, 0);
  assert.equal(bypassed.lines.length, 0);
});

test("snapMove emits equal spacing brackets when centered between two peers", () => {
  const peers = [
    { id: "p1", x: 150, y: 300, w: 100, h: 100, angle: 0 }, // right = 200
    { id: "p2", x: 550, y: 300, w: 100, h: 100, angle: 0 }, // left = 500
  ];
  const moving = boundsOf({ x: 350, y: 300, w: 100, h: 100, angle: 0 }); // 300..400 => gaps 100, 100
  const res = snapMove(moving, peers, { count: 1, height: 1000, smartGuides: true });
  assert.equal(res.spacing.length, 2);
  assert.equal(res.spacing[0].gap, 100);
});

test("snap settings save and load with safe defaults", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };
  saveSnapSettings({ smartGuides: false, gridSnap: true, gridSize: 24, strength: "large" }, storage);
  const loaded = loadSnapSettings(storage);
  assert.deepEqual(loaded, { smartGuides: false, gridSnap: true, gridSize: 24, strength: "large" });
});
