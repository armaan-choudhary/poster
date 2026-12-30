export const ratios = { "4:3": 810, "1:1": 1080, "3:4": 1440, "4:5": 1350 };
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const pageOf = (x, count) => clamp(Math.floor(x / 1080), 0, count - 1);
export function resizePost(p, height) {
  const ratio = height / p.height;
  return {
    ...p,
    height,
    layers: p.layers.map((l) => ({
      ...l,
      y: l.y * ratio,
      w: l.w * Math.min(1080, height) / Math.min(1080, p.height),
      h: l.h * Math.min(1080, height) / Math.min(1080, p.height),
    })),
  };
}
export function changeMode(p, independent) {
  return {
    ...p,
    independent,
    layers: p.layers.map((l) => ({
      ...l,
      page: independent ? pageOf(l.x, p.count) : undefined,
    })),
  };
}
export function hit(l, x, y) {
  const a = (-l.angle * Math.PI) / 180 || 0,
    dx = x - l.x,
    dy = y - l.y;
  return (
    Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= l.w / 2 &&
    Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= l.h / 2
  );
}
export function removeSlide(p, index) {
  if (p.count === 1) return p;
  const layers = p.layers.flatMap((l) => {
    const page = l.page ?? pageOf(l.x, p.count);
    if (page === index) return [];
    if (page < index) return [l];
    return [
      { ...l, x: l.x - 1080, page: p.independent ? page - 1 : undefined },
    ];
  });
  return { ...p, layers, count: p.count - 1 };
}

// Keep preview invalidation and export culling identical, including the
// shadow margin and layers crossing the edges of continuous carousels.
export function slideLayers(project, index) {
  return project.layers.filter((l) =>
    (l.page == null || l.page === index) &&
    Math.abs(l.x - index * 1080 - 540) < 600 + Math.hypot(l.w, l.h) / 2
  );
}

export function samePreview(a, b) {
  if (a.index !== b.index || a.width !== b.width) return false;
  const p = a.project, q = b.project;
  if (p === q) return true;
  if (p.bg !== q.bg || p.height !== q.height ||
      p.backdrops !== q.backdrops || p.backdrop !== q.backdrop || p.backdropOpacity !== q.backdropOpacity ||
      p.independent !== q.independent || p.texture !== q.texture || p.strength !== q.strength) return false;
  if (p.threads !== q.threads) return false;
  // A moved endpoint may change a curve crossing slides with no local layers.
  if (p.threads?.length && p.layers !== q.layers) {
    const endpoints = new Set(p.threads.flatMap(t => [t.a, t.b]));
    const old = new Map(p.layers.map(l => [l.id, l]));
    if (q.layers.some(l => endpoints.has(l.id) && old.get(l.id) !== l)) return false;
  }
  if (p.layers === q.layers) return true;
  const before = slideLayers(p, a.index ?? 0);
  const after = slideLayers(q, b.index ?? 0);
  return before.length === after.length && before.every((l, i) => l === after[i]);
}

export function backdropStack(p) {
  return p.backdrops ?? (p.backdrop ? [{id:p.backdrop, opacity:p.backdropOpacity ?? 100}] : []);
}
