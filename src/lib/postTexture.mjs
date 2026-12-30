// The four material scans share one sheet. Mirror each edge so paper folds
// continue across slide boundaries without stretching on portrait formats.
export const materials = ["Crumple", "Kraft", "Linen", "Grunge"];
export const finishes = ["Plain", ...materials, "Grid", "Dots", "Ruled"];
export const sheetURL = "/post-textures.webp";

function contrastFor(bg = "#f6ead6") {
  const match = /#([a-f0-9]{6})/i.exec(bg);
  if (!match) return "#fff2d6";
  const [r, green, b] = match[1].match(/../g).map((v) => parseInt(v, 16));
  return r * 0.3 + green * 0.6 + b * 0.1 > 135 ? "#25334e" : "#fff2d6";
}

export function paintTexture(g, project, index, width, sheet) {
  const { texture, strength = 55 } = project;
  if (!texture || texture === "Plain" || !strength) return;
  const cell = materials.indexOf(texture);
  g.save();
  g.scale(width / 1080, width / 1080);
  if (cell >= 0) {
    if (!sheet) {
      g.restore();
      return;
    }
    const side = sheet.naturalWidth / 2;
    const sx = (cell % 2) * side + 4;
    const sy = Math.floor(cell / 2) * side + 4;
    // Use a smaller repeat for fabric so the weave stays fine.
    const span = texture === "Linen" ? 540 : 1080;
    g.globalAlpha = strength / 100;
    g.globalCompositeOperation = "hard-light";
    for (let x = 0; x < 1080; x += span) {
      for (let y = 0; y < project.height; y += span) {
        const flipX = ((index * 1080 + x) / span) % 2;
        const flipY = (y / span) % 2;
        g.save();
        g.translate(x + flipX * span, y + flipY * span);
        g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        g.drawImage(sheet, sx, sy, side - 8, side - 8, 0, 0, span, span);
        g.restore();
      }
    }
  } else {
    g.fillStyle = contrastFor(project.slideBg?.[index] || project.bg);
    g.globalAlpha = strength / (texture === "Dots" ? 145 : 260);
    for (let x = 27; x < 1080; x += 54) {
      if (texture === "Grid") g.fillRect(x, 0, 2, project.height);
      if (texture === "Dots") {
        for (let y = 27; y < project.height; y += 54) {
          g.beginPath();
          g.arc(x, y, 4, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    if (texture !== "Dots")
      for (let y = 27; y < project.height; y += 54) g.fillRect(0, y, 1080, 2);
  }
  g.restore();
}
