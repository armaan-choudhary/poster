import test from "node:test";
import assert from "node:assert/strict";
import { boardCards, gridPositions } from "../src/lib/boardLayout.mjs";

const posts = Array.from({ length: 14 }, (_, i) => ({ id: "p" + i }));
const wide = { width: 1892, height: 860 };

test("wide walls fit fourteen memories in two rows, phones use fewer columns", () => {
  const desktop = boardCards(posts, {}, wide);
  assert.equal(desktop.filter(c => c.y === 0).length, 7);
  assert.equal(new Set(desktop.map(c => c.y)).size, 2);
  const mobile = boardCards(posts, {}, { width: 390, height: 700 });
  assert.ok(mobile.filter(c => c.y === 0).length <= 3);
});

test("tidying respects tall cards and centers a partial row", () => {
  const grid = Object.values(gridPositions(posts.slice(0, 13), wide, { p0: 410 }));
  const last = grid.filter(c => c.y === grid.at(-1).y);
  assert.ok(last[0].y >= 450);
  assert.equal(last[0].x + last.at(-1).x, Math.max(...grid.map(c => c.x)));
});

test("saved positions stay fixed and new cards use open columns", () => {
  const saved = { p0: { x: 0, y: 0, angle: 0 }, p1: { x: 460, y: 800 } };
  const cards = boardCards(posts, saved, wide);
  assert.equal(cards[1].x, 460);
  assert.equal(cards[1].y, 800);
  assert.equal(cards[2].x, 285);
  assert.equal(cards[2].y, 0);
});
