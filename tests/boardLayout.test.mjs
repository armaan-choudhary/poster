import test from "node:test";
import assert from "node:assert/strict";
import {
  boardCards,
  gridPositions,
  timelinePositions,
  scrapbookPositions,
  columnPositions,
  starredPositions,
} from "../src/lib/boardLayout.mjs";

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

test("timeline sorts chronologically in viewport-fitted rows with alternating wave", () => {
  const dated = [
    { id: "late", created: "2026-05-03T00:00:00Z" },
    { id: "early", created: "2026-05-01T00:00:00Z" },
    { id: "mid", created: "2026-05-02T00:00:00Z" },
  ];
  const pos = timelinePositions(dated, wide);
  assert.ok(pos.early.x < pos.mid.x && pos.mid.x < pos.late.x);
  assert.notEqual(pos.early.y, pos.mid.y);
  // On 14 cards on a wide screen, timeline wraps into rows instead of one long strip
  const many = posts.map((p, i) => ({
    ...p,
    created: new Date(Date.UTC(2026, 4, i + 1)).toISOString(),
  }));
  const wrapped = timelinePositions(many, wide);
  assert.ok(new Set(Object.values(wrapped).map((o) => Math.round(o.y / 100))).size >= 2);
});

test("scrapbook clusters cards deterministically and fits viewport aspect", () => {
  const a = scrapbookPositions(posts.slice(0, 8), wide);
  const b = scrapbookPositions(posts.slice(0, 8), wide);
  assert.deepEqual(a, b);
  assert.ok(new Set(Object.values(a).map((o) => o.angle)).size >= 3);
  const desktop = scrapbookPositions(posts, wide);
  const mobile = scrapbookPositions(posts, { width: 390, height: 700 });
  const spanX = (m) => Math.max(...Object.values(m).map((o) => o.x)) - Math.min(...Object.values(m).map((o) => o.x));
  assert.ok(spanX(desktop) > spanX(mobile));
});

test("columns group memories by type and split tall groups to fit viewport", () => {
  const mixed = [
    { id: "n1", type: "Note" },
    { id: "d1", type: "Doodle" },
    { id: "n2", type: "Note" },
    { id: "d2", type: "Doodle" },
  ];
  const pos = columnPositions(mixed, { width: 620, height: 900 }, { n1: 300 });
  assert.equal(pos.n1.x, pos.n2.x);
  assert.equal(pos.d1.x, pos.d2.x);
  assert.ok(pos.d1.x > pos.n1.x);
  assert.ok(pos.n2.y >= 336);
  // 10 Notes on a wide screen split into multiple sub-columns rather than a giant tower
  const skewed = [
    ...Array.from({ length: 10 }, (_, i) => ({ id: "n" + i, type: "Note" })),
    { id: "p0", type: "Photo" },
  ];
  const skPos = columnPositions(skewed, wide);
  const noteCols = new Set(Array.from({ length: 10 }, (_, i) => skPos["n" + i].x));
  assert.ok(noteCols.size >= 2);
});

test("starred spotlight places favorites above and larger than remaining cards", () => {
  const sample = posts.slice(0, 6);
  const pos = starredPositions(sample, new Set(["p2", "p5"]), wide);
  assert.ok(pos.p2.scale > 1 && pos.p5.scale > 1);
  assert.ok(pos.p2.y < pos.p0.y && pos.p5.y < pos.p1.y);
  assert.ok(pos.p2.z > pos.p0.z);
  // Falls back cleanly to grid when no stars exist
  assert.deepEqual(
    starredPositions(sample, new Set(), wide),
    gridPositions(sample, wide),
  );
});
