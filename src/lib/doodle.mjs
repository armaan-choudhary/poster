// Replay a stroke against the pre-stroke bitmap so translucent ink never
// darkens at pointer sample boundaries and shapes have a live preview.
export function paintStroke(g, stroke) {
  const { points, tool, size, color, opacity, filled } = stroke;
  const [x, y] = points[0],
    [u, v] = points.at(-1);
  g.save();
  g.globalCompositeOperation =
    tool === "Erase" ? "destination-out" : "source-over";
  g.globalAlpha = opacity / 100;
  g.lineWidth = size;
  g.fillStyle = g.strokeStyle = color;
  g.lineCap = tool === "Marker" ? "square" : "round";
  g.lineJoin = "round";
  g.beginPath();
  if (points.length === 1) {
    if (tool === "Marker") g.rect(x - size / 2, y - size / 2, size, size);
    else g.arc(x, y, size / 2, 0, Math.PI * 2);
    g.fill();
  } else if (tool === "Box" || tool === "Oval") {
    if (tool === "Box") g.rect(x, y, u - x, v - y);
    else
      g.ellipse(
        (x + u) / 2,
        (y + v) / 2,
        Math.abs(u - x) / 2,
        Math.abs(v - y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    if (filled) g.fill();
    else g.stroke();
  } else {
    g.moveTo(x, y);
    if (tool !== "Line") {
      for (let i = 1; i < points.length - 1; i++) {
        const [a, b] = points[i],
          [c, d] = points[i + 1];
        g.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2);
      }
    }
    g.lineTo(u, v);
    g.stroke();
  }
  g.restore();
}

export function hasInk(pixels) {
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return true;
  return false;
}
