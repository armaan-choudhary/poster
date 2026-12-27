// Compare the space each arrangement leaves for the cards at Fit all.
export function gridPositions(posts, { width = 0, height = 0 } = {}, heights = {}) {
  const n = posts.length;
  if (!n) return {};
  const w = width ? Math.max(240, width - 56) : 960;
  const h = height ? Math.max(200, height - 152) : 960;
  let best = -1, cols = 1, rows;
  for (let count = 1; count <= n; count++) {
    const bands = Array(Math.ceil(n / count)).fill(0);
    posts.forEach(({ id }, i) => {
      const row = Math.floor(i / count);
      bands[row] = Math.max(bands[row], heights[id] || 240);
    });
    const total = bands.reduce((sum, row) => sum + row + 48, -48);
    const fit = Math.min(w / (count * 285 - 45), h / total);
    // Prefer full rows when two layouts offer similar readability.
    const score = fit * Math.pow(n / (count * bands.length), 0.35);
    if (score > best) {
      best = score;
      cols = count;
      rows = bands;
    }
    if (w / (count * 285 - 45) < best) break;
  }
  const positions = {};
  let y = 0;
  rows.forEach((rowHeight, row) => {
    const length = Math.min(cols, n - row * cols);
    for (let col = 0; col < length; col++) {
      const i = row * cols + col;
      positions[posts[i].id] = {
        x: (col + (cols - length) / 2) * 285,
        y, angle: i % 2 ? 2 : -2, scale: 1, z: i + 1,
      };
    }
    y += rowHeight + 48;
  });
  return positions;
}

function seededUnit(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function timelinePositions(posts, heights = {}) {
  if (!posts.length) return {};
  const ordered = posts
    .map((p, idx) => {
      const t = p.created ? Date.parse(p.created) : NaN;
      return { p, idx, time: Number.isNaN(t) ? Infinity : t };
    })
    .sort((a, b) => a.time - b.time || a.idx - b.idx);
  const positions = {};
  ordered.forEach(({ p }, i) => {
    const h = heights[p.id] || 240;
    const wave = (i % 2 ? 38 : -18) - (h - 240) * 0.15;
    positions[p.id] = {
      x: i * 285,
      y: Math.round(wave),
      angle: i % 2 ? 2.5 : -2.5,
      scale: 1,
      z: i + 1,
    };
  });
  return positions;
}

export function scrapbookPositions(posts, size = {}, heights = {}) {
  const n = posts.length;
  if (!n) return {};
  const maxCols = size.width ? Math.max(2, Math.floor((size.width - 40) / 258)) : 5;
  const cols = Math.min(n, Math.max(2, Math.min(maxCols, Math.ceil(Math.sqrt(n * 1.3)))));
  const rows = [];
  for (let i = 0; i < n; i += cols) {
    const chunk = posts.slice(i, i + cols);
    rows.push(Math.max(...chunk.map((p) => heights[p.id] || 240)));
  }
  const positions = {};
  let y = 0;
  rows.forEach((rowHeight, row) => {
    const length = Math.min(cols, n - row * cols);
    for (let col = 0; col < length; col++) {
      const i = row * cols + col;
      const dx = Math.round((seededUnit(i * 3 + 1) - 0.5) * 34);
      const dy = Math.round((seededUnit(i * 3 + 2) - 0.5) * 26);
      const angle = Math.round((seededUnit(i * 3 + 3) - 0.5) * 18);
      positions[posts[i].id] = {
        x: Math.round((col + (cols - length) / 2) * 258 + dx),
        y: Math.round(y + dy),
        angle: angle === 0 ? 2 : angle,
        scale: 1,
        z: i + 1,
      };
    }
    y += rowHeight + 20;
  });
  return positions;
}

export function columnPositions(posts, heights = {}) {
  if (!posts.length) return {};
  const order = ["Note", "Photo", "Voice", "Doodle"];
  const groups = new Map();
  for (const p of posts) {
    const type = p.type || "Note";
    if (!groups.has(type)) groups.set(type, []);
    groups.get(type).push(p);
  }
  const types = [
    ...order.filter((t) => groups.has(t)),
    ...[...groups.keys()].filter((t) => !order.includes(t)),
  ];
  const positions = {};
  let z = 1;
  types.forEach((type, col) => {
    let y = 0;
    groups.get(type).forEach((p, row) => {
      const h = heights[p.id] || 240;
      positions[p.id] = {
        x: col * 305,
        y,
        angle: (col + row) % 2 ? 2 : -2,
        scale: 1,
        z: z++,
      };
      y += h + 36;
    });
  });
  return positions;
}

export function starredPositions(posts, favorites, size = {}, heights = {}) {
  if (!posts.length) return {};
  const favSet = favorites instanceof Set ? favorites : new Set(favorites || []);
  const fav = posts.filter((p) => favSet.has(p.id));
  if (!fav.length) return gridPositions(posts, size, heights);
  const rest = posts.filter((p) => !favSet.has(p.id));
  const scale = 1.12;
  const favStep = 318;
  const favCols = Math.min(fav.length, Math.max(1, size.width ? Math.floor((size.width - 40) / favStep) : 4));
  const positions = {};
  let y = 0;
  const favRows = Math.ceil(fav.length / favCols);
  for (let row = 0; row < favRows; row++) {
    const slice = fav.slice(row * favCols, (row + 1) * favCols);
    const rowH = Math.max(...slice.map((p) => (heights[p.id] || 240) * scale));
    slice.forEach((p, col) => {
      const i = row * favCols + col;
      positions[p.id] = {
        x: Math.round((col - (slice.length - 1) / 2) * favStep - 120),
        y: Math.round(y),
        angle: i % 2 ? 1.5 : -1.5,
        scale,
        z: posts.length + i + 1,
      };
    });
    y += rowH + 54;
  }
  if (rest.length) {
    const lower = gridPositions(rest, size, heights);
    const xs = Object.values(lower).map((o) => o.x);
    const midX = (Math.min(...xs) + Math.max(...xs) + 240) / 2;
    const offsetY = Math.round(y + 28);
    Object.entries(lower).forEach(([id, pos], i) => {
      positions[id] = {
        ...pos,
        x: Math.round(pos.x - midX),
        y: pos.y + offsetY,
        z: i + 1,
      };
    });
  }
  return positions;
}

export function boardCards(posts, positions, size, heights = {}) {
  const fixed = new Map();
  for (const p of posts) {
    const saved = positions?.[p.id];
    if (saved?.x == null && p.x == null) continue;
    const h = heights[p.id] || 240;
    const scale = saved?.scale ?? 1;
    const angle = (saved?.angle ?? 4) * Math.PI / 180;
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    fixed.set(p.id, {
      x: (saved?.x ?? p.x) + 120, y: (saved?.y ?? p.y ?? 0) + h / 2,
      w: (240 * c + h * s) * scale, h: (h * c + 240 * s) * scale,
    });
  }
  const grid = fixed.size === posts.length ? {} : gridPositions(posts, size, heights);
  const occupied = [...fixed.values()];
  const columns = Math.max(1, Object.values(grid).filter(o => o.y === 0).length);
  let cursor = 0, rowY = 0, rowHeight = 0;
  // Fill gaps around pinned notes, advancing by the tallest card in each row.
  function nextSlot(h) {
    for (let attempt = 0; attempt < columns * (posts.length + 4); attempt++) {
      if (cursor && cursor % columns === 0) {
        rowY += rowHeight + 48;
        rowHeight = 0;
      }
      const x = (cursor++ % columns) * 285;
      if (occupied.some(o =>
        Math.abs(x + 120 - o.x) < 140 + o.w / 2 &&
        Math.abs(rowY + h / 2 - o.y) < (h + o.h) / 2 + 20
      )) {
        rowHeight = Math.max(rowHeight, 240);
        continue;
      }
      rowHeight = Math.max(rowHeight, h);
      return { x, y: rowY };
    }
    rowY = Math.max(rowY + rowHeight, ...occupied.map(o => o.y + o.h / 2)) + 48;
    rowHeight = h;
    cursor = 1;
    return { x: 0, y: rowY };
  }
  return posts.map((p, i) => {
    const slot = fixed.has(p.id) ? p : fixed.size ? nextSlot(heights[p.id] || 240) : grid[p.id];
    return {
      id: p.id, p, x: slot.x ?? 0, y: slot.y ?? 0,
      angle: i % 2 ? 4 : -4, scale: 1, z: i + 1, ...positions?.[p.id],
    };
  });
}
