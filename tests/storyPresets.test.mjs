import test from "node:test";
import assert from "node:assert/strict";
import { STORY_PRESETS, buildStoryPreset } from "../src/lib/storyPresets.mjs";

test("all Story presets build valid 1080x1920 single-slide projects", () => {
  const posts = [
    { id: "1", type: "Note", text: "Hey!", author: "Maya", style: { paper: "#ffe594", ink: "#111" } },
    { id: "2", type: "Voice", text: "Audio clip", author: "Leo", seconds: 14 },
  ];
  for (const mode of STORY_PRESETS) {
    let n = 0;
    const p = buildStoryPreset(mode, {
      posts,
      initialPost: posts[0],
      handle: "armaan",
      inviteUrl: "https://example.com/w/armaan?guest=1",
      makeId: () => "sp-" + ++n,
    });
    assert.equal(p.height, 1920);
    assert.equal(p.count, 1);
    assert.ok(Array.isArray(p.layers));
    assert.equal(new Set(p.layers.map((l) => l.id)).size, p.layers.length);
  }
});

test("Invite preset includes QR code and Recap includes counts", () => {
  const posts = [{ id: "1", type: "Photo", src: "x", author: "Sam" }];
  const inv = buildStoryPreset("Invite", {
    handle: "armaan",
    inviteUrl: "https://example.com/w/armaan?guest=1",
  });
  assert.ok(inv.layers.some((l) => l.type === "qr"));
  const rec = buildStoryPreset("Recap", { posts, handle: "armaan" });
  assert.ok(rec.layers.some((l) => l.text === "1"));
  assert.ok(rec.layers.some((l) => l.text.includes("PHOTO")));
});
