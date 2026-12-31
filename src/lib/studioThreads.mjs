import { buildCanvasPaint } from "./studioAppearance.mjs";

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

/**
 * Keep threads whose endpoints still exist.
 * Cross-slide threads explicitly marked with `crossSlide: true` are preserved across slides;
 * legacy threads without `crossSlide` keep their original same-slide pruning behavior.
 */
export function pruneThreads(state, options = {}) {
  if (!state.threads?.length) return state;
  const allowAllCrossSlide = options.allowCrossSlide === true;
  const ids = new Map(state.layers.map((l) => [l.id, l.page]));
  const threads = state.threads.filter((t) => {
    if (!ids.has(t.a) || !ids.has(t.b)) return false;
    if (!allowAllCrossSlide && !t.crossSlide && ids.get(t.a) !== ids.get(t.b)) return false;
    return true;
  });
  return threads.length === state.threads.length ? state : { ...state, threads };
}

function drawArrowHead(g, tipX, tipY, fromX, fromY, size) {
  const ang = Math.atan2(tipY - fromY, tipX - fromX);
  g.beginPath();
  g.moveTo(tipX, tipY);
  g.lineTo(tipX - size * Math.cos(ang - 0.5), tipY - size * Math.sin(ang - 0.5));
  g.moveTo(tipX, tipY);
  g.lineTo(tipX - size * Math.cos(ang + 0.5), tipY - size * Math.sin(ang + 0.5));
  g.stroke();
}

// Draw in continuous project coordinates so the curve joins across slide seams.
export function paintThreads(g, project, index = 0, scale = 1, yScale = 1) {
  if (!project?.threads?.length) return;
  const layers = new Map(project.layers.map((l) => [l.id, l]));
  g.save();
  g.scale(scale, scale);
  g.translate(-1080 * index, 0);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const t of project.threads) {
    const a = layers.get(t.a),
      b = layers.get(t.b);
    if (!a || !b || a.hidden || b.hidden) continue;
    // In independent mode, only draw if both are on this slide unless crossSlide is enabled.
    const sameSlide = a.page == null || b.page == null || a.page === b.page;
    if (project.independent && !t.crossSlide && (!sameSlide || (a.page != null && a.page !== index))) {
      continue;
    }
    const ay = a.y * yScale,
      by = b.y * yScale;
    const dist = Math.hypot(a.x - b.x, ay - by);
    const sagFactor = t.sag ?? 0.28;
    const sag = Math.min(320, dist * sagFactor);
    const bow = Number(t.bow) || 0;
    const width = t.width ?? 8;
    const cpx = (a.x + b.x) / 2 + (Math.abs(a.x - b.x) < Math.abs(ay - by) ? sag : 0) + bow;
    const cpy = (ay + by) / 2 + sag;

    g.beginPath();
    g.moveTo(a.x, ay);
    g.quadraticCurveTo(cpx, cpy, b.x, by);
    if (t.dash && t.gap) g.setLineDash([t.dash, t.gap]);
    else if (t.style === "dashed") g.setLineDash([width * 3, width * 2.2]);
    else if (t.style === "dotted") g.setLineDash([1, width * 2.2]);
    else g.setLineDash([]);

    g.strokeStyle = "#140f2080";
    g.lineWidth = width + 4;
    g.stroke();

    const minX = Math.min(a.x, b.x, cpx);
    const minY = Math.min(ay, by, cpy);
    const spanW = Math.max(10, Math.max(a.x, b.x, cpx) - minX);
    const spanH = Math.max(10, Math.max(ay, by, cpy) - minY);
    g.strokeStyle = buildCanvasPaint(g, t.color || "#f68449", minX, minY, spanW, spanH, "#f68449");
    g.lineWidth = width;
    g.stroke();

    if (t.arrow && t.arrow !== "none") {
      g.setLineDash([]);
      const headSize = Math.max(12, t.arrowSize || width * 3.1);
      if (t.arrow === "end" || t.arrow === "both") {
        drawArrowHead(g, b.x, by, cpx, cpy, headSize);
      }
      if (t.arrow === "start" || t.arrow === "both") {
        drawArrowHead(g, a.x, ay, cpx, cpy, headSize);
      }
    }
  }
  g.setLineDash([]);
  g.restore();
}
