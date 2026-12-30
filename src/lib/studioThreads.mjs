export function toggleThread(threads = [], a, b, color) {
  const old = threads.find(t => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  return old ? threads.filter(t => t !== old) : [...threads, { a, b, color }];
}

export function pruneThreads(state) {
  if (!state.threads?.length) return state;
  const ids = new Map(state.layers.map(l => [l.id, l.page]));
  const threads = state.threads.filter(({a,b}) =>
    ids.has(a) && ids.has(b) && ids.get(a) === ids.get(b));
  return threads.length === state.threads.length ? state : { ...state, threads };
}

// Draw in continuous project coordinates so the curve joins across slide seams.
export function paintThreads(g, project, index = 0, scale = 1, yScale = 1) {
  if (!project?.threads?.length) return;
  const layers = new Map(project.layers.map(l => [l.id, l]));
  g.save();
  g.scale(scale, scale);
  g.translate(-1080 * index, 0);
  g.lineCap = "round";
  for (const t of project.threads) {
    const a = layers.get(t.a), b = layers.get(t.b);
    if (!a || !b || (a.page != null && a.page !== index)) continue;
    const ay = a.y * yScale, by = b.y * yScale;
    const sag = Math.min(210, Math.hypot(a.x-b.x, ay-by) * .28);
    g.beginPath();
    g.moveTo(a.x, ay);
    g.quadraticCurveTo((a.x+b.x)/2 + (Math.abs(a.x-b.x) < Math.abs(ay-by) ? sag : 0),
      (ay+by)/2 + sag, b.x, by);
    g.strokeStyle = "#140f2080";
    g.lineWidth = 12;
    g.stroke();
    g.strokeStyle = t.color;
    g.lineWidth = 8;
    g.stroke();
  }
  g.restore();
}
