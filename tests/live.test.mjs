import test from "node:test";
import assert from "node:assert/strict";
import { sameFeed } from "../src/lib/live.mjs";

test("live checks ignore row order but catch additions, replacements and visibility changes", () => {
  const a = { id: "a", published: true },
    b = { id: "b", published: false };
  const wall = { mine: true, locked: false, posts: [a, b] };
  assert.equal(sameFeed(wall, { ...wall, posts: [b, a] }), true);
  for (const changed of [
    { posts: [a] },
    { posts: [a, b, { id: "c" }] },
    { posts: [a, { id: "c" }] },
    { posts: [a, { ...b, published: true }] },
    { mine: false },
    { locked: true },
  ])
    assert.equal(sameFeed(wall, { ...wall, ...changed }), false);
  assert.equal(sameFeed({ mine: false }, { mine: false, posts: [] }), false);
});
