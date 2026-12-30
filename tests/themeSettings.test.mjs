import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAppearancePayload,
  buildGuestFormPayload,
  mergeThemePayload,
  normalizeTheme,
  MEMORY_TYPES,
} from "../src/lib/themeSettings.mjs";

const fullTheme = {
  name: "Custom",
  dim: 42,
  image: "data:image/jpeg;base64,/9j/abc",
  title: "Maya's 22nd",
  welcome: "Leave a note!",
  prompt: "Best trip?",
  thanks: "See you soon!",
  accent: "#6ec7ff",
  types: ["Note", "Photo"],
  guestBg: true,
  requireName: true,
};

test("buildAppearancePayload preserves all guest form fields", () => {
  const next = buildAppearancePayload(fullTheme, { name: "Arcade", dim: 60 });
  assert.equal(next.name, "Arcade");
  assert.equal(next.dim, 60);
  assert.equal(next.image, null);
  assert.equal(next.title, "Maya's 22nd");
  assert.equal(next.welcome, "Leave a note!");
  assert.equal(next.prompt, "Best trip?");
  assert.equal(next.thanks, "See you soon!");
  assert.equal(next.accent, "#6ec7ff");
  assert.deepEqual(next.types, ["Note", "Photo"]);
  assert.equal(next.guestBg, true);
  assert.equal(next.requireName, true);
});

test("buildGuestFormPayload preserves appearance fields including custom image", () => {
  const next = buildGuestFormPayload(fullTheme, {
    title: "Updated title",
    welcome: "",
    accent: "#f17b45",
    types: MEMORY_TYPES,
    guestBg: false,
    requireName: false,
  });
  assert.equal(next.name, "Custom");
  assert.equal(next.dim, 42);
  assert.equal(next.image, "data:image/jpeg;base64,/9j/abc");
  assert.equal(next.title, "Updated title");
  assert.equal("welcome" in next, false);
  assert.equal(next.prompt, "Best trip?");
  assert.equal(next.thanks, "See you soon!");
  assert.equal("accent" in next, false);
  assert.equal("types" in next, false);
  assert.equal("guestBg" in next, false);
  assert.equal("requireName" in next, false);
});

test("clearing optional guest fields removes them from payload", () => {
  const next = buildGuestFormPayload(fullTheme, {
    title: "   ",
    welcome: "",
    prompt: "  ",
    thanks: "",
  });
  assert.equal("title" in next, false);
  assert.equal("welcome" in next, false);
  assert.equal("prompt" in next, false);
  assert.equal("thanks" in next, false);
});

test("switching away from Custom drops image; keeping Custom keeps image", () => {
  const kept = buildAppearancePayload(fullTheme, { dim: 15 });
  assert.equal(kept.name, "Custom");
  assert.equal(kept.dim, 15);
  assert.equal(kept.image, fullTheme.image);

  const cleared = mergeThemePayload(fullTheme, { name: "Garden" });
  assert.equal(cleared.name, "Garden");
  assert.equal(cleared.image, null);
});

test("normalizeTheme fills safe defaults", () => {
  const norm = normalizeTheme({});
  assert.equal(norm.name, "Rooftops");
  assert.equal(norm.dim, 20);
  assert.equal(norm.image, null);
  assert.deepEqual(norm.types, MEMORY_TYPES);
  assert.equal(norm.guestBg, false);
  assert.equal(norm.requireName, false);
});
