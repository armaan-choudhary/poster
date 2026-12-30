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
