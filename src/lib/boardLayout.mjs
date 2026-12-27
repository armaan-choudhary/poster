function viewportBox({ width = 0, height = 0 } = {}) {
  return {
    w: width ? Math.max(240, width - 56) : 960,
    h: height ? Math.max(200, height - 152) : 960,
  };
}

function pickGrid(posts, size = {}, heights = {}, { stepX = 285, cardW = 240, gapY = 48 } = {}) {
  const n = posts.length;
  const { w, h } = viewportBox(size);
  let best = -1, cols = 1, rows = [];
  for (let count = 1; count <= n; count++) {
    const bands = Array(Math.ceil(n / count)).fill(0);
    posts.forEach(({ id }, i) => {
      const row = Math.floor(i / count);
      bands[row] = Math.max(bands[row], heights[id] || 240);
    });
    const totalH = bands.reduce((sum, row) => sum + row + gapY, -gapY);
    const totalW = count * stepX - (stepX - cardW);
    const fit = Math.min(w / totalW, h / totalH);
    // Prefer full rows when two layouts offer similar readability.
    const score = fit * Math.pow(n / (count * bands.length), 0.35);
    if (score > best) {
      best = score;
      cols = count;
      rows = bands;
    }
    if (w / totalW < best) break;
  }
  const totalH = rows.reduce((sum, row) => sum + row + gapY, -gapY);
  const totalW = cols * stepX - (stepX - cardW);
  return { cols, rows, totalW, totalH, fit: Math.min(w / totalW, h / totalH) };
}

// Compare the space each arrangement leaves for the cards at Fit all.
export function gridPositions(posts, size = {}, heights = {}) {
  const n = posts.length;
  if (!n) return {};
  const { cols, rows } = pickGrid(posts, size, heights);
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

// Sort chronologically, then fit reading-order rows to the viewport.
export function timelinePositions(posts, size = {}, heights = {}) {
  const n = posts.length;
  if (!n) return {};
  const ordered = posts
    .map((p, idx) => {
      const t = p.created ? Date.parse(p.created) : NaN;
      return { p, idx, time: Number.isNaN(t) ? Infinity : t };
    })
    .sort((a, b) => a.time - b.time || a.idx - b.idx)
    .map((entry) => entry.p);
  const { cols, rows } = pickGrid(ordered, size, heights, { stepX: 285, gapY: 54 });
  const positions = {};
  let y = 0;
  rows.forEach((rowHeight, row) => {
    const length = Math.min(cols, n - row * cols);
    for (let col = 0; col < length; col++) {
      const i = row * cols + col;
      const wave = col % 2 ? 14 : -10;
      positions[ordered[i].id] = {
        x: (col + (cols - length) / 2) * 285,
        y: y + wave,
        angle: i % 2 ? 2.5 : -2.5,
        scale: 1,
        z: i + 1,
      };
    }
    y += rowHeight + 54;
  });
  return positions;
}

// Tighter organic collage sized to match the live viewport aspect ratio.
export function scrapbookPositions(posts, size = {}, heights = {}) {
  const n = posts.length;
  if (!n) return {};
  const stepX = 256, gapY = 24;
  const { cols, rows } = pickGrid(posts, size, heights, { stepX, gapY });
  const positions = {};
  let y = 0;
  rows.forEach((rowHeight, row) => {
    const length = Math.min(cols, n - row * cols);
    for (let col = 0; col < length; col++) {
      const i = row * cols + col;
      const dx = Math.round((seededUnit(i * 3 + 1) - 0.5) * 28);
      const dy = Math.round((seededUnit(i * 3 + 2) - 0.5) * 20);
      const angle = Math.round((seededUnit(i * 3 + 3) - 0.5) * 16);
      positions[posts[i].id] = {
        x: Math.round((col + (cols - length) / 2) * stepX + dx),
        y: Math.round(y + dy),
        angle: angle === 0 ? 2 : angle,
        scale: 1,
        z: i + 1,
      };
    }
    y += rowHeight + gapY;
  });
  return positions;
}

function packGroup(items, colCount, heights = {}, gapY = 36) {
  const cols = Array.from({ length: colCount }, () => []);
  const colHeights = Array(colCount).fill(0);
  for (const p of items) {
    let shortest = 0;
    for (let c = 1; c < colCount; c++) {
      if (colHeights[c] < colHeights[shortest]) shortest = c;
    }
    cols[shortest].push({ p, y: colHeights[shortest] });
    colHeights[shortest] += (heights[p.id] || 240) + gapY;
  }
  const height = Math.max(0, ...colHeights.map((h) => h - gapY));
  return { cols, height };
}

// Group by memory type and split tall groups into sub-columns to fit the viewport.
export function columnPositions(posts, size = {}, heights = {}) {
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
  const { w, h } = viewportBox(size);
  const subStep = 268, groupGap = 44, gapY = 36;
  const counts = types.map(() => 1);
  const measure = (cs) => {
    const packed = types.map((t, i) => packGroup(groups.get(t), cs[i], heights, gapY));
    const totalW =
      packed.reduce((sum, _, i) => sum + cs[i] * subStep - (subStep - 240), 0) +
      (types.length - 1) * groupGap;
    const totalH = Math.max(...packed.map((g) => g.height));
    return { packed, totalW, totalH, fit: Math.min(w / totalW, h / totalH) };
  };
  let best = measure(counts);
  while (true) {
    let improved = null;
    for (let i = 0; i < types.length; i++) {
      if (counts[i] >= groups.get(types[i]).length) continue;
      const nextCounts = [...counts];
      nextCounts[i]++;
      const candidate = measure(nextCounts);
      if (candidate.fit > best.fit * 1.001 && (!improved || candidate.fit > improved.result.fit)) {
        improved = { index: i, result: candidate };
      }
    }
    if (!improved) break;
    counts[improved.index]++;
    best = improved.result;
  }
  const positions = {};
  let x = 0, z = 1;
  best.packed.forEach((group, gIdx) => {
    group.cols.forEach((col, cIdx) => {
      col.forEach(({ p, y }, rIdx) => {
        positions[p.id] = {
          x: x + cIdx * subStep,
          y,
          angle: (gIdx + cIdx + rIdx) % 2 ? 2 : -2,
          scale: 1,
          z: z++,
        };
      });
    });
    x += counts[gIdx] * subStep - (subStep - 240) + groupGap;
  });
  return positions;
}

// Spotlight starred memories above the rest while optimizing overall viewport fit.
export function starredPositions(posts, favorites, size = {}, heights = {}) {
  if (!posts.length) return {};
  const favSet = favorites instanceof Set ? favorites : new Set(favorites || []);
  const fav = posts.filter((p) => favSet.has(p.id));
  if (!fav.length) return gridPositions(posts, size, heights);
  const rest = posts.filter((p) => !favSet.has(p.id));
  const { w, h } = viewportBox(size);
  const scale = 1.12;
  const favCardW = 240 * scale;
  const favStepX = Math.round(favCardW + 46);
  const favGapY = 50;
  const sectionGap = 56;
  const restStepX = 285, restGapY = 48;

  let best = null;
  for (let favCols = 1; favCols <= fav.length; favCols++) {
    const favRows = [];
    for (let i = 0; i < fav.length; i += favCols) {
      const slice = fav.slice(i, i + favCols);
      favRows.push(Math.max(...slice.map((p) => (heights[p.id] || 240) * scale)));
    }
    const favW = favCols * favStepX - (favStepX - favCardW);
    const favH = favRows.reduce((sum, rh) => sum + rh + favGapY, -favGapY);
    if (!rest.length) {
      const fit = Math.min(w / favW, h / favH);
      const score = fit * Math.pow(fav.length / (favCols * favRows.length), 0.35);
      if (!best || score > best.score) best = { score, favCols, favRows, favH, restCols: 0, restRows: [] };
      continue;
    }
    for (let restCols = 1; restCols <= rest.length; restCols++) {
      const restRows = [];
      for (let i = 0; i < rest.length; i += restCols) {
        const slice = rest.slice(i, i + restCols);
        restRows.push(Math.max(...slice.map((p) => heights[p.id] || 240)));
      }
      const restW = restCols * restStepX - (restStepX - 240);
      const restH = restRows.reduce((sum, rh) => sum + rh + restGapY, -restGapY);
      const totalW = Math.max(favW, restW);
      const totalH = favH + sectionGap + restH;
      const fit = Math.min(w / totalW, h / totalH);
      const fullness =
        (fav.length / (favCols * favRows.length) + rest.length / (restCols * restRows.length)) / 2;
      const score = fit * Math.pow(fullness, 0.25);
      if (!best || score > best.score) best = { score, favCols, favRows, favH, restCols, restRows };
    }
  }

  const positions = {};
  let y = 0;
  best.favRows.forEach((rowH, row) => {
    const slice = fav.slice(row * best.favCols, (row + 1) * best.favCols);
    slice.forEach((p, col) => {
      const i = row * best.favCols + col;
      positions[p.id] = {
        x: Math.round((col - (slice.length - 1) / 2) * favStepX - 120),
        y: Math.round(y),
        angle: i % 2 ? 1.5 : -1.5,
        scale,
        z: posts.length + i + 1,
      };
    });
    y += rowH + favGapY;
  });
  if (rest.length) {
    let ry = Math.round(best.favH + sectionGap);
    best.restRows.forEach((rowH, row) => {
      const slice = rest.slice(row * best.restCols, (row + 1) * best.restCols);
      slice.forEach((p, col) => {
        const i = row * best.restCols + col;
        positions[p.id] = {
          x: Math.round((col - (slice.length - 1) / 2) * restStepX - 120),
          y: ry,
          angle: i % 2 ? 2 : -2,
          scale: 1,
          z: i + 1,
        };
      });
      ry += rowH + restGapY;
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
