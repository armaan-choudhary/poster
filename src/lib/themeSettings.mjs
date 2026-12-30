export const MEMORY_TYPES = ["Note", "Photo", "Voice", "Doodle"];
export const DEFAULT_ACCENT = "#f17b45";
export const DEFAULT_THEME = {
  name: "Rooftops",
  dim: 20,
  image: null,
  title: "",
  welcome: "",
  prompt: "",
  thanks: "",
  accent: DEFAULT_ACCENT,
  types: MEMORY_TYPES,
  guestBg: false,
  requireName: false,
};

export function normalizeTypes(types) {
  if (!Array.isArray(types) || !types.length) return [...MEMORY_TYPES];
  const filtered = MEMORY_TYPES.filter((t) => types.includes(t));
  return filtered.length ? filtered : [...MEMORY_TYPES];
}

export function normalizeTheme(theme = {}) {
  const safe = theme && typeof theme === "object" ? theme : {};
  const name = typeof safe.name === "string" && safe.name ? safe.name : DEFAULT_THEME.name;
  const dim = Number.isInteger(safe.dim)
    ? Math.max(0, Math.min(100, safe.dim))
    : DEFAULT_THEME.dim;
  return {
    name,
    dim,
    image: name === "Custom" && typeof safe.image === "string" ? safe.image : null,
    title: typeof safe.title === "string" ? safe.title : "",
    welcome: typeof safe.welcome === "string" ? safe.welcome : "",
    prompt: typeof safe.prompt === "string" ? safe.prompt : "",
    thanks: typeof safe.thanks === "string" ? safe.thanks : "",
    accent:
      typeof safe.accent === "string" && safe.accent
        ? safe.accent
        : DEFAULT_ACCENT,
    types: normalizeTypes(safe.types),
    guestBg: Boolean(safe.guestBg),
    requireName: Boolean(safe.requireName),
  };
}

export function buildThemePayload(theme) {
  const norm = normalizeTheme(theme);
  const payload = {
    name: norm.name,
    dim: norm.dim,
    image: norm.name === "Custom" ? norm.image : null,
  };
  const title = norm.title.trim();
  const welcome = norm.welcome.trim();
  const prompt = norm.prompt.trim();
  const thanks = norm.thanks.trim();
  if (title) payload.title = title;
  if (welcome) payload.welcome = welcome;
  if (prompt) payload.prompt = prompt;
  if (thanks) payload.thanks = thanks;
  if (norm.accent && norm.accent.toLowerCase() !== DEFAULT_ACCENT.toLowerCase()) {
    payload.accent = norm.accent;
  }
  if (norm.types.length < MEMORY_TYPES.length) {
    payload.types = norm.types;
  }
  if (norm.guestBg) payload.guestBg = true;
  if (norm.requireName) payload.requireName = true;
  return payload;
}

export function buildAppearancePayload(currentTheme, appearancePatch = {}) {
  const base = normalizeTheme(currentTheme);
  const nextName =
    appearancePatch.name !== undefined ? appearancePatch.name : base.name;
  const nextDim =
    appearancePatch.dim !== undefined ? appearancePatch.dim : base.dim;
  const nextImage =
    nextName === "Custom"
      ? appearancePatch.image !== undefined
        ? appearancePatch.image
        : base.image
      : null;
  return buildThemePayload({
    ...base,
    name: nextName,
    dim: nextDim,
    image: nextImage,
  });
}

export function buildGuestFormPayload(currentTheme, guestPatch = {}) {
  const base = normalizeTheme(currentTheme);
  return buildThemePayload({
    ...base,
    title: guestPatch.title !== undefined ? guestPatch.title : base.title,
    welcome:
      guestPatch.welcome !== undefined ? guestPatch.welcome : base.welcome,
    prompt: guestPatch.prompt !== undefined ? guestPatch.prompt : base.prompt,
    thanks: guestPatch.thanks !== undefined ? guestPatch.thanks : base.thanks,
    accent: guestPatch.accent !== undefined ? guestPatch.accent : base.accent,
    types: guestPatch.types !== undefined ? guestPatch.types : base.types,
    guestBg:
      guestPatch.guestBg !== undefined ? guestPatch.guestBg : base.guestBg,
    requireName:
      guestPatch.requireName !== undefined
        ? guestPatch.requireName
        : base.requireName,
  });
}

export function mergeThemePayload(currentTheme, patch = {}) {
  const base = normalizeTheme(currentTheme);
  return buildThemePayload({
    ...base,
    ...patch,
    ...(patch.name !== undefined && patch.name !== "Custom"
      ? { image: null }
      : {}),
  });
}
