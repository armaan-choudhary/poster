import test from "node:test";
import assert from "node:assert/strict";
import {
  formatComboTokens,
  formatShortcutText,
  getDigitFromEvent,
  getModifierLabels,
  getShortcutGroups,
  isEditableTarget,
  isHelpShortcut,
  isInteractiveTarget,
  isMacPlatform,
  matchesKey,
  toAriaKeyShortcuts,
} from "../src/lib/shortcuts.mjs";

function mockElement(tagName, attrs = {}, opts = {}) {
  const map = new Map(Object.entries(attrs));
  return {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    isContentEditable: Boolean(opts.isContentEditable),
    getAttribute(name) {
      return map.has(name) ? map.get(name) : null;
    },
    closest(selector) {
      if (opts.closestMatch) {
        return opts.closestMatch(selector);
      }
      const tags = selector.split(",").map((s) => s.trim().toLowerCase());
      const tag = tagName.toLowerCase();
      if (tags.includes(tag)) return this;
      if (tag === "a" && map.has("href") && tags.includes("a[href]")) return this;
      if (
        map.has("contenteditable") &&
        tags.some((t) => t.startsWith("[contenteditable"))
      ) {
        return this;
      }
      return null;
    },
  };
}

test("isMacPlatform detects Mac/iOS vs other platforms", () => {
  assert.equal(isMacPlatform({ platform: "MacIntel" }), true);
  assert.equal(isMacPlatform({ userAgentData: { platform: "macOS" } }), true);
  assert.equal(isMacPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" }), true);
  assert.equal(isMacPlatform({ platform: "Linux x86_64" }), false);
  assert.equal(isMacPlatform({ platform: "Win32" }), false);
  assert.equal(isMacPlatform(null), false);
});

test("modifier labels and formatting are platform-aware", () => {
  assert.deepEqual(getModifierLabels(true), {
    mod: "⌘",
    ctrl: "⌃",
    meta: "⌘",
    alt: "⌥",
    shift: "⇧",
  });
  assert.deepEqual(getModifierLabels(false), {
    mod: "Ctrl",
    ctrl: "Ctrl",
    meta: "Meta",
    alt: "Alt",
    shift: "Shift",
  });

  assert.deepEqual(formatComboTokens("Mod+Shift+Z", true), ["⌘", "⇧", "Z"]);
  assert.deepEqual(formatComboTokens("Mod+Shift+Z", false), ["Ctrl", "Shift", "Z"]);
  assert.deepEqual(formatComboTokens("Alt+1", true), ["⌥", "1"]);
  assert.deepEqual(formatComboTokens("Alt+1", false), ["Alt", "1"]);
  assert.equal(formatShortcutText("Mod+S", true), "⌘S");
  assert.equal(formatShortcutText("Mod+S", false), "Ctrl+S");
  assert.equal(formatShortcutText("Alt+7", false), "Alt+7");
  assert.equal(formatShortcutText("Alt+7", true), "⌥7");
});

test("toAriaKeyShortcuts expands Mod and normalizes keys", () => {
  assert.equal(toAriaKeyShortcuts("Alt+1"), "Alt+1");
  assert.equal(toAriaKeyShortcuts("Mod+S"), "Control+s Meta+s");
  assert.equal(toAriaKeyShortcuts(["Mod+Shift+Z", "Mod+Y"]), "Control+Shift+z Meta+Shift+z Control+y Meta+y");
  assert.equal(toAriaKeyShortcuts("F"), "f");
  assert.equal(toAriaKeyShortcuts("Space"), "Space");
});

test("isEditableTarget detects inputs, textareas, selects, and contenteditable descendants", () => {
  assert.equal(isEditableTarget(null), false);
  assert.equal(isEditableTarget(mockElement("div")), false);
  assert.equal(isEditableTarget(mockElement("button")), false);
  assert.equal(isEditableTarget(mockElement("input")), true);
  assert.equal(isEditableTarget(mockElement("textarea")), true);
  assert.equal(isEditableTarget(mockElement("select")), true);
  assert.equal(isEditableTarget(mockElement("div", { contenteditable: "true" })), true);
  assert.equal(isEditableTarget(mockElement("div", { contenteditable: "" })), true);
  assert.equal(isEditableTarget(mockElement("div", { contenteditable: "false" })), false);

  const editableParent = mockElement("div", { contenteditable: "true" });
  const childSpan = mockElement("span", {}, {
    isContentEditable: true,
    closestMatch: (sel) => (sel.includes("contenteditable") ? editableParent : null),
  });
  assert.equal(isEditableTarget(childSpan), true);

  const textNode = { nodeType: 3, parentElement: mockElement("textarea") };
  assert.equal(isEditableTarget(textNode), true);
});

test("isInteractiveTarget recognizes buttons and links", () => {
  assert.equal(isInteractiveTarget(mockElement("button")), true);
  assert.equal(isInteractiveTarget(mockElement("a", { href: "/w/demo" })), true);
  assert.equal(isInteractiveTarget(mockElement("a")), false);
  assert.equal(isInteractiveTarget(mockElement("div")), false);
});

test("getDigitFromEvent handles Digit/Numpad codes even with macOS Option symbols", () => {
  assert.equal(getDigitFromEvent({ code: "Digit1", key: "¡" }), "1");
  assert.equal(getDigitFromEvent({ code: "Numpad7", key: "7" }), "7");
  assert.equal(getDigitFromEvent({ code: "", key: "4" }), "4");
  assert.equal(getDigitFromEvent({ code: "KeyA", key: "a" }), null);
});

test("matchesKey respects modifiers, shift, repeats, defaultPrevented, and codes", () => {
  // Exact Alt+digit matching via e.code (macOS Option+1 sends ¡)
  assert.equal(
    matchesKey(
      { key: "¡", code: "Digit1", altKey: true, ctrlKey: false, metaKey: false, shiftKey: false },
      { key: "1", alt: true, ignoreRepeat: true },
    ),
    true,
  );
  // Rejects extra modifiers
  assert.equal(
    matchesKey(
      { key: "v", code: "KeyV", altKey: false, ctrlKey: true, metaKey: false, shiftKey: false },
      { key: "v" },
    ),
    false,
  );
  // Respects mod (Ctrl or Cmd)
  assert.equal(
    matchesKey(
      { key: "s", code: "KeyS", metaKey: true, ctrlKey: false, altKey: false, shiftKey: false },
      { key: "s", mod: true },
    ),
    true,
  );
  assert.equal(
    matchesKey(
      { key: "Z", code: "KeyZ", ctrlKey: true, metaKey: false, altKey: false, shiftKey: true },
      { key: "z", mod: true, shift: true },
    ),
    true,
  );
  // Respects ignoreRepeat and defaultPrevented
  assert.equal(
    matchesKey(
      { key: "f", code: "KeyF", repeat: true, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false },
      { key: "f", ignoreRepeat: true },
    ),
    false,
  );
  assert.equal(
    matchesKey(
      { key: "f", code: "KeyF", defaultPrevented: true, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false },
      { key: "f" },
    ),
    false,
  );
  // Bracket matching with Shift
  assert.equal(
    matchesKey(
      { key: "{", code: "BracketLeft", shiftKey: true, altKey: false, ctrlKey: false, metaKey: false },
      { code: "BracketLeft", key: "[", shift: true },
    ),
    true,
  );
});

test("isHelpShortcut matches ? and Shift+/ without modifiers", () => {
  assert.equal(isHelpShortcut({ key: "?", code: "Slash", shiftKey: true }), true);
  assert.equal(isHelpShortcut({ key: "?", code: "", shiftKey: false }), true);
  assert.equal(isHelpShortcut({ key: "/", code: "Slash", shiftKey: true }), true);
  assert.equal(isHelpShortcut({ key: "/", code: "Slash", shiftKey: false }), false);
  assert.equal(isHelpShortcut({ key: "?", code: "Slash", shiftKey: true, ctrlKey: true }), false);
  assert.equal(isHelpShortcut({ key: "?", code: "Slash", shiftKey: true, repeat: true }), false);
  assert.equal(isHelpShortcut({ key: "?", code: "Slash", shiftKey: true, defaultPrevented: true }), false);
});

test("getShortcutGroups returns context-appropriate groups and omits global nav in Studio", () => {
  const studioGroups = getShortcutGroups("studio");
  const studioIds = studioGroups.map((g) => g.id);
  assert.deepEqual(studioIds, ["studioTools", "studioCanvas", "studioProject"]);
  assert.equal(studioIds.includes("global"), false);

  const wallGroups = getShortcutGroups("wall");
  assert.equal(wallGroups[0].id, "wall");
  assert.equal(wallGroups[1].id, "global");

  const memoriesGroups = getShortcutGroups("memories");
  assert.equal(memoriesGroups[0].id, "memories");
  assert.equal(memoriesGroups[1].id, "global");

  const replayGroups = getShortcutGroups("replay");
  assert.equal(replayGroups[0].id, "replay");
  assert.equal(replayGroups[1].id, "global");

  const detailGroups = getShortcutGroups("memoryDetail");
  assert.equal(detailGroups[0].id, "memoryDetail");
  assert.equal(detailGroups.some((g) => g.id === "global"), false);

  const settingsGroups = getShortcutGroups("settings");
  assert.deepEqual(settingsGroups.map((g) => g.id), ["global"]);
});
