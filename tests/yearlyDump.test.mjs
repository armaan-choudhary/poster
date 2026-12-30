import test from "node:test";
import assert from "node:assert/strict";
import { MONTHS, bucketByMonth, buildYearlyDump } from "../src/lib/yearlyDump.mjs";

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
    makeId: () => "yd-" + ++n,
  });
  assert.equal(dump.count, 14);
  assert.equal(dump.independent, false);
  assert.equal(dump.name, "2026 dump");
  for (const m of MONTHS) {
    assert.ok(dump.layers.some((l) => l.type === "text" && l.text === m));
  }
  assert.ok(dump.layers.some((l) => l.type === "photo" && l.src === null));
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
