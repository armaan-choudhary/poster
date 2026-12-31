import {
  colorToRgbaString,
  estimatePaintLuminance,
  normalizeTextureConfig,
} from "./studioAppearance.mjs";

// The four material scans share one sheet. Mirror each edge so paper folds
// continue across slide boundaries without stretching on portrait formats.
export const materials = ["Crumple", "Kraft", "Linen", "Grunge"];
export const finishes = ["Plain", ...materials, "Grid", "Dots", "Ruled", "Custom"];
export const sheetURL = "/post-textures.webp";

export function contrastFor(bg = "#f6ead6") {
  return estimatePaintLuminance(bg) > 135 ? "#25334e" : "#fff2d6";
}

export function paintTexture(g, project, index, width, sheet, customTexImg = null) {
  const cfg = normalizeTextureConfig(project);
  const texture = cfg.kind;
  const strength = cfg.strength;
  if (!texture || texture === "Plain" || !strength) return;
  const cell = materials.indexOf(texture);
  g.save();
  g.scale(width / 1080, width / 1080);
  if (cfg.blend && cfg.blend !== "source-over") {
    g.globalCompositeOperation = cfg.blend;
  }
  if (texture === "Custom" && customTexImg && (customTexImg.naturalWidth || customTexImg.width)) {
    const iw = customTexImg.naturalWidth || customTexImg.width;
    const ih = customTexImg.naturalHeight || customTexImg.height;
    const scaleMul = Math.max(0.25, cfg.scale / 100);
    const tileW = Math.max(40, iw * scaleMul * 0.5);
    const tileH = Math.max(40, ih * scaleMul * 0.5);
    g.globalAlpha = strength / 100;
    for (let x = 0; x < 1080; x += tileW) {
      for (let y = 0; y < project.height; y += tileH) {
        g.drawImage(customTexImg, x, y, tileW, tileH);
      }
    }
    g.restore();
    return;
  }
  if (cell >= 0) {
    if (!sheet) {
      g.restore();
      return;
    }
    const side = sheet.naturalWidth / 2;
    const sx = (cell % 2) * side + 4;
    const sy = Math.floor(cell / 2) * side + 4;
    // Use a smaller repeat for fabric so the weave stays fine.
    const baseSpan = texture === "Linen" ? 540 : 1080;
    const span = Math.max(180, Math.round(baseSpan * (cfg.scale / 100)));
    g.globalAlpha = strength / 100;
    if (!cfg.blend || cfg.blend === "source-over") {
      g.globalCompositeOperation = "hard-light";
    }
    for (let x = 0; x < 1080; x += span) {
      for (let y = 0; y < project.height; y += span) {
        const flipX = Math.floor((index * 1080 + x) / span) % 2;
        const flipY = Math.floor(y / span) % 2;
        g.save();
        g.translate(x + flipX * span, y + flipY * span);
        g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        g.drawImage(sheet, sx, sy, side - 8, side - 8, 0, 0, span, span);
        g.restore();
      }
    }
  } else if (texture !== "Custom") {
    const bgPaint = project.slideBg?.[index] || project.bg;
    const primary = cfg.color ? (colorToRgbaString(cfg.color) || cfg.color) : contrastFor(bgPaint);
    const step = Math.max(16, Math.round((cfg.spacing || 54) * (cfg.scale / 100)));
    g.fillStyle = primary;
    g.strokeStyle = primary;
    g.globalAlpha = strength / (texture === "Dots" ? 145 : 260);
    if (cfg.rotation) {
      g.translate(540, project.height / 2);
      g.rotate((cfg.rotation * Math.PI) / 180);
      g.translate(-540, -project.height / 2);
    }
    const pad = cfg.rotation ? Math.hypot(1080, project.height) * 0.4 : 0;
    const startX = -pad + step / 2;
    const startY = -pad + step / 2;
    const endX = 1080 + pad;
    const endY = project.height + pad;
    const lineW = Math.max(1, Math.round(2 * (cfg.scale / 100)));
    for (let x = startX; x < endX; x += step) {
      if (texture === "Grid") g.fillRect(x, -pad, lineW, project.height + pad * 2);
      if (texture === "Dots") {
        const r = Math.max(1.5, 4 * (cfg.scale / 100));
        for (let y = startY; y < endY; y += step) {
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    if (texture !== "Dots") {
      if (cfg.secondaryColor && texture === "Grid") {
        g.fillStyle = colorToRgbaString(cfg.secondaryColor) || cfg.secondaryColor;
      }
      for (let y = startY; y < endY; y += step) {
        g.fillRect(-pad, y, 1080 + pad * 2, lineW);
      }
    }
  }
  g.restore();
}
