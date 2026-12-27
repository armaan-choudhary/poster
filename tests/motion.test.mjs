import test from "node:test";
import assert from "node:assert/strict";
import { animateView } from "../src/lib/motion.mjs";

const start = { x: 0, y: 0, z: 1 },
  end = { x: 200, y: -300, z: 0.5 };
function clock(t) {
  let frame;
  globalThis.requestAnimationFrame = (fn) => {
    frame = fn;
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {
    frame = null;
  };
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  return (ms) => frame?.(ms);
}
test("wall navigation moves through intermediate positions and arrives exactly", (t) => {
  const step = clock(t);
  let current;
  animateView(start, end, (v) => (current = v));
  step(5);
  assert.deepEqual(current, start);
  step(170);
  assert.ok(
    current.x > 0 &&
      current.x < 200 &&
      current.y < 0 &&
      current.z < 1 &&
      current.z > 0.5,
  );
  step(600);
  assert.deepEqual(current, end);
});
test("interrupting a glide prevents any later movement", (t) => {
  const step = clock(t);
  let current;
  const stop = animateView(start, end, (v) => (current = v));
  step(0);
  step(100);
  const interrupted = current;
  stop();
  step(600);
  assert.equal(current, interrupted);
});
test("reduced motion immediately sets the final camera", (t) => {
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => delete globalThis.matchMedia);
  let current;
  animateView(start, end, (v) => (current = v));
  assert.deepEqual(current, end);
});
