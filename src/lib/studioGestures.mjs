export function pair([a, b]) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
    angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI,
  };
}

export function transformLayer(layer, start, next, count, height) {
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const left = (layer.page ?? 0) * 1080;
  const right = layer.page == null ? count * 1080 : left + 1080;
  const w = clamp(layer.w * next.distance / start.distance, 35, Math.max(3240, layer.w));
  const angle = ((layer.angle || 0) + next.angle - start.angle + 540) % 360 - 180;
  return {
    ...layer,
    w,
    h: layer.h * (w / layer.w),
    angle: Math.abs(angle % 90) < 2 ? Math.round(angle / 90) * 90 : angle,
    x: clamp(layer.x + next.x - start.x, left + 1, right - 1),
    y: clamp(layer.y + next.y - start.y, 0, height),
  };
}
