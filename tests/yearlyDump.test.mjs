import test from "node:test";
import assert from "node:assert/strict";
import {
  MONTHS,
  MONTH_SHORT,
  YEARLY_STYLES,
  bucketByMonth,
  buildYearGridDump,
  buildYearlyDump,
  randomizeYearlyDump,
} from "../src/lib/yearlyDump.mjs";

test("bucketByMonth groups posts strictly for the selected year", () => {
  const posts = [
    { id: "1", created: "2026-01-15T10:00:00Z", type: "Note", text: "Jan" },
    { id: "2", created: "2026-12-01T10:00:00Z", type: "Note", text: "Dec" },
    { id: "3", created: "2025-12-01T10:00:00Z", type: "Note", text: "Old" },
  ];
  const b = bucketByMonth(posts, 2026);
  assert.equal(b[0].length, 1);
  assert.equal(b[11].length, 1);
  assert.equal(b.flat().length, 2);
});

test("buildYearlyDump creates 14 seamless slides with cover, Jan-Dec timeline, and outro", () => {
  let n = 0;
  const dump = buildYearlyDump({
    year: 2026,
    handle: "armaan",
    style: "Scrapbook",
    includeCoverOutro: true,
    includeEmpty: true,
    height: 1350,
    seed: 42,
    makeId: () => "yd-" + ++n,
  });
  assert.equal(dump.count, 14);
  assert.equal(dump.independent, false);
  assert.equal(dump.name, "2026 dump");
  for (const m of MONTHS) {
    assert.ok(dump.layers.some((l) => l.type === "text" && l.text.toLowerCase() === m.toLowerCase()));
  }
  assert.ok(dump.layers.some((l) => l.type === "photo" && l.src === null));
  // Verify distinct per-month backgrounds and varied photo counts across slides
  assert.ok(new Set(Object.values(dump.slideBg)).size >= 8);
  const perMonthCounts = [];
  for (let p = 1; p <= 12; p++) {
    perMonthCounts.push(
      dump.layers.filter((l) => l.type === "photo" && Math.floor(l.x / 1080) === p).length,
    );
  }
  assert.ok(new Set(perMonthCounts).size >= 3);
});

test("buildYearlyDump produces different layouts for different seeds", () => {
  let n = 0;
  const a = buildYearlyDump({ year: 2026, seed: 101, makeId: () => "a-" + ++n });
  const b = buildYearlyDump({ year: 2026, seed: 9999, makeId: () => "b-" + ++n });
  const sig = (d) => d.layers.filter((l) => l.type === "photo").map((l) => `${Math.round(l.x)}:${Math.round(l.w)}`).join(",");
  assert.notEqual(sig(a), sig(b));
});

test("randomizeYearlyDump preserves user-dropped photos across a new seed", () => {
  let n = 0;
  const base = buildYearlyDump({ year: 2026, seed: 10, makeId: () => "r-" + ++n });
  const janSlot = base.layers.find((l) => l.type === "photo" && Math.floor(l.x / 1080) === 1);
  janSlot.src = "data:image/png;base64,KEEPME";
  const rerolled = randomizeYearlyDump(base, { seed: 777, makeId: () => "n-" + ++n });
  assert.ok(rerolled.layers.some((l) => l.type === "photo" && Math.floor(l.x / 1080) === 1 && l.src === "data:image/png;base64,KEEPME"));
  assert.ok(rerolled.yearlyDump);
});

test("buildYearlyDump can skip empty months and fill real memories", () => {
  const posts = [
    { id: "a", created: "2026-03-10T10:00:00Z", type: "Voice", text: "Spring clip", author: "Maya", seconds: 9 },
    { id: "b", created: "2026-07-22T10:00:00Z", type: "Photo", src: "data:image/png;base64,xx", author: "Leo" },
  ];
  let n = 0;
  const dump = buildYearlyDump({
    year: 2026,
    posts,
    style: "Film",
    includeCoverOutro: false,
    includeEmpty: false,
    useWallMemories: true,
    makeId: () => "yd-" + ++n,
  });
  assert.equal(dump.count, 2);
  assert.ok(dump.layers.some((l) => l.type === "cassette"));
  assert.ok(dump.layers.some((l) => l.type === "photo" && l.src === "data:image/png;base64,xx"));
});

test("buildYearGridDump puts all 12 labeled months on a single slide and preserves photos on randomize", () => {
  let n = 0;
  const grid = buildYearGridDump({
    year: 2026,
    handle: "armaan",
    style: "Scrapbook",
    height: 1920,
    seed: 55,
    makeId: () => "g-" + ++n,
  });
  assert.equal(grid.count, 1);
  assert.equal(grid.yearlyDump.format, "grid");
  const photoSlots = grid.layers.filter((l) => l.type === "photo");
  assert.equal(photoSlots.length, 12);
  for (const m of MONTH_SHORT) {
    assert.ok(grid.layers.some((l) => l.type === "text" && l.text.includes(m)));
  }
  photoSlots[3].src = "data:image/png;base64,APR";
  const rolled = randomizeYearlyDump(grid, { seed: 99, makeId: () => "gr-" + ++n });
  assert.equal(rolled.count, 1);
  assert.equal(rolled.layers.filter((l) => l.type === "photo")[3].src, "data:image/png;base64,APR");
});

test("all YEARLY_STYLES build valid grid and carousel dumps", () => {
  assert.ok(YEARLY_STYLES.length >= 8);
  for (const style of YEARLY_STYLES) {
    let n = 0;
    const grid = buildYearGridDump({
      year: 2026,
      style,
      height: 1350,
      seed: 12,
      makeId: () => `${style}-g-${++n}`,
    });
    assert.equal(grid.count, 1);
    assert.equal(grid.layers.filter((l) => l.type === "photo").length, 12);

    const carousel = buildYearlyDump({
      year: 2026,
      style,
      height: 1350,
      seed: 12,
      makeId: () => `${style}-c-${++n}`,
    });
    assert.equal(carousel.count, 14);
    assert.ok(carousel.bg);
  }
});
