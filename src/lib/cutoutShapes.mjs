export const SHAPE_MODES = ["Rect", "Oval", "Pill", "Heart", "Star", "Triangle", "Diamond", "Arch", "Blob", "Arrow"];

export function isShapeMode(mode) {
  return SHAPE_MODES.includes(mode);
}

/**
 * Normalize two drag points into a clamped { x, y, w, h } box inside [0, width] x [0, height].
 * Supports reverse drags and optional Shift square locking.
 */
export function normalizeSelectionBox(start, end, bounds = { w: 768, h: 768 }, lockSquare = false) {
  const maxW = Math.max(1, bounds.w || 1);
  const maxH = Math.max(1, bounds.h || 1);
  const sx = Math.max(0, Math.min(maxW, start[0]));
  const sy = Math.max(0, Math.min(maxH, start[1]));
  let ex = Math.max(0, Math.min(maxW, end[0]));
  let ey = Math.max(0, Math.min(maxH, end[1]));

  let dx = ex - sx;
  let dy = ey - sy;
  if (lockSquare) {
    const side = Math.min(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * side;
    dy = Math.sign(dy || 1) * side;
    ex = Math.max(0, Math.min(maxW, sx + dx));
    ey = Math.max(0, Math.min(maxH, sy + dy));
  }

  const x = Math.min(sx, ex);
  const y = Math.min(sy, ey);
  const w = Math.abs(ex - sx);
  const h = Math.abs(ey - sy);
  return { x, y, w, h };
}

/**
 * Return an effective corner radius clamped to half the shorter side.
 */
export function clampShapeRadius(radius, w, h) {
  const maxR = Math.max(0, Math.min(w, h) / 2);
  return Math.max(0, Math.min(maxR, Number(radius) || 0));
}

function traceRoundedRect(target, x, y, w, h, r) {
  const rad = clampShapeRadius(r, w, h);
  target.moveTo(x + rad, y);
  target.lineTo(x + w - rad, y);
  if (rad > 0) target.quadraticCurveTo(x + w, y, x + w, y + rad);
  target.lineTo(x + w, y + h - rad);
  if (rad > 0) target.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  target.lineTo(x + rad, y + h);
  if (rad > 0) target.quadraticCurveTo(x, y + h, x, y + h - rad);
  target.lineTo(x, y + rad);
  if (rad > 0) target.quadraticCurveTo(x, y, x + rad, y);
  target.closePath();
}

/**
 * Trace any supported sticker shape onto a Path2D or CanvasRenderingContext2D-like object.
 */
export function traceShapePath(target, shape, box, cornerRadius = 0) {
  const { x, y, w, h } = box;
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (shape === "Oval") {
    target.ellipse(cx, cy, Math.max(0.5, w / 2), Math.max(0.5, h / 2), 0, 0, Math.PI * 2);
    target.closePath();
    return target;
  }

  if (shape === "Pill") {
    traceRoundedRect(target, x, y, w, h, Math.min(w, h) / 2);
    return target;
  }

  if (shape === "Heart") {
    target.moveTo(cx, y + h * 0.94);
    target.bezierCurveTo(
      x - w * 0.06,
      y + h * 0.56,
      x + w * 0.02,
      y + h * 0.06,
      cx,
      y + h * 0.32,
    );
    target.bezierCurveTo(
      x + w * 0.98,
      y + h * 0.06,
      x + w * 1.06,
      y + h * 0.56,
      cx,
      y + h * 0.94,
    );
    target.closePath();
    return target;
  }

  if (shape === "Star") {
    const rx = w / 2;
    const ry = h / 2;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const scale = i % 2 === 0 ? 1 : 0.44;
      const px = cx + Math.cos(a) * rx * scale;
      const py = cy + Math.sin(a) * ry * scale;
      if (i === 0) target.moveTo(px, py);
      else target.lineTo(px, py);
    }
    target.closePath();
    return target;
  }

  if (shape === "Triangle") {
    target.moveTo(cx, y);
    target.lineTo(x + w, y + h);
    target.lineTo(x, y + h);
    target.closePath();
    return target;
  }

  if (shape === "Diamond") {
    target.moveTo(cx, y);
    target.lineTo(x + w, cy);
    target.lineTo(cx, y + h);
    target.lineTo(x, cy);
    target.closePath();
    return target;
  }

  if (shape === "Arch") {
    const r = Math.min(w / 2, h / 2);
    target.ellipse(cx, y + r, w / 2, r, 0, Math.PI, Math.PI * 2);
    target.lineTo(x + w, y + h);
    target.lineTo(x, y + h);
    target.closePath();
    return target;
  }

  if (shape === "Blob") {
    const pts = 10;
    const rx = w / 2;
    const ry = h / 2;
    for (let i = 0; i <= pts; i++) {
      const a = (Math.PI * 2 * i) / pts;
      const wobble = 0.86 + 0.14 * Math.sin(a * 3 + 0.6);
      const px = cx + Math.cos(a) * rx * wobble;
      const py = cy + Math.sin(a) * ry * wobble;
      if (i === 0) target.moveTo(px, py);
      else {
        const pa = (Math.PI * 2 * (i - 0.5)) / pts;
        const pw = 0.92 + 0.12 * Math.sin(pa * 3 + 0.6);
        target.quadraticCurveTo(cx + Math.cos(pa) * rx * pw, cy + Math.sin(pa) * ry * pw, px, py);
      }
    }
    target.closePath();
    return target;
  }

  if (shape === "Arrow") {
    target.moveTo(x, y + h * 0.25);
    target.lineTo(x + w * 0.58, y + h * 0.25);
    target.lineTo(x + w * 0.58, y);
    target.lineTo(x + w, cy);
    target.lineTo(x + w * 0.58, y + h);
    target.lineTo(x + w * 0.58, y + h * 0.75);
    target.lineTo(x, y + h * 0.75);
    target.closePath();
    return target;
  }

  // Default: Rect (with optional rounded corners)
  traceRoundedRect(target, x, y, w, h, cornerRadius);
  return target;
}
