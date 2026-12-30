export function toggleThread(threads = [], a, b, color, opts = {}) {
  const old = threads.find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  return old
    ? threads.filter((t) => t !== old)
    : [...threads, { a, b, color, ...opts }];
}

export function removeThread(threads = [], a, b) {
  return threads.filter((t) => !((t.a === a && t.b === b) || (t.a === b && t.b === a)));
}

export function updateThread(threads = [], a, b, patch) {
  return threads.map((t) =>
    (t.a === a && t.b === b) || (t.a === b && t.b === a) ? { ...t, ...patch } : t,
  );
}

export function pruneThreads(state) {
  if (!state.threads?.length) return state;
  const ids = new Map(state.layers.map((l) => [l.id, l.page]));
  const threads = state.threads.filter(
    ({ a, b }) => ids.has(a) && ids.has(b) && ids.get(a) === ids.get(b),
  );
  return threads.length === state.threads.length ? state : { ...state, threads };
}

// Draw in continuous project coordinates so the curve joins across slide seams.
export function paintThreads(g, project, index = 0, scale = 1, yScale = 1) {
  if (!project?.threads?.length) return;
  const layers = new Map(project.layers.map((l) => [l.id, l]));
  g.save();
  g.scale(scale, scale);
  g.translate(-1080 * index, 0);
  g.lineCap = "round";
  for (const t of project.threads) {
    const a = layers.get(t.a),
      b = layers.get(t.b);
    if (!a || !b || a.hidden || b.hidden || (a.page != null && a.page !== index)) continue;
    const ay = a.y * yScale,
      by = b.y * yScale;
    const sagFactor = t.sag ?? 0.28;
    const sag = Math.min(210, Math.hypot(a.x - b.x, ay - by) * sagFactor);
    const width = t.width ?? 8;
    g.beginPath();
    g.moveTo(a.x, ay);
    g.quadraticCurveTo(
      (a.x + b.x) / 2 + (Math.abs(a.x - b.x) < Math.abs(ay - by) ? sag : 0),
      (ay + by) / 2 + sag,
      b.x,
      by,
    );
    if (t.style === "dashed") g.setLineDash([width * 3, width * 2.2]);
    else if (t.style === "dotted") g.setLineDash([1, width * 2.2]);
    else g.setLineDash([]);
    g.strokeStyle = "#140f2080";
    g.lineWidth = width + 4;
    g.stroke();
    g.strokeStyle = t.color;
    g.lineWidth = width;
    g.stroke();
  }
  g.setLineDash([]);
  g.restore();
}
