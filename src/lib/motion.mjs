export function reduceMotion() {
  return Boolean(
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
}

// Use one camera for the cards, wallpaper, minimap and edge markers.
export function animateView(from, to, render) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  if (reduceMotion() || (distance < 1 && to.z === from.z)) {
    render(to);
    return;
  }
  const duration = Math.min(540, 260 + distance * 0.23);
  let start, frame;
  function tick(now) {
    start ??= now;
    const t = Math.min(1, (now - start) / duration);
    if (t === 1) {
      render(to);
      return;
    }
    const k = t * t * (3 - 2 * t);
    render({
      x: from.x + (to.x - from.x) * k,
      y: from.y + (to.y - from.y) * k,
      z: from.z + (to.z - from.z) * k,
    });
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
