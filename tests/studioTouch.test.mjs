import test from "node:test";
import assert from "node:assert/strict";
import {
  LONG_PRESS_MOVE_PX,
  computeCanvasPinchZoom,
  dismissGestureHint,
  isGestureHintDismissed,
  nextGestureState,
  shouldCancelLongPress,
} from "../src/lib/studioTouch.mjs";

test("nextGestureState handles pressing, moving, pinching, and cropping transitions", () => {
  assert.equal(
    nextGestureState("idle", { type: "pointer-down", pointerCount: 1, allowLongPress: true, onLayer: true }),
    "pressing",
  );
  assert.equal(
    nextGestureState("pressing", { type: "pointer-move", distance: LONG_PRESS_MOVE_PX }),
    "moving",
  );
  assert.equal(
    nextGestureState("pressing", { type: "pointer-down", pointerCount: 2, onLayer: false }),
    "pinching-canvas",
  );
  assert.equal(
    nextGestureState("moving", { type: "crop-enter" }),
    "cropping",
  );
  assert.equal(
    nextGestureState("cropping", { type: "pointer-up", pointerCount: 0 }),
    "cropping",
  );
  assert.equal(
    nextGestureState("cropping", { type: "crop-exit" }),
    "idle",
  );
});

test("shouldCancelLongPress respects threshold", () => {
  assert.equal(shouldCancelLongPress(0, 0, 5, 5), false);
  assert.equal(shouldCancelLongPress(0, 0, 9, 0), true);
});

test("computeCanvasPinchZoom zooms around midpoint and clamps limits", () => {
  const res = computeCanvasPinchZoom({
    startZoom: 1,
    startDistance: 100,
    nextDistance: 200,
    minZoom: 0.4,
    maxZoom: 2.5,
    midClientX: 200,
    midClientY: 150,
    containerLeft: 100,
    containerTop: 50,
    startScrollLeft: 0,
    startScrollTop: 0,
  });
  assert.equal(res.zoom, 2);
  assert.equal(res.scrollLeft, 100);
  assert.equal(res.scrollTop, 100);
});

test("gesture hint dismissal persists cleanly", () => {
  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
  };
  assert.equal(isGestureHintDismissed(storage), false);
  dismissGestureHint(storage);
  assert.equal(isGestureHintDismissed(storage), true);
});
