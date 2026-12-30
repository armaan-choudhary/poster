export const OWNER_NAV_SHORTCUTS = [
  { key: "1", id: "wall", label: "Wall" },
  { key: "2", id: "memories", label: "Memories" },
  { key: "3", id: "studio", label: "Studio" },
  { key: "4", id: "replay", label: "Replay" },
  { key: "5", id: "share", label: "Share & invite" },
  { key: "6", id: "appearance", label: "Appearance" },
  { key: "7", id: "audio", label: "Audio" },
  { key: "8", id: "settings", label: "Settings" },
];

export const STUDIO_TOOL_SHORTCUTS = [
  { key: "1", id: "Design", label: "Design" },
  { key: "2", id: "Photos", label: "Photos" },
  { key: "3", id: "Text", label: "Text" },
  { key: "4", id: "Stickers", label: "Stickers" },
  { key: "5", id: "Draw", label: "Draw" },
  { key: "6", id: "Threads", label: "Threads" },
  { key: "7", id: "Layers", label: "Layers" },
];

export const BOARD_MODE_SHORTCUTS = [
  { key: "v", id: "Move", label: "Move" },
  { key: "e", id: "Edit", label: "Edit" },
  { key: "d", id: "Draw", label: "Draw" },
  { key: "t", id: "Thread", label: "Thread" },
  { key: "s", id: "Stickers", label: "Stickers" },
];

export function isMacPlatform(nav = typeof navigator !== "undefined" ? navigator : null) {
  if (!nav) return false;
  const raw =
    nav.userAgentData?.platform ||
    nav.platform ||
    nav.userAgent ||
    "";
  return /mac|iphone|ipad|ipod/i.test(String(raw));
}

export function getModifierLabels(mac = isMacPlatform()) {
  if (mac) {
    return {
      mod: "⌘",
      ctrl: "⌃",
      meta: "⌘",
      alt: "⌥",
      shift: "⇧",
    };
  }
  return {
    mod: "Ctrl",
    ctrl: "Ctrl",
    meta: "Meta",
    alt: "Alt",
    shift: "Shift",
  };
}

const KEY_LABELS = {
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
  Escape: "Esc",
  Delete: "Del",
  Backspace: "Backspace",
  PageUp: "PgUp",
  PageDown: "PgDn",
  Space: "Space",
};

/**
 * Convert a canonical combo string like "Mod+Shift+Z" or "Alt+1"
 * into an array of display keycap tokens for the current platform.
 */
export function formatComboTokens(combo, mac = isMacPlatform()) {
  const mods = getModifierLabels(mac);
  return String(combo)
    .split("+")
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (lower === "mod") return mods.mod;
      if (lower === "ctrl" || lower === "control") return mods.ctrl;
      if (lower === "meta" || lower === "cmd" || lower === "command") return mods.meta;
      if (lower === "alt" || lower === "option") return mods.alt;
      if (lower === "shift") return mods.shift;
      return KEY_LABELS[part] || (part.length === 1 ? part.toUpperCase() : part);
    });
}

/**
 * Format a combo for compact tooltips/titles, e.g. "Alt+1" or "⌥1", "Ctrl+S" or "⌘S".
 */
export function formatShortcutText(combo, mac = isMacPlatform()) {
  const tokens = formatComboTokens(combo, mac);
  return mac ? tokens.join("") : tokens.join("+");
}

/**
 * Convert a canonical combo (or list of combos) into an ARIA aria-keyshortcuts value.
 */
export function toAriaKeyShortcuts(combo) {
  const list = Array.isArray(combo) ? combo : [combo];
  const expanded = [];
  for (const item of list) {
    const parts = String(item).split("+").filter(Boolean);
    const hasMod = parts.some((p) => p.toLowerCase() === "mod");
    const format = (modName) =>
      parts
        .map((p) => {
          const lower = p.toLowerCase();
          if (lower === "mod") return modName;
          if (lower === "ctrl") return "Control";
          if (lower === "cmd" || lower === "command") return "Meta";
          if (lower === "option") return "Alt";
          if (lower === "esc") return "Escape";
          if (lower === "del") return "Delete";
          if (lower === " ") return "Space";
          if (p.length === 1) return p.toLowerCase();
          return p;
        })
        .join("+");
    if (hasMod) {
      expanded.push(format("Control"), format("Meta"));
    } else {
      expanded.push(format(""));
    }
  }
  return expanded.join(" ");
}

/**
 * Detect whether an event target is an editable input or contenteditable surface.
 */
export function isEditableTarget(target) {
  if (!target) return false;
  const el = target.nodeType === 3 ? target.parentElement : target;
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (typeof el.closest === "function") {
    const match = el.closest(
      'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], [contenteditable]',
    );
    if (match) {
      const attr = match.getAttribute?.("contenteditable");
      if (attr === "false") return false;
      return true;
    }
  }
  const tag = String(el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Detect whether an event target is an interactive button/link control
 * so Space/Enter shortcuts do not hijack native activation.
 */
export function isInteractiveTarget(target) {
  if (!target) return false;
  const el = target.nodeType === 3 ? target.parentElement : target;
  if (!el || typeof el.closest !== "function") return false;
  return Boolean(
    el.closest('button, a[href], summary, [role="button"], [role="menuitem"], [role="tab"]'),
  );
}

/**
 * Check if any open modal <dialog> exists (optionally ignoring one dialog element).
 */
export function hasOpenDialog(doc = typeof document !== "undefined" ? document : null, ignoreEl = null) {
  if (!doc?.querySelectorAll) return false;
  const open = doc.querySelectorAll("dialog[open]");
  for (const el of open) {
    if (ignoreEl && el === ignoreEl) continue;
    return true;
  }
  return false;
}

/**
 * Check if a specific dialog element is the topmost open <dialog>.
 */
export function isTopDialog(dialogEl, doc = typeof document !== "undefined" ? document : null) {
  if (!dialogEl || !doc?.querySelectorAll) return false;
  const open = doc.querySelectorAll("dialog[open]");
  return open.length > 0 && open[open.length - 1] === dialogEl;
}

/**
 * Return whether the keyboard shortcuts help dialog is currently open.
 */
export function isShortcutsDialogOpen(doc = typeof document !== "undefined" ? document : null) {
  return Boolean(doc?.querySelector?.("dialog.shortcuts-dialog[open]"));
}

/**
 * Extract digit "0"-"9" robustly from e.code (DigitN/NumpadN) or e.key.
 * Important on macOS where Option+Digit emits symbols instead of digits.
 */
export function getDigitFromEvent(e) {
  if (!e) return null;
  if (typeof e.code === "string") {
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (m) return m[1];
  }
  if (typeof e.key === "string" && /^[0-9]$/.test(e.key)) {
    return e.key;
  }
  return null;
}

/**
 * Match a keyboard event against a shortcut specification.
 *
 * spec:
 * - key: string (e.g. "z", "/", "?", "Escape", "ArrowLeft", "[", "1")
 * - code?: string (e.g. "KeyZ", "Digit1", "BracketLeft", "Space")
 * - mod?: boolean (Ctrl on non-Mac or Cmd on Mac; accepts either ctrlKey or metaKey)
 * - ctrl?: boolean
 * - meta?: boolean
 * - alt?: boolean
 * - shift?: boolean
 * - ignoreShift?: boolean (useful for symbols like ?, +, = where Shift varies by layout)
 * - ignoreRepeat?: boolean (defaults to false; set true for toggles)
 * - allowDefaultPrevented?: boolean (defaults to false)
 */
export function matchesKey(e, spec = {}) {
  if (!e) return false;
  if (!spec.allowDefaultPrevented && e.defaultPrevented) return false;
  if (spec.ignoreRepeat && e.repeat) return false;

  const alt = Boolean(spec.alt);
  const shift = Boolean(spec.shift);
  const mod = Boolean(spec.mod);
  const ctrl = Boolean(spec.ctrl);
  const meta = Boolean(spec.meta);

  if (Boolean(e.altKey) !== alt) return false;

  if (mod) {
    if (!e.ctrlKey && !e.metaKey) return false;
  } else {
    if (Boolean(e.ctrlKey) !== ctrl) return false;
    if (Boolean(e.metaKey) !== meta) return false;
  }

  if (!spec.ignoreShift && Boolean(e.shiftKey) !== shift) return false;

  const targetKey = spec.key;
  const targetCode = spec.code;

  if (targetCode && e.code === targetCode) return true;

  if (targetKey != null) {
    const k = String(e.key || "");
    const t = String(targetKey);
    if (t.length === 1 && /^[a-z]$/i.test(t)) {
      if (e.code === "Key" + t.toUpperCase()) return true;
      if (k.toLowerCase() === t.toLowerCase()) return true;
      return false;
    }
    if (t.length === 1 && /^[0-9]$/.test(t)) {
      return getDigitFromEvent(e) === t;
    }
    if (k === t) return true;
    if (t.length === 1 && k.toLowerCase() === t.toLowerCase()) return true;
  }

  return false;
}

/**
 * Match the help overlay trigger "?" (Shift+/ on US layouts or direct "?" key).
 * Never hijacks Ctrl/Cmd/Alt chords.
 */
export function isHelpShortcut(e) {
  if (!e || e.defaultPrevented || e.repeat) return false;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (e.key === "?") return true;
  return e.code === "Slash" && Boolean(e.shiftKey);
}

/**
 * Context-aware shortcut definitions displayed in the Keyboard shortcuts overlay.
 * Kept alongside the key helpers so docs and implementation stay in sync.
 */
export const SHORTCUT_GROUPS = {
  global: {
    id: "global",
    title: "Global navigation",
    items: [
      ...OWNER_NAV_SHORTCUTS.map((d) => ({
        combos: [`Alt+${d.key}`],
        description:
          d.id === "replay"
            ? `${d.label} (when memories exist)`
            : d.label,
      })),
      { combos: ["Alt+N"], description: "Add a memory" },
      { combos: ["?"], description: "Keyboard shortcuts help" },
      { combos: ["Escape"], description: "Close topmost overlay or drawer" },
    ],
  },
  wall: {
    id: "wall",
    title: "Wall & board",
    items: [
      { combos: ["V"], description: "Move mode" },
      { combos: ["E"], description: "Edit mode" },
      { combos: ["D"], description: "Draw mode" },
      { combos: ["T"], description: "Thread mode" },
      { combos: ["S"], description: "Stickers mode" },
      { combos: ["G"], description: "Tidy cards into grid" },
      { combos: ["+", "="], description: "Zoom in" },
      { combos: ["-"], description: "Zoom out" },
      { combos: ["0"], description: "Reset zoom to 100%" },
      { combos: ["F"], description: "Fit all items in view" },
      { combos: ["Mod+Z"], description: "Undo wall change" },
      { combos: ["Mod+Shift+Z", "Mod+Y"], description: "Redo wall change" },
      { combos: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], description: "Nudge selected item" },
      { combos: ["Shift+ArrowUp"], description: "Nudge selected item (larger step)" },
      { combos: ["Delete", "Backspace"], description: "Remove selected sticker or label" },
      { combos: ["Escape"], description: "Return to Move mode" },
    ],
  },
  memories: {
    id: "memories",
    title: "Memories list",
    items: [
      { combos: ["/"], description: "Focus search input" },
      { combos: ["Escape"], description: "Clear or blur search" },
    ],
  },
  memoryDetail: {
    id: "memoryDetail",
    title: "Memory detail",
    items: [
      { combos: ["ArrowLeft", "ArrowRight"], description: "Previous / next memory" },
      { combos: ["S"], description: "Star or unstar memory" },
      { combos: ["R"], description: "Reply in Studio" },
      { combos: ["C"], description: "Copy memory text" },
      { combos: ["P"], description: "Toggle Show publicly (when enabled)" },
      { combos: ["Delete", "Backspace"], description: "Open delete confirmation" },
      { combos: ["Escape"], description: "Close memory detail" },
    ],
  },
  replay: {
    id: "replay",
    title: "Replay",
    items: [
      { combos: ["ArrowLeft", "ArrowRight"], description: "Previous / next memory" },
      { combos: ["Space"], description: "Play / pause (restarts at end)" },
      { combos: ["M"], description: "Mute / unmute" },
      { combos: ["Home", "End"], description: "Jump to first / last memory" },
      { combos: ["O"], description: "Cycle order (Oldest → Newest → Shuffle)" },
    ],
  },
  studioTools: {
    id: "studioTools",
    title: "Studio tools",
    items: STUDIO_TOOL_SHORTCUTS.map((t) => ({
      combos: [`Alt+${t.key}`],
      description: `${t.label} panel`,
    })),
  },
  studioCanvas: {
    id: "studioCanvas",
    title: "Studio canvas & layers",
    items: [
      { combos: ["Mod+Z"], description: "Undo" },
      { combos: ["Mod+Shift+Z", "Mod+Y"], description: "Redo" },
      { combos: ["Mod+D"], description: "Duplicate active layer" },
      { combos: ["Delete", "Backspace"], description: "Delete active layer" },
      { combos: ["[", "]"], description: "Send layer backward / bring forward" },
      { combos: ["Shift+[", "Shift+]"], description: "Send layer to back / front" },
      { combos: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], description: "Nudge active layer" },
      { combos: ["Shift+ArrowUp"], description: "Nudge active layer (larger step)" },
      { combos: ["Space"], description: "Hold to pan canvas" },
      { combos: ["Mod+V"], description: "Paste image from clipboard" },
    ],
  },
  studioProject: {
    id: "studioProject",
    title: "Studio project",
    items: [
      { combos: ["PageUp", "PageDown"], description: "Previous / next slide" },
      { combos: ["Mod+S"], description: "Save snapshot" },
      { combos: ["Mod+E"], description: "Toggle Export popover" },
      { combos: ["F"], description: "Toggle focus-on-canvas mode" },
      { combos: ["?"], description: "Keyboard shortcuts help" },
      { combos: ["Escape"], description: "Close topmost popover, selection, or Studio" },
    ],
  },
};

/**
 * Return ordered shortcut groups for the active context.
 * Studio intentionally omits global shell navigation shortcuts.
 */
export function getShortcutGroups(context = "wall") {
  if (context === "studio") {
    return [
      SHORTCUT_GROUPS.studioTools,
      SHORTCUT_GROUPS.studioCanvas,
      SHORTCUT_GROUPS.studioProject,
    ];
  }
  if (context === "memoryDetail") {
    return [
      SHORTCUT_GROUPS.memoryDetail,
      {
        id: "help",
        title: "Help",
        items: [
          { combos: ["?"], description: "Keyboard shortcuts help" },
          { combos: ["Escape"], description: "Close topmost dialog" },
        ],
      },
    ];
  }
  const pageGroup = SHORTCUT_GROUPS[context];
  if (pageGroup && context !== "global") {
    return [pageGroup, SHORTCUT_GROUPS.global];
  }
  return [SHORTCUT_GROUPS.global];
}
