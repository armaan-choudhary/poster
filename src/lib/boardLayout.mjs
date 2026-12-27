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
