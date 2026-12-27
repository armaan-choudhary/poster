// Wrap at spaces, splitting only tokens that cannot fit on a line.
export function wrapCaption(text, fits) {
  const lines = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (fits(next)) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function fitCamera(boxes, width, height) {
  const x = width / 2,
    y = height / 2;
  if (!boxes.length) return { x, y, z: 1 };
  const left = Math.min(...boxes.map((b) => b[0]));
  const right = Math.max(...boxes.map((b) => b[2]));
  const top = Math.min(...boxes.map((b) => b[1]));
  const bottom = Math.max(...boxes.map((b) => b[3]));
  const w = Math.max(1, width - 40),
    h = Math.max(1, height - 136);
  const fit = Math.max(
    0.001,
    Math.min(w / (right - left || 1), h / (bottom - top || 1)),
  );
  const z = Math.min(1, fit);
  return {
    x: x - ((left + right) * z) / 2,
    y: y - ((top + bottom) * z) / 2,
    z,
  };
}

// Group memories by edge and keep the nearest destination for each button.
export function edgeHints(boxes, view, { width, height }) {
  if (!width || !height) return [];
  const groups = new Map();
  for (const [l, t, r, b] of boxes) {
    const x = (l + r) / 2,
      y = (t + b) / 2;
    const dx = view.x + x * view.z - width / 2,
      dy = view.y + y * view.z - height / 2;
    const horizontal = Math.abs(dx) - width / 2 - ((r - l) * view.z) / 2;
    const vertical = Math.abs(dy) - height / 2 - ((b - t) * view.z) / 2;
    // Include slivers too small to identify or tap.
    if (horizontal < -18 && vertical < -18) continue;
    const side =
      horizontal > vertical
        ? dx < 0
          ? "left"
          : "right"
        : dy < 0
          ? "up"
          : "down";
    const distance = Math.hypot(dx, dy);
    const group = groups.get(side) || { side, count: 0, distance: Infinity };
    group.count++;
    if (distance < group.distance) {
      group.distance = distance;
      group.target = { x, y };
    }
    groups.set(side, group);
  }
  return [...groups.values()];
}

// Start at actual size. If the wall has distant clusters, keep a card in view.
export function initialCamera(boxes, width, height, cardCount = boxes.length) {
  const all = fitCamera(boxes, width, height);
  if (all.z === 1) return all;
  const cx = (width / 2 - all.x) / all.z,
    cy = (height / 2 - all.y) / all.z;
  const centers = boxes
    .slice(0, cardCount)
    .map(([l, t, r, b]) => [(l + r) / 2, (t + b) / 2]);
  const visible = centers.some(
    ([x, y]) =>
      Math.abs(x - cx) <= width * 0.35 && Math.abs(y - cy) <= height * 0.35,
  );
  let [x, y] = [cx, cy];
  if (!visible && centers.length) {
    const distance = ([a, b]) => Math.hypot(a - cx, b - cy);
    [x, y] = centers.reduce((best, c) =>
      distance(c) < distance(best) ? c : best,
    );
  }
  return { x: width / 2 - x, y: height / 2 - y, z: 1 };
}

export function mapFrame(boxes, view, { width, height }) {
  const x = -view.x / view.z,
    y = -view.y / view.z,
    w = width / view.z,
    h = height / view.z;
  const left = Math.min(x, ...boxes.map((b) => b[0])),
    right = Math.max(x + w, ...boxes.map((b) => b[2]));
  const top = Math.min(y, ...boxes.map((b) => b[1])),
    bottom = Math.max(y + h, ...boxes.map((b) => b[3]));
  const scale = Math.min(108 / (right - left || 1), 68 / (bottom - top || 1));
  return {
    scale,
    tx: 60 - ((left + right) * scale) / 2,
    ty: 40 - ((top + bottom) * scale) / 2,
    x,
    y,
    w,
    h,
  };
}
